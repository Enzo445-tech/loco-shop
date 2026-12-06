// Pages des cartes cadeaux : achat (/gift-card), suivi de l'acheteur (/gift-card/order/…), page du cadeau (/gift/…)
import { html, raw } from 'hono/html';
import { AMOUNTS, dayText, tierOf } from '../giftcards.js';
import { breadcrumb, money, productGrid } from './layout.js';

const big = (cents) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
const dmy = (d) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : '');

// La carte (format carte bancaire). Le gros chiffre s'adapte à la longueur du montant.
export const giftCard = ({ cents, last4 = '', until = '', months = 12, cls = '' }) => {
  const n = big(cents);
  return html`<div class="gc gc-${tierOf(cents)} ${cls}" data-gc data-len="${Math.min(n.length, 5)}">
    <div class="gc-t"><b>LOCO Clothings</b>Gift card</div>
    <div class="gc-meta">${last4 ? html`No. ${last4}<br>` : ''}<em>Valid ${until ? 'until' : 'for'}</em><br><span data-gc-until>${until ? dmy(until) : `${months} months`}</span><br><br>EUR<span class="gc-eur"> <span data-gc-eur>${n}</span></span></div>
    <div class="gc-n" aria-hidden="true" data-gc-n>${n}</div>
  </div>`;
};

const field = (name, label, attrs = '', value = '') => html`
  <label class="field"><span class="label">${label}</span><input name="${name}" value="${value}" ${raw(attrs)}></label>`;

// Les trois cartes (25, 50, 100 €) en escalier sur fond noir : image « produit » de la carte cadeau.
// sel = montant mis en avant (fiche) : les deux autres s'atténuent.
export const giftStack = ({ months = 12, sel = 0 } = {}) => html`<div class="gstack" ${sel ? raw(`data-sel="${sel}"`) : ''} role="img" aria-label="LOCO Clothings gift cards: €25, €50 and €100">
    <div class="gs-in">${AMOUNTS.map((a, i) => html`<div class="gs-c gs-c${i + 1} ${a === sel ? 'is-on' : ''}" data-gs="${a}">${giftCard({ cents: a, months })}</div>`)}</div>
  </div>`;

// Vignette dans les grilles de la boutique (comme un produit)
export const giftTile = () => html`
  <a class="card card-gift" href="/gift-card">
    <div class="card-img gb-tile">${giftStack()}</div>
    <h3 class="card-name">Gift Card</h3>
    <p class="card-price">From ${money(AMOUNTS[0])}</p>
  </a>`;

// Fiche « produit » de la carte cadeau : même présentation qu'une fiche produit
export const giftBuyView = ({ g, today, max, configured, test, others = [] }) => html`
  <div class="container page gift-buy" data-gift-buy>
    ${test ? html`<p class="notice test" role="note"><strong>TEST MODE</strong> — no real payment. Use the test card 4242 4242 4242 4242, any future date and any CVC.</p>` : ''}
    ${breadcrumb([{ href: '/', label: 'Home' }, { href: '/products', label: 'Products' }, { label: 'Gift Card' }])}
    <div class="pdp">
      <div class="gallery"><div class="gb-vis">${giftStack({ months: g.months, sel: AMOUNTS[1] })}</div></div>
      <div class="pdp-info">
        <h1 class="pdp-name">Gift Card</h1>
        <p class="pdp-price" data-gb-price>${money(AMOUNTS[1])}</p>
        <form class="buy gb-form" data-gb-form novalidate>
          <fieldset class="opt">
            <legend class="label">Amount</legend>
            <div class="opt-list">
              ${AMOUNTS.map((a) => html`<label class="chip"><input type="radio" name="amount" value="${a}" ${a === AMOUNTS[1] ? raw('checked') : ''}><span>${money(a).replace('.00', '')}</span></label>`)}
            </div>
          </fieldset>
          <p class="gb-l">For</p>
          ${field('to_name', 'Their first name', 'required maxlength="60" autocomplete="off"')}
          ${field('to_email', 'Their email', 'type="email" required maxlength="200" inputmode="email" autocomplete="off"')}
          <label class="field"><span class="label">A message (optional)</span><textarea name="message" rows="3" maxlength="300" data-gb-msg></textarea><small class="gb-count" data-gb-count>0 / 300</small></label>
          <div class="field"><span class="label" id="gdp-l">Send on</span>
            <div class="gdp" data-gdp data-min="${today}" data-max="${max}">
              <input type="hidden" name="send_on" value="${today}">
              <button type="button" class="gdp-btn" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="gdp-l gdp-v" data-gdp-btn><span id="gdp-v" data-gdp-text>Today</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></button>
              <div class="gdp-pop" role="dialog" aria-label="Choose a sending date" data-gdp-pop hidden></div>
            </div>
          </div>
          <p class="gb-hint">Sent in the morning (Paris time) on that day. Today: right after payment. Want to give it in person? Enter your own email and print it.</p>
          <p class="gb-l">From</p>
          <div class="two">
            ${field('buyer_name', 'Your name', 'required maxlength="60" autocomplete="name"')}
            ${field('buyer_email', 'Your email', 'type="email" required maxlength="200" inputmode="email" autocomplete="email"')}
          </div>
          <label class="consent"><input type="checkbox" name="terms" required>
            <span>I have read and accept the <a href="/page/terms-and-conditions" target="_blank">Terms and Conditions</a> and the <a href="/page/privacy-policy" target="_blank">Privacy Policy</a>.</span></label>
          <p class="notice err" data-gb-error role="alert" hidden></p>
          <button class="btn btn-light" type="submit" data-gb-submit ${configured ? '' : raw('disabled')}>Buy now</button>
        </form>
        <section class="co-pay" data-gb-pay hidden>
          <div class="co-pay-head"><h2 class="co-legend">Payment</h2><button type="button" class="link" data-gb-edit>Edit details</button></div>
          <p class="co-ship-to" data-gb-summary></p>
          <div class="pay-box" data-gb-pay-box></div>
          <p class="notice err" data-gb-pay-error role="alert" hidden></p>
          <button type="button" class="btn btn-light pay-btn" data-gb-pay-btn hidden>Pay</button>
          <p class="muted secure">Secure payment by Stripe. Card details never pass through our website.</p>
        </section>
        <div class="rich">
          <p>Let them choose. The LOCO Clothings gift card is sent by email on the day you pick, with your message.</p>
          <ul><li>Usable on everything, in one or several orders.</li><li>Valid for ${g.months} months.</li><li>No shipping: it arrives by email.</li></ul>
        </div>
      </div>
    </div>
    ${others.length ? html`<section class="others"><h2 class="h2">Other products</h2>${productGrid(others)}</section>` : ''}
  </div>`;

