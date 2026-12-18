package com.shop;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.io.UncheckedIOException;
import org.junit.platform.launcher.LauncherSession;
import org.junit.platform.launcher.LauncherSessionListener;

/**
 * mvnw test -Dshop.postgres=true runs every test against a real PostgreSQL started just for the run, set up the way
 * a host sets it up (through DATABASE_URL), so hosting is tested too. Without the flag the tests use H2 as usual.
 */
public class PostgresForTests implements LauncherSessionListener {
    private EmbeddedPostgres postgres;

    @Override
    public void launcherSessionOpened(LauncherSession session) {
        if (!Boolean.getBoolean("shop.postgres") || postgres != null) return;
        try {
            postgres = EmbeddedPostgres.builder().start();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        System.setProperty("DATABASE_URL", "postgresql://postgres:postgres@localhost:" + postgres.getPort()
                + "/postgres?sslmode=disable&channel_binding=require");
        System.setProperty("JWT_SECRET", "a-test-only-secret-that-is-long-enough-1234");
    }

    @Override
    public void launcherSessionClosed(LauncherSession session) {
        if (postgres == null) return;
        try {
            postgres.close();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
