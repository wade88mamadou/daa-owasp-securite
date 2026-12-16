# Backend BAIO Connect – API REST sécurisée (sujet B)

API Spring Boot 4 (Java 21) de l'application BAIO Connect : annonces, questions des étudiants, réponses
du BAIO. Elle porte les trois corrections du sujet B : **Spring Security** (B1), **jeton CSRF** (B2) et
**limitation du débit** (B3).

> Le guide complet (installation, démonstration étape par étape, dépannage) est dans le
> [README à la racine du dépôt](../README.md). Ce fichier n'en est que la porte d'entrée côté backend.

## Lancer et tester en 3 commandes

Seul **Docker Desktop** est nécessaire. Depuis la **racine du dépôt** (pas depuis `backend/`) :

```bash
git checkout demo/backend
cp .env.example .env               # Windows : copy .env.example .env
docker compose up --build -d
```

Puis, après une vingtaine de secondes, `curl http://localhost:3000/api/health` doit répondre 200, et
l'application est sur **http://localhost:3000**.

| Je veux… | Où regarder |
| --- | --- |
| Lancer les 29 tests automatisés sans installer Java | [README racine, 4 bis – niveau 1](../README.md#niveau-1--tests-automatisés-sans-installer-java-ni-maven) |
| Rejouer les failles B1, B2, B3 puis leurs corrections (tags `back-0` à `back-3`) | [README racine, 4 bis – niveau 2](../README.md#niveau-2--rejouer-les-étapes-dans-le-navigateur) |
| Vérifier en 2 minutes que les protections sont actives | [README racine, 4 bis – niveau 3](../README.md#niveau-3--contrôle-express-de-la-version-finale) |
| Lire l'analyse détaillée et les captures | [`docs/rapport-backend/`](../docs/rapport-backend/) |
| Consulter le contrat de l'API | [`docs/api/openapi.yaml`](../docs/api/openapi.yaml) |

## Les trois scénarios et où se trouve la correction

| Scénario | Faille (tag `back-0-vulnerable`) | Correction | Fichiers |
| --- | --- | --- | --- |
| B1 – contrôle d'accès | La règle `DELETE /api/posts` ne couvre pas `/api/posts/5` : un étudiant archive une annonce | Motif `/api/posts/*`, refus par défaut (`denyAll`), seconde barrière `@PreAuthorize` | `config/SecurityConfig.java`, `post/PostService.java`, `comment/CommentService.java` |
| B2 – CSRF | Protection CSRF désactivée, requêtes `text/plain` acceptées | Jeton `XSRF-TOKEN` / `X-XSRF-TOKEN` (`csrf.spa()`), JSON uniquement | `config/SecurityConfig.java`, `comment/CommentController.java` |
| B3 – force brute | Tentatives de connexion illimitées | Bucket4j par adresse IP : 5 essais d'affilée puis 1 par minute, réponse 429 + `Retry-After` | `config/RateLimitFilter.java` |

Les refus (accès, CSRF, limite atteinte) sont journalisés par `config/SecurityEventLogger.java` :
`docker compose logs backend | grep securite`.

## Organisation du code

```
src/main/java/sn/uadb/baioconnect/
├── api/        HealthController – /api/health
├── auth/       inscription, connexion, déconnexion, jeton CSRF (/api/auth/*)
├── post/       annonces (/api/posts) : lecture publique, gestion réservée aux agents
├── comment/    questions et réponses ; un étudiant ne modifie que ses propres messages
├── user/       comptes et rôles (STUDENT, AGENT)
├── common/     format unique des erreurs (aucune trace technique renvoyée)
└── config/     SecurityConfig, RateLimitFilter, SecurityEventLogger, DataInitializer (agent + 5 annonces)
src/main/resources/
├── application.yml      session (HttpOnly, SameSite=Strict, 30 min), base, compte agent
└── db/migration/        schéma PostgreSQL (Flyway)
src/test/java/…          ApiSecurityIntegrationTest (23), RateLimitIntegrationTest (4), HealthControllerTest (2)
```

## Configuration

Toutes les valeurs viennent du fichier `.env` à la racine (via `docker-compose.yml`) ; aucun secret
n'est dans le dépôt.

| Variable | Rôle | Valeur d'exemple |
| --- | --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base PostgreSQL | `daa` / `daa` / `change-moi` |
| `BAIO_AGENT_EMAIL`, `BAIO_AGENT_PASSWORD` | Compte agent BAIO créé au premier démarrage | `agent@baio.local` / `change-moi-aussi` |
| `SESSION_COOKIE_SECURE` | Cookie de session `Secure` (à mettre à `true` en HTTPS) | `false` en local |

Le backend n'est pas exposé directement : seul nginx (port 3000) lui transmet les requêtes `/api`.
