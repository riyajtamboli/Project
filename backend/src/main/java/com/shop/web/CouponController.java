package com.shop.web;

import com.shop.model.Coupon;
import com.shop.repo.CouponRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Coupons: customers see the ones that work now; the owner creates them and turns them on or off. */
@RestController
@RequestMapping("/api")
class CouponController {

    private final CouponRepository coupons;

    private final com.shop.repo.OrderRepository orders;

    CouponController(CouponRepository coupons, com.shop.repo.OrderRepository orders) {
        this.coupons = coupons;
        this.orders = orders;
    }

    record CouponRequest(
            @NotNull @Pattern(regexp = "^[A-Za-z0-9]{3,20}$", message = "Use 3 to 20 letters and numbers, without spaces") String code,
            @NotNull(message = "Enter a percentage") @Min(value = 1, message = "Enter 1 to 90") @Max(value = 90, message = "Enter 1 to 90") Integer percentOff,
            @NotNull(message = "Enter an amount, or 0") @DecimalMin(value = "0", message = "Enter an amount, or 0")
            @Digits(integer = 10, fraction = 2, message = "Use at most 2 decimal places") BigDecimal minimumOrder,
            @FutureOrPresent(message = "Choose today or a later day") LocalDate lastDay,
            boolean firstOrderOnly) {}

    record ActiveRequest(boolean active) {}

    record CouponView(Long id, String code, int percentOff, BigDecimal minimumOrder, LocalDate lastDay,
                      boolean active, boolean usable, boolean firstOrderOnly) {
        static CouponView of(Coupon c) {
            return new CouponView(c.getId(), c.getCode(), c.getPercentOff(), c.getMinimumOrder(), c.getLastDay(),
                    c.isActive(), c.isUsable(), c.isFirstOrderOnly());
        }
    }

    @GetMapping("/coupons")
    List<CouponView> usable(@org.springframework.security.core.annotation.AuthenticationPrincipal org.springframework.security.oauth2.jwt.Jwt token) {
        // First-order coupons are hidden from customers who have already ordered.
        boolean ordered = token != null && orders.existsByCustomerIdAndStatusIn(Long.valueOf(token.getSubject()), java.util.EnumSet.of(
                com.shop.model.OrderStatus.AWAITING_PAYMENT, com.shop.model.OrderStatus.PLACED,
                com.shop.model.OrderStatus.SHIPPED, com.shop.model.OrderStatus.DELIVERED));
        return coupons.findAll(newestFirst()).stream()
                .filter(Coupon::isUsable)
                .filter(c -> !(ordered && c.isFirstOrderOnly()))
                .map(CouponView::of).toList();
    }

    @GetMapping("/admin/coupons")
    List<CouponView> all() {
        return coupons.findAll(newestFirst()).stream().map(CouponView::of).toList();
    }

    @PostMapping("/admin/coupons")
    @ResponseStatus(HttpStatus.CREATED)
    CouponView create(@Valid @RequestBody CouponRequest r) {
        String code = r.code().toUpperCase(Locale.ROOT);
        if (coupons.existsByCode(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The code " + code + " already exists. Choose another.");
        }
        Coupon coupon = new Coupon(code, r.percentOff(), r.minimumOrder(), r.lastDay());
        coupon.setFirstOrderOnly(r.firstOrderOnly());
        return CouponView.of(coupons.save(coupon));
    }

    @PutMapping("/admin/coupons/{id}/active")
    CouponView turn(@PathVariable Long id, @RequestBody ActiveRequest r) {
        Coupon c = coupons.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Coupon not found."));
        c.setActive(r.active());
        return CouponView.of(coupons.save(c));
    }

    private static Sort newestFirst() {
        return Sort.by("id").descending();
    }
}
