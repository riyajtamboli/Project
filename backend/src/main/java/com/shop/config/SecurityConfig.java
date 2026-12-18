package com.shop.config;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.shop.repo.UserRepository;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain security(HttpSecurity http, ShopProperties shop) throws Exception {
        // Google's sign-in button runs Google's script in a frame; allowed only when Google sign-in is switched on.
        String google = shop.googleLogin() ? " https://accounts.google.com/gsi/" : "";
        // Razorpay's payment window is its script plus frames from its own site.
        String razorpay = shop.razorpay().on() ? " https://*.razorpay.com" : "";
        return http
                // Safe to disable: login uses an Authorization header, never a cookie.
                .csrf(c -> c.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/config", "/api/products/**", "/api/categories", "/api/categories/overview", "/api/delivery/*",
                                "/api/auth/facebook/start", "/api/auth/facebook/back").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register",
                                "/api/auth/code/send", "/api/auth/code/check", "/api/auth/google",
                                "/api/payments/razorpay/webhook").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        // Everything else is the website itself: pages, scripts, product photos.
                        .anyRequest().permitAll())
                .headers(h -> h.contentSecurityPolicy(c -> c.policyDirectives(
                        "default-src 'self'; img-src 'self' https: data:; font-src 'self' data:; "
                                + "script-src 'self'" + (google.isEmpty() ? "" : " https://accounts.google.com/gsi/client") + razorpay + "; "
                                + "frame-src 'self'" + google + razorpay + "; connect-src 'self'" + google + razorpay + "; "
                                + "style-src 'self' 'unsafe-inline'" + google + "; object-src 'none'; base-uri 'self'")))
                .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
                .build();
    }

    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter() {
        var authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("role");
        authorities.setAuthorityPrefix("ROLE_");
        var converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecretKey jwtKey(ShopProperties shop, org.springframework.core.env.Environment env) throws IOException {
        if (!env.getProperty("DATABASE_URL", "").isBlank() && (shop.jwtSecret() == null || shop.jwtSecret().isBlank())) {
            // A hosted server's disk is wiped on restart: a key kept there would sign everyone out each time.
            throw new IllegalStateException("Set JWT_SECRET (any random text of 32 characters or more) in your host's "
                    + "environment settings, then deploy again.");
        }
        byte[] key;
        if (shop.jwtSecret() != null && !shop.jwtSecret().isBlank()) {
            key = shop.jwtSecret().getBytes(StandardCharsets.UTF_8);
            if (key.length < 32) {
                throw new IllegalStateException("JWT_SECRET must be at least 32 characters long");
            }
        } else {
            key = loadOrCreateKey(shop.dataDir().resolve("jwt.key"));
        }
        return new SecretKeySpec(key, "HmacSHA256");
    }

    private static byte[] loadOrCreateKey(Path file) throws IOException {
        if (Files.exists(file)) {
            return Base64.getDecoder().decode(Files.readString(file).trim());
        }
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        Files.createDirectories(file.toAbsolutePath().getParent());
        Files.writeString(file, Base64.getEncoder().encodeToString(key));
        return key;
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtKey));
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtKey, UserRepository users) {
        var decoder = NimbusJwtDecoder.withSecretKey(jwtKey).macAlgorithm(MacAlgorithm.HS256).build();
        // A deleted account's sign-in stops working at once, not when it would have run out.
        OAuth2TokenValidator<Jwt> notDeleted = token -> users.findById(Long.valueOf(token.getSubject()))
                .filter(u -> !u.isDeleted()).isPresent()
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "This account no longer exists.", null));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault(), notDeleted));
        return decoder;
    }
}
