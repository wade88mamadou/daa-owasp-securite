# BAIO Connect – Sécurité des applications web (OWASP Top 10)

Projet en binôme – Développement d'Application Avancée (UADB).

**BAIO Connect** met en ligne les opportunités publiées par le Bureau d'Accueil, d'Information et
d'Orientation (BAIO) de l'Université Alioune Diop : bourses, stages, concours, événements. Les étudiants
consultent les annonces et posent leurs questions sous chacune ; le BAIO y répond officiellement.

L'application sert de support à la démonstration des risques OWASP Top 10 et de leurs protections :

- **P1 – Frontend** (React) : CSP, SRI, protection XSS
- **P2 – Backend** (Spring Boot) : Spring Security, CSRF, rate-limiting

## Architecture

```
Navigateur ──HTTPS──> nginx (build React + en-têtes de sécurité) ──/api──> Spring Boot ──> PostgreSQL
                      └──────────────── réseau Docker Compose ────────────────────────────┘
```

| Dossier | Contenu |
| --- | --- |
| `frontend/` | Application React (Vite) servie par nginx |
| `backend/` | API REST Spring Boot (Java 21) |
| `docs/api/openapi.yaml` | Contrat de l'API (approche API First) |
| `docker-compose.yml` | Lancement de toute la pile |
| `.github/workflows/` | CI, analyses de sécurité, CD |

## Démarrage rapide (Docker)

Prérequis : [Docker Desktop](https://www.docker.com/products/docker-desktop/) et Git.

```bash
git clone https://github.com/wade88mamadou/daa-owasp-securite.git
cd daa-owasp-securite
cp .env.example .env        # puis changer POSTGRES_PASSWORD
docker compose up --build
```

Ouvrir **http://localhost:3000**. La page doit afficher « API disponible ».

Arrêter : `docker compose down` (ajouter `-v` pour effacer aussi la base).

## Développement sans Docker

Prérequis : JDK 21, Maven 3.9, Node.js 22.

```bash
# Terminal 1 – backend (http://localhost:8080)
cd backend
mvn spring-boot:run

# Terminal 2 – frontend (http://localhost:5173, /api est relayé vers le backend)
cd frontend
npm ci
npm run dev
```

Tests : `mvn verify` dans `backend/`, `npm test` dans `frontend/`.

## Contrat d'API

Le fichier [`docs/api/openapi.yaml`](docs/api/openapi.yaml) décrit chaque endpoint, les rôles requis et les
erreurs possibles. Pour le visualiser : coller son contenu dans [editor.swagger.io](https://editor.swagger.io).

## Règles de travail (DevOps)

1. On ne pousse jamais directement sur `main` : une branche par tâche (`feature/…`, `fix/…`, `chore/…`).
2. Messages de commit au format *Conventional Commits* : `feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `test:`.
3. Chaque Pull Request est relue et approuvée par le binôme, et la CI doit être verte.
4. Après la fusion, la CD construit les images Docker, les analyse (Trivy) et les publie sur `ghcr.io`.

## Pipelines GitHub Actions

| Workflow | Déclencheur | Rôle |
| --- | --- | --- |
| CI Backend | PR / push touchant `backend/` | Compilation et tests Maven |
| CI Frontend | PR / push touchant `frontend/` | Lint, tests, build, `npm audit` |
| Sécurité | Chaque PR, push sur `main`, chaque lundi | Gitleaks (secrets), CodeQL (SAST), revue des dépendances |
| CD – Images Docker | Push sur `main`, tags `v*` | Build, scan Trivy, publication sur `ghcr.io` |

Dependabot propose chaque semaine les mises à jour de dépendances (Maven, npm, Docker, Actions).
