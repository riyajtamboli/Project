package com.shop.web;

import com.shop.model.Address;
import com.shop.model.Notification;
import com.shop.model.SavedAddress;
import com.shop.model.WishlistItem;
import com.shop.repo.NotificationRepository;
import com.shop.repo.ProductRepository;
import com.shop.repo.SavedAddressRepository;
import com.shop.repo.WishlistRepository;
import com.shop.web.Dto.ProductView;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The signed-in person's saved addresses, wishlist and notifications. */
@RestController
@RequestMapping("/api/me")
class MyAccountController {

    private static final int MAX_ADDRESSES = 20;

    private final SavedAddressRepository addresses;
    private final WishlistRepository wishlist;
    private final NotificationRepository notifications;
    private final ProductRepository products;

    MyAccountController(SavedAddressRepository addresses, WishlistRepository wishlist,
                        NotificationRepository notifications, ProductRepository products) {
        this.addresses = addresses;
        this.wishlist = wishlist;
        this.notifications = notifications;
        this.products = products;
    }

    record AddressView(Long id, Address address) {
        static AddressView of(SavedAddress a) {
            return new AddressView(a.getId(), a.getAddress());
        }
    }

    record NotificationView(Long id, Long orderId, Long productId, String message, Instant createdAt, boolean seen) {
        static NotificationView of(Notification n) {
            return new NotificationView(n.getId(), n.getOrderId(), n.getProductId(), n.getMessage(), n.getCreatedAt(), n.isSeen());
        }
    }

    // ---- addresses ----

    @GetMapping("/addresses")
    @Transactional(readOnly = true)
    public List<AddressView> addresses(@AuthenticationPrincipal Jwt token) {
        return addresses.findByUserIdOrderByIdDesc(userId(token)).stream().map(AddressView::of).toList();
    }

    @PostMapping("/addresses")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public AddressView addAddress(@AuthenticationPrincipal Jwt token, @Valid @RequestBody Address address) {
        var saved = addresses.findByUserIdOrderByIdDesc(userId(token));
        for (SavedAddress a : saved) {
            if (a.getAddress().equals(address)) return AddressView.of(a); // already saved
        }
        if (saved.size() >= MAX_ADDRESSES) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You can save up to " + MAX_ADDRESSES + " addresses. Delete one to add another.");
        }
        return AddressView.of(addresses.save(new SavedAddress(userId(token), address)));
    }

    @PutMapping("/addresses/{id}")
    @Transactional
    public AddressView changeAddress(@AuthenticationPrincipal Jwt token, @PathVariable Long id,
                                     @Valid @RequestBody Address address) {
        SavedAddress saved = ownAddress(token, id);
        saved.setAddress(address);
        return AddressView.of(saved);
    }

    @DeleteMapping("/addresses/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAddress(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        addresses.delete(ownAddress(token, id));
    }

    private SavedAddress ownAddress(Jwt token, Long id) {
        return addresses.findByIdAndUserId(id, userId(token))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found."));
    }

    // ---- wishlist: each call returns the current list ----

    @GetMapping("/wishlist")
    @Transactional(readOnly = true)
    public List<ProductView> wishlist(@AuthenticationPrincipal Jwt token) {
        return wishlist.productsOf(userId(token)).stream().map(ProductView::of).toList();
    }

    @PutMapping("/wishlist/{productId}")
    @Transactional
    public List<ProductView> addToWishlist(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        if (products.findByIdAndActiveTrue(productId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This product isn't available.");
        }
        if (!wishlist.existsByUserIdAndProductId(userId(token), productId)) {
            wishlist.save(new WishlistItem(userId(token), productId));
        }
        return wishlist(token);
    }

    @DeleteMapping("/wishlist/{productId}")
    @Transactional
    public List<ProductView> removeFromWishlist(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        wishlist.deleteByUserIdAndProductId(userId(token), productId);
        return wishlist(token);
    }

    // ---- notifications ----

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public List<NotificationView> notifications(@AuthenticationPrincipal Jwt token) {
        return notifications.findTop50ByUserIdOrderByIdDesc(userId(token)).stream().map(NotificationView::of).toList();
    }

    @GetMapping("/notifications/unread")
    public long unread(@AuthenticationPrincipal Jwt token) {
        return notifications.countByUserIdAndSeenFalse(userId(token));
    }

    @PostMapping("/notifications/seen")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markSeen(@AuthenticationPrincipal Jwt token) {
        notifications.markAllSeen(userId(token));
    }

    private static Long userId(Jwt token) {
        return Long.valueOf(token.getSubject());
    }
}
