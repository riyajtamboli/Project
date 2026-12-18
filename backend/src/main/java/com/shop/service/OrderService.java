package com.shop.service;

import com.shop.config.ShopProperties;
import com.shop.model.Address;
import com.shop.model.Coupon;
import com.shop.model.Notification;
import com.shop.model.Order;
import com.shop.model.OrderItem;
import com.shop.model.OrderStatus;
import com.shop.model.PaymentMethod;
import com.shop.model.Product;
import com.shop.model.PointsEntry;
import com.shop.model.User;
import com.shop.model.Variant;
import com.shop.repo.CouponRepository;
import com.shop.repo.OrderRepository;
import com.shop.repo.ProductRepository;
import com.shop.repo.UserRepository;
import com.shop.repo.VariantRepository;
import com.shop.repo.PointsEntryRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Map;
import java.util.TreeMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrderService {
    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orders;
    private final ProductRepository products;
    private final UserRepository users;
    private final CouponRepository coupons;
    private final Notifier notifier;
    private final WhatsApp whatsapp;
    private final ShopProperties shop;
    private final InvoiceService invoices;
    private final SmsSender sms;
    private final RazorpayApi razorpay;
    private final DeliveryAreas delivery;
    private final StockAlerts stockAlerts;
    private final VariantRepository variants;
    private final PointsEntryRepository pointsHistory;
    private final com.shop.repo.ShopSettingsRepository settings;
    private final PaymentWatch paymentWatch;

    OrderService(OrderRepository orders, ProductRepository products, UserRepository users, CouponRepository coupons,
                 Notifier notifier, WhatsApp whatsapp, ShopProperties shop, InvoiceService invoices, SmsSender sms,
                 RazorpayApi razorpay, DeliveryAreas delivery, StockAlerts stockAlerts, VariantRepository variants,
                 PointsEntryRepository pointsHistory, com.shop.repo.ShopSettingsRepository settings, PaymentWatch paymentWatch) {
        this.settings = settings;
        this.paymentWatch = paymentWatch;
        this.variants = variants;
        this.pointsHistory = pointsHistory;
        this.stockAlerts = stockAlerts;
        this.delivery = delivery;
        this.razorpay = razorpay;
        this.invoices = invoices;
        this.sms = sms;
        this.coupons = coupons;
        this.notifier = notifier;
        this.whatsapp = whatsapp;
        this.orders = orders;
        this.products = products;
        this.users = users;
        this.shop = shop;
    }

    /**
     * Prices always come from the database, never from the browser. If anything fails,
     * the transaction rolls back and all stock is returned.
     */
    /** One line of the cart: a product, and its choice if it has choices. Sorted so stock is always taken in the same order. */
    public record Line(Long productId, Long variantId) implements Comparable<Line> {
        private static final Comparator<Line> ORDER = Comparator.comparing(Line::productId)
                .thenComparing(Line::variantId, Comparator.nullsFirst(Comparator.naturalOrder()));

        @Override
        public int compareTo(Line other) {
            return ORDER.compare(this, other);
        }
    }

    /** ₹1 of points for every full ₹100 paid for the items, given when the order is delivered. */
    public static int pointsFor(Order order) {
        return order.getSubtotal().subtract(order.getPriceCut()).max(BigDecimal.ZERO)
                .divideToIntegralValue(BigDecimal.valueOf(100)).intValue();
    }

    @Transactional
    public Order place(Long customerId, Map<Line, Integer> quantities, Address address, BigDecimal expectedTotal,
                       String couponCode, PaymentMethod method, int points) {
        return place(customerId, quantities, address, expectedTotal, couponCode, method, points, false);
    }

    /** whatsappUpdates: the customer ticked "Send updates on WhatsApp", which is also remembered for next time. */
    @Transactional
    public Order place(Long customerId, Map<Line, Integer> quantities, Address address, BigDecimal expectedTotal,
                       String couponCode, PaymentMethod method, int points, boolean whatsappUpdates) {
        if (method == PaymentMethod.ONLINE && !shop.razorpay().on()) {
            throw conflict("Paying online is switched off. Choose cash on delivery.");
        }
        if (!delivery.delivers(address.pincode())) {
            throw conflict("We don't deliver to PIN code " + address.pincode() + " yet. Choose another address.");
        }
        var items = new ArrayList<OrderItem>();
        BigDecimal subtotal = BigDecimal.ZERO;

        // TreeMap: always take stock in the same product order, so simultaneous orders cannot deadlock.
        for (var line : new TreeMap<>(quantities).entrySet()) {
            Product p = products.findByIdAndActiveTrue(line.getKey().productId()).orElseThrow(() ->
                    conflict("An item in your cart is no longer sold. Remove it to continue."));
            int quantity = line.getValue();
            Long variantId = line.getKey().variantId();
            String name = p.getName();
            BigDecimal price = p.getPrice();
            if (p.hasVariants() || variantId != null) {
                Variant v = variantId == null ? null : variants.findSold(variantId, p.getId()).orElse(null);
                if (v == null) throw conflict("Choose a size or type of " + p.getName() + " again in your cart to continue.");
                name = (p.getName() + " (" + v.getLabel() + ")");
                if (name.length() > 150) name = name.substring(0, 150);
                price = v.getPrice();
                if (variants.takeStock(v.getId(), quantity) == 0) {
                    throw conflict("There isn't enough stock of " + name + ". Lower the quantity to continue.");
                }
            }
            // A product with choices keeps their total as its own stock, so it is taken from both.
            if (products.takeStock(p.getId(), quantity) == 0) {
                throw conflict("There isn't enough stock of " + name + ". Lower the quantity to continue.");
            }
            items.add(new OrderItem(p.getId(), name, price, quantity, p.getHsnCode(), p.getGstRate(), variantId));
            subtotal = subtotal.add(price.multiply(BigDecimal.valueOf(quantity)));
        }

        BigDecimal fee = subtotal.compareTo(shop.freeDeliveryAbove()) >= 0 ? BigDecimal.ZERO : shop.deliveryFee();
        User customer = users.findById(customerId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue."));
        Order order = new Order(customer, address, items, subtotal, fee, method);
        if (order.getStatus() == OrderStatus.AWAITING_PAYMENT) Notifier.afterCommit(paymentWatch::expectWork);
        if (whatsapp.on()) {
            order.setWhatsappUpdates(whatsappUpdates);
            customer.setWhatsappUpdates(whatsappUpdates);
        }
        if (couponCode != null && !couponCode.isBlank()) {
            order.applyCoupon(usableCoupon(couponCode, subtotal, customerId));
        }
        if (points > 0) {
            if (!settings.current().isPointsOn()) {
                throw conflict("Loyalty points are switched off at the moment. Your points are kept; place the order without them.");
            }
            if (BigDecimal.valueOf(points).compareTo(order.getItemsAfterCoupon()) > 0) {
                throw conflict("You can use at most " + order.getItemsAfterCoupon().intValue() + " points on this order.");
            }
            if (users.takePoints(customerId, points) == 0) {
                throw conflict("You don't have that many points any more. Check your points and order again.");
            }
            order.usePoints(points);
        }
        if (method == PaymentMethod.ONLINE && order.getTotal().signum() == 0) {
            throw conflict("Your points pay for the whole order, so choose cash on delivery: there will be nothing to pay.");
        }
        if (order.getTotal().compareTo(expectedTotal) != 0) {
            throw conflict("A price changed while you were shopping. Check the new total and order again.");
        }
        orders.save(order);
        if (order.getPointsUsed() > 0) pointsHistory.save(new PointsEntry(customerId, order.getId(), -order.getPointsUsed(), "SPENT"));
        tellCustomer(order);
        return order;
    }

    private Coupon usableCoupon(String code, BigDecimal subtotal, Long customerId) {
        Coupon coupon = coupons.findByCode(code).filter(Coupon::isUsable).orElseThrow(() ->
                conflict("The coupon " + code + " no longer works. Choose another or continue without it."));
        if (coupon.isFirstOrderOnly() && orders.existsByCustomerIdAndStatusIn(customerId, java.util.EnumSet.of(
                OrderStatus.AWAITING_PAYMENT, OrderStatus.PLACED, OrderStatus.SHIPPED, OrderStatus.DELIVERED))) {
            throw conflict("The coupon " + code + " is only for your first order. Continue without it.");
        }
        if (subtotal.compareTo(coupon.getMinimumOrder()) < 0) {
            throw conflict("Your order is too small for the coupon " + code + ".");
        }
        return coupon;
    }

    private void tellCustomer(Order order) {
        if (order.getStatus() == OrderStatus.AWAITING_PAYMENT) return; // nothing to say until it's paid
        String what = switch (order.getStatus()) {
            case PLACED -> order.isPaid() ? "is paid and placed" : "is placed";
            case SHIPPED -> "is on its way";
            case DELIVERED -> "was delivered";
            default -> "is cancelled";
        };
        String more = switch (order.getStatus()) {
            case PLACED -> ". We'll tell you when it ships.";
            case SHIPPED -> order.getCourier() == null ? "."
                    : " with " + order.getCourier() + (order.getTrackingNumber() == null ? "." : ", tracking number " + order.getTrackingNumber() + ". Track it from your order page.");
            case CANCELLED -> order.isPaid() ? ". Your money is being refunded to how you paid; it can take 5 to 7 working days."
                    : order.getPaymentMethod() == PaymentMethod.ONLINE ? ", as it wasn't paid." : ".";
            default -> ".";
        };
        notifier.tell(new Notification(order.getCustomer().getId(), order.getId(), "Order " + order.getId() + " " + what + more));
        User customer = order.getCustomer();
        long orderId = order.getId();
        if (sms.orderUpdates() && customer.isSmsUpdates() && customer.getPhone() != null) {
            String phone = customer.getPhone();
            Notifier.afterCommit(() -> sms.sendOrderUpdate(phone, orderId, what));
        }
        if (whatsapp.on() && order.isWhatsappUpdates()) {
            String phone = order.getAddress().phone();
            String name = order.getAddress().fullName();
            Notifier.afterCommit(() -> whatsapp.sendOrderUpdate(phone, name, orderId, what));
        }
    }

    @Transactional
    public Order changeStatus(Long orderId, OrderStatus next) {
        Order order = orders.findLocked(orderId).orElseThrow(OrderService::notFound);
        if (!order.getStatus().canBecome(next)) {
            throw conflict("An order that is " + label(order) + " can't be changed to " + next.name().toLowerCase() + ".");
        }
        order.setStatus(next);
        if (next == OrderStatus.DELIVERED) invoices.issue(order);
        tellCustomer(order);
        Long customerId = order.getCustomer().getId();
        // While points are switched off, delivered orders earn none; turning them back on doesn't add them later.
        if (next == OrderStatus.DELIVERED && order.getPointsEarned() == null && settings.current().isPointsOn()) {
            int earned = pointsFor(order);
            order.setPointsEarned(earned);
            if (earned > 0) {
                users.addPoints(customerId, earned);
                pointsHistory.save(new PointsEntry(customerId, order.getId(), earned, "EARNED"));
                notifier.tell(new Notification(customerId, order.getId(),
                        "You earned " + earned + (earned == 1 ? " point" : " points") + " (₹" + earned + ") on order " + order.getId() + ". Use them on your next order."));
            }
        }
        if (next == OrderStatus.CANCELLED && order.getPointsUsed() > 0) {
            users.addPoints(customerId, order.getPointsUsed());
            pointsHistory.save(new PointsEntry(customerId, order.getId(), order.getPointsUsed(), "RETURNED"));
        }
        if (next == OrderStatus.CANCELLED && order.isPaid()) refund(order);
        if (next == OrderStatus.CANCELLED) {
            order.getItems().stream()
                    .sorted(Comparator.comparing(OrderItem::productId))
                    .forEach(i -> {
                        Integer before = products.stockOf(i.productId());
                        if (i.variantId() != null) variants.returnStock(i.variantId(), i.quantity());
                        products.returnStock(i.productId(), i.quantity());
                        if (before != null && before == 0) stockAlerts.restocked(i.productId());
                    });
        }
        return order;
    }

    /**
     * Sends the whole amount back to how the customer paid. If Razorpay can't be reached the cancellation is
     * undone, so a paid order is never cancelled without its refund.
     */
    private void refund(Order order) {
        if (order.getRefundId() != null) return;
        try {
            var r = razorpay.refund(order.getPaymentId(), paise(order.getTotal()));
            order.markRefunding(r.id(), r.status());
            Notifier.afterCommit(paymentWatch::expectWork);
        } catch (IllegalStateException e) {
            log.warn("Refund for order {} failed", order.getId(), e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The refund couldn't be started, so the order is not cancelled. Try again in a few minutes.");
        }
    }

    public static long paise(BigDecimal rupees) {
        return rupees.movePointRight(2).longValueExact();
    }

    /** Customers can cancel only their own orders, and only before they ship. */
    @Transactional
    public Order cancelOwn(Long orderId, Long customerId) {
        Order order = orders.findLocked(orderId)
                .filter(o -> o.getCustomer().getId().equals(customerId))
                .orElseThrow(OrderService::notFound);
        if (order.getStatus() != OrderStatus.PLACED && order.getStatus() != OrderStatus.AWAITING_PAYMENT) {
            throw conflict("This order is already " + label(order) + ", so it can't be cancelled.");
        }
        return changeStatus(orderId, OrderStatus.CANCELLED);
    }

    private static String label(Order order) {
        return order.getStatus().name().toLowerCase().replace("_", " ");
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found.");
    }
}
