// Génère le rapport Word du sujet B (backend) à partir des captures du dépôt.
// Usage (depuis ce dossier) : npm install, puis npm run rapport
// Les captures sont lues dans docs/rapport-backend/captures/ ; une capture absente laisse un encadré « à ajouter ».
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, BorderStyle, PageBreak, Header, Footer, PageNumber, TableOfContents,
  LevelFormat, VerticalAlign,
} = require('docx');

const ROOT = process.argv[2] || path.resolve(__dirname, '../../..');
const CAP = path.join(ROOT, 'docs/rapport-backend/captures');
const OUT = path.join(ROOT, 'docs/rapport-backend/Rapport_Sujet_B_Backend.docx');

const BLUE = '1E3A8A';
const ORANGE = 'B45309';
const GREY = '6B7280';
const FONT = 'Calibri';
const MONO = 'Consolas';
const CONTENT_W = 9638; // A4, marges 2 cm : 11906 - 2*1134

// ---------- Aides de mise en forme ----------

// Texte avec **gras** et `code` en ligne
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: MONO, size: 19, color: '9A3412', ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}

const P = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 120, line: 276 },
  alignment: AlignmentType.JUSTIFIED, ...opts });
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)], pageBreakBefore: true });
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
const H3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
const BUL = (text, level = 0) => new Paragraph({ children: runs(text), numbering: { reference: 'puces', level },
  spacing: { after: 60, line: 264 } });
const NUM = (text, ref = 'etapes') => new Paragraph({ children: runs(text), numbering: { reference: ref, level: 0 },
  spacing: { after: 60, line: 264 } });

// Bloc de code : une ligne = un paragraphe, fond gris, bordure à gauche
function CODE(lines, title) {
  const border = { style: BorderStyle.SINGLE, size: 18, color: title && title.startsWith('Après') ? '15803D'
    : title && title.startsWith('Avant') ? 'B91C1C' : '94A3B8', space: 6 };
  const out = [];
  if (title) {
    out.push(new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 18, color: GREY })],
      spacing: { before: 120, after: 40 }, keepNext: true }));
  }
  const arr = lines.split('\n');
  arr.forEach((l, i) => out.push(new Paragraph({
    children: [new TextRun({ text: l.length ? l : ' ', font: MONO, size: 17 })],
    shading: { type: ShadingType.CLEAR, fill: 'F3F4F6', color: 'auto' },
    border: { left: border },
    spacing: { after: 0, before: 0, line: 240 },
    keepNext: i < arr.length - 1,
    keepLines: true,
  })));
  out.push(new Paragraph({ children: [], spacing: { after: 120 } }));
  return out;
}

// Encadré (à retenir / attention)
function BOX(title, lines, fill = 'EFF6FF', color = BLUE) {
  const cell = new TableCell({
    width: { size: CONTENT_W, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill, color: 'auto' },
    margins: { top: 100, bottom: 100, left: 160, right: 160 },
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 24, color } },
    children: [new Paragraph({ children: [new TextRun({ text: title, bold: true, color })], spacing: { after: 60 } }),
      ...lines.map((l) => new Paragraph({ children: runs(l), spacing: { after: 40, line: 264 } }))],
  });
  return [new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [CONTENT_W],
    rows: [new TableRow({ children: [cell] })] }), new Paragraph({ children: [], spacing: { after: 120 } })];
}

// Tableau simple : première ligne = en-tête
function TABLE(rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  return [new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: i === 0,
      cantSplit: true,
      children: r.map((c, j) => new TableCell({
        width: { size: widths[j], type: WidthType.DXA },
        shading: i === 0 ? { type: ShadingType.CLEAR, fill: BLUE, color: 'auto' }
          : (i % 2 === 0 ? { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' } : undefined),
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        verticalAlign: VerticalAlign.CENTER,
        borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
          right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } },
        children: String(c).split('\n').map((line) => new Paragraph({
          children: runs(line, i === 0 ? { bold: true, color: 'FFFFFF', size: 19 } : { size: 19 }),
          spacing: { after: 20 } })),
      })),
    })),
  }), new Paragraph({ children: [], spacing: { after: 120 } })];
}

// Figure numérotée ; si la capture manque, encadré « à ajouter »
let figNo = 0;
const missing = [];
function FIG(file, caption, maxW = 600, maxH = 360) {
  figNo += 1;
  const full = path.join(CAP, file);
  const cap = new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
    children: [new TextRun({ text: `Figure ${figNo} – `, bold: true, size: 18, color: GREY }),
      new TextRun({ text: caption, italics: true, size: 18, color: GREY })] });
  if (!fs.existsSync(full)) {
    missing.push(file);
    return [...BOX(`Capture à ajouter : ${file}`, [
      'Déposer l\'image dans `docs/rapport-backend/captures/` puis régénérer le rapport.'], 'FFF7ED', ORANGE), cap];
  }
  const [w, h] = readSize(full);
  const k = Math.min(maxW / w, maxH / h, 1);
  return [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 80, after: 40 },
    children: [new ImageRun({ type: file.endsWith('.png') ? 'png' : 'jpg', data: fs.readFileSync(full),
      transformation: { width: Math.round(w * k), height: Math.round(h * k) } })] }), cap];
}

// Dimensions d'une image ajoutée après le relevé (PNG ou JPEG)
function readSize(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return [800, 400];
}

// ---------- Contenu ----------

const children = [];
const add = (...items) => items.flat().forEach((x) => children.push(x));

