package com.shop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** One line in a credit book: goods given on credit, or money paid back. */
@Entity
@Table(name = "udhari_entries", indexes = @Index(columnList = "account_id"))
public class UdhariEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id")
    private UdhariAccount account;

    /** True: goods given on credit (they owe more). False: money received (they owe less). */
    @Column(nullable = false)
    private boolean gave;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(length = 200)
    private String note;

    /** The day it happened, which the owner may write down later. */
    @Column(name = "entry_day", nullable = false)
    private LocalDate day;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected UdhariEntry() {}

    public UdhariEntry(UdhariAccount account, boolean gave, BigDecimal amount, String note, LocalDate day) {
        this.account = account;
        this.gave = gave;
        this.amount = amount;
        this.note = note;
        this.day = day;
    }

    public Long getId() { return id; }
    public UdhariAccount getAccount() { return account; }
    public boolean isGave() { return gave; }
    public BigDecimal getAmount() { return amount; }
    public String getNote() { return note; }
    public LocalDate getDay() { return day; }
    public Instant getCreatedAt() { return createdAt; }
}
