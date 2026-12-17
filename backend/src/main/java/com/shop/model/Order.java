package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "shop_orders")
public class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User customer;

    @Column(nullable = false)
    private Instant placedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrderStatus status;

    @Embedded
    private Address address;

    @ElementCollection
    @CollectionTable(name = "shop_order_items", joinColumns = @JoinColumn(name = "order_id"))
    @OrderColumn(name = "line_no")
    @BatchSize(size = 50)
    private List<OrderItem> items = new ArrayList<>();

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal deliveryFee;

    /** Null when no coupon was used, as on every order placed before coupons existed. */
    @Column(precision = 12, scale = 2)
    private BigDecimal discount;

    @Column(length = 20)
    private String couponCode;

    protected Order() {}

    public void applyCoupon(Coupon coupon) {
        this.couponCode = coupon.getCode();
        this.discount = coupon.discountOn(subtotal);
    }

    public Order(User customer, Address address, List<OrderItem> items, BigDecimal subtotal, BigDecimal deliveryFee) {
        this.customer = customer;
        this.address = address;
        this.items = new ArrayList<>(items);
        this.subtotal = subtotal;
        this.deliveryFee = deliveryFee;
        this.placedAt = Instant.now();
        this.status = OrderStatus.PLACED;
    }

    public Long getId() { return id; }
    public User getCustomer() { return customer; }
    public Instant getPlacedAt() { return placedAt; }
    public OrderStatus getStatus() { return status; }
    public void setStatus(OrderStatus status) { this.status = status; }
    public Address getAddress() { return address; }
    public List<OrderItem> getItems() { return items; }
    public BigDecimal getSubtotal() { return subtotal; }
    public BigDecimal getDeliveryFee() { return deliveryFee; }
    public BigDecimal getDiscount() { return discount == null ? BigDecimal.ZERO : discount; }
    public String getCouponCode() { return couponCode; }
    public BigDecimal getTotal() { return subtotal.subtract(getDiscount()).add(deliveryFee); }
}
