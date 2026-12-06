// Données de démonstration pour tester Postmark : produits masqués « TEST · … » + 10 commandes source='demo', test_mode=1.
// Rien n'est acheté (étiquettes simulées), rien n'est envoyé aux clients (e-mail = adresse d'alerte de la propriétaire).
// Utilisé par l'admin (Postmark → Réglages : créer / supprimer) et par seed/demo-postmark.mjs.
export function demoSql() {
  const out = [];
  const q = (v) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
  const products = [
    { slug: 'test-loco-tee', name: 'TEST · LOCO TEE', price: 3500, w: 180, pack: 40, img: 'products/necklace-1.webp',
      vars: ['S', 'M', 'L', 'XL'].flatMap((s) => ['Black', 'White'].map((c) => [s, c, `TEST-TEE-${c === 'Black' ? 'BLK' : 'WHI'}-${s}`])) },
    { slug: 'test-chain-bracelet', name: 'TEST · CHAIN BRACELET', price: 1900, w: 12, pack: 18, img: 'products/necklace-2.webp',
      vars: [['', 'Silver', 'TEST-BRC-SLV'], ['', 'Gold', 'TEST-BRC-GLD']] },
    { slug: 'test-loco-hoodie', name: 'TEST · LOCO HOODIE', price: 6500, w: 520, pack: 60, img: 'products/necklace-3.webp',
      vars: [['M', 'Black', 'TEST-HOOD-BLK-M'], ['L', 'Black', 'TEST-HOOD-BLK-L']] },
    { slug: 'test-sticker-pack', name: 'TEST · STICKER PACK', price: 300, w: 6, pack: 0, img: 'products/necklace-1.webp',
      vars: [['', '', 'TEST-STICKERS']] },
  ];
  for (const p of products) {
    out.push(`INSERT INTO products (slug, name, price_cents, active, weight_g, ship_pack_g, badge_on) SELECT ${q(p.slug)}, ${q(p.name)}, ${p.price}, 0, ${p.w}, ${p.pack}, 0 WHERE NOT EXISTS (SELECT 1 FROM products WHERE slug = ${q(p.slug)});`);
    out.push(`INSERT INTO product_images (product_id, image_key, position) SELECT id, ${q(p.img)}, 0 FROM products WHERE slug = ${q(p.slug)} AND NOT EXISTS (SELECT 1 FROM product_images i WHERE i.product_id = products.id);`);
    p.vars.forEach(([size, color, sku], i) => out.push(`INSERT INTO variants (product_id, size, color, sku, stock, position) SELECT id, ${q(size)}, ${q(color)}, ${q(sku)}, 50, ${i} FROM products WHERE slug = ${q(p.slug)} AND NOT EXISTS (SELECT 1 FROM variants WHERE sku = ${q(sku)});`));
  }
  const P = Object.fromEntries(products.map((p) => [p.slug, p]));
  const it = (slug, sku, qty, gift = false) => ({ slug, sku, qty, gift });
  const MR = 'Mondial Relay pickup point'; const COL = 'Colissimo';
  const pp = (code, name, address, postalCode, city, country, locker = false) => JSON.stringify({ code, name, address, postalCode, city, country, ...(locker ? { locker: true } : {}) });
  const orders = [
    { fn: 'Camille', ln: 'Martin', phone: '06 12 34 56 78', a1: '18 rue Oberkampf', a2: '', pc: '75011', city: 'Paris', cc: 'FR', method: MR, carrier: 'MR-relay', ship: 199,
      pickup: pp('FR021345', 'TABAC LE MARIGNY', '42 RUE OBERKAMPF', '75011', 'PARIS', 'FR'), ago: 5,
      items: [it('test-loco-tee', 'TEST-TEE-BLK-M', 1), it('test-chain-bracelet', 'TEST-BRC-GLD', 1), it('test-sticker-pack', 'TEST-STICKERS', 1, true)] },
    { fn: 'Lucas', ln: 'Bernard', phone: '07 98 76 54 32', a1: '5 place Bellecour', a2: '', pc: '69002', city: 'Lyon', cc: 'FR', method: MR, carrier: 'MR-relay', ship: 199,
      pickup: pp('FR069877', 'LOCKER LYON BELLECOUR', '2 PLACE BELLECOUR', '69002', 'LYON', 'FR', true), ago: 9,
      items: [it('test-chain-bracelet', 'TEST-BRC-SLV', 2)] },
    { fn: 'Éléonore', ln: "D'Arcy-Lefèvre", phone: '06 55 44 33 22', a1: '27 boulevard de la Corderie', a2: 'Bâtiment B, 3e étage, code 4521', pc: '13007', city: 'Marseille', cc: 'FR', method: COL, carrier: 'COL-home', ship: 590, ago: 14,
      items: [it('test-loco-hoodie', 'TEST-HOOD-BLK-L', 1), it('test-loco-tee', 'TEST-TEE-WHI-XL', 2)] },
    { fn: 'Noah', ln: 'Peeters', phone: '+32 470 12 34 56', a1: 'Rue Haute 120', a2: '', pc: '1000', city: 'Bruxelles', cc: 'BE', method: MR, carrier: 'MR-relay', ship: 490,
      pickup: pp('BE000312', 'LIBRAIRIE DU SABLON', 'RUE HAUTE 98', '1000', 'BRUXELLES', 'BE'), ago: 20,
      items: [it('test-loco-tee', 'TEST-TEE-WHI-S', 1), it('test-chain-bracelet', 'TEST-BRC-SLV', 1)] },
    { fn: 'Lena', ln: 'Schmidt', phone: '+49 151 23456789', a1: 'Torstraße 54', a2: 'Hinterhaus', pc: '10119', city: 'Berlin', cc: 'DE', method: COL, carrier: 'COL-home', ship: 990, ago: 26,
      items: [it('test-loco-hoodie', 'TEST-HOOD-BLK-M', 1)] },
    { fn: 'Inès', ln: 'Moreau', phone: '06 01 02 03 04', a1: '9 rue Nationale', a2: '', pc: '59000', city: 'Lille', cc: 'FR', method: MR, carrier: 'MR-relay', ship: 199, status: 'preparing',
      pickup: pp('FR059120', 'PRESSING DU CENTRE', '14 RUE NATIONALE', '59000', 'LILLE', 'FR'), ago: 30,
      items: [it('test-loco-tee', 'TEST-TEE-BLK-L', 3)] },
    { fn: 'Hugo', ln: 'Lambert', phone: '06 77 88 99 00', a1: '3 allée des Tilleuls', a2: 'Résidence Les Pins, appt 12', pc: '33000', city: 'Bordeaux', cc: 'FR', method: COL, carrier: 'COL-home', ship: 0, ago: 34,
      items: [it('test-loco-hoodie', 'TEST-HOOD-BLK-M', 1), it('test-loco-hoodie', 'TEST-HOOD-BLK-L', 1), it('test-loco-tee', 'TEST-TEE-BLK-S', 1),
        it('test-loco-tee', 'TEST-TEE-WHI-M', 2), it('test-chain-bracelet', 'TEST-BRC-GLD', 1), it('test-sticker-pack', 'TEST-STICKERS', 2, true)] },
    { fn: 'Sofia', ln: 'Rossi', phone: '+39 333 123 4567', a1: 'Via Torino 15', a2: '', pc: '20123', city: 'Milano', cc: 'IT', method: MR, carrier: 'MR-relay', ship: 490,
      pickup: pp('IT001234', 'EDICOLA TORINO', 'VIA TORINO 22', '20123', 'MILANO', 'IT'), ago: 40,
      items: [it('test-chain-bracelet', 'TEST-BRC-GLD', 1), it('test-chain-bracelet', 'TEST-BRC-SLV', 1)] },
    { fn: 'Manon', ln: 'Petit', phone: '06 22 33 44 55', a1: '61 rue Sainte-Catherine', a2: '', pc: '33000', city: 'Bordeaux', cc: 'FR', method: MR, carrier: 'MR-relay', ship: 199,
      pickup: pp('FR033456', 'CAVISTE SAINTE-CATHERINE', '75 RUE SAINTE-CATHERINE', '33000', 'BORDEAUX', 'FR'), ago: 50, necklace: true,
      items: [] },
    { fn: 'Jules', ln: 'Garcia', phone: '06 44 55 66 77', a1: '12 rue de la République', a2: '', pc: '69001', city: 'Lyon', cc: 'FR', method: MR, carrier: 'MR-relay', ship: 199, status: 'shipped',
      pickup: pp('FR069001', 'BAR TABAC LE TERREAUX', '1 PLACE DES TERREAUX', '69001', 'LYON', 'FR'), ago: 28,
      items: [it('test-loco-tee', 'TEST-TEE-WHI-L', 1)] },
  ];
  const EMAIL = "coalesce(json_extract((SELECT value FROM settings WHERE key = 'email_settings'), '$.admin_email'), '')";
  for (const o of orders) {
    const status = o.status || 'paid';
    const lines = o.necklace ? [{ sql: true }] : o.items;
    const sub = o.necklace ? 1400 : o.items.reduce((s, i) => s + (i.gift ? 0 : P[i.slug].price * i.qty), 0);
    const at = `datetime('now', '-${o.ago} hours')`;
    const marker = `DEMO ${o.fn} ${o.ln}`;
    out.push(`INSERT INTO orders (token, status, email, first_name, last_name, phone, address1, address2, postal_code, city, country,
      subtotal_cents, shipping_cents, discount_cents, total_cents, weight_g, test_mode, shipping_method, shipping_carrier, pickup_point, source, payment_method,
      paid_at, created_at, shipped_at, carrier, tracking_number, tracking_url, note)
      SELECT lower(hex(randomblob(16))), ${q(status)}, ${EMAIL}, ${q(o.fn)}, ${q(o.ln)}, ${q(o.phone)}, ${q(o.a1)}, ${q(o.a2)}, ${q(o.pc)}, ${q(o.city)}, ${q(o.cc)},
        ${sub}, ${o.ship}, 0, ${sub + o.ship}, 0, 1, ${q(o.method)}, ${q(o.carrier)}, ${q(o.pickup || '')}, 'demo', 'Démo',
        ${at}, ${at}, ${status === 'shipped' ? "datetime('now', '-20 hours')" : 'NULL'}, ${status === 'shipped' ? "'mondialrelay'" : "''"}, ${status === 'shipped' ? "'DEMO1234567'" : "''"}, '', ${q(marker)}
      WHERE NOT EXISTS (SELECT 1 FROM orders WHERE note = ${q(marker)} OR (source = 'demo' AND first_name = ${q(o.fn)} AND last_name = ${q(o.ln)}));`);
    const oid = `(SELECT id FROM orders WHERE note = ${q(marker)})`;
    out.push(`UPDATE orders SET number = '#' || (99 + id), note = '' WHERE note = ${q(marker)} AND NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = orders.id);`.replace(", note = ''", ''));
    if (o.necklace) {
      out.push(`INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity, weight_g, is_gift)
        SELECT ${oid}, p.id, v.id, p.name, '', v.sku, 'products/necklace-1.webp', 1400, 1, 0, 0 FROM products p JOIN variants v ON v.product_id = p.id
        WHERE p.slug = 'silver-basic-necklace' AND ${oid} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = ${oid}) LIMIT 1;`);
    } else {
      const vals = o.items.map((i) => `SELECT ${oid}, p.id, v.id, p.name, trim(v.size || CASE WHEN v.size != '' AND v.color != '' THEN ' / ' ELSE '' END || v.color), v.sku, ${q(P[i.slug].img)}, ${i.gift ? 0 : P[i.slug].price}, ${i.qty}, p.weight_g, ${i.gift ? 1 : 0}
        FROM products p JOIN variants v ON v.product_id = p.id WHERE v.sku = ${q(i.sku)} AND ${oid} IS NOT NULL`);
      for (const v of vals) out.push(`INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity, weight_g, is_gift)
        ${v};`);
    }
    out.push(`INSERT INTO order_events (order_id, type, detail) SELECT ${oid}, 'note', 'Commande de démonstration pour tester Postmark (étiquettes simulées, rien n''est acheté)' WHERE ${oid} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM order_events WHERE order_id = ${oid});`);
  }
  out.push(`UPDATE orders SET note = '' WHERE source = 'demo' AND note LIKE 'DEMO %';`);
  return out;
}

