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
    private final com.shop.service.StockAlerts stockAlerts;
    private final com.shop.repo.StoredPhotoRepository photos;

    AdminController(ProductRepository products, OrderRepository orders, OrderService orderService, ShopProperties shop,
                    com.shop.service.StockAlerts stockAlerts, com.shop.repo.StoredPhotoRepository photos) {
        this.stockAlerts = stockAlerts;
        this.photos = photos;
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
        boolean wasOut = p.getId() != null && (p.getStock() == 0 || !p.isActive());
        p.setName(r.name().trim());
        p.setDescription(r.description().trim());
        p.setCategory(r.category().trim());
        p.setPrice(r.price());
        p.setStock(r.stock());
        p.setImageUrl(r.imageUrl() == null || r.imageUrl().isBlank() ? null : r.imageUrl().trim());
        p.setActive(r.active());
        p.setHsnCode(r.hsnCode() == null || r.hsnCode().isBlank() ? null : r.hsnCode());
        p.setGstRate(r.gstRate());
        p.setImages(r.images() == null ? List.of() : r.images().stream().map(String::trim).distinct().toList());
        var choices = r.variants() == null ? List.<com.shop.web.Dto.VariantRequest>of() : r.variants();
        var labels = new java.util.HashSet<String>();
        for (var c : choices) {
            if (!labels.add(c.label().strip().toLowerCase(java.util.Locale.ROOT))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Two choices are called " + c.label().strip() + ". Give each a different name.");
            }
        }
        if (choices.size() == 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add at least two choices, or remove the one so the product is sold as it is.");
        }
        // An MRP is one printed price, so it only fits a product sold as it is, and must be above our price.
        if (r.mrp() != null && !choices.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A product with choices has no single MRP. Leave the MRP empty.");
        }
        if (r.mrp() != null && r.mrp().compareTo(r.price()) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The MRP must be more than the price, or leave it empty.");
        }
        p.setMrp(r.mrp());
        // With choices, the product's own price and stock are worked out from them.
        p.setVariants(choices.stream().map(c -> new Product.Choice(c.id(), c.label().strip(), c.price(), c.stock())).toList());
        Product saved = products.saveAndFlush(p);
        if (wasOut && saved.getStock() > 0 && saved.isActive()) stockAlerts.restocked(saved.getId());
        return ProductView.of(saved);
    }

    record StockChange(@jakarta.validation.constraints.Min(0) int seen,
                       @jakarta.validation.constraints.Min(value = 0, message = "Stock can't be below 0")
                       @jakarta.validation.constraints.Max(value = 100000, message = "Stock can be at most 100000") int stock) {}

    /** Quick stock change from the product list. Refused if a sale changed it since the owner looked. */
    @PutMapping("/products/{id}/stock")
    @Transactional
    public ProductView setStock(@PathVariable Long id, @Valid @RequestBody StockChange r) {
        Product p = products.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found."));
        if (p.hasVariants()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, p.getName() + " has choices. Change the stock of each choice on its page.");
        }
        if (products.setStock(id, r.seen(), r.stock()) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The stock of " + p.getName() + " changed to " + products.stockOf(id) + " while you were typing, perhaps from a sale. Check it and try again.");
        }
        products.flush();
        Product saved = products.findById(id).orElseThrow();
        if (r.seen() == 0 && r.stock() > 0 && saved.isActive()) stockAlerts.restocked(id);
        return ProductView.of(saved);
    }

    /** Adds and changes many products at once, from a spreadsheet. All or nothing: one bad row stops the lot. */
    @PostMapping("/products/bulk")
    @Transactional
    public com.shop.web.Dto.BulkResult bulk(@Valid @RequestBody com.shop.web.Dto.BulkRequest r) {
        int added = 0, changed = 0;
        var restocked = new java.util.ArrayList<Long>();
        var seen = new java.util.HashSet<Long>();
        for (int i = 0; i < r.rows().size(); i++) {
            var row = r.rows().get(i);
            Product p;
            boolean wasOut = false;
            if (row.id() != null) {
                if (!seen.add(row.id())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Row " + (i + 2) + ": product ID " + row.id() + " is in the file twice.");
                }
                int line = i + 2; // row 1 is the headings
                p = products.findById(row.id()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Row " + line + ": there is no product with ID " + row.id() + ". Leave the ID empty to add it as new."));
                wasOut = p.getStock() == 0 || !p.isActive();
                if (p.hasVariants()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Row " + line + ": " + p.getName()
                            + " has choices such as sizes, each with its own price and stock. Change it on its own page, and take it out of the file.");
                }
                changed++;
            } else {
                p = new Product();
                added++;
            }
            p.setName(row.name().strip());
            p.setDescription(row.description() == null ? "" : row.description().strip());
            p.setCategory(row.category().strip());
            p.setPrice(row.price());
            p.setStock(row.stock());
            p.setImageUrl(row.imageUrl() == null || row.imageUrl().isBlank() ? null : row.imageUrl().strip());
            p.setActive(row.active() == null || row.active());
            p.setHsnCode(row.hsnCode() == null || row.hsnCode().isBlank() ? null : row.hsnCode());
            p.setGstRate(row.gstRate());
            Product saved = products.save(p);
            if (wasOut && saved.getStock() > 0 && saved.isActive()) restocked.add(saved.getId());
        }
        products.flush();
        restocked.forEach(stockAlerts::restocked);
        return new com.shop.web.Dto.BulkResult(added, changed);
    }

    @PostMapping("/images")
    public Map<String, String> upload(@RequestParam MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        String extension = imageType(bytes);
        if (extension == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a JPG, PNG or WebP photo.");
        }
        String name = UUID.randomUUID() + extension;
        if (shop.photosInDatabase()) {
            photos.save(new com.shop.model.StoredPhoto(name, PhotoController.contentType(name), bytes));
        } else {
            Files.createDirectories(shop.uploadDir());
            Files.write(shop.uploadDir().resolve(name), bytes);
        }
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

    /** Who delivers it and how to track it. Can be set before shipping and corrected later. */
    @PutMapping("/orders/{id}/tracking")
    @Transactional
    public OrderView tracking(@PathVariable Long id, @Valid @RequestBody com.shop.web.Dto.TrackingRequest r) {
        var order = orders.findLocked(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found."));
        if (!List.of(OrderStatus.PLACED, OrderStatus.SHIPPED, OrderStatus.DELIVERED).contains(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tracking can only be added to orders that are placed, shipped or delivered.");
        }
        order.setTracking(r.courier().trim(), blankToNull(r.trackingNumber()), blankToNull(r.trackingUrl()));
        return OrderView.of(order);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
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
