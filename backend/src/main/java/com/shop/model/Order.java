package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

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
    @JdbcTypeCode(SqlTypes.VARCHAR) // plain text, so new statuses need no database change
    @Column(nullable = false, length = 20)
    private OrderStatus status;

    /** Null on orders placed before online payment existed: those were all cash on delivery. */
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 10)
    private PaymentMethod paymentMethod;

    /** Razorpay's ids, once the customer starts paying and once the payment succeeds. */
    @Column(length = 40, unique = true)
    private String razorpayOrderId;

    @Column(length = 40)
    private String paymentId;

    private Instant paidAt;

    /** How it was paid, as Razorpay reports it, for the receipt. Empty if Razorpay couldn't say. */
    @Column(length = 100)
    private String paidWith;

    /** Set when the money is sent back, after a paid order is cancelled. refundStatus is Razorpay's word for it. */
    @Column(length = 40)
    private String refundId;

    @Column(length = 20)
    private String refundStatus;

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

    /** Set when the order is delivered, if the shop has filled in its GST details. */
    @Column(length = 16, unique = true)
    private String invoiceNo;

    /** The invoice exactly as issued, as JSON, so later changes to products or settings never alter it. */
    @Lob
    @Basic(fetch = FetchType.LAZY)
    private String invoice;

    protected Order() {}

    public void applyCoupon(Coupon coupon) {
        this.couponCode = coupon.getCode();
        this.discount = coupon.discountOn(subtotal);
    }

    public Order(User customer, Address address, List<OrderItem> items, BigDecimal subtotal, BigDecimal deliveryFee,
                 PaymentMethod paymentMethod) {
        this.paymentMethod = paymentMethod;
        this.customer = customer;
        this.address = address;
        this.items = new ArrayList<>(items);
        this.subtotal = subtotal;
        this.deliveryFee = deliveryFee;
        this.placedAt = Instant.now();
        this.status = paymentMethod == PaymentMethod.ONLINE ? OrderStatus.AWAITING_PAYMENT : OrderStatus.PLACED;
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
    public PaymentMethod getPaymentMethod() { return paymentMethod == null ? PaymentMethod.CASH : paymentMethod; }
    public String getRazorpayOrderId() { return razorpayOrderId; }
    public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }
    public String getPaymentId() { return paymentId; }
    public Instant getPaidAt() { return paidAt; }
    public boolean isPaid() { return paidAt != null; }
    public String getPaidWith() { return paidWith; }
    public void setPaidWith(String paidWith) { this.paidWith = paidWith == null || paidWith.length() <= 100 ? paidWith : paidWith.substring(0, 100); }
    public String getRefundId() { return refundId; }
    public String getRefundStatus() { return refundStatus; }
    public void setRefundStatus(String refundStatus) { this.refundStatus = refundStatus; }

    public void markPaid(String paymentId) {
        this.paymentId = paymentId;
        this.paidAt = Instant.now();
    }

    public void markRefunding(String refundId, String status) {
        this.refundId = refundId;
        this.refundStatus = status;
    }

    public String getInvoiceNo() { return invoiceNo; }
    public String getInvoice() { return invoice; }

    public void attachInvoice(String number, String json) {
        this.invoiceNo = number;
        this.invoice = json;
    }

    public BigDecimal getTotal() { return subtotal.subtract(getDiscount()).add(deliveryFee); }
}
