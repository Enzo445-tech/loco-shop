// Référencement : données pour Google (livraison, retours, liste de produits), flux Google Merchant Center
// et IndexNow (prévenir Bing / Yandex… quand un produit change). Rien ici ne modifie les titres ni les descriptions.
import { VISIBLE } from './db.js';
import { methodsFor, shippingCountries } from './shipping.js';
import { RETURN_WINDOW_DAYS } from './legal.js';
import { media, wasPrice } from './views/layout.js';

const BRAND = (s) => s.site_title || 'LOCO Clothings';
const plain = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();

// Poids du colis pour un seul article : produit dans son emballage + emballage d'expédition
const parcelG = (p) => (Number(p.weight_g) || 0) + (Number(p.ship_pack_g) || 0);

// Prix de livraison le moins cher vers la France pour cet article seul (tarifs fixes uniquement :
// jamais d'appel à Sendcloud pendant l'affichage d'une page). null = pas de tarif fixe.
export async function franceShipping(settings, product) {
  try {
    const list = await methodsFor(settings, 'FR', parcelG(product), product.price_cents, false, null);
    const real = list.filter((m) => m.id !== 'test-delivery-no-label');
    return real.length ? real[0].price_cents : null;
  } catch { return null; }
}

// Délai : préparation 0 à 2 jours ouvrés, transport 2 à 5 jours (comme dans la FAQ)
export function shippingLd(cents) {
  if (cents === null || cents === undefined) return undefined;
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: (cents / 100).toFixed(2), currency: 'EUR' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'FR' },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 2, unitCode: 'DAY' },
      transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 5, unitCode: 'DAY' },
    },
  };
}

// Conditions de retour (les mêmes que les CGV : 14 jours, par courrier, frais de retour à la charge du client)
export function returnPolicyLd(settings, origin) {
  const countries = shippingCountries(settings);
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: countries.length ? countries : ['FR'],
    returnPolicyCountry: 'FR',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: RETURN_WINDOW_DAYS,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
    merchantReturnLink: `${origin}/returns`,
  };
}

