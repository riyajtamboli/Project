package com.shop.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.SecureRandom;
import java.security.interfaces.ECPublicKey;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

/** Decrypts a message the way a browser does (RFC 8291), to check the shop encrypts it correctly. */
class WebPushCryptoTest {

    @Test
    void theBrowserCanReadTheMessage() throws Exception {
        KeyPair browser = WebPush.newKeyPair();
        byte[] browserKey = WebPush.raw((ECPublicKey) browser.getPublic());
        byte[] auth = new byte[16];
        new SecureRandom().nextBytes(auth);
        byte[] message = "{\"title\":\"Shop\",\"body\":\"Order 7 is on its way ✓\"}".getBytes(StandardCharsets.UTF_8);

        byte[] sent = WebPush.encrypt(message, browserKey, auth);

        // Header: salt (16), record size (4), key length (1), the shop's one-off public key (65)
        ByteBuffer in = ByteBuffer.wrap(sent);
        byte[] salt = new byte[16];
        in.get(salt);
        assertThat(in.getInt()).isEqualTo(4096);
        int keyLength = in.get();
        assertThat(keyLength).isEqualTo(65);
        byte[] serverKey = new byte[keyLength];
        in.get(serverKey);
        byte[] sealed = new byte[in.remaining()];
        in.get(sealed);

        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(browser.getPrivate());
        agreement.doPhase(WebPush.toPublicKey(serverKey, ((ECPublicKey) browser.getPublic()).getParams()), true);
        byte[] shared = agreement.generateSecret();
        byte[] info = join("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), browserKey, serverKey);
        byte[] ikm = WebPush.hkdf(auth, shared, info, 32);
        byte[] cek = WebPush.hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = WebPush.hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] plain = aes.doFinal(sealed);
        assertThat(plain[plain.length - 1]).isEqualTo((byte) 2);
        assertThat(Arrays.copyOf(plain, plain.length - 1)).isEqualTo(message);
    }

    @Test
    void onlyTheBrowsersPushServicesAreCalled() {
        assertThat(WebPush.allowedEndpoint("https://fcm.googleapis.com/fcm/send/abc")).isTrue();
        assertThat(WebPush.allowedEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).isTrue();
        assertThat(WebPush.allowedEndpoint("https://web.push.apple.com/QOm")).isTrue();
        assertThat(WebPush.allowedEndpoint("https://wns2-pn1p.notify.windows.com/w/?token=x")).isTrue();
        assertThat(WebPush.allowedEndpoint("http://fcm.googleapis.com/fcm/send/abc")).isFalse();
        assertThat(WebPush.allowedEndpoint("https://localhost:8080/api/admin")).isFalse();
        assertThat(WebPush.allowedEndpoint("https://fcm.googleapis.com.evil.example/x")).isFalse();
        assertThat(WebPush.allowedEndpoint("https://evilpush.apple.com.example/x")).isFalse();
        assertThat(WebPush.allowedEndpoint("https://fcm.googleapis.com:8443/x")).isFalse();
        assertThat(WebPush.allowedEndpoint("https://user@fcm.googleapis.com/x")).isFalse();
        assertThat(WebPush.allowedEndpoint("not a url")).isFalse();
    }

    private static byte[] join(byte[]... parts) {
        int length = 0;
        for (byte[] p : parts) length += p.length;
        ByteBuffer out = ByteBuffer.allocate(length);
        for (byte[] p : parts) out.put(p);
        return out.array();
    }
}
