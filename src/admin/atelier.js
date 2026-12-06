// Atelier : création de stories Instagram (1080 × 1920) dans le style de LOCO Clothings.
// Les stories sont dessinées dans le navigateur (public/js/atelier.js) ; ici : liste, enregistrement, données produits.
import { html, raw } from 'hono/html';
import { icon, iconScript } from './views.js';
import { parseDims } from '../dimensions.js';

const TEMPLATES = [
  ['poster', 'Drop en affiche', 'Photo pleine page, date et numéro du drop', 'drops'],
  ['ticker', 'Bandeaux new drop', 'Texte répété en biais, photo encadrée', 'drops'],
  ['countdown', 'Compte à rebours', 'Grand compteur vertical, infos du drop', 'drops'],
  ['soldout', 'Sold out', 'Deux rubans sur la photo', 'drops'],
  ['starframe', 'Photo dans l\'étoile', 'La photo découpée dans la grande étoile', 'produit'],
  ['anatomy', 'Anatomie', 'Les détails d\'un article, fléchés sur la photo', 'produit'],
  ['white', 'Version blanche', 'Fond blanc, grand titre gras, photo fondue', 'produit'],
  ['product', 'Produit', 'Photo, nom, taille et dimensions d\'un article', 'produit'],
  ['shipping', 'Livraison', 'Nos transporteurs, Mondial Relay et Colissimo', 'infos'],
  ['payment', 'Paiement', 'Paiement sécurisé avec Stripe', 'infos'],
  ['europe', 'Europe', 'Le cercle d\'étoiles, livraison dans toute l\'UE', 'infos'],
  ['timeline', 'Suivi de commande', 'Les étapes, de la commande au colis', 'infos'],
  ['poll', 'Sondage', 'Moitié blanche, moitié noire : argent ou or ?', 'communaute'],
  ['manifesto', 'Manifeste', 'Très grands mots, plein et contour', 'communaute'],
  ['repost', 'Vos photos', 'Trois polaroïds, « tag us »', 'communaute'],
  ['free', 'Page vide', 'Une page à composer avec la galerie', 'infos'],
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
const V = 6; // version de atelier.js / atelier.css

const GROUPS = [['all', 'Tous'], ['drops', 'Drops'], ['produit', 'Produit'], ['infos', 'Infos boutique'], ['communaute', 'Communauté']];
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

function listView(stories, sample) {
  const tpls = TEMPLATES.filter(([k]) => k !== 'free');
  return html`
  <div class="atl" data-atl>
    <section class="atl-hero">
      <h1>Quelle story créer aujourd'hui ?</h1>
      <label class="atl-search">${icon('search')}<input type="search" placeholder="Rechercher un modèle ou une story" data-atl-q aria-label="Rechercher"></label>
      <form method="post" action="/admin/atelier/new" class="atl-new"><input type="hidden" name="tpl" value="free"><button type="submit">${icon('plus')}Page vide</button></form>
    </section>

    <section class="atl-sec">
      <div class="atl-head">
        <h2>Modèles</h2>
        <div class="atl-tabs" role="tablist">${GROUPS.map(([k, l], i) => html`<button type="button" class="${i ? '' : 'on'}" data-atl-tab="${k}">${l}</button>`)}</div>
        <div class="atl-arrows"><button type="button" data-atl-scroll="-1" title="Précédents" aria-label="Précédents">${icon('left')}</button><button type="button" data-atl-scroll="1" title="Suivants" aria-label="Suivants">${icon('right')}</button></div>
      </div>
      <div class="atl-strip" data-atl-strip>
        <form method="post" action="/admin/atelier/new" class="atl-tpl" data-name="page vide" data-group="all">
          <input type="hidden" name="tpl" value="free">
          <button type="submit"><span class="atl-blank">${icon('plus')}<b>Page vide</b></span><span class="atl-n">Page vide</span></button>
        </form>
        ${tpls.map(([k, label, sub, g]) => html`<form method="post" action="/admin/atelier/new" class="atl-tpl" data-name="${label.toLowerCase()} ${sub.toLowerCase()}" data-group="${g}">
          <input type="hidden" name="tpl" value="${k}">
          <button type="submit" title="${sub}"><span class="atl-shot"><canvas data-at-thumb data-tpl="${k}" width="270" height="480"></canvas><i class="atl-use">Utiliser</i></span><span class="atl-n">${label}</span></button>
        </form>`)}
      </div>
      <p class="atl-none" data-atl-none-tpl hidden>Aucun modèle ne correspond.</p>
    </section>

    <section class="atl-sec">
      <div class="atl-head"><h2>Mes stories</h2>${stories.length ? html`<span class="atl-count">${stories.length}</span>` : ''}</div>
      ${stories.length ? html`<div class="atl-grid">
        ${stories.map((s) => html`<div class="atl-card" data-name="${(s.title || 'Sans titre').toLowerCase()}">
          <a href="/admin/atelier/${s.id}" class="atl-cshot"><canvas data-at-thumb width="270" height="480"></canvas>
            <script type="application/json">${json(safeData(s.data))}</script></a>
          <div class="atl-cmeta">
            <a href="/admin/atelier/${s.id}"><b>${s.title || 'Sans titre'}</b></a>
            <small>Modifiée ${when(s.updated_at)}</small>
          </div>
          <div class="atl-menu">
            <button type="button" class="atl-dots" data-atl-menu title="Plus d'actions" aria-label="Plus d'actions">${icon('more')}</button>
            <div class="atl-pop" hidden>
              <a href="/admin/atelier/${s.id}">${icon('edit')}Modifier</a>
              <form method="post" action="/admin/atelier/${s.id}/duplicate"><button type="submit">${icon('copy')}Dupliquer</button></form>
              <form method="post" action="/admin/atelier/${s.id}/delete" data-confirm="Supprimer cette story ?"><button type="submit" class="danger">${icon('trash')}Supprimer</button></form>
            </div>
          </div>
        </div>`)}
      </div>
      <p class="atl-none" data-atl-none-st hidden>Aucune story ne correspond.</p>` : html`<div class="atl-empty">${icon('atelier')}<b>Aucune story pour l'instant</b><small>Choisis un modèle ci-dessus pour commencer.</small></div>`}
    </section>
  </div>
  ${samplesTag(sample)}
  <link rel="stylesheet" href="/admin-assets/atelier.css?v=${V}">
  <script src="/admin-assets/atelier.js?v=${V}" defer></script>`;
}

function editorPage(story, sample) {
  return html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${story.title || 'Story'} · Atelier · Admin LOCO</title>
<link rel="stylesheet" href="/admin-assets/admin.css?v=73">
<link rel="stylesheet" href="/admin-assets/atelier.css?v=${V}">
${iconScript}
<script src="/admin-assets/admin.js?v=36" defer></script>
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

function safeData(s) {
  try { const d = JSON.parse(s || '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}

export function atelierRoutes(admin, page) {
  admin.get('/atelier', async (c) => {
    const { results } = await c.env.DB.prepare('SELECT id, title, data, updated_at FROM atelier_stories ORDER BY updated_at DESC, id DESC LIMIT 200').all();
    return page(c, { title: 'Atelier', active: 'atelier', body: listView(results, await samples(c.env.DB)) });
  });

  admin.post('/atelier/new', async (c) => {
    const f = await c.req.parseBody();
    const tpl = TPL_KEYS.includes(f.tpl) ? f.tpl : 'free';
    const name = TEMPLATES.find((t) => t[0] === tpl)[1];
    const r = await c.env.DB.prepare('INSERT INTO atelier_stories (title, template, data) VALUES (?, ?, ?) RETURNING id')
      .bind(name, tpl, JSON.stringify({ tpl })).first();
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
    return c.redirect('/admin/atelier?okt=' + encodeURIComponent('Story dupliquée.'), 303);
  });

  admin.post('/atelier/:id{[0-9]+}/delete', async (c) => {
    await c.env.DB.prepare('DELETE FROM atelier_stories WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/atelier?okt=' + encodeURIComponent('Story supprimée.'), 303);
  });
}
