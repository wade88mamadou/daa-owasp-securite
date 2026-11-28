package sn.uadb.baioconnect.user;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import sn.uadb.baioconnect.common.ApiException;

/** Retrouve en base l'utilisateur correspondant à la session en cours. */
@Component
public class CurrentUser {

    private final UserRepository users;

    public CurrentUser(UserRepository users) {
        this.users = users;
    }

    public User require(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw ApiException.unauthorized("Connexion requise");
        }
        return users.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> ApiException.unauthorized("Connexion requise"));
    }
}
