package com.shop.model;

import jakarta.persistence.*;
import org.hibernate.annotations.ColumnDefault;

/** Switches the owner changes from Manage shop, kept in one row. */
@Entity
@Table(name = "shop_settings")
public class ShopSettings {
    @Id
    private Long id = 1L;

    /** Loyalty points: earned on delivery and spent at checkout. Off: neither, but balances are kept. */
    @Column(nullable = false)
    @ColumnDefault("true")
    private boolean pointsOn = true;

    public boolean isPointsOn() { return pointsOn; }
    public void setPointsOn(boolean on) { this.pointsOn = on; }
}
