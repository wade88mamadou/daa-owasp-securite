package sn.uadb.baioconnect.post;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import sn.uadb.baioconnect.comment.CommentRepository;
import sn.uadb.baioconnect.common.ApiException;
import sn.uadb.baioconnect.user.AuthorResponse;
import sn.uadb.baioconnect.user.User;

/**
 * Les opérations d'écriture portent @PreAuthorize : seconde barrière derrière les règles d'URL de
 * SecurityConfig. Si une règle d'URL est mal écrite (scénario B1), l'archivage reste refusé (403).
 */
@Service
@Transactional(readOnly = true)
public class PostService {

    private static final int MAX_PAGE_SIZE = 50;

    private final PostRepository posts;
    private final CommentRepository comments;

    public PostService(PostRepository posts, CommentRepository comments) {
        this.posts = posts;
        this.comments = comments;
    }

    public PostDtos.PostPage list(Category category, String q, int page, int size) {
        Specification<Post> spec = PostSpecifications.hasStatus(PostStatus.PUBLISHED);
        if (category != null) {
            spec = spec.and(PostSpecifications.hasCategory(category));
        }
        if (q != null && !q.isBlank()) {
            spec = spec.and(PostSpecifications.matches(q.trim()));
        }
        PageRequest pageRequest = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Post> result = posts.findAll(spec, pageRequest);
        return new PostDtos.PostPage(
                result.getContent().stream().map(this::toSummary).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    /** Une annonce archivée n'est visible que par les agents BAIO. */
    public PostDtos.PostResponse get(Long id, boolean viewerIsAgent) {
        Post post = find(id);
        if (post.getStatus() == PostStatus.ARCHIVED && !viewerIsAgent) {
            throw ApiException.notFound("Annonce introuvable");
        }
        return toResponse(post);
    }

    @Transactional
    @PreAuthorize("hasRole('AGENT')")
    public PostDtos.PostResponse create(PostDtos.PostRequest request, User author) {
        Post post = posts.save(new Post(request.title().trim(), request.category(), request.content().trim(),
                request.deadline(), blankToNull(request.applyUrl()), author));
        return toResponse(post);
    }

    @Transactional
    @PreAuthorize("hasRole('AGENT')")
    public PostDtos.PostResponse update(Long id, PostDtos.PostRequest request) {
        Post post = find(id);
        post.update(request.title().trim(), request.category(), request.content().trim(),
                request.deadline(), blankToNull(request.applyUrl()));
        return toResponse(post);
    }

    @Transactional
    @PreAuthorize("hasRole('AGENT')")
    public void archive(Long id) {
        find(id).archive();
    }

    Post find(Long id) {
        return posts.findById(id).orElseThrow(() -> ApiException.notFound("Annonce introuvable"));
    }

    private PostDtos.PostSummary toSummary(Post post) {
        return new PostDtos.PostSummary(post.getId(), post.getTitle(), post.getCategory(), post.getDeadline(),
                comments.countByPostId(post.getId()), post.getCreatedAt());
    }

    private PostDtos.PostResponse toResponse(Post post) {
        return new PostDtos.PostResponse(post.getId(), post.getTitle(), post.getCategory(), post.getContent(),
                post.getDeadline(), post.getApplyUrl(), post.getStatus(), AuthorResponse.from(post.getAuthor()),
                comments.countByPostId(post.getId()), post.getCreatedAt(), post.getUpdatedAt());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
