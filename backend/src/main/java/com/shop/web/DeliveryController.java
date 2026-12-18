package com.shop.web;

import com.shop.model.DeliveryArea;
import com.shop.repo.DeliveryAreaRepository;
import com.shop.service.DeliveryAreas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** "Do you deliver to my PIN code?" for everyone, and the list of areas for the admin. */
@RestController
@RequestMapping("/api")
class DeliveryController {

    record Answer(String pincode, boolean delivers, Integer minDays, Integer maxDays) {}

    record AreaRequest(
            @Pattern(regexp = "^[1-9]\\d{0,5}$", message = "Enter a PIN code, or its first digits, like 411 for all of 411xxx") String code,
            @Min(value = 0, message = "Days can't be below 0") @Max(value = 30, message = "Enter at most 30 days") int minDays,
            @Min(value = 0, message = "Days can't be below 0") @Max(value = 30, message = "Enter at most 30 days") int maxDays) {}

    record AreaView(Long id, String code, int minDays, int maxDays) {
        static AreaView of(DeliveryArea a) {
            return new AreaView(a.getId(), a.getCode(), a.getMinDays(), a.getMaxDays());
        }
    }

    private final DeliveryAreas delivery;
    private final DeliveryAreaRepository areas;

    DeliveryController(DeliveryAreas delivery, DeliveryAreaRepository areas) {
        this.delivery = delivery;
        this.areas = areas;
    }

    @GetMapping("/delivery/{pincode}")
    Answer check(@PathVariable String pincode) {
        if (!pincode.matches("[1-9]\\d{5}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a 6-digit PIN code.");
        }
        if (!delivery.on()) return new Answer(pincode, true, null, null);
        return delivery.find(pincode)
                .map(a -> new Answer(pincode, true, a.getMinDays(), a.getMaxDays()))
                .orElse(new Answer(pincode, false, null, null));
    }

    @GetMapping("/admin/delivery-areas")
    List<AreaView> all() {
        return areas.findAll(Sort.by("code")).stream().map(AreaView::of).toList();
    }

    @PostMapping("/admin/delivery-areas")
    @ResponseStatus(HttpStatus.CREATED)
    AreaView add(@Valid @RequestBody AreaRequest r) {
        if (r.maxDays() < r.minDays()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The most days can't be fewer than the fewest days.");
        }
        if (areas.existsByCode(r.code())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, r.code() + " is already in the list.");
        }
        return AreaView.of(areas.save(new DeliveryArea(r.code(), r.minDays(), r.maxDays())));
    }

    @DeleteMapping("/admin/delivery-areas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable Long id) {
        areas.deleteById(id);
    }
}
