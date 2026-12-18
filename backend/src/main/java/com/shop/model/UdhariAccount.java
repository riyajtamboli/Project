package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** A person who buys on credit (udhari) at the counter. Their balance is the sum of their entries. */
@Entity
@Table(name = "udhari_accounts")
public class UdhariAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    /** 10-digit Indian mobile number, for calling or a WhatsApp reminder. Optional. */
    @Column(length = 10)
    private String phone;

    @Column(length = 200)
    private String note;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected UdhariAccount() {}

    public UdhariAccount(String name, String phone, String note) {
        set(name, phone, note);
    }

    public void set(String name, String phone, String note) {
        this.name = name;
        this.phone = phone;
        this.note = note;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getPhone() { return phone; }
    public String getNote() { return note; }
    public Instant getCreatedAt() { return createdAt; }
}
