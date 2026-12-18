package com.shop.model;

import jakarta.persistence.*;

/** The last invoice number used in each financial year, such as "26-27". Numbers start again from 1 every April. */
@Entity
@Table(name = "invoice_counters")
public class InvoiceCounter {
    @Id
    @Column(length = 5)
    private String financialYear;

    @Column(nullable = false)
    private int last;

    protected InvoiceCounter() {}

    public InvoiceCounter(String financialYear) {
        this.financialYear = financialYear;
    }

    public int next() {
        return ++last;
    }
}
