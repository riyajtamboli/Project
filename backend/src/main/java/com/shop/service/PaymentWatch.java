package com.shop.service;

import org.springframework.stereotype.Component;

/**
 * Whether the payment tidy-up has anything to look at: orders waiting for payment, or refunds under way.
 * It lets the tidy-up skip the database when there's nothing, so a free database that sleeps when unused can sleep.
 * Starts busy, so the first run after a restart always looks.
 */
@Component
public class PaymentWatch {
    private long changes = 1;
    private long seenIdleAt = 0;

    /** Call after an order waiting for payment or a refund is saved. */
    public synchronized void expectWork() {
        changes++;
    }

    /** A mark to hand back to {@link #idle} once a look found nothing. */
    synchronized long mark() {
        return changes;
    }

    synchronized boolean busy() {
        return seenIdleAt != changes;
    }

    /** Nothing was found by the look that started at mark; anything expected since then still counts. */
    synchronized void idle(long mark) {
        seenIdleAt = mark;
    }
}
