package com.shop.config;

import java.math.BigDecimal;
import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** The "shop:" section of application.yml. */
@ConfigurationProperties("shop")
public record ShopProperties(
        String name,
        String currency,
        BigDecimal deliveryFee,
        BigDecimal freeDeliveryAbove,
        String adminEmail,
        String adminPassword,
        boolean sampleProducts,
        Path dataDir,
        String jwtSecret) {

    public Path uploadDir() {
        return dataDir.resolve("uploads").toAbsolutePath().normalize();
    }
}
