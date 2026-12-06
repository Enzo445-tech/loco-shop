// Génère les pages légales (Terms, Privacy, Cookies) à jour avec le site actuel.
// Les conditions de retour viennent de src/legal.js : les mêmes que sur le formulaire /returns.
// Usage : node seed/legal-pages.mjs > fichier.sql  puis  wrangler d1 execute DB --remote --file fichier.sql
import { returnConditionsHtml, RETURN_WINDOW_DAYS } from '../src/legal.js';

const UPDATED = 'December 6, 2026'; // CGV (paiement par Stripe)
const UPDATED_PRIVACY = 'December 6, 2026'; // confidentialité + cookies (paiement par Stripe)

export const TERMS = `
<p><em>Last updated: ${UPDATED}</em></p>
<p>These Terms and Conditions govern the use of the website lococlothings.com and the purchase of products from LOCO Clothings. If you have any questions, please contact us through the <a href="/contact">Contact page</a>.</p>
<p>By placing an order, you confirm that you have read and accepted these Terms. LOCO Clothings may update them at any time: the version that applies to your order is the one published on the day you place it.</p>

<h2>1. Orders</h2>
<p>By placing an order, you confirm that:</p>
<ul><li>You are of legal age and legally capable of entering into a contract.</li><li>The personal information you provide is accurate and complete.</li><li>You are not using a false name or another person's identity.</li></ul>
<p>The contract is formed once your payment is accepted. You then receive a confirmation with your order details and prices. Your order number (for example #100) is needed for any request about your order.</p>

<h2>2. Prices and payment</h2>
<p>{{vat_prices}} Shipping costs are shown before you pay and depend on the destination, the carrier you choose and the weight of your parcel. Payment is processed securely by Stripe (credit and debit cards, Apple Pay, Google Pay and other methods shown at checkout); LOCO Clothings never sees or stores your card details.</p>

<h2>3. Delivery</h2>
<p>Orders are shipped with tracking, using the delivery option you choose at checkout: <strong>Mondial Relay</strong> (delivery to a pickup point) or <strong>Colissimo</strong> (home delivery). The options, prices and countries available are shown at checkout and depend on your destination and the weight of your parcel. Delivery times are estimates. For deliveries outside the European Union, customs duties and import taxes may apply and are paid by the customer.</p>
<p><strong>Pickup point delivery.</strong> If you choose a pickup point, your parcel is delivered to the pickup point you selected at checkout. The carrier lets you know when it is ready to collect. Please collect it with an ID within the period given by the carrier: parcels that are not collected in time are sent back to us. Delivery is complete when you collect your parcel.</p>
<p><strong>Home delivery.</strong> Please make sure your address is complete and correct. If nobody is available, the carrier may leave a notice or take the parcel to a nearby post office or pickup point.</p>
<p><strong>Unclaimed parcels.</strong> If a parcel cannot be delivered and comes back to us, we notify you by email. You then have 14 days to contact us to arrange a new shipment (at your expense). After this period, the order may be considered abandoned and the product price is refunded, excluding shipping costs.</p>

<h2>4. Right of withdrawal</h2>
<p>In accordance with European Directive 2011/83/EU and the French Consumer Code, you have ${RETURN_WINDOW_DAYS} days from the day you receive your order to withdraw from your purchase, without giving any reason. To exercise this right, use the <a href="/returns">Returns form</a> within this period, then follow the return conditions below.</p>

<h2>5. Return conditions</h2>
${returnConditionsHtml()}

<h2>6. Gift cards</h2>
<p>LOCO Clothings gift cards are sold on our website and sent by email to the person you choose, on the day you choose. They can be used on the whole website, in one or several orders, until the date shown on the card. They can also be used to pay for shipping, and together with a discount code. If a gift card does not cover the full amount of an order, the rest is paid by card.</p>
<ul><li>A gift card cannot be exchanged for cash, and any balance left after its expiry date is lost.</li><li>Please keep your code safe and treat it like cash: anyone who knows it can use it. We cannot replace a balance that was used with your code.</li><li>You may cancel the purchase of a gift card within ${RETURN_WINDOW_DAYS} days, as long as it has not been used, by contacting us through the <a href="/contact">Contact page</a>. You are then refunded on the card you paid with.</li><li>If an order paid with a gift card is refunded, the amount paid with the gift card goes back to the gift card.</li><li>We may cancel a gift card obtained fraudulently.</li></ul>

<h2>7. Liability and guarantees</h2>
<p>We do our best to keep the information on the website accurate, but we cannot guarantee that it is free of errors. Your statutory consumer rights remain fully protected, including the legal guarantee of conformity (Articles L.217-1 et seq. of the French Consumer Code) and the guarantee against hidden defects (Articles 1641 et seq. of the French Civil Code).</p>

<h2>8. Personal data</h2>
<p>How we use your data is explained in our <a href="/page/privacy-policy">Privacy Policy</a> and our <a href="/cookie-policy">Cookie Policy</a>.</p>

<h2>9. Severability</h2>
<p>If any provision of these Terms is found void or unenforceable, the other provisions remain valid.</p>

<h2>10. Governing law and disputes</h2>
<p>These Terms are governed by French law. In case of a dispute, please contact us first so we can find an amicable solution. You may also refer to a consumer mediator, free of charge, in accordance with Articles L.611-1 et seq. of the French Consumer Code.</p>
`.trim();

