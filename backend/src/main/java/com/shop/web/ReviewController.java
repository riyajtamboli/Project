package com.shop.web;

import com.shop.model.Review;
import com.shop.model.StockAlert;
import com.shop.repo.OrderRepository;
import com.shop.repo.ProductRepository;
import com.shop.repo.ReviewRepository;
import com.shop.repo.StockAlertRepository;
import com.shop.repo.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Reviews (only by customers who received the product) and "tell me when it's back". */
@RestController
@RequestMapping("/api")
class ReviewController {

    record ReviewView(Long id, String author, int rating, String text, Instant date) {
        static ReviewView of(Review r) {
            return new ReviewView(r.getId(), r.getAuthor(), r.getRating(), r.getText(), r.getUpdatedAt());
        }
    }
    record Reviews(Double average, int count, long[] stars, List<ReviewView> items, int page, int totalPages) {}
    record Mine(boolean canReview, ReviewView review) {}
    record ReviewRequest(
            @NotNull(message = "Choose 1 to 5 stars") @Min(value = 1, message = "Choose 1 to 5 stars") @Max(value = 5, message = "Choose 1 to 5 stars") Integer rating,
            @Size(max = 1000, message = "Keep it to 1000 characters") String text) {}

    private final ReviewRepository reviews;
    private final ProductRepository products;
    private final OrderRepository orders;
    private final UserRepository users;
    private final StockAlertRepository alerts;

    ReviewController(ReviewRepository reviews, ProductRepository products, OrderRepository orders, UserRepository users,
                     StockAlertRepository alerts) {
        this.reviews = reviews;
        this.products = products;
        this.orders = orders;
        this.users = users;
        this.alerts = alerts;
    }

    // ---- reviews ----

    @GetMapping("/products/{id}/reviews")
    @Transactional(readOnly = true)
    public Reviews list(@PathVariable Long id, @RequestParam(defaultValue = "0") int page,
                        @RequestParam(defaultValue = "newest") String sort) {
        long[] stars = new long[5];
        for (Object[] row : reviews.countByRating(id)) stars[((Number) row[0]).intValue() - 1] = ((Number) row[1]).longValue();
        long count = 0, total = 0;
        for (int i = 0; i < 5; i++) {
            count += stars[i];
            total += stars[i] * (i + 1);
        }
        Sort order = switch (sort) {
            case "highest" -> Sort.by(Sort.Direction.DESC, "rating", "updatedAt");
            case "lowest" -> Sort.by(Sort.Direction.ASC, "rating").and(Sort.by(Sort.Direction.DESC, "updatedAt"));
            default -> Sort.by(Sort.Direction.DESC, "updatedAt");
        };
        var found = reviews.findByProductId(id, PageRequest.of(Math.max(page, 0), 10, order.and(Sort.by("id"))));
        return new Reviews(count == 0 ? null : Math.round(total * 10.0 / count) / 10.0, (int) count, stars,
                found.map(ReviewView::of).getContent(), found.getNumber(), found.getTotalPages());
    }

    @GetMapping("/me/reviews/{productId}")
    @Transactional(readOnly = true)
    public Mine mine(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        Long me = userId(token);
        return new Mine(orders.hasReceived(me, productId),
                reviews.findByProductIdAndUserId(productId, me).map(ReviewView::of).orElse(null));
    }

    @PutMapping("/me/reviews/{productId}")
    @Transactional
    public ReviewView write(@AuthenticationPrincipal Jwt token, @PathVariable Long productId, @Valid @RequestBody ReviewRequest r) {
        Long me = userId(token);
        if (!orders.hasReceived(me, productId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can review a product once you've received it.");
        }
        var user = users.findById(me).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue."));
        Review review = reviews.findByProductIdAndUserId(productId, me).orElseGet(() -> new Review(productId, me));
        review.write(shortName(user.getName()), r.rating(), r.text() == null ? "" : r.text().strip());
        try {
            review = reviews.saveAndFlush(review);
        } catch (DataIntegrityViolationException e) { // the same review sent twice at once
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Try saving your review again.");
        }
        recount(productId);
        return ReviewView.of(review);
    }

    @DeleteMapping("/me/reviews/{productId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMine(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        reviews.findByProductIdAndUserId(productId, userId(token)).ifPresent(reviews::delete);
        reviews.flush();
        recount(productId);
    }

    /** For the shop owner: take down a review that is abusive or not about the product. */
    @DeleteMapping("/admin/reviews/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long id) {
        reviews.findById(id).ifPresent(r -> {
            reviews.delete(r);
            reviews.flush();
            recount(r.getProductId());
        });
    }

    private void recount(Long productId) {
        int count = 0, total = 0;
        for (Object[] row : reviews.countByRating(productId)) {
            int n = ((Number) row[1]).intValue();
            count += n;
            total += n * ((Number) row[0]).intValue();
        }
        products.setRatings(productId, count, total);
    }

    /** "Ravi Kulkarni" becomes "Ravi K.", so reviews don't show full names. */
    static String shortName(String name) {
        String[] parts = name == null ? new String[0] : name.strip().split("\\s+");
        if (parts.length == 0 || parts[0].isEmpty()) return "A customer";
        String first = parts[0].length() > 40 ? parts[0].substring(0, 40) : parts[0];
        return parts.length == 1 ? first : first + " " + parts[parts.length - 1].substring(0, 1).toUpperCase() + ".";
    }

    // ---- back in stock ----

    @GetMapping("/me/stock-alerts")
    public List<Long> alerts(@AuthenticationPrincipal Jwt token) {
        return alerts.findByUserId(userId(token)).stream().map(StockAlert::getProductId).toList();
    }

    @PutMapping("/me/stock-alerts/{productId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ask(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        Long me = userId(token);
        if (products.findByIdAndActiveTrue(productId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This product isn't available.");
        }
        if (alerts.existsByProductIdAndUserId(productId, me)) return;
        try {
            alerts.saveAndFlush(new StockAlert(productId, me));
        } catch (DataIntegrityViolationException e) {
            // asked twice at the same moment: already on the list
        }
    }

    @DeleteMapping("/me/stock-alerts/{productId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void stopAsking(@AuthenticationPrincipal Jwt token, @PathVariable Long productId) {
        alerts.deleteByProductIdAndUserId(productId, userId(token));
    }

    private static Long userId(Jwt token) {
        return Long.valueOf(token.getSubject());
    }
}
