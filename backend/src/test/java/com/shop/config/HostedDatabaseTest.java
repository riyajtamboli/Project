package com.shop.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;
import org.junit.jupiter.api.Test;

class HostedDatabaseTest {

    @Test
    void readsNeonsAddress() {
        Map<String, String> p = HostedDatabase.jdbc(
                "postgresql://shop_owner:p%40ss%2Bw0rd@ep-cool-name-123-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require");
        assertEquals("jdbc:postgresql://ep-cool-name-123-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&prepareThreshold=0",
                p.get("spring.datasource.url"));
        assertEquals("shop_owner", p.get("spring.datasource.username"));
        assertEquals("p@ss+w0rd", p.get("spring.datasource.password"));
    }

    @Test
    void addsSslAndKeepsThePort() {
        Map<String, String> p = HostedDatabase.jdbc("postgres://u:pw@db.example.com:6543/shop");
        assertEquals("jdbc:postgresql://db.example.com:6543/shop?sslmode=require", p.get("spring.datasource.url"));
        assertFalse(p.get("spring.datasource.url").contains("prepareThreshold"));
    }

    @Test
    void passesJdbcAddressesThrough() {
        assertEquals("jdbc:postgresql://h/db", HostedDatabase.jdbc("jdbc:postgresql://h/db").get("spring.datasource.url"));
    }

    @Test
    void refusesOtherAddresses() {
        assertThrows(IllegalStateException.class, () -> HostedDatabase.jdbc("mysql://u:p@h/db"));
        assertThrows(IllegalStateException.class, () -> HostedDatabase.jdbc("postgresql://u:p@h"));
    }
}
