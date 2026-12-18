package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    /** Empty for people who signed up with their mobile number and haven't added one. */
    @Column(unique = true, length = 190)
    private String email;

    /** True when Google or Facebook confirmed the email belongs to this person. Only then may they link to it. */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean emailVerified;

    @Column(nullable = false, length = 100)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    /** Optional, 10 digits. Unique, so it can later be used to sign in. */
    @Column(unique = true, length = 10)
    private String phone;

    /** Google's id for the person, once they have signed in with Google. */
    @Column(unique = true, length = 64)
    private String googleId;

    /** Facebook's id for the person within this shop's Facebook app, once they have signed in with Facebook. */
    @Column(unique = true, length = 64)
    private String facebookId;

    /** Order updates by text message as well as on the website. Off until the customer turns it on. */
    @Column(nullable = false)
    @ColumnDefault("false") // so existing accounts get a value when the column is added
    private boolean smsUpdates;

    /** Ticks "Send updates on WhatsApp" at checkout, as the customer left it last time. */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean whatsappUpdates;

    /** Loyalty points to spend, 1 point = ₹1. Changed only through UserRepository, in one step. */
    @Column(nullable = false)
    @ColumnDefault("0")
    private int points;

    /** Set when the customer deletes their account. Their orders stay, without their name or email. */
    private Instant deletedAt;

    /** Matches no password, because it isn't a BCrypt hash. */
    public static final String NO_PASSWORD = "!";

    protected User() {}

    public User(String name, String email, String passwordHash, Role role) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public boolean isEmailVerified() { return emailVerified; }
    public void setEmailVerified(boolean emailVerified) { this.emailVerified = emailVerified; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public Role getRole() { return role; }
    public void setName(String name) { this.name = name; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getGoogleId() { return googleId; }
    public void setGoogleId(String googleId) { this.googleId = googleId; }
    public String getFacebookId() { return facebookId; }
    public void setFacebookId(String facebookId) { this.facebookId = facebookId; }
    public boolean isSmsUpdates() { return smsUpdates; }
    public boolean isWhatsappUpdates() { return whatsappUpdates; }
    public void setWhatsappUpdates(boolean on) { this.whatsappUpdates = on; }
    public int getPoints() { return points; }
    public void setSmsUpdates(boolean smsUpdates) { this.smsUpdates = smsUpdates; }

    /** False for accounts made by signing in with Google or Facebook, until the person sets a password. */
    public boolean hasPassword() { return !passwordHash.equals(NO_PASSWORD); }

    public boolean isDeleted() { return deletedAt != null; }

    /** Removes everything that identifies the person. NO_PASSWORD matches no password, so nobody can sign in again. */
    public void anonymise() {
        name = "Deleted account";
        email = "deleted-" + id + "@deleted.invalid";
        phone = null;
        googleId = null;
        facebookId = null;
        smsUpdates = false;
        whatsappUpdates = false;
        emailVerified = false;
        points = 0;
        passwordHash = NO_PASSWORD;
        deletedAt = Instant.now();
    }
}
