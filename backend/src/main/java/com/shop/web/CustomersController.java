package com.shop.web;

import com.shop.model.Role;
import com.shop.repo.OrderRepository;
import com.shop.repo.UserRepository;
import com.shop.repo.UserRepository.CustomerRow;
import com.shop.web.Dto.OrderView;
import com.shop.web.Dto.PageOf;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The owner's customer list, biggest spenders first, and each customer's orders. */
@RestController
@RequestMapping("/api/admin/customers")
class CustomersController {

    record Customer(Long id, String name, String email, String phone, long orders, BigDecimal spent, Instant firstOrder, Instant lastOrder) {
        static Customer of(CustomerRow r) {
            return new Customer(r.getId(), r.getName(), r.getEmail(), r.getPhone(), r.getOrders(), r.getSpent(), r.getFirstOrder(), r.getLastOrder());
        }
    }
    record Detail(Long id, String name, String email, boolean emailVerified, String phone, boolean smsUpdates, List<OrderView> orders) {}

    private final UserRepository users;
    private final OrderRepository orders;

    CustomersController(UserRepository users, OrderRepository orders) {
        this.users = users;
        this.orders = orders;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public PageOf<Customer> list(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page) {
        String words = q.strip().toLowerCase(Locale.ROOT);
        String pattern = words.isEmpty() ? "" : "%" + words.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        return PageOf.of(users.customers(pattern, PageRequest.of(Math.max(page, 0), 25)), Customer::of);
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public Detail one(@PathVariable Long id) {
        var u = users.findById(id).filter(x -> x.getRole() == Role.CUSTOMER && !x.isDeleted())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
        return new Detail(u.getId(), u.getName(), u.getEmail(), u.isEmailVerified(), u.getPhone(), u.isSmsUpdates(),
                orders.findByCustomerIdOrderByIdDesc(id).stream().map(OrderView::of).toList());
    }
}
