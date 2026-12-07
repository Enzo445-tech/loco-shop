// Admin : produits, photos, variantes (tailles / couleurs / stock) et catégories
import { pingIndexNow } from '../seo.js';
import { html, raw } from 'hono/html';
import { media } from '../views/layout.js';
import { eur, icon } from './views.js';
import { isVatFree } from './shop.js';
import { frDate, htmlToText, isFuture, parisInputToUtc, sanitizeHtml, slugify, utcToParisInput } from './sanitize.js';
import { COMPARE_KINDS, cleanDims, guessKind, lengthCm, parseDims } from '../dimensions.js';

const euros = (cents) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ','));
const toCents = (v) => {
  const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Math.round(parseFloat(s) * 100);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
// TVA française : les prix du site sont TTC (TVA comprise)
const VAT_RATE = 20;
const vatOf = (cents) => (cents > 0 ? Math.round(cents - cents / (1 + VAT_RATE / 100)) : 0);
const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

// ---------- Vues ----------
const tabs = (active) => html`<nav class="tabs">
  <a href="/admin/products" class="${active === 'products' ? 'on' : ''}">Produits</a>
  <a href="/admin/stock" class="${active === 'stock' ? 'on' : ''}">Stock rapide</a>
  <a href="/admin/categories" class="${active === 'categories' ? 'on' : ''}">Catégories</a></nav>`;

const listView = ({ products, categories, q, cat, threshold }) => html`
  <header class="ph"><h1>Produits</h1><a class="btn primary" href="/admin/products/new">${icon('plus')}Ajouter un produit</a></header>
  ${tabs('products')}
  <form class="filters" method="get" action="/admin/products" data-autosubmit>
    <input type="search" name="q" value="${q}" placeholder="Rechercher un produit…" aria-label="Rechercher un produit">
    <select name="cat" aria-label="Catégorie"><option value="">Toutes les catégories</option>
      ${categories.map((c) => html`<option value="${c.id}" ${String(c.id) === cat ? raw('selected') : ''}>${c.name}</option>`)}
      <option value="none" ${cat === 'none' ? raw('selected') : ''}>Sans catégorie</option></select>
  </form>
  <section class="card flush">
    ${products.length ? html`<table class="tbl big">
      <thead><tr><th></th><th>Produit</th><th class="m-hide">Catégorie</th><th class="r m-hide">Prix</th><th class="r">Stock</th><th>Sur le site</th></tr></thead>
      <tbody>${products.map((p) => html`<tr data-href="/admin/products/${p.id}" class="${p.active ? '' : 'dim'}">
        <td class="thumb">${p.image_key ? html`<img src="${media(p.image_key)}" alt="" width="48" height="48" loading="lazy">` : html`<span class="noimg"></span>`}</td>
        <td><a href="/admin/products/${p.id}"><b>${p.name}</b></a>${p.featured ? html` <span class="badge b-yellow" title="Affiché sur l'accueil">${icon('star')}Accueil</span>` : ''}
          ${isFuture(p.publish_at) ? html` <span class="badge b-blue" title="Le produit apparaîtra tout seul à cette date">Visible le ${frDate(p.publish_at)}</span>` : ''}
          ${isFuture(p.sales_at) ? html` <span class="badge b-violet" title="Compte à rebours sur la page, boutons grisés">Ventes le ${frDate(p.sales_at)}</span>` : ''}
          <br><small class="muted">${p.variants} variante${p.variants > 1 ? 's' : ''}<span class="m-only"> · ${eur(p.price_cents)}</span></small></td>
        <td class="m-hide">${p.category_name || html`<span class="muted">—</span>`}</td>
        <td class="r m-hide">${p.compare_at_cents > p.price_cents ? html`<s class="muted">${eur(p.compare_at_cents)}</s> ` : ''}${eur(p.price_cents)}</td>
        <td class="r">${p.stock <= 0 ? html`<span class="badge b-red">Épuisé</span>` : p.stock <= threshold ? html`<span class="badge b-orange">${p.stock}</span>` : p.stock}</td>
        <td><form method="post" action="/admin/products/${p.id}/toggle"><button type="submit" class="switch ${p.active ? 'on' : ''}" title="${p.active ? 'En ligne — cliquer pour masquer' : 'Masqué — cliquer pour mettre en ligne'}"><i></i><span>${p.active ? 'En ligne' : 'Masqué'}</span></button></form></td>
      </tr>`)}</tbody></table>` : html`<p class="empty pad">Aucun produit. <a href="/admin/products/new">Créer le premier</a></p>`}
  </section>`;

const dimRow = (d = ['', '']) => html`<tr>
  <td class="dgrip" title="Glisser pour changer l'ordre" aria-hidden="true">${icon('grip')}</td>
  <td><input name="d_name" value="${d[0]}" placeholder="ex. Length" maxlength="40" aria-label="Nom"></td>
  <td><input name="d_value" value="${d[1]}" placeholder="ex. 50 cm" maxlength="60" aria-label="Dimension"></td>
  <td><button type="button" class="x" data-del-dim title="Supprimer la ligne" aria-label="Supprimer la ligne">${icon('x')}</button></td>
</tr>`;

const dimsCard = (p, categories) => {
  const dims = parseDims(p.dimensions);
  const rows = dims.length ? dims : [['', '']];
  const cat = categories.find((c) => c.id === p.category_id);
  const kind = p.compare_kind || guessKind(cat?.name);
  const on = Boolean(p.compare_on);
  return html`<section class="card">
    <h2>Dimensions</h2>
    <p class="hint">Affichées sur la fiche produit, dans un bloc « Size &amp; details ». Écris en anglais (le site est en anglais). Mets l'unité dans la dimension (ex. 50 cm, 4 mm, 18 g) : le client pourra passer en pouces. Tout vide = rien d'affiché.</p>
    <table class="dtbl"><thead><tr><th></th><th>Nom</th><th>Dimension</th><th></th></tr></thead>
      <tbody data-dims>${rows.map((d) => dimRow(d))}</tbody></table>
    <template data-dim-tpl>${dimRow()}</template>
    <button type="button" class="btn small" data-add-dim>${icon('plus')}Ajouter une ligne</button>
    <div class="dcmp">
      <label class="check"><input type="checkbox" name="compare_on" value="1" data-reveal="cmp-box" ${on ? raw('checked') : ''}> Proposer « Compare with yours »</label>
      <div id="cmp-box" ${on ? '' : raw('hidden')}>
        <p class="hint">Le client tape la longueur d'un bijou qu'il a déjà, et voit la différence avec celui-ci (ex. « 5 cm longer than yours. It will hang about 2.5 cm lower on your chest. »). Pour les bijoux et accessoires, pas pour les vêtements. Il faut une ligne <b>Length</b> avec une longueur (ex. 50 cm).</p>
        <label class="fld"><span>Type d'article</span><select name="compare_kind">
          ${COMPARE_KINDS.map(([k, fr]) => html`<option value="${k}" ${k === kind ? raw('selected') : ''}>${fr}</option>`)}</select></label>
        ${on && !lengthCm(dims) ? html`<p class="hint warn">Pas de ligne « Length » avec une longueur en cm, mm ou in : le comparateur n'apparaît pas sur le site.</p>` : ''}
      </div>
    </div>
  </section>`;
};

const variantRow = (v = {}) => html`<tr>
  <td><input type="hidden" name="v_id" value="${v.id || ''}"><input name="v_size" value="${v.size || ''}" placeholder="ex. M" maxlength="40" aria-label="Taille"></td>
  <td><input name="v_color" value="${v.color || ''}" placeholder="ex. Noir" maxlength="40" aria-label="Couleur"></td>
  <td><input name="v_sku" value="${v.sku || ''}" placeholder="ex. LOCO-TS-M" maxlength="60" aria-label="Référence"></td>
  <td><input name="v_price" value="${euros(v.price_cents)}" placeholder="prix normal" inputmode="decimal" aria-label="Prix spécial"></td>
  <td><input name="v_stock" value="${v.stock ?? 0}" type="number" min="0" max="99999" required aria-label="Stock" class="num"></td>
  <td><button type="button" class="x" data-del-row title="Supprimer cette variante" aria-label="Supprimer cette variante">${icon('trash')}</button></td>
</tr>`;

const editView = ({ p, categories, error, vatFree }) => {
  const isNew = !p.id;
  return html`
  <form method="post" action="/admin/products/${isNew ? 'new' : p.id}" class="pform" data-product-form>
  <header class="ph">
    <div><a class="back" href="/admin/products">${icon('back')}Produits</a><h1>${isNew ? 'Nouveau produit' : p.name}</h1></div>
    <div class="ph-actions">
      ${!isNew ? html`<button class="btn" type="submit" form="dup-product" title="Créer une copie de ce produit (masquée), pour en faire un nouveau">${icon('copy')}Dupliquer</button>` : ''}
      ${!isNew && p.active && !isFuture(p.publish_at) ? html`<a class="btn" href="/product/${p.slug}" target="_blank" rel="noopener">${icon('external')}Voir sur le site</a>` : ''}
      <button class="btn primary" type="submit">Enregistrer</button>
    </div>
  </header>
  ${error ? html`<div class="flash err">${error}</div>` : ''}
  <div class="cols wide">
    <div>
      <section class="card">
        <label class="fld"><span>Nom du produit</span><input name="name" value="${p.name || ''}" required maxlength="120" ${isNew ? raw('autofocus') : ''}></label>
        <div class="fld"><span>Description</span>
          <div class="rte">
            <div class="rte-bar" role="toolbar" aria-label="Mise en forme">
              <button type="button" data-cmd="bold" title="Gras"><b>G</b></button>
              <button type="button" data-cmd="italic" title="Italique"><i>I</i></button>
              <button type="button" data-cmd="formatBlock" data-val="h3" title="Petit titre">Titre</button>
              <button type="button" data-cmd="formatBlock" data-val="p" title="Texte normal">Texte</button>
              <button type="button" data-cmd="insertUnorderedList" title="Liste à puces" aria-label="Liste à puces">${icon('list')}</button>
              <button type="button" data-cmd="createLink" title="Lien" aria-label="Lien">${icon('link')}</button>
              <button type="button" data-cmd="removeFormat" title="Enlever la mise en forme" aria-label="Enlever la mise en forme">${icon('clear')}</button>
            </div>
            <div class="rte-body rich" contenteditable="true" data-rte="description_html">${raw(p.description_html || '<p></p>')}</div>
          </div>
          <input type="hidden" name="description_html" value="">
        </div>
      </section>

      <section class="card">
        <h2>Photos</h2>
        <p class="hint">La photo n° 1 est la photo principale (celle des listes de produits). Pour changer l'ordre : attrape une photo avec la souris et glisse-la à sa place, ou utilise les flèches sous chaque photo. L'étoile la met en premier. Pense à « Enregistrer ». Les photos sont réduites automatiquement avant l'envoi.</p>
        <input type="hidden" name="images" value="${JSON.stringify(p.images || [])}" data-images>
        <div class="photos" data-photos>
          ${(p.images || []).map((k) => html`<figure data-key="${k}"><img src="${media(k)}" alt=""><button type="button" class="x" data-del-photo aria-label="Retirer la photo">${icon('x')}</button></figure>`)}
          <label class="drop"><input type="file" accept="image/*" multiple data-upload="products"><span>${icon('upload')}<br>Ajouter des photos<br><small>ou glisse-les ici</small></span></label>
        </div>
      </section>

      <section class="card">
        <h2>Variantes et stock</h2>
        <p class="hint">Une ligne par taille et/ou couleur. Sans taille ni couleur, garde une seule ligne vide avec juste le stock. Le « prix spécial » est facultatif (sinon c'est le prix du produit).</p>
        <table class="tbl vtbl">
          <thead><tr><th>Taille</th><th>Couleur</th><th>Référence</th><th>Prix spécial (€)</th><th>Stock</th><th></th></tr></thead>
          <tbody data-variants>${(p.variants?.length ? p.variants : [{}]).map((v) => variantRow(v))}</tbody>
        </table>
        <template data-variant-tpl>${variantRow()}</template>
        <button type="button" class="btn small" data-add-row>${icon('plus')}Ajouter une variante</button>
      </section>
      ${dimsCard(p, categories)}
    </div>

    <div>
      <section class="card">
        <h2>Visibilité</h2>
        <label class="check"><input type="checkbox" name="active" value="1" ${p.active ?? 1 ? raw('checked') : ''}> En ligne (visible sur le site)</label>
        <label class="check"><input type="checkbox" name="featured" value="1" ${p.featured ? raw('checked') : ''}> Mis en avant sur l'accueil</label>
      </section>
      <section class="card">
        <h2>Programmer une sortie</h2>
        <label class="check"><input type="checkbox" name="publish_on" value="1" data-reveal="sched-pub" ${p.publish_at ? raw('checked') : ''}> Programmer la mise en ligne</label>
        <div class="sched" id="sched-pub" ${p.publish_at ? '' : raw('hidden')}>
          <input type="datetime-local" name="publish_at" value="${utcToParisInput(p.publish_at)}" aria-label="Date de mise en ligne">
          <p class="hint">Le produit reste caché jusqu'à cette date, puis apparaît tout seul sur le site.</p>
        </div>
        <label class="check"><input type="checkbox" name="sales_on" value="1" data-reveal="sched-sales" ${p.sales_at ? raw('checked') : ''}> Programmer l'ouverture des ventes</label>
        <div class="sched" id="sched-sales" ${p.sales_at ? '' : raw('hidden')}>
          <input type="datetime-local" name="sales_at" value="${utcToParisInput(p.sales_at)}" aria-label="Date d'ouverture des ventes">
          <p class="hint">Avant cette date, la page du produit affiche un compte à rebours (« Available in… ») et les boutons Buy now / Add to cart sont grisés. Ils s'activent tout seuls à l'heure dite.</p>
        </div>
        <p class="hint">Heures de Paris. « En ligne » doit rester coché.</p>
      </section>
      <section class="card">
        <h2>Prix et rangement</h2>
        <div class="grid2">
          <label class="fld"><span>Prix (€)</span><input name="price" value="${euros(p.price_cents)}" inputmode="decimal" required placeholder="ex. 14,00"></label>
          <label class="fld"><span>Prix barré (€)</span><input name="compare_at" value="${euros(p.compare_at_cents)}" inputmode="decimal" placeholder="facultatif"></label>
        </div>
        ${vatFree ? html`<div class="vat"><div><span>TVA non applicable (micro-entreprise, art. 293 B du CGI)</span></div></div>` : html`<div class="vat" data-vat="${VAT_RATE}">
          <div><span>Dont TVA (${VAT_RATE} %)</span><b data-vat-tax>${p.price_cents > 0 ? `${euros(vatOf(p.price_cents))} €` : '—'}</b></div>
          <div><span>Prix hors taxes</span><b data-vat-ht>${p.price_cents > 0 ? `${euros(p.price_cents - vatOf(p.price_cents))} €` : '—'}</b></div>
        </div>`}
        <p class="hint">Le prix barré est l'ancien prix, affiché barré à côté du prix (ex. <s>20,00 €</s> 14,00 €). Laisse vide s'il n'y a pas de promotion.</p>
        <label class="fld"><span>Catégorie</span><select name="category_id"><option value="">— Aucune —</option>
          ${categories.map((c) => html`<option value="${c.id}" ${c.id === p.category_id ? raw('selected') : ''}>${c.name}</option>`)}</select></label>
        <div class="grid2 weights">
          <label class="fld"><span>Poids du produit dans son emballage</span><span class="prefix suffix"><input name="weight_g" inputmode="numeric" value="${p.weight_g || ''}" placeholder="0"><em>g</em></span><small class="hint">Ex. la chaîne dans sa pochette.</small></label>
          <label class="fld"><span>Poids de l'emballage d'expédition</span><span class="prefix suffix"><input name="ship_pack_g" inputmode="numeric" value="${p.ship_pack_g || ''}" placeholder="0"><em>g</em></span><small class="hint">Carton ou enveloppe, avec les petits cadeaux.</small></label>
        </div>
        <p class="hint">Poids du colis = produits + l'emballage d'expédition le plus lourd du panier (compté une seule fois).</p>
      </section>
      <section class="card">
        <h2>Étiquette sur la photo</h2>
        <label class="check"><input type="checkbox" name="badge_on" value="1" data-reveal="badge-box" ${p.badge_on ?? 1 ? raw('checked') : ''}> Afficher une étiquette</label>
        <div id="badge-box" ${p.badge_on ?? 1 ? '' : raw('hidden')}>
          <label class="fld"><span>Texte de l'étiquette (anglais)</span><input name="badge_text" value="${p.badge_text || ''}" maxlength="20" placeholder="automatique : -30 %"></label>
          <p class="hint">Le petit bandeau en haut à gauche de la photo, dans les listes de produits. Exemples : NEW, LIMITED, SALE. Laisse vide pour afficher automatiquement la réduction (ex. -30%) quand il y a un prix barré. « Sold out » et « Available… » restent prioritaires.</p>
        </div>
      </section>
      <section class="card">
        <h2>Référencement Google</h2>
        <label class="fld"><span>Adresse de la page</span><div class="prefix"><em>/product/</em><input name="slug" value="${p.slug || ''}" placeholder="automatique" maxlength="80"></div></label>
        <label class="fld"><span>Description pour Google (facultatif)</span><textarea name="seo_description" rows="3" maxlength="300" placeholder="Sinon, le début de la description est utilisé.">${p.seo_description || ''}</textarea></label>
      </section>
      ${!isNew ? html`<button class="link danger" type="submit" form="del-product">Supprimer ce produit</button>` : ''}
    </div>
  </div>
  </form>
  ${!isNew ? html`<form id="dup-product" method="post" action="/admin/products/${p.id}/duplicate" data-confirm="Créer une copie de « ${p.name} » ? Les modifications non enregistrées de cette page ne seront pas copiées."></form>` : ''}
  ${!isNew ? html`<form id="del-product" method="post" action="/admin/products/${p.id}/delete" data-confirm="Supprimer définitivement « ${p.name} » ? (Pour le cacher seulement, décoche plutôt « En ligne ».)"></form>` : ''}`;
};

// Stock rapide : toutes les variantes de tous les produits, modifiables d'un coup, ou à la scanette
const stockView = ({ rows, threshold }) => {
  const total = rows.reduce((n, r) => n + Math.max(0, r.stock), 0);
  const out = rows.filter((r) => r.stock <= 0).length;
  const lowN = rows.filter((r) => r.stock > 0 && r.stock <= threshold).length;
  const coded = rows.filter((r) => r.barcode || r.sku).length;
  return html`
  <header class="ph"><h1>Produits</h1><a class="btn primary" href="/admin/products/new">${icon('plus')}Ajouter un produit</a></header>
  ${tabs('stock')}
  <section class="sk-hero card" data-sk-hero>
    <div class="sk-hero-ic">${icon('scan')}</div>
    <div class="sk-hero-txt">
      <h2>Scanner les articles</h2>
      <p>Clique sur « Scanner », puis scanne chaque article avec la scanette : le stock du bon article monte (ou descend) tout de suite, sans rien enregistrer.</p>
      ${coded < rows.length ? html`<p class="sk-hero-warn">${icon('info')}${rows.length - coded} variante${rows.length - coded > 1 ? 's n\'ont' : ' n\'a'} ni code-barres ni référence : elle${rows.length - coded > 1 ? 's ne peuvent' : ' ne peut'} pas être scannée${rows.length - coded > 1 ? 's' : ''}. <a href="/admin/postmark/barcodes">Créer les codes-barres</a></p>` : ''}
    </div>
    <button type="button" class="btn primary sk-go" data-sk-start>${icon('scan')}Scanner</button>
  </section>

  <section class="sk-panel card" data-sk-panel hidden aria-live="polite">
    <div class="sk-top">
      <div class="sk-status" data-sk-status><span class="sk-dot"></span><b>Prêt à scanner</b><small>Scanne un article…</small></div>
      <div class="sk-seg" role="group" aria-label="Que faire à chaque scan">
        <button type="button" class="on" data-sk-mode="1">${icon('plus')}Ajouter</button>
        <button type="button" data-sk-mode="-1">${icon('minus')}Retirer</button>
      </div>
      <div class="sk-qty" aria-label="Quantité par scan">
        <span>Par scan</span>
        <button type="button" class="iconbtn" data-sk-qty="-1" aria-label="Moins">${icon('minus')}</button>
        <b data-sk-n>1</b>
        <button type="button" class="iconbtn" data-sk-qty="1" aria-label="Plus">${icon('plus')}</button>
      </div>
      <button type="button" class="iconbtn sk-snd" data-sk-sound title="Son des scans" aria-label="Son des scans">${icon('volume')}</button>
      <button type="button" class="btn" data-sk-stop>${icon('check')}Terminer</button>
    </div>
    <form class="sk-field" data-sk-form autocomplete="off">
      ${icon('scan')}
      <input type="text" data-sk-input placeholder="Code-barres ou référence (la scanette l'écrit toute seule)" aria-label="Code-barres ou référence" spellcheck="false" autocapitalize="off">
      <button class="btn small" type="submit">Valider</button>
    </form>
    <div class="sk-sum" data-sk-sum hidden></div>
    <ol class="sk-feed" data-sk-feed></ol>
  </section>

  <div class="sk-kpis">
    <div><b>${rows.length}</b><span>variante${rows.length > 1 ? 's' : ''}</span></div>
    <div><b data-k="total">${total}</b><span>pièce${total > 1 ? 's' : ''} en stock</span></div>
    <div class="${lowN ? 'warn' : ''}" data-kw="low"><b data-k="low">${lowN}</b><span>stock bas</span></div>
    <div class="${out ? 'bad' : ''}" data-kw="out"><b data-k="out">${out}</b><span>épuisé${out > 1 ? 's' : ''}</span></div>
  </div>

  <div class="filters stock-filters">
    <input type="search" placeholder="Rechercher un produit, une taille, une référence, un code-barres…" aria-label="Rechercher" data-stock-search>
    <label class="check"><input type="checkbox" data-stock-low> Stock bas uniquement (${threshold} ou moins)</label>
  </div>
  <form method="post" action="/admin/stock" data-stock-form>
    <section class="card flush">
      ${rows.length ? html`<table class="tbl big stock-tbl">
        <thead><tr><th></th><th>Produit</th><th class="m-hide">Variante</th><th class="m-hide">Référence · code-barres</th><th class="r">Stock</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr data-stock-row data-id="${r.id}" data-text="${`${r.name} ${r.size} ${r.color} ${r.sku} ${r.barcode}`.toLowerCase()}" data-low="${r.stock <= threshold ? 1 : 0}" class="${r.active ? '' : 'dim'}">
          <td class="thumb">${r.image_key ? html`<img src="${media(r.image_key)}" alt="" width="40" height="40" loading="lazy">` : html`<span class="noimg"></span>`}</td>
          <td><a href="/admin/products/${r.product_id}"><b data-sk-name>${r.name}</b></a>${r.active ? '' : html` <span class="badge">Masqué</span>`}<small class="m-only muted">${[r.size, r.color].filter(Boolean).join(' / ') || 'Unique'}</small></td>
          <td class="m-hide" data-sk-var>${[r.size, r.color].filter(Boolean).join(' / ') || html`<span class="muted">Unique</span>`}</td>
          <td class="muted m-hide sk-codes">${r.sku || r.barcode ? html`${r.sku ? html`<span>${r.sku}</span>` : ''}${r.barcode ? html`<span class="sk-ean">${icon('scan')}${r.barcode}</span>` : ''}` : '—'}</td>
          <td class="r"><div class="stock-cell">
            <span data-sk-badge>${r.stock <= 0 ? html`<span class="badge b-red">Épuisé</span>` : r.stock <= threshold ? html`<span class="badge b-orange">Bas</span>` : ''}</span>
            <button type="button" class="iconbtn" data-step="-1" aria-label="Enlever 1" title="Enlever 1">${icon('minus')}</button>
            <input type="number" name="s_${r.id}" value="${r.stock}" min="0" max="99999" class="num" data-orig="${r.stock}" aria-label="Stock ${r.name} ${r.size} ${r.color}">
            <input type="hidden" name="o_${r.id}" value="${r.stock}">
            <button type="button" class="iconbtn" data-step="1" aria-label="Ajouter 1" title="Ajouter 1">${icon('plus')}</button>
          </div></td>
        </tr>`)}</tbody></table>
        <p class="empty pad" data-stock-empty hidden>Aucune variante ne correspond.</p>` : html`<p class="empty pad">Aucun produit pour l'instant.</p>`}
    </section>
    <div class="savebar"><span class="muted" data-stock-count></span><button class="btn primary" type="submit" data-stock-save disabled>Enregistrer</button></div>
  </form>
  <p class="hint sk-foot">Tu peux aussi changer les quantités à la main dans le tableau, puis « Enregistrer ». Si une commande arrive pendant ce temps, elle est bien prise en compte : seule la différence est appliquée.</p>
  <form method="post" action="/admin/stock/threshold" class="card stock-alert" data-threshold="${threshold}">
    <label for="lst">${icon('alert')}<b>Alerte de stock bas</b> : prévenir quand il reste</label>
    <input id="lst" name="low_stock_threshold" type="number" min="0" max="999" value="${threshold}" class="num">
    <span>article(s) ou moins</span>
    <button class="btn small" type="submit">Enregistrer</button>
    <small class="hint">Badge « Bas » ici et dans Produits, chiffre sur l'accueil, et e-mail d'alerte quand le seuil est franchi.</small>
  </form>`;
};

const categoriesView = ({ categories }) => html`
  <header class="ph"><h1>Produits</h1><a class="btn primary" href="/admin/products/new">${icon('plus')}Ajouter un produit</a></header>
  ${tabs('categories')}
  <p class="hint">Les catégories apparaissent dans le menu SHOP du site, dans cet ordre.</p>
  <section class="card flush">
    <table class="tbl big">
      <thead><tr><th>Ordre</th><th>Nom</th><th>Adresse</th><th class="r">Produits</th><th></th></tr></thead>
      <tbody>${categories.map((c, i) => html`<tr>
        <td class="order">
          <form method="post" action="/admin/categories/${c.id}/move"><input type="hidden" name="dir" value="up"><button class="iconbtn" ${i === 0 ? raw('disabled') : ''} aria-label="Monter" title="Monter">${icon('up')}</button></form>
          <form method="post" action="/admin/categories/${c.id}/move"><input type="hidden" name="dir" value="down"><button class="iconbtn" ${i === categories.length - 1 ? raw('disabled') : ''} aria-label="Descendre" title="Descendre">${icon('down')}</button></form></td>
        <td><form method="post" action="/admin/categories/${c.id}" class="row-form tight"><input name="name" value="${c.name}" required maxlength="60" aria-label="Nom"><button class="btn small" type="submit">Renommer</button></form></td>
        <td><a href="/category/${c.slug}" target="_blank" rel="noopener" class="muted">/category/${c.slug}</a></td>
        <td class="r"><a href="/admin/products?cat=${c.id}">${c.count}</a></td>
        <td class="r"><form method="post" action="/admin/categories/${c.id}/delete" data-confirm="Supprimer la catégorie « ${c.name} » ? Ses produits restent, mais sans catégorie."><button class="link danger" type="submit">Supprimer</button></form></td>
      </tr>`)}</tbody>
    </table>
    <form method="post" action="/admin/categories/new" class="row-form pad"><input name="name" required maxlength="60" placeholder="Nouvelle catégorie (ex. RINGS)" aria-label="Nouvelle catégorie"><button class="btn primary" type="submit">Ajouter</button></form>
  </section>`;

// ---------- Données ----------
async function uniqueSlug(db, table, base, exceptId = 0) {
  let slug = base;
  for (let n = 2; await db.prepare(`SELECT 1 FROM ${table} WHERE slug = ? AND id != ?`).bind(slug, exceptId).first(); n++) slug = `${base}-${n}`;
  return slug;
}

async function loadProduct(db, id) {
  const p = await db.prepare('SELECT * FROM products WHERE id = ?').bind(Number(id) || 0).first();
  if (!p) return null;
  const [imgs, vars] = await db.batch([
    db.prepare('SELECT image_key FROM product_images WHERE product_id = ? ORDER BY position, id').bind(p.id),
    db.prepare('SELECT * FROM variants WHERE product_id = ? ORDER BY position, id').bind(p.id),
  ]);
  p.images = imgs.results.map((r) => r.image_key);
  p.variants = vars.results;
  return p;
}

// Supprime du stockage les photos qui ne servent plus nulle part (les commandes passées gardent les leurs)
async function cleanupMedia(env, keys) {
  for (const k of keys) {
    if (!k.startsWith('products/')) continue;
    const used = await env.DB.prepare(`SELECT (SELECT count(*) FROM product_images WHERE image_key = ?1) + (SELECT count(*) FROM order_items WHERE image_key = ?1) n`).bind(k).first();
    if (!used?.n) await env.MEDIA.delete(k);
  }
}

function readForm(f) {
  const v = {
    name: String(f.name || '').trim().slice(0, 120),
    description_html: sanitizeHtml(f.description_html),
    seo_description: String(f.seo_description || '').trim().slice(0, 300),
    price_cents: toCents(f.price),
    compare_at_cents: toCents(f.compare_at),
    badge_on: f.badge_on ? 1 : 0,
    badge_text: String(f.badge_text || '').trim().slice(0, 20),
    category_id: Number(f.category_id) || null,
    weight_g: Math.max(0, Math.min(30000, parseInt(f.weight_g, 10) || 0)),
    ship_pack_g: Math.max(0, Math.min(30000, parseInt(f.ship_pack_g, 10) || 0)),
    active: f.active ? 1 : 0,
    featured: f.featured ? 1 : 0,
    slug: slugify(f.slug || f.name),
    dimensions: JSON.stringify(cleanDims(arr(f.d_name), arr(f.d_value))),
    compare_on: f.compare_on ? 1 : 0,
    compare_kind: COMPARE_KINDS.some(([k]) => k === f.compare_kind) ? f.compare_kind : 'other',
    publish_at: f.publish_on ? parisInputToUtc(f.publish_at) : null,
    sales_at: f.sales_on ? parisInputToUtc(f.sales_at) : null,
    _publish_bad: Boolean(f.publish_on) && !parisInputToUtc(f.publish_at),
    _sales_bad: Boolean(f.sales_on) && !parisInputToUtc(f.sales_at),
  };
  let images = [];
  try { images = JSON.parse(f.images || '[]'); } catch { /* vide */ }
  v.images = (Array.isArray(images) ? images : []).filter((k) => typeof k === 'string' && /^products\/[\w.-]+$/.test(k)).slice(0, 20);
  const ids = arr(f.v_id); const sizes = arr(f.v_size); const colors = arr(f.v_color); const skus = arr(f.v_sku); const prices = arr(f.v_price); const stocks = arr(f.v_stock);
  v.variants = sizes.map((_, i) => ({
    id: Number(ids[i]) || null,
    size: String(sizes[i] || '').trim().slice(0, 40),
    color: String(colors[i] || '').trim().slice(0, 40),
    sku: String(skus[i] || '').trim().slice(0, 60),
    price_cents: toCents(prices[i]),
    stock: Math.max(0, Math.min(99999, parseInt(stocks[i], 10) || 0)),
  })).slice(0, 100);
  return v;
}

function validate(v) {
  if (!v.name) return 'Le nom est obligatoire.';
  if (v.price_cents == null || Number.isNaN(v.price_cents)) return 'Le prix est invalide (ex. 14,00).';
  if (Number.isNaN(v.compare_at_cents)) return 'Le prix barré est invalide (ex. 20,00), ou laisse-le vide.';
  if (v.compare_at_cents != null && v.compare_at_cents <= v.price_cents) return 'Le prix barré doit être plus élevé que le prix (c\'est l\'ancien prix). Sinon, laisse-le vide.';
  if (v.variants.some((x) => Number.isNaN(x.price_cents))) return 'Un prix spécial de variante est invalide.';
  if (v._publish_bad) return 'Choisis la date et l\'heure de mise en ligne (ou décoche la case).';
  if (v._sales_bad) return 'Choisis la date et l\'heure d\'ouverture des ventes (ou décoche la case).';
  if (v.publish_at && v.sales_at && v.sales_at < v.publish_at) return 'Les ventes ne peuvent pas ouvrir avant la mise en ligne du produit.';
  if (!v.variants.length) return 'Il faut au moins une variante (une ligne avec le stock).';
  const seen = new Set();
  for (const x of v.variants) {
    const k = `${x.size.toLowerCase()}|${x.color.toLowerCase()}`;
    if (seen.has(k)) return `La variante « ${[x.size, x.color].filter(Boolean).join(' / ') || 'sans taille'} » est en double.`;
    seen.add(k);
  }
  return null;
}

// ---------- Routes ----------
export function productRoutes(admin, page) {
  admin.get('/products', async (c) => {
    const db = c.env.DB;
    const q = (c.req.query('q') || '').trim().slice(0, 100);
    const cat = c.req.query('cat') || '';
    const where = ['1=1']; const binds = [];
    if (q) { where.push('(p.name LIKE ? OR EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND v.sku LIKE ?))'); binds.push(`%${q}%`, `%${q}%`); }
    if (cat === 'none') where.push('p.category_id IS NULL');
    else if (cat) { where.push('p.category_id = ?'); binds.push(Number(cat) || 0); }
    const [{ results: products }, categories] = await Promise.all([
      db.prepare(`SELECT p.*, c.name category_name,
          (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) image_key,
          (SELECT coalesce(sum(stock), 0) FROM variants v WHERE v.product_id = p.id) stock,
          (SELECT count(*) FROM variants v WHERE v.product_id = p.id) variants
        FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${where.join(' AND ')}
        ORDER BY p.active DESC, p.created_at DESC, p.id DESC`).bind(...binds).all(),
      db.prepare('SELECT * FROM categories ORDER BY position, id').all().then((r) => r.results),
    ]);
    const threshold = parseInt((c.get('settings') || {}).low_stock_threshold || '3', 10) || 0;
    return page(c, { title: 'Produits', active: 'products', body: listView({ products, categories, q, cat, threshold }) });
  });

  admin.get('/stock', async (c) => {
    const { results: rows } = await c.env.DB.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.sku, coalesce(v.barcode, '') barcode, v.stock, p.name, p.active,
        (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) image_key
      FROM variants v JOIN products p ON p.id = v.product_id
      ORDER BY p.active DESC, p.name COLLATE NOCASE, v.position, v.id`).all();
    const threshold = parseInt((c.get('settings') || {}).low_stock_threshold || '3', 10) || 0;
    return page(c, { title: 'Stock rapide', active: 'products', body: stockView({ rows, threshold }) });
  });

  // Applique seulement la différence tapée (nouveau − ancien) : une vente faite entre-temps n'est pas effacée
  admin.post('/stock', async (c) => {
    const db = c.env.DB;
    const f = await c.req.parseBody();
    const stmts = [];
    for (const [k, v] of Object.entries(f)) {
      const m = k.match(/^s_(\d+)$/);
      if (!m) continue;
      const now = parseInt(v, 10); const before = parseInt(f[`o_${m[1]}`], 10);
      if (!Number.isFinite(now) || !Number.isFinite(before) || now === before) continue;
      const delta = Math.max(-99999, Math.min(99999, Math.max(0, Math.min(99999, now)) - before));
      stmts.push(db.prepare('UPDATE variants SET stock = MIN(99999, MAX(0, stock + ?)) WHERE id = ?').bind(delta, Number(m[1])));
    }
    if (stmts.length) await db.batch(stmts.slice(0, 2000));
    return c.redirect(`/admin/stock?ok=${stmts.length ? 'stock' : 'nochange'}`, 303);
  });

  // Scanette : un scan = le stock de l'article change tout de suite (différence appliquée, jamais en dessous de 0)
  admin.post('/stock/scan', async (c) => {
    const db = c.env.DB;
    let b = {};
    try { b = await c.req.json(); } catch { return c.json({ error: 'Demande illisible.' }, 400); }
    const delta = Math.max(-999, Math.min(999, parseInt(b.delta, 10) || 0));
    if (!delta) return c.json({ error: 'Quantité invalide.' }, 400);
    let v = null;
    const cols = `v.id, v.size, v.color, v.sku, coalesce(v.barcode, '') barcode, v.stock, p.name`;
    if (b.id) v = await db.prepare(`SELECT ${cols} FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`).bind(parseInt(b.id, 10) || 0).first();
    else {
      const code = String(b.code || '').trim().slice(0, 64);
      if (!code) return c.json({ error: 'Code vide.' }, 400);
      v = await db.prepare(`SELECT ${cols} FROM variants v JOIN products p ON p.id = v.product_id
        WHERE v.barcode = ?1 OR (v.sku <> '' AND lower(v.sku) = lower(?1))
        ORDER BY (v.barcode = ?1) DESC, p.active DESC, v.id LIMIT 1`).bind(code).first();
      if (!v) return c.json({ unknown: true, code }, 404);
    }
    if (!v) return c.json({ error: 'Article introuvable.' }, 404);
    const row = await db.prepare('UPDATE variants SET stock = MIN(99999, MAX(0, stock + ?)) WHERE id = ? RETURNING stock').bind(delta, v.id).first();
    return c.json({ id: v.id, name: v.name, variant: [v.size, v.color].filter(Boolean).join(' / '), before: v.stock, stock: row.stock, applied: row.stock - v.stock });
  });

  admin.post('/stock/threshold', async (c) => {
    const f = await c.req.parseBody();
    const n = Math.max(0, Math.min(999, parseInt(f.low_stock_threshold, 10) || 0));
    await c.env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('low_stock_threshold', String(n)).run();
    return c.redirect('/admin/stock?ok=settings', 303);
  });

  const categoriesOf = (db) => db.prepare('SELECT * FROM categories ORDER BY position, id').all().then((r) => r.results);

  admin.get('/products/new', async (c) => page(c, {
    title: 'Nouveau produit', active: 'products',
    body: editView({ p: { active: 1, images: [], variants: [] }, categories: await categoriesOf(c.env.DB), vatFree: isVatFree(c.get('settings')) }),
  }));

  admin.get('/products/:id{[0-9]+}', async (c) => {
    const p = await loadProduct(c.env.DB, c.req.param('id'));
    if (!p) return c.redirect('/admin/products', 303);
    return page(c, { title: p.name, active: 'products', body: editView({ p, categories: await categoriesOf(c.env.DB), vatFree: isVatFree(c.get('settings')) }) });
  });

  admin.post('/products/:id{(?:[0-9]+|new)}', async (c) => {
    const db = c.env.DB;
    const isNew = c.req.param('id') === 'new';
    const old = isNew ? null : await loadProduct(db, c.req.param('id'));
    if (!isNew && !old) return c.redirect('/admin/products', 303);
    const v = readForm(await c.req.parseBody({ all: true }));
    const error = validate(v);
    if (error) {
      return page(c, { title: v.name || 'Produit', active: 'products', status: 400,
        body: editView({ p: { ...old, ...v, id: old?.id, slug: old?.slug || v.slug }, categories: await categoriesOf(db), error, vatFree: isVatFree(c.get('settings')) }) });
    }
    if (!v.seo_description) v.seo_description = htmlToText(v.description_html).slice(0, 160);
    v.slug = await uniqueSlug(db, 'products', v.slug, old?.id || 0);

    let id = old?.id;
    const fields = [v.slug, v.name, v.description_html, v.seo_description, v.price_cents, v.compare_at_cents, v.badge_on, v.badge_text, v.category_id, v.active, v.featured, v.weight_g, v.ship_pack_g, v.publish_at, v.sales_at, v.dimensions, v.compare_on, v.compare_kind];
    if (isNew) {
      const r = await db.prepare(`INSERT INTO products (slug, name, description_html, seo_description, price_cents, compare_at_cents, badge_on, badge_text, category_id, active, featured, weight_g, ship_pack_g, publish_at, sales_at, dimensions, compare_on, compare_kind, updated_at)
                                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`).bind(...fields).run();
      id = r.meta.last_row_id;
    }
    const keepIds = new Set(v.variants.map((x) => x.id).filter((x) => old?.variants.some((o) => o.id === x)));
    await db.batch([
      ...(isNew ? [] : [db.prepare(`UPDATE products SET slug = ?, name = ?, description_html = ?, seo_description = ?, price_cents = ?, compare_at_cents = ?, badge_on = ?, badge_text = ?, category_id = ?,
                                    active = ?, featured = ?, weight_g = ?, ship_pack_g = ?, publish_at = ?, sales_at = ?, dimensions = ?, compare_on = ?, compare_kind = ?, updated_at = datetime('now') WHERE id = ?`).bind(...fields, id)]),
      db.prepare('DELETE FROM product_images WHERE product_id = ?').bind(id),
      ...v.images.map((k, i) => db.prepare('INSERT INTO product_images (product_id, image_key, position) VALUES (?, ?, ?)').bind(id, k, i)),
      ...(old?.variants || []).filter((o) => !keepIds.has(o.id)).map((o) => db.prepare('DELETE FROM variants WHERE id = ?').bind(o.id)),
      ...v.variants.map((x, i) => (keepIds.has(x.id)
        ? db.prepare('UPDATE variants SET size = ?, color = ?, sku = ?, price_cents = ?, stock = ?, position = ? WHERE id = ? AND product_id = ?')
          .bind(x.size, x.color, x.sku, x.price_cents, x.stock, i, x.id, id)
        : db.prepare('INSERT INTO variants (product_id, size, color, sku, price_cents, stock, position) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(id, x.size, x.color, x.sku, x.price_cents, x.stock, i))),
    ]);
    if (old) await cleanupMedia(c.env, old.images.filter((k) => !v.images.includes(k)));
    // Prévenir Bing / IndexNow (seulement si le produit est en ligne, ou s'il vient d'être retiré)
    if (v.active || old?.active) c.executionCtx.waitUntil(pingIndexNow(c.env, [`/product/${v.slug}`, ...(old && old.slug !== v.slug ? [`/product/${old.slug}`] : []), '/products']));
    return c.redirect(`/admin/products/${id}?ok=saved`, 303);
  });

  admin.post('/products/:id{[0-9]+}/toggle', async (c) => {
    const row = await c.env.DB.prepare("UPDATE products SET active = 1 - active, updated_at = datetime('now') WHERE id = ? RETURNING slug").bind(Number(c.req.param('id'))).first();
    if (row) c.executionCtx.waitUntil(pingIndexNow(c.env, [`/product/${row.slug}`, '/products']));
    let back = '/admin/products';
    try { const u = new URL(c.req.header('referer') || ''); if (u.pathname.startsWith('/admin/products')) back = u.pathname + u.search; } catch { /* Referer absent ou cassé */ }
    return c.redirect(back, 303);
  });

  // Dupliquer : même texte, photos, prix, catégorie, poids et variantes (stock à 0, références vides).
  // La copie est masquée tant qu'on ne la met pas en ligne.
  admin.post('/products/:id{[0-9]+}/duplicate', async (c) => {
    const db = c.env.DB;
    const p = await loadProduct(db, c.req.param('id'));
    if (!p) return c.redirect('/admin/products', 303);
    const name = `${p.name} (copie)`.slice(0, 120);
    const slug = await uniqueSlug(db, 'products', slugify(name));
    const r = await db.prepare(`INSERT INTO products (slug, name, description_html, seo_description, price_cents, compare_at_cents, badge_on, badge_text, category_id, active, featured, weight_g, ship_pack_g, publish_at, sales_at, dimensions, compare_on, compare_kind)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, NULL, NULL, ?, ?, ?)`)
      .bind(slug, name, p.description_html, p.seo_description, p.price_cents, p.compare_at_cents ?? null, p.badge_on ?? 1, p.badge_text || '', p.category_id, p.weight_g, p.ship_pack_g || 0,
        p.dimensions || '[]', p.compare_on || 0, p.compare_kind || '').run();
    const id = r.meta.last_row_id;
    await db.batch([
      ...p.images.map((k, i) => db.prepare('INSERT INTO product_images (product_id, image_key, position) VALUES (?, ?, ?)').bind(id, k, i)),
      ...p.variants.map((x, i) => db.prepare('INSERT INTO variants (product_id, size, color, sku, price_cents, stock, position) VALUES (?, ?, ?, \'\', ?, 0, ?)')
        .bind(id, x.size, x.color, x.price_cents, i)),
    ]);
    return c.redirect(`/admin/products/${id}?ok=duplicated`, 303);
  });

  admin.post('/products/:id{[0-9]+}/delete', async (c) => {
    const p = await loadProduct(c.env.DB, c.req.param('id'));
    if (p) {
      await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(p.id).run();
      await cleanupMedia(c.env, p.images);
    }
    return c.redirect('/admin/products?ok=product_deleted', 303);
  });

  // Envoi d'une photo (déjà réduite par le navigateur)
  admin.post('/upload', async (c) => {
    const type = (c.req.header('content-type') || '').split(';')[0];
    const isVideo = c.req.query('dir') === 'video';
    const ext = (isVideo ? { 'video/mp4': 'mp4', 'video/quicktime': 'mp4', 'video/webm': 'webm' } : { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' })[type];
    if (!ext) return c.json({ error: isVideo ? 'Format non pris en charge : MP4, MOV ou WebM seulement.' : 'Format non pris en charge.' }, 415);
    const dir = isVideo ? 'video' : ['products', 'slides', 'site', 'atelier'].includes(c.req.query('dir')) ? c.req.query('dir') : 'products';
    const max = (isVideo ? 50 : 10) * 1024 * 1024;
    if (Number(c.req.header('content-length')) > max) return c.json({ error: isVideo ? 'Vidéo trop lourde (50 Mo max).' : 'Image trop lourde (10 Mo max).' }, 413);
    const body = await c.req.arrayBuffer();
    if (!body.byteLength || body.byteLength > max) return c.json({ error: isVideo ? 'Vidéo trop lourde (50 Mo max).' : 'Image trop lourde (10 Mo max).' }, 413);
    const rnd = crypto.getRandomValues(new Uint8Array(6)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '');
    const key = `${dir}/${Date.now().toString(36)}-${rnd}.${ext}`;
    await c.env.MEDIA.put(key, body, { httpMetadata: { contentType: type === 'video/quicktime' ? 'video/mp4' : type } });
    return c.json({ key, url: media(key) });
  });

  // ---------- Catégories ----------
  admin.get('/categories', async (c) => {
    const { results } = await c.env.DB.prepare(`SELECT c.*, (SELECT count(*) FROM products p WHERE p.category_id = c.id) count
                                                FROM categories c ORDER BY position, id`).all();
    return page(c, { title: 'Catégories', active: 'products', body: categoriesView({ categories: results }) });
  });

  admin.post('/categories/new', async (c) => {
    const db = c.env.DB;
    const name = String((await c.req.parseBody()).name || '').trim().slice(0, 60);
    if (name) {
      const slug = await uniqueSlug(db, 'categories', slugify(name));
      const max = await db.prepare('SELECT coalesce(max(position), 0) m FROM categories').first();
      await db.prepare('INSERT INTO categories (slug, name, position) VALUES (?, ?, ?)').bind(slug, name, (max?.m || 0) + 1).run();
    }
    return c.redirect('/admin/categories?ok=cat', 303);
  });

  admin.post('/categories/:id{[0-9]+}', async (c) => {
    const name = String((await c.req.parseBody()).name || '').trim().slice(0, 60);
    if (name) await c.env.DB.prepare('UPDATE categories SET name = ? WHERE id = ?').bind(name, Number(c.req.param('id'))).run();
    return c.redirect('/admin/categories?ok=cat', 303);
  });

  admin.post('/categories/:id{[0-9]+}/move', async (c) => {
    const db = c.env.DB;
    const dir = (await c.req.parseBody()).dir === 'up' ? -1 : 1;
    const list = (await categoriesOf(db)).map((x) => x.id);
    const i = list.indexOf(Number(c.req.param('id')));
    const j = i + dir;
    if (i >= 0 && j >= 0 && j < list.length) {
      [list[i], list[j]] = [list[j], list[i]];
      await db.batch(list.map((id, n) => db.prepare('UPDATE categories SET position = ? WHERE id = ?').bind(n, id)));
    }
    return c.redirect('/admin/categories', 303);
  });

  admin.post('/categories/:id{[0-9]+}/delete', async (c) => {
    const id = Number(c.req.param('id'));
    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE products SET category_id = NULL WHERE category_id = ?').bind(id),
      c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id),
    ]);
    return c.redirect('/admin/categories?ok=cat_deleted', 303);
  });
}
