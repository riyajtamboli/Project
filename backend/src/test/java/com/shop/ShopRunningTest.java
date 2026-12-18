package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.model.Product;
import com.shop.repo.DeliveryAreaRepository;
import com.shop.repo.ProductRepository;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** The owner's tools: sales dashboard, delivery areas and shipping labels. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ShopRunningTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;
    @Autowired DeliveryAreaRepository areas;

    Long pen;

    @BeforeEach
    void product() {
        pen = products.save(new Product("Pen " + UUID.randomUUID(), "A pen", "Stationery", "100", 3, null)).getId();
    }

    @AfterEach
    void deliverEverywhereAgain() {
        areas.deleteAll(); // other tests order to any PIN code
    }

    @Test
    void dashboardCountsSalesButNotCancelledOrders() throws Exception {
        String admin = admin();
        JsonNode before = read(get("/api/admin/dashboard?days=7"), admin);
        String alice = customer();
        order(alice, 2, "249", "411001"); // 2 x 100 + 49 delivery
        long cancelled = order(alice, 1, "149", "411001").path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + cancelled + "/cancel"), alice)).andExpect(status().isOk());

        JsonNode after = read(get("/api/admin/dashboard?days=7"), admin);
        assertThat(after.path("days").asInt()).isEqualTo(7);
        assertThat(after.path("daily").size()).isEqualTo(7);
        assertThat(after.path("today").path("orders").asLong() - before.path("today").path("orders").asLong()).isEqualTo(1);
        assertThat(after.path("period").path("sales").decimalValue().subtract(before.path("period").path("sales").decimalValue()))
                .isEqualByComparingTo("249");
        assertThat(after.path("toDo").path("toShip").asLong() - before.path("toDo").path("toShip").asLong()).isEqualTo(1);
        // 3 in stock, 2 sold: running low
        assertThat(after.path("lowStock").findValuesAsText("id")).contains(pen.toString());
        assertThat(read(get("/api/admin/dashboard?days=45"), admin).path("days").asInt()).isEqualTo(90);

        mvc.perform(auth(get("/api/admin/dashboard"), alice)).andExpect(status().isForbidden());
    }

    @Test
    void deliveryAreasDecideWhereOrdersCanGo() throws Exception {
        // No areas: delivers everywhere
        assertThat(check("560001").path("delivers").asBoolean()).isTrue();
        assertThat(read(get("/api/config"), null).path("pincodeCheck").asBoolean()).isFalse();

        String admin = admin();
        mvc.perform(auth(post("/api/admin/delivery-areas"), admin).content("{\"code\":\"411\",\"minDays\":2,\"maxDays\":3}"))
                .andExpect(status().isCreated());
        mvc.perform(auth(post("/api/admin/delivery-areas"), admin).content("{\"code\":\"411001\",\"minDays\":1,\"maxDays\":1}"))
                .andExpect(status().isCreated());
        mvc.perform(auth(post("/api/admin/delivery-areas"), admin).content("{\"code\":\"411\",\"minDays\":1,\"maxDays\":1}"))
                .andExpect(status().isConflict());
        mvc.perform(auth(post("/api/admin/delivery-areas"), admin).content("{\"code\":\"41a\",\"minDays\":1,\"maxDays\":1}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/admin/delivery-areas"), admin).content("{\"code\":\"412\",\"minDays\":3,\"maxDays\":1}"))
                .andExpect(status().isBadRequest());

        assertThat(read(get("/api/config"), null).path("pincodeCheck").asBoolean()).isTrue();
        JsonNode exact = check("411001");
        assertThat(exact.path("delivers").asBoolean()).isTrue();
        assertThat(exact.path("maxDays").asInt()).isEqualTo(1); // the longest match wins
        assertThat(check("411045").path("minDays").asInt()).isEqualTo(2);
        assertThat(check("560001").path("delivers").asBoolean()).isFalse();
        mvc.perform(get("/api/delivery/12")).andExpect(status().isBadRequest());

        String alice = customer();
        mvc.perform(auth(post("/api/orders"), alice).content(orderBody(1, "149", "560001"))).andExpect(status().isConflict());
        assertThat(products.findById(pen).orElseThrow().getStock()).isEqualTo(3);
        order(alice, 1, "149", "411045");
    }

    @Test
    void labelsComeBackInTheOrderAsked() throws Exception {
        String alice = customer();
        long first = order(alice, 1, "149", "411001").path("id").asLong();
        long second = order(alice, 1, "149", "411001").path("id").asLong();
        JsonNode labels = read(get("/api/admin/orders/labels?ids=" + second + "," + first + ",999999"), admin());
        assertThat(labels.path("orders").findValuesAsText("id")).containsExactly(String.valueOf(second), String.valueOf(first));
        assertThat(labels.path("from").path("name").asText()).isNotBlank();
        mvc.perform(auth(get("/api/admin/orders/labels?ids=" + first), alice)).andExpect(status().isForbidden());
    }

    @Test
    void suggestionsPutNamesThatStartWithTheWordsFirst() throws Exception {
        String tag = "zq" + UUID.randomUUID().toString().substring(0, 6);
        products.save(new Product("Blue " + tag + " notebook", "x", "Stationery", "50", 0, null));
        products.save(new Product(tag + " pencil", "x", "Stationery", "10", 4, null));
        JsonNode found = read(get("/api/products/suggest?q=" + tag.toUpperCase()), null);
        assertThat(found.findValuesAsText("name")).containsExactly(tag + " pencil", "Blue " + tag + " notebook");
        assertThat(found.get(1).path("inStock").asBoolean()).isFalse();
        assertThat(read(get("/api/products/suggest?q=z"), null).size()).isZero();
    }

    @Test
    void trackingIsSavedAndToldToTheCustomer() throws Exception {
        String alice = customer();
        long id = order(alice, 1, "149", "411001").path("id").asLong();
        String admin = admin();
        mvc.perform(auth(put("/api/admin/orders/" + id + "/tracking"), admin)
                        .content("{\"courier\":\"Delhivery\",\"trackingNumber\":\"bad number!\",\"trackingUrl\":\"\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/admin/orders/" + id + "/tracking"), admin)
                        .content("{\"courier\":\"Delhivery\",\"trackingNumber\":\"\",\"trackingUrl\":\"http://evil.example\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/admin/orders/" + id + "/tracking"), admin).content(
                        "{\"courier\":\"Delhivery\",\"trackingNumber\":\"1234567890\",\"trackingUrl\":\"https://www.delhivery.com/track/package/1234567890\"}"))
                .andExpect(status().isOk());
        mvc.perform(auth(put("/api/admin/orders/" + id + "/status"), admin).content("{\"status\":\"SHIPPED\"}")).andExpect(status().isOk());

        JsonNode mine = read(get("/api/orders/" + id), alice);
        assertThat(mine.path("courier").asText()).isEqualTo("Delhivery");
        assertThat(mine.path("trackingNumber").asText()).isEqualTo("1234567890");
        assertThat(mine.path("trackingUrl").asText()).endsWith("/1234567890");
        assertThat(read(get("/api/me/notifications"), alice).toString()).contains("with Delhivery, tracking number 1234567890");
        mvc.perform(auth(put("/api/admin/orders/" + id + "/tracking"), alice)
                .content("{\"courier\":\"X\"}")).andExpect(status().isForbidden());

        long cancelled = order(alice, 1, "149", "411001").path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + cancelled + "/cancel"), alice)).andExpect(status().isOk());
        mvc.perform(auth(put("/api/admin/orders/" + cancelled + "/tracking"), admin).content("{\"courier\":\"DTDC\"}"))
                .andExpect(status().isConflict());
    }

    private JsonNode check(String pincode) throws Exception {
        return read(get("/api/delivery/" + pincode), null);
    }

    private JsonNode order(String token, int quantity, String total, String pincode) throws Exception {
        return json.readTree(mvc.perform(auth(post("/api/orders"), token).content(orderBody(quantity, total, pincode)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    private String orderBody(int quantity, String total, String pincode) {
        return """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"%s"}}"""
                .formatted(pen, quantity, total, pincode);
    }

    private JsonNode read(MockHttpServletRequestBuilder request, String token) throws Exception {
        if (token != null) request = auth(request, token);
        return json.readTree(mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private String customer() throws Exception {
        String email = UUID.randomUUID() + "@test.local";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"A\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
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
