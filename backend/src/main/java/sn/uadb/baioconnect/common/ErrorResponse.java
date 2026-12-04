package sn.uadb.baioconnect.common;

import java.time.Instant;

import org.springframework.http.HttpStatus;

/** Format unique des erreurs (schéma Error du contrat OpenAPI). Aucune trace technique (A10). */
public record ErrorResponse(int status, String error, String message, Instant timestamp) {

    public static ErrorResponse of(HttpStatus status, String message) {
        return new ErrorResponse(status.value(), status.getReasonPhrase(), message, Instant.now());
    }

    /** Version JSON écrite à la main, pour les filtres de sécurité qui s'exécutent hors de Spring MVC. */
    public String toJson() {
        return "{\"status\":" + status
                + ",\"error\":\"" + escape(error)
                + "\",\"message\":\"" + escape(message)
                + "\",\"timestamp\":\"" + timestamp + "\"}";
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
