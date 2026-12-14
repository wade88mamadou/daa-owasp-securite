package sn.uadb.baioconnect;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import sn.uadb.baioconnect.comment.Comment;
import sn.uadb.baioconnect.comment.CommentRepository;
import sn.uadb.baioconnect.post.Category;
import sn.uadb.baioconnect.post.Post;
import sn.uadb.baioconnect.post.PostRepository;
import sn.uadb.baioconnect.post.PostService;
import sn.uadb.baioconnect.post.PostStatus;
import sn.uadb.baioconnect.user.Role;
import sn.uadb.baioconnect.user.User;
import sn.uadb.baioconnect.user.UserRepository;

/**
 * Vérifie les règles d'accès de l'API sur une vraie base PostgreSQL.
 * Chaque test est annulé (rollback) à la fin : la base reste propre.
 */
@SpringBootTest(properties = "baio.rate-limit.enabled=false") // la limitation du débit a ses propres tests
@Transactional
class ApiSecurityIntegrationTest {

    private static final String AGENT = "agent.test@baio.sn";
    private static final String AWA = "awa.test@uadb.sn";
    private static final String MODOU = "modou.test@uadb.sn";

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository users;
    @Autowired
    private PostRepository posts;
    @Autowired
    private CommentRepository comments;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private PostService postService;