export const PRIVACY = `
<p><em>Last updated: ${UPDATED_PRIVACY}</em></p>
<p>LOCO Clothings ("we", "us") respects your privacy. This policy explains which personal data we collect on lococlothings.com, why, how long we keep it, and what your rights are. LOCO Clothings is the data controller. For any question, contact us through the <a href="/contact">Contact page</a>.</p>

<h2>Data we collect</h2>
<ul>
<li><strong>When you order:</strong> name, email address, phone number, shipping address, the pickup point you choose (if any), the products you buy and your order history. Card details are entered on Stripe's secure payment form: we never see or store them.</li>
<li><strong>When you buy a gift card:</strong> your name and email address, the first name and email address of the person you are offering it to, your message and the sending date. If someone offers you a gift card, we receive your first name and email address from them, only to send you the card. Card details are entered on Stripe's secure payment form.</li>
<li><strong>When you request a return:</strong> your order number, email address, the items concerned, your explanation, and the video and photos you send.</li>
<li><strong>When you contact us:</strong> your name, email address and message.</li>
<li><strong>When you join a waiting list</strong> (the email field under a countdown): your email address and the release you want to hear about. We send you a single email when it becomes available, then nothing else.</li>
<li><strong>When you sign up for a welcome code</strong> (the pop-up on our website): your email address, whether you agreed to receive our emails, the date, and the discount code created for you. To prevent abuse, we check that this address has not already received a code, that it is not a disposable address and, if the offer is for a first order, whether it has already been used for an order with us.</li>
<li><strong>When you browse:</strong> our hosting provider processes technical data (IP address, browser type) to deliver the website and protect it from abuse. We do not use advertising or tracking tools.</li>
<li><strong>Visit statistics:</strong> to understand how our website is used, we count visits without any cookie and without storing your IP address. We record the page viewed, the website you came from, your country, the type of device (phone or computer) and an anonymous code that changes every day, so we cannot recognise you from one day to the next. Your approximate city (provided by our host from your connection) is kept for 24 hours only, to show how many people are browsing right now. These statistics are only seen by us.</li>
<li><strong>When you send a form</strong> (contact, return request or welcome code): Cloudflare Turnstile runs a quick security check in your browser to make sure the form is sent by a person and not a robot. It uses technical data about your browser and connection, only for this purpose.</li>
</ul>

<h2>Why we use it</h2>
<ul>
<li>To process, ship and follow up your orders, returns and refunds (performance of the contract).</li>
<li>To send a gift card to the person it is for, on the day chosen by the buyer, and to manage its balance (performance of the contract).</li>
<li>To answer your messages (your request).</li>
<li>To tell you when a release you asked about becomes available (your consent, given by joining the waiting list).</li>
<li>To send you your welcome discount code and make sure it is used once, by you (your request). If you tick the box, to send you news, drops and private sales by email (your consent, which you can withdraw at any time through our contact form).</li>
<li>To keep our accounting records (legal obligation).</li>
<li>To prevent fraud and keep the website secure (legitimate interest).</li>
</ul>
<p>We only send you marketing emails if you have agreed to it, and you can unsubscribe at any time.</p>

<h2>Who receives it</h2>
<p>We never sell your data. We only share it with the service providers we need to run the shop, only for the purpose described, and they may not use it for their own purposes.</p>
<ul>
<li><strong>Cloudflare</strong> (Cloudflare, Inc.): our technical host. Cloudflare runs the website (Cloudflare Workers), stores our database of orders, customers, messages and return requests (Cloudflare D1), stores files such as product photos, return videos and photos, and our daily backups (Cloudflare R2), protects the website against attacks, and checks that our forms are not sent by robots (Cloudflare Turnstile).</li>
<li><strong>Stripe</strong> (Stripe Payments Europe, Limited, Ireland): secure payment processing. You enter your card details directly in Stripe's payment form; Stripe also receives the amount, our order reference, and the name, email address, phone number and address you give at checkout, to process the payment and prevent fraud. If you choose to save your details with Link, Stripe's one-click payment service, Stripe keeps them under its own privacy policy.</li>
<li><strong>Sendcloud</strong> (Sendcloud B.V., Netherlands): our shipping platform. We use it to find pickup points near the postal code you enter at checkout and to buy shipping labels. It receives the information needed to ship your parcel (name, address or pickup point, phone number and email) and passes it to the carrier.</li>
<li><strong>Carriers</strong>: <strong>Mondial Relay</strong> (pickup point delivery) and <strong>Colissimo</strong> (La Poste, home delivery) receive the same information to deliver your parcel and to notify you by email or text message when it is on its way or ready to collect.</li>
<li><strong>Our email service provider</strong>: sending order, shipping and return emails.</li>
</ul>
<p>The code of our website is kept on <strong>GitHub</strong> (GitHub, Inc.). It only contains the program that runs the shop: none of your personal data is stored there.</p>
<p>The fonts and images of our website are hosted on our own servers: your browser does not contact Google Fonts or any advertising or third-party analytics service when you browse: our visit statistics are counted by our own website.</p>
<p><strong>Pickup point map.</strong> When you open the pickup point selection at checkout, the map images are loaded from <strong>OpenStreetMap</strong> (OpenStreetMap Foundation, United Kingdom). Like any website, it then receives your IP address and basic browser information, and may keep them for a short time for security and technical purposes, under its own privacy policy. It does not set cookies. The map is only loaded if you open the pickup point selection.</p>
<p>Links to Instagram or TikTok, and the Instagram share button, only open those services if you click them; their own privacy policies then apply.</p>
<p>We may also disclose data if required by law or by a court or administrative authority.</p>

<h2>Transfers outside the European Union</h2>
<p>Some of these providers, such as Cloudflare and GitHub, are based in the United States, and Stripe may also process payment data in the United States through its parent company, Stripe, Inc. They may process data there or in other countries. These transfers are protected by appropriate safeguards: the EU-US Data Privacy Framework where the provider is certified, and/or the European Commission's standard contractual clauses. OpenStreetMap is based in the United Kingdom, which the European Commission recognises as offering an adequate level of data protection. Sendcloud is based in the Netherlands, and Mondial Relay and Colissimo are based in France.</p>

<h2>Security</h2>
<p>Our website is only accessible over a secure connection (HTTPS). Access to our shop management is protected by a password and limited to LOCO Clothings. Return videos and photos are stored privately and are never publicly accessible. Backups are encrypted by our host and kept for 30 days.</p>

<h2>How long we keep it</h2>
<ul>
<li>Orders and invoices: 10 years, as required by French accounting law.</li>
<li>Gift cards and their history (including names, email addresses and message): 10 years, as part of our accounting records. Gift card purchases that were never paid are deleted after 7 days.</li>
<li>Return requests, videos and photos: up to 3 years after the request is closed.</li>
<li>Contact messages: up to 3 years after our last exchange.</li>
<li>Waiting lists: your email address is deleted 6 months after the release, or earlier if you ask us.</li>
<li>Welcome code sign-ups: 3 years after you sign up, or earlier if you ask us. Sign-ups whose confirmation link was never clicked are deleted after 30 days.</li>
<li>Visit statistics: approximate city 24 hours; anonymous visit counts 13 months.</li>
<li>Backups of our database are kept for 30 days.</li>
</ul>

<h2>Your rights</h2>
<p>Under the GDPR, you can access, correct or delete your data, limit or object to its use, and receive it in a portable format. To exercise these rights, contact us through the <a href="/contact">Contact page</a>. We answer within one month. Some data (such as invoices) must be kept for the legal period even if you ask us to delete it.</p>
<p>You can also file a complaint with the CNIL (www.cnil.fr) or with the data protection authority of your country.</p>

<h2>Cookies</h2>
<p>We only use what is strictly necessary to run the website. See our <a href="/cookie-policy">Cookie Policy</a>.</p>

<h2>Changes</h2>
<p>We may update this policy to reflect changes to our shop or to the law. The date at the top shows the latest version.</p>
`.trim();

