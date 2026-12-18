package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.model.Product;
import com.shop.repo.ProductRepository;
import java.util.ArrayList;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ShopFlowTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;

    Long mug;

    @BeforeEach
    void product() {
        mug = products.save(new Product("Mug", "A mug", "Kitchen", "300", 5, null)).getId();
    }

    @Test
    void orderingTakesStockAndCancellingReturnsItOnce() throws Exception {
        String alice = customer();
        long id = order(alice, 2, "649").path("id").asLong(); // 2 x 300 + 49 delivery
        assertThat(stock()).isEqualTo(3);

        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isOk());
        assertThat(stock()).isEqualTo(5);
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isConflict());
        assertThat(stock()).isEqualTo(5);
    }

    @Test
    void deliveryIsFreeAboveTheLimit() throws Exception {
        assertThat(order(customer(), 4, "1200").path("deliveryFee").decimalValue()).isZero();
    }

    @Test
    void refusesTooManyItemsAndWrongTotalsWithoutTakingStock() throws Exception {
        String alice = customer();
        mvc.perform(auth(post("/api/orders"), alice).content(orderBody(6, "1800"))).andExpect(status().isConflict());
        mvc.perform(auth(post("/api/orders"), alice).content(orderBody(1, "1"))).andExpect(status().isConflict());
        assertThat(stock()).isEqualTo(5);
    }

    @Test
    void simultaneousBuyersCannotOversell() throws Exception {
        String alice = customer();
        Callable<Integer> buy = () -> mvc.perform(auth(post("/api/orders"), alice).content(orderBody(1, "349")))
                .andReturn().getResponse().getStatus();
        var pool = Executors.newFixedThreadPool(8);
        var tasks = new ArrayList<Callable<Integer>>();
        for (int i = 0; i < 12; i++) tasks.add(buy);
        int placed = 0;
        for (var result : pool.invokeAll(tasks)) if (result.get() == 201) placed++;
        pool.shutdown();
        assertThat(placed).isEqualTo(5);
        assertThat(stock()).isZero();
    }

    @Test
    void customersCannotSeeOthersOrdersOrTheAdminArea() throws Exception {
        long id = order(customer(), 1, "349").path("id").asLong();
        String bob = customer();
        mvc.perform(auth(get("/api/orders/" + id), bob)).andExpect(status().isNotFound());
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), bob)).andExpect(status().isNotFound());
        mvc.perform(auth(get("/api/admin/orders"), bob)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/orders")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/orders")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminMovesOrdersForwardOnly() throws Exception {
        long id = order(customer(), 1, "349").path("id").asLong();
        String admin = admin();
        String url = "/api/admin/orders/" + id + "/status";
        mvc.perform(auth(put(url), admin).content("{\"status\":\"DELIVERED\"}")).andExpect(status().isConflict());
        mvc.perform(auth(put(url), admin).content("{\"status\":\"SHIPPED\"}")).andExpect(status().isOk());
        mvc.perform(auth(put(url), admin).content("{\"status\":\"DELIVERED\"}")).andExpect(status().isOk());
        mvc.perform(auth(put(url), admin).content("{\"status\":\"CANCELLED\"}")).andExpect(status().isConflict());
    }

    @Test
    void adminEditIsRefusedIfTheProductChangedMeanwhile() throws Exception {
        String body = """
                {"version":%d,"name":"Mug","description":"","category":"Kitchen","price":310,"stock":5,"active":true}"""
                .formatted(products.findById(mug).orElseThrow().getVersion());
        order(customer(), 1, "349");
        mvc.perform(auth(put("/api/admin/products/" + mug), admin()).content(body)).andExpect(status().isConflict());
        assertThat(stock()).isEqualTo(4);
    }

    @Test
    void uploadsMustReallyBeImages() throws Exception {
        var fake = new MockMultipartFile("file", "photo.png", "image/png", "<script>alert(1)</script>".getBytes());
        mvc.perform(multipart("/api/admin/images").file(fake).header("Authorization", "Bearer " + admin()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void uploadedPhotosAreServedBack() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 13, 'I', 'H', 'D', 'R', 1, 2, 3};
        var photo = new MockMultipartFile("file", "photo.png", "image/png", png);
        String url = json.readTree(mvc.perform(multipart("/api/admin/images").file(photo).header("Authorization", "Bearer " + admin()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("url").asText();
        assertThat(url).matches("/uploads/[0-9a-f-]{36}\\.png");
        var served = mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse();
        assertThat(served.getContentAsByteArray()).isEqualTo(png);
        assertThat(served.getContentType()).isEqualTo("image/png");
        assertThat(served.getHeader("Cache-Control")).contains("immutable");
        mvc.perform(get("/uploads/../application.yml")).andExpect(status().is4xxClientError());
        mvc.perform(get("/uploads/" + UUID.randomUUID() + ".png")).andExpect(status().isNotFound());
        mvc.perform(get("/healthz")).andExpect(status().isOk());
    }

    @Test
    void couponsReduceTheTotalOnlyWhileTheyWork() throws Exception {
        String code = "T" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String alice = customer();
        String coupon = "{\"code\":\"" + code + "\",\"percentOff\":15,\"minimumOrder\":500}";
        mvc.perform(auth(post("/api/admin/coupons"), alice).content(coupon)).andExpect(status().isForbidden());
        long id = json.readTree(mvc.perform(auth(post("/api/admin/coupons"), admin()).content(coupon))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();

        // 1 x 300 is below the minimum order; 2 x 300 - 90 + 49 delivery = 559
        mvc.perform(auth(post("/api/orders"), alice).content(withCoupon(1, "304", code))).andExpect(status().isConflict());
        mvc.perform(auth(post("/api/orders"), alice).content(withCoupon(2, "559", code))).andExpect(status().isCreated());

        mvc.perform(auth(put("/api/admin/coupons/" + id + "/active"), admin()).content("{\"active\":false}"))
                .andExpect(status().isOk());
        mvc.perform(auth(post("/api/orders"), alice).content(withCoupon(2, "559", code))).andExpect(status().isConflict());
        assertThat(stock()).isEqualTo(3);
    }

    @Test
    void addressesWishlistAndNotificationsArePrivate() throws Exception {
        String alice = customer();
        String bob = customer();
        String address = """
                {"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}""";
        long id = json.readTree(mvc.perform(auth(post("/api/me/addresses"), alice).content(address))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
        mvc.perform(auth(put("/api/me/addresses/" + id), bob).content(address)).andExpect(status().isNotFound());
        mvc.perform(auth(delete("/api/me/addresses/" + id), bob)).andExpect(status().isNotFound());

        mvc.perform(auth(put("/api/me/wishlist/" + mug), alice)).andExpect(status().isOk());
        mvc.perform(auth(put("/api/me/wishlist/" + mug), alice)).andExpect(status().isOk());
        order(alice, 1, "349");
        assertThat(list("/api/me/addresses", alice)).hasSize(1);
        assertThat(list("/api/me/wishlist", alice)).hasSize(1);
        assertThat(list("/api/me/notifications", alice)).hasSize(1);
        for (String path : new String[] {"addresses", "wishlist", "notifications"}) {
            assertThat(list("/api/me/" + path, bob)).isEmpty();
            mvc.perform(get("/api/me/" + path)).andExpect(status().isUnauthorized());
        }
        mvc.perform(auth(delete("/api/me/wishlist/" + mug), alice)).andExpect(status().isOk());
        assertThat(list("/api/me/wishlist", alice)).isEmpty();
    }

    @Test
    void profileChangesNameAndPhoneAndKeepsPhonesUnique() throws Exception {
        String alice = customer();
        String bob = customer();
        mvc.perform(auth(put("/api/me/profile"), alice).content("{\"name\":\" Alice \",\"phone\":\"9876543210\"}"))
                .andExpect(status().isOk());
        JsonNode profile = list("/api/me/profile", alice);
        assertThat(profile.path("name").asText()).isEqualTo("Alice");
        assertThat(profile.path("phone").asText()).isEqualTo("9876543210");
        mvc.perform(auth(put("/api/me/profile"), bob).content("{\"name\":\"Bob\",\"phone\":\"9876543210\"}"))
                .andExpect(status().isConflict());
        mvc.perform(auth(put("/api/me/profile"), bob).content("{\"name\":\"Bob\",\"phone\":\"12345\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(put("/api/me/profile"), alice).content("{\"name\":\"Alice\",\"phone\":\"\"}"))
                .andExpect(status().isOk());
        assertThat(list("/api/me/profile", alice).path("phone").isNull()).isTrue();
    }

    @Test
    void deletingAnAccountSignsItOutAndKeepsItsOrders() throws Exception {
        String email = UUID.randomUUID() + "@test.local";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"A\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
        String alice = login(email, "password1");
        long id = order(alice, 1, "349").path("id").asLong();

        String wrong = "{\"password\":\"nope\"}";
        String right = "{\"password\":\"password1\"}";
        mvc.perform(auth(post("/api/me/delete"), alice).content(wrong)).andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/me/delete"), alice).content(right)).andExpect(status().isConflict()); // on its way
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isOk());
        mvc.perform(auth(post("/api/me/delete"), alice).content(right)).andExpect(status().isNoContent());

        mvc.perform(auth(get("/api/orders"), alice)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isUnauthorized());
        mvc.perform(auth(get("/api/admin/orders?status=CANCELLED"), admin())).andExpect(status().isOk());
        assertThat(list("/api/admin/orders?status=CANCELLED", admin()).path("items").toString())
                .contains("\"id\":" + id).doesNotContain(email);
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON) // the email is free again
                .content("{\"name\":\"A\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
        mvc.perform(auth(post("/api/me/delete"), admin()).content("{\"password\":\"admin-test-password\"}"))
                .andExpect(status().isConflict());
    }

    // ---- helpers ----

    private JsonNode list(String url, String token) throws Exception {
        return json.readTree(mvc.perform(auth(get(url), token)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    private String withCoupon(int quantity, String total, String code) {
        return orderBody(quantity, total).replace("\"expectedTotal\"", "\"couponCode\":\"" + code + "\",\"expectedTotal\"");
    }

    private int stock() {
        return products.findById(mug).orElseThrow().getStock();
    }

    private JsonNode order(String token, int quantity, String total) throws Exception {
        return json.readTree(mvc.perform(auth(post("/api/orders"), token).content(orderBody(quantity, total)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    private String orderBody(int quantity, String total) {
        return """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(mug, quantity, total);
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
