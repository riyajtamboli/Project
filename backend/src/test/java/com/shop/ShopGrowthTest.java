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
import java.time.LocalDate;
import java.time.ZoneId;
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

/** First-order coupons, the home page banner, the customer list and uploading products in bulk. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ShopGrowthTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;

    Long ruler;

    @BeforeEach
    void product() {
        ruler = products.save(new Product("Ruler " + UUID.randomUUID(), "30 cm", "Stationery", "100", 50, null)).getId();
    }

    @Test
    void firstOrderCouponWorksOnlyOnTheFirstOrder() throws Exception {
        String code = "NEW" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        mvc.perform(auth(post("/api/admin/coupons"), admin())
                .content("{\"code\":\"" + code + "\",\"percentOff\":10,\"minimumOrder\":100,\"firstOrderOnly\":true}"))
                .andExpect(status().isCreated());
        String alice = customer("Alice");
        assertThat(read(get("/api/coupons"), alice).toString()).contains(code);

        // 2 x 100 - 20 + 49 delivery = 229
        mvc.perform(auth(post("/api/orders"), alice).content(order(2, "229", code))).andExpect(status().isCreated());
        assertThat(read(get("/api/coupons"), alice).toString()).doesNotContain(code);
        String refused = mvc.perform(auth(post("/api/orders"), alice).content(order(2, "229", code)))
                .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString();
        assertThat(refused).contains("only for your first order");
        mvc.perform(auth(post("/api/orders"), alice).content(order(2, "249", null))).andExpect(status().isCreated());
    }

    @Test
    void bannerShowsOnlyWhenOnAndWithinItsDays() throws Exception {
        String admin = admin();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        String banner = """
                {"title":"Diwali offers","text":"Gift packs","link":"/?category=Gifts","linkLabel":"Shop now","theme":"festival",
                 "firstDay":"%s","lastDay":"%s","active":%s}""";
        mvc.perform(auth(put("/api/admin/banner"), customer("Eve")).content(banner.formatted(today, today, true))).andExpect(status().isForbidden());

        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today, today.plusDays(3), true))).andExpect(status().isOk());
        JsonNode shown = read(get("/api/config"), null).path("banner");
        assertThat(shown.path("title").asText()).isEqualTo("Diwali offers");
        assertThat(shown.path("theme").asText()).isEqualTo("festival");
        assertThat(read(get("/api/admin/banner"), admin).path("showingToday").asBoolean()).isTrue();

        // Not yet started
        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today.plusDays(1), today.plusDays(3), true))).andExpect(status().isOk());
        assertThat(read(get("/api/config"), null).path("banner").isNull()).isTrue();
        // Switched off
        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today, today, false))).andExpect(status().isOk());
        assertThat(read(get("/api/config"), null).path("banner").isNull()).isTrue();

        // Links must stay inside the shop, and the days must be in order
        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today, today, true).replace("/?category=Gifts", "https://evil.example")))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today, today, true).replace("/?category=Gifts", "//evil.example")))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/admin/banner"), admin).content(banner.formatted(today, today.minusDays(1), true))).andExpect(status().isBadRequest());
    }

    @Test
    void customerListShowsSpendingAndOrders() throws Exception {
        String name = "Zara " + UUID.randomUUID().toString().substring(0, 6);
        String zara = customer(name);
        mvc.perform(auth(post("/api/orders"), zara).content(order(3, "349", null))).andExpect(status().isCreated());
        long cancelled = json.readTree(mvc.perform(auth(post("/api/orders"), zara).content(order(1, "149", null)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + cancelled + "/cancel"), zara)).andExpect(status().isOk());

        String admin = admin();
        mvc.perform(auth(get("/api/admin/customers"), zara)).andExpect(status().isForbidden());
        JsonNode page = read(get("/api/admin/customers?q=" + name.substring(5)), admin);
        assertThat(page.path("totalItems").asInt()).isEqualTo(1);
        JsonNode row = page.path("items").get(0);
        assertThat(row.path("name").asText()).isEqualTo(name);
        assertThat(row.path("orders").asInt()).isEqualTo(1); // the cancelled one doesn't count
        assertThat(row.path("spent").decimalValue()).isEqualByComparingTo("349");

        JsonNode detail = read(get("/api/admin/customers/" + row.path("id").asLong()), admin);
        assertThat(detail.path("orders").size()).isEqualTo(2);
        // The owner is not a customer
        assertThat(read(get("/api/admin/customers?q=admin@test.local"), admin).path("totalItems").asInt()).isZero();
    }

    @Test
    void bulkUploadAddsAndChangesAllOrNothing() throws Exception {
        String admin = admin();
        String tag = UUID.randomUUID().toString().substring(0, 6);
        String good = """
                {"rows":[
                  {"id":%d,"name":"Ruler 30 cm","category":"Stationery","price":25,"stock":40,"active":true},
                  {"name":"Glue stick %s","category":"Stationery","price":"20.50","stock":12,"hsnCode":"3506","gstRate":18}
                ]}""".formatted(ruler, tag);
        mvc.perform(auth(post("/api/admin/products/bulk"), customer("Mallory")).content(good)).andExpect(status().isForbidden());
        JsonNode result = json.readTree(mvc.perform(auth(post("/api/admin/products/bulk"), admin).content(good))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(result.path("added").asInt()).isEqualTo(1);
        assertThat(result.path("changed").asInt()).isEqualTo(1);
        Product changed = products.findById(ruler).orElseThrow();
        assertThat(changed.getPrice()).isEqualByComparingTo("25");
        assertThat(changed.getStock()).isEqualTo(40);
        assertThat(read(get("/api/products/suggest?q=Glue stick " + tag), null).size()).isEqualTo(1);

        // One bad row: nothing changes, and the error names the row of the file
        String bad = """
                {"rows":[
                  {"id":%d,"name":"Ruler","category":"Stationery","price":99,"stock":1},
                  {"name":"Broken","category":"Stationery","price":-5,"stock":1}
                ]}""".formatted(ruler);
        String error = mvc.perform(auth(post("/api/admin/products/bulk"), admin).content(bad))
                .andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString();
        assertThat(error).contains("rows[1].price");
        assertThat(products.findById(ruler).orElseThrow().getPrice()).isEqualByComparingTo("25");

        String unknown = "{\"rows\":[{\"id\":%d,\"name\":\"Ruler\",\"category\":\"Stationery\",\"price\":99,\"stock\":1},{\"id\":987654321,\"name\":\"X\",\"category\":\"Y\",\"price\":1,\"stock\":1}]}"
                .formatted(ruler);
        error = mvc.perform(auth(post("/api/admin/products/bulk"), admin).content(unknown))
                .andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString();
        assertThat(error).contains("Row 3");
        assertThat(products.findById(ruler).orElseThrow().getPrice()).isEqualByComparingTo("25");

        String twice = "{\"rows\":[{\"id\":%1$d,\"name\":\"A\",\"category\":\"S\",\"price\":1,\"stock\":1},{\"id\":%1$d,\"name\":\"B\",\"category\":\"S\",\"price\":2,\"stock\":1}]}"
                .formatted(ruler);
        mvc.perform(auth(post("/api/admin/products/bulk"), admin).content(twice)).andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/admin/products/bulk"), admin).content("{\"rows\":[]}")).andExpect(status().isBadRequest());
    }

    @Test
    void choicesHaveTheirOwnPriceAndStock() throws Exception {
        String admin = admin();
        String product = """
                {"name":"Notebook %s","description":"Ruled","category":"Stationery","price":1,"stock":0,"active":true,
                 "variants":[{"label":"100 pages","price":45,"stock":3},{"label":"200 pages","price":80,"stock":5}]}"""
                .formatted(UUID.randomUUID());
        JsonNode saved = json.readTree(mvc.perform(auth(post("/api/admin/products"), admin).content(product))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        long id = saved.path("id").asLong();
        assertThat(saved.path("price").decimalValue()).isEqualByComparingTo("45"); // the lowest
        assertThat(saved.path("stock").asInt()).isEqualTo(8); // the total
        long big = saved.path("variants").get(1).path("id").asLong();
        assertThat(saved.path("variants").get(1).path("label").asText()).isEqualTo("200 pages");

        String alice = customer("Alice");
        String address = "\"address\":{\"fullName\":\"A\",\"phone\":\"9876543210\",\"line\":\"1 Road\",\"city\":\"Pune\",\"state\":\"Maharashtra\",\"pincode\":\"411001\"}";
        // Without saying which choice: refused
        mvc.perform(auth(post("/api/orders"), alice).content("{\"items\":[{\"productId\":" + id + ",\"quantity\":1}],\"expectedTotal\":94," + address + "}"))
                .andExpect(status().isConflict());
        // 2 x 200 pages = 160 + 49
        String body = "{\"items\":[{\"productId\":" + id + ",\"variantId\":" + big + ",\"quantity\":2}],\"expectedTotal\":209," + address + "}";
        JsonNode order = json.readTree(mvc.perform(auth(post("/api/orders"), alice).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertThat(order.path("items").get(0).path("productName").asText()).endsWith("(200 pages)");
        assertThat(order.path("items").get(0).path("variantId").asLong()).isEqualTo(big);
        JsonNode after = read(get("/api/products/" + id), null);
        assertThat(after.path("stock").asInt()).isEqualTo(6);
        assertThat(after.path("variants").get(1).path("stock").asInt()).isEqualTo(3);
        // More than that choice has
        mvc.perform(auth(post("/api/orders"), alice).content(body.replace("\"quantity\":2", "\"quantity\":4").replace("209", "369")))
                .andExpect(status().isConflict());
        // Cancelling puts it back on the same choice
        mvc.perform(auth(post("/api/orders/" + order.path("id").asLong() + "/cancel"), alice)).andExpect(status().isOk());
        assertThat(read(get("/api/products/" + id), null).path("variants").get(1).path("stock").asInt()).isEqualTo(5);

        // Editing keeps the choice's id, so carts still work
        com.fasterxml.jackson.databind.node.ObjectNode edit = (com.fasterxml.jackson.databind.node.ObjectNode) read(get("/api/products/" + id), null);
        ((com.fasterxml.jackson.databind.node.ObjectNode) edit.path("variants").get(1)).put("price", 85);
        JsonNode edited = json.readTree(mvc.perform(auth(put("/api/admin/products/" + id), admin).content(edit.toString()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(edited.path("variants").get(1).path("id").asLong()).isEqualTo(big);
        assertThat(edited.path("variants").get(1).path("price").decimalValue()).isEqualByComparingTo("85");
        // Two choices with one name are refused
        mvc.perform(auth(post("/api/admin/products"), admin).content(product.replace("200 pages", "100 pages"))).andExpect(status().isBadRequest());
    }

    @Test
    void pointsAreEarnedOnDeliverySpentAndGivenBack() throws Exception {
        String admin = admin();
        String bob = customer("Bob");
        // 3 x 100 + 49: earns 3 points once delivered
        long first = json.readTree(mvc.perform(auth(post("/api/orders"), bob).content(order(3, "349", null)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isZero();
        for (String s : new String[] {"SHIPPED", "DELIVERED"}) {
            mvc.perform(auth(put("/api/admin/orders/" + first + "/status"), admin).content("{\"status\":\"" + s + "\"}")).andExpect(status().isOk());
        }
        JsonNode points = read(get("/api/me/points"), bob);
        assertThat(points.path("balance").asInt()).isEqualTo(3);
        assertThat(points.path("history").get(0).path("reason").asText()).isEqualTo("EARNED");

        // Spend them: 2 x 100 - 3 + 49 = 246
        String spend = order(2, "246", null).replaceFirst("\\{", "{\"points\":3,");
        mvc.perform(auth(post("/api/orders"), bob).content(spend.replace("\"points\":3", "\"points\":4").replace("246", "245")))
                .andExpect(status().isConflict()); // has only 3
        JsonNode second = json.readTree(mvc.perform(auth(post("/api/orders"), bob).content(spend))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertThat(second.path("pointsUsed").asInt()).isEqualTo(3);
        assertThat(second.path("total").decimalValue()).isEqualByComparingTo("246");
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isZero();
        mvc.perform(auth(post("/api/orders"), bob).content(spend)).andExpect(status().isConflict()); // nothing left

        // Cancelling gives them back
        mvc.perform(auth(post("/api/orders/" + second.path("id").asLong() + "/cancel"), bob)).andExpect(status().isOk());
        assertThat(read(get("/api/me/points"), bob).path("balance").asInt()).isEqualTo(3);
        assertThat(read(get("/api/me/points"), bob).path("history").get(0).path("reason").asText()).isEqualTo("RETURNED");
    }

    private String order(int quantity, String total, String coupon) {
        return """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,%s
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(ruler, quantity, total, coupon == null ? "" : "\"couponCode\":\"" + coupon + "\",");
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
