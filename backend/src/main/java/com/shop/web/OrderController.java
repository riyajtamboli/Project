package com.shop.web;

import com.shop.repo.OrderRepository;
import com.shop.service.OrderService;
import com.shop.web.Dto.OrderRequest;
import com.shop.web.Dto.OrderView;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import org.springframework.http.HttpStatus;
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

    OrderController(OrderService service, OrderRepository orders) {
        this.service = service;
        this.orders = orders;
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public OrderView place(@AuthenticationPrincipal Jwt token, @Valid @RequestBody OrderRequest r) {
        var quantities = new LinkedHashMap<Long, Integer>();
        r.items().forEach(i -> quantities.merge(i.productId(), i.quantity(), Integer::sum));
        return OrderView.of(service.place(userId(token), quantities, r.address(), r.expectedTotal(), r.couponCode()));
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

    @PostMapping("/{id}/cancel")
    @Transactional
    public OrderView cancel(@AuthenticationPrincipal Jwt token, @PathVariable Long id) {
        return OrderView.of(service.cancelOwn(id, userId(token)));
    }

    private static Long userId(Jwt token) {
        return Long.valueOf(token.getSubject());
    }
}
