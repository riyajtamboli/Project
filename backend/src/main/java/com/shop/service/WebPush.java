package com.shop.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.config.ShopProperties;
import com.shop.model.PushSubscription;
import com.shop.model.StoredSecret;
import com.shop.repo.PushSubscriptionRepository;
import com.shop.repo.StoredSecretRepository;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Notifications that pop up on the customer's phone or computer, like a shopping app's, through the browser's
 * own push service (Web Push). Free, and needs no outside account. Messages are encrypted so that only the
 * customer's browser can read them (RFC 8291), and signed with this shop's key (VAPID, RFC 8292), which is made
 * on first start and kept in the database (a shop that used push-keys.properties in the data folder has it moved in).
 */
@Service
public class WebPush {
    private static final Logger log = LoggerFactory.getLogger(WebPush.class);

    /** Only the browsers' own push services: a subscription can never make the shop call any other address. */
    private static final List<String> PUSH_HOSTS = List.of(
            "fcm.googleapis.com", "android.googleapis.com", ".push.services.mozilla.com", ".notify.windows.com",
            ".push.apple.com");

    private static final SecureRandom random = new SecureRandom();
    private static final Base64.Encoder b64url = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder fromB64url = Base64.getUrlDecoder();

    private final PushSubscriptionRepository subscriptions;
    private final ObjectMapper json;
    private final String contact;
    private final ECPrivateKey privateKey;
    private final byte[] publicKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    WebPush(PushSubscriptionRepository subscriptions, ObjectMapper json, ShopProperties shop, StoredSecretRepository secrets)
            throws IOException, GeneralSecurityException {
        this.subscriptions = subscriptions;
        this.json = json;
        this.contact = "mailto:" + shop.adminEmail();
        // Kept as "private key|public key". If it changes, customers must turn notifications on again.
        String keys = secrets.findById(SECRET).map(StoredSecret::getValue).orElse(null);
        if (keys == null) {
            Path file = shop.dataDir().resolve("push-keys.properties").toAbsolutePath().normalize();
            if (Files.exists(file)) {
                Properties old = new Properties();
                try (InputStream in = Files.newInputStream(file)) {
                    old.load(in);
                }
                keys = old.getProperty("private") + "|" + old.getProperty("public");
                log.info("Moved the key for app notifications from {} into the database", file);
            } else {
                KeyPair pair = newKeyPair();
                keys = Base64.getEncoder().encodeToString(pair.getPrivate().getEncoded()) + "|"
                        + b64url.encodeToString(raw((ECPublicKey) pair.getPublic()));
                log.info("Made the key for app notifications");
            }
            secrets.save(new StoredSecret(SECRET, keys));
        }
        String[] parts = keys.split("\\|");
        this.privateKey = (ECPrivateKey) KeyFactory.getInstance("EC")
                .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(parts[0])));
        this.publicKey = fromB64url.decode(parts[1]);
    }

    private static final String SECRET = "push-keys";

    /** The shop's public key, which the browser needs to subscribe. */
    public String publicKey() {
        return b64url.encodeToString(publicKey);
    }

    public static boolean allowedEndpoint(String endpoint) {
        try {
            URI uri = URI.create(endpoint);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            return "https".equals(uri.getScheme()) && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)
                    && PUSH_HOSTS.stream().anyMatch(h -> h.startsWith(".") ? host.endsWith(h) : host.equals(h));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /** Sends to every browser the customer turned notifications on in. Never waits and never throws. */
    public void send(Long userId, String title, String body, String url) {
        List<PushSubscription> list = subscriptions.findByUserIdOrderByIdDesc(userId);
        if (list.isEmpty()) return;
        byte[] payload;
        try {
            payload = json.writeValueAsBytes(Map.of("title", title, "body", body, "url", url));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        for (PushSubscription s : list) {
            if (!allowedEndpoint(s.getEndpoint())) continue;
            try {
                HttpRequest request = HttpRequest.newBuilder(URI.create(s.getEndpoint()))
                        .timeout(Duration.ofSeconds(20))
                        .header("TTL", String.valueOf(Duration.ofDays(2).toSeconds()))
                        .header("Urgency", "normal")
                        .header("Content-Type", "application/octet-stream")
                        .header("Content-Encoding", "aes128gcm")
                        .header("Authorization", "vapid t=" + vapidToken(s.getEndpoint()) + ", k=" + publicKey())
                        .POST(HttpRequest.BodyPublishers.ofByteArray(encrypt(payload, fromB64url.decode(s.getP256dh()), fromB64url.decode(s.getAuth()))))
                        .build();
                http.sendAsync(request, HttpResponse.BodyHandlers.discarding()).whenComplete((response, error) -> {
                    if (error != null) {
                        log.warn("Couldn't send an app notification: {}", error.toString());
                    } else if (response.statusCode() == 404 || response.statusCode() == 410) {
                        subscriptions.deleteByEndpoint(s.getEndpoint()); // the customer turned them off, or uninstalled
                    } else if (response.statusCode() >= 300) {
                        log.warn("The push service refused an app notification: HTTP {}", response.statusCode());
                    }
                });
            } catch (GeneralSecurityException | IllegalArgumentException e) {
                log.warn("Couldn't prepare an app notification", e);
            }
        }
    }

    // ---- RFC 8291: encrypt for one browser ----

    static byte[] encrypt(byte[] plaintext, byte[] browserKey, byte[] authSecret) throws GeneralSecurityException {
        KeyPair ours = newKeyPair();
        byte[] ourKey = raw((ECPublicKey) ours.getPublic());
        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(ours.getPrivate());
        agreement.doPhase(toPublicKey(browserKey, ((ECPublicKey) ours.getPublic()).getParams()), true);
        byte[] shared = agreement.generateSecret();

        byte[] ikm = hkdf(authSecret, shared, concat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), browserKey, ourKey), 32);
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        byte[] cek = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] sealed = aes.doFinal(concat(plaintext, new byte[] {2})); // 2: this is the last (and only) record

        return ByteBuffer.allocate(16 + 4 + 1 + ourKey.length + sealed.length)
                .put(salt).putInt(4096).put((byte) ourKey.length).put(ourKey).put(sealed).array();
    }

    /** HKDF-SHA256 with a single block of output, which is all Web Push needs. */
    static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(salt, "HmacSHA256"));
        byte[] prk = mac.doFinal(ikm);
        mac.init(new SecretKeySpec(prk, "HmacSHA256"));
        return Arrays.copyOf(mac.doFinal(concat(info, new byte[] {1})), length);
    }

    // ---- RFC 8292: prove the message comes from this shop ----

    private String vapidToken(String endpoint) throws GeneralSecurityException {
        URI uri = URI.create(endpoint);
        String header = b64url.encodeToString("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
        String claims;
        try {
            claims = b64url.encodeToString(json.writeValueAsBytes(Map.of(
                    "aud", uri.getScheme() + "://" + uri.getHost(),
                    "exp", Instant.now().plus(Duration.ofHours(12)).getEpochSecond(),
                    "sub", contact)));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        Signature signer = Signature.getInstance("SHA256withECDSAinP1363Format");
        signer.initSign(privateKey);
        signer.update((header + "." + claims).getBytes(StandardCharsets.US_ASCII));
        return header + "." + claims + "." + b64url.encodeToString(signer.sign());
    }

    // ---- keys ----

    static KeyPair newKeyPair() throws GeneralSecurityException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"), random);
        return generator.generateKeyPair();
    }

    /** A P-256 public key as the 65 bytes browsers use: 4, then x, then y. */
    static byte[] raw(ECPublicKey key) {
        return concat(new byte[] {4}, fixed32(key.getW().getAffineX()), fixed32(key.getW().getAffineY()));
    }

    static ECPublicKey toPublicKey(byte[] raw, ECParameterSpec params) throws GeneralSecurityException {
        if (raw.length != 65 || raw[0] != 4) throw new GeneralSecurityException("Not a P-256 public key");
        ECPoint point = new ECPoint(new BigInteger(1, Arrays.copyOfRange(raw, 1, 33)), new BigInteger(1, Arrays.copyOfRange(raw, 33, 65)));
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(point, params));
    }

    private static byte[] fixed32(BigInteger n) {
        byte[] bytes = n.toByteArray();
        byte[] out = new byte[32];
        int copy = Math.min(bytes.length, 32);
        System.arraycopy(bytes, bytes.length - copy, out, 32 - copy, copy);
        return out;
    }

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] p : parts) out.writeBytes(p);
        return out.toByteArray();
    }
}
