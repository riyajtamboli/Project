package com.shop.service;

import com.shop.config.ShopProperties;
import com.shop.model.Address;
import com.shop.model.Order;
import com.shop.model.OrderItem;
import com.shop.model.OrderStatus;
import com.shop.model.Product;
import com.shop.model.User;
import com.shop.repo.OrderRepository;
import com.shop.repo.ProductRepository;
import com.shop.repo.UserRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrderService {

    private final OrderRepository orders;
    private final ProductRepository products;
    private final UserRepository users;
    private final ShopProperties shop;

    OrderService(OrderRepository orders, ProductRepository products, UserRepository users, ShopProperties shop) {
        this.orders = orders;
        this.products = products;
        this.users = users;
        this.shop = shop;
    }

    /**
     * Prices always come from the database, never from the browser. If anything fails,
     * the transaction rolls back and all stock is returned.
     */
    @Transactional
    public Order place(Long customerId, Map<Long, Integer> quantities, Address address, BigDecimal expectedTotal) {
        var items = new ArrayList<OrderItem>();
        BigDecimal subtotal = BigDecimal.ZERO;

        // TreeMap: always take stock in the same product order, so simultaneous orders cannot deadlock.
        for (var line : new TreeMap<>(quantities).entrySet()) {
            Product p = products.findByIdAndActiveTrue(line.getKey()).orElseThrow(() ->
                    conflict("An item in your cart is no longer sold. Remove it to continue."));
            int quantity = line.getValue();
            if (products.takeStock(p.getId(), quantity) == 0) {
                throw conflict("There isn't enough stock of " + p.getName() + ". Lower the quantity to continue.");
            }
            items.add(new OrderItem(p.getId(), p.getName(), p.getPrice(), quantity));
            subtotal = subtotal.add(p.getPrice().multiply(BigDecimal.valueOf(quantity)));
        }

        BigDecimal fee = subtotal.compareTo(shop.freeDeliveryAbove()) >= 0 ? BigDecimal.ZERO : shop.deliveryFee();
        if (subtotal.add(fee).compareTo(expectedTotal) != 0) {
            throw conflict("A price changed while you were shopping. Check the new total and order again.");
        }
        User customer = users.findById(customerId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue."));
        return orders.save(new Order(customer, address, items, subtotal, fee));
    }

    @Transactional
    public Order changeStatus(Long orderId, OrderStatus next) {
        Order order = orders.findLocked(orderId).orElseThrow(OrderService::notFound);
        if (!order.getStatus().canBecome(next)) {
            throw conflict("An order that is " + label(order) + " can't be changed to " + next.name().toLowerCase() + ".");
        }
        order.setStatus(next);
        if (next == OrderStatus.CANCELLED) {
            order.getItems().stream()
                    .sorted(Comparator.comparing(OrderItem::productId))
                    .forEach(i -> products.returnStock(i.productId(), i.quantity()));
        }
        return order;
    }

    /** Customers can cancel only their own orders, and only before they ship. */
    @Transactional
    public Order cancelOwn(Long orderId, Long customerId) {
        Order order = orders.findLocked(orderId)
                .filter(o -> o.getCustomer().getId().equals(customerId))
                .orElseThrow(OrderService::notFound);
        if (order.getStatus() != OrderStatus.PLACED) {
            throw conflict("This order is already " + label(order) + ", so it can't be cancelled.");
        }
        return changeStatus(orderId, OrderStatus.CANCELLED);
    }

    private static String label(Order order) {
        return order.getStatus().name().toLowerCase();
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found.");
    }
}
