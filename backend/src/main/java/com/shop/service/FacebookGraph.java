package com.shop.service;

import com.shop.config.ShopProperties;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Talks to Facebook from the server: swaps the one-time code Facebook sends back for the person's id, name and email.
 * The app secret never reaches the browser.
 */
@Component
public class FacebookGraph {

    /** email is empty when the person's Facebook account has no confirmed email or they chose not to share it. */
    public record FacebookPerson(String id, String name, String email) {}

    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};

    private final ShopProperties.Facebook app;
    private final RestClient graph = RestClient.create("https://graph.facebook.com");

    FacebookGraph(ShopProperties shop) {
        this.app = shop.facebook();
    }

    /** Empty if Facebook refuses the code, for example because it was already used or has run out. */
    public Optional<FacebookPerson> person(String code, String redirectUri) {
        try {
            Map<String, Object> token = graph.get()
                    .uri(u -> u.path("/oauth/access_token")
                            .queryParam("client_id", app.appId())
                            .queryParam("client_secret", app.appSecret())
                            .queryParam("redirect_uri", redirectUri)
                            .queryParam("code", code).build())
                    .retrieve().body(JSON);
            String accessToken = token == null ? null : (String) token.get("access_token");
            if (accessToken == null) return Optional.empty();
            Map<String, Object> me = graph.get()
                    .uri(u -> u.path("/me")
                            .queryParam("fields", "id,name,email")
                            .queryParam("access_token", accessToken)
                            .queryParam("appsecret_proof", proof(accessToken)).build())
                    .retrieve().body(JSON);
            if (me == null || me.get("id") == null) return Optional.empty();
            return Optional.of(new FacebookPerson((String) me.get("id"), (String) me.get("name"), (String) me.get("email")));
        } catch (RestClientException e) {
            return Optional.empty();
        }
    }

    /** Facebook's check that calls with this token come from the app's own server. */
    private String proof(String accessToken) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(app.appSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(accessToken.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
