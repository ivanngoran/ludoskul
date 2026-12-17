# 10 — Qualité, Accessibilité, Sécurité, RGPD, Tests

## 1. Accessibilité (WCAG 2.2 AA cible, avec dérogation jeu pointeur-seul documentée)

> Choix produit : **session de jeu (questions + feedback + boutons Continuer/Niveau suivant) = souris ou doigt uniquement, pas de clavier**. Clavier reste requis hors jeu (auth, formulaires, paramètres).

- Question ≥ 40px mobile, 56-64px tablette/desktop. Zoom 200% sans scroll horizontal (layout fluide, `rem`).
- Contraste : texte ≥ 4.5:1, UI ≥ 3:1. Thème `contraste` : fond #000, texte #fff.
- **Dérogation WCAG 2.1.1 (clavier) — assumée et tracée** : la zone jeu a `tabindex=-1`, hotkeys désactivées, validation uniquement `pointerup/click`. Conséquence : non-conformité stricte AA en jeu pour utilisateurs clavier seul / switch.
  - Justification produit : équité arcade (vitesse clavier vs tactile), simplicité 6-14 ans, cibles larges.
  - Mitigations obligatoires : cibles ≥ 48px (visuel ≥ 96px en jeu), pas de drag fin (tap simple), pas de limite motrice (training sans timeout), temps arcade inchangés mais boutons larges, lecture d'écran informative (pas opérante en jeu) + aide parent/enseignant pour lancer la partie hors jeu au clavier.
  - Hors jeu : Tab order logique, Entrée/Esc fonctionnels (login, menus, profil, ranking, paramètres). Focus ring épais hors jeu.
  - Feuille de route : mode `clavier-accessible` optionnel v1.2 (réponses 1-4 + Entrée) avec ranking séparé. Spec data : `Session.keyboard=true` (défaut false), `Ranking` exclu du Top pointeur si `keyboard=true` (Top clavier séparé `?input=keyboard|pointer`, défaut `pointer`), `Answer.inputMode` étendu (`mouse|touch|keyboard` — `keyboard` accepté uniquement si session `keyboard=true`, sinon 422 inchangé). Endpoints 08/08b à étendre en v1.2 (`POST sessions {keyboard:true}`, `GET ranking/:code?input=`). En MVP : `keyboard=false` uniquement, `inputMode=keyboard` → 422 `KEYBOARD_NOT_ALLOWED`.
  - Traçabilité légale : dérogation reprise en CGU + confidentialité (voir 20-§1 : mention pointeur-seul + alternative parent/enseignant hors jeu).
- Lecteur d'écran en jeu : `role=img` + `aria-label` descriptif sur prompts, `aria-live=polite` pour feedback (`Bonne réponse`), mais pas d'opération au clavier en jeu (dérogation ci-dessus).
- `prefers-reduced-motion` : 0 animation, 0 confetti, transitions opacity 100ms max. Option `doux` en plus.
- Daltonisme : jamais couleur seule (icône ✓/✗ + texte + forme). Palette testée protan/deutan/tritan.
- Dyslexie : police option OpenDyslexic/Atkinson, interlignage 1.5, pas de justification, lignes ≤ 70 chars.
- Audit : `axe-core` 0 violation bloquante hors jeu à chaque PR + test manuel NVDA/VoiceOver 1×/sprint + test tactile 48px + test TTS (1 réécoute arcade, chrono continu, cache offline).

## 2. Sécurité

