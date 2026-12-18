package com.shop.web;

import com.shop.model.SaleBanner;
import com.shop.repo.SaleBannerRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The home page banner: the owner edits it; /api/config hands it to visitors on the days it shows. */
@RestController
@RequestMapping("/api/admin/banner")
class BannerController {

    record BannerView(String title, String text, String link, String linkLabel, String theme,
                      LocalDate firstDay, LocalDate lastDay, boolean active, boolean showingToday) {
        static BannerView of(SaleBanner b) {
            return new BannerView(b.getTitle(), b.getText(), b.getLink(), b.getLinkLabel(), b.getTheme(),
                    b.getFirstDay(), b.getLastDay(), b.isActive(), b.showsOn(today()));
        }
    }

    record BannerRequest(
            @NotNull @Size(max = 80, message = "Keep the title to 80 characters") String title,
            @NotNull @Size(max = 160, message = "Keep it to 160 characters") String text,
            @NotNull @Pattern(regexp = "^$|^/(?!/)\\S*$", message = "Use a page of this shop, starting with /") @Size(max = 200) String link,
            @NotNull @Size(max = 30, message = "Keep the button to 30 characters") String linkLabel,
            @NotNull @Pattern(regexp = "festival|school|sale", message = "Choose a colour") String theme,
            LocalDate firstDay, LocalDate lastDay, boolean active) {}

    /** What visitors see, if anything shows today. */
    record Shown(String title, String text, String link, String linkLabel, String theme) {}

    private final SaleBannerRepository banners;

    BannerController(SaleBannerRepository banners) {
        this.banners = banners;
    }

    static LocalDate today() {
        return LocalDate.now(ZoneId.of("Asia/Kolkata"));
    }

    @GetMapping
    BannerView get() {
        return BannerView.of(banners.findById(1L).orElseGet(SaleBanner::new));
    }

    @PutMapping
    @Transactional
    BannerView save(@Valid @RequestBody BannerRequest r) {
        if (r.active() && r.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add a title before turning the banner on.");
        }
        if (r.firstDay() != null && r.lastDay() != null && r.lastDay().isBefore(r.firstDay())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The last day can't be before the first day.");
        }
        if (!r.link().isBlank() && r.linkLabel().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add the button words for the link, like Shop now.");
        }
        SaleBanner banner = banners.findById(1L).orElseGet(SaleBanner::new);
        banner.set(r.title().strip(), r.text().strip(), r.link().strip(), r.linkLabel().strip(), r.theme(), r.firstDay(), r.lastDay(), r.active());
        return BannerView.of(banners.save(banner));
    }

    record Active(boolean active) {}

    /** The on/off switch alone, so unsaved changes in the form are never saved by it. */
    @PutMapping("/active")
    @Transactional
    BannerView switchOnOff(@RequestBody Active r) {
        SaleBanner banner = banners.findById(1L).orElseGet(SaleBanner::new);
        if (r.active() && banner.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write a title and save the banner before turning it on.");
        }
        banner.setActive(r.active());
        return BannerView.of(banners.save(banner));
    }

    static Shown shown(SaleBannerRepository banners) {
        return banners.findById(1L).filter(b -> b.showsOn(today()))
                .map(b -> new Shown(b.getTitle(), b.getText(), b.getLink(), b.getLinkLabel(), b.getTheme()))
                .orElse(null);
    }
}
