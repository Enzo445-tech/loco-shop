// FAQ (décembre 2026) : chaque <h3> = une question dépliable sur le site.
// Usage : node seed/faq.mjs > /tmp/faq.sql  puis  wrangler d1 execute DB --local|--remote --file /tmp/faq.sql
const body = [
  '<p>Everything you need to know about orders, delivery and returns. Can\'t find your answer? <a href="/contact">Contact us</a>.</p>',
  '<h3>When will I receive my order?</h3>',
  '<p>Standard tracked delivery takes about 2 to 4 business days within France, and usually 3 to 8 business days to other European countries.</p>',
  '<p>Every order is shipped with tracking.</p>',
  '<h3>How can I track my package?</h3>',
  '<p>As soon as your order ships, you will receive an email with your tracking link, so you can follow your package all the way to your door.</p>',
  '<h3>What payment methods do you accept?</h3>',
  '<p>All payments are handled securely by SumUp. We accept credit and debit cards, Apple Pay, Google Pay and more.</p>',
  '<h3>Can I change or cancel my order?</h3>',
  '<p>If your order has not shipped yet, <a href="/contact">contact us</a> as quickly as possible with your order number and we will do our best to help.</p>',
  '<h3>Do you offer returns or exchanges?</h3>',
  '<p>Yes. You have 14 days from delivery to request a return or an exchange. Items must be unworn and in their original condition, with the tag attached.</p>',
  '<p>Start your request with our <a href="/returns">Returns form</a>. All conditions are listed there and in our <a href="/page/terms-and-conditions">Terms and Conditions</a>.</p>',
  '<h3>Where do you ship?</h3>',
  '<p>We ship to France, the European Union and other destinations. Available countries, carriers, delivery times and prices are shown at checkout.</p>',
  '<h3>How can I contact you?</h3>',
  '<p>Use our <a href="/contact">contact form</a> and we will get back to you as soon as possible.</p>',
  '<p>This form is for customer support only: please do not use it for sales or partnership proposals.</p>',
].join('');
const q = (s) => `'${s.replace(/'/g, "''")}'`;
console.log(`UPDATE pages SET title = 'FAQ', body_html = ${q(body)}, updated_at = datetime('now') WHERE slug = 'faq';`);
