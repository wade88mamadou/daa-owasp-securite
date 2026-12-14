package sn.uadb.baioconnect.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Journal des événements de sécurité (A09) : un refus d'accès doit laisser une trace exploitable
 * (qui, quoi, depuis où) pour repérer une tentative d'élévation de privilèges.
 */
public final class SecurityEventLogger {

    private static final Logger log = LoggerFactory.getLogger("securite");

    private SecurityEventLogger() {
    }

    public static void accessDenied(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String who = auth != null && auth.isAuthenticated() ? auth.getName() : "anonyme";
        log.warn("Accès refusé : {} {} par {} depuis {}", request.getMethod(),
                clean(request.getRequestURI()), clean(who), request.getRemoteAddr());
    }

    public static void csrfRejected(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String who = auth != null && auth.isAuthenticated() ? auth.getName() : "anonyme";
        log.warn("Requête refusée (jeton CSRF manquant ou invalide) : {} {} pour {} depuis {}", request.getMethod(),
                clean(request.getRequestURI()), clean(who), request.getRemoteAddr());
    }

    /** Empêche l'injection de fausses lignes dans les journaux (retours à la ligne). */
    static String clean(String value) {
        return value == null ? "" : value.replaceAll("[\\r\\n\\t]", "_");
    }
}
