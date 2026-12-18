package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shop.model.Product;
import com.shop.repo.ProductRepository;
import com.shop.service.PaymentService;
import com.shop.service.RazorpayApi;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Paying online with Razorpay, with Razorpay itself replaced by a stand-in. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "shop.razorpay.key-id=rzp_test_key",
        "shop.razorpay.key-secret=test-key-secret",
        "shop.razorpay.webhook-secret=test-webhook-secret"})
class PaymentsTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;
    @Autowired PaymentService payments;
    @Autowired JdbcTemplate sql;
    @MockitoBean RazorpayApi razorpay;

    Long pen;
    String rzOrder;

    @BeforeEach
    void setUp() {
        pen = products.save(new Product("Pen", "A pen", "Stationery", "300", 5, null)).getId();
        rzOrder = "order_" + UUID.randomUUID().toString().substring(0, 12);
        when(razorpay.createOrder(anyLong(), anyString())).thenReturn(rzOrder);
        when(razorpay.paidWith(anyString())).thenReturn("UPI (success@razorpay)");
    }

    @Test
    void payingOnlinePlacesTheOrderAndCancellingRefundsIt() throws Exception {
        String alice = customer();
        JsonNode order = order(alice, "ONLINE");
        long id = order.path("id").asLong();
        assertThat(order.path("status").asText()).isEqualTo("AWAITING_PAYMENT");
        assertThat(stock()).isEqualTo(4); // held while paying
        assertThat(read(mvc.perform(auth(get("/api/me/notifications"), alice))).toString()).doesNotContain("Order " + id);

        JsonNode start = read(mvc.perform(auth(post("/api/orders/" + id + "/payment"), alice)).andExpect(status().isOk()));
        assertThat(start.path("keyId").asText()).isEqualTo("rzp_test_key");
        assertThat(start.path("amount").asLong()).isEqualTo(34900); // 300 + 49 delivery, in paise
        verify(razorpay).createOrder(34900, "order-" + id);
        mvc.perform(auth(post("/api/orders/" + id + "/payment"), customer())).andExpect(status().isNotFound());

        mvc.perform(auth(post("/api/orders/" + id + "/payment/confirm"), alice).content(confirm("pay_1", "forged")))
                .andExpect(status().isBadRequest());
        JsonNode paid = read(mvc.perform(auth(post("/api/orders/" + id + "/payment/confirm"), alice)
                .content(confirm("pay_1", hmac("test-key-secret", rzOrder + "|pay_1")))).andExpect(status().isOk()));
        assertThat(paid.path("status").asText()).isEqualTo("PLACED");
        assertThat(paid.path("paid").asBoolean()).isTrue();
        assertThat(paid.path("paidWith").asText()).isEqualTo("UPI (success@razorpay)");
        assertThat(paid.path("paymentId").asText()).isEqualTo("pay_1");
        mvc.perform(auth(post("/api/orders/" + id + "/payment"), alice)).andExpect(status().isConflict()); // already paid

        when(razorpay.refund("pay_1", 34900)).thenReturn(new RazorpayApi.Refund("rfnd_" + id, "pending"));
        JsonNode cancelled = read(mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isOk()));
        assertThat(cancelled.path("status").asText()).isEqualTo("CANCELLED");
        assertThat(cancelled.path("refundStatus").asText()).isEqualTo("pending");
        assertThat(stock()).isEqualTo(5);

        webhook("{\"event\":\"refund.processed\",\"payload\":{\"refund\":{\"entity\":{\"id\":\"rfnd_" + id + "\",\"status\":\"processed\"}}}}")
                .andExpect(status().isOk());
        assertThat(read(mvc.perform(auth(get("/api/orders/" + id), alice))).path("refundStatus").asText()).isEqualTo("processed");
    }

    @Test
    void theWebhookCountsAPaymentWhenTheBrowserNeverReportedIt() throws Exception {
        String alice = customer();
        long id = order(alice, "ONLINE").path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + id + "/payment"), alice)).andExpect(status().isOk());
        String body = "{\"event\":\"order.paid\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_w\",\"order_id\":\"" + rzOrder + "\"}}}}";
        mvc.perform(post("/api/payments/razorpay/webhook").contentType(MediaType.APPLICATION_JSON).content(body)
                .header("X-Razorpay-Signature", "forged")).andExpect(status().isBadRequest());
        webhook(body).andExpect(status().isOk());
        webhook(body).andExpect(status().isOk()); // Razorpay may send it twice
        JsonNode order = read(mvc.perform(auth(get("/api/orders/" + id), alice)));
        assertThat(order.path("status").asText()).isEqualTo("PLACED");
        assertThat(order.path("paid").asBoolean()).isTrue();
    }

    @Test
    void unpaidOrdersAreCancelledLaterUnlessRazorpaySaysTheyWerePaid() throws Exception {
        String alice = customer();
        long unpaid = order(alice, "ONLINE").path("id").asLong();
        long paidLate = order(alice, "ONLINE").path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + paidLate + "/payment"), alice)).andExpect(status().isOk());
        when(razorpay.capturedPayment(rzOrder)).thenReturn(Optional.of("pay_late"));
        assertThat(stock()).isEqualTo(3);
        for (long id : new long[] {unpaid, paidLate}) {
            sql.update("update shop_orders set placed_at = ? where id = ?", Timestamp.from(Instant.now().minusSeconds(3600)), id);
        }
        payments.tidyUp();
        assertThat(read(mvc.perform(auth(get("/api/orders/" + unpaid), alice))).path("status").asText()).isEqualTo("CANCELLED");
        assertThat(read(mvc.perform(auth(get("/api/orders/" + paidLate), alice))).path("status").asText()).isEqualTo("PLACED");
        assertThat(stock()).isEqualTo(4);
    }

    @Test
    void aPaymentAfterCancellingIsRefundedAtOnce() throws Exception {
        String alice = customer();
        long id = order(alice, "ONLINE").path("id").asLong();
        mvc.perform(auth(post("/api/orders/" + id + "/payment"), alice)).andExpect(status().isOk());
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isOk());
        verify(razorpay, never()).refund(anyString(), anyLong()); // nothing paid yet
        when(razorpay.refund("pay_x", 34900)).thenReturn(new RazorpayApi.Refund("rfnd_x" + id, "pending"));
        webhook("{\"event\":\"order.paid\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_x\",\"order_id\":\"" + rzOrder + "\"}}}}")
                .andExpect(status().isOk());
        JsonNode order = read(mvc.perform(auth(get("/api/orders/" + id), alice)));
        assertThat(order.path("status").asText()).isEqualTo("CANCELLED");
        assertThat(order.path("refundStatus").asText()).isEqualTo("pending");
    }

    @Test
    void aPaidOrderStaysWhenItsRefundCantStartAndTheOwnerCantMarkOrdersPaid() throws Exception {
        String alice = customer();
        long id = order(alice, "ONLINE").path("id").asLong();
        mvc.perform(auth(put("/api/admin/orders/" + id + "/status"), admin()).content("{\"status\":\"PLACED\"}"))
                .andExpect(status().isConflict());
        mvc.perform(auth(post("/api/orders/" + id + "/payment"), alice)).andExpect(status().isOk());
        mvc.perform(auth(post("/api/orders/" + id + "/payment/confirm"), alice)
                .content(confirm("pay_f", hmac("test-key-secret", rzOrder + "|pay_f")))).andExpect(status().isOk());
        when(razorpay.refund(eq("pay_f"), anyLong())).thenThrow(new IllegalStateException("down"));
        mvc.perform(auth(post("/api/orders/" + id + "/cancel"), alice)).andExpect(status().isBadGateway());
        assertThat(read(mvc.perform(auth(get("/api/orders/" + id), alice))).path("status").asText()).isEqualTo("PLACED");
        assertThat(stock()).isEqualTo(4);
    }

    @Test
    void cashOnDeliveryStillWorksAsBefore() throws Exception {
        JsonNode order = order(customer(), "CASH");
        assertThat(order.path("status").asText()).isEqualTo("PLACED");
        assertThat(order.path("paymentMethod").asText()).isEqualTo("CASH");
    }

    // ---- helpers ----

    private ResultActions webhook(String body) throws Exception {
        return mvc.perform(post("/api/payments/razorpay/webhook").contentType(MediaType.APPLICATION_JSON).content(body)
                .header("X-Razorpay-Signature", hmac("test-webhook-secret", body)));
    }

    private String confirm(String paymentId, String signature) {
        return "{\"razorpayOrderId\":\"" + rzOrder + "\",\"paymentId\":\"" + paymentId + "\",\"signature\":\"" + signature + "\"}";
    }

    private static String hmac(String secret, String text) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)));
    }

    private int stock() {
        return products.findById(pen).orElseThrow().getStock();
    }

    private JsonNode order(String token, String method) throws Exception {
        String body = """
                {"items":[{"productId":%d,"quantity":1}],"expectedTotal":349,"paymentMethod":"%s",
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"Maharashtra","pincode":"411001"}}"""
                .formatted(pen, method);
        return read(mvc.perform(auth(post("/api/orders"), token).content(body)).andExpect(status().isCreated()));
    }

    private JsonNode read(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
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
        return read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}")).andExpect(status().isOk()))
                .path("token").asText();
    }

    private static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder request, String token) {
        return request.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }
}
