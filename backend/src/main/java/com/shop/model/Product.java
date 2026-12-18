package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.ColumnDefault;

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

    /** The price printed on the pack (MRP). Empty when the owner hasn't given one; shown only when above the price. */
    @Column(precision = 12, scale = 2)
    private BigDecimal mrp;

    /** More photos after the main one (imageUrl), in the order shown. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "product_images", joinColumns = @JoinColumn(name = "product_id"))
    @OrderColumn(name = "position")
    @Column(name = "url", length = 500, nullable = false)
    @BatchSize(size = 50)
    private List<String> images = new ArrayList<>();

    /** Choices such as sizes, each with its own price and stock. Empty for a product sold as one thing. */
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("position")
    @BatchSize(size = 50)
    private Set<Variant> variants = new LinkedHashSet<>();

    /** Kept up to date by ReviewService, so product lists can show stars without counting reviews each time. */
    @Column(nullable = false)
    @ColumnDefault("0")
    private int reviewCount;

    @Column(nullable = false)
    @ColumnDefault("0")
    private int ratingTotal;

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
    public BigDecimal getMrp() { return mrp; }
    public void setMrp(BigDecimal mrp) { this.mrp = mrp; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public List<String> getImages() { return images; }
    public void setImages(List<String> images) {
        this.images.clear();
        this.images.addAll(images);
    }
    public List<Variant> getVariants() { return variants.stream().sorted(Comparator.comparingInt(Variant::getPosition)).toList(); }
    public boolean hasVariants() { return !variants.isEmpty(); }

    public record Choice(Long id, String label, BigDecimal price, int stock) {}

    /**
     * Replaces the choices: a choice with a known id is changed in place (carts refer to it by id), others are added,
     * and the rest removed. With choices, the product's price becomes the lowest and its stock the total.
     */
    public void setVariants(List<Choice> choices) {
        var byId = new java.util.HashMap<Long, Variant>();
        variants.forEach(v -> byId.put(v.getId(), v));
        var next = new LinkedHashSet<Variant>();
        for (int n = 0; n < choices.size(); n++) {
            Choice c = choices.get(n);
            Variant v = c.id() == null ? null : byId.get(c.id());
            if (v == null) v = new Variant(this);
            v.set(c.label(), c.price(), c.stock(), n);
            next.add(v);
        }
        variants.retainAll(next);
        variants.addAll(next);
        if (!variants.isEmpty()) {
            price = choices.stream().map(Choice::price).min(BigDecimal::compareTo).orElseThrow();
            stock = choices.stream().mapToInt(Choice::stock).sum();
        }
    }

    public int getReviewCount() { return reviewCount; }
    /** The average out of 5, to one decimal, or null with no reviews. */
    public Double getRating() {
        return reviewCount == 0 ? null : Math.round(ratingTotal * 10.0 / reviewCount) / 10.0;
    }
}
