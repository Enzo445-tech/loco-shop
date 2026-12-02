// Admin : éditeur des menus (haut de page et pied de page)
import { html, raw } from 'hono/html';
import { cleanFooter, cleanHeader, footerMenu, DEFAULT_HEADER } from '../menus.js';

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

const menusView = ({ header, footer, destinations, copyright }) => html`
  <form method="post" action="/admin/menus" data-menus>
    <header class="ph">
      <div><h1>Menus</h1><p class="muted">Le menu du haut du site et les colonnes du pied de page.</p></div>
      <div class="ph-actions"><a class="btn" href="/" target="_blank" rel="noopener">Voir le site</a><button class="btn primary" type="submit">Enregistrer</button></div>
    </header>
    <input type="hidden" name="header_json" value="${json(header)}" data-header-json>
    <input type="hidden" name="footer_json" value="${json(footer)}" data-footer-json>
    <script type="application/json" data-destinations>${raw(json(destinations))}</script>

    <section class="card">
      <h2>Menu du haut</h2>
      <p class="hint">Chaque élément est un lien. Ajoute un sous-menu pour en faire un menu déroulant (comme SHOP). Les flèches ↑ ↓ changent l'ordre.</p>
      <div class="menu-preview" aria-hidden="true" data-header-preview></div>
      <div class="menu-list" data-header-list></div>
      <button type="button" class="btn small" data-add-item>+ Ajouter un élément au menu</button>
    </section>

    <section class="card">
      <h2>Pied de page</h2>
      <p class="hint">Chaque colonne a un titre et une liste de liens. Les icônes Instagram / TikTok se règlent dans « Apparence ».</p>
      <div class="footer-cols" data-footer-list></div>
      <button type="button" class="btn small" data-add-col>+ Ajouter une colonne</button>
      <label class="fld copy-fld"><span>Texte du copyright (après « © ${new Date().getFullYear()} »)</span><input name="footer_copyright" value="${copyright}" maxlength="80"></label>
    </section>
    <p><button type="submit" name="reset" value="1" class="link" data-confirm-click="Remettre les menus d'origine ? Tes modifications seront perdues.">Remettre les menus d'origine</button></p>
  </form>`;

export function menuRoutes(admin, page) {
  admin.get('/menus', async (c) => {
    const db = c.env.DB;
    const s = c.get('settings') || {};
    const [cats, pages, products] = await Promise.all([
      db.prepare('SELECT name, slug FROM categories ORDER BY position, id').all(),
      db.prepare('SELECT title, slug FROM pages ORDER BY title').all(),
      db.prepare('SELECT name, slug FROM products ORDER BY name').all(),
    ]);
    const destinations = [
      { group: 'Pages principales', items: [['Accueil', '/'], ['Tous les produits', '/products'], ['Contact', '/contact'], ['Retours', '/returns'], ['Recherche', '/search']] },
      { group: 'Catégories', items: cats.results.map((x) => [x.name, `/category/${x.slug}`]) },
      { group: 'Pages', items: pages.results.map((x) => [x.title, x.slug === 'cookie-policy' ? '/cookie-policy' : `/page/${x.slug}`]) },
      { group: 'Produits', items: products.results.map((x) => [x.name, `/product/${x.slug}`]) },
    ];
    let header = DEFAULT_HEADER;
    try { header = s.menu_header ? cleanHeader(JSON.parse(s.menu_header)) || DEFAULT_HEADER : DEFAULT_HEADER; } catch { /* défaut */ }
    return page(c, {
      title: 'Menus', active: 'menus',
      body: menusView({ header, footer: footerMenu(s), destinations, copyright: s.footer_copyright || 'LOCO Clothings' }),
    });
  });

  admin.post('/menus', async (c) => {
    const f = await c.req.parseBody();
    const db = c.env.DB;
    if (f.reset) {
      await db.prepare("DELETE FROM settings WHERE key IN ('menu_header', 'menu_footer')").run();
      return c.redirect('/admin/menus?ok=settings', 303);
    }
    let header; let footer;
    try { header = cleanHeader(JSON.parse(String(f.header_json || ''))); footer = cleanFooter(JSON.parse(String(f.footer_json || ''))); } catch { /* invalide */ }
    if (!header || !footer) return c.redirect('/admin/menus?err=' + encodeURIComponent("Les menus n'ont pas pu être lus, réessaie."), 303);
    const copyright = String(f.footer_copyright || '').trim().slice(0, 80) || 'LOCO Clothings';
    await db.batch([
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('menu_header', ?)").bind(JSON.stringify(header)),
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('menu_footer', ?)").bind(JSON.stringify(footer)),
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('footer_copyright', ?)").bind(copyright),
    ]);
    return c.redirect('/admin/menus?ok=settings', 303);
  });
}

