package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** A message to a customer about one of their orders, or about a product they asked to hear about. */
@Entity
@Table(name = "notifications", indexes = @Index(columnList = "userId"))
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    private Long orderId;

    private Long productId;

    @Column(nullable = false, length = 200)
    private String message;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private boolean seen;

    protected Notification() {}

    public Notification(Long userId, Long orderId, String message) {
        this.userId = userId;
        this.orderId = orderId;
        this.message = message;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public static Notification aboutProduct(Long userId, Long productId, String message) {
        Notification n = new Notification(userId, null, message);
        n.productId = productId;
        return n;
    }

    public Long getUserId() { return userId; }
    public Long getOrderId() { return orderId; }
    public Long getProductId() { return productId; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
    public boolean isSeen() { return seen; }
}
