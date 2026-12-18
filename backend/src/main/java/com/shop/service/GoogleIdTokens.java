package com.shop.service;

import com.shop.config.ShopProperties;
import java.util.List;
import java.util.Optional;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

/**
 * Checks the token Google's sign-in button hands the website: signed by Google, made for this shop's client ID,
 * not expired, and for an email address Google has confirmed.
 */
@Component
public class GoogleIdTokens {

    public record GooglePerson(String id, String email, String name) {}

    private static final List<String> ISSUERS = List.of("https://accounts.google.com", "accounts.google.com");

    private final NimbusJwtDecoder decoder;

    GoogleIdTokens(ShopProperties shop) {
        if (!shop.googleLogin()) {
            decoder = null;
            return;
        }
        String clientId = shop.googleClientId().trim();
        decoder = NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefault(),
                t -> ISSUERS.contains(String.valueOf(t.getClaims().get("iss"))) ? ok() : bad("wrong issuer"),
                t -> t.getAudience() != null && t.getAudience().contains(clientId) ? ok() : bad("made for another site"),
                t -> "true".equals(String.valueOf(t.getClaims().get("email_verified"))) && t.getClaimAsString("email") != null
                        ? ok() : bad("email not confirmed by Google")));
    }

    /** Empty when the token isn't good. */
    public Optional<GooglePerson> check(String credential) {
        if (decoder == null) return Optional.empty();
        try {
            Jwt t = decoder.decode(credential);
            return Optional.of(new GooglePerson(t.getSubject(), t.getClaimAsString("email"), t.getClaimAsString("name")));
        } catch (JwtException e) {
            return Optional.empty();
        }
    }

    private static OAuth2TokenValidatorResult ok() {
        return OAuth2TokenValidatorResult.success();
    }

    private static OAuth2TokenValidatorResult bad(String why) {
        return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", why, null));
    }
}
