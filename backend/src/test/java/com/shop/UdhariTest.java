package com.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** The udhari (credit) book: balances add up, mistakes can be erased, and no debt vanishes by accident. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UdhariTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void theBookAddsUpAndOnlyTheOwnerSeesIt() throws Exception {
        String admin = admin();
        String name = "Salim " + UUID.randomUUID().toString().substring(0, 6);
        mvc.perform(auth(get("/api/admin/udhari"), customer())).andExpect(status().isForbidden());
        mvc.perform(auth(post("/api/admin/udhari"), admin).content("{\"name\":\"" + name + "\",\"phone\":\"12345\"}"))
                .andExpect(status().isBadRequest());

        JsonNode book = send(post("/api/admin/udhari"), admin, "{\"name\":\"" + name + "\",\"phone\":\"+91 98765 43210\",\"note\":\"Near the school\"}", 201);
        long id = book.path("person").path("id").asLong();
        assertThat(book.path("person").path("phone").asText()).isEqualTo("9876543210");

        send(post("/api/admin/udhari/" + id + "/entries"), admin, "{\"gave\":true,\"amount\":500,\"note\":\"Rice and oil\",\"day\":\"" + LocalDate.now().minusDays(3) + "\"}", 201);
        send(post("/api/admin/udhari/" + id + "/entries"), admin, "{\"gave\":true,\"amount\":120.50}", 201);
        book = send(post("/api/admin/udhari/" + id + "/entries"), admin, "{\"gave\":false,\"amount\":200}", 201);
        assertThat(book.path("person").path("balance").decimalValue()).isEqualByComparingTo("420.50");
        assertThat(book.path("entries")).hasSize(3);
        // Newest first, each with what was owed after it
        assertThat(book.path("entries").get(2).path("balanceAfter").decimalValue()).isEqualByComparingTo("500");

        mvc.perform(auth(post("/api/admin/udhari/" + id + "/entries"), admin).content("{\"gave\":true,\"amount\":0}")).andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/admin/udhari/" + id + "/entries"), admin)
                .content("{\"gave\":true,\"amount\":10,\"day\":\"" + LocalDate.now().plusDays(3) + "\"}")).andExpect(status().isBadRequest());

        JsonNode list = json.readTree(mvc.perform(auth(get("/api/admin/udhari"), admin)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        JsonNode mine = null;
        for (JsonNode p : list) if (p.path("id").asLong() == id) mine = p;
        assertThat(mine).isNotNull();
        assertThat(mine.path("balance").decimalValue()).isEqualByComparingTo("420.50");
        assertThat(mine.path("entries").asLong()).isEqualTo(3);

        // Someone who still owes can't be removed
        mvc.perform(auth(delete("/api/admin/udhari/" + id), admin)).andExpect(status().isConflict());

        // Erase the payment written by mistake, then settle up and remove
        long payment = book.path("entries").get(0).path("id").asLong();
        book = send(delete("/api/admin/udhari/" + id + "/entries/" + payment), admin, null, 200);
        assertThat(book.path("person").path("balance").decimalValue()).isEqualByComparingTo("620.50");
        send(post("/api/admin/udhari/" + id + "/entries"), admin, "{\"gave\":false,\"amount\":620.50}", 201);
        mvc.perform(auth(delete("/api/admin/udhari/" + id), admin)).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/admin/udhari/" + id), admin)).andExpect(status().isNotFound());

        // The owner can remove someone who still owes, but only by saying so
        long other = send(post("/api/admin/udhari"), admin, "{\"name\":\"Moved away\"}", 201).path("person").path("id").asLong();
        send(post("/api/admin/udhari/" + other + "/entries"), admin, "{\"gave\":true,\"amount\":50}", 201);
        mvc.perform(auth(delete("/api/admin/udhari/" + other), admin)).andExpect(status().isConflict());
        mvc.perform(auth(delete("/api/admin/udhari/" + other + "?evenIfOwing=true"), admin)).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/admin/udhari/" + other), admin)).andExpect(status().isNotFound());
    }

    private JsonNode send(MockHttpServletRequestBuilder request, String token, String body, int expected) throws Exception {
        request = auth(request, token);
        if (body != null) request = request.content(body);
        return json.readTree(mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString());
    }

    private String customer() throws Exception {
        String email = UUID.randomUUID() + "@test.local";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Eve\",\"email\":\"" + email + "\",\"password\":\"password1\"}")).andExpect(status().isCreated());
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
