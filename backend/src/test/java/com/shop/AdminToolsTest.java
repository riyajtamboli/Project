package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.model.Product;
import com.shop.repo.ProductRepository;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** The owner's quick tools: changing stock from the list, the banner switch, and switching loyalty points off. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminToolsTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;

    @AfterEach
    void pointsBackOn() throws Exception {
        mvc.perform(auth(put("/api/admin/points"), admin()).content("{\"on\":true}")).andExpect(status().isOk());
    }

    @Test
    void stockChangesOnlyFromWhatTheOwnerSaw() throws Exception {
        String admin = admin();
        Long id = products.save(new Product("Eraser " + UUID.randomUUID(), "Soft", "Stationery", "10", 5, null)).getId();
        mvc.perform(auth(put("/api/admin/products/" + id + "/stock"), customer("Eve")).content("{\"seen\":5,\"stock\":50}")).andExpect(status().isForbidden());

        JsonNode saved = json.readTree(mvc.perform(auth(put("/api/admin/products/" + id + "/stock"), admin).content("{\"seen\":5,\"stock\":40}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(saved.path("stock").asInt()).isEqualTo(40);
        assertThat(products.stockOf(id)).isEqualTo(40);

        // Someone bought one meanwhile: the owner's 5 is out of date
        String stale = mvc.perform(auth(put("/api/admin/products/" + id + "/stock"), admin).content("{\"seen\":5,\"stock\":12}"))
                .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString();
        assertThat(stale).contains("changed to 40");
        mvc.perform(auth(put("/api/admin/products/" + id + "/stock"), admin).content("{\"seen\":40,\"stock\":-1}")).andExpect(status().isBadRequest());
        assertThat(products.stockOf(id)).isEqualTo(40);
    }

    @Test
    void bannerSwitchChangesOnlyTheSwitch() throws Exception {
        String admin = admin();
        mvc.perform(auth(put("/api/admin/banner"), admin).content("""
                {"title":"Holi sale","text":"Colours and sweets","link":"","linkLabel":"","theme":"sale","firstDay":null,"lastDay":null,"active":false}"""))
                .andExpect(status().isOk());
        assertThat(read(get("/api/config"), null).path("banner").isNull()).isTrue();

        JsonNode on = json.readTree(mvc.perform(auth(put("/api/admin/banner/active"), admin).content("{\"active\":true}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(on.path("active").asBoolean()).isTrue();
        assertThat(on.path("title").asText()).isEqualTo("Holi sale");
        assertThat(read(get("/api/config"), null).path("banner").path("title").asText()).isEqualTo("Holi sale");

        mvc.perform(auth(put("/api/admin/banner/active"), admin).content("{\"active\":false}")).andExpect(status().isOk());
        assertThat(read(get("/api/config"), null).path("banner").isNull()).isTrue();
    }

    @Test
    void pointsSwitchedOffAreNeitherEarnedNorSpent() throws Exception {
        String admin = admin();
        Long ruler = products.save(new Product("Ruler " + UUID.randomUUID(), "30 cm", "Stationery", "100", 50, null)).getId();
        String bob = customer("Bob");
        // Earn 3 while on
        long first = place(bob, ruler, 3, "349", 0);
        deliver(admin, first);
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isEqualTo(3);

        JsonNode off = json.readTree(mvc.perform(auth(put("/api/admin/points"), admin).content("{\"on\":false}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(off.path("on").asBoolean()).isFalse();
        assertThat(off.path("points").asLong()).isGreaterThanOrEqualTo(3);
        assertThat(read(get("/api/config"), null).path("points").asBoolean()).isFalse();

        // Can't spend them, and a delivered order earns none; the balance is kept
        String refused = mvc.perform(auth(post("/api/orders"), bob).content(order(ruler, 2, "246", 3)))
                .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString();
        assertThat(refused).contains("switched off");
        long second = place(bob, ruler, 2, "249", 0);
        deliver(admin, second);
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isEqualTo(3);

        // Back on: spending works again
        mvc.perform(auth(put("/api/admin/points"), admin).content("{\"on\":true}")).andExpect(status().isOk());
        place(bob, ruler, 2, "246", 3);
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isZero();
    }

    private long place(String token, Long product, int quantity, String total, int points) throws Exception {
        return json.readTree(mvc.perform(auth(post("/api/orders"), token).content(order(product, quantity, total, points)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
    }

    private void deliver(String admin, long order) throws Exception {
        for (String s : new String[] {"SHIPPED", "DELIVERED"}) {
            mvc.perform(auth(put("/api/admin/orders/" + order + "/status"), admin).content("{\"status\":\"" + s + "\"}")).andExpect(status().isOk());
        }
    }

    private static String order(Long product, int quantity, String total, int points) {
        return """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,"points":%d,
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(product, quantity, total, points);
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
