package com.shop.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/** Name and price are copied at purchase time, so later product edits never change old orders. */
@Embeddable
public record OrderItem(
        @Column(nullable = false) Long productId,
        @Column(nullable = false, length = 150) String productName,
        @Column(nullable = false, precision = 12, scale = 2) BigDecimal unitPrice,
        @Column(nullable = false) Integer quantity) {
}
