package com.shop.model;

import jakarta.persistence.*;

/** A key the shop makes for itself and must keep across restarts, such as the one for app notifications. */
@Entity
@Table(name = "shop_secrets")
public class StoredSecret {
    @Id
    @Column(length = 60)
    private String name;

    @Column(name = "secret_value", nullable = false, length = 4000)
    private String value;

    protected StoredSecret() {}

    public StoredSecret(String name, String value) {
        this.name = name;
        this.value = value;
    }

    public String getName() { return name; }
    public String getValue() { return value; }
}
