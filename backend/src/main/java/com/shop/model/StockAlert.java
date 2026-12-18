package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** A customer asked to be told when a product is back in stock. Removed once they are told. */
@Entity
@Table(name = "stock_alerts", uniqueConstraints = @UniqueConstraint(columnNames = {"productId", "userId"}),
        indexes = @Index(columnList = "productId"))
public class StockAlert {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long productId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Instant createdAt;

    protected StockAlert() {}

    public StockAlert(Long productId, Long userId) {
        this.productId = productId;
        this.userId = userId;
        this.createdAt = Instant.now();
    }

    public Long getProductId() { return productId; }
    public Long getUserId() { return userId; }
}