// Marque : logo + comptes Instagram / TikTok (aide Google à relier la marque à ce site)
export function organizationLd(settings, origin) {
  const sameAs = [settings.instagram_url, settings.tiktok_url].filter((u) => /^https:\/\//i.test(u || ''));
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: BRAND(settings),
    url: `${origin}/`,
    ...(settings.logo_key ? { logo: origin + media(settings.logo_key) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

// Liste de produits d'une catégorie (ou de toute la boutique)
export const itemListLd = (origin, name, products) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name,
  numberOfItems: products.length,
  itemListElement: products.slice(0, 100).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${origin}/product/${p.slug}`, name: p.name })),
});

// Méta « produit » pour les aperçus de liens (Instagram, WhatsApp, Pinterest, iMessage…)
export function productMeta(product) {
  const prices = product.variants.map((v) => v.price_cents).filter((n) => n > 0);
  const price = prices.length ? Math.min(...prices) : product.price_cents;
  const inStock = product.variants.some((v) => v.stock > 0);
  return [
    ['product:price:amount', (price / 100).toFixed(2)],
    ['product:price:currency', 'EUR'],
    ['product:availability', product.sales_at ? 'preorder' : inStock ? 'in stock' : 'out of stock'],
    ['product:condition', 'new'],
  ];
}

// ---------- Plan du site : dates de mise à jour + photos des produits ----------
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const isoDay = (d) => (d ? String(d).slice(0, 10) : '');

export async function productSeoData(db) {
  const [products, images] = await db.batch([
    db.prepare(`SELECT p.id, p.slug, p.name, COALESCE(p.updated_at, p.created_at) AS updated_at FROM products p WHERE ${VISIBLE} ORDER BY p.id`),
    db.prepare(`SELECT i.product_id, i.image_key FROM product_images i JOIN products p ON p.id = i.product_id WHERE ${VISIBLE} ORDER BY i.product_id, i.position, i.id`),
  ]);
  const byProduct = {};
  for (const r of images.results) (byProduct[r.product_id] ||= []).push(r.image_key);
  return products.results.map((p) => ({ ...p, images: byProduct[p.id] || [] }));
}

export function sitemapXml(origin, entries) {
  const body = entries.map((e) => `<url><loc>${xmlEsc(origin + e.loc)}</loc>${e.lastmod ? `<lastmod>${isoDay(e.lastmod)}</lastmod>` : ''}${(e.images || []).slice(0, 10).map((k) => `<image:image><image:loc>${xmlEsc(origin + media(k))}</image:loc></image:image>`).join('')}</url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>`;
}

// ---------- Flux Google Merchant Center (/feeds/google.xml) ----------
// Une ligne par variante (taille / couleur), regroupées par produit (item_group_id).
export async function googleFeed(db, settings, origin) {
  const [products, images, variants] = await db.batch([
    db.prepare(`SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${VISIBLE} ORDER BY p.id`),
    db.prepare(`SELECT i.product_id, i.image_key FROM product_images i JOIN products p ON p.id = i.product_id WHERE ${VISIBLE} ORDER BY i.product_id, i.position, i.id`),
    db.prepare(`SELECT v.* FROM variants v JOIN products p ON p.id = v.product_id WHERE ${VISIBLE} ORDER BY v.product_id, v.position, v.id`),
  ]);
  const imgs = {}; const vars = {};
  for (const r of images.results) (imgs[r.product_id] ||= []).push(r.image_key);
  for (const v of variants.results) (vars[v.product_id] ||= []).push(v);
  const brand = BRAND(settings);
  const now = new Date();
  const items = [];
  for (const p of products.results) {
    const pics = imgs[p.id] || [];
    if (!pics.length) continue; // Google refuse un produit sans photo
    const list = vars[p.id] || [];
    const upcoming = p.sales_at && new Date(p.sales_at.replace(' ', 'T') + 'Z') > now;
    const ship = await franceShipping(settings, p);
    const desc = (p.seo_description || plain(p.description_html) || p.name).slice(0, 5000);
    for (const v of list) {
      const price = v.price_cents ?? p.price_cents;
      if (!(price > 0)) continue;
      const was = wasPrice(p.compare_at_cents, price);
      const opts = [v.size, v.color].filter((x) => x && x !== 'Default');
      const tag = (k, val) => (val === '' || val === null || val === undefined ? '' : `<g:${k}>${xmlEsc(val)}</g:${k}>`);
      items.push(`<item>
${tag('id', v.sku || `LOCO-${p.id}-${v.id}`)}
<title>${xmlEsc(opts.length ? `${p.name} - ${opts.join(' / ')}` : p.name)}</title>
<description>${xmlEsc(desc)}</description>
<link>${xmlEsc(`${origin}/product/${p.slug}`)}</link>
${tag('image_link', origin + media(pics[0]))}
${pics.slice(1, 11).map((k) => tag('additional_image_link', origin + media(k))).join('')}
${tag('availability', upcoming ? 'preorder' : v.stock > 0 ? 'in_stock' : 'out_of_stock')}
${upcoming ? tag('availability_date', new Date(p.sales_at.replace(' ', 'T') + 'Z').toISOString()) : ''}
${tag('price', `${((was || price) / 100).toFixed(2)} EUR`)}
${was ? tag('sale_price', `${(price / 100).toFixed(2)} EUR`) : ''}
${tag('brand', brand)}
${tag('condition', 'new')}
${tag('identifier_exists', 'no')}
${list.length > 1 ? tag('item_group_id', `LOCO-${p.id}`) : ''}
${v.size && v.size !== 'Default' ? tag('size', v.size) : ''}
${v.color && v.color !== 'Default' ? tag('color', v.color) : ''}
${tag('product_type', p.category_name || '')}
${parcelG(p) ? tag('shipping_weight', `${parcelG(p)} g`) : ''}
${ship !== null ? `<g:shipping><g:country>FR</g:country><g:price>${(ship / 100).toFixed(2)} EUR</g:price></g:shipping>` : ''}
</item>`.replace(/\n{2,}/g, '\n'));
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${xmlEsc(brand)}</title>
<link>${xmlEsc(origin + '/')}</link>
<description>${xmlEsc(`${brand} products`)}</description>
${items.join('\n')}
</channel>
</rss>`;
}

// ---------- IndexNow : prévenir Bing (et les autres moteurs qui l'utilisent) qu'une page a changé ----------
// La clé est publique par nature (servie sur /<clé>.txt) : ce n'est pas un secret.
export async function indexNowKey(db) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'indexnow_key'").first();
  if (row?.value) return row.value;
  const key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('indexnow_key', ?)").bind(key).run();
  return (await db.prepare("SELECT value FROM settings WHERE key = 'indexnow_key'").first()).value;
}

// Seulement sur le vrai domaine (jamais pour le site de test). Ne lève jamais d'erreur.
export async function pingIndexNow(env, paths) {
  try {
    const rows = (await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('domain_name', 'domain_live')").all()).results;
    const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (s.domain_live !== '1' || !s.domain_name) return;
    const host = s.domain_name;
    const key = await indexNowKey(env.DB);
    await fetch(env.INDEXNOW_API || 'https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList: [...new Set(paths)].map((p) => `https://${host}${p}`) }),
      signal: AbortSignal.timeout(8000),
    });
  } catch { /* pas grave : les moteurs repasseront d'eux-mêmes */ }
}
