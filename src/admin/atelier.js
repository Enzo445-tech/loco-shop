// Atelier : création de stories Instagram (1080 × 1920) dans le style de LOCO Clothings.
// Les stories sont dessinées dans le navigateur (public/js/atelier.js) ; ici : liste, enregistrement, données produits.
import { html, raw } from 'hono/html';
import { icon, iconScript } from './views.js';
import { parseDims } from '../dimensions.js';

const TEMPLATES = [
  ['poster', 'Drop en affiche', 'Photo pleine page, date et numéro du drop'],
  ['ticker', 'Bandeaux new drop', 'Texte répété en biais, photo encadrée'],
  ['countdown', 'Compte à rebours', 'Grand compteur vertical, infos du drop'],
  ['soldout', 'Sold out', 'Deux rubans sur la photo'],
  ['starframe', 'Photo dans l\'étoile', 'La photo découpée dans la grande étoile'],
  ['anatomy', 'Anatomie', 'Les détails d\'un article, fléchés sur la photo'],
  ['white', 'Version blanche', 'Fond blanc, grand titre gras, photo fondue'],
  ['product', 'Produit', 'Photo, nom, taille et dimensions d\'un article'],
  ['shipping', 'Livraison', 'Nos transporteurs, Mondial Relay et Colissimo'],
  ['payment', 'Paiement', 'Paiement sécurisé avec Stripe'],
  ['europe', 'Europe', 'Le cercle d\'étoiles, livraison dans toute l\'UE'],
  ['timeline', 'Suivi de commande', 'Les étapes, de la commande au colis'],
  ['poll', 'Sondage', 'Moitié blanche, moitié noire : argent ou or ?'],
  ['manifesto', 'Manifeste', 'Très grands mots, plein et contour'],
  ['repost', 'Vos photos', 'Trois polaroïds, « tag us »'],
  ['free', 'Page vide', 'Une page à composer avec la galerie'],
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
const V = 5; // version de atelier.js / atelier.css

function listView(stories, sample) {
  return html`
  <div class="page-head"><div><h1>Atelier</h1><p class="sub">Tes stories Instagram, toujours dans le style de LOCO Clothings. Choisis un modèle, change les informations, télécharge l'image.</p></div></div>
  <section class="card">
    <h2>Nouvelle story</h2>
    <div class="at-tpls">
      ${TEMPLATES.map(([k, label, sub]) => html`<form method="post" action="/admin/atelier/new">
        <input type="hidden" name="tpl" value="${k}">
        <button type="submit" class="at-tpl"><canvas data-at-thumb data-tpl="${k}" width="270" height="480"></canvas><b>${label}</b><small>${sub}</small></button></form>`)}
    </div>
  </section>
  <section class="card">
    <h2>Mes stories</h2>
    ${stories.length ? html`<div class="at-list">
      ${stories.map((s) => html`<div class="at-item">
        <a href="/admin/atelier/${s.id}" class="at-open"><canvas data-at-thumb width="270" height="480"></canvas>
          <script type="application/json">${json(safeData(s.data))}</script></a>
        <div class="at-meta"><b>${s.title || 'Sans titre'}</b><small>${new Date(s.updated_at.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })}</small></div>
        <div class="at-acts">
          <form method="post" action="/admin/atelier/${s.id}/duplicate"><button class="btn small" type="submit" title="Dupliquer">${icon('copy')}Dupliquer</button></form>
          <form method="post" action="/admin/atelier/${s.id}/delete" data-confirm="Supprimer cette story ?"><button class="btn small icon danger" type="submit" title="Supprimer" aria-label="Supprimer">${icon('trash')}</button></form>
        </div>
      </div>`)}
    </div>` : html`<p class="hint">Aucune story pour l'instant. Choisis un modèle ci-dessus pour commencer.</p>`}
  </section>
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
