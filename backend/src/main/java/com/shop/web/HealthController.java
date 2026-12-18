package com.shop.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * For the host's health check and an uptime monitor. It doesn't touch the database, so pinging it every few
 * minutes keeps the website awake without keeping a free database awake too.
 */
@RestController
class HealthController {
    @GetMapping("/healthz")
    public String health() {
        return "ok";
    }
}
