package sn.uadb.baioconnect.config;

import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfFilter;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import sn.uadb.baioconnect.common.ErrorResponse;

/**
 * Règles d'accès de l'API (A01) et authentification par session (A07).
 *
 * Défense en profondeur :
 *  1. règles par URL ci-dessous, avec refus par défaut (denyAll) ;
 *  2. @PreAuthorize sur les services (activé par @EnableMethodSecurity) : même si une règle d'URL
 *     est mal écrite, l'opération reste refusée ;
 *  3. contrôle du propriétaire dans CommentService (un étudiant ne touche qu'à ses messages).
 * La session (durée, cookie HttpOnly / SameSite / Secure) est réglée dans application.yml.
 *
 * Protection CSRF : jeton XSRF-TOKEN / X-XSRF-TOKEN (csrf.spa()).
 * Limitation du débit par IP : RateLimitFilter (Bucket4j), 429 + Retry-After.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    /** Désactivable uniquement pour les tests qui ne portent pas sur la limitation du débit. */
    @Value("${baio.rate-limit.enabled:true}")
    private boolean rateLimitEnabled;

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        if (rateLimitEnabled) {
            // B3 : limitation du débit par IP, avant le CSRF et l'authentification
            http.addFilterBefore(new RateLimitFilter(RateLimitFilter.defaultRules()), CsrfFilter.class);
        }
        http
                // B2 corrigé : protection CSRF pour application monopage (React).
                //  - le serveur dépose un jeton aléatoire dans le cookie XSRF-TOKEN (lisible par notre JavaScript) ;
                //  - toute requête POST / PUT / DELETE doit le renvoyer dans l'en-tête X-XSRF-TOKEN ;
                //  - un site pirate peut faire envoyer le cookie de session, mais ne peut ni lire ce cookie
                //    (même origine exigée) ni ajouter cet en-tête : sa requête est refusée (403).
                .csrf(csrf -> csrf.spa())
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .securityContext(context -> context.securityContextRepository(securityContextRepository()))
                .authorizeHttpRequests(auth -> auth
                        // Les pages d'erreur internes de Spring restent accessibles (sinon un 404 deviendrait 401)
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        // Lecture publique
                        .requestMatchers(HttpMethod.GET, "/api/health", "/api/auth/csrf",
                                "/api/posts", "/api/posts/*", "/api/posts/*/comments").permitAll()
                        .requestMatchers("/actuator/health/**").permitAll()
                        // Inscription et connexion
                        .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
                        // Gestion des annonces : agents BAIO uniquement.
                        // B1 corrigé : "/api/posts/*" couvre bien "/api/posts/5" (le motif "/api/posts" ne le couvrait pas).
                        .requestMatchers(HttpMethod.POST, "/api/posts").hasRole("AGENT")
                        .requestMatchers(HttpMethod.PUT, "/api/posts/*").hasRole("AGENT")
                        .requestMatchers(HttpMethod.DELETE, "/api/posts/*").hasRole("AGENT")
                        // Actions d'un utilisateur connecté (le contrôle du propriétaire se fait dans le service)
                        .requestMatchers(HttpMethod.GET, "/api/auth/me").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/posts/*/comments").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/comments/*").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/comments/*").authenticated()
                        // Refus par défaut : toute route non listée ci-dessus est interdite, même connecté.
                        // Une route oubliée devient une erreur visible (403) plutôt qu'une porte ouverte.
                        .anyRequest().denyAll())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) ->
                                writeError(response, HttpStatus.UNAUTHORIZED, "Connexion requise"))
                        .accessDeniedHandler((request, response, ex) -> {
                            // A09 : chaque refus est journalisé avec l'utilisateur, la méthode et la route
                            if (ex instanceof CsrfException) {
                                SecurityEventLogger.csrfRejected(request);
                                writeError(response, HttpStatus.FORBIDDEN, "Jeton CSRF manquant ou invalide");
                            } else {
                                SecurityEventLogger.accessDenied(request);
                                writeError(response, HttpStatus.FORBIDDEN, "Accès refusé");
                            }
                        }))
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT))
                        .invalidateHttpSession(true)
                        .deleteCookies("JSESSIONID"));
        return http.build();
    }

    /** BCrypt : hachage lent et salé des mots de passe (A04). */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService userDetailsService, PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }

    /** La session (et donc la connexion) est conservée côté serveur ; le navigateur ne garde qu'un cookie HttpOnly. */
    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    private static void writeError(HttpServletResponse response, HttpStatus status, String message)
            throws java.io.IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(ErrorResponse.of(status, message).toJson());
    }
}
