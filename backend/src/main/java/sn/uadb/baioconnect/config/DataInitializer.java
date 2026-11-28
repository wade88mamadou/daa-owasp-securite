package sn.uadb.baioconnect.config;

import java.time.LocalDate;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import sn.uadb.baioconnect.comment.Comment;
import sn.uadb.baioconnect.comment.CommentRepository;
import sn.uadb.baioconnect.post.Category;
import sn.uadb.baioconnect.post.Post;
import sn.uadb.baioconnect.post.PostRepository;
import sn.uadb.baioconnect.user.Role;
import sn.uadb.baioconnect.user.User;
import sn.uadb.baioconnect.user.UserRepository;

/**
 * Crée le compte agent BAIO au premier démarrage, à partir des variables BAIO_AGENT_EMAIL et
 * BAIO_AGENT_PASSWORD (fichier .env). Aucun identifiant n'est écrit dans le code ni dans Git.
 * Les comptes agents ne peuvent donc jamais être créés depuis le formulaire public (A01).
 * Ajoute aussi quelques annonces fictives de démonstration si la base est vide.
 */
@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository users;
    private final PostRepository posts;
    private final CommentRepository comments;
    private final PasswordEncoder passwordEncoder;
    private final String agentEmail;
    private final String agentPassword;
    private final String agentName;
    private final boolean demoData;

    public DataInitializer(UserRepository users, PostRepository posts, CommentRepository comments,
                           PasswordEncoder passwordEncoder,
                           @Value("${baio.agent.email:}") String agentEmail,
                           @Value("${baio.agent.password:}") String agentPassword,
                           @Value("${baio.agent.full-name:Agent BAIO}") String agentName,
                           @Value("${baio.demo-data:true}") boolean demoData) {
        this.users = users;
        this.posts = posts;
        this.comments = comments;
        this.passwordEncoder = passwordEncoder;
        this.agentEmail = agentEmail;
        this.agentPassword = agentPassword;
        this.agentName = agentName;
        this.demoData = demoData;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (agentEmail.isBlank() || agentPassword.isBlank()) {
            log.warn("BAIO_AGENT_EMAIL / BAIO_AGENT_PASSWORD absents : aucun compte agent créé.");
            return;
        }
        String email = agentEmail.trim().toLowerCase(Locale.ROOT);
        User agent = users.findByEmailIgnoreCase(email).orElseGet(() -> {
            log.info("Création du compte agent BAIO {}", email);
            return users.save(new User(email, passwordEncoder.encode(agentPassword),
                    agentName, Role.AGENT));
        });

        if (demoData && posts.count() == 0) {
            seedDemoPosts(agent);
        }
    }

    /** Annonces fictives, reformulées : aucune donnée réelle. */
    private void seedDemoPosts(User agent) {
        log.info("Ajout des annonces de démonstration");
        Post bourse = posts.save(new Post(
                "Bourses d'excellence 2027 pour un Master en Europe",
                Category.BOURSE_ETUDES,
                "Une université partenaire ouvre des bourses complètes (frais de scolarité, logement, "
                        + "billet d'avion) pour des étudiants titulaires d'une Licence.\n\n"
                        + "Dossier : CV, lettre de motivation, relevés de notes, deux recommandations.",
                LocalDate.now().plusMonths(2), "https://example.org/bourses-excellence", agent));
        posts.save(new Post(
                "Stage de 6 mois en développement web dans une fintech dakaroise",
                Category.STAGE,
                "Stage de fin d'études pour un profil Master 2 informatique ou systèmes d'information. "
                        + "Technologies : Java, Spring Boot, React. Stage rémunéré.",
                LocalDate.now().plusWeeks(5), "https://example.org/stage-fintech", agent));
        posts.save(new Post(
                "Concours d'entrée dans une école d'ingénieurs : session 2027",
                Category.CONCOURS,
                "Les inscriptions au concours d'entrée en première année du cycle ingénieur sont ouvertes. "
                        + "Épreuves écrites en mai, oraux en juin.",
                LocalDate.now().plusMonths(3), "https://example.org/concours-ingenieurs", agent));
        posts.save(new Post(
                "Atelier : réussir son entretien de bourse",
                Category.EVENEMENT,
                "Le BAIO organise un atelier pratique : simulation d'entretiens, conseils pour la lettre "
                        + "de motivation, erreurs à éviter. Salle de conférence, campus de Bambey.",
                LocalDate.now().plusWeeks(2), null, agent));
        posts.save(new Post(
                "Appel à projets : incubateur pour étudiants entrepreneurs",
                Category.ENTREPRENEURIAT,
                "Accompagnement de 6 mois, mentorat et financement d'amorçage pour 10 projets portés "
                        + "par des étudiants.",
                LocalDate.now().plusMonths(1), "https://example.org/incubateur", agent));

        comments.save(new Comment("Bonjour, les candidatures se font uniquement en ligne via le lien de "
                + "l'annonce. Bonne chance à tous !", bourse, agent));
    }
}
