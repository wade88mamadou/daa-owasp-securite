package sn.uadb.baioconnect.post;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/**
 * Les recherches passent par des Specifications (PostSpecifications) : l'API Criteria de JPA
 * lie toujours la saisie de l'utilisateur comme paramètre, jamais par concaténation SQL (A05).
 */
public interface PostRepository extends JpaRepository<Post, Long>, JpaSpecificationExecutor<Post> {
}