// Ce qui existe en ce moment
export async function demoCounts(db) {
  const [o, p] = await Promise.all([
    db.prepare("SELECT count(*) n FROM orders WHERE source = 'demo'").first(),
    db.prepare("SELECT count(*) n FROM products WHERE slug LIKE 'test-%' AND name LIKE 'TEST ·%'").first(),
  ]);
  return { orders: o?.n || 0, products: p?.n || 0 };
}

export async function createDemo(db) {
  await db.batch(demoSql().map((s) => db.prepare(s)));
}

// Suppression : seulement les commandes « démo » et les produits « TEST · » (slug test-…) qu'aucune vraie commande n'utilise.
// Les photos ne sont pas effacées (ce sont celles du collier, partagées).
export async function deleteDemo(db) {
  const DEMO = "SELECT id FROM orders WHERE source = 'demo'";
  const PRODS = `SELECT id FROM products WHERE slug LIKE 'test-%' AND name LIKE 'TEST ·%'
    AND id NOT IN (SELECT product_id FROM order_items WHERE product_id IS NOT NULL AND order_id NOT IN (${DEMO}))`;
  await db.batch([
    db.prepare(`DELETE FROM return_requests WHERE order_id IN (${DEMO})`),
    db.prepare(`DELETE FROM email_log WHERE order_id IN (${DEMO})`),
    db.prepare(`DELETE FROM order_events WHERE order_id IN (${DEMO})`),
    db.prepare(`DELETE FROM order_items WHERE order_id IN (${DEMO})`),
    db.prepare("DELETE FROM orders WHERE source = 'demo'"),
    db.prepare(`DELETE FROM variants WHERE sku LIKE 'TEST-%' AND product_id IN (${PRODS})`),
    db.prepare(`DELETE FROM product_images WHERE product_id IN (${PRODS})`),
    db.prepare(`DELETE FROM products WHERE id IN (${PRODS})`),
  ]);
}
