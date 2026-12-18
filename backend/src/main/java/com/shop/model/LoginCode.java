package com.shop.model;

import jakarta.persistence.*;
import java.time.Duration;
import java.time.Instant;

/**
 * The latest sign-in code sent to a mobile number. A row is kept even for numbers with no account, with no code,
 * so the waiting times look the same and nobody can learn which numbers have accounts.
 */
@Entity
@Table(name = "login_codes")
public class LoginCode {
    public static final Duration VALID_FOR = Duration.ofMinutes(5);
    public static final Duration RESEND_AFTER = Duration.ofSeconds(30);
    public static final int MAX_TRIES = 5;
    public static final int MAX_SENDS_PER_DAY = 10;

    @Id
    @Column(length = 10)
    private String phone;

    /** BCrypt hash of the code; null when the number has no account. */
    @Column(length = 100)
    private String codeHash;

    @Column(nullable = false)
    private Instant sentAt;

    @Column(nullable = false)
    private int tries;

    @Column(nullable = false)
    private Instant dayStartedAt;

    @Column(nullable = false)
    private int sendsToday;

    protected LoginCode() {}

    public LoginCode(String phone) {
        this.phone = phone;
        this.sentAt = Instant.EPOCH;
        this.dayStartedAt = Instant.now();
    }

    /** Seconds to wait before another code may be sent, or 0. */
    public long waitSeconds(Instant now) {
        if (!now.isBefore(dayStartedAt.plus(Duration.ofDays(1)))) {
            dayStartedAt = now;
            sendsToday = 0;
        }
        if (sendsToday >= MAX_SENDS_PER_DAY) return Duration.between(now, dayStartedAt.plus(Duration.ofDays(1))).toSeconds() + 1;
        Instant next = sentAt.plus(RESEND_AFTER);
        return now.isBefore(next) ? Duration.between(now, next).toSeconds() + 1 : 0;
    }

    public void replace(String codeHash, Instant now) {
        this.codeHash = codeHash;
        this.sentAt = now;
        this.tries = 0;
        this.sendsToday++;
    }

    /** A code that has run out, been used up or never existed can't be tried. */
    public boolean usable(Instant now) {
        return codeHash != null && tries < MAX_TRIES && now.isBefore(sentAt.plus(VALID_FOR));
    }

    public String getCodeHash() { return codeHash; }
    public void countTry() { tries++; }
    public void spend() { codeHash = null; }
}
