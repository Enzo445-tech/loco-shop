# LOCO Clothings — notes de reprise (à lire en premier)

## Le projet en deux mots
Boutique en ligne de **LOCO Clothings** (streetwear et bijoux), refaite avec un code qui appartient à la propriétaire du projet, pour remplacer le site actuel **lococlothings.com sur SumUp eShop**. Le site SumUp reste en ligne jusqu'à la bascule finale.

## Comment travailler avec la propriétaire (règles importantes)
- Elle **n'est pas développeuse**. Tout expliquer **simplement, en français, étape par étape**. Elle valide chaque étape avant la suivante.
- **Textes du site en anglais** ; admin et explications en français.
- **Jamais les mots « coming soon » ni « soon »** sur le site (pas dans l'ADN de la marque). Utiliser « Available… » ou équivalent.
- **Aucun serveur payant.** Seuls coûts acceptés : frais SumUp, étiquettes d'envoi, nom de domaine.
- Site public : **parfait sur mobile**. Admin : **pensé pour l'ordinateur (Mac)** d'abord.
- Admin : **une seule personne**, protégée par mot de passe.
- **Jamais d'emoji** dans l'admin ni l'éditeur : icônes simples uniquement, style pro façon Shopify.
- Elle préfère le **visuel** au textuel (le vieil éditeur de menus en texte lui a donné « une migraine »).
- **Sécurité** : ne jamais lui demander de coller une clé, un mot de passe ou un jeton dans la conversation. Les secrets se saisissent dans le tableau de bord Cloudflare (type « Secret ») ou via l'outil `request_credential`. Ne jamais afficher la valeur d'un secret. Filtrer la sortie du déploiement : `npx wrangler deploy 2>&1 | grep -E "Deployed|✘"`.
- Les sauvegardes contiennent des données clients : jamais servies publiquement (`/media/backups/` est bloqué).
- Ne rien supprimer ou écraser sans vérifier d'abord.

## Où sont les choses
- **Code** : https://github.com/Enzo445-tech/loco-shop — branche de travail **`etape-1-site-public`** (pas encore fusionnée dans `main`).
- **Site de test en ligne** : https://loco-shop.lococlothings.workers.dev
- **Admin** : https://loco-shop.lococlothings.workers.dev/admin
- **Éditeur visuel** : https://loco-shop.lococlothings.workers.dev/admin/editor (bouton noir « Modifier le site » dans l'admin)
- Hébergement : **Cloudflare Workers** (offre gratuite), compte « lococlothings ».
  - Base de données D1 `loco-shop` (id 92d4aa34-db88-44fa-961d-837fc99fc3cb)
  - Stockage d'images R2 `loco-shop-media`, servi sur `/media/*`
  - Tâche de nuit (cron `17 2 * * *`) : sauvegarde automatique (30 gardées)

## Technique (pour Claude)
- Hono 4.13.18 (`hono/html`), wrangler 4.162.0. Pas de framework front : JS vanilla dans `public/js/`, CSS dans `public/css/`, intégrés au worker via `src/static.js` (penser à y déclarer tout nouveau fichier et à **incrémenter le `?v=`** des liens quand on modifie un CSS/JS).
- Commandes (dans l'environnement cloud, préfixer par `CLOUDFLARE_API_TOKEN=proxy-injected WRANGLER_SEND_METRICS=false CI=1`) :
  - local : `npx wrangler dev --port 8787` (fichier `.dev.vars` non versionné : `ADMIN_PASSWORD`, `SESSION_SECRET`, clé SumUp factice… à recréer avec des valeurs de test si absent)
  - première installation locale : `npm install && npm run setup:local`
  - migrations : `npx wrangler d1 migrations apply DB --local` puis `--remote`
  - déploiement : `npx wrangler deploy 2>&1 | grep -E "Deployed|✘"` (la prod met parfois quelques secondes à se mettre à jour)
  - polices / images de départ vers R2 : `node seed/upload-media.mjs --local` ou `--remote`
- Tests : Playwright est préinstallé (`require('playwright')`). Mettre scripts et captures dans le dossier scratchpad, pas dans le dépôt.
- Fichiers clés :
  - `src/index.js` — routes du site public, middleware d'aperçu (`?_preview=1` + admin connecté = brouillon visible)
  - `src/views/layout.js`, `src/views/pages.js` — gabarits du site (zones cliquables `data-section`)
  - `src/theme.js` — couleurs, polices (`FONTS`), sections de l'accueil (`SECTION_TYPES`, `cleanSections`, `getHomeSections`)
  - `src/menus.js` — menus en-tête / pied de page
  - `src/admin/index.js` — admin (tableau de bord, commandes, remboursements par article, messages) ; `auth.js` connexion
  - `src/admin/editor.js` + `public/js/editor.js` + `public/js/editor-frame.js` — **éditeur visuel** (brouillon dans le réglage `draft`, « Publier » le copie dans les réglages)
  - `src/admin/products.js` — produits, photos, variantes, programmation de sortie (`publish_at`, `sales_at`)
  - `src/admin/shop.js` — Paramètres (TVA, délai de retour, sécurité), Livraison, sauvegardes (+ anciennes pages Apparence/Diaporama/Pages, plus dans le menu)
  - `src/shipping.js` — **livraison** (zones + tableau de tarifs, voir point 23) ; éditeur côté navigateur en fin de `public/js/admin.js` (`[data-ship]`)
  - `src/returns.js` + `public/js/returns.js` — formulaire de retour public ; `src/legal.js` — conditions, motifs de refus, `returnDeadline()`
  - `src/email.js` (e-mails, Brevo), `src/admin/notifications.js`, `src/admin/manual.js` (commande manuelle), `src/admin/stats.js` + `src/stats.js`, `src/admin/domain.js` + `src/domain.js`, `src/special.js` (404 / boutique fermée), `src/turnstile.js`
  - `seed/faq.mjs` (texte de la FAQ en SQL), `seed/legal-pages.mjs` (CGV / confidentialité / cookies)
  - `src/promos.js`, `src/orders.js`, `src/sumup.js`, `src/backup.js`, `src/db.js`
  - `migrations/0001…0017` — toutes appliquées en local et en ligne
  - `src/promos.js` (`quoteCart`) — **calcul unique du total** : offres auto, code promo, livraison (`methodsFor`) ; sert à `/api/quote`, au paiement et à la commande
  - `src/banner.js` (bandeau défilant, bandeau cookies), `src/legal.js` (conditions de retour, source unique), `seed/legal-pages.mjs` (régénère CGV / confidentialité / cookies en SQL)
  - `src/admin/offers.js` (menu Offres), `src/admin/customers.js` (Clients)
- Mode test SumUp actif (`payment_test_mode = 1`) : les paiements passent par le compte sandbox.

## Déjà fait
1. Site public complet (accueil, catégories, fiches produit, panier, paiement SumUp, pages, contact), parfait sur mobile.
2. Admin : tableau de bord, commandes (statuts, expédition + suivi La Poste, notes, export CSV), **remboursement article par article**, messages.
3. Produits : éditeur, photos glisser-déposer, variantes, **programmation de mise en ligne / ouverture des ventes avec compte à rebours** (« Available in… »).
4. Codes promo, livraison et stock, pages, sauvegardes automatiques.
5. **Éditeur visuel** (dernière étape, validée : « pour une première version, c'est incroyable ») : aperçu cliquable ordinateur/téléphone, bandeau, en-tête et menus, sections de l'accueil, pied de page, couleurs et polices, texte des pages, référencement Google, brouillon puis Publier.

6. **Refonte visuelle de l'admin et de l'éditeur, style Shopify** : barre du haut sombre, menu latéral clair, cartes, boutons, badges, cases à cocher, notifications en bas d'écran. **Aucun emoji** : uniquement des icônes simples (SVG au trait). Le jeu d'icônes est dans `ICONS` (`src/admin/views.js`) ; côté navigateur, `svgIcon(nom)` et `iconEl(nom)` (`public/js/admin.js`). Toute nouvelle icône s'ajoute dans `ICONS`.

7. **Pages spéciales et retours** :
   - **Page 404** et **page « boutique fermée »** personnalisables dans l'éditeur visuel (groupe « Pages spéciales »). Interrupteur « Fermer la boutique » : les visiteurs voient la page de fermeture (503), l'admin connectée voit le site avec un bandeau. `/order/…` et `/returns` restent accessibles. Code : `src/special.js`.
   - **Livraison par zones** (France, Union européenne, Outre-mer, Europe hors UE, Reste du monde) : prix, livraison offerte dès…, délai affiché au client, pays rangés avec petits drapeaux (`seed/media/flags`, servis sur `/media/flags/`). **Remplacé par le système du point 23** (zones + tableau de tarifs).
   - **Formulaire de retour** `/returns` (lien « Returns » dans Customer Care, au-dessus de Holiday Returns) : n° de commande + e-mail, choix des articles, remboursement ou échange, motif, description, jusqu'à 6 photos (réduites dans le navigateur) et 1 vidéo (50 Mo max). Fichiers privés dans R2 `returns/<id commande>/` (bloqués sur `/media`, servis seulement via l'admin). Admin : menu **Retours** (`src/admin/returns.js`), statuts Nouvelle → Acceptée → Colis reçu → Remboursée/Échangée (ou Refusée), note interne, encart sur la fiche commande. Code public : `src/returns.js`, `public/js/returns.js`. Table `return_requests` (migration 0008), incluse dans les sauvegardes.

8. **Clients** (`src/admin/customers.js`, menu « Clients ») : liste tirée des commandes payées, regroupée par e-mail (minuscules), recherche (nom, e-mail, téléphone, ville, n° de commande), tri, chiffres (clients, fidèles, dépense moyenne, nouveaux du mois). Fiche `/admin/customers/view?email=…` : total dépensé net, commandes, articles achetés, messages reçus, retours, dernière adresse. Bouton « Fiche client » sur chaque commande. Pas de table dédiée.

9. **Lot de décembre 2026** (demandé d'un bloc par elle) :
   - Partage **Instagram** à la place de Facebook sur la fiche produit (feuille de partage sur téléphone, sinon lien copié + Instagram ouvert).
   - **Zoom léger au survol** des cartes produit (plus de changement d'image).
   - **Bandeau d'annonce défilant** : plusieurs messages + temps de rotation (5 s par défaut, pause au survol). Réglages `banner_messages` (JSON) et `banner_interval`.
   - **Bandeau cookies** (Accept / Essential only, choix gardé dans `loco_consent`), réglable dans l'éditeur ; lien « Change my cookie settings » = `/cookie-policy#settings`.
   - **Compte à rebours** : section d'accueil « Compte à rebours » + sur la page « boutique fermée » avec **réouverture automatique** (`closed_page.reopen_on/reopen_at`, heure de Paris ; `isClosed()` en tient compte).
   - **Retours** : conditions affichées sur `/returns` = mêmes que dans les CGV (`src/legal.js`) ; **vidéo obligatoire** (produit sous toutes ses faces, en le faisant tourner, problème bien visible, sinon refus possible).
   - **CGV, confidentialité, cookies réécrites** (retour à la charge du client sauf erreur de LOCO ; pas d'identité vendeur pour l'instant, à ajouter plus tard : nom, statut, SIRET, adresse). FAQ et Holiday Returns renvoient vers le formulaire de retour. Si elle modifie le texte de retour dans les CGV via l'éditeur, le formulaire ne suit pas : modifier `src/legal.js` puis régénérer.
   - **Menu Offres** (remplace « Codes promo ») : offres automatiques (produit cadeau précis ajouté à 0 €, remise auto %/€, livraison offerte) avec condition nb d'articles / montant / catégorie, période ; onglet Codes promo. Code et remise auto ne se cumulent pas (le meilleur gagne) ; cadeau et livraison offerte se cumulent. Lignes cadeau : `order_items.is_gift = 1`.
   - ~~Transporteurs~~ (**remplacés par le point 23**, ancien fonctionnement : nom, description, délai, zones, tranches de poids → prix, livraison offerte dès…, actif ; le **client choisit** au paiement (`orders.shipping_method`). Poids de l'emballage (`packaging_weight_g`) ajouté pour choisir la tranche. Sans transporteur, l'ancien prix par zone s'applique (« Standard shipping »). En ligne, aucun transporteur n'avait été saisi.)

10. **Numéros de commande `#100, #101, #102…`** (`orderNumber()` dans `src/orders.js` : `#` + 99 + id ; la commande d'id 1 = #100). Les 8 commandes de test ont été renumérotées #100…#107. Formulaire de retour : le client peut taper « 101 », « #101 » ou « n°101 » (anciens LOCO-1001 encore acceptés). La référence envoyée à SumUp reste `LOCO-<id>-…` (sans #). Les numéros de retour restent `RET-…`.

11. **Google et anti-robots** :
   - Jamais référencés (en-tête `x-robots-tag: noindex, nofollow`, middleware de `src/index.js`) : `/admin…`, `/admin-assets/…`, aperçu `?_preview=1`, `/cart`, `/checkout`, `/order/…`, `/api/…`, et **tout le site de test `*.workers.dev`** (seul le vrai domaine sera référencé après la bascule DNS). robots.txt bloque aussi `/admin`.
   - **Cloudflare Turnstile** (gratuit) sur Contact et Retours (étape « Find my order », seule porte d'entrée : envoi des fichiers et de la demande exigent son jeton). Code : `src/turnstile.js`. Clé publique `TURNSTILE_SITE_KEY` dans `wrangler.toml` [vars], secret `TURNSTILE_SECRET` (Secret Cloudflare, widget « LOCO formulaires » pour workers.dev + lococlothings.com + www). Sans les deux, pas de vérification. Mode « interaction-only » : invisible sauf doute. Champ piège `website` gardé. En local : clés de test dans `.dev.vars`, et challenges.cloudflare.com est injoignable depuis l'environnement cloud (la vérification laisse passer en cas d'erreur réseau).
   - Confidentialité et cookies mentionnent Turnstile.

12. **Prix barré et duplication** :
   - `products.compare_at_cents` (migration 0010, appliquée local + en ligne) : champ « Prix barré » à côté du prix, doit être plus élevé que le prix. Site : ancien prix barré (`wasPrice`, `salePercent` dans `src/views/layout.js`) sur les cartes + badge « -X% », et sur la fiche produit (mis à jour selon la variante choisie, `data-compare`).
   - **Étiquette sur la photo** (migration 0011 : `badge_on`, `badge_text`) : carte « Étiquette sur la photo » dans la fiche produit. Texte libre (NEW, SALE…), vide = « -X% » auto si prix barré ; décochée = aucune. « Sold out » / « Available… » restent prioritaires. `productBadge()` dans `src/views/layout.js`.
   - **TVA** sur la fiche produit admin : encadré « Dont TVA (20 %) / Prix hors taxes » sous le prix, mis à jour pendant la frappe (prix du site = TTC). Taux fixe `VAT_RATE` dans `src/admin/products.js` (+ `[data-vat]` dans `public/js/admin.js`). Affichage seulement, ne change aucun prix.
   - **Paramètres** (menu Réglages → `/admin/shop/general`, section `general` du POST `/admin/shop/settings`) : réglage `vat_mode` = `vat` (défaut) ou `franchise` (micro-entreprise, `isVatFree()` dans `src/admin/shop.js`). Franchise : fiche produit « TVA non applicable… », page de commande client « VAT not applicable, article 293 B… » ; sinon « Prices include VAT. ». Les CGV disent encore « taxes included » : à adapter avec l'identité vendeur.
   - Bouton « Dupliquer » sur la fiche produit admin (`POST /admin/products/:id/duplicate`) : copie masquée « (copie) », mêmes photos (partagées, `cleanupMedia` ne supprime une photo que si plus rien ne l'utilise), variantes avec stock 0 et références vides.
   - Bug corrigé : les routes `:id{[0-9]+|new}` avalaient `/delete`, `/toggle`… (Hono n'encadre pas l'alternative). Toujours écrire `{(?:[0-9]+|new)}`.

13. **Domaine** (menu Réglages → « Domaine », `src/admin/domain.js` + `src/domain.js`) : assistant en 4 étapes. 1) elle crée une clé API Cloudflare (lien pré-rempli : Zone Edit, DNS Edit, Workers Routes Edit, Workers Scripts Edit) et la met en Secret `CF_API_TOKEN` du worker — Claude n'a pas le droit de créer cette clé lui-même ; 2) domaine ajouté à Cloudflare (`POST /zones`, `jump_start` recopie les DNS existants : e-mail MX, SumUp) ; 3) elle change les serveurs de noms chez son registraire, bouton « Vérifier » (`activation_check`) ; 4) « Basculer » : copie puis retire les A/AAAA/CNAME du domaine et de www, puis domaines personnalisés Workers (`PUT /accounts/…/workers/domains`) ; « Revenir à l'ancien site » remet la copie (`domain_backup`). Réglage `domain_name` ; www → redirection 301 vers le domaine nu (middleware `src/index.js`). `CF_API_BASE` (facultatif) = adresse d'un faux Cloudflare pour les tests locaux. Turnstile couvre déjà lococlothings.com + www ; un autre domaine devrait y être ajouté.

14. **Stock rapide** (onglet « Stock rapide » de Produits, `/admin/stock`) : toutes les variantes de tous les produits, champ stock + boutons − / +, recherche et filtre « stock bas » dans le navigateur, lignes modifiées surlignées, Entrée = ligne suivante, alerte si on quitte sans enregistrer. Le serveur applique la **différence** (`o_<id>` = valeur d'origine, `s_<id>` = nouvelle) pour ne pas effacer une vente faite entre-temps.

15. **Statistiques** (menu « Statistiques », `src/admin/stats.js` + `public/js/stats.js`, enregistrement `src/stats.js`, migration 0012) :
   - Compteur **sans cookie** : `site.js` envoie `POST /api/hit` (vue, puis « ping » toutes les 60 s si l'onglet est visible). Visiteur = SHA-256(jour | IP | navigateur | SESSION_SECRET) tronqué, change chaque jour ; IP jamais stockée. Robots, admin connectée, `?_preview` et navigateurs automatisés ignorés.
   - Tables `stats_hits` (gardées 400 jours) et `stats_live` (ville approximative via `req.cf`, arrondie, gardée 24 h) ; ménage dans la tâche de nuit (`pruneStats`).
   - Page : **globe 3D** (canvas, continents en points `public/js/globe-data.js` tiré de world-atlas, en ligne = 5 dernières minutes, rafraîchi toutes les 15 s via `/admin/stats/live`), résumé en phrases, 6 chiffres clés comparés à la période d'avant, graphiques ventes et visites, parcours (visite → produit → panier → paiement → commande), provenance (Instagram, TikTok, Google…), produits (vues, vendus, ventes), pays avec drapeaux. Périodes 7 j / 30 j / 90 j / 12 mois.
   - Ventes = commandes payées ; commandes de test comptées seulement tant que `payment_test_mode = 1`.
   - Confidentialité et cookies mentionnent la mesure d'audience sans cookie.

16. **Sécurité (audit de décembre 2026)** :
   - En-têtes sur toutes les réponses (`src/index.js`, 1er middleware) : HSTS, `nosniff`, `referrer-policy`, `permissions-policy`, `x-frame-options: SAMEORIGIN` + CSP `frame-ancestors 'self'; object-src 'none'; base-uri 'self'` (l'admin garde `DENY`). Pas de `script-src` pour ne pas casser SumUp/Turnstile.
   - **Limites de requêtes par IP** (rate limiters gratuits, `[[ratelimits]]` de `wrangler.toml`) : `RL_STRICT` 10/min (POST /admin/login, /contact), `RL_MEDIUM` 30/min (/api/checkout, /api/returns…, /api/orders/…), `RL_LOOSE` 120/min (/api/cart, /api/quote, /api/hit). Réponse 429 (204 silencieux pour /api/hit). Testé en local ; depuis l'environnement cloud l'IP de sortie change à chaque requête, donc pas testable en ligne.
   - Connexion admin : en plus, 5 erreurs / 15 min / IP (table `login_attempts`). **« Déconnecter tous les appareils »** (Paramètres → Sécurité) : réglage `session_epoch` mêlé à la clé des sessions (`src/admin/auth.js`). La carte Sécurité indique si `ADMIN_PASSWORD` fait au moins 12 caractères (sans jamais l'afficher) et les essais ratés des dernières 24 h.
   - `sanitizeHtml` : seules nos balises reconstruites survivent, tout autre `<`/`>` est échappé (avant, un `<x onmouseover=…` sans `>` passait).
   - Export CSV : cellules commençant par `= + - @` préfixées d'une apostrophe (injection de formules Excel).
   - **Tests d'attaque** (décembre 2026, script Node dans le scratchpad, 71 tests en local, 62 en ligne, tous réussis) : injections SQL (recherche, adresses, tri, panier, code promo, retours, mot de passe), XSS (recherche, catégorie, message de contact lu dans l'admin), traversée de dossiers et fichiers privés (`/media/../`, backups, returns, `.dev.vars`, `.git`), admin sans connexion ou avec faux cookie, CSRF (Origin étrangère/null, cross-site), jetons de commande devinés, retour avec la vidéo d'une autre commande, triche sur le prix / quantité négative / stock, redirection vers un autre site, TRACE, erreurs sans détail technique.
   - Le secret `SESSION_SECRET` n'existe pas en ligne : le code visiteur des stats prend alors un sel tiré de `ADMIN_PASSWORD` (sinon l'IP aurait pu être retrouvée).
   - Route messages corrigée en `{(?:read|unread|delete)}` (même piège Hono que le point 12).
   - Déjà en place et vérifié : requêtes SQL toujours paramétrées, prix recalculés côté serveur, webhook SumUp re-vérifié auprès de SumUp, jetons de commande aléatoires, cookies admin `HttpOnly`/`SameSite=Strict`/`Secure`, contrôle d'origine sur les POST admin, `/media/backups/` et `/media/returns/` bloqués, SVG servis en bac à sable, `npm audit` : 0 vulnérabilité.

17. **Panier coulissant et globe** (3 décembre 2026, demandés par elle) :
   - L'icône du panier ouvre un **panier coulissant** à droite (`[data-drawer]` dans `src/views/layout.js`, `openDrawer`/`closeDrawer` + `renderCart(root)` dans `public/js/site.js`, styles `.drawer` en fin de `site.css`). Il s'ouvre aussi après « Add to cart ». Fermeture : croix, Échap, clic sur le fond. Sur téléphone il prend 88 % de la largeur. La page `/cart` existe toujours (lien « View cart », et sans JavaScript).
   - Globe des statistiques : suit la souris (1 px = 1 px de surface), garde son **élan** quand on le lâche, frottement d'environ 1 s, petit rebond aux pôles, rotation automatique qui reprend en douceur (`public/js/stats.js`).

18. **Commande manuelle** (A.4, `src/admin/manual.js`, bouton « Créer une commande » dans Commandes, `/admin/orders/new`) : migration 0013 (`orders.source` = `web`/`manual`, `orders.payment_method`). Articles cherchés dans le catalogue (chargé via `/admin/orders/new/data`, avec les clients existants pour pré-remplir), prix unitaire modifiable, remise €, livraison (colis : mode + prix, statut « Payée » à expédier ensuite ; main propre : pas d'adresse, statut « Livrée »), moyen de paiement (`PAYMENT_METHODS`), date de paiement (passée possible), note interne, case « Commande d'essai » tant que le mode test est actif. Envoi en JSON ; refus si stock insuffisant ; le stock baisse aussitôt. E-mail facultatif (sans e-mail : pas dans Clients, `SPENT` exclut `email = ''`). Remboursement d'une commande manuelle : seulement enregistré (pas d'appel SumUp). Stats : ventes comprises, mais conversion et parcours = commandes du site seulement. Export CSV : colonnes Canal et Paiement.
   - Globe : ne tourne que tant que le bouton reste enfoncé (fin du glissé aussi sur `pointerup` de la fenêtre, `lostpointercapture`, `blur`, ou `buttons = 0`).

19. **Admin sur téléphone** (≤ 900 px, bloc à la fin de `admin.css`) : barre d'onglets en bas (`.tabbar` : Accueil, Commandes, Produits, Messages, Plus) avec pastilles ; « Plus » ouvre le menu complet (`.side`) en panneau qui monte du bas (`body.side-open`, fermeture croix / fond / Échap / glisser vers le bas, JS en fin de `admin.js`). Tableaux : classes `m-hide` (colonne cachée sur téléphone) et `m-only` (info ajoutée dans la cellule principale, ex. date sous le n° de commande, statut sous le total). Variantes d'un produit en petites cartes (`.vtbl`). Fiche commande : historique en dernier (`.order-cols`, `.hist`). Champs à 16 px (pas de zoom iPhone). Ajouter `m-hide`/`m-only` à tout nouveau tableau large. Attention : `.side-shade` doit rester `display: none` quand `hidden` (sinon il bloque tous les clics).

20. **Notifications (e-mails), préparé le 3 décembre 2026, Brevo pas encore relié** (menu « Notifications », `src/admin/notifications.js`, moteur `src/email.js`, migration 0014 `email_log`) :
   - 14 modèles (`TEMPLATES`) : clients en anglais (confirmation, préparation, expédiée, livrée, annulée, remboursement, retour reçu / accepté avec `return_address` / refusé / terminé) et propriétaire en français (nouvelle commande, stock bas, nouveau retour, nouveau message). Chaque modèle : activé, objet, titre, texte (éditeur `.rte`), texte du bouton ; seules les différences avec le texte d'origine sont gardées dans le réglage JSON `email_templates` ; « Remettre le texte d'origine ».
   - Informations `{{code}}` (`VARS`), insérées par étiquettes ; `{{items}}` = tableau articles + totaux. Aperçu en direct (`POST /admin/notifications/preview`, exemple = dernière commande), ordinateur / téléphone, e-mail de test (`/test`, préfixe [TEST]).
   - Réglages (`email_settings` JSON) : nom et adresse d'expédition, réponse, adresse de la propriétaire pour les alertes, adresse de retour, texte de bas de page. Logo sur bandeau noir. `site_url` (liens et images des e-mails) = origine de l'admin, mise à jour toute seule (middleware admin).
   - Envoi : `sendEmail` → API Brevo (`https://api.brevo.com/v3/smtp/email`, en-tête `api-key`) avec le Secret **`BREVO_API_KEY`** (à créer par elle dans Cloudflare). Sans clé : statut `not_configured` dans l'historique (rien ne casse). `notify()` ne lève jamais d'erreur.
   - Déclencheurs : paiement validé (`verifyOrderPayment` → `onOrderPaid` : confirmation, alerte propriétaire, stock bas si le seuil est franchi), statut préparation / livrée / annulée, expédition, remboursement (admin/index.js, `later()` = `waitUntil`), commande manuelle (case « Envoyer la confirmation »), retours (création dans `src/returns.js`, statuts dans `src/admin/returns.js`), message de contact.
   - **Reste à faire avec elle** : clé API Brevo → Secret `BREVO_API_KEY` ; adresse d'expédition validée dans Brevo (idéalement @lococlothings.com + authentification du domaine DKIM/SPF dans Brevo, DNS à ajouter après la bascule Cloudflare) ; saisir ses adresses et l'adresse de retour dans Notifications → Réglages ; envoyer un test.

21. **Icône d'écran d'accueil de l'admin** : sac de boutique blanc sur fond noir, sans logo ni texte (`public/img/admin-icon-{180,192,512}.png`, servies sur `/admin-assets/icon-*.png`, + `public/admin.webmanifest` sur `/admin-assets/manifest.webmanifest`, nom « LOCO Admin », ouvre `/admin` en plein écran). Balises dans `adminLayout` et `loginView` (`src/admin/views.js`). Les PNG passent par la règle `Data` de `wrangler.toml`.

22. **Retouches du 3 décembre 2026 (soir)** :
   - **Refus d'un retour** : « Refuser » ouvre une fenêtre (`rejectDialog`, `src/admin/returns.js`) : motif obligatoire (`REJECT_REASONS` dans `src/legal.js` : libellé français + phrase anglaise envoyée), message libre facultatif (obligatoire pour « Autre »). Migration 0015 (`return_requests.reject_reason`, `reject_note`), effacés si on rouvre. E-mail `return_rejected` : `{{reject_reason}}`, `{{reject_note}}` + bouton « Read our return conditions » (`button: 'return_conditions'` → `/returns#conditions`).
   - **Section Produits de l'accueil** : interrupteur « Afficher le lien en dessous (avec la flèche) » (`show_button`, défaut vrai).
   - **FAQ** en questions dépliables : sur la page `faq`, chaque `<h3>` (bouton « Titre » de l'éditeur) devient un `<details>` (`faqHtml()` dans `src/views/pages.js`). Texte réécrit (`seed/faq.mjs`, titre « FAQ »), appliqué en local et en ligne ; l'ancien texte est dans les sauvegardes de nuit.
   - **Recherche** : ligne discrète sous l'en-tête ; suggestions en petite fenêtre sombre (version « A » choisie par elle ; pleine largeur sur téléphone), reste de la page assombri (clic dessus = fermer), suggestions en direct (5 max, nom d'abord) via `GET /api/search?q=` (`RL_LOOSE`), flèches + Entrée, Échap / clic à côté pour fermer, lien « View all N results ».
   - **Délai de retour vérifié** (`returnDeadline()` dans `src/legal.js`) : 14 jours à partir de la **réception** = `delivered_at`, sinon `shipped_at` + `TRANSIT_DAYS` (7) ; pas encore expédiée = pas de limite. Prolongation des fêtes (Paramètres → carte « Délai de retour », réglages `return_ext_on/from/until`, par défaut activée : commandes dès le 30/11/2026 → jusqu'au 08/01/2027, comme la page Holiday Returns) : le plus long des deux s'applique. Délai dépassé : `/api/returns/lookup` renvoie `{ expired }` sans jeton et la page affiche un encadré qui explique (date de réception, dernier jour, contact si défaut) ; `createReturn` revérifie.
   - **Bandeau cookies qui clignotait** : le choix est aussi gardé dans un cookie `loco_consent=all|essential` (1 an, posé par `site.js`, recopié depuis l'ancien localStorage) ; si le cookie est présent, le serveur ne met plus le bandeau dans la page (`layout.js`), sauf aperçu de l'éditeur et page Cookie Policy (pour « Change my cookie settings »). Phrase de la Cookie Policy mise à jour (en ligne + `seed/legal-pages.mjs`).
   - **Filtres** (catégories / tri) dans la police du site (`--mono`, 400). **Pied de page** : titres en écriture normale mais un peu plus grands (18 px, 19 px sur ordinateur ; elle a refusé le gras + majuscules), liens un peu atténués. Police `public/fonts/roboto-mono-700.woff2` (latin) disponible.

23. **Livraison refaite, façon Shopify** (3 décembre 2026, elle trouvait l'ancienne page « brouillon ») — menu Réglages → **Livraison** (`/admin/shop/shipping`) :
   - Un seul réglage JSON **`shipping_profile`** : `{ packaging_g, zones: [{ id, name, countries: [codes], free_over_cents, rates: [{ id, name, days, min_g, max_g, price_cents }] }], service: '' }`. `cleanProfile()` le nettoie (un pays dans une seule zone, poids inversés remis dans l'ordre, lignes sans prix retirées).
   - Tant qu'il n'a jamais été enregistré, `shippingProfile()` le **déduit des anciens réglages** (`shipping_countries`, `shipping_rates`, `shipping_methods`, `packaging_weight_g`) : c'est le cas **en ligne** (zones France + Union européenne, « Standard shipping » à 0 €). À l'enregistrement, `shipping_countries` est aussi réécrit (pour les anciennes sauvegardes). Les anciens réglages ne servent plus sinon.
   - Page admin (construite en JS depuis le champ caché `shipping_profile`) : carte par zone (nom modifiable, pays en pastilles avec drapeau → fenêtre « Pays de la zone » rangée par région avec recherche, pays déjà pris grisés), **petit tableau** Nom vu par le client | Délai affiché | Poids de … à … g | Prix, « Ajouter une ligne », « Livraison offerte dès … € » ; « Ajouter une zone » ; poids de l'emballage ; **« Tester comme un client »** (pays + poids + panier → ce que voit le client, même calcul que le serveur) ; carte « Service d'expédition : aucun connecté ». Alertes : produits en ligne sans poids (si des lignes utilisent le poids), poids au-delà duquel plus aucune ligne ne convient.
   - Règles (`methodsFor`) : poids = articles + cadeaux + emballage ; poids vide = tous les colis ; une ligne convient si `min_g ≤ poids ≤ max_g` ; **lignes au même nom = un seul choix** (id = nom en minuscules, ex. `colissimo`, stable quand le poids change) ; triés du moins cher au plus cher ; gratuits si panier (après réduction) ≥ `free_over_cents` ou offre « livraison offerte ». Aucun choix = la commande est refusée (« We cannot ship… »). Mention douane selon la région du pays (`regionOf` : dom / europe / world). Pays proposés au paiement = pays des zones.
   - **Préparé pour une API d'expédition** (Boxtal, Sendcloud, Colissimo… `SHIPPING_SERVICES`) : `service` dans le profil, et `methodsFor()` est l'endroit où ajouter les prix du service (même format de sortie), le tableau restant en secours. Rien de branché.
   - **Stock séparé** : le seuil d'alerte de stock bas (`low_stock_threshold`) se règle maintenant dans Produits → **Stock rapide** (petit encadré, `POST /admin/stock/threshold`).
   - Le délai vide n'affiche plus « Delivery: . » au paiement (`site.js`).

24. **Boxtal relié (début, 3 décembre 2026)** : elle a créé son compte Boxtal et mis les Secrets **`BOXTAL_ACCESS_KEY`** et **`BOXTAL_SECRET_KEY`** dans Cloudflare (application « API v3 »). Pas encore d'adresse d'expéditeur ni de moyen de paiement dans Boxtal (volontaire, elle les mettra quand il faudra créer des étiquettes).
   - `src/boxtal.js` : jeton `POST https://api.boxtal.com/iam/account-app/token` (Basic accès:secret → `{ accessToken, expiresIn }`, gardé en mémoire), `checkBoxtal()`, `relayPoints()` = `GET /shipping/v3.2/parcel-point-by-network?countryIsoCode&postalCode&city&street&searchNetworks=MONR_NETWORK` (repli `GET /shipping/v3.1/parcel-point` filtré sur `MONR`), réponse `content[].parcelPoint` (P majuscule !) `{ code, name, location{number,street,postalCode,city,countryIsoCode,position{latitude,longitude}}, openingDays{MONDAY:[{openingTime,closingTime}]} }` + `distanceFromSearchLocation` (m). `BOXTAL_API_BASE` facultatif (bac à sable `https://api.boxtal.build`, ou faux Boxtal local pour les tests : mettre clés + `BOXTAL_API_BASE=http://127.0.0.1:8799` dans `.dev.vars`).
   - (La carte de test « Vérifier la connexion » a été remplacée par la page du point 25 ; `checkBoxtal()` et `relayPoints()` restent dans `src/boxtal.js` pour le paiement.)
   - Documentation : developer.boxtal.com est une application qui demande une connexion ; l'environnement cloud autorise maintenant `developer.boxtal.com` mais pas `api.boxtal.com` / `iam.boxtal.com` (le worker, lui, y accède). Détails de l'API tirés des clients publics github.com/cguillerminet/boxtal-sdk et github.com/ErnadoO/boxtal (codes d'offre `shippingOfferCode` propres au compte, visibles dans le portail développeur ; création d'étiquette `POST /shipping/v3.1/shipping-order`).
   - **Pas encore vérifié en ligne** : c'est elle qui clique sur « Vérifier la connexion » (Claude n'a pas le mot de passe admin). Suite : choix du point relais au paiement (étape 3 de la stratégie d'expédition).

25. **Page Livraison refaite autour des transporteurs** (3 décembre 2026, à sa demande : choisir les transporteurs directement, grille de prix à côté, garder ses propres tranches de poids, simple) :
   - Haut de page, carte **« Ton colis »** : code postal + ville de départ, poids et taille (cm) de l'emballage, badge « Boxtal relié ». Dans `shipping_profile` : `from_postal`, `from_city`, `packaging_g`, `box: { l, w, h }`.
   - Chaque zone (pays) contient des **modes de livraison** : badge Point relais / Domicile / Perso, nom vu par le client (anglais), délai affiché, petit tableau **Poids du colis (de… à… g) | Prix client**, « Ajouter une tranche de poids ». À droite, encadré **« Ce que ça te coûte »** : prix Boxtal TTC à 250 g, 500 g, 1 kg, 2 kg, 5 kg vers la ville type du pays (`REF_CITIES`, ex. Paris pour la France). « Ajouter un transporteur » ouvre la liste des offres Boxtal (point relais / domicile, mode de dépôt, prix 250 g, délai) à cocher + « Tarif personnalisé » (sans Boxtal). « Livraison offerte dès ». « Tester comme un client » replié en bas.
   - Stockage : toujours des lignes `rates` à plat ; les lignes d'un même nom = un mode, avec `carrier` (code d'offre Boxtal, ex. `MONR-CpourToi`, `POFR-ColissimoAccess`), `carrier_label`, `pickup`. `methodsFor()` renvoie aussi `carrier` et `pickup` (pour le futur choix du point relais).
   - **Devis Boxtal** : l'API v3 n'a pas de devis → API v1 XML `GET https://www.envoimoinscher.com/api/v1/cotation?colis_1.poids(kg)&colis_1.longueur/largeur/hauteur&code_contenu=30100&expediteur.*&destinataire.*`, mêmes clés en Basic (d'après github.com/ErnadoO/boxtal ; exemple de réponse réel dans ses tests `tests/Fixtures/quote.xml`). `parseQuote()` (expressions régulières, pas de DOMParser dans les Workers), offres « Retour » écartées, `quoteGrid()` = 5 devis en parallèle, gardés 6 h en mémoire. Route admin `GET /admin/shop/shipping/grid?to&pc&city&l&w&h`. `BOXTAL_V1_BASE` facultatif (faux Boxtal local).
   - Testé en local avec un faux Boxtal (le XML réel, prix modulés selon le poids). **Pas encore vu avec ses vraies clés** : si l'encadré affiche une erreur, c'est le premier endroit à regarder (format du code postal, `expediteur.type`, droits de l'application v3 sur l'API v1).
   - En ligne, ses zones ont encore les anciens modes « Standard shipping » (Perso, 0 €) : elle ajoute Mondial Relay avec « Ajouter un transporteur », met ses prix client, puis supprime l'ancien mode.

26. **Livraison, version 3 (celle qu'elle a demandée, 3 décembre 2026 — remplace la présentation du point 25)** : « la page est vide, je sélectionne le transporteur, ça m'ouvre une fenêtre avec des règles : nom, description, poids, prix, zone dans un menu déroulant, ni plus ni moins ».
   - Page `/admin/shop/shipping` : titre + bouton « Ajouter un transporteur » ; liste des transporteurs (logo, nom, description, zone, prix résumé), clic = fenêtre de modification. Vide = petit encart « Aucun transporteur ».
   - « Ajouter un transporteur » → tuiles avec logo (`CATALOG` dans `public/js/admin.js` : Mondial Relay point relais `MONR-CpourToi` / domicile `MONR-DomicileFrance`, Colissimo `POFR-ColissimoAccess` / `POFR-ColissimoExpert` / `POFR-ColissimoPickupStation`, Chronopost `CHRP-ChronoShoptoShop` / `CHRP-Chrono18`, Relais Colis `SOGP-RelaisColis`, UPS `UPSE-Standard`, Autre = tarif perso). Logos : `https://resource.boxtal.com/images/carriers/<code opérateur>.png` (non vérifié depuis l'environnement cloud), sinon pastille de couleur avec initiales.
   - Fenêtre : nom vu par le client (anglais), description (anglais, affichée au paiement), zone (menu déroulant + « Nouvelle zone… » + lien « Pays »), règles poids de… à… g → prix, « Ajouter une règle de poids ». À droite : « Ce que ça te coûte » (grille Boxtal TTC de la zone). Enregistrer / Supprimer enregistrent tout de suite (envoi du formulaire caché). Plus de délai affiché ni de « livraison offerte dès » dans l'écran (la livraison offerte passe par le menu Offres ; les anciennes valeurs restent dans les données).
   - Données : inchangées (`shipping_profile`, lignes `rates` à plat), + `description` par ligne. Un transporteur = les lignes d'un même nom dans une zone. Les zones sans transporteur restent (proposées dans le menu) mais ne livrent pas (`shippingCountries` ne compte que les zones qui ont des lignes).
   - **Adresse d'expédition** (code postal + ville) dans Réglages → Paramètres (`ship_from_postal`, `ship_from_city`) : sert aux grilles Boxtal (et plus tard aux étiquettes). La carte « Ton colis » et le poids d'emballage global ont disparu.
   - **Poids sur la fiche produit** (migration 0016, `products.ship_pack_g`, appliquée en local et en ligne) : « Poids du produit dans son emballage » (`weight_g`, ex. chaîne + pochette) et « Poids de l'emballage d'expédition » (`ship_pack_g`, carton / enveloppe + petits cadeaux). Poids du colis = somme des produits + l'emballage d'expédition **le plus lourd** du panier, compté une fois (`quoteCart` dans `src/promos.js`, commande manuelle `src/admin/manual.js`).
   - Correctif : le gestionnaire global « anti double clic » (`submit` dans `admin.js`) ignore maintenant les formulaires `method="dialog"` (sinon une fenêtre restait bloquée après un message d'erreur).
   - Elle a demandé de **ne pas toucher au site public** pour l'instant (le choix du point relais au paiement viendra après).
   - Encadré « Ce que ça te coûte » : menu « Vers » pour choisir le pays de la zone (par défaut France, sinon Belgique, Allemagne…, `PREF` dans `admin.js`) ; `REF_CITIES` couvre les 27 pays de l'UE + GB, CH, NO, US, CA (liste passée au navigateur par `data-ref`). Si l'offre exacte n'existe pas vers ce pays, on prend la même marque avec le même type (point relais / domicile), sinon message « ne livre pas … vers … avec Boxtal ». La zone « Union européenne » a 26 pays : la France est dans sa propre zone (un pays = une seule zone).
   - **Grille Boxtal vue en ligne avec ses vraies clés** (elle a eu « pas disponible vers Wien » pour Mondial Relay) : le devis v1 fonctionne donc avec ses clés.

27. **Pays desservis + prix automatique** (3 décembre 2026, à sa demande : l'UE est trop compliquée avec des prix fixes) :
   - **Pays desservis** : dans la fenêtre d'un transporteur Boxtal, au choix de la zone, le navigateur demande à Boxtal les offres vers chaque pays de la zone (`GET /admin/shop/shipping/offers?to=XX`, colis 250 g, 4 à la fois, gardées en mémoire de la page) ; les pays où l'offre n'existe pas (même code, sinon même marque + même type, `matchOffer`) sont décochés et grisés « non desservi ». Résumé « 6 pays sur 26 · 20 non desservis », liste repliable « Choisir les pays ». Pays sans ville de référence (`REF_CITIES`) = non vérifiables, laissés cochés. Ligne de tarif : `countries` (liste des pays desservis ; `[]` = toute la zone, seulement pour un tarif perso tout coché). `shippingCountries()` et `methodsFor()` en tiennent compte.
   - **Prix automatique** (choix « Mes prix par poids » / « Prix automatique (Boxtal) » dans la fenêtre) : lignes `auto: true`, `auto_minus_cents` (ce qu'elle prend à sa charge), `auto_round` (arrondi au x,90 € au-dessus, `autoPrice()` dans `src/boxtal.js`, recopié dans admin.js) ; une seule ligne avec `price_cents: 0` (inutilisé). **Pas de prix de secours** (elle l'a refusé : risque de perte sur un colis lourd) : sans réponse de Boxtal, le transporteur n'est pas proposé. Encadré des prix : colonnes « Te coûte | Client », + **moyenne sur les pays cochés** pour un colis jusqu'à 250 g (te coûte / client paie / du moins cher au plus cher), tirée des devis déjà faits pour vérifier les pays. Elle a choisi 1 € de prise en charge.
   - **Au paiement** : `methodsFor()` est maintenant **async** et reçoit `env` (via `quoteCart(..., { env })`, depuis `/api/quote` et `startCheckout`) ; pour une ligne auto, devis Boxtal (`quote()`, délai 6 s, poids arrondi aux 50 g au-dessus, ville de référence du pays, adresse d'expédition des Paramètres, gardé 6 h) → offre absente ou Boxtal injoignable = transporteur non proposé. `shippingFor()` supprimé (inutilisé). Rien de changé à l'affichage du site public.
   - Testé en local avec le faux Boxtal (Mondial Relay limité à FR/BE/LU/NL/ES/PT/DE) : Belgique 5,07 € − 0,50 € arrondi → 4,90 € ; Autriche : Mondial Relay absent ; Boxtal coupé → transporteur auto absent.

28. **Choix du point relais au paiement** (3 décembre 2026, elle a dit « fais ce qu'il faut, propre ») :
   - Migration **0017** (local + en ligne) : `orders.pickup_point` (JSON `{ code, name, address, postalCode, city, country }`) et `orders.shipping_carrier` (code d'offre Boxtal, pour les futures étiquettes).
   - `GET /api/pickup-points?method&country&postal&city` (`src/index.js`, `RL_MEDIUM`, gardé 1 h en mémoire) : retrouve la ligne de tarif (`rateFor()` dans `src/shipping.js`), réseau = opérateur du code d'offre (`MONR` → `MONR_NETWORK`, `relayPoints(..., { op })` dans `src/boxtal.js`). **Vérifié en ligne avec ses vraies clés** (vrais points Mondial Relay à Paris 11e et Bruxelles).
   - Paiement (`public/js/site.js`, `relayPicker()`) : si le mode choisi a `pickup`, bloc juste sous ce mode « Choose a pickup point » puis carte du point choisi + « Change ». Fenêtre `<dialog class="relay-dlg">` : code postal (pré-rempli depuis l'adresse) + ville, liste numérotée (distance, horaires du jour, semaine complète sur le point sélectionné), carte **Leaflet 1.9.4 hébergée chez nous** (`public/vendor/leaflet.js|css`, servis sur `/vendor/…`, chargés seulement à l'ouverture) avec tuiles OpenStreetMap passées en gris foncé (filtre CSS) et repères numérotés ; plein écran + onglets List / Map sur téléphone, liste à gauche + carte à droite sur ordinateur. « Use this pickup point ». Choix gardé dans `sessionStorage.loco_pickup` (par mode + pays). Sans point : message d'erreur au lieu d'envoyer.
   - Serveur : `startCheckout` exige un point si le mode est en point relais (`cleanPickup()` dans `src/orders.js` : champs courts, code `[A-Za-z0-9_-]`, même pays).
   - Affichage : fiche commande admin (« Point relais choisi » + code du point, puis « Adresse du client »), page de commande client (« Pickup point » + « Your details »), e-mails (`{{shipping_address}}` commence par « Pickup point: … » / « Point relais : … »). `pickupOf(order)` dans `src/shipping.js`. Pas encore dans l'export CSV.
   - **À lui signaler / à faire** : les tuiles de carte viennent d'OpenStreetMap (l'adresse IP du visiteur leur est envoyée quand la carte s'affiche) → ajouter une phrase dans la politique de confidentialité si elle le souhaite. Étape suivante : étiquettes Boxtal (bouton « Créer l'étiquette »), qui utilisera `shipping_carrier` + `pickup_point.code`.

## Où on en est (fin de la session du 3 décembre 2026)
- Tout ce qui est listé dans « Déjà fait » est **en ligne** sur le site de test, **enregistré sur GitHub** (branche `etape-1-site-public`), migrations 0001…0017 appliquées en local et en ligne. Rien en attente de déploiement.
- Dernières choses faites (3 décembre 2026) : icône d'écran d'accueil (21), retouches du soir (22 : refus de retour avec motif, FAQ, recherche, délai de retour, bandeau cookies, filtres, pied de page), **livraison refaite + stock séparé (23)**.
- Versions des fichiers : site.css v=23, site.js v=19, admin.css v=35, admin.js v=23, editor.js v=10, returns.js v=4.
- **Prochaine étape prévue : relier Brevo avec elle (point 20, « Reste à faire »)**, puis Postmark (partie B).
- **Expédition : elle passe à Boxtal + Mondial Relay et abandonne La Poste / Lettre suivie** — voir « Expédition : nouvelle stratégie » dans la feuille de route. Compte Boxtal créé et clés en place (point 24) ; prochaine étape : choix du point relais au paiement.
- **À faire de son côté** (lui rappeler si besoin, sans jamais lui demander les valeurs) :
  - vérifier la carte Sécurité (Réglages → Paramètres) : si « mot de passe trop court », remplacer le secret `ADMIN_PASSWORD` dans Cloudflare par une phrase de 12 caractères ou plus ;
  - activer la validation en deux étapes sur Cloudflare et GitHub ;
  - saisir ses vrais tarifs dans **Livraison** (en ligne : France + UE à 0 € pour l'instant), et les poids des produits si elle met des tarifs au poids ;
  - plus tard : identité vendeur pour les CGV (nom, statut, SIRET, adresse), version noire du logo si fond clair.
- Facultatif : créer le secret `SESSION_SECRET` en ligne (valeur aléatoire, saisie par elle dans Cloudflare). Pas obligatoire : les stats ont un sel de secours.

## Astuces de test (pour Claude)
- Connexion admin en local : mot de passe `test1234` (`.dev.vars`). En local l'IP vue est `127.0.0.1` : après 5 mauvais essais, débloquer avec `npx wrangler d1 execute DB --local --command "DELETE FROM login_attempts WHERE ip='127.0.0.1'"`.
- Les limites de requêtes (`RL_*`) se testent en local seulement (en ligne, l'IP de sortie de l'environnement cloud change à chaque requête).
- Ne pas laisser de données de test en ligne : un appel à `/api/hit` depuis l'environnement cloud crée une visite dans `stats_hits` / `stats_live` (à supprimer ensuite). Ne pas tester la connexion admin en ligne (remplit `login_attempts`).
- Le script de tests d'attaque (point 16) était dans le scratchpad et n'est pas gardé : le réécrire à partir de la liste du point 16 si besoin (un mode « en ligne » qui saute tout ce qui écrit en base).
- Avant d'écraser une page de texte (CGV, confidentialité, cookies) avec `seed/legal-pages.mjs`, comparer d'abord le texte en ligne avec la version du fichier (elle a pu le modifier dans l'éditeur). Générer le SQL avec node (pas de `grep` sur la sortie : le SQL fait plusieurs lignes). Les pages sont servies sur `/page/<slug>`.

## Feuille de route (la suite, dans l'ordre)
**A. « Mini Shopify » — déjà validé par elle, à faire :**
1. ~~Clients~~ — fait (voir point 8 ci-dessus).
2. ~~Prix barré, dupliquer un produit, stock rapide~~ — fait (voir points 12 et 14).
3. ~~Statistiques~~ — fait (voir point 15).
4. ~~Commande manuelle~~ — fait (voir point 18).
5. Retours éventuels sur l'éditeur visuel après ses essais.

**Expédition : nouvelle stratégie décidée le 3 décembre 2026 (à relire avant de toucher à la livraison) :**
- **Elle abandonne La Poste / Lettre suivie** : trop de galère (timbre acheté en ligne à la main, adresse, suivi recopié). Avant : Lettre suivie jusqu'à 100 g ≈ 3,47 €, le client payait 1,99 € et elle absorbait le reste.
- **Elle part sur Boxtal + Mondial Relay** (point relais à 500 m de chez elle). Boxtal = compte gratuit, sans abonnement ni contrat transporteur (Boxtal a ses propres contrats), paiement à l'étiquette, API. Tarif qu'elle a relevé : **Mondial Relay 1–250 g ≈ 3,04 € HT** (une chaîne + emballage ≈ 30 g). Si elle est en franchise de TVA (`vat_mode`), elle paie le TTC (≈ 3,65 €) : le lui rappeler pour ses calculs de marge. Elle veut garder un prix client bas (ex. 1,99 €) en absorbant une partie dans les marges.
- **Colissimo : plus tard** (« une autre organisation »). Via Boxtal, pas besoin de contrat Colissimo. À vérifier : si une étiquette Colissimo achetée via Boxtal permet le dépôt / l'enlèvement depuis sa boîte aux lettres (son argument pour Colissimo).
- Avancement : étape 1 faite (point 24). Étapes prévues :
  1. Elle crée son compte Boxtal et met sa clé API en Secret Cloudflare (jamais dans la conversation ; nom à choisir, ex. `BOXTAL_API_KEY` / `BOXTAL_API_SECRET` selon ce que Boxtal fournit). Vérifier la doc API Boxtal à jour à ce moment-là.
  2. Brancher Boxtal dans `src/shipping.js` (`service: 'boxtal'` dans `shipping_profile`, prix ajoutés dans `methodsFor()`, le tableau reste en secours) — ou plus simple : garder les prix du tableau (ce qu'elle facture) et n'utiliser l'API que pour les points relais et les étiquettes.
  3. **Choix du point relais au paiement** (Mondial Relay) : liste des points près du code postal via l'API Boxtal (+ carte gratuite facultative, OpenStreetMap/Leaflet), soignée sur téléphone ; point choisi enregistré dans la commande (nouvelle migration), affiché dans l'admin, la page de commande et les e-mails.
  4. Admin : bouton « Créer l'étiquette » (Boxtal) sur la commande → PDF à imprimer, numéro de suivi rempli automatiquement, e-mail « expédiée ». Remplacer le transporteur « La Poste — Lettre suivie » (`src/admin/views.js`, liens de suivi `src/admin/index.js` ~l. 268) par Mondial Relay (lien de suivi Mondial Relay) ; garder « Autre ».
  5. Retirer les mentions Lettre suivie restantes (exemple d'e-mail `src/email.js`, placeholder de la commande manuelle `src/admin/manual.js`, indice « tarif La Poste » de la zone France dans `src/shipping.js`), et mettre la FAQ / pages légales à jour si elles parlent de La Poste.
  6. Dans Réglages → Livraison, elle mettra une ligne « Mondial Relay » (prix qu'elle facture au client, tranches de poids si besoin).

**Poids et expédition (à traiter avec l'étape 4) :**
- Le poids saisi sur un produit = **le produit seul**, sans emballage d'expédition ni cadeau.
- L'**emballage d'expédition** et les **cadeaux de commande** sont gérés **à part**, et c'est déjà en partie fait dans **Postmark**.
- À faire au moment de la connexion à Postmark : calculer le poids total d'un colis = articles + emballage + cadeau(x), en reprenant ce qui existe déjà dans Postmark plutôt que de le refaire ici.

**B. Étape 4 — e-mails :**
- Prévoir aussi les e-mails de retour (accusé de réception RET-…, retour accepté avec l'adresse, remboursement fait).
- Connexion à son appli **Postmark** (PWA : https://github.com/Enzo445-tech/postmark — il faudra un accès en écriture).
- E-mails clients via **Brevo** (confirmation, expédition…), e-mail à la propriétaire à chaque commande, alerte stock bas.

**C. Étape 5 — mise en ligne réelle :**
1. Clé SumUp **live** (saisie par elle en Secret dans Cloudflare)
2. Vider `sumup_merchant_code` de test
3. `payment_test_mode` à 0
4. Supprimer les commandes de test (#100…) et remettre la numérotation à zéro : `DELETE FROM sqlite_sequence WHERE name = 'orders'` après suppression, pour que la première vraie commande soit **#100**
5. Bascule DNS de lococlothings.com vers le worker (menu Domaine de l'admin, point 13), puis Google Search Console : ajouter le domaine et envoyer `/sitemap.xml`
6. Fusionner `etape-1-site-public` dans `main`

**En attente :** réponse du support SumUp pour Apple Pay / Google Pay.

## À savoir
- Le logo actuel est blanc : sur un fond clair (ambiances Blanc/Crème), il faudra une version noire.
- Les anciennes pages admin Apparence, Menus, Diaporama et **Pages** existent encore (routes) mais ne sont plus dans le menu : l'éditeur visuel les remplace. Pages de texte : éditeur → « Toutes les pages » (créer : `POST /admin/editor/pages`, supprimer : `POST /admin/editor/page/:slug/delete`, sauf `CORE_PAGES` de `src/admin/shop.js` ; Holiday Returns est supprimable, page temporaire). Supprimer une page retire aussi ses liens du menu, du pied de page et du bandeau (publié + brouillon). Une nouvelle page est créée vide tout de suite ; son texte passe par le brouillon puis « Publier ».