// Page de l'acheteur après le paiement
export const giftOrderView = ({ card, months }) => {
  const paid = card.status !== 'pending';
  const sent = Boolean(card.sent_at && card.send_status === 'sent');
  return html`<div class="container page gift-order" data-gift-order="${card.token}" ${paid ? '' : raw('data-gift-wait')}>
    <div class="gb-done">
      ${giftCard({ cents: card.amount_cents, last4: paid ? card.last4 : '', until: card.expires_at?.slice(0, 10) || '', months })}
      ${paid ? html`
        <h1 class="h1-sm">Thank you, ${card.buyer_name}.</h1>
        <p>${sent ? html`Your gift card for <b>${card.to_name}</b> has been sent to <b>${card.to_email}</b>.`
          : html`Your gift card for <b>${card.to_name}</b> will be sent to <b>${card.to_email}</b> on <b>${dayText(card.send_on)}</b>, in the morning.`}</p>
        <p class="muted">A confirmation has been sent to ${card.buyer_email}. The code is only revealed to ${card.to_name}: it stays a surprise.</p>
        <a class="btn btn-outline" href="/products">Continue shopping</a>`
      : html`
        <h1 class="h1-sm">Confirming your payment…</h1>
        <p class="muted" data-gift-wait-msg>This only takes a few seconds.</p>`}
    </div>
  </div>`;
};

// Page du cadeau : la carte retournée, on la touche, elle se retourne
export const giftRevealView = ({ card, code, logo, balance }) => html`
  <div class="container page gift-reveal" data-gift-reveal>
    <p class="gr-from">From ${card.buyer_name}</p>
    <h1 class="gr-title">Something for you,<br>${card.to_name || 'you'}.</h1>
    <button type="button" class="gr-flip" data-gr-flip aria-label="Reveal your gift card">
      <span class="gr-inner">
        <span class="gr-back">${logo ? html`<img src="${logo}" alt="">` : html`<b>LOCO Clothings</b>`}</span>
        <span class="gr-front">${giftCard({ cents: card.amount_cents, last4: card.last4, until: card.expires_at?.slice(0, 10) || '' })}</span>
      </span>
    </button>
    <p class="gr-hint" data-gr-hint><i></i>Tap the card to reveal</p>
    <div class="gr-after" data-gr-after hidden>
      ${card.message ? html`<blockquote class="gr-msg">${card.message}<cite>${card.buyer_name}</cite></blockquote>` : ''}
      ${card.status !== 'active' ? html`<p class="notice err">This gift card is no longer active. Please <a href="/contact">contact us</a>.</p>`
        : code ? html`
        <div class="gr-code"><code data-gr-code>${code}</code><button type="button" class="btn btn-outline" data-gr-copy>Copy</button></div>
        <p class="gr-valid">Balance ${money(balance)} · valid until ${dayText(card.expires_at?.slice(0, 10))} · usable in several orders</p>
        <p class="gr-how">Enter this code at checkout, in the “Discount code or gift card” field.</p>`
        : html`<p class="notice err">Your code cannot be displayed right now. Please <a href="/contact">contact us</a> and we will send it to you.</p>`}
      <div class="gr-btns"><button type="button" class="btn btn-outline" data-gr-print>Save as PDF</button><a class="btn btn-light" href="/products">Shop now</a></div>
    </div>
  </div>`;