// Page de garde
add(
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 200 },
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(ROOT, 'uadb-removebg.png')),
      transformation: { width: 150, height: 128 } })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 },
    children: [new TextRun({ text: 'Université Alioune Diop de Bambey', bold: true, size: 28, color: BLUE })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 800 },
    children: [new TextRun({ text: 'Master 2 Systèmes d\'Information – Développement Web Avancé', size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    border: { top: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 12 } },
    children: [new TextRun({ text: 'RAPPORT – SUJET B', bold: true, size: 26, color: ORANGE })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Sécurisation du backend', bold: true, size: 44, color: BLUE })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Spring Security, protection CSRF et limitation du débit (rate-limiting)', size: 28 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 900 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 12 } },
    children: [new TextRun({ text: 'Application support : BAIO Connect (Spring Boot 4, React, PostgreSQL, Docker)', italics: true, size: 22, color: GREY })] }),
  ...TABLE([
    ['Réalisé par', 'Sous la direction de'],
    ['Mamadou WADE\nArame Bacar CISSE', 'Dr Maodo DIOP'],
  ], [4819, 4819]),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 600 },
    children: [new TextRun({ text: 'Année universitaire 2025-2026 – Décembre 2026', size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 },
    children: [new TextRun({ text: 'Dépôt : github.com/wade88mamadou/daa-owasp-securite – branche demo/backend', size: 20, color: GREY })] }),
);

// Sommaire
add(
  new Paragraph({ pageBreakBefore: true, children: [new TextRun({ text: 'Sommaire', bold: true, size: 32, color: BLUE })],
    spacing: { after: 200 } }),
  new TableOfContents('Sommaire', { hyperlink: true, headingStyleRange: '1-2' }),
);

// 1. Introduction
add(
  H1('1. Introduction'),
  P('Ce rapport présente le **sujet B** du projet OWASP : la sécurisation du backend de BAIO Connect autour de trois axes imposés par l\'intitulé – **Spring Security**, la **protection CSRF** et la **limitation du débit** (rate-limiting).'),
  P('BAIO Connect est l\'application développée pour le Bureau d\'Accueil, d\'Information et d\'Orientation (BAIO) de l\'UADB : les agents BAIO publient des opportunités (bourses, stages, concours, événements) et les étudiants posent leurs questions sous chaque annonce. Le sujet A (frontend) a déjà traité la faille XSS, la CSP et le SRI ; le sujet B reprend la même démarche côté serveur.'),
  P('Pour chaque axe, nous suivons la même méthode, que le lecteur peut rejouer lui-même à partir du dépôt :'),
  NUM('**Introduire volontairement une faille réaliste** dans le code (version `back-0-vulnerable`).'),
  NUM('**Démontrer l\'attaque** dans l\'interface réelle de l\'application, captures à l\'appui.'),
  NUM('**Corriger** la faille, une étape par tag Git, en expliquant le code avant et après.'),
  NUM('**Prouver la correction** : même manipulation dans le navigateur, journaux du serveur et tests automatisés.'),
  ...BOX('Ce que contient ce rapport', [
    'Section 2 : l\'application et son architecture.  Section 3 : l\'organisation du travail (branche, tags).',
    'Sections 4 à 6 : les trois scénarios B1 (Spring Security), B2 (CSRF) et B3 (rate-limiting).',
    'Section 7 : les tests automatisés.  Section 8 : la correspondance avec l\'OWASP Top 10.',
    'Section 9 : les limites et pistes d\'amélioration.  Section 10 : **récupérer et exécuter le projet pas à pas**.',
  ]),
);

// 2. Contexte
add(
  H1('2. L\'application et son architecture'),
  H2('2.1 Fonctionnalités et rôles'),
  ...TABLE([
    ['Rôle', 'Ce qu\'il peut faire'],
    ['Visiteur (non connecté)', 'Lire les annonces et les questions'],
    ['Étudiant (STUDENT)', 'S\'inscrire, se connecter, poser une question, modifier ou supprimer **ses propres** questions'],
    ['Agent BAIO (AGENT)', 'Publier, modifier, archiver les annonces ; répondre officiellement ; modérer toutes les questions'],
  ], [2900, 6738]),
  H2('2.2 Architecture'),
  P('L\'application tourne dans trois conteneurs Docker. Seul nginx est exposé (port 3000) : il sert l\'application React et relaie les appels `/api` vers Spring Boot. Le navigateur ne voit donc qu\'**une seule origine**, ce qui permet d\'utiliser une session par cookie.'),
  ...CODE([
    'Navigateur ──► nginx :3000 ──── /api ────► Spring Boot (Java 21) ──► PostgreSQL 17',
    '               (React + en-têtes)           Spring Security 7          (Flyway)',
    '               └──────────────── réseau Docker Compose ───────────────────┘',
  ].join('\n')),
  ...TABLE([
    ['Composant', 'Technologie', 'Rôle dans la sécurité'],
    ['Backend', 'Spring Boot 4.0, Spring Security 7.0', 'Règles d\'accès, session, CSRF, limitation du débit'],
    ['Limitation du débit', 'Bucket4j 8.23 + Caffeine', 'Seaux de jetons par adresse IP, en mémoire bornée'],
    ['Frontend', 'React 19 (Vite), servi par nginx', 'Envoi du jeton CSRF ; en-têtes HTTP de sécurité'],
    ['Base de données', 'PostgreSQL 17, migrations Flyway', 'Mots de passe hachés (BCrypt)'],
  ], [2000, 3400, 4238]),
  H2('2.3 Ce qui existait avant le sujet B'),
  P('Le socle comportait déjà des règles d\'accès par rôle, une session côté serveur avec cookie `HttpOnly`, le hachage BCrypt et un renouvellement de session à la connexion. En revanche, la configuration désactivait explicitement la protection CSRF (« à traiter au sujet B ») et aucune limite ne s\'appliquait aux tentatives de connexion.'),
);

