package com.shop.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.config.ShopProperties;
import com.shop.model.Order;
import com.shop.model.OrderStatus;
import com.shop.model.User;
import com.shop.repo.OrderRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Paying online with Razorpay. The order is placed first (holding its stock) and waits for payment. The customer pays
 * in Razorpay's window; the payment counts once its signature checks out, or once Razorpay's webhook reports it.
 * Orders still unpaid after {@link #PAY_WITHIN} are cancelled and their stock released. A payment that arrives
 * after that is refunded at once.
 */
@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    public static final Duration PAY_WITHIN = Duration.ofMinutes(30);

    /** What the website needs to open Razorpay's payment window. Amount in paise. */
    public record PaymentStart(String keyId, String razorpayOrderId, long amount, String currency, String shopName,
                               String description, String name, String email, String phone) {}

    private final ShopProperties shop;
    private final RazorpayApi razorpay;
    private final OrderRepository orders;
    private final OrderService orderService;
    private final ObjectMapper json;
    private final TransactionTemplate tx;
    private final PaymentWatch watch;

    PaymentService(ShopProperties shop, RazorpayApi razorpay, OrderRepository orders, OrderService orderService,
                   ObjectMapper json, TransactionTemplate tx, PaymentWatch watch) {
        this.watch = watch;
        this.shop = shop;
        this.razorpay = razorpay;
        this.orders = orders;
        this.orderService = orderService;
        this.json = json;
        this.tx = tx;
    }

    @Transactional
    public PaymentStart start(Long orderId, Long customerId) {
        Order order = ownLocked(orderId, customerId);
        if (order.getStatus() != OrderStatus.AWAITING_PAYMENT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, order.isPaid() ? "This order is already paid." : "This order can't be paid now.");
        }
        if (order.getRazorpayOrderId() == null) {
            try {
                order.setRazorpayOrderId(razorpay.createOrder(OrderService.paise(order.getTotal()), "order-" + order.getId()));
            } catch (IllegalStateException e) {
                log.warn("Couldn't start paying for order {}", order.getId(), e);
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Online payment isn't answering. Try again in a minute.");
            }
        }
        User c = order.getCustomer();
        return new PaymentStart(shop.razorpay().keyId().trim(), order.getRazorpayOrderId(), OrderService.paise(order.getTotal()),
                "INR", shop.name(), "Order " + order.getId(), c.getName(), c.getEmail(), c.getPhone());
    }

    /** Called by the website when Razorpay's window reports success. The signature proves Razorpay sent it. */
    @Transactional
    public Order confirm(Long orderId, Long customerId, String razorpayOrderId, String paymentId, String signature) {
        Order order = ownLocked(orderId, customerId);
        if (!razorpayOrderId.equals(order.getRazorpayOrderId())
                || !matches(hmac(shop.razorpay().keySecret().trim(), razorpayOrderId + "|" + paymentId), signature)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The payment couldn't be confirmed. If money was taken, it will show here within a few minutes.");
        }
        return paid(order, paymentId);
    }

    /** Razorpay's webhook. Unknown events are ignored. False if the signature is wrong. */
    @Transactional
    public boolean webhook(String body, String signature) {
        if (!shop.razorpay().webhook() || signature == null || !matches(hmac(shop.razorpay().webhookSecret().trim(), body), signature)) {
            return false;
        }
        JsonNode event;
        try {
            event = json.readTree(body);
        } catch (java.io.IOException e) {
            return false;
        }
        JsonNode payload = event.path("payload");
        switch (event.path("event").asText()) {
            case "order.paid", "payment.captured" -> {
                String rzOrder = payload.path("payment").path("entity").path("order_id").asText(null);
                String payment = payload.path("payment").path("entity").path("id").asText(null);
                if (rzOrder != null && payment != null) orders.findLockedByRazorpayOrderId(rzOrder).ifPresent(o -> paid(o, payment));
            }
            case "refund.processed", "refund.failed" -> {
                JsonNode refund = payload.path("refund").path("entity");
                orders.findLockedByRefundId(refund.path("id").asText("")).ifPresent(o -> o.setRefundStatus(refund.path("status").asText()));
            }
            default -> { }
        }
        return true;
    }

    /** Records a payment once. Paid in time: the order goes ahead. Paid after it was cancelled: the money goes back. */
    private Order paid(Order order, String paymentId) {
        if (order.isPaid()) return order;
        order.markPaid(paymentId);
        try {
            order.setPaidWith(razorpay.paidWith(paymentId));
        } catch (RuntimeException e) { // only for the receipt; the payment itself is already confirmed
            log.warn("Couldn't read how order {} was paid", order.getId(), e);
        }
        if (order.getStatus() == OrderStatus.AWAITING_PAYMENT) {
            return orderService.changeStatus(order.getId(), OrderStatus.PLACED);
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            log.warn("Order {} was paid after it was cancelled; refunding", order.getId());
            var r = razorpay.refund(paymentId, OrderService.paise(order.getTotal()));
            order.markRefunding(r.id(), r.status());
            Notifier.afterCommit(watch::expectWork);
        }
        return order;
    }

    /** Every 5 minutes: catch payments the website never reported, cancel orders left unpaid, and update refunds. */
    @Scheduled(fixedDelay = 5 * 60 * 1000, initialDelay = 60 * 1000)
    public void tidyUp() {
        if (!shop.razorpay().on() || !watch.busy()) return;
        long mark = watch.mark();
        for (Long id : orders.findIdsByStatusPlacedBefore(OrderStatus.AWAITING_PAYMENT, Instant.now().minus(PAY_WITHIN))) {
            try {
                tx.executeWithoutResult(s -> {
                    Order order = orders.findLocked(id).orElseThrow();
                    if (order.getStatus() != OrderStatus.AWAITING_PAYMENT) return;
                    var payment = order.getRazorpayOrderId() == null ? java.util.Optional.<String>empty()
                            : razorpay.capturedPayment(order.getRazorpayOrderId());
                    if (payment.isPresent()) paid(order, payment.get());
                    else orderService.changeStatus(id, OrderStatus.CANCELLED);
                });
            } catch (RuntimeException e) {
                log.warn("Couldn't check payment for order {}", id, e);
            }
        }
        for (Long id : orders.findIdsWithPendingRefund()) {
            try {
                tx.executeWithoutResult(s -> {
                    Order order = orders.findLocked(id).orElseThrow();
                    order.setRefundStatus(razorpay.refundStatus(order.getRefundId()));
                });
            } catch (RuntimeException e) {
                log.warn("Couldn't check the refund for order {}", id, e);
            }
        }
        if (orders.countByStatus(OrderStatus.AWAITING_PAYMENT) == 0 && orders.findIdsWithPendingRefund().isEmpty()) {
            watch.idle(mark);
        }
    }

    private Order ownLocked(Long orderId, Long customerId) {
        if (!shop.razorpay().on()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Paying online is switched off.");
        return orders.findLocked(orderId).filter(o -> o.getCustomer().getId().equals(customerId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
    }

    static String hmac(String secret, String text) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean matches(String expected, String given) {
        return given != null && MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), given.getBytes(StandardCharsets.UTF_8));
    }
}
