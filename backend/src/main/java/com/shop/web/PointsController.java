package com.shop.web;

import com.shop.model.PointsEntry;
import com.shop.repo.PointsEntryRepository;
import com.shop.repo.UserRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in customer's loyalty points: ₹1 for every ₹100 spent, 1 point = ₹1 off a later order. */
@RestController
@RequestMapping("/api/me/points")
class PointsController {

    record Entry(Long orderId, int points, String reason, Instant at) {
        static Entry of(PointsEntry e) {
            return new Entry(e.getOrderId(), e.getPoints(), e.getReason(), e.getCreatedAt());
        }
    }

    record Points(int balance, List<Entry> history) {}

    private final UserRepository users;
    private final PointsEntryRepository history;

    PointsController(UserRepository users, PointsEntryRepository history) {
        this.users = users;
        this.history = history;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Points mine(@AuthenticationPrincipal Jwt token) {
        Long id = Long.valueOf(token.getSubject());
        Integer balance = users.pointsOf(id);
        return new Points(balance == null ? 0 : balance, history.findTop50ByUserIdOrderByIdDesc(id).stream().map(Entry::of).toList());
    }
}
