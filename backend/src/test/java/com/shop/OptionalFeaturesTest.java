package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.timeout;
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
import com.shop.service.FacebookGraph;
import com.shop.service.FacebookGraph.FacebookPerson;
import com.shop.service.GoogleIdTokens;
import com.shop.service.GoogleIdTokens.GooglePerson;
import com.shop.service.SmsSender;
import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Sign-in by text code, Google sign-in, order texts and GST invoices, all switched on. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "shop.sms.mode=log",
        "shop.google-client-id=test-client.apps.googleusercontent.com",
        "shop.facebook.app-id=1234",
        "shop.facebook.app-secret=test-secret",
        "shop.gst.gstin=27AAAAA0000A1Z5",
        "shop.gst.legal-name=Test Traders",
        "shop.gst.address=1 Market Road, Pune"})
class OptionalFeaturesTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductRepository products;
    @MockitoSpyBean SmsSender sms;
    @MockitoBean GoogleIdTokens google;
    @MockitoBean FacebookGraph facebook;

    Long pen;

    @BeforeEach
    void product() {
        Product p = new Product("Pen", "A pen", "Stationery", "300", 50, null);
        p.setHsnCode("9608");
        p.setGstRate(new BigDecimal("18"));
        pen = products.save(p).getId();
    }

    @Test
    void configSaysWhatIsSwitchedOn() throws Exception {
        JsonNode config = read(mvc.perform(get("/api/config")).andExpect(status().isOk()));
        assertThat(config.path("otpLogin").asBoolean()).isTrue();
        assertThat(config.path("invoices").asBoolean()).isTrue();
        assertThat(config.path("googleClientId").asText()).isEqualTo("test-client.apps.googleusercontent.com");
    }

    @Test
    void codeSignsInOnceAndOnlyWithTheRightCode() throws Exception {
        String phone = phone();
        withPhone(customer(), phone);
        String code = sendCode(phone);

        mvc.perform(check(phone, code.equals("000000") ? "000001" : "000000")).andExpect(status().isUnauthorized());
        assertThat(read(mvc.perform(check(phone, code)).andExpect(status().isOk())).path("token").asText()).isNotBlank();
        mvc.perform(check(phone, code)).andExpect(status().isUnauthorized()); // used up
        mvc.perform(send(phone)).andExpect(status().isTooManyRequests()); // asked again too soon
    }

    @Test
    void codeStopsWorkingAfterFiveWrongTries() throws Exception {
        String phone = phone();
        withPhone(customer(), phone);
        String code = sendCode(phone);
        String wrong = code.equals("000000") ? "000001" : "000000";
        for (int i = 0; i < 5; i++) mvc.perform(check(phone, wrong)).andExpect(status().isUnauthorized());
        mvc.perform(check(phone, code)).andExpect(status().isUnauthorized());
    }

    @Test
    void aNewNumberSignsUpWithItsCodeAndANameThenCanUseAPassword() throws Exception {
        String phone = phone();
        String code = sendCode(phone);
        mvc.perform(check(phone, code)).andExpect(status().isNotFound()); // asks for a name; the code still works
        String token = read(mvc.perform(post("/api/auth/code/check").contentType(MediaType.APPLICATION_JSON)
                .content("{\"phone\":\"" + phone + "\",\"code\":\"" + code + "\",\"name\":\"Ravi\"}"))
                .andExpect(status().isOk())).path("token").asText();
        JsonNode profile = read(mvc.perform(auth(get("/api/me/profile"), token)).andExpect(status().isOk()));
        assertThat(profile.path("name").asText()).isEqualTo("Ravi");
        assertThat(profile.path("phone").asText()).isEqualTo(phone);
        assertThat(profile.path("email").isNull()).isTrue();
        assertThat(profile.path("hasPassword").asBoolean()).isFalse();
        mvc.perform(send(phone)).andExpect(status().isTooManyRequests());

        mvc.perform(auth(put("/api/auth/password"), token).content("{\"newPassword\":\"password1\"}")).andExpect(status().isNoContent());
        login(phone, "password1");
        // Can't remove the only way to sign in, but can add an email and then sign in with that too.
        mvc.perform(auth(put("/api/me/profile"), token).content("{\"name\":\"Ravi\",\"phone\":\"\"}")).andExpect(status().isBadRequest());
        String email = UUID.randomUUID() + "@test.local";
        mvc.perform(auth(put("/api/me/profile"), token).content("{\"name\":\"Ravi\",\"phone\":\"" + phone + "\",\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk());
        login(email, "password1");
    }

    @Test
    void googleMakesAnAccountOnceAndLinksExistingOnes() throws Exception {
        String email = UUID.randomUUID() + "@gmail.com";
        when(google.check("new")).thenReturn(Optional.of(new GooglePerson("g-" + email, email, "Gita")));
        String first = read(googleSignIn("new").andExpect(status().isOk())).path("token").asText();
        String again = read(googleSignIn("new").andExpect(status().isOk())).path("token").asText();
        JsonNode profile = read(mvc.perform(auth(get("/api/me/profile"), again)).andExpect(status().isOk()));
        assertThat(profile.path("name").asText()).isEqualTo("Gita");
        assertThat(profile.path("hasPassword").asBoolean()).isFalse();
        assertThat(read(mvc.perform(auth(get("/api/me/profile"), first))).path("email").asText()).isEqualTo(email);

        // No password yet: one can be set without the current one, then email sign-in works.
        mvc.perform(auth(put("/api/auth/password"), again).content("{\"newPassword\":\"password1\"}")).andExpect(status().isNoContent());
        login(email, "password1");

        // An account whose email was only typed in is never joined: whoever typed it may not own it.
        String typed = UUID.randomUUID() + "@test.local";
        register(typed);
        when(google.check("typed")).thenReturn(Optional.of(new GooglePerson("g-" + typed, typed, "Other name")));
        googleSignIn("typed").andExpect(status().isConflict());

        when(google.check("owner")).thenReturn(Optional.of(new GooglePerson("g-owner", "admin@test.local", "Owner")));
        googleSignIn("owner").andExpect(status().isConflict());
        googleSignIn("forged").andExpect(status().isUnauthorized()); // the mock says no to anything else
    }

    @Test
    void customersWhoAskGetOrderUpdatesByText() throws Exception {
        String phone = phone();
        String alice = customer();
        mvc.perform(auth(put("/api/me/profile"), alice).content(
                "{\"name\":\"A\",\"phone\":\"" + phone + "\",\"smsUpdates\":true}")).andExpect(status().isOk());
        long id = order(alice, 1, "Maharashtra").path("id").asLong();
        verify(sms, timeout(2000)).sendOrderUpdate(phone, id, "is placed");
    }

    @Test
    void deliveryWithinTheStateMakesAnInvoiceWithCgstAndSgst() throws Exception {
        String alice = customer();
        long id = order(alice, 2, "Maharashtra").path("id").asLong(); // 600 + 49 delivery
        mvc.perform(auth(get("/api/orders/" + id + "/invoice"), alice)).andExpect(status().isNotFound());
        deliver(id);

        JsonNode invoice = read(mvc.perform(auth(get("/api/orders/" + id + "/invoice"), alice)).andExpect(status().isOk()));
        assertThat(invoice.path("title").asText()).isEqualTo("Tax invoice");
        assertThat(invoice.path("number").asText()).matches("INV/\\d\\d-\\d\\d/\\d{5}");
        assertThat(invoice.path("interState").asBoolean()).isFalse();
        JsonNode item = invoice.path("lines").get(0);
        assertThat(item.path("taxableValue").decimalValue()).isEqualByComparingTo("508.47"); // 600 x 100 / 118
        assertThat(item.path("cgst").decimalValue()).isEqualByComparingTo("45.77");
        assertThat(item.path("sgst").decimalValue()).isEqualByComparingTo("45.76");
        JsonNode delivery = invoice.path("lines").get(1);
        assertThat(delivery.path("description").asText()).isEqualTo("Delivery");
        assertThat(delivery.path("hsnCode").asText()).isEqualTo("9608");
        assertThat(delivery.path("taxableValue").decimalValue()).isEqualByComparingTo("41.53"); // 49 x 100 / 118
        assertThat(invoice.path("totals").path("total").decimalValue()).isEqualByComparingTo("649");
        assertThat(read(mvc.perform(auth(get("/api/orders/" + id), alice))).path("invoiceNo").asText())
                .isEqualTo(invoice.path("number").asText());

        mvc.perform(auth(get("/api/orders/" + id + "/invoice"), customer())).andExpect(status().isNotFound());
        mvc.perform(auth(get("/api/orders/" + id + "/invoice"), admin())).andExpect(status().isOk());
    }

    @Test
    void deliveryToAnotherStateUsesIgstAndInvoiceNumbersFollowOn() throws Exception {
        String alice = customer();
        long first = order(alice, 1, "Maharashtra").path("id").asLong();
        long second = order(alice, 1, "Karnataka").path("id").asLong();
        deliver(first);
        deliver(second);
        JsonNode a = read(mvc.perform(auth(get("/api/orders/" + first + "/invoice"), alice)));
        JsonNode b = read(mvc.perform(auth(get("/api/orders/" + second + "/invoice"), alice)));
        assertThat(b.path("interState").asBoolean()).isTrue();
        assertThat(b.path("lines").get(0).path("igst").decimalValue()).isEqualByComparingTo("45.76"); // 300 - 254.24
        assertThat(b.path("lines").get(0).path("cgst").isNull()).isTrue();
        int n = Integer.parseInt(a.path("number").asText().substring(10));
        assertThat(b.path("number").asText()).endsWith(String.format("%05d", n + 1));
    }

    @Test
    void deliveryWaitsForAMissingGstRateAndAddressesNeedAStateFromTheList() throws Exception {
        Product p = products.findById(pen).orElseThrow();
        p.setGstRate(null);
        products.save(p);
        String alice = customer();
        long id = order(alice, 1, "Maharashtra").path("id").asLong();
        String url = "/api/admin/orders/" + id + "/status";
        mvc.perform(auth(put(url), admin()).content("{\"status\":\"SHIPPED\"}")).andExpect(status().isOk());
        mvc.perform(auth(put(url), admin()).content("{\"status\":\"DELIVERED\"}")).andExpect(status().isConflict());
        assertThat(read(mvc.perform(auth(get("/api/orders/" + id), alice))).path("status").asText()).isEqualTo("SHIPPED");

        mvc.perform(auth(post("/api/orders"), alice).content(orderBody(1, "MH"))).andExpect(status().isBadRequest());
    }

    @Test
    void facebookSignsInAfterTheRoundTripAndSendsThePersonBackToTheirPage() throws Exception {
        var start = mvc.perform(get("/api/auth/facebook/start?to=/checkout")).andExpect(status().isFound()).andReturn().getResponse();
        String dialog = start.getRedirectedUrl();
        assertThat(dialog).startsWith("https://www.facebook.com/dialog/oauth?client_id=1234&redirect_uri=http://localhost/api/auth/facebook/back");
        String state = dialog.replaceAll(".*[?&]state=([^&]+).*", "$1");
        Cookie cookie = new Cookie("facebook_signin", start.getCookie("facebook_signin").getValue());

        String email = UUID.randomUUID() + "@example.com";
        when(facebook.person(eq("one-time"), any())).thenReturn(Optional.of(new FacebookPerson("fb-" + email, "Farah", email)));
        String back = mvc.perform(get("/api/auth/facebook/back?code=one-time&state=" + state).cookie(cookie))
                .andExpect(status().isFound()).andReturn().getResponse().getRedirectedUrl();
        assertThat(back).startsWith("/signed-in#session=");
        String[] parts = back.substring(back.indexOf('#') + 1).split("&");
        JsonNode session = json.readTree(Base64.getUrlDecoder().decode(parts[0].substring("session=".length())));
        assertThat(new String(Base64.getUrlDecoder().decode(parts[1].substring("to=".length())), StandardCharsets.UTF_8)).isEqualTo("/checkout");
        JsonNode profile = read(mvc.perform(auth(get("/api/me/profile"), session.path("token").asText())).andExpect(status().isOk()));
        assertThat(profile.path("name").asText()).isEqualTo("Farah");
        assertThat(profile.path("facebook").asBoolean()).isTrue();
        assertThat(profile.path("hasPassword").asBoolean()).isFalse();
    }

    @Test
    void facebookRefusesForgedOrCancelledOrEmaillessReturns() throws Exception {
        var start = mvc.perform(get("/api/auth/facebook/start?to=//elsewhere.example")).andReturn().getResponse();
        String state = start.getRedirectedUrl().replaceAll(".*[?&]state=([^&]+).*", "$1");
        Cookie cookie = new Cookie("facebook_signin", start.getCookie("facebook_signin").getValue());
        when(facebook.person(eq("no-email"), any())).thenReturn(Optional.of(new FacebookPerson("fb-x", "X", null)));

        mvc.perform(get("/api/auth/facebook/back?code=c&state=" + state)) // no cookie: not started in this browser
                .andExpect(status().isFound()).andExpect(r -> assertThat(r.getResponse().getRedirectedUrl()).isEqualTo("/sign-in?facebook=failed"));
        mvc.perform(get("/api/auth/facebook/back?code=c&state=forged").cookie(cookie))
                .andExpect(r -> assertThat(r.getResponse().getRedirectedUrl()).isEqualTo("/sign-in?facebook=failed"));
        mvc.perform(get("/api/auth/facebook/back?error=access_denied&state=" + state).cookie(cookie))
                .andExpect(r -> assertThat(r.getResponse().getRedirectedUrl()).isEqualTo("/sign-in?facebook=cancelled"));
        mvc.perform(get("/api/auth/facebook/back?code=no-email&state=" + state).cookie(cookie))
                .andExpect(r -> assertThat(r.getResponse().getRedirectedUrl()).isEqualTo("/sign-in?facebook=no-email"));
        mvc.perform(get("/api/auth/facebook/back?code=refused&state=" + state).cookie(cookie)) // the mock says no
                .andExpect(r -> assertThat(r.getResponse().getRedirectedUrl()).isEqualTo("/sign-in?facebook=failed"));
    }

    // ---- helpers ----

    private void deliver(long id) throws Exception {
        String url = "/api/admin/orders/" + id + "/status";
        String admin = admin();
        mvc.perform(auth(put(url), admin).content("{\"status\":\"SHIPPED\"}")).andExpect(status().isOk());
        mvc.perform(auth(put(url), admin).content("{\"status\":\"DELIVERED\"}")).andExpect(status().isOk());
    }

    private String sendCode(String phone) throws Exception {
        clearInvocations(sms);
        mvc.perform(send(phone)).andExpect(status().isNoContent());
        var code = ArgumentCaptor.forClass(String.class);
        verify(sms).sendCode(eq(phone), code.capture());
        return code.getValue();
    }

    private MockHttpServletRequestBuilder send(String phone) {
        return post("/api/auth/code/send").contentType(MediaType.APPLICATION_JSON).content("{\"phone\":\"" + phone + "\"}");
    }

    private MockHttpServletRequestBuilder check(String phone, String code) {
        return post("/api/auth/code/check").contentType(MediaType.APPLICATION_JSON)
                .content("{\"phone\":\"" + phone + "\",\"code\":\"" + code + "\"}");
    }

    private org.springframework.test.web.servlet.ResultActions googleSignIn(String credential) throws Exception {
        return mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credential\":\"" + credential + "\"}"));
    }

    private void withPhone(String token, String phone) throws Exception {
        mvc.perform(auth(put("/api/me/profile"), token).content("{\"name\":\"A\",\"phone\":\"" + phone + "\"}"))
                .andExpect(status().isOk());
    }

    private static String phone() {
        return "9" + String.format("%09d", ThreadLocalRandom.current().nextInt(1_000_000_000));
    }

    private JsonNode order(String token, int quantity, String state) throws Exception {
        return read(mvc.perform(auth(post("/api/orders"), token).content(orderBody(quantity, state))).andExpect(status().isCreated()));
    }

    private String orderBody(int quantity, String state) {
        BigDecimal total = BigDecimal.valueOf(300L * quantity).add(BigDecimal.valueOf(300L * quantity >= 999 ? 0 : 49));
        return """
                {"items":[{"productId":%d,"quantity":%d}],"expectedTotal":%s,
                 "address":{"fullName":"A","phone":"9876543210","line":"1 Road","city":"Pune","state":"%s","pincode":"411001"}}"""
                .formatted(pen, quantity, total, state);
    }

    private JsonNode read(org.springframework.test.web.servlet.ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private void register(String email) throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"A\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
    }

    private String customer() throws Exception {
        String email = UUID.randomUUID() + "@test.local";
        register(email);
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
