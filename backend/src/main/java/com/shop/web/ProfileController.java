package com.shop.web;

import com.shop.model.OrderStatus;
import com.shop.model.Role;
import com.shop.model.User;
import com.shop.repo.NotificationRepository;
import com.shop.repo.OrderRepository;
import com.shop.repo.SavedAddressRepository;
import com.shop.repo.UserRepository;
import com.shop.repo.WishlistRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The signed-in person's own details, and deleting their account. */
@RestController
@RequestMapping("/api/me")
class ProfileController {

    /** hasPassword is false for accounts made with Google or Facebook, which have none until the person sets one. */
    record Profile(String name, String email, String phone, boolean smsUpdates, boolean hasPassword, boolean google,
                   boolean facebook, boolean whatsappUpdates) {
        static Profile of(User u) {
            return new Profile(u.getName(), u.getEmail(), u.getPhone(), u.isSmsUpdates(), u.hasPassword(),
                    u.getGoogleId() != null, u.getFacebookId() != null, u.isWhatsappUpdates());
        }
    }

    record ProfileRequest(
            @NotBlank(message = "Enter your name") @Size(max = 100) String name,
            @Pattern(regexp = "^$|^[6-9]\\d{9}$", message = "Enter a 10-digit mobile number, or leave it empty") String phone,
            @Email(message = "Enter a valid email address") @Size(max = 190) String email,
            boolean smsUpdates) {}

    /** Accounts with a password confirm with it; accounts without one type their email or mobile number. */
    record DeleteRequest(String password, String confirm) {}

    private final UserRepository users;
    private final OrderRepository orders;
    private final SavedAddressRepository addresses;
    private final WishlistRepository wishlist;
    private final NotificationRepository notifications;
    private final PasswordEncoder encoder;
    private final com.shop.repo.ReviewRepository reviews;
    private final com.shop.repo.StockAlertRepository stockAlerts;
    private final com.shop.repo.PointsEntryRepository pointsHistory;
    private final com.shop.repo.PushSubscriptionRepository push;

    ProfileController(UserRepository users, OrderRepository orders, SavedAddressRepository addresses,
                      WishlistRepository wishlist, NotificationRepository notifications, PasswordEncoder encoder,
                      com.shop.repo.ReviewRepository reviews, com.shop.repo.StockAlertRepository stockAlerts,
                      com.shop.repo.PointsEntryRepository pointsHistory, com.shop.repo.PushSubscriptionRepository push) {
        this.push = push;
        this.pointsHistory = pointsHistory;
        this.reviews = reviews;
        this.stockAlerts = stockAlerts;
        this.users = users;
        this.orders = orders;
        this.addresses = addresses;
        this.wishlist = wishlist;
        this.notifications = notifications;
        this.encoder = encoder;
    }

    @GetMapping("/profile")
    @Transactional(readOnly = true)
    public Profile profile(@AuthenticationPrincipal Jwt token) {
        return Profile.of(me(token));
    }

    @PutMapping("/profile")
    public Profile changeProfile(@AuthenticationPrincipal Jwt token, @Valid @RequestBody ProfileRequest r) {
        var taken = new ResponseStatusException(HttpStatus.CONFLICT, "Another account already uses this mobile number.");
        var emailTaken = new ResponseStatusException(HttpStatus.CONFLICT, "Another account already uses this email.");
        User user = me(token);
        String phone = r.phone() == null || r.phone().isBlank() ? null : r.phone();
        String email = r.email() == null || r.email().isBlank() ? user.getEmail() : r.email().trim().toLowerCase(java.util.Locale.ROOT);
        if (phone != null && !phone.equals(user.getPhone()) && users.existsByPhone(phone)) throw taken;
        if (email != null && !email.equals(user.getEmail()) && users.existsByEmail(email)) throw emailTaken;
        // Every account needs a way to sign in: a mobile number, or an email with a password or Google/Facebook.
        if (phone == null && email == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Keep your mobile number, or add an email first.");
        }
        if (email != null && !email.equals(user.getEmail())) {
            user.setEmail(email);
            user.setEmailVerified(false); // typed in, not confirmed
        }
        user.setName(r.name().trim());
        user.setPhone(phone);
        user.setSmsUpdates(r.smsUpdates() && phone != null);
        try {
            return Profile.of(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException e) { // the same number or email saved by two accounts at once
            throw taken;
        }
    }

    /**
     * Removes the person's name, email, phone, saved addresses, wishlist and notifications. Their orders stay,
     * because the shop must keep its sales records; those keep the delivery address they were sent to.
     */
    @PostMapping("/delete")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@AuthenticationPrincipal Jwt token, @Valid @RequestBody DeleteRequest r) {
        User user = me(token);
        if (user.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The shop owner's account can't be deleted.");
        }
        String typed = r.confirm() == null ? "" : r.confirm().trim();
        if (user.hasPassword() ? r.password() == null || !encoder.matches(r.password(), user.getPasswordHash())
                : !(typed.equalsIgnoreCase(String.valueOf(user.getEmail())) || typed.equals(user.getPhone()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    user.hasPassword() ? "The password is wrong." : "Type it exactly as shown."); 
        }
        if (orders.existsByCustomerIdAndStatusIn(user.getId(), List.of(OrderStatus.AWAITING_PAYMENT, OrderStatus.PLACED, OrderStatus.SHIPPED))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You have an order on its way. Wait until it arrives, or cancel it, then delete your account.");
        }
        addresses.deleteByUserId(user.getId());
        wishlist.deleteByUserId(user.getId());
        notifications.deleteByUserId(user.getId());
        stockAlerts.deleteByUserId(user.getId());
        pointsHistory.deleteByUserId(user.getId());
        push.deleteByUserId(user.getId());
        // Reviews stay, as other shoppers rely on them, but no longer carry the name.
        reviews.findByUserId(user.getId()).forEach(com.shop.model.Review::forgetAuthor);
        user.anonymise();
    }

    private User me(Jwt token) {
        return users.findById(Long.valueOf(token.getSubject()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue."));
    }
}
