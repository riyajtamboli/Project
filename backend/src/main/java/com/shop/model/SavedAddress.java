package com.shop.model;

import jakarta.persistence.*;

@Entity
@Table(name = "saved_addresses", indexes = @Index(columnList = "userId"))
public class SavedAddress {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Embedded
    private Address address;

    protected SavedAddress() {}

    public SavedAddress(Long userId, Address address) {
        this.userId = userId;
        this.address = address;
    }

    public Long getId() { return id; }
    public Address getAddress() { return address; }
    public void setAddress(Address address) { this.address = address; }
}
