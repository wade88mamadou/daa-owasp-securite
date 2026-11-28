package sn.uadb.baioconnect.post;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import sn.uadb.baioconnect.user.AuthorResponse;

/** Schémas PostRequest, Post, PostSummary et PostPage du contrat OpenAPI. */
public final class PostDtos {

    private PostDtos() {
    }

    public record PostRequest(
            @NotBlank @Size(min = 5, max = 150) String title,
            @NotNull Category category,
            @NotBlank @Size(max = 20000) String content,
            LocalDate deadline,
            // A05 : seuls les liens https:// sont acceptés (bloque javascript:, data:, http:)
            @Size(max = 500) @Pattern(regexp = "^$|^https://\\S+$", message = "doit commencer par https://")
            String applyUrl) {
    }

    public record PostResponse(Long id, String title, Category category, String content, LocalDate deadline,
                               String applyUrl, PostStatus status, AuthorResponse author, long commentCount,
                               Instant createdAt, Instant updatedAt) {
    }

    public record PostSummary(Long id, String title, Category category, LocalDate deadline, long commentCount,
                              Instant createdAt) {
    }

    public record PostPage(List<PostSummary> content, int page, int size, long totalElements, int totalPages) {
    }
}