- Mots de passe : bcrypt 12, jamais loggés. Verrouillage login password : 5 échecs → blocage 15 min/IP+compte + message FR générique (anti-énumération) ; contrôle fuite HaveIBeenPwned (k-anonymity) au register/reset, refus si compromis + message `Choisis un autre mot de passe`. 2FA parent : TOTP optionnel v1.1 (pas de 2FA enfant — OTP email/parent suffit).
- OTP : hash argon2id, TTL 5-15 min, 5 essais, resend 60s. JWT access 15min (mémoire JS, pas localStorage), refresh HttpOnly Secure SameSite=Lax 7j + rotation + révocation par device.
- Validation : Zod côté API sur tout input (pseudo regex, email, E.164, bornes niveau/temps). Helmet : CSP stricte opposable (`default-src 'self'`, `script-src 'self'`, `connect-src 'self' https://api.<domaine> wss://api.<domaine>`, `img-src 'self' data:`, `media-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'` — ajuster domaine au figement 22-§1), HSTS, nosniff. CORS = origine frontend seule. CSRF : SameSite + token double-submit sur mutations sensibles (delete compte, unlink).
- OAuth : PKCE + state/nonce, `email_verified` exigé, allow-list redirect, JWKS cache. WhatsApp/SMS via provider officiel, templates approuvés, coûts plafonnés + alertes.
- Rate limiting + WAF (Cloudflare) : voir 08-§7 + 08b-§4 (5 codes/h/numéro-email, 20/h/IP). Logs sans PII (userId/phoneHash, jamais email/numéro/clair/OTP en clair). Numéros chiffrés at-rest, affichage masqué.
- Mineurs : autonomie ≥ 15 ans FR (13-16 UE selon pays, défaut 15). <15 ans : compte parent + consentement horodaté + profils enfants sans email/téléphone + `rankingPublic=false` par défaut. Pas de pub, pas de tracking pub, pas de revente données. Pseudos modérés.
- Dépendances : `npm audit` 0 high/critical en prod, Dependabot auto, SBOM 1×/mois.

### 2.1 Revue de sécurité 2026-12 — décisions

- **Environnement (C1)** : `NODE_ENV` obligatoire (`production|development|test`), sinon l'API refuse de démarrer. Codes OTP/liens magiques renvoyés (`debug`) uniquement en `test`, ou en `development` avec `LUDOSKUL_DEV_MOCKS=1` ; mock OAuth uniquement en `test` + `OAUTH_MOCK=1` (ou ce même interrupteur de dev). Ces interrupteurs bloquent le démarrage en production. Images Docker en `NODE_ENV=production`.
- **Inscription (E1, M8)** : `POST /auth/register` ne crée plus de compte : 202 générique (même réponse si l'email existe), le compte naît à la vérification du code email. Une identité email jamais vérifiée (comptes anciens) est « réclamée » par la première preuve OTP : mot de passe effacé, sessions et appareils révoqués. Plus d'identité `pseudo@local` à la connexion par pseudo.
- **OTP (E2)** : essais décomptés atomiquement (`updateMany` conditionnel), consommation atomique, nouveau code = ancien invalidé ; limites Redis (repli mémoire par instance) : 10 vérifs/h par cible, 20/h/IP sur verify/reset/upgrade/merge.
- **Suppression / fusion (E3, E4)** : la preuve doit porter sur une identité de l'utilisateur (email lié, `sub` OAuth lié) ; un profil enfant ne se supprime pas lui-même (le parent passe par `DELETE /family/children/:id`). La fusion rattache les enfants et la famille au compte conservé.
- **Mineurs (E5, M7)** : `rankingPublic=false` par défaut (invités, comptes sans attestation) ; attestation « 15 ans ou plus + CGU vN » stockée (`ageConfirmedAt`, `termsVersion`). Pseudos modérés côté front et API (insultes FR/EN y compris leet, email, URL, ≥6 chiffres, prénom + nom). Profil enfant : `consent: true` exigé, parent non enfant, 10 enfants max ; invités 30/h/IP.
- **Force brute (E6)** : `TRUST_PROXY` (défaut : aucun proxy de confiance) ; connexion 5 échecs/15 min par IP+compte, 10/IP, 20/compte, délai croissant (≤3 s) ; `phone/code` 5/h/IP + plafond par indicatif ; mot de passe 8-128, chiffre + autre caractère, ≥4 caractères distincts. Limites réglables par variables (`GUEST_PER_IP_PER_HOUR`, `PHONE_CODE_PER_*`) pour les classes derrière un NAT.
- **OAuth (M2)** : `state` + vérificateur PKCE + `nonce` dans un cookie signé HttpOnly SameSite=Lax (10 min), exigés sur callback, link, upgrade, fusion et suppression. Google : échange de code réel + vérification de l'id_token (JWKS, `iss`, `aud`, `exp`, `nonce`, `email_verified`). Apple : `OAUTH_PROVIDER_NOT_CONFIGURED` tant que les clés ne sont pas fournies ; boutons masqués via `/api/flags`.
- **Temps réel (M3)** : 1 abonnement/s/socket, 3 salles/socket, 5 sockets/utilisateur, Top 100 en cache 5 s.
- **Secrets (M4)** : en production, refus des valeurs d'exemple/faibles, JWT distincts, `OTP_PEPPER` et `DATA_ENC_KEY` (64 hex) obligatoires ; sous-clés HKDF séparées (cookies, curseur) ; curseur de classement chiffré (plus d'`userId` en clair).
- **Front et déploiement (M1, M5, M6, E7)** : `next` de redirection limité à un chemin de même origine ; `apps/web/nginx.conf` (CSP en en-tête avec `frame-ancestors 'none'`, X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy, cache long `/assets`) ; compose lié à 127.0.0.1, Redis avec mot de passe ; Node 22 partout ; react-router 7 ; `pnpm audit --prod` à 0.
- **Divers** : CSRF comparé sur la route résolue (chemins encodés), rotation du refresh atomique, Swagger absent en production, `x-request-id` validé, liens magiques et code famille consommés par POST depuis une page front, aides/lectures audio plafonnées par synchro (20) et par jour (50), chrono arcade : marge réseau 1,5 s + durée des retours affichés, sessions aux temps trop réguliers marquées pour revue. CI en lecture seule (`permissions: contents: read`).

