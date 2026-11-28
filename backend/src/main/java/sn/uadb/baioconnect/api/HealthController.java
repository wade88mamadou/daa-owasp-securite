package sn.uadb.baioconnect.api;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/health – premier endpoint du contrat OpenAPI (docs/api/openapi.yaml).
 * Sert à valider toute la chaîne : build, tests, Docker, CI/CD, proxy nginx.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }
}
