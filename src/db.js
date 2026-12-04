// Lecture des données dans la base D1.

// Un produit est visible s'il est en ligne et que sa date de mise en ligne (si programmée) est passée
export const VISIBLE = "p.active = 1 AND (p.publish_at IS NULL OR p.publish_at <= datetime('now'))";
const ON_SALE = "(p.sales_at IS NULL OR p.sales_at <= datetime('now'))";

export async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

export async function getCategories(db) {
  const { results } = await db.prepare('SELECT * FROM categories ORDER BY position, id').all();
  return results;
}

export async function getSlides(db) {
  const { results } = await db.prepare('SELECT * FROM slides WHERE active = 1 ORDER BY position, id').all();
  return results;
}

export const SORTS = {
  'name-asc': { label: 'Name A-Z', sql: 'p.name COLLATE NOCASE ASC' },
  'name-desc': { label: 'Name Z-A', sql: 'p.name COLLATE NOCASE DESC' },
  oldest: { label: 'Oldest', sql: 'p.created_at ASC' },
  newest: { label: 'Newest', sql: 'p.created_at DESC' },
  'price-asc': { label: 'Lowest price', sql: 'p.price_cents ASC' },
  'price-desc': { label: 'Highest price', sql: 'p.price_cents DESC' },
};

const LIST_SELECT = `
  SELECT p.id, p.slug, p.name, p.price_cents, p.compare_at_cents, p.badge_on, p.badge_text, p.category_id, p.created_at,
    CASE WHEN p.sales_at > datetime('now') THEN p.sales_at END AS sales_at,
    (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) AS image_key,
    (SELECT COALESCE(SUM(stock), 0) FROM variants v WHERE v.product_id = p.id) AS stock
  FROM products p`;

export async function listProducts(db, { categoryId, sort = 'name-asc', q, featured, excludeId, limit } = {}) {
  const where = [VISIBLE];
  const args = [];
  if (categoryId) { where.push('p.category_id = ?'); args.push(categoryId); }
  if (featured) where.push('p.featured = 1');
  if (excludeId) { where.push('p.id != ?'); args.push(excludeId); }
  q = String(q || '').trim().slice(0, 40); // la base refuse les recherches de plus de 50 caractères
  if (q) { where.push('(p.name LIKE ? OR p.description_html LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  const order = (SORTS[sort] || SORTS['name-asc']).sql;
  let sql = `${LIST_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order}, p.id`;
  if (limit) { sql += ' LIMIT ?'; args.push(limit); }
  const { results } = await db.prepare(sql).bind(...args).all();
  return results;
}

export async function getProductBySlug(db, slug) {
  const p = await db
    .prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug
              FROM products p LEFT JOIN categories c ON c.id = p.category_id
              WHERE p.slug = ? AND ${VISIBLE}`)
    .bind(slug)
    .first();
  if (!p) return null;
  const [images, variants] = await db.batch([
    db.prepare('SELECT image_key FROM product_images WHERE product_id = ? ORDER BY position, id').bind(p.id),
    db.prepare('SELECT id, size, color, sku, price_cents, stock FROM variants WHERE product_id = ? ORDER BY position, id').bind(p.id),
  ]);
  if (p.sales_at && new Date(p.sales_at.replace(' ', 'T') + 'Z') <= new Date()) p.sales_at = null;
  p.images = images.results.map((r) => r.image_key);
  p.variants = variants.results.map((v) => ({ ...v, price_cents: v.price_cents ?? p.price_cents }));
  return p;
}

export async function getPage(db, slug) {
  return db.prepare('SELECT * FROM pages WHERE slug = ?').bind(slug).first();
}

// Détails des articles du panier (prix et stock toujours relus en base, jamais pris du navigateur)
export async function getCartLines(db, items) {
  const ids = [...new Set(items.map((i) => Number(i.v)).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
  if (!ids.length) return [];
  const { results } = await db
    .prepare(`SELECT v.id, v.product_id, v.size, v.color, v.sku, v.stock, COALESCE(v.price_cents, p.price_cents) AS price_cents,
                     p.name, p.slug, p.weight_g, p.category_id,
                     (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) AS image_key
              FROM variants v JOIN products p ON p.id = v.product_id
              WHERE ${VISIBLE} AND ${ON_SALE} AND v.id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all();
  return results;
}
