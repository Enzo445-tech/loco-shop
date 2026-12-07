// Admin : éditeur visuel du site (aperçu + panneau de réglages, brouillon puis « Publier »)
import { html, raw } from 'hono/html';
import { media } from '../views/layout.js';
import { cleanFooter, cleanHeader, footerMenu, DEFAULT_HEADER, safeHref } from '../menus.js';
import { cleanSections, cleanTheme, FONTS, fontFaces, getHomeSections, getTheme, SECTION_TYPES } from '../theme.js';
import { getSlides } from '../db.js';
import { sanitizeHtml, slugify } from './sanitize.js';
import { CORE_PAGES } from './shop.js';
import { icon, iconScript } from './views.js';
import { clean404, cleanClosed, get404, getClosed } from '../special.js';
import { cleanWelcome, getWelcome } from '../welcome.js';
import { cleanSeasons, getSeasons } from '../seasons.js';
import { BANNER_INTERVALS, bannerInterval, bannerMessages, cleanBannerMessages, DEFAULT_COOKIE_TEXT } from '../banner.js';

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const key = (k) => (typeof k === 'string' && /^[\w./-]{0,200}$/.test(k) ? k : '');
const https = (u) => (/^https:\/\//i.test(str(u, 300)) ? str(u, 300) : '');

// Réglages modifiables par l'éditeur, avec leur nettoyage
const CLEAN = {
  theme: (v) => JSON.stringify(cleanTheme(v)),
  home_sections: (v) => JSON.stringify(cleanSections(v) || []),
  menu_header: (v) => JSON.stringify(cleanHeader(v) || DEFAULT_HEADER),
  menu_footer: (v) => JSON.stringify(cleanFooter(v) || []),
  banner_enabled: (v) => (v ? '1' : '0'),
  banner_text: (v) => str(v, 200),
  banner_link_text: (v) => str(v, 40),
  banner_link: (v) => safeHref(v),
  banner_messages: (v) => JSON.stringify(cleanBannerMessages(v)),
  banner_interval: (v) => String(BANNER_INTERVALS.includes(Number(v)) ? Number(v) : 5),
  cookie_banner: (v) => (v ? '1' : '0'),
  cookie_text: (v) => str(v, 400),
  logo_key: key,
  favicon_key: key,
  footer_copyright: (v) => str(v, 80) || 'LOCO Clothings',
  footer_note: (v) => str(v, 160),
  instagram_url: https,
  tiktok_url: https,
  site_title: (v) => str(v, 80),
  seo_description: (v) => str(v, 300),
  page_404: (v) => JSON.stringify(clean404(v)),
  closed_page: (v) => JSON.stringify(cleanClosed(v)),
  shop_closed: (v) => (v ? '1' : '0'),
  welcome_popup: (v) => JSON.stringify(cleanWelcome(v)),
  seasonal_effects: (v) => JSON.stringify(cleanSeasons(v)),
};

async function loadDraft(db) {
  const r = await db.prepare("SELECT value FROM settings WHERE key = 'draft'").first();
  try { return JSON.parse(r?.value || '{}'); } catch { return {}; }
}
const saveDraft = (db, d) => db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('draft', ?)").bind(JSON.stringify(d)).run();

// État de départ de l'éditeur : réglages publiés + brouillon
function editorState(settings, draft, legacySlides) {
  const s = { ...settings, ...(draft.settings || {}) };
  let header = DEFAULT_HEADER;
  try { header = s.menu_header ? cleanHeader(JSON.parse(s.menu_header)) || DEFAULT_HEADER : DEFAULT_HEADER; } catch { /* défaut */ }
  return {
    theme: getTheme(s),
    home_sections: getHomeSections(s, legacySlides),
    menu_header: header,
    menu_footer: footerMenu(s),
    banner_enabled: s.banner_enabled === '1',
    banner_messages: bannerMessages(s), banner_interval: bannerInterval(s),
    cookie_banner: s.cookie_banner !== '0', cookie_text: s.cookie_text || DEFAULT_COOKIE_TEXT,
    logo_key: s.logo_key || '', favicon_key: s.favicon_key || '',
    footer_copyright: s.footer_copyright || 'LOCO Clothings', footer_note: s.footer_note || '',
    instagram_url: s.instagram_url || '', tiktok_url: s.tiktok_url || '',
    site_title: s.site_title || '', seo_description: s.seo_description || '',
    page_404: get404(s), closed_page: getClosed(s), shop_closed: s.shop_closed === '1',
    welcome_popup: getWelcome(s),
    seasonal_effects: getSeasons(s),
  };
}

const editorPage = ({ state, data, hasDraft }) => html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Éditeur du site · Admin LOCO</title>
<link rel="stylesheet" href="/admin-assets/admin.css?v=77">
<style>${raw(fontFaces(FONTS))}</style>
${iconScript}
<script src="/admin-assets/admin.js?v=39" defer></script>
<script src="/admin-assets/editor.js?v=29" defer></script>
</head>
<body class="editor-body">
  <header class="ed-top">
    <div class="ed-left">
      <a class="ed-quit" href="/admin" data-quit title="Quitter l'éditeur">${icon('back')}</a>
      <span class="ed-name">LOCO Clothings</span>
      <span class="ed-status" data-status>${hasDraft ? 'Non publié' : 'Publié'}</span>
    </div>
    <div class="ed-pages"><label class="ed-page">${icon('pages')}<select data-page-pick aria-label="Page à modifier"></select></label>
    <label class="ed-page ed-prod" data-product-wrap hidden>${icon('products')}<select data-product-pick aria-label="Produit affiché"></select></label></div>
    <div class="ed-right">
      <div class="ed-device" role="group" aria-label="Taille d'écran">
        <button type="button" class="on" data-device="desktop" title="Aperçu ordinateur" aria-label="Aperçu ordinateur">${icon('desktop')}</button>
        <button type="button" data-device="mobile" title="Aperçu téléphone" aria-label="Aperçu téléphone">${icon('mobile')}</button>
      </div>
      <button type="button" class="btn" data-discard title="Annuler les modifications" ${hasDraft ? '' : raw('disabled')}>Annuler<span class="ed-long"> les modifications</span></button>
      <button type="button" class="btn primary" data-publish ${hasDraft ? '' : raw('disabled')}>Publier</button>
    </div>
  </header>
  <div class="ed-main">
    <aside class="ed-panel" data-panel aria-label="Réglages"></aside>
    <div class="ed-stage" data-stage>
      <div class="ed-frame-wrap" data-frame-wrap><iframe title="Aperçu du site" data-frame src="/?_preview=1"></iframe></div>
    </div>
  </div>
  <script type="application/json" data-state>${raw(json(state))}</script>
  <script type="application/json" data-data>${raw(json(data))}</script>
</body></html>`;

export function editorRoutes(admin) {
  admin.get('/editor', async (c) => {
    const db = c.env.DB;
    const settings = c.get('settings') || {};
    const [draft, cats, pages, products, legacy] = await Promise.all([
      loadDraft(db),
      db.prepare('SELECT name, slug FROM categories ORDER BY position, id').all().then((r) => r.results),
      db.prepare('SELECT title, slug FROM pages ORDER BY title').all().then((r) => r.results),
      db.prepare('SELECT name, slug, active, (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY position, id LIMIT 1) img FROM products p ORDER BY name').all().then((r) => r.results),
      settings.home_sections ? [] : getSlides(db),
    ]);
    const pageHref = (slug) => (slug === 'cookie-policy' ? '/cookie-policy' : `/page/${slug}`);
    const data = {
      categories: cats,
      pages: pages.map((p) => ({ title: p.title, slug: p.slug, href: pageHref(p.slug), core: Boolean(CORE_PAGES[p.slug]) })),
      products: products.map((p) => ({ name: p.name, slug: p.slug, img: p.img ? media(p.img) : '', hidden: !p.active })),
      fonts: FONTS.map((f) => ({ id: f.id, name: f.name, family: f.family })),
      sectionTypes: SECTION_TYPES,
      media: '/media/',
    };
    return c.html(editorPage({ state: editorState(settings, draft, legacy), data, hasDraft: Boolean(draft.settings || draft.pages) }));
  });

  // Contenu d'une page de texte (brouillon compris)
  admin.get('/editor/page/:slug{[a-z0-9-]+}', async (c) => {
    const slug = c.req.param('slug');
    const p = await c.env.DB.prepare('SELECT slug, title, body_html FROM pages WHERE slug = ?').bind(slug).first();
    if (!p) return c.json({ error: 'not found' }, 404);
    const d = (await loadDraft(c.env.DB)).pages?.[slug];
    return c.json({ ...p, ...(d || {}) });
  });

  // Nouvelle page de texte : créée vide, elle n'apparaît dans aucun menu tant qu'on n'y ajoute pas de lien
  admin.post('/editor/pages', async (c) => {
    let body = {};
    try { body = await c.req.json(); } catch { /* vide */ }
    const title = str(body.title, 120);
    if (!title) return c.json({ error: 'Le titre est obligatoire.' }, 400);
    const db = c.env.DB;
    const base = slugify(title) || 'page';
    let slug = base;
    for (let n = 2; ['new', 'cookie-policy'].includes(slug) || await db.prepare('SELECT 1 FROM pages WHERE slug = ?').bind(slug).first(); n++) slug = `${base}-${n}`;
    await db.prepare("INSERT INTO pages (slug, title, body_html, updated_at) VALUES (?, ?, '<p></p>', datetime('now'))").bind(slug, title).run();
    return c.json({ title, slug, href: `/page/${slug}`, core: false });
  });

  // Retire tous les liens vers une page supprimée : menu du haut, pied de page, bandeau d'annonce
  // (sur le site publié et dans le brouillon), pour ne laisser aucun lien cassé
  const unlink = (s, href, onlyPresent) => {
    const out = {};
    const has = (k) => !onlyPresent || s[k] != null;
    if (has('menu_header')) {
      let items = DEFAULT_HEADER;
      try { if (s.menu_header) items = cleanHeader(JSON.parse(s.menu_header)) || DEFAULT_HEADER; } catch { /* défaut */ }
      const next = items.filter((i) => !(i.href === href && !i.children?.length && !i.auto_categories))
        .map((i) => ({ ...i, href: i.href === href ? '' : i.href, children: (i.children || []).filter((ch) => ch.href !== href) }));
      if (JSON.stringify(next) !== JSON.stringify(items)) out.menu_header = JSON.stringify(next);
    }
    if (has('menu_footer')) {
      const cols = footerMenu(s);
      const next = cols.map((col) => ({ ...col, links: col.links.filter((l) => l.href !== href) }));
      if (JSON.stringify(next) !== JSON.stringify(cols)) out.menu_footer = JSON.stringify(next);
    }
    if (has('banner_messages') || (!onlyPresent && s.banner_link)) {
      const msgs = bannerMessages(s);
      if (msgs.some((m) => m.link === href)) out.banner_messages = JSON.stringify(msgs.map((m) => (m.link === href ? { ...m, link: '', link_text: '' } : m)));
    }
    return out;
  };

  // Supprimer une page (sauf les pages indispensables : FAQ, CGV, confidentialité, cookies…)
  admin.post('/editor/page/:slug{[a-z0-9-]+}/delete', async (c) => {
    const slug = c.req.param('slug');
    if (CORE_PAGES[slug]) return c.json({ error: 'Cette page ne peut pas être supprimée.' }, 400);
    const db = c.env.DB;
    const href = `/page/${slug}`;
    const draft = await loadDraft(db);
    if (draft.pages?.[slug]) delete draft.pages[slug];
    if (draft.settings) Object.assign(draft.settings, unlink(draft.settings, href, true));
    if (draft.pages || draft.settings) await saveDraft(db, draft);
    const live = unlink(c.get('settings') || {}, href, false);
    await db.batch([
      db.prepare('DELETE FROM pages WHERE slug = ?').bind(slug),
      ...Object.entries(live).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v)),
    ]);
    return c.json({ ok: true, unlinked: Object.keys(live).length > 0 });
  });

  // Enregistre le brouillon (rien n'est visible des clients avant « Publier »)
  admin.post('/editor/draft', async (c) => {
    let body;
    try { body = await c.req.json(); } catch { return c.json({ error: 'invalid' }, 400); }
    const db = c.env.DB;
    const draft = await loadDraft(db);
    const settings = { ...(draft.settings || {}) };
    for (const [k, v] of Object.entries(body.settings || {})) if (CLEAN[k]) settings[k] = CLEAN[k](v);
    const pages = { ...(draft.pages || {}) };
    for (const [slug, p] of Object.entries(body.pages || {})) {
      if (/^[a-z0-9-]{1,80}$/.test(slug)) pages[slug] = { title: str(p.title, 120) || 'Page', body_html: sanitizeHtml(p.body_html) };
    }
    await saveDraft(db, { settings, pages });
    return c.json({ ok: true });
  });

  admin.post('/editor/publish', async (c) => {
    const db = c.env.DB;
    const draft = await loadDraft(db);
    const stmts = Object.entries(draft.settings || {}).filter(([k]) => CLEAN[k])
      .map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v));
    for (const [slug, p] of Object.entries(draft.pages || {})) {
      stmts.push(db.prepare("UPDATE pages SET title = ?, body_html = ?, updated_at = datetime('now') WHERE slug = ?").bind(p.title, p.body_html, slug));
    }
    stmts.push(db.prepare("DELETE FROM settings WHERE key = 'draft'"));
    await db.batch(stmts);
    return c.json({ ok: true });
  });

  admin.post('/editor/discard', async (c) => {
    await c.env.DB.prepare("DELETE FROM settings WHERE key = 'draft'").run();
    return c.json({ ok: true });
  });
}
