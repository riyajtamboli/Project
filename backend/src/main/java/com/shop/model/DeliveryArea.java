package com.shop.model;

import jakarta.persistence.*;

/**
 * A place the shop delivers to: a full 6-digit PIN code, or the start of one
 * ("411" covers every PIN code beginning with 411). The longest match wins.
 */
@Entity
@Table(name = "delivery_areas")
public class DeliveryArea {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 6)
    private String code;

    @Column(nullable = false)
    private int minDays;

    @Column(nullable = false)
    private int maxDays;

    protected DeliveryArea() {}

    public DeliveryArea(String code, int minDays, int maxDays) {
        this.code = code;
        this.minDays = minDays;
        this.maxDays = maxDays;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public int getMinDays() { return minDays; }
    public int getMaxDays() { return maxDays; }
}
