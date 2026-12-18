package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.shop.model.Product;
import com.shop.repo.ProductRepository;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Reviews, back-in-stock alerts and extra product photos. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProductExtrasTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;

    Long ruler;

    @BeforeEach
    void product() {
        ruler = products.save(new Product("Ruler " + UUID.randomUUID(), "30 cm", "Stationery", "100", 5, null)).getId();
    }

    @Test
    void onlyCustomersWhoReceivedItCanReview() throws Exception {
        String alice = customer("Alice Mehta");
        String review = "{\"rating\":4,\"text\":\"Straight and sturdy.\"}";
        mvc.perform(auth(put("/api/me/reviews/" + ruler), alice).content(review)).andExpect(status().isForbidden());

        long id = order(alice);
        assertThat(read(get("/api/me/reviews/" + ruler), alice).path("canReview").asBoolean()).isFalse(); // not delivered yet
        String admin = admin();
        for (String s : new String[] {"SHIPPED", "DELIVERED"}) {
            mvc.perform(auth(put("/api/admin/orders/" + id + "/status"), admin).content("{\"status\":\"" + s + "\"}")).andExpect(status().isOk());
        }
        assertThat(read(get("/api/me/reviews/" + ruler), alice).path("canReview").asBoolean()).isTrue();
        mvc.perform(auth(put("/api/me/reviews/" + ruler), alice).content("{\"rating\":6}")).andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/me/reviews/" + ruler), alice).content(review)).andExpect(status().isOk());
        // Writing again changes the same review
        mvc.perform(auth(put("/api/me/reviews/" + ruler), alice).content("{\"rating\":2,\"text\":\"Bent after a week.\"}")).andExpect(status().isOk());

        JsonNode list = read(get("/api/products/" + ruler + "/reviews"), null);
        assertThat(list.path("count").asInt()).isEqualTo(1);
        assertThat(list.path("average").asDouble()).isEqualTo(2.0);
        assertThat(list.path("stars").get(1).asInt()).isEqualTo(1);
        assertThat(list.path("items").get(0).path("author").asText()).isEqualTo("Alice M.");
        JsonNode product = read(get("/api/products/" + ruler), null);
        assertThat(product.path("rating").asDouble()).isEqualTo(2.0);
        assertThat(product.path("reviewCount").asInt()).isEqualTo(1);

        // The owner can take a review down
        long reviewId = list.path("items").get(0).path("id").asLong();
        mvc.perform(auth(delete("/api/admin/reviews/" + reviewId), alice)).andExpect(status().isForbidden());
        mvc.perform(auth(delete("/api/admin/reviews/" + reviewId), admin)).andExpect(status().isNoContent());
        assertThat(read(get("/api/products/" + ruler), null).path("reviewCount").asInt()).isZero();
        assertThat(read(get("/api/products/" + ruler), null).path("rating").isNull()).isTrue();
    }

    @Test
    void askersAreToldOnceWhenItIsBackInStock() throws Exception {
        String bob = customer("Bob");
        String alice = customer("Alice");
        long id = orderOf(alice, 5, "549"); // takes all 5
        mvc.perform(auth(put("/api/me/stock-alerts/" + ruler), bob)).andExpect(status().isNoContent());
        mvc.perform(auth(put("/api/me/stock-alerts/" + ruler), bob)).andExpect(status().isNoContent()); // asking twice is fine
        assertThat(read(get("/api/me/stock-alerts"), bob).toString()).contains(ruler.toString());

        // Cancelling puts the 5 back: Bob hears about it
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isOk());
        JsonNode notes = read(get("/api/me/notifications"), bob);
        assertThat(notes.get(0).path("message").asText()).endsWith("is back in stock.");
        assertThat(notes.get(0).path("productId").asLong()).isEqualTo(ruler);
        assertThat(read(get("/api/me/stock-alerts"), bob).size()).isZero();

        // The owner restocking also tells people, once
        orderOf(alice, 5, "549");
        mvc.perform(auth(put("/api/me/stock-alerts/" + ruler), bob)).andExpect(status().isNoContent());
        String admin = admin();
        ObjectNode body = (ObjectNode) read(get("/api/products/" + ruler), null);
        body.put("stock", 10);
        body.putArray("images").add("/uploads/side.jpg").add("https://example.com/back.jpg");
        mvc.perform(auth(put("/api/admin/products/" + ruler), admin).content(body.toString())).andExpect(status().isOk());
        assertThat(read(get("/api/me/notifications"), bob).size()).isEqualTo(2);
        JsonNode saved = read(get("/api/products/" + ruler), null);
        assertThat(saved.path("images").size()).isEqualTo(2);
        assertThat(saved.path("images").get(1).asText()).isEqualTo("https://example.com/back.jpg");

        ObjectNode bad = (ObjectNode) saved.deepCopy();
        bad.putArray("images").add("javascript:alert(1)");
        mvc.perform(auth(put("/api/admin/products/" + ruler), admin).content(bad.toString())).andExpect(status().isBadRequest());
    }

    private long order(String token) throws Exception {
        return orderOf(token, 1, "149");
    }

    private long orderOf(String token, int quantity, String total) throws Exception {
        String body = """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(ruler, quantity, total);
        return json.readTree(mvc.perform(auth(post("/api/orders"), token).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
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

    private String admin() throws Exception {
        return login("admin@test.local", "admin-test-password");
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
