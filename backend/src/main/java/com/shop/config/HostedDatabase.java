package com.shop.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Hosting: when DATABASE_URL is set (as Render, Neon, Railway and others give it, for example
 * postgresql://user:password@host/dbname?sslmode=require), the shop uses that PostgreSQL database instead of
 * the file on this computer, and switches to the settings that suit a small hosted server:
 * photos kept in the database (the server's disk is wiped on every restart), no sample products, and
 * trusting the host's proxy for https. Each of those can still be overridden with its own variable.
 * Without DATABASE_URL nothing changes.
 */
public class HostedDatabase implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment env, SpringApplication application) {
        String url = env.getProperty("DATABASE_URL");
        if (url == null || url.isBlank()) return;
        Map<String, Object> p = new LinkedHashMap<>(jdbc(url.strip()));
        p.put("spring.datasource.hikari.maximum-pool-size", "5");
        // Let go of idle connections, so a free database that sleeps when unused (like Neon's) can sleep.
        p.put("spring.datasource.hikari.minimum-idle", "0");
        p.put("spring.datasource.hikari.idle-timeout", "30000");
        p.put("spring.datasource.hikari.connection-timeout", "20000"); // a sleeping database takes a few seconds to wake
        if (env.getProperty("PHOTO_STORAGE") == null) p.put("shop.photo-storage", "database");
        if (env.getProperty("SAMPLE_PRODUCTS") == null) p.put("shop.sample-products", "false");
        if (env.getProperty("FORWARD_HEADERS") == null) p.put("server.forward-headers-strategy", "framework");
        env.getPropertySources().addFirst(new MapPropertySource("hostedDatabase", p));
    }

    /** postgres://user:pass@host:port/db?sslmode=require into the JDBC address, user name and password. */
    static Map<String, String> jdbc(String url) {
        if (url.startsWith("jdbc:")) return Map.of("spring.datasource.url", url);
        URI uri = URI.create(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!scheme.equals("postgres") && !scheme.equals("postgresql") || uri.getHost() == null || uri.getRawPath() == null
                || uri.getRawPath().length() < 2) {
            throw new IllegalStateException("DATABASE_URL should look like postgresql://user:password@host/dbname?sslmode=require");
        }
        List<String> params = new ArrayList<>();
        if (uri.getRawQuery() != null) {
            for (String part : uri.getRawQuery().split("&")) {
                // channel_binding is a libpq setting the Java driver doesn't take under that name.
                if (!part.isBlank() && !part.startsWith("channel_binding=")) params.add(part);
            }
        }
        if (params.stream().noneMatch(s -> s.startsWith("sslmode="))) params.add("sslmode=require");
        // A connection pooler (PgBouncer, as in Neon's "-pooler" addresses) can't keep prepared statements per connection.
        if (uri.getHost().contains("-pooler") || uri.getHost().contains("pgbouncer")) params.add("prepareThreshold=0");

        Map<String, String> out = new LinkedHashMap<>();
        out.put("spring.datasource.url", "jdbc:postgresql://" + uri.getHost() + (uri.getPort() > 0 ? ":" + uri.getPort() : "")
                + uri.getRawPath() + "?" + String.join("&", params));
        String info = uri.getRawUserInfo();
        if (info != null) {
            int colon = info.indexOf(':');
            out.put("spring.datasource.username", decode(colon < 0 ? info : info.substring(0, colon)));
            out.put("spring.datasource.password", colon < 0 ? "" : decode(info.substring(colon + 1)));
        }
        out.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
        return out;
    }

    private static String decode(String s) {
        return URLDecoder.decode(s.replace("+", "%2B"), StandardCharsets.UTF_8);
    }
}
