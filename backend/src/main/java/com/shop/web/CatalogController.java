package com.shop.web;

import com.shop.config.ShopProperties;
import com.shop.repo.ProductRepository;
import com.shop.service.SmsSender;
import com.shop.web.Dto.PageOf;
import com.shop.web.Dto.ProductView;
import com.shop.web.Dto.ShopConfig;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** What every visitor can see. */
@RestController
@RequestMapping("/api")
class CatalogController {

    private static final int PAGE_SIZE = 24;

    private final ProductRepository products;
    private final ShopProperties shop;
    private final SmsSender sms;
    private final com.shop.service.DeliveryAreas delivery;
    private final com.shop.repo.SaleBannerRepository banners;
    private final com.shop.service.WebPush push;
    private final com.shop.service.WhatsApp whatsapp;
    private final com.shop.repo.ShopSettingsRepository settings;

    CatalogController(ProductRepository products, ShopProperties shop, SmsSender sms, com.shop.service.DeliveryAreas delivery,
                      com.shop.repo.SaleBannerRepository banners, com.shop.service.WebPush push,
                      com.shop.service.WhatsApp whatsapp, com.shop.repo.ShopSettingsRepository settings) {
        this.settings = settings;
        this.push = push;
        this.whatsapp = whatsapp;
        this.banners = banners;
        this.delivery = delivery;
        this.sms = sms;
        this.products = products;
        this.shop = shop;
    }

    @GetMapping("/config")
    ShopConfig config() {
        return new ShopConfig(shop.name(), shop.currency(), shop.deliveryFee(), shop.freeDeliveryAbove(),
                sms.on(), sms.orderUpdates(), shop.googleLogin() ? shop.googleClientId().trim() : null, shop.facebook().on(),
                shop.gst().on(), shop.razorpay().on(), delivery.on(), BannerController.shown(banners),
                push.publicKey(), whatsapp.on(), settings.current().isPointsOn());
    }

    @GetMapping("/categories")
    List<String> categories() {
        return products.categories();
    }

    @GetMapping("/categories/overview")
    List<com.shop.web.Dto.CategoryView> categoryOverview() {
        return products.categoryOverview().stream()
                .map(row -> new com.shop.web.Dto.CategoryView((String) row[0], ((Number) row[1]).longValue(), (String) row[2]))
                .toList();
    }

    @GetMapping("/products")
    PageOf<ProductView> search(@RequestParam(defaultValue = "") String q,
                               @RequestParam(defaultValue = "") String category,
                               @RequestParam(defaultValue = "newest") String sort,
                               @RequestParam(defaultValue = "0") int page) {
        Sort order = switch (sort) {
            case "price-low" -> Sort.by("price").and(Sort.by("id"));
            case "price-high" -> Sort.by("price").descending().and(Sort.by("id"));
            default -> Sort.by("id").descending();
        };
        String pattern = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        return PageOf.of(products.search(category, pattern, PageRequest.of(Math.max(page, 0), PAGE_SIZE, order)), ProductView::of);
    }

    /** Current price and stock for the items in a cart. */
    @GetMapping("/products/by-ids")
    List<ProductView> byIds(@RequestParam List<Long> ids) {
        if (ids.size() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Too many items.");
        return products.findByIdInAndActiveTrue(ids).stream().map(ProductView::of).toList();
    }

    record Suggestion(Long id, String name, String category, BigDecimal price, String imageUrl, boolean inStock) {}

    /** Product names for the search box as someone types: names that start with the words first, then the rest. */
    @GetMapping("/products/suggest")
    List<Suggestion> suggest(@RequestParam(defaultValue = "") String q) {
        String text = q.trim().replaceAll("\\s+", " ");
        if (text.length() < 2 || text.length() > 60) return List.of();
        String lower = text.toLowerCase(Locale.ROOT);
        return products.findTop30ByActiveTrueAndNameContainingIgnoreCase(text).stream()
                .sorted(java.util.Comparator
                        .comparing((com.shop.model.Product p) -> !p.getName().toLowerCase(Locale.ROOT).startsWith(lower))
                        .thenComparing(p -> !(" " + p.getName().toLowerCase(Locale.ROOT)).contains(" " + lower))
                        .thenComparing(p -> p.getStock() == 0)
                        .thenComparing(com.shop.model.Product::getName))
                .limit(6)
                .map(p -> new Suggestion(p.getId(), p.getName(), p.getCategory(), p.getPrice(), p.getImageUrl(), p.getStock() > 0))
                .toList();
    }

    @GetMapping("/products/{id}")
    ProductView one(@PathVariable Long id) {
        return products.findByIdAndActiveTrue(id).map(ProductView::of)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This product isn't available."));
    }
}
