package com.shop.web;

import com.shop.repo.OrderRepository;
import com.shop.service.OrderService;
import com.shop.service.PaymentService;
import com.shop.model.PaymentMethod;
import com.shop.web.Dto.OrderRequest;
import com.shop.web.Dto.OrderView;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import com.shop.model.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** A signed-in customer's own orders. */
@RestController
@RequestMapping("/api/orders")
class OrderController {

    private final OrderService service;
    private final OrderRepository orders;
    private final PaymentService payments;

    OrderController(OrderService service, OrderRepository orders, PaymentService payments) {
        this.payments = payments;
        this.service = service;
        this.orders = orders;
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public OrderView place(@AuthenticationPrincipal Jwt token, @Valid @RequestBody OrderRequest r) {
        var quantities = new LinkedHashMap<OrderService.Line, Integer>();
        r.items().forEach(i -> quantities.merge(new OrderService.Line(i.productId(), i.variantId()), i.quantity(), Integer::sum));
        return OrderView.of(service.place(userId(token), quantities, r.address(), r.expectedTotal(), r.couponCode(),
                r.paymentMethod() == null ? PaymentMethod.CASH : r.paymentMethod(), r.points() == null ? 0 : r.points(),
                Boolean.TRUE.equals(r.whatsapp())));
    }

    /** Opens Razorpay's payment window for an order waiting for payment. */
    @PostMapping("/{id}/payment")
    public PaymentService.PaymentStart startPayment(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        return payments.start(id, userId(token));
    }

    @PostMapping("/{id}/payment/confirm")
    @Transactional
    public OrderView confirmPayment(@AuthenticationPrincipal Jwt token, @PathVariable Long id,
                                    @Valid @RequestBody Dto.PaymentConfirm r) {
        return OrderView.of(payments.confirm(id, userId(token), r.razorpayOrderId(), r.paymentId(), r.signature()));
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<OrderView> mine(@AuthenticationPrincipal Jwt token) {
        return orders.findByCustomerIdOrderByIdDesc(userId(token)).stream().map(OrderView::of).toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public OrderView one(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        return orders.findByIdAndCustomerId(id, userId(token)).map(OrderView::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
    }

    /** The order's GST invoice, for its customer or the shop owner. Exactly as it was issued. */
    @GetMapping(value = "/{id}/invoice", produces = MediaType.APPLICATION_JSON_VALUE)
    @Transactional(readOnly = true)
    public String invoice(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        boolean owner = "ADMIN".equals(token.getClaimAsString("role"));
        return (owner ? orders.findById(id) : orders.findByIdAndCustomerId(id, userId(token)))
                .map(Order::getInvoice)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This order has no invoice."));
    }

    @PostMapping("/{id}/cancel")
    @Transactional
    public OrderView cancel(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        return OrderView.of(service.cancelOwn(id, userId(token)));
    }

    private static Long userId(Jwt token) {
        return Long.valueOf(token.getSubject());
    }
}
