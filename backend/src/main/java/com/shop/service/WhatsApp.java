package com.shop.service;

import com.shop.config.ShopProperties;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Order updates on WhatsApp, through Meta's WhatsApp Cloud API (shop.whatsapp.mode: meta), or printed in the
 * server window to try it out (log). WhatsApp only lets a business start a chat with a message template that
 * Meta approved, so each update is the template plus its three values: the customer's name, the order number,
 * and what happened ("is placed", "is on its way", "was delivered", "is cancelled").
 */
@Service
public class WhatsApp {
    private static final Logger log = LoggerFactory.getLogger(WhatsApp.class);

    private final ShopProperties.WhatsApp settings;
    private final RestClient api;

    WhatsApp(ShopProperties shop) {
        this.settings = shop.whatsapp();
        this.api = RestClient.builder().baseUrl("https://graph.facebook.com/" + settings.apiVersion().trim()).build();
        if (settings.mode().equals("log")) {
            log.warn("WhatsApp messages are printed here, not sent (shop.whatsapp.mode: log). Don't use this for real customers.");
        }
    }

    public boolean on() {
        return settings.on();
    }

    /** phone is 10 digits, without +91. Throws if WhatsApp refused it. */
    public void sendOrderUpdate(String phone, String name, long orderId, String what) {
        if (!on()) return;
        String firstName = name == null || name.isBlank() ? "there" : name.trim().split("\\s+")[0];
        if (settings.mode().equals("log")) {
            log.info("WhatsApp message to {} (template {}): {} / {} / {}", phone, settings.template(), firstName, orderId, what);
            return;
        }
        Map<String, Object> body = Map.of(
                "messaging_product", "whatsapp",
                "to", "91" + phone,
                "type", "template",
                "template", Map.of(
                        "name", settings.template().trim(),
                        "language", Map.of("code", settings.language().trim()),
                        "components", List.of(Map.of("type", "body", "parameters", List.of(
                                text(firstName), text(String.valueOf(orderId)), text(what))))));
        try {
            api.post().uri("/{id}/messages", settings.phoneNumberId().trim())
                    .header("Authorization", "Bearer " + settings.accessToken().trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve().toBodilessEntity();
        } catch (RestClientResponseException e) {
            throw new IllegalStateException("WhatsApp refused the message: HTTP " + e.getStatusCode().value() + " " + e.getResponseBodyAsString());
        }
    }

    private static Map<String, String> text(String value) {
        return Map.of("type", "text", "text", value);
    }
}