// 3. Organisation
add(
  H1('3. Organisation du travail'),
  P('Tout le sujet B est développé sur la branche Git `demo/backend`, créée à partir de `main` (état final du sujet A). Chaque étape est figée par un **tag**, ce qui permet de revenir à n\'importe quel état et de rejouer la démonstration.'),
  ...TABLE([
    ['Tag', 'Contenu', 'B1', 'B2', 'B3'],
    ['back-0-vulnerable', 'Trois failles volontaires', '204', '201', '401'],
    ['back-1-spring-security', 'Règles corrigées, refus par défaut, @PreAuthorize, session', '403', '201', '401'],
    ['back-2-csrf', 'Jeton CSRF, JSON uniquement', '403', '403', '401'],
    ['back-3-rate-limit', 'Bucket4j, nginx corrigé (X-Forwarded-For)', '403', '403', '429'],
  ], [2300, 4238, 1033, 1033, 1034]),
  P('Les colonnes B1, B2 et B3 indiquent le code HTTP obtenu par l\'attaque à chaque étape : **B1** = un étudiant archive une annonce, **B2** = requête envoyée sans jeton CSRF, **B3** = 6e tentative de connexion d\'affilée.'),
  P('Les étapes B2 et B3 comportent chacune un **commit intermédiaire** volontaire : il isole l\'effet d\'une mesure (le jeton CSRF seul, puis la limitation du débit avant la correction de nginx) pour montrer précisément ce qui bloque l\'attaque.'),
  ...TABLE([
    ['Commit', 'Message'],
    ['3991f12', 'demo(back) : version volontairement vulnérable (B1, B2, B3)'],
    ['5ba7602', 'feat(back) : durcissement Spring Security (B1 corrigé, défense en profondeur)'],
    ['b08cb92', 'feat(back) : protection CSRF par jeton (text/plain encore accepté)'],
    ['9ed09c7', 'fix(back) : création de question en JSON uniquement'],
    ['923aeaa', 'feat(back) : limitation du débit par IP avec Bucket4j'],
    ['e803f53', 'fix(front) : nginx écrase X-Forwarded-For avec l\'adresse réelle'],
    ['dc63414', 'docs : README et contrat OpenAPI pour le sujet B'],
    ['461e7e5', 'fix(back) : limite de débit à remplissage progressif (voir section 6.6)'],
  ], [1400, 8238]),
  P('Compte utilisé pour les démonstrations : l\'étudiante fictive **Awa Diop** (`awa.diop@uadb.sn`), créée par le bouton « Inscription » de l\'application (identifiants dans `docs/rapport-backend/comptes-de-test.md`).'),
);

// 4. B1 Spring Security
add(
  H1('4. Scénario B1 – Spring Security : contrôle d\'accès'),
  H2('4.1 La faille : une règle d\'URL mal écrite'),
  P('Spring Security protège les routes par des règles du type « méthode + motif d\'URL → rôle exigé ». Le motif `/api/posts` ne correspond **qu\'à cette adresse exacte** ; il ne couvre pas `/api/posts/5`. Une seule erreur de motif suffit donc à ouvrir une opération sensible.'),
  ...CODE([
    '.requestMatchers(HttpMethod.POST,   "/api/posts").hasRole("AGENT")',
    '.requestMatchers(HttpMethod.PUT,    "/api/posts/*").hasRole("AGENT")',
    '.requestMatchers(HttpMethod.DELETE, "/api/posts").hasRole("AGENT")   // ⚠ motif sans "/*"',
    '// Tout le reste exige seulement une connexion',
    '.anyRequest().authenticated())',
  ].join('\n'), 'Avant – SecurityConfig.java (back-0-vulnerable)'),
  P('`DELETE /api/posts/5` ne correspond à aucune règle « AGENT » et tombe dans la dernière ligne, `anyRequest().authenticated()` : **n\'importe quel utilisateur connecté** peut archiver une annonce. Le service `PostService.archive()` ne revérifie pas le rôle : toute la sécurité repose sur une seule ligne de configuration.'),
  H2('4.2 Démonstration de l\'attaque'),
  P('Connectée comme étudiante (l\'en-tête affiche « Awa Diop », sans lien « Espace BAIO »), Awa envoie la requête depuis la console du navigateur (F12).'),
  ...FIG('b1-0-avant-liste-5-annonces.jpg', 'Avant l\'attaque : la liste publique compte 5 annonces, dont « Stage de 6 mois… »'),
  ...FIG('b1-0-console-etudiant-204.png', 'Console F12 : rôle STUDENT, DELETE /api/posts/3 → 204 (l\'archivage a réussi)', 620, 300),
  ...FIG('b1-0-apres-annonce-archivee-par-etudiant.jpg', 'Après l\'attaque : l\'annonce archivée par l\'étudiante a disparu de la liste'),
  P('À titre de contrôle, la même requête envoyée **sans être connecté** est bien refusée (401) : la faille ne concerne que les utilisateurs connectés, ce qui la rend d\'autant plus insidieuse – n\'importe quel étudiant inscrit peut l\'exploiter.'),
  ...FIG('b1-0-console-visiteur-401.png', 'Contrôle : un visiteur non connecté reçoit 401', 480, 260),
  H2('4.3 La correction : défense en profondeur'),
  P('Corriger le motif ne suffit pas : il faut que **la prochaine erreur de configuration ne soit plus exploitable**. Nous avons donc empilé trois barrières.'),
  H3('a) Règles corrigées et refus par défaut'),
  ...CODE([
    '.requestMatchers(HttpMethod.DELETE, "/api/posts/*").hasRole("AGENT")   // motif corrigé',
    '// Actions d\'un utilisateur connecté, déclarées une à une',
    '.requestMatchers(HttpMethod.GET, "/api/auth/me").authenticated()',
    '.requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/posts/*/comments").authenticated()',
    '.requestMatchers(HttpMethod.PUT, "/api/comments/*").authenticated()',
    '.requestMatchers(HttpMethod.DELETE, "/api/comments/*").authenticated()',
    '// Refus par défaut : toute route non listée est interdite, même connecté',
    '.anyRequest().denyAll())',
  ].join('\n'), 'Après – SecurityConfig.java (back-1-spring-security)'),
  P('Avec `denyAll()`, une route oubliée devient une **erreur visible (403)** plutôt qu\'une porte ouverte : c\'est le principe du « refus par défaut ».'),
  H3('b) Seconde barrière sur les services : @PreAuthorize'),
  ...CODE([
    '@Configuration',
    '@EnableMethodSecurity                       // active @PreAuthorize',
    'public class SecurityConfig { ... }',
    '',
    '@Transactional',
    '@PreAuthorize("hasRole(\'AGENT\')")          // PostService : create, update, archive',
    'public void archive(Long id) { find(id).archive(); }',
  ].join('\n'), 'Après – SecurityConfig.java et PostService.java'),
  P('Même si une règle d\'URL redevenait fausse, l\'appel du service par un étudiant lève `AccessDeniedException`, traduite en 403 par le gestionnaire d\'erreurs. Un test automatisé appelle directement le service pour le prouver (section 7).'),
  H3('c) Session durcie et journal de sécurité'),
  ...CODE([
    'server.servlet.session:',
    '  timeout: 30m                 # une session inactive expire',
    '  tracking-modes: cookie       # jamais d\'identifiant ;jsessionid= dans l\'URL',
    '  cookie:',
    '    http-only: true            # illisible par JavaScript (protège contre le vol par XSS)',
    '    same-site: strict          # jamais envoyé par une requête venant d\'un autre site',
    '    secure: ${SESSION_COOKIE_SECURE:false}   # HTTPS uniquement, à activer en production',
  ].join('\n'), 'Après – application.yml'),
  P('Enfin, chaque refus d\'accès est journalisé par `SecurityEventLogger` (utilisateur, méthode, route, adresse IP), en neutralisant les retours à la ligne pour empêcher l\'injection de fausses lignes dans les journaux.'),
  H2('4.4 Vérification'),
  P('Après reconstruction, Awa rejoue la même requête sur l\'annonce 5 : la réponse est **403 « Accès refusé »** et l\'annonce reste publiée.'),
  ...FIG('b1-1-console-etudiant-403.png', 'Console F12 : rôle STUDENT, DELETE /api/posts/5 → 403', 620, 300),
  ...FIG('b1-1-annonce-5-toujours-publiee.jpg', 'L\'annonce 5 « Appel à projets… » est toujours visible ; l\'en-tête confirme la session étudiante'),
  ...CODE([
    'WARN securite : Accès refusé : DELETE /api/posts/5 par awa.diop@uadb.sn depuis 172.20.0.1',
    '',
    'Set-Cookie: JSESSIONID=…; Path=/; HttpOnly; SameSite=Strict',
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Cache-Control: no-cache, no-store, max-age=0, must-revalidate',
  ].join('\n'), 'Journal du backend et en-têtes renvoyés à la connexion'),
);

