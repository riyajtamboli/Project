package com.shop.repo;

import com.shop.model.ShopSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShopSettingsRepository extends JpaRepository<ShopSettings, Long> {
    /** The one row, or the defaults if the owner never changed anything. */
    default ShopSettings current() {
        return findById(1L).orElseGet(ShopSettings::new);
    }
}
