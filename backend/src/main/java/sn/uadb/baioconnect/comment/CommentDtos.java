package sn.uadb.baioconnect.comment;

import java.time.Instant;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import sn.uadb.baioconnect.user.AuthorResponse;

/** Schémas CommentRequest et Comment du contrat OpenAPI. */
public final class CommentDtos {

    private CommentDtos() {
    }

    /** Seul le texte est lu : l'auteur et le badge « officiel » sont décidés par le serveur (A01). */
    public record CommentRequest(@NotBlank @Size(max = 1000) String content) {
    }

    public record CommentResponse(Long id, String content, boolean official, AuthorResponse author,
                                  Instant createdAt, Instant updatedAt) {

        static CommentResponse from(Comment comment) {
            return new CommentResponse(comment.getId(), comment.getContent(), comment.isOfficial(),
                    AuthorResponse.from(comment.getAuthor()), comment.getCreatedAt(), comment.getUpdatedAt());
        }
    }
}
