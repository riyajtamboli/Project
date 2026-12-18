package com.shop.web;

import com.shop.config.ShopProperties;
import com.shop.repo.StoredPhotoRepository;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.regex.Pattern;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * Uploaded product photos, from the database or the data folder. Each upload gets a new random name and never
 * changes, so browsers may keep them for a year.
 */
@RestController
class PhotoController {
    private static final Pattern NAME = Pattern.compile("[0-9a-f-]{36}\\.(jpg|png|webp)");
    private static final CacheControl KEEP = CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

    private final StoredPhotoRepository photos;
    private final ShopProperties shop;

    PhotoController(StoredPhotoRepository photos, ShopProperties shop) {
        this.photos = photos;
        this.shop = shop;
    }

    @GetMapping("/uploads/{name}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> photo(@PathVariable String name) {
        if (!NAME.matcher(name).matches()) return ResponseEntity.notFound().build();
        MediaType type = MediaType.parseMediaType(contentType(name));
        if (shop.photosInDatabase()) {
            var stored = photos.findById(name);
            if (stored.isPresent()) {
                return ResponseEntity.ok().cacheControl(KEEP).contentType(type).body(stored.get().getData());
            }
        }
        // Photos uploaded before switching to the database, or on the computer, are in the data folder.
        Path file = shop.uploadDir().resolve(name).normalize();
        if (file.startsWith(shop.uploadDir()) && Files.isRegularFile(file)) {
            Resource body = new FileSystemResource(file);
            return ResponseEntity.ok().cacheControl(KEEP).contentType(type).body(body);
        }
        return ResponseEntity.notFound().build();
    }

    static String contentType(String name) {
        return name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
    }
}
