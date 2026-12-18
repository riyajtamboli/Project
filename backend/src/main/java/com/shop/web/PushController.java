package com.shop.web;

import com.shop.model.PushSubscription;
import com.shop.repo.PushSubscriptionRepository;
import com.shop.service.WebPush;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Turns app notifications on and off for the browser the customer is using. */
@RestController
@RequestMapping("/api/me/push")
class PushController {
    /** More than this and the oldest browser stops getting them; nobody has this many phones. */
    private static final int MOST_DEVICES = 10;

    record Keys(@NotBlank @Size(max = 100) @Pattern(regexp = "^[A-Za-z0-9_-]+={0,2}$") String p256dh,
                @NotBlank @Size(max = 50) @Pattern(regexp = "^[A-Za-z0-9_-]+={0,2}$") String auth) {}

    record Subscription(@NotBlank @Size(max = 1000) String endpoint, @NotNull @Valid Keys keys) {}

    record Endpoint(@NotBlank @Size(max = 1000) String endpoint) {}

    private final PushSubscriptionRepository subscriptions;

    PushController(PushSubscriptionRepository subscriptions) {
        this.subscriptions = subscriptions;
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void turnOn(@AuthenticationPrincipal Jwt token, @Valid @RequestBody Subscription s) {
        if (!WebPush.allowedEndpoint(s.endpoint())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This browser's notification service isn't supported.");
        }
        Long userId = Long.valueOf(token.getSubject());
        String p256dh = s.keys().p256dh().replace("=", "");
        String auth = s.keys().auth().replace("=", "");
        subscriptions.findByEndpoint(s.endpoint()).ifPresentOrElse(
                existing -> existing.set(userId, p256dh, auth), // the browser now belongs to whoever signed in on it
                () -> subscriptions.save(new PushSubscription(userId, s.endpoint(), p256dh, auth)));
        List<PushSubscription> mine = subscriptions.findByUserIdOrderByIdDesc(userId);
        if (mine.size() > MOST_DEVICES) subscriptions.deleteAll(mine.subList(MOST_DEVICES, mine.size()));
    }

    /** On sign-out, and when the customer turns them off: this browser stops getting this customer's notifications. */
    @PostMapping("/off")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void turnOff(@AuthenticationPrincipal Jwt token, @Valid @RequestBody Endpoint e) {
        subscriptions.deleteByEndpointAndUserId(e.endpoint(), Long.valueOf(token.getSubject()));
    }
}
