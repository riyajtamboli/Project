package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;

/** One browser or installed app that agreed to show this shop's notifications, for one customer. */
@Entity
@Table(name = "push_subscriptions", indexes = @Index(columnList = "userId"))
public class PushSubscription {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    /** The push service's address for this browser. Unique: a browser belongs to whoever signed in on it last. */
    @Column(nullable = false, unique = true, length = 1000)
    private String endpoint;

    /** The browser's public key and secret, base64url, used to encrypt each message so only it can read it. */
    @Column(nullable = false, length = 100)
    private String p256dh;

    @Column(nullable = false, length = 50)
    private String auth;

    @Column(nullable = false)
    private Instant createdAt;

    protected PushSubscription() {}

    public PushSubscription(Long userId, String endpoint, String p256dh, String auth) {
        this.endpoint = endpoint;
        set(userId, p256dh, auth);
    }

    public void set(Long userId, String p256dh, String auth) {
        this.userId = userId;
        this.p256dh = p256dh;
        this.auth = auth;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getEndpoint() { return endpoint; }
    public String getP256dh() { return p256dh; }
    public String getAuth() { return auth; }
}
