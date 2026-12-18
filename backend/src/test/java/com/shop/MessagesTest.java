package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.model.Product;
import com.shop.repo.ProductRepository;
import com.shop.repo.PushSubscriptionRepository;
import com.shop.service.WebPush;
import com.shop.service.WhatsApp;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** App notifications and WhatsApp order updates reach only the customers who asked for them. */
@SpringBootTest(properties = "shop.whatsapp.mode=log")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MessagesTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;
    @Autowired PushSubscriptionRepository subscriptions;
    @MockitoSpyBean WebPush push;
    @MockitoSpyBean WhatsApp whatsapp;

    Long ruler;

    @BeforeEach
    void setUp() {
        ruler = products.save(new Product("Ruler " + UUID.randomUUID(), "30 cm", "Stationery", "100", 50, null)).getId();
        doNothing().when(push).send(any(), any(), any(), any()); // never call the real push services from a test
    }

    @Test
    void appNotificationsGoToTheBrowsersTurnedOn() throws Exception {
        assertThat(read(get("/api/config"), null).path("pushKey").asText()).hasSize(87); // 65 bytes, base64url

        String asha = customer("Asha");
        String endpoint = "https://fcm.googleapis.com/fcm/send/" + UUID.randomUUID();
        mvc.perform(auth(post("/api/me/push"), asha).content(subscription("https://localhost/api/admin")))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/me/push"), asha).content(subscription(endpoint))).andExpect(status().isNoContent());
        mvc.perform(auth(post("/api/me/push"), asha).content(subscription(endpoint))).andExpect(status().isNoContent()); // again: no duplicate
        assertThat(subscriptions.findByEndpoint(endpoint)).isPresent();

        long id = placeOrder(asha, false);
        verify(push).send(anyLong(), eq("Riyaz General stores"), contains("Order " + id + " is placed"), eq("/orders/" + id));

        // Someone else signs in on the same phone: it becomes theirs
        String ravi = customer("Ravi");
        Long ashaId = subscriptions.findByEndpoint(endpoint).orElseThrow().getUserId();
        mvc.perform(auth(post("/api/me/push"), ravi).content(subscription(endpoint))).andExpect(status().isNoContent());
        assertThat(subscriptions.findByEndpoint(endpoint).orElseThrow().getUserId()).isNotEqualTo(ashaId);
        // Asha can't turn off what is now Ravi's; Ravi signing out does
        mvc.perform(auth(post("/api/me/push/off"), asha).content("{\"endpoint\":\"" + endpoint + "\"}")).andExpect(status().isNoContent());
        assertThat(subscriptions.findByEndpoint(endpoint)).isPresent();
        mvc.perform(auth(post("/api/me/push/off"), ravi).content("{\"endpoint\":\"" + endpoint + "\"}")).andExpect(status().isNoContent());
        assertThat(subscriptions.findByEndpoint(endpoint)).isEmpty();
    }

    @Test
    void whatsAppUpdatesOnlyWhenTickedAtCheckout() throws Exception {
        assertThat(read(get("/api/config"), null).path("whatsappUpdates").asBoolean()).isTrue();
        String admin = login("admin@test.local", "admin-test-password");
        String meera = customer("Meera");

        clearInvocations(whatsapp);
        placeOrder(meera, false);
        verify(whatsapp, never()).sendOrderUpdate(anyString(), anyString(), anyLong(), anyString());
        assertThat(read(get("/api/me/profile"), meera).path("whatsappUpdates").asBoolean()).isFalse();

        long id = placeOrder(meera, true);
        verify(whatsapp).sendOrderUpdate("9876543210", "Meera Joshi", id, "is placed");
        assertThat(read(get("/api/me/profile"), meera).path("whatsappUpdates").asBoolean()).isTrue(); // ticked next time

        mvc.perform(auth(put("/api/admin/orders/" + id + "/status"), admin).content("{\"status\":\"SHIPPED\"}")).andExpect(status().isOk());
        verify(whatsapp).sendOrderUpdate("9876543210", "Meera Joshi", id, "is on its way");
    }

    private long placeOrder(String token, boolean whatsapp) throws Exception {
        String body = """
                {"items":[{"productId":%d,"quantity":1}],"expectedTotal":149,"whatsapp":%s,
                 "address":{"fullName":"Meera Joshi","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(ruler, whatsapp);
        return json.readTree(mvc.perform(auth(post("/api/orders"), token).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
    }

    private static String subscription(String endpoint) {
        return """
                {"endpoint":"%s","keys":{"p256dh":"BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM","auth":"tBHItJI5svbpez7KI4CCXg"}}"""
                .formatted(endpoint);
    }

    private JsonNode read(MockHttpServletRequestBuilder request, String token) throws Exception {
        if (token != null) request = auth(request, token);
        return json.readTree(mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private String customer(String name) throws Exception {
        String email = UUID.randomUUID() + "@test.local";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
        return login(email, "password1");
    }

    private String login(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("token").asText();
    }

    private static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder request, String token) {
        return request.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }
}
