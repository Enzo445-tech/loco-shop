// Génère seed/seed.sql : le contenu actuel de lococlothings.com (textes, produit, catégories).
import { readFileSync, writeFileSync } from 'node:fs';

const content = JSON.parse(readFileSync(new URL('./content.json', import.meta.url), 'utf8'));
const q = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
const sql = [];

const settings = {
  banner_enabled: '1',
  banner_text: 'Holiday returns are extended until January 8, 2027.',
  banner_link_text: 'Learn more',
  banner_link: '/page/holiday-season-2026',
  logo_key: 'logo-360.gif',
  favicon_key: 'favicon.png',
  quote: '"What you wear doesn\'t define you. You define what you wear."',
  site_title: 'LOCO Clothings®',
  seo_description: 'LOCO Clothings is a streetwear brand. Discover our latest creations, available exclusively online.',
  instagram_url: 'https://instagram.com/clothings_loco',
  tiktok_url: '', // à remplir avec le lien TikTok
};
for (const [k, v] of Object.entries(settings)) sql.push(`INSERT OR REPLACE INTO settings (key, value) VALUES (${q(k)}, ${q(v)});`);

sql.push('DELETE FROM slides;');
sql.push(`INSERT INTO slides (position, image_key, title, subtitle, button_text, button_link) VALUES (0, NULL, ${q('THE SILVER BASIC NECKLACE IS HERE.')}, ${q('SIMPLE BY DESIGN')}, '', '');`);

sql.push('DELETE FROM categories;');
sql.push(`INSERT INTO categories (id, slug, name, position) VALUES (1, 'necklaces', 'NECKLACES', 0);`);

const desc = content._product_desc.replace(/<h3><br\/><\/h3>\s*$/, '');
sql.push('DELETE FROM products;');
sql.push(`INSERT INTO products (id, slug, name, description_html, seo_description, price_cents, category_id, active, featured, weight_g, position, created_at)
VALUES (1, 'silver-basic-necklace', 'SILVER BASIC NECKLACE', ${q(desc)}, ${q('A stainless steel Cuban link necklace, finished in silver. Designed to be worn every day.')}, 1400, 1, 1, 1, 0, 0, '2026-11-30 06:00:00');`);
['necklace-1.webp', 'necklace-2.webp', 'necklace-3.webp'].forEach((k, i) =>
  sql.push(`INSERT INTO product_images (product_id, image_key, position) VALUES (1, ${q('products/' + k)}, ${i});`));
sql.push(`INSERT INTO variants (product_id, size, color, sku, stock, position) VALUES (1, '', '', 'LOCO-NCK-SLV', 10, 0);`);

sql.push('DELETE FROM pages;');
for (const [slug, p] of Object.entries(content)) {
  if (slug.startsWith('_')) continue;
  sql.push(`INSERT INTO pages (slug, title, body_html) VALUES (${q(slug)}, ${q(p.title)}, ${q(p.body)});`);
}

writeFileSync(new URL('./seed.sql', import.meta.url), sql.join('\n') + '\n');
console.log(`seed.sql écrit (${sql.length} instructions)`);
