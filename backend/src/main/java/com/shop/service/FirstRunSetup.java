package com.shop.service;

import com.shop.config.ShopProperties;
import com.shop.model.Product;
import com.shop.model.Role;
import com.shop.model.User;
import com.shop.repo.ProductRepository;
import com.shop.repo.UserRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the admin account and the sample products the first time the shop starts. */
@Component
class FirstRunSetup implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(FirstRunSetup.class);

    private final UserRepository users;
    private final ProductRepository products;
    private final PasswordEncoder encoder;
    private final ShopProperties shop;

    private final boolean hosted;

    FirstRunSetup(UserRepository users, ProductRepository products, PasswordEncoder encoder, ShopProperties shop,
                  org.springframework.core.env.Environment env) {
        this.hosted = !env.getProperty("DATABASE_URL", "").isBlank();
        this.users = users;
        this.products = products;
        this.encoder = encoder;
        this.shop = shop;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        if (!users.existsByRole(Role.ADMIN)) createAdmin();
        if (shop.sampleProducts() && products.count() == 0) addSampleProducts();
    }

    private void createAdmin() throws IOException {
        String password = shop.adminPassword();
        if ((password == null || password.isBlank()) && hosted) {
            // A hosted server's disk is wiped on restart, so a password written to a file there would be lost.
            throw new IllegalStateException("Set ADMIN_PASSWORD in your host's environment settings, "
                    + "then deploy again. It becomes the password for " + shop.adminEmail() + ".");
        }
        if (password == null || password.isBlank()) {
            byte[] random = new byte[12];
            new SecureRandom().nextBytes(random);
            password = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
            Path file = shop.dataDir().resolve("admin-password.txt").toAbsolutePath().normalize();
            Files.createDirectories(file.getParent());
            Files.writeString(file, password);
            log.info("Admin account {} created. Its password is in {}", shop.adminEmail(), file);
        }
        users.save(new User("Shop admin", shop.adminEmail().toLowerCase(Locale.ROOT), encoder.encode(password), Role.ADMIN));
    }

    private void addSampleProducts() {
        products.saveAll(List.of(
                new Product("Potted plant", "An easy indoor plant that needs watering once a week.", "Home", "449", 0, "/samples/plant.svg"),
                new Product("Pencil set", "Six HB pencils, pre-sharpened.", "Stationery", "90", 3, "/samples/pencils.svg"),
                new Product("Canvas tote", "Heavy cotton bag with long handles. Holds up to 10 kg.", "Bags", "299", 60, "/samples/tote.svg"),
                new Product("Ruled notebook", "160 pages of thick paper that lies flat when open.", "Stationery", "199", 100, "/samples/notebook.svg"),
                new Product("Steel water bottle", "One litre, double walled. Keeps water cold through the day.", "Kitchen", "799", 25, "/samples/bottle.svg"),
                new Product("Everyday backpack", "20 litre backpack with a padded laptop sleeve.", "Bags", "1899", 18, "/samples/backpack.svg"),
                new Product("Desk lamp", "Adjustable lamp with a warm LED bulb included.", "Home", "1499", 12, "/samples/lamp.svg"),
                new Product("Stoneware mug", "A 350 ml mug with a wide handle. Microwave and dishwasher safe.", "Kitchen", "349", 40, "/samples/mug.svg")));
    }
}
