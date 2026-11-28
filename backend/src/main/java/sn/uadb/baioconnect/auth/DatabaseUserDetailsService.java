package sn.uadb.baioconnect.auth;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import sn.uadb.baioconnect.user.UserRepository;

/** Charge un utilisateur depuis PostgreSQL pour Spring Security. L'identifiant est l'e-mail. */
@Service
public class DatabaseUserDetailsService implements UserDetailsService {

    private final UserRepository users;

    public DatabaseUserDetailsService(UserRepository users) {
        this.users = users;
    }

    @Override
    public UserDetails loadUserByUsername(String email) {
        return users.findByEmailIgnoreCase(email)
                .map(user -> org.springframework.security.core.userdetails.User
                        .withUsername(user.getEmail())
                        .password(user.getPasswordHash())
                        .roles(user.getRole().name())
                        .build())
                // Message générique : ne pas révéler si l'e-mail existe (énumération de comptes, A07)
                .orElseThrow(() -> new UsernameNotFoundException("Identifiants invalides"));
    }
}
