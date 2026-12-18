package com.shop.web;

import com.shop.model.Address;
import com.shop.model.Order;
import com.shop.model.OrderItem;
import com.shop.model.OrderStatus;
import com.shop.model.PaymentMethod;
import com.shop.service.PaymentService;
import com.shop.model.Product;
import com.shop.model.Role;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** The JSON shapes the API accepts and returns. */
final class Dto {
    private Dto() {}

    record PageOf<T>(List<T> items, int page, int totalPages, long totalItems) {
        static <E, T> PageOf<T> of(Page<E> p, Function<E, T> map) {
            return new PageOf<>(p.getContent().stream().map(map).toList(), p.getNumber(), p.getTotalPages(), p.getTotalElements());
        }
    }

    /** otpLogin, googleClientId, facebookLogin and invoices say which optional features the owner has switched on. */
    record ShopConfig(String name, String currency, BigDecimal deliveryFee, BigDecimal freeDeliveryAbove,
                      boolean otpLogin, boolean smsUpdates, String googleClientId, boolean facebookLogin, boolean invoices,
                      boolean onlinePayment, boolean pincodeCheck) {}

    // ---- accounts ----
    record RegisterRequest(
            @NotBlank(message = "Enter your name") @Size(max = 100) String name,
            @NotBlank(message = "Enter your email") @Email(message = "Enter a valid email address") @Size(max = 190) String email,
            @NotNull @Size(min = 8, max = 72, message = "Use 8 to 72 characters") String password) {}

    /** email may also be a 10-digit mobile number. */
    record LoginRequest(@NotBlank(message = "Enter your email or mobile number") String email,
                        @NotBlank(message = "Enter your password") String password) {}

    /** currentPassword is left out by people who signed up with Google and are setting their first password. */
    record PasswordRequest(String currentPassword,
                           @NotNull @Size(min = 8, max = 72, message = "Use 8 to 72 characters") String newPassword) {}

    /** email is empty for people who signed up with their mobile number. */
    record Session(String token, String name, String email, Role role) {}

    // ---- products ----
    record ProductView(Long id, Long version, String name, String description, String category,
                       BigDecimal price, int stock, String imageUrl, boolean active, String hsnCode, BigDecimal gstRate) {
        static ProductView of(Product p) {
            return new ProductView(p.getId(), p.getVersion(), p.getName(), p.getDescription(), p.getCategory(),
                    p.getPrice(), p.getStock(), p.getImageUrl(), p.isActive(), p.getHsnCode(), p.getGstRate());
        }
    }

    record ProductRequest(
            Long version,
            @NotBlank(message = "Enter a name") @Size(max = 150) String name,
            @NotNull @Size(max = 2000) String description,
            @NotBlank(message = "Enter a category") @Size(max = 60) String category,
            @NotNull(message = "Enter a price") @DecimalMin(value = "0.01", message = "Price must be above zero")
            @Digits(integer = 10, fraction = 2, message = "Use at most 2 decimal places") BigDecimal price,
            @NotNull(message = "Enter the stock") @Min(value = 0, message = "Stock can't be negative") Integer stock,
            @Size(max = 500) @Pattern(regexp = "^$|^/(?!/).*|^https://.*", message = "Use an https:// link") String imageUrl,
            boolean active,
            @Pattern(regexp = "^$|^\\d{4}(\\d{2}){0,2}$", message = "Use 4, 6 or 8 digits") String hsnCode,
            @DecimalMin(value = "0", message = "The rate can't be negative") @DecimalMax(value = "40", message = "Use 40 or less")
            @Digits(integer = 2, fraction = 2, message = "Use at most 2 decimal places") BigDecimal gstRate) {}

    // ---- orders ----
    record CartLine(@NotNull Long productId, @NotNull @Min(1) @Max(99) Integer quantity) {}

    record OrderRequest(@NotEmpty(message = "Your cart is empty") @Size(max = 100) List<@Valid @NotNull CartLine> items,
                        @NotNull @Valid Address address,
                        @NotNull BigDecimal expectedTotal,
                        @Size(max = 20) String couponCode,
                        PaymentMethod paymentMethod) {}

    record PaymentConfirm(@NotBlank String razorpayOrderId, @NotBlank String paymentId, @NotBlank String signature) {}

    record StatusRequest(@NotNull OrderStatus status) {}

    record OrderView(Long id, Instant placedAt, OrderStatus status, String customerEmail, Address address,
                     List<OrderItem> items, BigDecimal subtotal, BigDecimal discount, String couponCode,
                     BigDecimal deliveryFee, BigDecimal total, String invoiceNo, PaymentMethod paymentMethod,
                     boolean paid, String refundStatus, Instant payBy, String paymentId, Instant paidAt, String paidWith) {
        static OrderView of(Order o) {
            return new OrderView(o.getId(), o.getPlacedAt(), o.getStatus(), o.getCustomer().getEmail(), o.getAddress(),
                    List.copyOf(o.getItems()), o.getSubtotal(), o.getDiscount(), o.getCouponCode(),
                    o.getDeliveryFee(), o.getTotal(), o.getInvoiceNo(), o.getPaymentMethod(), o.isPaid(), o.getRefundStatus(),
                    o.getStatus() == OrderStatus.AWAITING_PAYMENT ? o.getPlacedAt().plus(PaymentService.PAY_WITHIN) : null,
                    o.getPaymentId(), o.getPaidAt(), o.getPaidWith());
        }
    }
}
