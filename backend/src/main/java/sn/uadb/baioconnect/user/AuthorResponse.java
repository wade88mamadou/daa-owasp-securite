package sn.uadb.baioconnect.user;

/** Auteur d'une annonce ou d'un message : ni e-mail ni donnée sensible (schéma Author du contrat). */
public record AuthorResponse(Long id, String fullName, Role role) {

    public static AuthorResponse from(User user) {
        return new AuthorResponse(user.getId(), user.getFullName(), user.getRole());
    }
}