// 5. B2 CSRF
add(
  H1('5. Scénario B2 – Protection CSRF'),
  H2('5.1 Le principe de l\'attaque'),
  P('Une attaque **CSRF** (Cross-Site Request Forgery) consiste à faire exécuter une action à la victime **à son insu**, depuis un autre site : le navigateur joint automatiquement le cookie de session à toute requête envoyée vers BAIO Connect, quelle que soit la page qui la déclenche. Si le serveur se contente du cookie pour identifier l\'utilisateur, il ne peut pas distinguer une action voulue d\'une action forgée.'),
  P('Une requête JSON classique est en partie protégée par le navigateur : le type `application/json` impose une requête préalable CORS, que notre serveur n\'autorise pas. En revanche, un formulaire HTML peut envoyer librement du `text/plain`, sans requête préalable. Accepter ce type de contenu ouvre donc la porte.'),
  H2('5.2 La faille : protection désactivée et text/plain accepté'),
  ...CODE([
    '.csrf(AbstractHttpConfigurer::disable)      // SecurityConfig : aucune vérification CSRF',
    '',
    '@PostMapping(value = "/api/posts/{postId}/comments", consumes = MediaType.TEXT_PLAIN_VALUE)',
    'public CommentResponse createFromText(@PathVariable Long postId, @RequestBody String body, …) {',
    '    CommentRequest request = jsonMapper.readValue(body, CommentRequest.class);   // « compatibilité »',
    '    return commentService.create(postId, request.content(), currentUser.require(authentication));',
    '}',
  ].join('\n'), 'Avant – SecurityConfig.java et CommentController.java (back-0-vulnerable)'),
  H2('5.3 Démonstration'),
  P('Nous reproduisons dans la console la requête qu\'enverrait un formulaire piégé : type `text/plain`, cookie de session joint, **aucun jeton**. Le serveur l\'accepte et publie la question au nom d\'Awa.'),
  ...FIG('b2-0-console-text-plain-201.png', 'Console F12 : POST text/plain sans jeton → 201 ; aucun cookie XSRF-TOKEN de l\'application', 520, 420),
  ...FIG('b2-0-question-acceptee-sans-jeton.jpg', 'La question forgée apparaît sous l\'annonce, au nom de l\'étudiante'),
  ...BOX('Remarque sur la capture', [
    'Les cookies `csrftoken` et `_xsrf` visibles dans la console n\'appartiennent pas à BAIO Connect : ils sont déposés par d\'autres applications locales (Jupyter, par exemple). Un cookie est rattaché au nom d\'hôte `localhost`, pas au port.',
  ]),
  H2('5.4 La correction, en deux temps'),
  H3('Étape 2a : le jeton CSRF (synchronizer token, variante cookie)'),
  ...CODE([
    '// Protection CSRF pour application monopage (Spring Security 7)',
    '.csrf(csrf -> csrf.spa())',
    '',
    '// Refus CSRF distingué des autres refus, et journalisé',
    'if (ex instanceof CsrfException) {',
    '    SecurityEventLogger.csrfRejected(request);',
    '    writeError(response, HttpStatus.FORBIDDEN, "Jeton CSRF manquant ou invalide");',
    '}',
  ].join('\n'), 'Après – SecurityConfig.java (back-2-csrf)'),
  P('Le serveur dépose un jeton aléatoire dans le cookie `XSRF-TOKEN` (via `GET /api/auth/csrf`). Toute requête POST, PUT ou DELETE – connexion comprise – doit le renvoyer dans l\'en-tête `X-XSRF-TOKEN`. Un site pirate peut faire envoyer le cookie de session, mais **il ne peut ni lire le cookie XSRF-TOKEN** (règle de même origine) **ni ajouter un en-tête personnalisé** : sa requête est refusée.'),
  ...CODE([
    'function readCsrfCookie() {',
    '  const match = document.cookie.match(/(?:^|;\\s*)XSRF-TOKEN=([^;]+)/)',
    '  return match ? decodeURIComponent(match[1]) : null',
    '}',
    '// … pour POST, PUT, PATCH, DELETE :',
    'const token = await csrfToken()          // lit le cookie, ou appelle /api/auth/csrf',
    'if (token) options.headers[\'X-XSRF-TOKEN\'] = token',
    '// 403 « CSRF » (jeton périmé) : un nouvel essai, une seule fois, avec un jeton neuf',
  ].join('\n'), 'Après – frontend/src/api.js'),
  P('À ce stade, **text/plain est encore accepté** par le contrôleur, et pourtant la requête forgée reçoit 403 : le jeton suffit à lui seul à bloquer l\'attaque. C\'est l\'objet du commit intermédiaire `b08cb92`.'),
  H3('Étape 2b : JSON uniquement'),
  ...CODE([
    '/** N\'accepte que du JSON : un formulaire d\'un autre site ne peut pas en envoyer sans CORS. */',
    '@PostMapping(value = "/api/posts/{postId}/comments", consumes = MediaType.APPLICATION_JSON_VALUE)',
    'public CommentResponse create(@PathVariable Long postId, @Valid @RequestBody CommentRequest request, …)',
  ].join('\n'), 'Après – CommentController.java (point d\'entrée text/plain supprimé)'),
  H2('5.5 Vérification'),
  ...FIG('b2-2-console-403-415.png', 'Console F12 : text/plain sans jeton → 403 « Jeton CSRF manquant ou invalide » ; avec jeton → 415', 620, 300),
  ...FIG('b2-2-question-formulaire-avec-jeton-201.jpg', 'Usage normal : la question posée via le formulaire est publiée (201), le frontend envoie le jeton'),
  ...CODE([
    'GET /api/auth/csrf  →  204   Set-Cookie: XSRF-TOKEN=5e6d7518-…; Path=/',
    'WARN securite : Requête refusée (jeton CSRF manquant ou invalide) :',
    '                POST /api/posts/1/comments pour awa.diop@uadb.sn depuis 172.20.0.1',
  ].join('\n'), 'Cookie déposé et journal du backend'),
  P('Le cookie `XSRF-TOKEN` n\'est volontairement **pas** `HttpOnly` : notre propre JavaScript doit pouvoir le lire. Ce n\'est pas une faiblesse, car il ne donne accès à rien sans le cookie de session, lui `HttpOnly`.'),
  H2('5.6 Difficulté rencontrée : le cache du navigateur'),
  P('Après la mise en place du jeton, la connexion échouait en 403 dans le navigateur, alors que `curl` fonctionnait. Le navigateur avait gardé **en cache l\'ancienne page d\'accueil** (`index.html`), qui chargeait l\'ancien JavaScript, sans gestion du jeton. Tout utilisateur aurait subi ce problème après une mise à jour.'),
  ...CODE([
    'location /assets/ { expires 1y; }                       # fichiers à empreinte : cache long',
    'location /        { expires -1;                          # index.html : revalidé à chaque visite',
    '                    try_files $uri $uri/ /index.html; }',
  ].join('\n'), 'Après – frontend/nginx.conf'),
);

