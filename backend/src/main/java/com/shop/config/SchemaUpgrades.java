package com.shop.config;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Changes that the automatic table updates can't make to an existing database. Each runs once: it checks first.
 * - Email became optional, for people who sign up with their mobile number.
 * - Order status became plain text, so "waiting for payment" fits.
 * - A notification can be about a product instead of an order.
 */
@Component
@Order(0)
class SchemaUpgrades implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SchemaUpgrades.class);

    private final DataSource data;
    private final JdbcTemplate sql;

    SchemaUpgrades(DataSource data) {
        this.data = data;
        this.sql = new JdbcTemplate(data);
    }

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        try (Connection c = data.getConnection()) {
            DatabaseMetaData meta = c.getMetaData();
            boolean mysql = meta.getDatabaseProductName().toLowerCase().contains("mysql");
            boolean postgres = meta.getDatabaseProductName().toLowerCase().contains("postgres");
            String optional = postgres ? " drop not null" : " set null";
            boolean upper = meta.storesUpperCaseIdentifiers();
            String users = upper ? "USERS" : "users", orders = upper ? "SHOP_ORDERS" : "shop_orders";
            String notes = upper ? "NOTIFICATIONS" : "notifications";

            String db = c.getCatalog();
            if (column(meta, db, users, upper ? "EMAIL" : "email", rs -> rs.getInt("NULLABLE") == DatabaseMetaData.columnNoNulls)) {
                log.info("Making email optional");
                sql.execute(mysql ? "alter table users modify email varchar(190) null"
                        : "alter table users alter column email" + optional);
            }
            if (column(meta, db, notes, upper ? "ORDER_ID" : "order_id", rs -> rs.getInt("NULLABLE") == DatabaseMetaData.columnNoNulls)) {
                log.info("Letting notifications be about products");
                sql.execute(mysql ? "alter table notifications modify order_id bigint null"
                        : "alter table notifications alter column order_id" + optional);
            }
            if (column(meta, db, orders, upper ? "STATUS" : "status", rs -> rs.getString("TYPE_NAME").toLowerCase().startsWith("enum"))) {
                log.info("Making order status plain text");
                sql.execute(mysql ? "alter table shop_orders modify status varchar(20) not null"
                        : "alter table shop_orders alter column status set data type varchar(20)");
            }
        }
    }

    private interface Check {
        boolean test(ResultSet rs) throws SQLException;
    }

    private static boolean column(DatabaseMetaData meta, String db, String table, String column, Check check) throws SQLException {
        try (ResultSet rs = meta.getColumns(db, null, table, column)) {
            return rs.next() && check.test(rs);
        }
    }
}
