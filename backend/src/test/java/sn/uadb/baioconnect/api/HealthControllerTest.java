package sn.uadb.baioconnect.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class HealthControllerTest {

    @Test
    void contextLoads() {
        // Le contexte Spring démarre : la configuration est valide
    }

    @Test
    void healthRenvoieUp() {
        assertThat(new HealthController().health()).containsEntry("status", "UP");
    }
}