**Reste au propriétaire** : identifiants OAuth réels (Google ; clés Apple), fournisseur email et SMS/WhatsApp réel (l'envoi est encore simulé), secrets de production (`JWT_*`, `OTP_PEPPER`, `DATA_ENC_KEY`, mots de passe Postgres/Redis), `TRUST_PROXY` selon l'hébergeur, TLS devant les services, valeurs `VITE_API_URL`/`CSP_CONNECT_SRC` du domaine final, contrôle HaveIBeenPwned (non implémenté). Images Docker non construites lors de la revue (pas de démon Docker disponible) : à valider au premier build.

## 3. RGPD (UE)

- Base légale : consentement (compte, parental <15 ans) + intérêt légitime (ranking arcade, anti-triche). Registre traitements + consentements parentaux horodatés.
- Droits : export JSON 1 clic (`/settings → Exporter mes données` : profil, identités/providers, sessions, progress arcade+training, badges, devices, consentements), suppression définitive 1 clic + vérification (password ou OTP ou OAuth) (cascade 08/08b, SLA 30j max, immédiat en DB prod). Email support `privacy@ludoskul.app` (réponse 72h).
- Conservation : sessions détaillées (Answer) 13 mois, OTP challenges 30j (puis purge), ranking hebdo archivé 3 ans anonymisé (pseudo → `joueur_#`), logs 12 mois sans PII.
- Cookies : uniquement fonctionnels (refresh, thème, a11y). Pas de bandeau si 0 traceur (choix MVP : 0 traceur tiers, analytics auto-hébergées ex Plausible EU ou rien en MVP).

## 4. Performance (budgets opposables)

- LCP < 2.0s 4G, INP < 150ms, CLS < 0.05, Lighthouse Perf > 90, A11y > 95.
- JS initial < 200KB gzip (code-split par route, `QuestionView` lazy sous 50KB), images SVG inline (< 5KB/forme), fonts `woff2` + `display=swap`.
- API p95 : `GET questions` < 120ms, `POST answers` < 100ms, `GET ranking` < 150ms. Redis cache Top 100 5s. DB index §08.
- Tests perf : Lighthouse CI à chaque PR (budget fail si régression > 10%), k6 500 RPS sur `GET ranking` avant launch.

## 5. Stratégie de tests (pyramide)

- **Unitaires (Vitest, >80%)** : générateurs 06 (100 seeds/niveau), formule score 07 (valeurs limites), tri ranking 09, validators Zod.
- **Intégration (Supertest)** : auth → session → 45 answers → complete → ranking visible. RGPD delete cascade.
- **E2E (Playwright, 10 scénarios critiques)** : inscription → ADD L1-L2 complet souris seule, test touches 1-4/Entrée ignorées en jeu, échec niveau → retry pointeur, fin 15/15 → ranking, offline → resync, tactile 360px, lecteur d'écran informatif, contraste, navigation clavier hors jeu.
- **Visuels (Chromatic)** : QuestionView correct/incorrect, 4 thèmes, 3 breakpoints.
- **A11y** : axe-core auto hors jeu 0 violation + checklist §04 + dérogation jeu pointeur-seul tracée (test clavier en jeu = doit rester sans effet).
- **Données** : seed démo + fixtures pseudos FR pour staging.
- Definition of Done : voir 05 (review + tests + a11y + perf + docs + staging PO).