    private MockMvc mvc;
    private Post post;
    private Comment awaComment;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        User agent = users.save(new User(AGENT, passwordEncoder.encode("MotDePasseAgent1"), "Agent Test", Role.AGENT));
        User awa = users.save(new User(AWA, passwordEncoder.encode("MotDePasseAwa1"), "Awa Test", Role.STUDENT));
        users.save(new User(MODOU, passwordEncoder.encode("MotDePasseModou1"), "Modou Test", Role.STUDENT));
        post = posts.save(new Post("Bourse de test pour les étudiants", Category.BOURSE_ETUDES,
                "Contenu de test", LocalDate.now().plusDays(30), "https://example.org", agent));
        awaComment = comments.save(new Comment("Question d'Awa", post, awa));
    }

    // ---------- Lecture publique ----------

    @Test
    void unVisiteurPeutLireLesAnnoncesEtLesQuestions() throws Exception {
        mvc.perform(get("/api/posts").param("q", "bourse de test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title").value("Bourse de test pour les étudiants"));
        mvc.perform(get("/api/posts/{id}/comments", post.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].content").value("Question d'Awa"))
                // L'e-mail de l'auteur n'est jamais exposé
                .andExpect(jsonPath("$[0].author.email").doesNotExist());
    }

    // ---------- A01 : élévation de privilèges (S5) ----------

    @Test
    void unVisiteurNePeutPasPublierUneAnnonce() throws Exception {
        mvc.perform(post("/api/posts").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validPost()))
                .andExpect(status().isUnauthorized());
    }

    // ---------- Sujet B, B1 : Spring Security (règle d'URL + seconde barrière) ----------

    @Test
    void unEtudiantNePeutPasArchiverUneAnnonce() throws Exception {
        mvc.perform(delete("/api/posts/{id}", post.getId()).with(csrf()).with(user(AWA).roles("STUDENT")))
                .andExpect(status().isForbidden());
        assertThat(posts.findById(post.getId()).orElseThrow().getStatus()).isEqualTo(PostStatus.PUBLISHED);
    }

    @Test
    void unAgentPeutArchiverUneAnnonce() throws Exception {
        mvc.perform(delete("/api/posts/{id}", post.getId()).with(csrf()).with(user(AGENT).roles("AGENT")))
                .andExpect(status().isNoContent());
    }

    /** Même en contournant les règles d'URL (appel direct du service), @PreAuthorize refuse. */
    @Test
    @WithMockUser(username = AWA, roles = "STUDENT")
    void laSecondeBarriereRefuseLArchivageParUnEtudiant() {
        assertThatThrownBy(() -> postService.archive(post.getId()))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void uneRouteNonDeclareeEstRefuseeMemeConnecte() throws Exception {
        mvc.perform(post("/api/posts/{id}/publish", post.getId()).with(csrf()).with(user(AWA).roles("STUDENT")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").with(user(AGENT).roles("AGENT")))
                .andExpect(status().isForbidden());
    }

    // ---------- Sujet B, B2 : CSRF ----------

    @Test
    void uneQuestionSansJetonCsrfEstRefusee() throws Exception {
        long avant = comments.count();
        mvc.perform(post("/api/posts/{id}/comments", post.getId()).with(user(AWA).roles("STUDENT"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"Sans jeton\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Jeton CSRF manquant ou invalide"));
        assertThat(comments.count()).isEqualTo(avant);
    }

    /** La requête qu'enverrait un formulaire pirate : text/plain, cookie de session, mais pas de jeton. */
    @Test
    void uneRequeteTextPlainSansJetonEstRefusee() throws Exception {
        mvc.perform(post("/api/posts/{id}/comments", post.getId()).with(user(AWA).roles("STUDENT"))
                        .contentType(MediaType.TEXT_PLAIN).content("{\"content\":\"Sans jeton\"}"))
                .andExpect(status().isForbidden());
    }

    /** Seconde barrière : même avec un jeton valide, le serveur n'accepte plus que du JSON. */
    @Test
    void uneRequeteTextPlainEstRefuseeMemeAvecJeton() throws Exception {
        mvc.perform(post("/api/posts/{id}/comments", post.getId()).with(csrf()).with(user(AWA).roles("STUDENT"))
                        .contentType(MediaType.TEXT_PLAIN).content("{\"content\":\"Avec jeton\"}"))
                .andExpect(status().isUnsupportedMediaType());
    }

    @Test
    void unJetonCsrfInvalideEstRefuse() throws Exception {
        mvc.perform(delete("/api/comments/{id}", awaComment.getId()).with(user(AWA).roles("STUDENT"))
                        .with(csrf().useInvalidToken()))
                .andExpect(status().isForbidden());
        assertThat(comments.existsById(awaComment.getId())).isTrue();
    }

    @Test
    void laConnexionSansJetonCsrfEstRefusee() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + AWA + "\",\"password\":\"MotDePasseAwa1\"}"))
                .andExpect(status().isForbidden());
    }

    /**
     * En test, spring-security-test remplace le dépôt cookie par un stockage en mémoire : on vérifie donc
     * seulement qu'un jeton est fourni. Le cookie XSRF-TOKEN et l'en-tête X-XSRF-TOKEN réels sont vérifiés sur la pile Docker.
     */
    @Test
    void lePointDaccesCsrfFournitUnJeton() throws Exception {
        MvcResult result = mvc.perform(get("/api/auth/csrf"))
                .andExpect(status().isNoContent())
                .andReturn();
        CsrfToken token = (CsrfToken) result.getRequest().getAttribute(CsrfToken.class.getName());
        assertThat(token).isNotNull();
        assertThat(token.getToken()).isNotBlank();
    }

    @Test
    void unEtudiantNePeutPasPublierUneAnnonce() throws Exception {
        mvc.perform(post("/api/posts").with(csrf()).with(user(AWA).roles("STUDENT"))
                        .contentType(MediaType.APPLICATION_JSON).content(validPost()))
                .andExpect(status().isForbidden());
    }

    @Test
    void unAgentPeutPublierUneAnnonce() throws Exception {
        mvc.perform(post("/api/posts").with(csrf()).with(user(AGENT).roles("AGENT"))
                        .contentType(MediaType.APPLICATION_JSON).content(validPost()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));
    }

    // ---------- A05 : lien piégé (S3) ----------

    @Test
    void unLienJavascriptEstRefuse() throws Exception {
        String body = """
                {"title":"Annonce piégée","category":"STAGE","content":"Cliquez","applyUrl":"javascript:alert(1)"}
                """;
        mvc.perform(post("/api/posts").with(csrf()).with(user(AGENT).roles("AGENT"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    // ---------- A01 : IDOR sur les messages (S6) ----------

    @Test
    void unEtudiantNePeutPasModifierLeMessageDunAutre() throws Exception {
        mvc.perform(put("/api/comments/{id}", awaComment.getId()).with(csrf()).with(user(MODOU).roles("STUDENT"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"Piraté\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void unEtudiantNePeutPasSupprimerLeMessageDunAutre() throws Exception {
        mvc.perform(delete("/api/comments/{id}", awaComment.getId()).with(csrf()).with(user(MODOU).roles("STUDENT")))
                .andExpect(status().isForbidden());
        assertThat(comments.existsById(awaComment.getId())).isTrue();
    }

    @Test
    void lAuteurPeutSupprimerSonMessage() throws Exception {
        mvc.perform(delete("/api/comments/{id}", awaComment.getId()).with(csrf()).with(user(AWA).roles("STUDENT")))
                .andExpect(status().isNoContent());
    }

    @Test
    void unAgentPeutModererNimporteQuelMessage() throws Exception {
        mvc.perform(delete("/api/comments/{id}", awaComment.getId()).with(csrf()).with(user(AGENT).roles("AGENT")))
                .andExpect(status().isNoContent());
    }

    @Test
    void laReponseDunAgentEstMarqueeOfficielle() throws Exception {
        mvc.perform(post("/api/posts/{id}/comments", post.getId()).with(csrf()).with(user(AGENT).roles("AGENT"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"Réponse du BAIO\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.official").value(true));
        mvc.perform(post("/api/posts/{id}/comments", post.getId()).with(csrf()).with(user(AWA).roles("STUDENT"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"Merci\",\"official\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.official").value(false));
    }

    // ---------- A07 : authentification ----------

    @Test
    void lInscriptionCreeToujoursUnEtudiant() throws Exception {
        String body = """
                {"email":"nouveau@uadb.sn","password":"MotDePasse2026","fullName":"Nouvel Étudiant","role":"AGENT"}
                """;
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("STUDENT"));
        assertThat(users.findByEmailIgnoreCase("nouveau@uadb.sn").orElseThrow().getRole())
                .isEqualTo(Role.STUDENT);
    }

    @Test
    void laConnexionAvecUnMauvaisMotDePasseEstRefusee() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + AWA + "\",\"password\":\"mauvais\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("E-mail ou mot de passe incorrect"));
    }

    @Test
    void laConnexionAvecLesBonsIdentifiantsReussit() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + AWA + "\",\"password\":\"MotDePasseAwa1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    private static String validPost() {
        return """
                {"title":"Stage en cybersécurité","category":"STAGE","content":"Stage de 6 mois",
                 "deadline":"2027-03-01","applyUrl":"https://example.org/stage"}
                """;
    }
}
