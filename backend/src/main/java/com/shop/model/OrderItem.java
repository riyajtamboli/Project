package com.shop.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/**
 * Name, price and GST details are copied at purchase time, so later product edits never change old orders.
 * hsnCode and gstRate are empty on orders placed before the product had them.
 * variantId is the choice bought, such as a size; productName then ends with it, like "Notebook (200 pages)".
 */
@Embeddable
public record OrderItem(
        @Column(nullable = false) Long productId,
        @Column(nullable = false, length = 150) String productName,
        @Column(nullable = false, precision = 12, scale = 2) BigDecimal unitPrice,
        @Column(nullable = false) Integer quantity,
        @Column(length = 8) String hsnCode,
        @Column(precision = 5, scale = 2) BigDecimal gstRate,
        Long variantId) {

    public OrderItem(Long productId, String productName, BigDecimal unitPrice, Integer quantity, String hsnCode, BigDecimal gstRate) {
        this(productId, productName, unitPrice, quantity, hsnCode, gstRate, null);
    }

    public BigDecimal amount() {
        return unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
