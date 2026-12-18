package com.shop.web;

import com.shop.config.ShopProperties;
import com.shop.model.LoginCode;
import com.shop.model.Role;
import com.shop.model.User;
import com.shop.repo.LoginCodeRepository;
import com.shop.repo.UserRepository;
import com.shop.service.SmsSender;
import com.shop.web.Dto.Session;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Signing up and signing in with a 6-digit code sent by text message. Works only while shop.sms.mode is not none.
 * The shop owner's account always signs in with its password.
 */
@RestController
@RequestMapping("/api/auth/code")
class CodeSignInController {

    record SendRequest(@NotBlank(message = "Enter your mobile number")
                       @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a 10-digit mobile number") String phone) {}

    record CheckRequest(@NotBlank @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a 10-digit mobile number") String phone,
                        @NotBlank(message = "Enter the code") @Pattern(regexp = "^\\d{6}$", message = "Enter the 6-digit code") String code,
                        @Size(max = 100) String name) {}

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Logger log = LoggerFactory.getLogger(CodeSignInController.class);

    private final DailyCount sentToday = new DailyCount();

    private final LoginCodeRepository codes;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SmsSender sms;
    private final Sessions sessions;
    private final ShopProperties shop;

    CodeSignInController(LoginCodeRepository codes, UserRepository users, PasswordEncoder encoder, SmsSender sms,
                         Sessions sessions, ShopProperties shop) {
        this.codes = codes;
        this.users = users;
        this.encoder = encoder;
        this.sms = sms;
        this.sessions = sessions;
        this.shop = shop;
    }

    /** Sends a code to any number: it signs in an existing customer, or signs up someone new. */
    @PostMapping("/send")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(@Valid @RequestBody SendRequest r) {
        switchedOn();
        Instant now = Instant.now();
        LoginCode entry = codes.findLocked(r.phone()).orElseGet(() -> codes.save(new LoginCode(r.phone())));
        long wait = entry.waitSeconds(now);
        if (wait > 0) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, wait > 60
                    ? "Too many codes were asked for this number today. Try again tomorrow, or use your password."
                    : "Wait " + wait + " seconds before asking for another code.");
        }
        if (!sentToday.take(shop.sms().dailyLimit())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "We can't send more codes today. Sign in with your email or mobile number and password.");
        }
        // The shop owner's account signs in with its password only, so no code is sent for its number.
        boolean owner = users.findByPhone(r.phone()).filter(u -> u.getRole() != Role.CUSTOMER).isPresent();
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        entry.replace(owner ? null : encoder.encode(code), now);
        if (owner) return;
        try {
            sms.sendCode(r.phone(), code);
        } catch (RuntimeException e) { // nothing is saved, so the customer can ask again at once
            log.warn("Couldn't send a code to {}", r.phone(), e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The text message couldn't be sent. Try again in a minute.");
        }
    }

    /**
     * Signs in the customer with this number, or makes their account. A new number needs a name: without one the
     * answer is 404 and the code stays usable, so the website can ask for the name and send the same code again.
     */
    // noRollbackFor: a wrong code must still count as a try.
    @PostMapping("/check")
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public Session check(@Valid @RequestBody CheckRequest r) {
        switchedOn();
        var wrong = new ResponseStatusException(HttpStatus.UNAUTHORIZED, "That code is wrong or has run out. Ask for a new one.");
        LoginCode entry = codes.findLocked(r.phone()).filter(c -> c.usable(Instant.now())).orElseThrow(() -> wrong);
        if (!encoder.matches(r.code(), entry.getCodeHash())) {
            entry.countTry();
            throw wrong;
        }
        Optional<User> existing = users.findByPhone(r.phone());
        if (existing.isPresent() && (existing.get().getRole() != Role.CUSTOMER || existing.get().isDeleted())) throw wrong;
        User user = existing.orElse(null);
        if (user == null) {
            if (r.name() == null || r.name().isBlank()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No account uses this number yet. Enter your name to create one.");
            }
            user = new User(r.name().trim(), null, User.NO_PASSWORD, Role.CUSTOMER);
            user.setPhone(r.phone());
            try {
                user = users.saveAndFlush(user);
            } catch (DataIntegrityViolationException e) { // the same number signing up twice at once
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This number was just used to sign up. Sign in instead.");
            }
        }
        entry.spend();
        return sessions.start(user);
    }

    /** Counts codes sent today, to stop anyone running up the SMS bill. Starts again at midnight or on restart. */
    private static final class DailyCount {
        private java.time.LocalDate day = java.time.LocalDate.now();
        private int count;

        synchronized boolean take(int limit) {
            if (!day.equals(java.time.LocalDate.now())) {
                day = java.time.LocalDate.now();
                count = 0;
            }
            return count++ < limit;
        }
    }

    private void switchedOn() {
        if (!sms.on()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Signing in by text message is switched off.");
    }
}
