package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "coupons")
public class Coupon {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false)
    private int percentOff;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal minimumOrder;

    /** The last day it works, or null if it never ends. */
    private LocalDate lastDay;

    @Column(nullable = false)
    private boolean active = true;

    /** Works only for someone who hasn't ordered before (orders they cancelled don't count). */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean firstOrderOnly;

    protected Coupon() {}

    public Coupon(String code, int percentOff, BigDecimal minimumOrder, LocalDate lastDay) {
        this.code = code;
        this.percentOff = percentOff;
        this.minimumOrder = minimumOrder;
        this.lastDay = lastDay;
    }

    public boolean isUsable() {
        return active && (lastDay == null || !LocalDate.now().isAfter(lastDay));
    }

    /** Rounded down to a whole rupee. The checkout page (Checkout.jsx) works it out the same way. */
    public BigDecimal discountOn(BigDecimal subtotal) {
        return subtotal.multiply(BigDecimal.valueOf(percentOff)).divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN);
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public int getPercentOff() { return percentOff; }
    public BigDecimal getMinimumOrder() { return minimumOrder; }
    public LocalDate getLastDay() { return lastDay; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public boolean isFirstOrderOnly() { return firstOrderOnly; }
    public void setFirstOrderOnly(boolean firstOrderOnly) { this.firstOrderOnly = firstOrderOnly; }
}
