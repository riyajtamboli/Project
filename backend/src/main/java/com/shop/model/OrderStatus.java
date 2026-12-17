package com.shop.model;

public enum OrderStatus {
    PLACED, SHIPPED, DELIVERED, CANCELLED;

    public boolean canBecome(OrderStatus next) {
        return switch (this) {
            case PLACED -> next == SHIPPED || next == CANCELLED;
            case SHIPPED -> next == DELIVERED || next == CANCELLED;
            case DELIVERED, CANCELLED -> false;
        };
    }
}
