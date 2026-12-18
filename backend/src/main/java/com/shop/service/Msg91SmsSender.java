package com.shop.service;

import com.shop.config.ShopProperties.Msg91;
import java.util.List;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Sends through MSG91's Flow API. Each message is one of your MSG91 templates, which MSG91 links to your
 * DLT-approved template. The code template uses ##code##; the order template uses ##order## and ##status##.
 */
class Msg91SmsSender implements SmsSender {
    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};

    private final Msg91 settings;
    private final RestClient api;

    Msg91SmsSender(Msg91 settings) {
        this.settings = settings;
        this.api = RestClient.builder().baseUrl("https://control.msg91.com/api/v5")
                .defaultHeader("authkey", settings.authKey().trim()).build();
    }

    @Override
    public boolean on() {
        return true;
    }

    @Override
    public boolean orderUpdates() {
        return settings.orderTemplateId() != null && !settings.orderTemplateId().isBlank();
    }

    @Override
    public void sendCode(String phone, String code) {
        send(settings.codeTemplateId(), Map.of("mobiles", "91" + phone, "code", code));
    }

    @Override
    public void sendOrderUpdate(String phone, long orderId, String what) {
        if (orderUpdates()) send(settings.orderTemplateId(), Map.of("mobiles", "91" + phone, "order", String.valueOf(orderId), "status", what));
    }

    private void send(String templateId, Map<String, String> recipient) {
        Map<String, Object> answer;
        try {
            answer = api.post().uri("/flow").contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("template_id", templateId.trim(), "short_url", "0", "recipients", List.of(recipient)))
                    .retrieve().body(JSON);
        } catch (RestClientException e) {
            throw new IllegalStateException("MSG91 couldn't be reached", e);
        }
        if (answer == null || !"success".equals(answer.get("type"))) {
            throw new IllegalStateException("MSG91 refused the message: " + answer);
        }
    }
}
