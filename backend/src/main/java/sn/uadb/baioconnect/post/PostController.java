package sn.uadb.baioconnect.post;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import sn.uadb.baioconnect.user.CurrentUser;

/**
 * Annonces du BAIO. Les règles d'accès (lecture publique, écriture réservée au rôle AGENT)
 * sont déclarées dans SecurityConfig.
 */
@RestController
@RequestMapping("/api/posts")
public class PostController {

    private final PostService postService;
    private final CurrentUser currentUser;

    public PostController(PostService postService, CurrentUser currentUser) {
        this.postService = postService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public PostDtos.PostPage list(@RequestParam(required = false) Category category,
                                  @RequestParam(required = false) String q,
                                  @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "10") int size) {
        if (q != null && q.length() > 100) {
            q = q.substring(0, 100);
        }
        return postService.list(category, q, page, size);
    }

    @GetMapping("/{id}")
    public PostDtos.PostResponse get(@PathVariable Long id, Authentication authentication) {
        boolean isAgent = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_AGENT".equals(a.getAuthority()));
        return postService.get(id, isAgent);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PostDtos.PostResponse create(@Valid @RequestBody PostDtos.PostRequest request,
                                        Authentication authentication) {
        return postService.create(request, currentUser.require(authentication));
    }

    @PutMapping("/{id}")
    public PostDtos.PostResponse update(@PathVariable Long id, @Valid @RequestBody PostDtos.PostRequest request) {
        return postService.update(id, request);
    }

    /** Archive l'annonce (elle disparaît de la liste publique, les messages sont conservés). */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> archive(@PathVariable Long id) {
        postService.archive(id);
        return ResponseEntity.noContent().build();
    }
}
