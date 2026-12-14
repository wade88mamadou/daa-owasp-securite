package sn.uadb.baioconnect.config;

import java.nio.charset.StandardCharsets;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import jakarta.servlet.http.HttpServletResponse;
import sn.uadb.baioconnect.common.ErrorResponse;

/**
 * Règles d'accès de l'API (A01) et authentification par session (A07).
 *
 * Phase 5 (sujet B, P2) – à ajouter ici :
 *  - S8 : protection CSRF (jeton dans le cookie XSRF-TOKEN, en-tête X-XSRF-TOKEN) ;
 *  - S7 : rate-limiting sur /api/auth/login ;
 *  - cookie de session Secure + SameSite=Strict en production.
 */
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        http
                // ⚠️ Désactivé TEMPORAIREMENT : la protection CSRF est le scénario S8 de la phase 5.
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .securityContext(context -> context.securityContextRepository(securityContextRepository()))
                .authorizeHttpRequests(auth -> auth
                        // Lecture publique
                        .requestMatchers(HttpMethod.GET, "/api/health", "/api/auth/csrf",
                                "/api/posts", "/api/posts/*", "/api/posts/*/comments").permitAll()
                        .requestMatchers("/actuator/health/**").permitAll()
                        // Inscription et connexion
                        .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
                        // Gestion des annonces : agents BAIO uniquement
                        .requestMatchers(HttpMethod.POST, "/api/posts").hasRole("AGENT")
                        .requestMatchers(HttpMethod.PUT, "/api/posts/*").hasRole("AGENT")
                        // ⚠️ FAILLE VOLONTAIRE (back-0, scénario B1) : le motif "/api/posts" ne couvre PAS
                        // "/api/posts/5". DELETE /api/posts/{id} tombe donc dans anyRequest().authenticated() :
                        // n'importe quel étudiant connecté peut archiver une annonce (A01).
                        .requestMatchers(HttpMethod.DELETE, "/api/posts").hasRole("AGENT")
                        // Tout le reste exige une connexion (le contrôle du propriétaire se fait dans le service)
                        .anyRequest().authenticated())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) ->
                                writeError(response, HttpStatus.UNAUTHORIZED, "Connexion requise"))
                        .accessDeniedHandler((request, response, ex) ->
                                writeError(response, HttpStatus.FORBIDDEN, "Accès refusé")))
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