// 6. B3 rate limiting
add(
  H1('6. Scénario B3 – Limitation du débit (rate-limiting)'),
  H2('6.1 La faille : force brute illimitée'),
  P('Sans limite, un attaquant peut tester des milliers de mots de passe par minute sur `/api/auth/login` (force brute, ou « credential stuffing » avec des mots de passe volés ailleurs). Il peut aussi créer des comptes en masse ou inonder les annonces de questions.'),
  H2('6.2 Démonstration'),
  P('Six mauvais mots de passe saisis dans le formulaire de connexion donnent six réponses 401 : rien ne ralentit l\'attaquant, et les journaux se contentent de constater les échecs.'),
  ...FIG('b3-0-force-brute-sans-limite.jpg', 'back-0 : après 6 essais, toujours « E-mail ou mot de passe incorrect » – aucune limite'),
  ...CODE(fs.readFileSync(path.join(CAP, 'b3-0-logs.txt'), 'utf8').trim().split('\n')
    .map((l) => `${(l.match(/T(\d\d:\d\d:\d\d)/) || [])[1]}  WARN  ${l.split(' : ').slice(1).join(' : ').trim()}`).join('\n'),
    'Journal du backend : 6 échecs en 6 secondes'),
  H2('6.3 La correction : seaux de jetons Bucket4j'),
  P('Nous avons ajouté un filtre `RateLimitFilter`, placé **avant** le filtre CSRF et l\'authentification : une tentative est décomptée même si elle est mal formée. Chaque adresse IP dispose, pour chaque règle, d\'un « seau » de jetons ; chaque requête en consomme un ; les jetons reviennent **progressivement** (par exemple 5 jetons répartis sur 5 minutes pour la connexion, soit 1 par minute).'),
  ...TABLE([
    ['Règle', 'Requêtes concernées', 'Limite par IP', 'Menace visée'],
    ['connexion', 'POST /api/auth/login', '5 d\'affilée, puis 1 par minute', 'Force brute sur les mots de passe'],
    ['inscription', 'POST /api/auth/register', '3 d\'affilée, puis 1 toutes les 3 min 20 s', 'Création de faux comptes en masse'],
    ['écriture', 'Autres POST, PUT, DELETE sur /api/', '30 d\'affilée, puis 1 toutes les 2 s', 'Spam, abus de l\'API'],
    ['(aucune)', 'GET (lectures)', 'Non limité', '–'],
  ], [1500, 3000, 1800, 3338]),
  ...CODE([
    'ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);',
    'if (probe.isConsumed()) {',
    '    response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));',
    '    chain.doFilter(request, response);',
    '    return;',
    '}',
    'long retryAfter = TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill()) + 1;',
    'log.warn("Limite atteinte ({}) : {} {} depuis {} ; nouvel essai possible dans {} s", …);',
    'response.setStatus(429);                                  // Too Many Requests',
    'response.setHeader("Retry-After", String.valueOf(retryAfter));',
    '// corps JSON : « Trop de tentatives. Réessayez dans N secondes. »',
  ].join('\n'), 'Après – RateLimitFilter.java (extrait)'),
  P('Les seaux sont gardés dans un cache **Caffeine borné** (100 000 adresses, oubli après une heure d\'inactivité) : un attaquant qui varie ses adresses ne peut pas faire grossir la mémoire du serveur indéfiniment. Le filtre est enregistré dans la chaîne Spring Security par `http.addFilterBefore(…, CsrfFilter.class)`.'),
  H2('6.4 Vérification'),
  P('Cinq mauvais mots de passe donnent 401, puis la sixième tentative est refusée **même avec le bon mot de passe** : l\'attaquant ne peut pas « finir sa liste ». Le formulaire affiche directement le message du serveur avec le délai d\'attente.'),
  ...FIG('b3-3-sixieme-tentative-bloquee-429.jpg', 'back-3 : 6e tentative, avec le bon mot de passe → « Trop de tentatives. Réessayez dans 4 secondes. »'),
  ...FIG('b3-3-reseau-401-429.png', 'Onglet Réseau (F12) : 5 × 401 puis 429 sur /api/auth/login', 620, 300),
  ...CODE('WARN securite : Limite atteinte (connexion) : POST /api/auth/login depuis 172.20.0.1 ; nouvel essai possible dans 39 s',
    'Journal du backend'),
  H2('6.5 Un contournement trouvé et corrigé : X-Forwarded-For'),
  P('Derrière nginx, le backend ne voit que l\'adresse de nginx ; il lit donc la « vraie » adresse du client dans l\'en-tête `X-Forwarded-For`. Or nginx était configuré avec `$proxy_add_x_forwarded_for`, qui **ajoute** l\'adresse réelle **à la suite** de la valeur envoyée par le client. Un attaquant pouvait donc inventer une adresse différente à chaque essai.'),
  ...TABLE([
    ['Test (adresse réelle déjà bloquée)', 'Avant correction (3a)', 'Après correction (3b)'],
    ['6 tentatives normales', '401 401 401 401 429 429', '401 401 401 401 401 429'],
    ['+ X-Forwarded-For: 203.0.113.7', '**401** (contournement)', '**429**'],
    ['+ X-Forwarded-For: 203.0.113.8', '**401**', '**429**'],
    ['Adresse inscrite au journal', '« depuis 203.0.113.7 » (fausse)', '« depuis 172.20.0.1 » (réelle)'],
  ], [3600, 3019, 3019]),
  ...CODE([
    '# Avant : proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    'proxy_set_header X-Forwarded-For $remote_addr;   # nginx écrase la valeur du client',
  ].join('\n'), 'Après – frontend/nginx.conf'),
  P('Au-delà du contournement de la limite, cette faille **faussait aussi les journaux d\'audit** : une enquête après incident aurait suivi une fausse adresse.'),
  ...FIG('b3-3-console-xff-429.png', 'Console F12 : avec une fausse adresse X-Forwarded-For, la réponse reste 429', 620, 300),
  H2('6.6 Un second défaut trouvé en test : la fenêtre fixe'),
  P('La première version remplissait le seau **d\'un bloc, toutes les 60 secondes** (« 5 essais par minute », `refillIntervally`). Les tests automatisés, qui envoient 6 essais en 2 secondes, étaient toujours bloqués. Mais lors de la vérification manuelle, une série de 7 essais tapés à vitesse humaine a obtenu **6 × 401 puis 200, sans aucun 429** : la série avait chevauché le remplissage du seau.'),
  P('Une fenêtre fixe laisse en effet passer 5 essais en fin de fenêtre puis 5 au début de la suivante. Nous sommes passés à un **remplissage progressif** (`refillGreedy`) : 5 essais d\'affilée, puis 1 jeton regagné par minute. Le blocage de la 6e tentative ne dépend plus du moment choisi, et la limite est plus stricte (au plus 1 440 essais par jour et par adresse au lieu de 7 200).'),
  ...TABLE([
    ['Essais espacés de 6 s', 'Fenêtre fixe (5/min)', 'Remplissage progressif'],
    ['1 à 5 (mauvais mot de passe)', '401', '401'],
    ['6 (mauvais mot de passe, t = 30 s)', '401 si la fenêtre a changé', '**429** (Retry-After : 22)'],
    ['7 (bon mot de passe, t = 36 s)', '**200 : connexion réussie**', '**429** (Retry-After : 15)'],
  ], [3600, 3019, 3019]),
  ...CODE([
    'Bandwidth.builder().capacity(rule.capacity())',
    '        .refillGreedy(rule.capacity(), rule.period())     // avant : .refillIntervally(…)',
    '        .build()',
    '// connexion : capacity 5, period 5 min  →  5 d\'affilée, puis 1 par minute',
  ].join('\n'), 'Après – RateLimitFilter.java'),
  P('Ce défaut illustre l\'intérêt de **vérifier à la main, à vitesse humaine**, en plus des tests automatisés : un test qui envoie toutes ses requêtes instantanément ne pouvait pas le révéler.'),
);

