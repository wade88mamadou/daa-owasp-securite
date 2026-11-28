package sn.uadb.baioconnect.user;

/** Utilisateur tel que renvoyé par l'API : jamais de mot de passe ni de hash. */
public record UserResponse(Long id, String email, String fullName, Role role) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getRole());
    }
}
