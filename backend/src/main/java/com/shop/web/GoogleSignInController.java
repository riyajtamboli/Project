package com.shop.web;

import com.shop.config.ShopProperties;
import com.shop.service.GoogleIdTokens;
import com.shop.service.GoogleIdTokens.GooglePerson;
import com.shop.web.Dto.Session;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * "Sign in with Google". Works only once shop.google-client-id is filled in.
 */
@RestController
@RequestMapping("/api/auth/google")
class GoogleSignInController {

    record GoogleRequest(@NotBlank String credential) {}

    private final GoogleIdTokens google;
    private final SocialAccounts accounts;
    private final Sessions sessions;
    private final ShopProperties shop;

    GoogleSignInController(GoogleIdTokens google, SocialAccounts accounts, Sessions sessions, ShopProperties shop) {
        this.google = google;
        this.accounts = accounts;
        this.sessions = sessions;
        this.shop = shop;
    }

    @PostMapping
    @Transactional
    public Session signIn(@Valid @RequestBody GoogleRequest r) {
        if (!shop.googleLogin()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Signing in with Google is switched off.");
        }
        GooglePerson person = google.check(r.credential()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google couldn't confirm who you are. Try again."));
        return sessions.start(accounts.signIn(SocialAccounts.Provider.GOOGLE, person.id(), person.email(), person.name()));
    }
}