// 7. Tests
add(
  H1('7. Tests automatisés'),
  P('Chaque protection est couverte par des tests d\'intégration (JUnit 5, MockMvc, Spring Security Test) exécutés sur une **vraie base PostgreSQL**. Ils tournent aussi dans la CI GitHub Actions à chaque Pull Request.'),
  ...TABLE([
    ['Test', 'Vérifie que…', 'Attendu'],
    ['unEtudiantNePeutPasArchiverUneAnnonce', 'B1 : la règle d\'URL corrigée refuse l\'étudiant, l\'annonce reste publiée', '403'],
    ['laSecondeBarriereRefuseLArchivageParUnEtudiant', 'B1 : @PreAuthorize refuse même en appel direct du service', 'Exception'],
    ['uneRouteNonDeclareeEstRefuseeMemeConnecte', 'Refus par défaut (denyAll)', '403'],
    ['unAgentPeutArchiverUneAnnonce', 'L\'agent garde ses droits', '204'],
    ['uneQuestionSansJetonCsrfEstRefusee', 'B2 : aucune question créée sans jeton', '403'],
    ['uneRequeteTextPlainSansJetonEstRefusee', 'B2 : la requête d\'un formulaire pirate est refusée', '403'],
    ['uneRequeteTextPlainEstRefuseeMemeAvecJeton', 'B2 : seul le JSON est accepté', '415'],
    ['unJetonCsrfInvalideEstRefuse', 'B2 : un faux jeton ne passe pas', '403'],
    ['laConnexionSansJetonCsrfEstRefusee', 'B2 : la connexion est aussi protégée (login CSRF)', '403'],
    ['laSixiemeTentativeDeConnexionEstBloquee', 'B3 : 5 × 401 puis 429 + Retry-After', '429'],
    ['uneAutreAdresseIpNestPasBloquee', 'B3 : un seau par adresse IP', '401'],
    ['lesLecturesNeSontPasLimitees', 'B3 : 40 lectures consécutives passent', '200'],
    ['laQuatriemeInscriptionEstBloquee', 'B3 : 3 inscriptions par 10 min', '429'],
  ], [4000, 4438, 1200]),
  P('Résultat sur l\'état final : **29 tests backend réussis** (23 sur le contrôle d\'accès et le CSRF, 4 sur la limitation du débit, 2 sur l\'état de santé) et 9 tests frontend. Les tests d\'accès existants du sujet A ont été conservés et adaptés : les requêtes légitimes portent désormais un jeton CSRF (`.with(csrf())`).'),
  ...CODE([
    '[INFO] Tests run: 23, Failures: 0, Errors: 0 -- in ApiSecurityIntegrationTest',
    '[INFO] Tests run: 4,  Failures: 0, Errors: 0 -- in RateLimitIntegrationTest',
    '[INFO] Tests run: 2,  Failures: 0, Errors: 0 -- in HealthControllerTest',
  ].join('\n'), 'mvn test – état final (back-3-rate-limit)'),
);

