package com.shop.model;

import jakarta.persistence.*;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A product photo kept in the database, for hosting where the server's own disk doesn't last. */
@Entity
@Table(name = "photos")
public class StoredPhoto {
    @Id
    @Column(length = 60)
    private String name;

    @Column(nullable = false, length = 30)
    private String contentType;

    @Column(name = "photo_data", nullable = false, length = 10_000_000)
    @JdbcTypeCode(SqlTypes.VARBINARY)
    @Basic(fetch = FetchType.LAZY)
    private byte[] data;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    protected StoredPhoto() {}

    public StoredPhoto(String name, String contentType, byte[] data) {
        this.name = name;
        this.contentType = contentType;
        this.data = data;
    }

    public String getName() { return name; }
    public String getContentType() { return contentType; }
    public byte[] getData() { return data; }
}
