package com.shop.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/** The one banner across the top of the home page, for a festival or a sale. Shown only between its days. */
@Entity
@Table(name = "sale_banner")
public class SaleBanner {
    @Id
    private Long id = 1L;

    @Column(nullable = false, length = 80)
    private String title = "";

    @Column(nullable = false, length = 160)
    private String text = "";

    /** A page in the shop to send people to, like /?category=Stationery, or empty for none. */
    @Column(nullable = false, length = 200)
    private String link = "";

    @Column(nullable = false, length = 30)
    private String linkLabel = "";

    /** festival, school or sale: decides the colours. */
    @Column(nullable = false, length = 20)
    private String theme = "festival";

    private LocalDate firstDay;
    private LocalDate lastDay;

    @Column(nullable = false)
    private boolean active;

    public SaleBanner() {}

    public boolean showsOn(LocalDate day) {
        return active && !title.isBlank() && (firstDay == null || !day.isBefore(firstDay)) && (lastDay == null || !day.isAfter(lastDay));
    }

    public void set(String title, String text, String link, String linkLabel, String theme, LocalDate firstDay, LocalDate lastDay, boolean active) {
        this.title = title;
        this.text = text;
        this.link = link;
        this.linkLabel = linkLabel;
        this.theme = theme;
        this.firstDay = firstDay;
        this.lastDay = lastDay;
        this.active = active;
    }

    public String getTitle() { return title; }
    public String getText() { return text; }
    public String getLink() { return link; }
    public String getLinkLabel() { return linkLabel; }
    public String getTheme() { return theme; }
    public LocalDate getFirstDay() { return firstDay; }
    public LocalDate getLastDay() { return lastDay; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
