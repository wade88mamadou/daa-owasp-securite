package sn.uadb.baioconnect.comment;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import sn.uadb.baioconnect.common.ApiException;
import sn.uadb.baioconnect.post.Post;
import sn.uadb.baioconnect.post.PostRepository;
import sn.uadb.baioconnect.post.PostStatus;
import sn.uadb.baioconnect.user.User;

@Service
@Transactional(readOnly = true)
public class CommentService {

    private static final Logger log = LoggerFactory.getLogger(CommentService.class);

    private final CommentRepository comments;
    private final PostRepository posts;

    public CommentService(CommentRepository comments, PostRepository posts) {
        this.comments = comments;
        this.posts = posts;
    }

    public List<CommentDtos.CommentResponse> list(Long postId) {
        findPublishedPost(postId);
        return comments.findByPostIdOrderByCreatedAtAsc(postId).stream()
                .map(CommentDtos.CommentResponse::from)
                .toList();
    }

    @Transactional
    @PreAuthorize("isAuthenticated()")
    public CommentDtos.CommentResponse create(Long postId, String content, User author) {
        Post post = findPublishedPost(postId);
        Comment comment = comments.save(new Comment(content.trim(), post, author));
        return CommentDtos.CommentResponse.from(comment);
    }

    /** Seul l'auteur peut modifier son message : protection contre l'IDOR (A01, scénario S6). */
    @Transactional
    @PreAuthorize("isAuthenticated()")
    public CommentDtos.CommentResponse edit(Long commentId, String content, User user) {
        Comment comment = find(commentId);
        if (!comment.isWrittenBy(user)) {
            log.warn("Modification refusée : {} a tenté de modifier le message {}", user.getEmail(), commentId);
            throw ApiException.forbidden("Vous ne pouvez modifier que vos propres messages");
        }
        findPublishedPost(comment.getPost().getId());
        comment.edit(content.trim());
        return CommentDtos.CommentResponse.from(comment);
    }

    /** L'auteur supprime son message ; un agent BAIO peut supprimer n'importe quel message (modération). */
    @Transactional
    @PreAuthorize("isAuthenticated()")
    public void delete(Long commentId, User user) {
        Comment comment = find(commentId);
        if (!comment.isWrittenBy(user) && !user.isAgent()) {
            log.warn("Suppression refusée : {} a tenté de supprimer le message {}", user.getEmail(), commentId);
            throw ApiException.forbidden("Vous ne pouvez supprimer que vos propres messages");
        }
        if (user.isAgent() && !comment.isWrittenBy(user)) {
            // A09 : trace des actions de modération
            log.info("Modération : {} a supprimé le message {}", user.getEmail(), commentId);
        }
        comments.delete(comment);
    }

    private Comment find(Long id) {
        return comments.findById(id).orElseThrow(() -> ApiException.notFound("Message introuvable"));
    }

    private Post findPublishedPost(Long postId) {
        Post post = posts.findById(postId).orElseThrow(() -> ApiException.notFound("Annonce introuvable"));
        if (post.getStatus() != PostStatus.PUBLISHED) {
            throw ApiException.notFound("Annonce introuvable");
        }
        return post;
    }
}
