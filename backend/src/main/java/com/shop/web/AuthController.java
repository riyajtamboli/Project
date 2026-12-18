package com.shop.web;

import com.shop.model.Role;
import com.shop.model.User;
import com.shop.repo.UserRepository;
import com.shop.web.Dto.LoginRequest;
import com.shop.web.Dto.PasswordRequest;
import com.shop.web.Dto.RegisterRequest;
import com.shop.web.Dto.Session;
import jakarta.validation.Valid;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final Sessions sessions;

    AuthController(UserRepository users, PasswordEncoder encoder, Sessions sessions) {
        this.users = users;
        this.encoder = encoder;
        this.sessions = sessions;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    Session register(@Valid @RequestBody RegisterRequest r) {
        var taken = new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists. Sign in instead.");
        String email = normalise(r.email());
        if (users.existsByEmail(email)) throw taken;
        try {
            return session(users.save(new User(r.name().trim(), email, encoder.encode(r.password()), Role.CUSTOMER)));
        } catch (DataIntegrityViolationException e) { // the same email registered at the same moment
            throw taken;
        }
    }

    @PostMapping("/login")
    Session login(@Valid @RequestBody LoginRequest r) {
        String login = r.email().trim();
        // A 10-digit number is a mobile number; anything else is an email.
        var user = login.matches("^[6-9]\\d{9}$") ? users.findByPhone(login) : users.findByEmail(normalise(login));
        return user.filter(u -> !u.isDeleted() && encoder.matches(r.password(), u.getPasswordHash()))
                .map(this::session)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "The email, mobile number or password is wrong."));
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePassword(@AuthenticationPrincipal Jwt token, @Valid @RequestBody PasswordRequest r) {
        User user = users.findById(Long.valueOf(token.getSubject())).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue."));
        if (user.hasPassword() && (r.currentPassword() == null || !encoder.matches(r.currentPassword(), user.getPasswordHash()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The current password is wrong.");
        }
        user.setPasswordHash(encoder.encode(r.newPassword()));
        users.save(user);
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private Session session(User u) {
        return sessions.start(u);
    }
}
