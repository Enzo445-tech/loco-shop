// Cartes cadeaux : page d'achat (/gift-card), attente du paiement, page du cadeau (/gift/…)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const money = (c) => `€${(c / 100).toFixed(2)}`;
  const tier = (c) => (c >= 10000 ? 'black' : c >= 5000 ? 'solid' : 'outline');

  // ---------- Achat ----------
  const buy = $('[data-gift-buy]');
  if (buy) {
    const form = $('[data-gb-form]', buy);
    const card = $('[data-gc]', buy);
    const err = $('[data-gb-error]', buy);
    const btn = $('[data-gb-submit]', buy);
    const pay = $('[data-gb-pay]', buy);
    const payErr = $('[data-gb-pay-error]', buy);
    const SAVE = 'loco_gift_buy';
    let sumup = null;

    const show = () => {
      const a = Number(form.elements.amount.value);
      const n = String(a / 100);
      card.className = `gc gc-${tier(a)}`;
      card.dataset.len = String(n.length);
      $('[data-gc-n]', card).textContent = n;
      $('[data-gc-eur]', card).textContent = n;
      $('[data-gb-price]', buy).textContent = money(a);
      card.animate?.([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'amount') show(); });
    const msg = $('[data-gb-msg]', buy);
    const count = () => { $('[data-gb-count]', buy).textContent = `${msg.value.length} / 300`; };
    msg.addEventListener('input', count);

    // Saisie gardée si la page est rechargée
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE) || '{}');
      for (const [k, v] of Object.entries(saved)) {
        const el = form.elements[k];
        if (!el || k === 'terms') continue;
        if (k === 'amount') { const r = $(`input[name=amount][value="${CSS.escape(String(v))}"]`, form); if (r) r.checked = true; } else el.value = v;
      }
      show(); count();
    } catch { /* ignoré */ }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      // Champ manquant : message visible sur la page (Safari sur iPhone n'affiche souvent pas la bulle du navigateur)
      const bad = [...form.elements].find((el) => el.willValidate && !el.checkValidity());
      if (bad) {
        const name = bad.closest('label')?.querySelector('.label')?.textContent.trim();
        err.textContent = bad.name === 'terms' ? 'Please accept the Terms and Conditions to continue.'
          : bad.validity.valueMissing ? `Please fill in “${name}”.`
          : bad.type === 'email' ? `Please check “${name}”: this email address does not look right.`
          : `Please check “${name}”.`;
        err.hidden = false;
        bad.focus({ preventScroll: true });
        bad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const f = form.elements;
      const body = { amount: Number(f.amount.value), to_name: f.to_name.value, to_email: f.to_email.value, message: f.message.value, send_on: f.send_on.value,
        buyer_name: f.buyer_name.value, buyer_email: f.buyer_email.value, terms: f.terms.checked };
      try { const { terms, ...keep } = body; sessionStorage.setItem(SAVE, JSON.stringify(keep)); } catch { /* ignoré */ }
      btn.disabled = true; btn.textContent = 'Please wait…';
      try {
        const r = await fetch('/api/gift-cards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Something went wrong.');
        form.hidden = true; pay.hidden = false;
        const when = f.send_on.value ? new Date(`${f.send_on.value}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'today';
        $('[data-gb-summary]', buy).textContent = `${money(body.amount)} gift card for ${body.to_name} (${body.to_email}), sent on ${when}.`;
        mount(data);
        pay.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        btn.disabled = false; btn.textContent = 'Buy now';
      }
    });
    $('[data-gb-edit]', buy).addEventListener('click', () => {
      try { sumup?.unmount(); } catch { /* ignoré */ }
      sumup = null; pay.hidden = true; payErr.hidden = true; form.hidden = false;
    });

    function mount(data) {
      if (!window.SumUpCard) { payErr.textContent = 'The payment form could not be loaded. Please check your connection and reload the page.'; payErr.hidden = false; return; }
      sumup = window.SumUpCard.mount({
        id: 'sumup-card', checkoutId: data.checkoutId, email: data.email, amount: (data.totalCents / 100).toFixed(2),
        currency: 'EUR', locale: 'en-GB', showFooter: false,
        onResponse: async (type, b) => {
          if (type === 'success') { payErr.hidden = true; await confirm(data.token); }
          else if (type === 'error' || type === 'fail') {
            const m = b && (b.message || b.error_message);
            payErr.textContent = 'The payment did not go through' + (m ? `: ${m}` : '.') + ' Please check your card details or try another card.';
            payErr.hidden = false;
          }
        },
      });
    }
    async function confirm(token) {
      for (let i = 0; i < 6; i++) {
        try {
          const r = await fetch(`/api/gift-cards/${encodeURIComponent(token)}/verify`, { method: 'POST' });
          const d = await r.json();
          if (d.status === 'paid') break;
          if (d.status === 'failed') { payErr.textContent = 'The payment was declined. Please try again.'; payErr.hidden = false; return; }
        } catch { /* nouvel essai */ }
        await new Promise((res) => setTimeout(res, 1500));
      }
      try { sessionStorage.removeItem(SAVE); } catch { /* ignoré */ }
      location.href = `/gift-card/order/${encodeURIComponent(token)}`;
    }
  }

  // ---------- Paiement pas encore confirmé : on revérifie quelques fois ----------
  const wait = $('[data-gift-wait]');
  if (wait) {
    let n = 0;
    const tick = async () => {
      n += 1;
      try {
        const r = await fetch(`/api/gift-cards/${encodeURIComponent(wait.dataset.giftOrder)}/verify`, { method: 'POST' });
        const d = await r.json();
        if (d.status === 'paid') { location.reload(); return; }
        if (d.status === 'failed') { $('[data-gift-wait-msg]').textContent = 'The payment did not go through. No money was taken. You can try again from the gift card page.'; return; }
      } catch { /* nouvel essai */ }
      if (n < 10) setTimeout(tick, 2000);
      else $('[data-gift-wait-msg]').textContent = 'Your payment is still being confirmed. You will receive an email as soon as it is done.';
    };
    setTimeout(tick, 1200);
  }

  // ---------- Page du cadeau ----------
  const rv = $('[data-gift-reveal]');
  if (rv) {
    const flip = $('[data-gr-flip]', rv);
    const after = $('[data-gr-after]', rv);
    const turn = () => {
      if (flip.classList.contains('is-on')) return;
      flip.classList.add('is-on');
      flip.setAttribute('aria-label', 'Your gift card');
      $('[data-gr-hint]', rv).hidden = true;
      setTimeout(() => { after.hidden = false; requestAnimationFrame(() => after.classList.add('is-on')); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
    };
    flip.addEventListener('click', turn);
    $('[data-gr-copy]', rv)?.addEventListener('click', async (e) => {
      const code = $('[data-gr-code]', rv).textContent.trim();
      try { await navigator.clipboard.writeText(code); } catch {
        const r = document.createRange(); r.selectNodeContents($('[data-gr-code]', rv)); getSelection().removeAllRanges(); getSelection().addRange(r);
      }
      e.target.textContent = 'Copied';
      setTimeout(() => { e.target.textContent = 'Copy'; }, 1800);
    });
    $('[data-gr-print]', rv)?.addEventListener('click', () => { turn(); setTimeout(() => print(), 700); });
  }
})();
