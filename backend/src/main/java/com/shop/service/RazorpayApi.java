package com.shop.service;

import com.shop.config.ShopProperties;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** The few Razorpay calls the shop makes, from the server with the secret key. Amounts are in paise. */
@Component
public class RazorpayApi {

    public record Refund(String id, String status) {}

    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {};

    private final RestClient api;

    RazorpayApi(ShopProperties shop) {
        var keys = shop.razorpay();
        this.api = !keys.on() ? null : RestClient.builder().baseUrl("https://api.razorpay.com/v1")
                .defaultHeaders(h -> h.setBasicAuth(keys.keyId().trim(), keys.keySecret().trim())).build();
    }

    /** Razorpay's order, which fixes the amount the customer can pay. Returns its id. */
    public String createOrder(long amountPaise, String receipt) {
        Map<String, Object> order = call(() -> api.post().uri("/orders").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("amount", amountPaise, "currency", "INR", "receipt", receipt, "payment_capture", 1))
                .retrieve().body(JSON));
        return (String) order.get("id");
    }

    /** The id of a successful payment for the order, if there is one. */
    @SuppressWarnings("unchecked")
    public Optional<String> capturedPayment(String razorpayOrderId) {
        Map<String, Object> page = call(() -> api.get().uri("/orders/{id}/payments", razorpayOrderId).retrieve().body(JSON));
        return ((List<Map<String, Object>>) page.getOrDefault("items", List.of())).stream()
                .filter(p -> "captured".equals(p.get("status")))
                .map(p -> (String) p.get("id")).findFirst();
    }

    /** How a payment was made, in words: "UPI (name@okaxis)" or "Visa debit card ending 1111". Null if unknown. */
    @SuppressWarnings("unchecked")
    public String paidWith(String paymentId) {
        Map<String, Object> p = call(() -> api.get().uri(u -> u.path("/payments/{id}").queryParam("expand[]", "card").build(paymentId))
                .retrieve().body(JSON));
        String method = (String) p.get("method");
        if ("upi".equals(method)) {
            Object vpa = p.get("vpa") != null ? p.get("vpa") : ((Map<String, Object>) p.getOrDefault("upi", Map.of())).get("vpa");
            return vpa == null ? "UPI" : "UPI (" + vpa + ")";
        }
        if ("card".equals(method) && p.get("card") instanceof Map<?, ?> card) {
            String network = card.get("network") == null ? "Card" : String.valueOf(card.get("network"));
            String type = card.get("type") == null ? "" : " " + card.get("type");
            return network + type + " card ending " + card.get("last4");
        }
        return method == null ? null : method.substring(0, 1).toUpperCase() + method.substring(1);
    }

    public Refund refund(String paymentId, long amountPaise) {
        Map<String, Object> r = call(() -> api.post().uri("/payments/{id}/refund", paymentId).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("amount", amountPaise)).retrieve().body(JSON));
        return new Refund((String) r.get("id"), (String) r.get("status"));
    }

    public String refundStatus(String refundId) {
        return (String) call(() -> api.get().uri("/refunds/{id}", refundId).retrieve().body(JSON)).get("status");
    }

    private static Map<String, Object> call(java.util.function.Supplier<Map<String, Object>> request) {
        try {
            Map<String, Object> answer = request.get();
            if (answer == null) throw new IllegalStateException("Razorpay sent an empty answer");
            return answer;
        } catch (RestClientException e) {
            throw new IllegalStateException("Razorpay couldn't be reached or refused: " + e.getMessage(), e);
        }
    }
}