// 8. OWASP
add(
  H1('8. Correspondance avec l\'OWASP Top 10'),
  ...TABLE([
    ['Catégorie OWASP', 'Problème traité', 'Mesure'],
    ['A01 – Broken Access Control', 'B1 : règle d\'URL trop permissive', 'Motif corrigé, denyAll, @PreAuthorize'],
    ['A01 – Broken Access Control (CWE-352)', 'B2 : requête forgée intersite (CSRF)', 'Jeton CSRF, JSON uniquement, cookie SameSite=Strict'],
    ['A02 – Security Misconfiguration', 'X-Forwarded-For relayé par nginx ; index.html en cache', 'nginx : $remote_addr ; revalidation de index.html'],
    ['A07 – Authentication Failures', 'B3 : force brute sur la connexion ; session', 'Bucket4j (5 puis 1/min) ; session 30 min, HttpOnly'],
    ['A09 – Security Logging & Alerting Failures', 'Refus non tracés ; adresse falsifiable', 'Logger « securite » ; adresse réelle'],
    ['OWASP API4:2023 – Unrestricted Resource Consumption', 'Abus des écritures de l\'API', 'Limites par règle, 429 + Retry-After'],
  ], [3300, 3300, 3038]),
);

// 9. Limites
add(
  H1('9. Limites et pistes d\'amélioration'),
  BUL('**Débit résiduel** : après la rafale de 5 essais, un attaquant patient garde 1 essai par minute et par adresse, soit au plus 1 440 par jour, contre des milliers par minute sans limite. C\'est suffisant contre la force brute en ligne, à condition d\'imposer des mots de passe non triviaux.'),
  BUL('**Limite en mémoire** : avec plusieurs instances du backend, chaque instance aurait ses propres seaux. Il faudrait un stockage partagé (Bucket4j propose Redis ou JDBC).'),
  BUL('**Pas de verrouillage de compte** après N échecs : choix assumé, car un attaquant pourrait bloquer volontairement le compte d\'un autre étudiant (déni de service). Une attaque distribuée sur de nombreuses adresses resterait possible ; une limite par compte avec délai croissant, un CAPTCHA ou une authentification à deux facteurs pour les agents la compléteraient.'),
  BUL('**Adresse partagée en local** : avec Docker Desktop, tous les navigateurs de la machine arrivent par la passerelle `172.20.0.1` et partagent donc le même seau. En production, chaque client a sa propre adresse. Derrière un équilibreur de charge, il faudrait n\'accepter `X-Forwarded-For` que de ce proxy de confiance.'),
  BUL('**HTTPS** : le cookie `Secure` (`SESSION_COOKIE_SECURE=true`) et l\'en-tête HSTS sont prévus mais désactivés tant que l\'application est servie en HTTP local.'),
  BUL('**Jeton CSRF après connexion** : notre connexion est écrite à la main (API JSON), le jeton n\'est donc pas renouvelé à la connexion comme le ferait le formulaire standard de Spring. Le risque est faible (le jeton n\'est lisible que par notre origine) ; le renouveler serait une amélioration.'),
);

