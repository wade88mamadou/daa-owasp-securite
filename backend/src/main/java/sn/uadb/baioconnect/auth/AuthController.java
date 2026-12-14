package sn.uadb.baioconnect.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import sn.uadb.baioconnect.common.ApiException;
import sn.uadb.baioconnect.user.CurrentUser;
import sn.uadb.baioconnect.user.Role;
import sn.uadb.baioconnect.user.User;
import sn.uadb.baioconnect.user.UserRepository;
import sn.uadb.baioconnect.user.UserResponse;

/** Inscription, connexion et profil (la déconnexion est gérée par SecurityConfig). */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final CurrentUser currentUser;

    public AuthController(UserRepository users, PasswordEncoder passwordEncoder,
                          AuthenticationManager authenticationManager,
                          SecurityContextRepository securityContextRepository,
                          CurrentUser currentUser) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
        this.currentUser = currentUser;
    }

    /**
     * Dépose le cookie XSRF-TOKEN. Spring ne génère le jeton qu'à la demande : le lire ici force
     * son écriture dans le cookie. Le frontend appelle ce point d'accès avant sa première écriture.
     */
    @GetMapping("/csrf")
    public ResponseEntity<Void> csrf(CsrfToken csrfToken) {
        csrfToken.getToken();
        return ResponseEntity.noContent().build();
    }

    /** Crée toujours un compte STUDENT : le rôle n'est jamais lu dans la requête (A01). */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UserResponse register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        // BCrypt limite le mot de passe à 72 OCTETS (un « é » en compte 2) : sinon encode() échoue en 500
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "password : 72 octets maximum");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("Cet e-mail est déjà utilisé");
        }
        User user = users.save(new User(email, passwordEncoder.encode(request.password()),
                request.fullName().trim(), Role.STUDENT));
        return UserResponse.from(user);
    }

    @PostMapping("/login")
    public UserResponse login(@Valid @RequestBody AuthDtos.LoginRequest request,
                              HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(email, request.password()));
        } catch (AuthenticationException ex) {
            // A09 : l'échec est journalisé ; A07 : message identique que l'e-mail existe ou non
            log.warn("Échec de connexion pour {} depuis {}", forLog(email), httpRequest.getRemoteAddr());
            throw ApiException.unauthorized("E-mail ou mot de passe incorrect");
        }

        // Nouvelle session à la connexion : protège contre la fixation de session (A07)
        if (httpRequest.getSession(false) != null) {
            httpRequest.changeSessionId();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        log.info("Connexion réussie de {}", forLog(email));
        return UserResponse.from(currentUser.require(authentication));
    }

    /** Empêche l'injection de fausses lignes dans les journaux via des retours à la ligne (A09). */
    private static String forLog(String value) {
        return value.replaceAll("[\\r\\n\\t]", "_");
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return UserResponse.from(currentUser.require(authentication));
    }
}
