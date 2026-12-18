package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

/**
 * One choice of a product, such as "200 pages" or "1 L", with its own price and stock.
 * A product with choices is sold only by choice; its own price and stock are the lowest price and the total stock.
 */
@Entity
@Table(name = "product_variants", indexes = @Index(columnList = "product_id"))
public class Variant {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(nullable = false, length = 40)
    private String label;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    private int stock;

    /** Where it shows in the list of choices, from 0. */
    @Column(nullable = false)
    private int position;

    protected Variant() {}

    Variant(Product product) {
        this.product = product;
    }

    public Long getId() { return id; }
    public Product getProduct() { return product; }
    public String getLabel() { return label; }
    public BigDecimal getPrice() { return price; }
    public int getStock() { return stock; }
    public int getPosition() { return position; }

    void set(String label, BigDecimal price, int stock, int position) {
        this.label = label;
        this.price = price;
        this.stock = stock;
        this.position = position;
    }
}
