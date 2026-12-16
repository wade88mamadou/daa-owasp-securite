# BAIO Connect – Sécurité OWASP : frontend (XSS, CSP, SRI) et backend (Spring Security, CSRF, rate-limiting)

Projet en binôme – Développement Web Avancé, Master 2 SI, UADB (2025-2026).
Mamadou WADE et Arame Bacar CISSE – Enseignant : Dr Maodo DIOP.

**BAIO Connect** met en ligne les opportunités publiées par le Bureau d'Accueil, d'Information et
d'Orientation (BAIO) de l'Université Alioune Diop : bourses, stages, concours, événements. Les étudiants
consultent les annonces et posent leurs questions sous chacune ; le BAIO y répond officiellement.

L'application sert de support à une démonstration de sécurité frontend (sujet A) : on y introduit
volontairement une faille **XSS stockée**, puis on la neutralise en trois étapes (**CSP stricte**,
**correction du code**, **SRI**). Chaque étape est figée par un tag Git et peut être rejouée.

Le **sujet B** sécurise le backend selon la même méthode : trois failles volontaires (règle Spring Security
mal écrite, CSRF, force brute sur la connexion), puis leur correction en trois étapes (**Spring Security**,
**jeton CSRF**, **limitation du débit**), figées par les tags `back-*` (voir [section 4 bis](#4-bis-sujet-b--rejouer-la-démonstration-backend)).

> **Quelle version ?** La branche `main` contient l'**état final sécurisé** (tag `demo-3-sri`).
> La version volontairement vulnérable est conservée dans le tag `demo-0-vulnerable`.
> La branche `demo/vulnerable`, sur laquelle la démonstration a été construite, est identique à `main`.
>
> **Sujet B (backend)** : développé sur la branche `demo/backend`, dont l'état final est le tag
> `back-3-rate-limit` ; la version vulnérable du backend est le tag `back-0-vulnerable`.

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Du clone à l'application lancée](#2-du-clone-à-lapplication-lancée)
3. [Tester l'application](#3-tester-lapplication)
4. [Rejouer la démonstration de sécurité](#4-rejouer-la-démonstration-de-sécurité)
   - [4 bis. Sujet B – rejouer la démonstration backend](#4-bis-sujet-b--rejouer-la-démonstration-backend)
5. [Vérifier les protections en ligne de commande](#5-vérifier-les-protections-en-ligne-de-commande)
6. [Tests automatisés](#6-tests-automatisés)
7. [Développement sans Docker](#7-développement-sans-docker)
8. [Dépannage](#8-dépannage)
9. [Architecture, API et pipelines](#9-architecture-api-et-pipelines)

## 1. Prérequis

| Outil | Pour quoi faire | Vérifier |
| --- | --- | --- |
| Git | Récupérer le code | `git --version` |
| Docker Desktop (démarré) | Lancer toute la pile | `docker --version` puis `docker compose version` |

Rien d'autre n'est nécessaire : Java, Maven et Node.js tournent dans les conteneurs.
Le port **3000** doit être libre sur la machine.

## 2. Du clone à l'application lancée

**Étape 1 – Cloner le dépôt**

```bash
git clone https://github.com/wade88mamadou/daa-owasp-securite.git
cd daa-owasp-securite
```

**Étape 2 – Créer le fichier de configuration `.env`**

```bash
cp .env.example .env
```

(Invite de commandes Windows : `copy .env.example .env`.)

Pour un simple test en local, les valeurs d'exemple fonctionnent telles quelles. Pour tout autre usage,
remplacer les mots de passe `change-moi` ; le fichier `.env` n'est jamais commité.

**Étape 3 – Construire et démarrer**

```bash
docker compose up --build -d
```

Le premier lancement télécharge les images et les dépendances : compter quelques minutes.
Les suivants prennent quelques secondes.

**Étape 4 – Vérifier que tout est prêt**

```bash
docker compose ps
curl http://localhost:3000/api/health
```

Les trois services (`db`, `backend`, `frontend`) doivent être démarrés, et la seconde commande doit
répondre avec un code 200. Le backend met une vingtaine de secondes à être prêt après le démarrage des
conteneurs ; les annonces de démonstration apparaissent juste après.

**Étape 5 – Ouvrir l'application**

Aller sur **http://localhost:3000**.

Au premier démarrage, le backend crée le schéma de la base (migrations Flyway), le compte agent BAIO
défini dans `.env` et 5 annonces fictives.

**Arrêter**

```bash
docker compose down        # arrête les conteneurs, garde la base
docker compose down -v     # arrête et efface aussi la base (repart de zéro)
```

## 3. Tester l'application

### Comptes

| Rôle | Comment se connecter |
| --- | --- |
| Visiteur | Aucun compte : lecture des annonces et des questions |
| Étudiant | Bouton **Inscription** (nom d'au moins 2 caractères, mot de passe d'au moins 8 caractères) |
| Agent BAIO | Identifiants de `.env` : `BAIO_AGENT_EMAIL` / `BAIO_AGENT_PASSWORD` (avec les valeurs d'exemple : `agent@baio.local` / `change-moi-aussi`) |

### Parcours à dérouler

| # | Action | Résultat attendu |
| --- | --- | --- |
| 1 | Ouvrir http://localhost:3000 sans se connecter | La liste des 5 annonces s'affiche |
| 2 | Filtrer par rubrique, puis chercher un mot-clé (ex. « stage ») | La liste se réduit aux annonces correspondantes |
| 3 | Ouvrir une annonce | Détail, date limite avec compte à rebours, lien de candidature, questions |
| 4 | Sans compte, chercher à poser une question | Impossible : il faut se connecter |
| 5 | S'inscrire, puis se connecter comme étudiant | Le nom de l'étudiant apparaît dans l'en-tête |
| 6 | Poser une question sous une annonce | Elle apparaît dans le fil, avec **Modifier** et **Supprimer** |
| 7 | Modifier puis supprimer sa propre question | Les changements sont pris en compte |
| 8 | Se déconnecter, se connecter comme agent BAIO | L'espace BAIO devient accessible |
| 9 | Publier, modifier, archiver une annonce | L'annonce apparaît, change, puis disparaît de la liste publique |
| 10 | Répondre à une question en tant qu'agent | La réponse porte le badge « Réponse officielle » |

### Test rapide de sécurité sur la version finale

Connecté comme étudiant, publier ce message sous une annonce :

```html
<img src=x onerror="alert('XSS sur ' + document.domain)">
```

Résultat attendu : **aucune fenêtre d'alerte**. Le message s'affiche tel quel, comme du texte.

## 4. Rejouer la démonstration de sécurité

Chaque étape du rapport correspond à un tag Git :

| Tag | État | Ce que l'on observe avec la charge utile ci-dessus |
| --- | --- | --- |
| `demo-0-vulnerable` | Rendu HTML non échappé (`dangerouslySetInnerHTML`) et CSP affaiblie (`'unsafe-inline'`) | La fenêtre d'alerte s'ouvre : l'attaque réussit |
| `demo-1-csp` | CSP stricte rétablie, code toujours vulnérable | Pas d'alerte ; image cassée visible ; violation CSP dans la console (F12) |
| `demo-2-code-corrige` | Rendu en texte brut rétabli | La charge utile s'affiche comme du texte ; aucune violation CSP |
| `demo-3-sri` | Ajout de SRI sur les fichiers JS et CSS | Comme l'étape 2, plus les attributs `integrity` dans la page |

Pour passer d'une étape à l'autre :

```bash
git checkout demo-0-vulnerable
docker compose up --build -d
```

Puis recharger la page **sans le cache** (Ctrl+Maj+R). Recommencer avec `demo-1-csp`,
`demo-2-code-corrige` et `demo-3-sri`. La base est conservée entre les étapes : la question piégée
publiée à l'étape 0 reste en place, ce qui permet de voir chaque protection agir sur la même donnée.

Pour revenir à la version finale : `git checkout main`, puis `docker compose up --build -d`.

> La version `demo-0-vulnerable` est volontairement vulnérable. Elle ne doit être lancée qu'en local,
> pour la démonstration.

## 4 bis. Sujet B – rejouer la démonstration backend

Le rapport détaillé (`docs/rapport-backend/`) explique chaque scénario ; les captures et les résultats
observés à chaque étape sont dans `docs/rapport-backend/captures/`.

**Récupérer la branche du sujet B**

```bash
git clone https://github.com/wade88mamadou/daa-owasp-securite.git
cd daa-owasp-securite
git checkout demo/backend          # état final du sujet B (= tag back-3-rate-limit)
cp .env.example .env               # si ce n'est pas déjà fait (Windows : copy .env.example .env)
docker compose up --build -d
```

Attendre que `curl http://localhost:3000/api/health` réponde 200, puis ouvrir http://localhost:3000.

### Comment tester le backend

Trois niveaux, du plus rapide au plus complet ; seul **Docker** est nécessaire :

| Niveau | Durée | Ce qu'il prouve |
| --- | --- | --- |
| 1. Tests automatisés | 5 min (dont téléchargements au 1er lancement) | Les règles de sécurité de l'état final, vérifiées par 29 tests |
| 2. Rejouer les 4 étapes dans le navigateur | 20 min | Chaque faille existe, puis chaque correction la ferme |
| 3. Contrôle express de la version finale | 2 min | Les trois protections sont actives dans l'application lancée |

#### Niveau 1 – tests automatisés (sans installer Java ni Maven)

Les tests tournent dans un conteneur Maven, contre une base PostgreSQL jetable. Depuis la racine du dépôt :

```bash
# Linux, macOS (Bash)
docker network create baio-test
docker run -d --rm --name baio-db-test --network baio-test -e POSTGRES_DB=daa -e POSTGRES_USER=daa -e POSTGRES_PASSWORD=change-moi postgres:17-alpine
docker run --rm --network baio-test -e SPRING_DATASOURCE_URL=jdbc:postgresql://baio-db-test:5432/daa \
  -v "$(pwd)/backend:/app" -v baio-m2:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -B test
docker stop baio-db-test && docker network rm baio-test
```

```powershell
# Windows (PowerShell)
docker network create baio-test
docker run -d --rm --name baio-db-test --network baio-test -e POSTGRES_DB=daa -e POSTGRES_USER=daa -e POSTGRES_PASSWORD=change-moi postgres:17-alpine
docker run --rm --network baio-test -e SPRING_DATASOURCE_URL=jdbc:postgresql://baio-db-test:5432/daa -v "${PWD}/backend:/app" -v baio-m2:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -B test
docker stop baio-db-test; docker network rm baio-test
```

Résultat attendu, à la fin :

```
[INFO] Tests run: 29, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

Ce que vérifient les tests (`backend/src/test/java/sn/uadb/baioconnect/`) :

| Scénario | Tests | Ce qui est vérifié |
| --- | --- | --- |
| B1 – contrôle d'accès | `unEtudiantNePeutPasArchiverUneAnnonce`, `unAgentPeutArchiverUneAnnonce`, `laSecondeBarriereRefuseLArchivageParUnEtudiant`, `uneRouteNonDeclareeEstRefuseeMemeConnecte` | Étudiant → 403, agent → 204 ; `@PreAuthorize` refuse même si la règle d'URL manquait ; toute route non déclarée est refusée |
| B2 – CSRF | `uneQuestionSansJetonCsrfEstRefusee`, `uneRequeteTextPlainSansJetonEstRefusee`, `uneRequeteTextPlainEstRefuseeMemeAvecJeton`, `unJetonCsrfInvalideEstRefuse`, `laConnexionSansJetonCsrfEstRefusee`, `lePointDaccesCsrfFournitUnJeton` | Sans jeton ou jeton faux → 403 ; `text/plain` → 415 ; la connexion est aussi protégée |
| B3 – force brute | `RateLimitIntegrationTest` (4 tests) | 6e connexion → 429 avec `Retry-After` ; une autre adresse IP n'est pas bloquée ; les lectures ne sont pas limitées ; 4e inscription → 429 |
| Non-régression | les 13 autres tests de `ApiSecurityIntegrationTest`, `HealthControllerTest` (2) | Les parcours normaux (inscription, connexion, questions, annonces) fonctionnent toujours |

Le premier lancement télécharge les dépendances (le volume `baio-m2` les garde pour les suivants).
Pour lancer les tests avec un Java installé sur la machine, voir la [section 6](#6-tests-automatisés).

#### Niveau 2 – rejouer les étapes dans le navigateur

| Tag | État | B1 – étudiant archive une annonce | B2 – question en `text/plain` sans jeton | B3 – 6e tentative de connexion |
| --- | --- | --- | --- | --- |
| `back-0-vulnerable` | 3 failles volontaires | **204** (l'annonce disparaît) | **201** (question publiée) | **401** (aucune limite) |
| `back-1-spring-security` | Règles corrigées, refus par défaut, `@PreAuthorize`, session durcie | **403** | 201 | 401 |
| `back-2-csrf` | Jeton CSRF + JSON uniquement | 403 | **403** (et **415** avec jeton) | 401 |
| `back-3-rate-limit` | Limitation du débit Bucket4j + nginx corrigé | 403 | 403 | **429** + « Réessayez dans N secondes » |

Pour passer d'une étape à l'autre :

```bash
git checkout back-0-vulnerable     # puis back-1-spring-security, back-2-csrf, back-3-rate-limit
docker compose up --build -d
```

Puis **Ctrl+Maj+R** dans le navigateur (le cache peut garder l'ancienne page) et **se reconnecter** :
chaque reconstruction du backend efface les sessions.

**Compte étudiant** : s'inscrire via le bouton **Inscription** (par exemple `awa.diop@uadb.sn`), puis se connecter.

**B1 et B2 – dans la console du navigateur** (connecté comme étudiant, **F12 → Console** ; Chrome demande
de taper « autoriser le collage » la première fois). Coller chaque bloc en entier, accolades comprises :

```js
// B1 : un étudiant tente d'archiver la première annonce de la liste
{ await fetch('/api/auth/csrf');
  const jeton = decodeURIComponent((document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || '');
  const me = await fetch('/api/auth/me').then(r => r.json());
  const id = (await fetch('/api/posts').then(r => r.json())).content[0].id;
  const r = await fetch('/api/posts/' + id, { method: 'DELETE', headers: { 'X-XSRF-TOKEN': jeton } });
  console.log('rôle :', me.role, '| DELETE /api/posts/' + id, '→', r.status); }
```

```js
// B2 : requête qu'enverrait un formulaire d'un autre site (text/plain, sans jeton), puis avec jeton
{ await fetch('/api/auth/csrf');
  const jeton = decodeURIComponent((document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || '');
  const sans = await fetch('/api/posts/1/comments', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ content: 'B2 sans jeton' }) });
  const avec = await fetch('/api/posts/1/comments', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-XSRF-TOKEN': jeton }, body: JSON.stringify({ content: 'B2 avec jeton' }) });
  console.log('text/plain sans jeton →', sans.status, '| avec jeton →', avec.status); }
```

**B3 – dans le formulaire de connexion** : saisir 5 fois un mauvais mot de passe, puis le bon, à son rythme.
Sur `back-3-rate-limit`, la 6e tentative affiche « Trop de tentatives. Réessayez dans N secondes. »
(5 essais d'affilée, puis 1 par minute). Attendre 5 minutes avant de recommencer : en local, tous les
navigateurs de la machine partagent la même adresse IP (passerelle Docker) et donc la même limite.

**Journaux de sécurité** (refus d'accès, jetons CSRF rejetés, limites atteintes) :

```bash
docker compose logs backend | grep -E "securite|Échec de connexion"
```

(PowerShell : `docker compose logs backend | Select-String "securite|Échec de connexion"`.)

#### Niveau 3 – contrôle express de la version finale

Sur `demo/backend` (ou le tag `back-3-rate-limit`), connecté comme étudiant, avec les blocs de console
du niveau 2 :

| Vérification | Résultat attendu |
| --- | --- |
| Bloc B1 dans la console | `rôle : STUDENT \| DELETE /api/posts/… → 403` ; l'annonce reste dans la liste |
| Bloc B2 dans la console | `text/plain sans jeton → 403 \| avec jeton → 415` ; aucune question « B2 » publiée |
| Poser une question avec le formulaire | Elle s'affiche normalement (le jeton CSRF est envoyé automatiquement) |
| Se déconnecter, puis 6 connexions avec un mauvais mot de passe | Les 5 premières : « E-mail ou mot de passe incorrect » ; la 6e : « Trop de tentatives. Réessayez dans N secondes. » |
| Commande des journaux ci-dessus | Une ligne par événement : « Accès refusé », « Requête refusée (jeton CSRF manquant ou invalide) », « Échec de connexion », « Limite atteinte » |

Si l'un de ces résultats diffère, voir la [section 8 (Dépannage)](#8-dépannage) : le plus souvent, le
navigateur a gardé l'ancienne page (Ctrl+Maj+R) ou la session a expiré après une reconstruction (se reconnecter).

> Le tag `back-0-vulnerable` est volontairement vulnérable : à lancer uniquement en local.

## 5. Vérifier les protections en ligne de commande

**En-têtes de sécurité**

```bash
curl -I http://localhost:3000
```

(Sous PowerShell, écrire `curl.exe` à la place de `curl`.)

On doit lire notamment :

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; ...
```

**SRI** – afficher le code source de la page (Ctrl+U) : les balises `<script>` et `<link>` portent un
attribut `integrity="sha384-…"`. En ligne de commande :

```bash
curl -s http://localhost:3000 | grep integrity                       # Linux, macOS, Git Bash
(curl.exe -s http://localhost:3000) | Select-String integrity        # PowerShell
```

**Contrôle d'accès de l'API** – sans être connecté, une route réservée est refusée :

```bash
curl -i http://localhost:3000/api/auth/me
```

Réponse attendue : `401` (« Connexion requise »). Une écriture envoyée sans jeton CSRF, par exemple
`curl -i -X POST http://localhost:3000/api/posts/5/comments -H "Content-Type: application/json" -d "{}"`,
est refusée avant même le contrôle de connexion : `403` (« Jeton CSRF manquant ou invalide »).
Un étudiant qui tente de publier une annonce reçoit `403`.

**Dépendances** – dans `frontend/` : `npm audit` doit annoncer 0 vulnérabilité.

## 6. Tests automatisés

**Frontend** (Node.js 22 ou plus récent) :

```bash
cd frontend
npm ci
npm test         # 9 tests
npm run lint
```

**Backend** – sans Java ni Maven sur la machine, utiliser la commande Docker du
[niveau 1 de la section 4 bis](#niveau-1--tests-automatisés-sans-installer-java-ni-maven).
Avec un JDK 21 ou plus récent et Maven 3.9 : les tests d'intégration vérifient les règles d'accès sur
un vrai PostgreSQL ; il faut donc d'abord démarrer une base jetable :

```bash
docker run -d --rm --name baio-db-test -e POSTGRES_DB=daa -e POSTGRES_USER=daa -e POSTGRES_PASSWORD=change-moi -p 127.0.0.1:5432:5432 postgres:17-alpine

cd backend
mvn test         # 29 tests (accès, CSRF, limitation du débit)

docker stop baio-db-test
```

Si le port 5432 est déjà pris sur la machine, publier un autre port (par exemple
`-p 127.0.0.1:5544:5432`) et l'indiquer au backend avant `mvn test` :

```bash
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5544/daa            # Bash
$env:SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:5544/daa"            # PowerShell
```

## 7. Développement sans Docker

Utile pour modifier le code avec rechargement à chaud. Prérequis : JDK 21, Maven 3.9, Node.js 22.

```bash
# Terminal 1 – base de données seule
docker run -d --name baio-db-dev -e POSTGRES_DB=daa -e POSTGRES_USER=daa -e POSTGRES_PASSWORD=change-moi -p 127.0.0.1:5432:5432 postgres:17-alpine

# Terminal 2 – backend (http://localhost:8080)
# Spring ne lit pas le fichier .env : passer le compte agent par variables d'environnement
cd backend
BAIO_AGENT_EMAIL=agent@baio.local BAIO_AGENT_PASSWORD=un-mot-de-passe mvn spring-boot:run
# PowerShell : $env:BAIO_AGENT_EMAIL="agent@baio.local" ; $env:BAIO_AGENT_PASSWORD="un-mot-de-passe" ; mvn spring-boot:run

# Terminal 3 – frontend (http://localhost:5173, /api est relayé vers le backend)
cd frontend
npm ci
npm run dev
```

Dans ce mode, les en-têtes de sécurité (CSP comprise) ne sont pas appliqués : ils sont posés par nginx,
qui n'est présent que dans la version Docker. La démonstration de sécurité se fait donc avec Docker.

## 8. Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Message `You are in 'detached HEAD' state` après `git checkout demo-…` | Normal : on consulte un tag | Rien à faire ; `git checkout main` pour revenir |
| `port is already allocated` (3000) | Port déjà utilisé | Fermer l'autre application, ou changer `"3000:8080"` dans `docker-compose.yml` |
| Avertissements `variable is not set` au lancement | Fichier `.env` absent | Refaire l'étape 2 |
| Page blanche ou erreur 502 juste après le lancement | Backend encore en démarrage | Attendre 20 à 30 secondes ; `docker compose logs backend` |
| Connexion de l'agent refusée après un changement de `.env` | Le compte a été créé avec l'ancien mot de passe | `docker compose down -v`, puis relancer |
| L'ancienne version s'affiche après un changement de tag | Cache du navigateur ou image non reconstruite | Relancer avec `--build`, puis Ctrl+Maj+R |
| 403 « Jeton CSRF manquant ou invalide » à la connexion (tags `back-2` et `back-3`) | Ancienne page en cache, sans gestion du jeton | Ctrl+Maj+R, ou fenêtre de navigation privée |
| 401 sur toutes les actions après `docker compose up --build` | Backend redémarré : sessions effacées | Se reconnecter |
| 429 « Trop de tentatives » | Limite de débit atteinte (partagée par tous les navigateurs de la machine) | Attendre le délai indiqué (1 essai regagné par minute) |

## 9. Architecture, API et pipelines

```
Navigateur ──> nginx (build React + en-têtes de sécurité) ──/api──> Spring Boot ──> PostgreSQL
               └──────────────────── réseau Docker Compose ───────────────────────┘
```

Seul nginx est exposé (port 3000) ; le backend et la base ne sont joignables que depuis le réseau Docker.

| Dossier | Contenu |
| --- | --- |
| `frontend/` | Application React 19 (Vite) servie par nginx ; `nginx.conf` porte la CSP et les en-têtes |
| `backend/` | API REST Spring Boot 4 (Java 21), Spring Security, Flyway – présentation dans [`backend/README.md`](backend/README.md) |
| `docs/api/openapi.yaml` | Contrat de l'API (approche API First) |
| `docker-compose.yml` | Lancement de toute la pile |
| `.github/workflows/` | CI, analyses de sécurité, CD |

### Mesures de sécurité en place

| Mesure | Où |
| --- | --- |
| Échappement du contenu saisi par les utilisateurs (rendu en texte brut par React) | `frontend/src/components/Comments.jsx` |
| CSP stricte et en-têtes `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | `frontend/nginx.conf` |
| SRI (empreintes `sha384`) sur les fichiers JS et CSS | `frontend/vite.config.js` (`vite-plugin-sri3`) |
| Contrôle d'accès par rôle, refus par défaut des routes non déclarées | `backend/.../config/SecurityConfig.java` |
| Seconde barrière `@PreAuthorize` sur les services | `backend/.../post/PostService.java`, `comment/CommentService.java` |
| Session côté serveur : cookie `HttpOnly` + `SameSite=Strict`, expiration 30 min | `backend/src/main/resources/application.yml` |
| Protection CSRF (cookie `XSRF-TOKEN`, en-tête `X-XSRF-TOKEN`), JSON uniquement | `SecurityConfig.java`, `frontend/src/api.js`, `CommentController.java` |
| Limitation du débit par IP (Bucket4j), 429 + `Retry-After` | `backend/.../config/RateLimitFilter.java` |
| `X-Forwarded-For` écrasé par nginx (adresse réelle du client) | `frontend/nginx.conf` |
| Journal des événements de sécurité (refus, CSRF, limites) | `backend/.../config/SecurityEventLogger.java` |
| Mots de passe hachés avec BCrypt | `backend/.../config/SecurityConfig.java` |
| Secrets hors du dépôt | `.env` (ignoré par Git), `.env.example` |

**Limites connues** : HSTS et le cookie de session `Secure` sont prévus mais restent désactivés tant que
l'application est servie en HTTP local (`SESSION_COOKIE_SECURE=true` en production). La limitation du débit
est en mémoire : avec plusieurs instances du backend, il faudrait un stockage partagé (Redis).
Pas de verrouillage de compte après N échecs : un attaquant pourrait bloquer volontairement le compte d'un autre.

### Contrat d'API

Le fichier [`docs/api/openapi.yaml`](docs/api/openapi.yaml) décrit chaque point d'accès, les rôles requis
et les erreurs possibles. Pour le visualiser : coller son contenu dans
[editor.swagger.io](https://editor.swagger.io).

### Pipelines GitHub Actions

| Workflow | Déclencheur | Rôle |
| --- | --- | --- |
| CI Backend | PR / push sur `main` touchant `backend/` | Compilation et tests Maven |
| CI Frontend | PR / push sur `main` touchant `frontend/` | Lint, tests, build, `npm audit` |
| Sécurité | Chaque PR, push sur `main`, chaque lundi | Gitleaks (secrets), CodeQL (SAST), revue des dépendances |
| CD – Images Docker | Push sur `main`, tags `v*` | Build, scan Trivy, publication sur `ghcr.io` |

Dependabot propose chaque semaine les mises à jour de dépendances (Maven, npm, Docker, Actions).

### Règles de travail

1. Une branche par tâche (`feature/…`, `fix/…`, `chore/…`), fusionnée par Pull Request.
2. Messages de commit au format *Conventional Commits* : `feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `test:`.
3. Chaque Pull Request est relue par le binôme, et la CI doit être verte.
