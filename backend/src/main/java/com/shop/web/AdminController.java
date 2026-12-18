package com.shop.web;

import com.shop.config.ShopProperties;
import com.shop.model.OrderStatus;
import com.shop.model.Product;
import com.shop.repo.OrderRepository;
import com.shop.repo.ProductRepository;
import com.shop.service.OrderService;
import com.shop.web.Dto.OrderView;
import com.shop.web.Dto.PageOf;
import com.shop.web.Dto.ProductRequest;
import com.shop.web.Dto.ProductView;
import com.shop.web.Dto.StatusRequest;
import jakarta.validation.Valid;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Shop management. SecurityConfig lets only admins reach /api/admin. */
@RestController
@RequestMapping("/api/admin")
class AdminController {

    private final ProductRepository products;
    private final OrderRepository orders;
    private final OrderService orderService;
    private final ShopProperties shop;

    AdminController(ProductRepository products, OrderRepository orders, OrderService orderService, ShopProperties shop) {
        this.products = products;
        this.orders = orders;
        this.orderService = orderService;
        this.shop = shop;
    }

    @GetMapping("/products")
    @Transactional(readOnly = true)
    public List<ProductView> allProducts() {
        return products.findAll(Sort.by("name")).stream().map(ProductView::of).toList();
    }

    @PostMapping("/products")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public ProductView create(@Valid @RequestBody ProductRequest r) {
        return save(new Product(), r);
    }

    @PutMapping("/products/{id}")
    @Transactional
    public ProductView update(@PathVariable Long id, @Valid @RequestBody ProductRequest r) {
        Product p = products.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found."));
        if (!p.getVersion().equals(r.version())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This product changed while you were editing, perhaps because one was sold. Reopen it and try again.");
        }
        return save(p, r);
    }

    private ProductView save(Product p, ProductRequest r) {
        p.setName(r.name().trim());
        p.setDescription(r.description().trim());
        p.setCategory(r.category().trim());
        p.setPrice(r.price());
        p.setStock(r.stock());
        p.setImageUrl(r.imageUrl() == null || r.imageUrl().isBlank() ? null : r.imageUrl().trim());
        p.setActive(r.active());
        p.setHsnCode(r.hsnCode() == null || r.hsnCode().isBlank() ? null : r.hsnCode());
        p.setGstRate(r.gstRate());
        return ProductView.of(products.saveAndFlush(p));
    }

    @PostMapping("/images")
    public Map<String, String> upload(@RequestParam MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        String extension = imageType(bytes);
        if (extension == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a JPG, PNG or WebP photo.");
        }
        String name = UUID.randomUUID() + extension;
        Files.createDirectories(shop.uploadDir());
        Files.write(shop.uploadDir().resolve(name), bytes);
        return Map.of("url", "/uploads/" + name);
    }

    /** Looks at the file's contents, because its name can claim to be anything. */
    private static String imageType(byte[] b) {
        if (b.length < 12) return null;
        String head = new String(b, 0, 12, StandardCharsets.ISO_8859_1);
        if (head.startsWith("ÿØÿ")) return ".jpg";
        if (head.startsWith("\u0089PNG")) return ".png";
        if (head.startsWith("RIFF") && head.endsWith("WEBP")) return ".webp";
        return null;
    }

    @GetMapping("/orders")
    @Transactional(readOnly = true)
    public PageOf<OrderView> orders(@RequestParam(required = false) OrderStatus status,
                                    @RequestParam(defaultValue = "0") int page) {
        var request = PageRequest.of(Math.max(page, 0), 20, Sort.by("id").descending());
        return PageOf.of(status == null ? orders.findAll(request) : orders.findByStatus(status, request), OrderView::of);
    }

    record Sender(String name, String address) {}
    record Labels(Sender from, List<OrderView> orders) {}

    /** Orders to print shipping labels for, in the order asked. */
    @GetMapping("/orders/labels")
    @Transactional(readOnly = true)
    public Labels labels(@RequestParam List<Long> ids) {
        if (ids.isEmpty() || ids.size() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose 1 to 100 orders.");
        }
        var found = new java.util.HashMap<Long, OrderView>();
        orders.findAllById(ids).forEach(o -> found.put(o.getId(), OrderView.of(o)));
        String address = shop.gst().address();
        return new Labels(new Sender(shop.gst().on() && !shop.gst().legalName().isBlank() ? shop.gst().legalName() : shop.name(),
                        address == null || address.isBlank() ? null : address.trim()),
                ids.stream().distinct().map(found::get).filter(java.util.Objects::nonNull).toList());
    }

    @PutMapping("/orders/{id}/status")
    @Transactional
    public OrderView changeStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest r) {
        if (r.status() == OrderStatus.PLACED || r.status() == OrderStatus.AWAITING_PAYMENT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An order paying online becomes placed by itself once it's paid.");
        }
        return OrderView.of(orderService.changeStatus(id, r.status()));
    }
}
