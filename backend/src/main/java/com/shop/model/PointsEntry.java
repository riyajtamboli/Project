package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** One change to a customer's loyalty points, for the history on their account page. */
@Entity
@Table(name = "points_history", indexes = @Index(columnList = "userId"))
public class PointsEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    private Long orderId;

    /** Positive when earned or given back, negative when spent. */
    @Column(nullable = false)
    private int points;

    @Column(nullable = false, length = 20)
    private String reason; // EARNED, SPENT, RETURNED

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected PointsEntry() {}

    public PointsEntry(Long userId, Long orderId, int points, String reason) {
        this.userId = userId;
        this.orderId = orderId;
        this.points = points;
        this.reason = reason;
    }

    public Long getId() { return id; }
    public Long getOrderId() { return orderId; }
    public int getPoints() { return points; }
    public String getReason() { return reason; }
    public Instant getCreatedAt() { return createdAt; }
}
