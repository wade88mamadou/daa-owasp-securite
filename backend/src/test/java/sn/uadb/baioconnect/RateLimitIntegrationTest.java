package sn.uadb.baioconnect;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * Sujet B, B3 : limitation du débit par adresse IP.
 * Chaque test utilise sa propre adresse IP fictive : les seaux des tests ne se mélangent pas.
 */
@SpringBootTest
class RateLimitIntegrationTest {

    private static final String MAUVAIS_IDENTIFIANTS = "{\"email\":\"inconnu@uadb.sn\",\"password\":\"mauvais-mot-de-passe\"}";

    @Autowired
    private WebApplicationContext context;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void laSixiemeTentativeDeConnexionEstBloquee() throws Exception {
        for (int i = 1; i <= 5; i++) {
            mvc.perform(login("10.0.0.1"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(header().string("X-RateLimit-Remaining", String.valueOf(5 - i)));
        }
        mvc.perform(login("10.0.0.1"))
                .andExpect(status().isTooManyRequests())
                // 1 jeton regagné par minute : l'attente annoncée ne dépasse jamais 60 s
                .andExpect(header().string("Retry-After", org.hamcrest.Matchers.matchesPattern("[1-9]|[1-5][0-9]|60")))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Trop de tentatives")));
    }

    /** Un seau par adresse IP : bloquer un attaquant ne bloque pas les autres étudiants. */
    @Test
    void uneAutreAdresseIpNestPasBloquee() throws Exception {
        for (int i = 1; i <= 6; i++) {
            mvc.perform(login("10.0.0.2"));
        }
        mvc.perform(login("10.0.0.2")).andExpect(status().isTooManyRequests());
        mvc.perform(login("10.0.0.3")).andExpect(status().isUnauthorized());
    }

    @Test
    void lesLecturesNeSontPasLimitees() throws Exception {
        for (int i = 1; i <= 40; i++) {
            mvc.perform(get("/api/posts").with(ip("10.0.0.4"))).andExpect(status().isOk());
        }
    }

    @Test
    void laQuatriemeInscriptionEstBloquee() throws Exception {
        for (int i = 1; i <= 3; i++) {
            mvc.perform(post("/api/auth/register").with(ip("10.0.0.5")).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post("/api/auth/register").with(ip("10.0.0.5")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isTooManyRequests());
    }

    private static org.springframework.test.web.servlet.RequestBuilder login(String address) {
        return post("/api/auth/login").with(ip(address)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(MAUVAIS_IDENTIFIANTS);
    }

    private static RequestPostProcessor ip(String address) {
        return request -> {
            request.setRemoteAddr(address);
            return request;
        };
    }
}
