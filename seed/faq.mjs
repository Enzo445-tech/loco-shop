// FAQ (décembre 2026) : chaque <h3> = une question dépliable sur le site.
// Usage : node seed/faq.mjs > /tmp/faq.sql  puis  wrangler d1 execute DB --local|--remote --file /tmp/faq.sql
const body = [
  '<p>Everything you need to know about orders, delivery and returns. Can\'t find your answer? <a href="/contact">Contact us</a>.</p>',
  '<h3>When will I receive my order?</h3>',
  '<p>Delivery takes about 2 to 5 business days within France, and usually 3 to 8 business days to other European countries.</p>',
  '<p>Every order is shipped with tracking. The delivery options and prices for your country are shown at checkout.</p>',
  '<h3>Which delivery options do you offer?</h3>',
  '<p><strong>Mondial Relay pickup point:</strong> your parcel is delivered to the pickup point of your choice (a local shop or parcel locker near you). You choose it on a map at checkout.</p>',
  '<p><strong>Colissimo:</strong> home delivery to your letterbox or door.</p>',
  '<p>Depending on your country, one or both options are available.</p>',
  '<h3>How does pickup point delivery work?</h3>',
  '<p>At checkout, choose Mondial Relay, then pick a pickup point from the list or the map. When your parcel arrives, Mondial Relay notifies you by email or text message, using the phone number you give at checkout.</p>',
  '<p>Bring an ID to collect your parcel. It is kept at the pickup point for a limited time (given in the notification): after that, it is sent back to us.</p>',
  '<h3>How can I track my package?</h3>',
  '<p>As soon as your order ships, you will receive an email with your tracking link, so you can follow your package all the way to your pickup point or your door.</p>',
  '<h3>What payment methods do you accept?</h3>',
  '<p>All payments are handled securely by Stripe. We accept credit and debit cards, Apple Pay, Google Pay and other payment methods shown at checkout.</p>',
  '<h3>Can I change or cancel my order?</h3>',
  '<p>If your order has not shipped yet, <a href="/contact">contact us</a> as quickly as possible with your order number and we will do our best to help.</p>',
  '<h3>Do you offer returns or exchanges?</h3>',
  '<p>Yes. You have 14 days from delivery to request a return or an exchange. Items must be unworn and in their original condition, with the tag attached.</p>',
  '<p>Start your request with our <a href="/returns">Returns form</a>. All conditions are listed there and in our <a href="/page/terms-and-conditions">Terms and Conditions</a>.</p>',
  '<h3>Where do you ship?</h3>',
  '<p>We ship to France and to the countries of the European Union. The delivery options and prices available for your country are shown at checkout, once you have chosen your country.</p>',
  '<h3>How can I contact you?</h3>',
  '<p>Use our <a href="/contact">contact form</a> and we will get back to you as soon as possible.</p>',
  '<p>This form is for customer support only: please do not use it for sales or partnership proposals.</p>',
].join('');
const q = (s) => `'${s.replace(/'/g, "''")}'`;
console.log(`UPDATE pages SET title = 'FAQ', body_html = ${q(body)}, updated_at = datetime('now') WHERE slug = 'faq';`);
