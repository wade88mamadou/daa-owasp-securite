package sn.uadb.baioconnect.post;

import java.util.Locale;

import org.springframework.data.jpa.domain.Specification;

/** Filtres combinables pour la liste des annonces. */
final class PostSpecifications {

    private PostSpecifications() {
    }

    static Specification<Post> hasStatus(PostStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    static Specification<Post> hasCategory(Category category) {
        return (root, query, cb) -> cb.equal(root.get("category"), category);
    }

    /** Mot-clé dans le titre ou le contenu, sans tenir compte de la casse. */
    static Specification<Post> matches(String keyword) {
        String pattern = "%" + escapeLike(keyword.toLowerCase(Locale.ROOT)) + "%";
        return (root, query, cb) -> cb.or(
                cb.like(cb.lower(root.get("title")), pattern, '\\'),
                cb.like(cb.lower(root.get("content")), pattern, '\\'));
    }

    /** Neutralise les jokers % et _ saisis par l'utilisateur. */
    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
