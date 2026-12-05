// Cartes cadeaux : page d'achat (/gift-card), attente du paiement, page du cadeau (/gift/…)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const money = (c) => `€${(c / 100).toFixed(2)}`;

  // ---------- Achat ----------
  const buy = $('[data-gift-buy]');
  if (buy) {
    const form = $('[data-gb-form]', buy);
    const stack = $('.gstack', buy);
    const err = $('[data-gb-error]', buy);
    const btn = $('[data-gb-submit]', buy);
    const pay = $('[data-gb-pay]', buy);
    const payErr = $('[data-gb-pay-error]', buy);
    const SAVE = 'loco_gift_buy';
    let sumup = null;

    const show = () => {
      const a = Number(form.elements.amount.value);
      // Le montant choisi reste net, les deux autres cartes s'atténuent
      stack.dataset.sel = String(a);
      for (const c of stack.querySelectorAll('[data-gs]')) c.classList.toggle('is-on', c.dataset.gs === String(a));
      $('[data-gb-price]', buy).textContent = money(a);
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'amount') show(); });
    const msg = $('[data-gb-msg]', buy);
    const count = () => { $('[data-gb-count]', buy).textContent = `${msg.value.length} / 300`; };
    msg.addEventListener('input', count);

    // ---------- Calendrier « Send on » (dans le style du site) ----------
    const datePicker = (root) => {
      const input = root.querySelector('input[name=send_on]');
      const btn = root.querySelector('[data-gdp-btn]');
      const text = root.querySelector('[data-gdp-text]');
      const pop = root.querySelector('[data-gdp-pop]');
      const MIN = root.dataset.min; const MAX = root.dataset.max;
      const D = (iso) => new Date(`${iso}T12:00:00Z`);
      const iso = (d) => d.toISOString().slice(0, 10);
      const add = (v, n) => { const d = D(v); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
      const clamp = (v) => (!/^\d{4}-\d{2}-\d{2}$/.test(v || '') || v < MIN ? MIN : v > MAX ? MAX : v);
      const label = (v) => (v === MIN ? 'Today' : D(v).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
      let month = MIN.slice(0, 7); let focus = MIN;
      const set = (v) => { input.value = clamp(v); text.textContent = label(input.value); };
      const draw = () => {
        const first = D(`${month}-01`);
        const lead = (first.getUTCDay() + 6) % 7; // lundi en premier
        const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
        const title = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        const canPrev = month > MIN.slice(0, 7); const canNext = month < MAX.slice(0, 7);
        let cells = '';
        for (let i = 0; i < lead; i++) cells += '<span></span>';
        for (let d = 1; d <= days; d++) {
          const v = `${month}-${String(d).padStart(2, '0')}`;
          const off = v < MIN || v > MAX;
          cells += `<button type="button" data-d="${v}" class="${v === input.value ? 'is-sel' : ''}${v === MIN ? ' is-today' : ''}" ${off ? 'disabled' : ''} tabindex="${v === focus ? 0 : -1}" aria-pressed="${v === input.value}" aria-label="${D(v).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}">${d}</button>`;
        }
        pop.innerHTML = `<div class="gdp-head"><button type="button" data-m="-1" aria-label="Previous month" ${canPrev ? '' : 'disabled'}>‹</button><b>${title}</b><button type="button" data-m="1" aria-label="Next month" ${canNext ? '' : 'disabled'}>›</button></div>
          <div class="gdp-wd" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
          <div class="gdp-grid">${cells}</div>
          <div class="gdp-foot"><button type="button" data-today>Today</button><span>Sent in the morning, Paris time</span></div>`;
      };
      const open = () => {
        focus = input.value; month = focus.slice(0, 7); draw();
        pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
        pop.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        pop.querySelector(`[data-d="${focus}"]`)?.focus({ preventScroll: true });
      };
      const close = (back) => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (back) btn.focus(); };
      const pick = (v) => { set(v); close(true); };
      btn.addEventListener('click', () => (pop.hidden ? open() : close()));
      pop.addEventListener('click', (e) => {
        e.stopPropagation(); // le contenu est redessiné : le clic ne doit pas être pris pour un clic à côté
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.d) pick(b.dataset.d);
        else if (b.dataset.today !== undefined) pick(MIN);
        else if (b.dataset.m) { const d = D(`${month}-15`); d.setUTCMonth(d.getUTCMonth() + Number(b.dataset.m)); month = iso(d).slice(0, 7); focus = clamp(`${month}-01`); draw(); }
      });
      pop.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
        const cur = document.activeElement?.dataset?.d; if (!cur) return;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!step) return;
        e.preventDefault();
        focus = clamp(add(cur, step)); month = focus.slice(0, 7); draw();
        pop.querySelector(`[data-d="${focus}"]`)?.focus();
      });
      document.addEventListener('click', (e) => { if (!pop.hidden && !root.contains(e.target)) close(); });
      set(input.value);
      return { set };
    };
    const gdp = datePicker($('[data-gdp]', buy));

    // Saisie gardée si la page est rechargée
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE) || '{}');
      for (const [k, v] of Object.entries(saved)) {
        const el = form.elements[k];
        if (!el || k === 'terms') continue;
        if (k === 'amount') { const r = $(`input[name=amount][value="${CSS.escape(String(v))}"]`, form); if (r) r.checked = true; } else if (k === 'send_on') gdp.set(v); else el.value = v;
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