// 10. Exécution
add(
  H1('10. Récupérer et exécuter le projet'),
  P('Seuls **Git** et **Docker Desktop** (démarré) sont nécessaires : Java, Maven et Node.js tournent dans les conteneurs. Le port 3000 doit être libre.'),
  H2('10.1 Récupérer la branche du sujet B'),
  ...CODE([
    'git clone https://github.com/wade88mamadou/daa-owasp-securite.git',
    'cd daa-owasp-securite',
    'git checkout demo/backend            # état final du sujet B (= tag back-3-rate-limit)',
    'cp .env.example .env                 # Windows : copy .env.example .env',
  ].join('\n')),
  H2('10.2 Lancer l\'application'),
  ...CODE([
    'docker compose up --build -d',
    'docker compose ps                    # db, backend, frontend démarrés',
    'curl http://localhost:3000/api/health  # 200 après une vingtaine de secondes',
  ].join('\n')),
  P('Ouvrir **http://localhost:3000**. Au premier démarrage, le backend crée le schéma de la base, le compte agent défini dans `.env` et cinq annonces de démonstration. Créer un compte étudiant avec le bouton **Inscription**.'),
  H2('10.3 Rejouer la démonstration étape par étape'),
  ...CODE([
    'git checkout back-0-vulnerable       # puis back-1-spring-security, back-2-csrf, back-3-rate-limit',
    'docker compose up --build -d',
  ].join('\n')),
  NUM('Recharger la page **sans le cache** (Ctrl+Maj+R) et **se reconnecter** : chaque reconstruction efface les sessions.', 'rejouer'),
  NUM('**B1** et **B2** : ouvrir la console (F12), coller les blocs fournis dans le README, section « 4 bis ».', 'rejouer'),
  NUM('**B3** : saisir 5 mauvais mots de passe puis le bon dans le formulaire de connexion, à son rythme ; attendre 5 minutes avant de recommencer (le seau se remplit d\'un jeton par minute).', 'rejouer'),
  NUM('Comparer avec le tableau de la section 3 et lire les journaux : `docker compose logs backend | grep securite`.', 'rejouer'),
  H2('10.4 Lancer les tests'),
  ...CODE([
    'docker run -d --rm --name baio-db-test -e POSTGRES_DB=daa -e POSTGRES_USER=daa \\',
    '  -e POSTGRES_PASSWORD=change-moi -p 127.0.0.1:5432:5432 postgres:17-alpine',
    'cd backend',
    'mvn test                             # 29 tests',
    'docker stop baio-db-test',
  ].join('\n')),
  ...BOX('Attention', [
    'Le tag `back-0-vulnerable` est volontairement vulnérable : à lancer uniquement en local, pour la démonstration.',
    'Pour revenir à l\'état final : `git checkout demo/backend`, puis `docker compose up --build -d`.',
  ], 'FEF2F2', 'B91C1C'),
);

// 11. Conclusion
add(
  H1('11. Conclusion'),
  P('Le sujet B a permis de montrer, sur une application réelle, que la sécurité d\'un backend ne repose pas sur une seule mesure mais sur des **barrières indépendantes** :'),
  BUL('**Spring Security** : une erreur d\'un seul caractère dans un motif d\'URL suffisait à laisser un étudiant archiver les annonces ; le refus par défaut et `@PreAuthorize` rendent ce type d\'erreur sans conséquence.'),
  BUL('**CSRF** : le jeton bloque à lui seul la requête forgée ; le refus du `text/plain` et le cookie `SameSite=Strict` ajoutent deux barrières supplémentaires.'),
  BUL('**Limitation du débit** : la force brute passe de plusieurs milliers d\'essais par minute à cinq, puis un par minute ; la correction de nginx empêche de contourner la limite en falsifiant son adresse.'),
  P('Chaque étape est figée par un tag, démontrée dans l\'interface, journalisée par le serveur et vérifiée par des tests automatisés : la démonstration est entièrement **reproductible** à partir du dépôt.'),
);

// ---------- Document ----------

const doc = new Document({
  creator: 'Mamadou WADE, Arame Bacar CISSE',
  title: 'Rapport – Sujet B : Sécurisation du backend',
  description: 'Spring Security, CSRF, rate-limiting – BAIO Connect',
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 34, bold: true, color: BLUE },
        paragraph: { spacing: { before: 120, after: 200 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BLUE, space: 4 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 27, bold: true, color: BLUE },
        paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 23, bold: true, color: ORANGE },
        paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
      ...['etapes', 'rejouer'].map((reference) => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL,
        text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] })),
    ],
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 },
      margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: 'BAIO Connect – Sujet B : sécurisation du backend', size: 16, color: GREY })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'Page ', size: 16, color: GREY }),
        new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GREY }),
        new TextRun({ text: ' / ', size: 16, color: GREY }),
        new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: GREY })] })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log('Rapport écrit :', OUT);
  console.log('Figures :', figNo, '| captures manquantes :', missing.length ? missing.join(', ') : 'aucune');
});
