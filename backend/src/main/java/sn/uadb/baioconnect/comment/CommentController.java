package sn.uadb.baioconnect.comment;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import sn.uadb.baioconnect.user.CurrentUser;

/** Questions et commentaires publics sous les annonces. */
@RestController
public class CommentController {

    private final CommentService commentService;
    private final CurrentUser currentUser;

    public CommentController(CommentService commentService, CurrentUser currentUser) {
        this.commentService = commentService;
        this.currentUser = currentUser;
    }

    @GetMapping("/api/posts/{postId}/comments")
    public List<CommentDtos.CommentResponse> list(@PathVariable Long postId) {
        return commentService.list(postId);
    }

    @PostMapping("/api/posts/{postId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentDtos.CommentResponse create(@PathVariable Long postId,
                                              @Valid @RequestBody CommentDtos.CommentRequest request,
                                              Authentication authentication) {
        return commentService.create(postId, request.content(), currentUser.require(authentication));
    }

    @PutMapping("/api/comments/{id}")
    public CommentDtos.CommentResponse edit(@PathVariable Long id,
                                            @Valid @RequestBody CommentDtos.CommentRequest request,
                                            Authentication authentication) {
        return commentService.edit(id, request.content(), currentUser.require(authentication));
    }

    @DeleteMapping("/api/comments/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
        commentService.delete(id, currentUser.require(authentication));
        return ResponseEntity.noContent().build();
    }
}
