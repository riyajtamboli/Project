package com.shop.model;

public enum OrderStatus {
    /** Paying online and not paid yet. Stock is held; unpaid orders are cancelled after a while. */
    AWAITING_PAYMENT, PLACED, SHIPPED, DELIVERED, CANCELLED;

    public boolean canBecome(OrderStatus next) {
        return switch (this) {
            case AWAITING_PAYMENT -> next == PLACED || next == CANCELLED;
            case PLACED -> next == SHIPPED || next == CANCELLED;
            case SHIPPED -> next == DELIVERED || next == CANCELLED;
            case DELIVERED, CANCELLED -> false;
        };
    }
}
