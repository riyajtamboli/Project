package com.shop.web;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.config.ShopProperties;
import com.shop.model.User;
import com.shop.service.FacebookGraph;
import com.shop.service.FacebookGraph.FacebookPerson;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * "Continue with Facebook". The browser goes to Facebook, the person agrees there, and Facebook sends them back to
 * /api/auth/facebook/back with a one-time code. Works only once shop.facebook.app-id and app-secret are filled in.
 *
 * A random value kept in a short-lived cookie must come back from Facebook unchanged, so nobody can send someone
 * a link that signs them in to the wrong account.
 */
@RestController
@RequestMapping("/api/auth/facebook")
class FacebookSignInController {

    private static final String COOKIE = "facebook_signin";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    private final ShopProperties shop;
    private final FacebookGraph facebook;
    private final SocialAccounts accounts;
    private final Sessions sessions;
    private final ObjectMapper json;

    FacebookSignInController(ShopProperties shop, FacebookGraph facebook, SocialAccounts accounts, Sessions sessions,
                             ObjectMapper json) {
        this.shop = shop;
        this.facebook = facebook;
        this.accounts = accounts;
        this.sessions = sessions;
        this.json = json;
    }

    /** to: the page to show after signing in, such as /checkout. */
    @GetMapping("/start")
    public ResponseEntity<Void> start(@RequestParam(required = false) String to, HttpServletRequest request) {
        if (!shop.facebook().on()) return toSignIn("off", null);
        byte[] random = new byte[32];
        RANDOM.nextBytes(random);
        String state = B64.encodeToString(random);
        URI dialog = UriComponentsBuilder.fromUriString("https://www.facebook.com/dialog/oauth")
                .queryParam("client_id", shop.facebook().appId().trim())
                .queryParam("redirect_uri", backUrl(request))
                .queryParam("state", state)
                .queryParam("scope", "public_profile,email")
                .queryParam("response_type", "code")
                .encode().build().toUri();
        String value = state + "." + B64.encodeToString(localPage(to).getBytes(StandardCharsets.UTF_8));
        return ResponseEntity.status(HttpStatus.FOUND).location(dialog)
                .header(HttpHeaders.SET_COOKIE, cookie(value, Duration.ofMinutes(10), request).toString())
                .build();
    }

    @GetMapping("/back")
    public ResponseEntity<Void> back(@RequestParam(required = false) String code,
                                     @RequestParam(required = false) String state,
                                     @RequestParam(required = false) String error,
                                     @CookieValue(name = COOKIE, required = false) String saved,
                                     HttpServletRequest request) {
        String clear = cookie("", Duration.ZERO, request).toString();
        int dot = saved == null ? -1 : saved.indexOf('.');
        if (!shop.facebook().on()) return toSignIn("off", clear);
        if (dot < 0 || state == null || !MessageDigest.isEqual(
                saved.substring(0, dot).getBytes(StandardCharsets.UTF_8), state.getBytes(StandardCharsets.UTF_8))) {
            return toSignIn("failed", clear);
        }
        String to = localPage(new String(Base64.getUrlDecoder().decode(saved.substring(dot + 1)), StandardCharsets.UTF_8));
        if (error != null || code == null) return toSignIn("cancelled", clear);

        FacebookPerson person = facebook.person(code, backUrl(request)).orElse(null);
        if (person == null) return toSignIn("failed", clear);
        if (person.email() == null || person.email().isBlank()) return toSignIn("no-email", clear);
        User user;
        try {
            user = accounts.signIn(SocialAccounts.Provider.FACEBOOK, person.id(), person.email(), person.name());
        } catch (ResponseStatusException e) {
            String reason = e.getReason() == null ? "" : e.getReason();
            return toSignIn(reason.contains("owner") ? "owner" : reason.contains("already uses") ? "taken" : "failed", clear);
        }
        // After #, so the sign-in never reaches a server log; the website removes it from the address bar at once.
        String fragment = "session=" + B64.encodeToString(toJson(sessions.start(user)))
                + "&to=" + B64.encodeToString(to.getBytes(StandardCharsets.UTF_8));
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/signed-in#" + fragment))
                .header(HttpHeaders.SET_COOKIE, clear).build();
    }

    private byte[] toJson(Object value) {
        try {
            return json.writeValueAsBytes(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Must be listed under Valid OAuth Redirect URIs in the Facebook app. */
    private static String backUrl(HttpServletRequest request) {
        return ServletUriComponentsBuilder.fromContextPath(request).path("/api/auth/facebook/back").toUriString();
    }

    /** Only pages of this shop, never another site. */
    private static String localPage(String to) {
        return to != null && to.startsWith("/") && !to.startsWith("//") && !to.contains("\\") && to.length() < 200 ? to : "";
    }

    private static ResponseCookie cookie(String value, Duration age, HttpServletRequest request) {
        return ResponseCookie.from(COOKIE, value).httpOnly(true).secure(request.isSecure()).sameSite("Lax")
                .path("/api/auth/facebook").maxAge(age).build();
    }

    private static ResponseEntity<Void> toSignIn(String problem, String cookie) {
        var response = ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/sign-in?facebook=" + problem));
        if (cookie != null) response.header(HttpHeaders.SET_COOKIE, cookie);
        return response.build();
    }
}
