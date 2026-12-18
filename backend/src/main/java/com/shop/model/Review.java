package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** One customer's stars and words about a product they received. One per customer per product; they can change it. */
@Entity
@Table(name = "reviews", uniqueConstraints = @UniqueConstraint(columnNames = {"productId", "userId"}),
        indexes = @Index(columnList = "productId"))
public class Review {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long productId;

    @Column(nullable = false)
    private Long userId;

    /** As shown: first name and the first letter of the last, like "Ravi K." */
    @Column(nullable = false, length = 60)
    private String author;

    @Column(nullable = false)
    private int rating;

    @Column(nullable = false, length = 1000)
    private String text;

    @Column(nullable = false)
    private Instant updatedAt;

    protected Review() {}

    public Review(Long productId, Long userId) {
        this.productId = productId;
        this.userId = userId;
    }

    public void write(String author, int rating, String text) {
        this.author = author;
        this.rating = rating;
        this.text = text;
        this.updatedAt = Instant.now();
    }

    public void forgetAuthor() {
        this.author = "A former customer";
    }

    public Long getId() { return id; }
    public Long getProductId() { return productId; }
    public Long getUserId() { return userId; }
    public String getAuthor() { return author; }
    public int getRating() { return rating; }
    public String getText() { return text; }
    public Instant getUpdatedAt() { return updatedAt; }
}
