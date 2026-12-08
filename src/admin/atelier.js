// Atelier : création de stories Instagram (1080 × 1920) dans le style de LOCO Clothings.
// Les stories sont dessinées dans le navigateur (public/js/atelier.js) ; ici : liste, enregistrement, données produits.
import { html, raw } from 'hono/html';
import { icon, iconScript } from './views.js';
import { parseDims } from '../dimensions.js';

const TEMPLATES = [
  ['poster', 'Drop en affiche', 'Photo pleine page, date et numéro du drop', 'drops', 'photo'],
  ['ticker', 'Bandeaux new drop', 'Vidéo · le texte en biais défile, la photo apparaît', 'drops', 'typo'],
  ['countdown', 'Compte à rebours', 'Vidéo · le compteur défile seconde par seconde', 'drops', 'typo'],
  ['drop_day', 'Le jour du drop', 'Le jour en énorme, l\'heure en contour', 'drops', 'typo'],
  ['gone', 'Épuisé', 'Un merci après le drop, sans promo', 'drops', 'minimal'],
  ['v_drop', 'Drop animé', 'Vidéo · titre tapé à la machine, photo qui se dévoile', 'drops', 'photo'],
  ['soldout', 'Sold out', 'Deux rubans sur la photo', 'drops', 'photo'],
  ['starframe', 'Photo dans l\'étoile', 'La photo découpée dans la grande étoile', 'produit', 'photo'],
  ['anatomy', 'Anatomie', 'Les détails d\'un article, fléchés sur la photo', 'produit', 'photo'],
  ['white', 'Version blanche', 'Fond blanc, grand titre gras, photo fondue', 'produit', 'blanc'],
  ['v_reveal', 'Article dévoilé', 'Vidéo · photo qui zoome, nom, prix qui rebondit', 'produit', 'photo'],
  ['new_white', 'Nouveauté blanche', 'Fond blanc, nom en gras, photo en bas', 'produit', 'blanc'],
  ['lengths', 'Les longueurs', 'Les tailles d\'un article, dans la carte', 'produit', 'minimal'],
  ['product', 'Produit', 'Photo, nom, taille et dimensions d\'un article', 'produit', 'photo'],
  ['shipping', 'Livraison', 'Nos transporteurs, Mondial Relay et Colissimo', 'infos', 'minimal'],
  ['payment', 'Paiement', 'Paiement sécurisé avec Stripe', 'infos', 'minimal'],
  ['europe', 'Europe', 'Le cercle d\'étoiles, livraison dans toute l\'UE', 'infos', 'minimal'],
  ['timeline', 'Suivi de commande', 'Les étapes, de la commande au colis', 'infos', 'minimal'],
  ['returns_info', 'Retours', 'Grande question, les règles de retour', 'infos', 'minimal'],
  ['packed', 'Préparation', 'Préparé à la main, à Paris', 'infos', 'minimal'],
  ['care', 'Entretien', 'Les bons gestes pour un bijou', 'infos', 'minimal'],
  ['asked', 'Vous avez demandé', 'Une question de client, la réponse en gris', 'infos', 'typo'],
  ['poll', 'Sondage', 'Moitié blanche, moitié noire : argent ou or ?', 'communaute', 'blanc'],
  ['manifesto', 'Manifeste', 'Très grands mots, plein et contour', 'communaute', 'typo'],
  ['manifesto2', 'Manifeste II', 'Less noise. More silver.', 'communaute', 'typo'],
  ['thanks', 'Merci (blanc)', 'Fond blanc, un merci simple, l\'étoile noire', 'communaute', 'blanc'],
  ['repost', 'Vos photos', 'Trois polaroïds, « tag us »', 'communaute', 'photo'],
  ['magazine', 'Couverture magazine', 'Photo pleine page, LOCO en énorme, titre du numéro', 'drops', 'photo', 'post'],
  ['soldout2', 'Sold out', 'Deux rubans croisés sur la photo', 'drops', 'photo', 'post'],
  ['editorial', 'Éditorial blanc', 'Fond blanc, beaucoup d\'espace, nom et prix en bas', 'produit', 'blanc', 'post'],
  ['details', 'Détails fléchés', 'Photo pleine page, étiquettes reliées par un trait', 'produit', 'photo', 'post'],
  ['checker', 'Damier LOCO', 'Neuf cases : photos et lettres L-O-C-O', 'produit', 'photo', 'square'],
  ['starword', 'Étoile et mot répété', 'La photo dans l\'étoile, un mot en fond', 'produit', 'typo', 'square'],
  ['qa', 'Question / réponse', 'Une question de client, la réponse en énorme', 'infos', 'typo', 'post'],
  ['receipt', 'Ticket de caisse', 'Un ticket blanc avec des lignes pour rire', 'communaute', 'minimal', 'post'],
  ['daynight', 'Jour / nuit', 'Moitié blanche, moitié noire, photo ronde', 'communaute', 'blanc', 'square'],
  ['worn', 'Worn by you', 'Trois polaroïds penchés, photos de clients', 'communaute', 'photo', 'square'],
  ['hl_comm', 'À la une · Communauté', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_ship', 'À la une · Livraison', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_size', 'À la une · Dimensions', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_pay', 'À la une · Paiement', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_reviews', 'À la une · Avis', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_new', 'À la une · Nouveautés', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_faq', 'À la une · Questions', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['hl_returns', 'À la une · Retours', 'Couverture de story à la une, carrée, pictogramme en grand', 'une', 'minimal', 'square'],
  ['xmas_advent', 'Calendrier de l\'Avent', '24 cases, la case du jour en blanc', 'fetes', 'typo'],
  ['xmas_wrap', 'Paquet cadeau', 'La photo emballée avec un ruban et une étiquette', 'fetes', 'photo'],
  ['xmas_deadline', 'Dernier jour pour Noël', 'La date limite en très gros, dates par transporteur', 'fetes', 'typo'],
  ['hw_missing', 'Avis de disparition', 'Affiche « Missing » façon film d\'horreur', 'fetes', 'photo'],
  ['hw_specimen', 'Radiographie', 'Toile d\'araignée, étiquettes fléchées, chauves-souris', 'fetes', 'photo'],
  ['hw_trick', 'Trick or Treat', 'Deux cartes pour le sondage d\'Instagram', 'fetes', 'minimal'],
  ['xmas_snow', 'Neige de Noël', 'Vidéo · la neige tombe sur la photo', 'fetes', 'photo'],
  ['jul_fireworks', 'Feu d\'artifice', 'Vidéo · vrai feu d\'artifice bleu, blanc, rouge', 'fetes', 'photo'],
  ['jul_liberte', 'Liberté, égalité, silver', 'Le jeu de mots en très gros, trait tricolore', 'fetes', 'typo'],
  ['ny_receipt', 'Le ticket de l\'année', 'Les chiffres de ton année sur un ticket', 'fetes', 'minimal'],
  ['ny_countdown', 'Compte à rebours du nouvel an', 'Vidéo · 10, 9, 8… puis feu d\'artifice doré', 'fetes', 'typo'],
  ['bday_candle', 'Anniversaire LOCO Clothings', 'Le nombre d\'années en très grand, une flamme', 'fetes', 'typo'],
  ['black_friday', 'Black Friday tout en noir', 'Texte presque invisible, sans promo', 'fetes', 'minimal'],
  ['free', 'Page vide', 'Une page à composer avec la galerie', 'infos', 'minimal'],
];
// Photos d'exemple pour les modèles : la première photo des articles en ligne
async function samples(db) {
  const { results } = await db.prepare(`SELECT pi.image_key FROM products p JOIN product_images pi ON pi.product_id = p.id
    WHERE p.active = 1 AND pi.id = (SELECT id FROM product_images WHERE product_id = p.id ORDER BY position, id LIMIT 1)
    ORDER BY p.id DESC LIMIT 3`).all();
  return results.map((r) => r.image_key);
}
const samplesTag = (list) => html`<script type="application/json" data-at-samples>${json(list)}</script>`;
const TPL_KEYS = TEMPLATES.map((t) => t[0]);
const json = (x) => raw(JSON.stringify(x).replace(/</g, '\\u003c'));
const V = 22; // version de atelier.js / atelier.css

// Modèles animés (exportés en vidéo MP4), montrés aussi dans la rangée « Vidéos »
const VIDEO_TPLS = new Set(['countdown', 'v_drop', 'ticker', 'v_reveal', 'xmas_snow', 'jul_fireworks', 'ny_countdown']);
const GROUPS = [['all', 'Tous'], ['videos', 'Vidéos'], ['une', 'À la une'], ['drops', 'Drops'], ['produit', 'Produit'], ['infos', 'Infos boutique'], ['communaute', 'Communauté'], ['fetes', 'Fêtes']];
// « il y a 5 min », « hier à 18:02 », « 3 déc. »
function when(iso) {
  const d = new Date(iso.replace(' ', 'T') + 'Z'), diff = (Date.now() - d) / 60000;
  const day = (x) => x.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
  const hm = d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  if (diff < 1) return 'à l\'instant';
  if (diff < 60) return `il y a ${Math.floor(diff)} min`;
  if (day(d) === day(new Date())) return `aujourd'hui à ${hm}`;
  if (day(d) === day(new Date(Date.now() - 864e5))) return `hier à ${hm}`;
  return d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

const FORMATS = [
  ['story', 'Story', 'Instagram', 1920, 'mobile'],
  ['post', 'Publication 4:5', 'Instagram', 1350, 'image'],
  ['square', 'Publication carrée 1:1', 'Instagram', 1080, 'grid'],
];
const FMT_KEYS = FORMATS.map((f) => f[0]);
const fmtOf = (k) => FORMATS.find((f) => f[0] === k) || FORMATS[0];
const STYLES = [['photo', 'Photo'], ['typo', 'Typographie'], ['minimal', 'Minimal'], ['blanc', 'Fond blanc']];
const TAGS = { story: 'Story', post: 'Publication 4:5', square: 'Carré 1:1' };
const thumbH = (fmt) => Math.round(270 * fmtOf(fmt)[3] / 1080);

function listView(stories, sample) {
  const tpls = TEMPLATES.filter(([k]) => k !== 'free');
  const items = stories.map((s) => { const d = safeData(s.data); return { ...s, d, fmt: FMT_KEYS.includes(d.fmt) ? d.fmt : 'story' }; });
  // Raccourcis ronds sous la recherche, comme sur l'accueil de Canva
  const QUICK = [
    ['story', 'free', 'Story', 'mobile', 'q1'], ['post', 'free', 'Publication 4:5', 'image', 'q2'], ['square', 'free', 'Carré 1:1', 'grid', 'q3'],
    ['square', 'hl_comm', 'À la une', 'star', 'q4'],
  ];
  const tplCard = ([k, label, sub, g, st, fm = 'story']) => html`<form method="post" action="/admin/atelier/new" class="atl-tpl" data-name="${label.toLowerCase()} ${sub.toLowerCase()}" data-group="${g}" data-fmt="${fm}">
    <input type="hidden" name="tpl" value="${k}"><input type="hidden" name="fmt" value="${fm}">
    <button type="submit" title="${sub}"><span class="atl-shot f-${fm}"><canvas data-at-thumb data-tpl="${k}" data-fmt="${fm}" width="270" height="${thumbH(fm)}"></canvas>${VIDEO_TPLS.has(k) ? html`<i class="atl-vid">${icon('play')}Vidéo</i>` : ''}<i class="atl-use">Utiliser ce modèle</i></span>
      <span class="atl-n">${label.replace(/^À la une · /, '')}</span><span class="atl-tag">${TAGS[fm]}${VIDEO_TPLS.has(k) ? ' · vidéo' : ''}</span></button>
  </form>`;
  return html`
  <div class="atl" data-atl>
    <section class="atl-hero">
      <h1>Que veux-tu créer aujourd'hui ?</h1>
      <label class="atl-search">${icon('search')}<input type="search" placeholder="Rechercher dans tes designs et les modèles" data-atl-q aria-label="Rechercher"><kbd>/</kbd></label>
      <div class="atl-quick">
        ${QUICK.map(([fmt, tpl, label, ic, cls]) => html`<form method="post" action="/admin/atelier/new"><input type="hidden" name="tpl" value="${tpl}"><input type="hidden" name="fmt" value="${fmt}">
          <button type="submit"><i class="${cls}">${icon(ic)}</i><span>${label}</span></button></form>`)}
        <a href="#modeles" class="atl-qa"><i class="q5">${icon('pages')}</i><span>Modèles</span></a>
      </div>
    </section>

    ${items.length ? html`<section class="atl-sec" data-atl-mine-sec>
      <div class="atl-head"><h2>Designs récents</h2>
        <div class="atl-seg">${[['all', 'Tout'], ['story', 'Stories'], ['post', 'Publications'], ['square', 'Carrés']].map(([k, l], i) => html`<button type="button" class="${i ? '' : 'on'}" data-atl-mine="${k}">${l}</button>`)}</div></div>
      <div class="atl-grid">
        ${items.map((s, i) => html`<div class="atl-card${i >= 10 ? ' more' : ''}" data-name="${(s.title || 'Sans titre').toLowerCase()}" data-fmt="${s.fmt}">
          <a href="/admin/atelier/${s.id}" class="atl-cshot"><canvas data-at-thumb data-fmt="${s.fmt}" width="270" height="${thumbH(s.fmt)}"></canvas>
            <script type="application/json">${json(s.d)}</script></a>
          <div class="atl-cmeta">
            <a href="/admin/atelier/${s.id}"><b>${s.title || 'Sans titre'}</b></a>
            <small>${TAGS[s.fmt]} · ${when(s.updated_at)}</small>
          </div>
          <div class="atl-menu">
            <button type="button" class="atl-dots" data-atl-menu title="Plus d'actions" aria-label="Plus d'actions">${icon('more')}</button>
            <div class="atl-pop" hidden>
              <a href="/admin/atelier/${s.id}">${icon('edit')}Modifier</a>
              <form method="post" action="/admin/atelier/${s.id}/duplicate"><button type="submit">${icon('copy')}Dupliquer</button></form>
              <form method="post" action="/admin/atelier/${s.id}/delete" data-confirm="Supprimer ce design ?"><button type="submit" class="danger">${icon('trash')}Supprimer</button></form>
            </div>
          </div>
        </div>`)}
      </div>
      ${items.length > 10 ? html`<button type="button" class="atl-moreb" data-atl-more>Voir les ${items.length} designs</button>` : ''}
      <p class="atl-none" data-atl-none-st hidden>Aucun design ne correspond.</p>
    </section>` : ''}

    <section class="atl-sec" id="modeles">
      <div class="atl-head"><h2>Modèles</h2></div>
      <div class="atl-utabs" role="tablist">${GROUPS.map(([k, l], i) => html`<button type="button" class="${i ? '' : 'on'}" data-atl-tab="${k}">${l}</button>`)}</div>
      ${GROUPS.slice(1).map(([g, l]) => html`<div class="atl-row" data-atl-row="${g}">
        <div class="atl-rh"><b>${l}</b><button type="button" class="atl-all" data-atl-tab-go="${g}">Tout voir</button>
          <span class="atl-arrows"><button type="button" data-atl-scroll="-1" title="Précédents" aria-label="Précédents">${icon('left')}</button><button type="button" data-atl-scroll="1" title="Suivants" aria-label="Suivants">${icon('right')}</button></span></div>
        <div class="atl-strip">${tpls.filter((t) => (g === 'videos' ? VIDEO_TPLS.has(t[0]) : t[3] === g)).map(tplCard)}</div>
      </div>`)}
      <p class="atl-none" data-atl-none-tpl hidden>Aucun modèle ne correspond à ta recherche.</p>
    </section>
    ${items.length ? '' : html`<section class="atl-sec"><div class="atl-empty">${icon('atelier')}<b>Ton premier design t'attend</b><small>Choisis un format en haut ou un modèle : tout se modifie ensuite.</small></div></section>`}
  </div>
  ${samplesTag(sample)}
  <link rel="stylesheet" href="/admin-assets/atelier.css?v=${V}">
  <script src="/admin-assets/atelier.js?v=${V}" defer></script>`;
}

function editorPage(story, sample) {
  return html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow">
<title>${story.title || 'Story'} · Atelier · Admin LOCO</title>
<link rel="stylesheet" href="/admin-assets/admin.css?v=77">
<link rel="stylesheet" href="/admin-assets/atelier.css?v=${V}">
${iconScript}
<script src="/admin-assets/admin.js?v=39" defer></script>
<script src="/admin-assets/atelier.js?v=${V}" defer></script>
</head>
<body class="at-body">
  <header class="at-top">
    <a class="at-back" href="/admin/atelier" title="Retour à l'Atelier">${icon('back')}<span>Atelier</span></a>
    <span class="at-div"></span>
    <button type="button" class="at-ib" data-at-undo title="Annuler (⌘Z)">${icon('undo')}</button>
    <button type="button" class="at-ib" data-at-redo title="Rétablir (⇧⌘Z)">${icon('redo')}</button>
    <span class="at-state" data-at-state></span>
    <input class="at-title" data-at-title value="${story.title}" maxlength="80" placeholder="Nom de la story" aria-label="Nom de la story">
    <div class="at-top-r">
      <button type="button" class="at-dl" data-at-download>${icon('download')}Télécharger</button>
    </div>
  </header>
  <div class="at-main" data-at-editor data-id="${story.id}"></div>
  <script type="application/json" data-at-data>${json(safeData(story.data))}</script>
  ${samplesTag(sample)}
</body></html>`;
}

// Jamais modifié par elle : seulement { tpl, fmt } (créé par « Utiliser ce modèle »), ou enregistré avec pristine
const isPristine = (d) => d.pristine === true || (d.v === undefined && !d.fields && !d.els && !d.free && Object.keys(d).every((k) => k === 'tpl' || k === 'fmt'));
function safeData(s) {
  try { const d = JSON.parse(s || '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}

export function atelierRoutes(admin, page) {
  admin.get('/atelier', async (c) => {
    const db = c.env.DB;
    // Modèles ouverts puis quittés sans modification : jamais montrés, effacés après un jour
    await db.prepare(`DELETE FROM atelier_stories WHERE created_at < datetime('now', '-1 day') AND (json_extract(data, '$.pristine') = 1 OR (json_extract(data, '$.v') IS NULL AND json_extract(data, '$.fields') IS NULL AND json_extract(data, '$.els') IS NULL AND json_extract(data, '$.free') IS NULL AND json_extract(data, '$.touched') IS NULL))`).run().catch(() => {});
    const { results } = await db.prepare('SELECT id, title, data, updated_at FROM atelier_stories ORDER BY updated_at DESC, id DESC LIMIT 200').all();
    return page(c, { title: 'Atelier', active: 'atelier', body: listView(results.filter((s) => !isPristine(safeData(s.data))), await samples(db)) });
  });

  admin.post('/atelier/new', async (c) => {
    const f = await c.req.parseBody();
    const fmt = FMT_KEYS.includes(f.fmt) ? f.fmt : 'story';
    // Chaque modèle a son format ; Page vide va avec tous
    const row = TEMPLATES.find((t) => t[0] === f.tpl);
    const tpl = row && (f.tpl === 'free' || (row[5] || 'story') === fmt) ? f.tpl : 'free';
    const name = tpl === 'free' && fmt !== 'story' ? fmtOf(fmt)[1] : TEMPLATES.find((t) => t[0] === tpl)[1];
    const r = await c.env.DB.prepare('INSERT INTO atelier_stories (title, template, data) VALUES (?, ?, ?) RETURNING id')
      .bind(name, tpl, JSON.stringify({ tpl, fmt })).first();
    return c.redirect(`/admin/atelier/${r.id}`, 303);
  });

  admin.get('/atelier/products', async (c) => {
    const db = c.env.DB;
    const [p, im, v] = await db.batch([
      db.prepare('SELECT id, name, slug, dimensions, active FROM products ORDER BY active DESC, name'),
      db.prepare('SELECT product_id, image_key FROM product_images ORDER BY position, id'),
      db.prepare('SELECT product_id, size, color FROM variants ORDER BY position, id'),
    ]);
    const out = p.results.map((r) => ({
      id: r.id, name: r.name, slug: r.slug, hidden: !r.active, dims: parseDims(r.dimensions),
      images: im.results.filter((x) => x.product_id === r.id).map((x) => x.image_key),
      sizes: [...new Set(v.results.filter((x) => x.product_id === r.id).map((x) => [x.size, x.color].filter(Boolean).join(' · ')).filter(Boolean))],
    }));
    c.header('cache-control', 'no-store');
    return c.json(out);
  });

  // Images déjà importées dans l'Atelier (les plus récentes d'abord)
  admin.get('/atelier/uploads', async (c) => {
    const list = await c.env.MEDIA.list({ prefix: 'atelier/', limit: 500 });
    const keys = list.objects.sort((a, b) => new Date(b.uploaded) - new Date(a.uploaded)).slice(0, 120).map((o) => o.key);
    c.header('cache-control', 'no-store');
    return c.json(keys);
  });

  admin.get('/atelier/:id{[0-9]+}', async (c) => {
    const s = await c.env.DB.prepare('SELECT * FROM atelier_stories WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (!s) return c.redirect('/admin/atelier', 303);
    c.header('cache-control', 'no-store');
    return c.html(editorPage(s, await samples(c.env.DB)));
  });

  admin.post('/atelier/:id{[0-9]+}/save', async (c) => {
    let body;
    try { body = await c.req.json(); } catch { return c.json({ error: 'Données illisibles.' }, 400); }
    const data = JSON.stringify(body?.data || {});
    if (data.length > 200000) return c.json({ error: 'Story trop lourde.' }, 413);
    const tpl = TPL_KEYS.includes(body?.data?.tpl) ? body.data.tpl : 'free';
    const title = String(body?.title || '').trim().slice(0, 80);
    const r = await c.env.DB.prepare("UPDATE atelier_stories SET title = ?, template = ?, data = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(title, tpl, data, Number(c.req.param('id'))).run();
    if (!r.meta.changes) return c.json({ error: 'Story introuvable (supprimée ?).' }, 404);
    return c.json({ ok: true });
  });

  admin.post('/atelier/:id{[0-9]+}/duplicate', async (c) => {
    const s = await c.env.DB.prepare('SELECT * FROM atelier_stories WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (s) await c.env.DB.prepare('INSERT INTO atelier_stories (title, template, data) VALUES (?, ?, ?)').bind(`${s.title} (copie)`.slice(0, 80), s.template, s.data).run();
    return c.redirect('/admin/atelier?okt=' + encodeURIComponent('Création dupliquée.'), 303);
  });

  admin.post('/atelier/:id{[0-9]+}/delete', async (c) => {
    await c.env.DB.prepare('DELETE FROM atelier_stories WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/atelier?okt=' + encodeURIComponent('Story supprimée.'), 303);
  });
}
