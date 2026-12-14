package sn.uadb.baioconnect.comment;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import jakarta.validation.Validator;
import sn.uadb.baioconnect.common.ApiException;
import sn.uadb.baioconnect.user.CurrentUser;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Questions et commentaires publics sous les annonces. */
@RestController
public class CommentController {

    private final CommentService commentService;
    private final CurrentUser currentUser;
    private final JsonMapper jsonMapper;
    private final Validator validator;

    public CommentController(CommentService commentService, CurrentUser currentUser,
                             JsonMapper jsonMapper, Validator validator) {
        this.commentService = commentService;
        this.currentUser = currentUser;
        this.jsonMapper = jsonMapper;
        this.validator = validator;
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

    /**
     * ⚠️ FAILLE VOLONTAIRE (back-0, scénario B2) : la même création accepte aussi du text/plain,
     * « pour compatibilité avec d'anciens clients ». text/plain est un type « simple » : un formulaire
     * HTML d'un autre site peut l'envoyer sans requête préalable CORS, et le navigateur y joint le
     * cookie de session de la victime. Sans jeton CSRF, la question est publiée en son nom (CSRF).
     */
    @PostMapping(value = "/api/posts/{postId}/comments", consumes = MediaType.TEXT_PLAIN_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CommentDtos.CommentResponse createFromText(@PathVariable Long postId, @RequestBody String body,
                                                      Authentication authentication) {
        CommentDtos.CommentRequest request;
        try {
            request = jsonMapper.readValue(body, CommentDtos.CommentRequest.class);
        } catch (JacksonException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Corps de requête invalide");
        }
        if (!validator.validate(request).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "content : obligatoire, 1000 caractères maximum");
        }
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