export const COOKIES = `
<p><em>Last updated: ${UPDATED_PRIVACY}</em></p>
<p>This policy explains what is stored on your device when you visit lococlothings.com.</p>

<h2>In short</h2>
<p>We only use cookies and storage that are <strong>strictly necessary</strong> for the website to work: your cart, the checkout and the secure payment. We use <strong>no advertising cookies, no tracking cookies and no Google Analytics</strong>. Our visit statistics are counted without any cookie.</p>

<h2>What we store</h2>
<ul>
<li><strong>Your cart</strong> (loco_cart, stored in your browser): remembers the items in your cart. Kept until you empty your cart or clear your browser data.</li>
<li><strong>Checkout details</strong> (stored in your browser for the current tab only): keeps the details you type at checkout or on the gift card page, your discount code or gift card code and the pickup point you chose if you go back a step. Deleted when you close the tab.</li>
<li><strong>Waiting list</strong> (loco_wl_…, stored in your browser): remembers that you already joined a waiting list, so the form shows a confirmation instead of asking again.</li>
<li><strong>Welcome pop-up</strong> (loco_welcome, stored in your browser): remembers that you closed the welcome pop-up or already received your code, so it does not appear on every page.</li>
<li><strong>Units</strong> (loco_unit, stored in your browser): remembers whether you prefer centimetres or inches in the size details of a product.</li>
<li><strong>Seasonal effects</strong> (loco_fx_…, stored in your browser): remembers that a seasonal animation (for example the birthday confetti) was already shown to you today, so it does not replay on every page.</li>
<li><strong>Your cookie choice</strong> (loco_consent, a small cookie also stored in your browser, kept 12 months): remembers your answer to the cookie banner so we do not ask again.</li>
<li><strong>Secure payment</strong>: on the checkout and gift card pages only, our payment provider Stripe sets strictly necessary cookies (__stripe_mid, kept 1 year, and __stripe_sid, kept 30 minutes) to process your payment safely and prevent fraud. Its payment form may also use its own cookies for the same purpose.</li>
<li><strong>Security</strong>: our hosting provider (Cloudflare) may set a technical cookie to protect the website against attacks. On the contact form, the return form and the welcome pop-up, Cloudflare Turnstile checks that you are not a robot; it does not track you across websites and is not used for advertising.</li>
<li><strong>Pickup point map</strong>: the map shown when you choose a pickup point at checkout loads its images from OpenStreetMap, which does not set cookies.</li>
</ul>

<h2>Your choice</h2>
<p>Because these technologies are necessary for the website to work, they do not require your consent. If we ever add optional cookies (for example to measure visits), they will only be used if you click "Accept" in the cookie banner.</p>
<p><a href="/cookie-policy#settings">Change my cookie settings</a></p>
<p>You can also delete cookies and stored data at any time in your browser settings. Your cart will then be emptied.</p>

<h2>Questions</h2>
<p>Contact us through the <a href="/contact">Contact page</a>.</p>
`.trim();

if (import.meta.url === `file://${process.argv[1]}`) {
  const q = (s) => `'${s.replace(/'/g, "''")}'`;
  const rows = [['terms-and-conditions', TERMS], ['privacy-policy', PRIVACY], ['cookie-policy', COOKIES]];
  for (const [slug, body] of rows) console.log(`UPDATE pages SET body_html = ${q(body)}, updated_at = datetime('now') WHERE slug = ${q(slug)};`);
}
