package com.shop.web;

import com.shop.model.ShopSettings;
import com.shop.repo.ShopSettingsRepository;
import com.shop.repo.UserRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The owner switches loyalty points on or off, and sees how many points customers hold. */
@RestController
@RequestMapping("/api/admin/points")
class AdminPointsController {

    record PointsSettings(boolean on, long customers, long points) {}

    record Change(boolean on) {}

    private final ShopSettingsRepository settings;
    private final UserRepository users;

    AdminPointsController(ShopSettingsRepository settings, UserRepository users) {
        this.settings = settings;
        this.users = users;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public PointsSettings get() {
        Object[] held = users.pointsHeld().get(0);
        return new PointsSettings(settings.current().isPointsOn(), ((Number) held[0]).longValue(), ((Number) held[1]).longValue());
    }

    @PutMapping
    @Transactional
    public PointsSettings set(@RequestBody Change c) {
        ShopSettings s = settings.current();
        s.setPointsOn(c.on());
        settings.save(s);
        return get();
    }
}
