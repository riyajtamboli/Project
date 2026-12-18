package com.shop.service;

import com.shop.model.DeliveryArea;
import com.shop.repo.DeliveryAreaRepository;
import java.util.Comparator;
import java.util.Optional;
import org.springframework.stereotype.Service;

/** Where the shop delivers. With no areas added, it delivers everywhere and the check is off. */
@Service
public class DeliveryAreas {

    private final DeliveryAreaRepository areas;

    DeliveryAreas(DeliveryAreaRepository areas) {
        this.areas = areas;
    }

    public boolean on() {
        return areas.count() > 0;
    }

    /** The most specific area covering this PIN code, if any. */
    public Optional<DeliveryArea> find(String pincode) {
        if (pincode == null || !pincode.matches("[1-9]\\d{5}")) return Optional.empty();
        return areas.findAll().stream()
                .filter(a -> pincode.startsWith(a.getCode()))
                .max(Comparator.comparingInt(a -> a.getCode().length()));
    }

    /** Whether an order may go to this PIN code. */
    public boolean delivers(String pincode) {
        return !on() || find(pincode).isPresent();
    }
}
