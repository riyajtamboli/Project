package com.shop.web;

import com.shop.model.User;
import com.shop.web.Dto.Session;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;

/** Signs a person in, whichever way they proved who they are. */
@Component
class Sessions {
    private static final Duration SIGNED_IN_FOR = Duration.ofHours(12);

    private final JwtEncoder jwt;

    Sessions(JwtEncoder jwt) {
        this.jwt = jwt;
    }

    Session start(User u) {
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder()
                .subject(u.getId().toString())
                .claim("role", u.getRole().name())
                .issuedAt(now)
                .expiresAt(now.plus(SIGNED_IN_FOR))
                .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwt.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new Session(token, u.getName(), u.getEmail(), u.getRole());
    }
}
