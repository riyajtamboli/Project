package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "products")
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Goes up on every change, so two people cannot silently overwrite each other. */
    @Version
    @Column(nullable = false)
    private Long version;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 2000)
    private String description;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    private int stock;

    @Column(length = 500)
    private String imageUrl;

    /** For GST invoices: the HSN code and the GST rate in percent. Empty until the owner fills them in. */
    @Column(length = 8)
    private String hsnCode;

    @Column(precision = 5, scale = 2)
    private BigDecimal gstRate;

    /** Hidden products stay in the database so old orders keep their history. */
    @Column(nullable = false)
    private boolean active = true;

    public Product() {}

    public Product(String name, String description, String category, String price, int stock, String imageUrl) {
        this.name = name;
        this.description = description;
        this.category = category;
        this.price = new BigDecimal(price);
        this.stock = stock;
        this.imageUrl = imageUrl;
    }

    public Long getId() { return id; }
    public Long getVersion() { return version; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public int getStock() { return stock; }
    public void setStock(int stock) { this.stock = stock; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getHsnCode() { return hsnCode; }
    public void setHsnCode(String hsnCode) { this.hsnCode = hsnCode; }
    public BigDecimal getGstRate() { return gstRate; }
    public void setGstRate(BigDecimal gstRate) { this.gstRate = gstRate; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
