package sn.uadb.baioconnect.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import sn.uadb.baioconnect.common.ErrorResponse;

/**
 * Limitation du débit par adresse IP (sujet B, B3 ; OWASP A07 et API4:2023).
 *
 * Algorithme du seau à jetons (Bucket4j) : chaque adresse IP dispose d'un seau de N jetons par règle ;
 * chaque requête en consomme un ; les jetons reviennent PROGRESSIVEMENT (N jetons répartis sur la période,
 * « refillGreedy »). Seau vide → 429 Too Many Requests + en-tête Retry-After.
 *
 * Pourquoi progressif : avec un remplissage d'un bloc à heure fixe (fenêtre fixe), une série d'essais à
 * cheval sur deux fenêtres passait (5 en fin de fenêtre + 5 au début de la suivante).
 *
 * Placé AVANT le filtre CSRF et l'authentification : une tentative de force brute est décomptée
 * même si elle est mal formée.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger("securite");

    /** Une règle : quelles requêtes, combien, sur quelle période. */
    public record Rule(String name, HttpMethod method, String pathPrefix, boolean exactPath,
                       long capacity, Duration period) {

        boolean matches(HttpServletRequest request) {
            if (method != null && !method.matches(request.getMethod())) {
                return false;
            }
            String path = request.getRequestURI();
            return exactPath ? path.equals(pathPrefix) : path.startsWith(pathPrefix);
        }
    }

    private final List<Rule> rules;
    /** Clé = règle + IP. Les entrées inactives depuis 1 h sont oubliées, et le cache est borné. */
    private final Cache<String, Bucket> buckets = Caffeine.newBuilder()
            .expireAfterAccess(1, TimeUnit.HOURS)
            .maximumSize(100_000)
            .build();

    public RateLimitFilter(List<Rule> rules) {
        this.rules = rules;
    }

    /** Limites retenues pour BAIO Connect (volontairement strictes pour la démonstration). */
    public static List<Rule> defaultRules() {
        return List.of(
                // Connexion : 5 essais d'affilée, puis 1 par minute (5 jetons regagnés sur 5 min) → la 6e est bloquée
                new Rule("connexion", HttpMethod.POST, "/api/auth/login", true, 5, Duration.ofMinutes(5)),
                // Inscription : 3 comptes d'affilée, puis 1 toutes les 3 min 20 s (faux comptes en masse)
                new Rule("inscription", HttpMethod.POST, "/api/auth/register", true, 3, Duration.ofMinutes(10)),
                // Autres écritures (questions, annonces…) : 30 d'affilée, puis 1 toutes les 2 s (spam)
                new Rule("ecriture", null, "/api/", false, 30, Duration.ofMinutes(1)));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Rule rule = findRule(request);
        if (rule == null) {
            chain.doFilter(request, response);
            return;
        }
        String ip = request.getRemoteAddr();
        Bucket bucket = buckets.get(rule.name() + "|" + ip, key -> newBucket(rule));
        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) {
            response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));
            chain.doFilter(request, response);
            return;
        }
        long retryAfter = Math.max(1, TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill()) + 1);
        log.warn("Limite atteinte ({}) : {} {} depuis {} ; nouvel essai possible dans {} s", rule.name(),
                request.getMethod(), SecurityEventLogger.clean(request.getRequestURI()), ip, retryAfter);
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(retryAfter));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(ErrorResponse.of(HttpStatus.TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessayez dans " + retryAfter + " secondes.").toJson());
    }

    /** Seules les écritures sont limitées ; la première règle qui correspond s'applique. */
    private Rule findRule(HttpServletRequest request) {
        String method = request.getMethod();
        if (HttpMethod.GET.matches(method) || HttpMethod.HEAD.matches(method) || HttpMethod.OPTIONS.matches(method)) {
            return null;
        }
        return rules.stream().filter(rule -> rule.matches(request)).findFirst().orElse(null);
    }

    private static Bucket newBucket(Rule rule) {
        return Bucket.builder()
                .addLimit(Bandwidth.builder().capacity(rule.capacity())
                        .refillGreedy(rule.capacity(), rule.period()).build())
                .build();
    }
}
