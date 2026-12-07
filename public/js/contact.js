// Page Contact en forme de conversation : LOCO Clothings pose les questions une par une,
// le client répond en bas. Envoi sur POST /contact (réponse JSON). Sans JavaScript : formulaire simple.
(() => {
  const chat = document.querySelector('[data-chat]');
  if (!chat) return;
  const $ = (s, r = chat) => r.querySelector(s);
  const thread = $('[data-thread]');
  const bar = $('[data-bar]');
  const chipsBox = $('[data-chips]');
  const inputForm = $('[data-input]');
  const field = $('[data-field]');
  const siteKey = chat.dataset.key || '';
  const preview = location.search.includes('_preview=1');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  document.querySelector('[data-plain]').hidden = true;
  chat.hidden = false;

  const TOPICS = ['My order', 'Returns', 'A product', 'Collab', 'Other'];
  const NO_ORDER = "I don't have it";
  let a = {}; // réponses
  let editing = null;
  let started = false;
  let busy = false;
  const first = () => (a.name || '').split(/\s+/)[0];

  const STEPS = [
    { k: 'name', ask: () => ["Hi. What's your name?"], max: 100, auto: 'name', ph: 'Your name',
      check: (v) => (v ? '' : 'Just your first name is fine.') },
    { k: 'email', ask: () => [`Nice to meet you, ${first()}. What's your email, so we can answer you?`], max: 200, auto: 'email', mode: 'email', ph: 'you@example.com',
      check: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : "Hmm, that email doesn't look right. Can you check it?") },
    { k: 'topic', ask: () => ["What's it about?"], chips: TOPICS, only: true },
    { k: 'order', when: () => a.topic === 'My order', ask: () => ["What's your order number? You'll find it in your confirmation email."],
      chips: [NO_ORDER], max: 20, ph: 'e.g. #104', mode: 'numeric',
      check: (v) => (/^(?:#|n°|no\.?)?\s*\d{1,7}$/i.test(v) ? '' : 'An order number looks like #104. Can you check it?'),
      clean: (v) => `#${v.replace(/\D/g, '')}` },
    { k: 'message', area: true, max: 5000, ph: 'Type your message…', check: (v) => (v ? '' : 'Write us a few words first.'),
      ask: () => ({
        'My order': ["Thanks. What's going on with your order?"],
        Returns: [{ returns: true }, "Something else? Tell us everything here."],
        'A product': ['Which piece, and what would you like to know?'],
        Collab: ['Love that. Tell us about you and your idea. Links to your work are welcome.'],
      }[a.topic] || ['Got it. Now tell us everything.']) },
    { k: 'send', final: true, ask: () => ['Ready to send?'] },
  ];
  const active = () => STEPS.filter((s) => !s.when || s.when());
  const current = () => active().find((s) => !(s.k in a));

  // ---------- Anti-robots (Turnstile), invisible sauf en cas de doute ----------
  let widget = null;
  const captchaBox = document.createElement('div');
  captchaBox.className = 'ct-captcha';
  thread.after(captchaBox);
  if (siteKey && !preview) {
    const render = () => { try { widget = window.turnstile.render(captchaBox, { sitekey: siteKey, appearance: 'interaction-only', theme: 'auto', language: 'en' }); } catch { widget = 'failed'; } };
    if (window.turnstile) render();
    else {
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true; sc.onload = render; sc.onerror = () => { widget = 'failed'; };
      document.head.append(sc);
    }
  }
  const captchaToken = async () => {
    if (!siteKey) return '';
    for (let i = 0; i < 40; i++) {
      if (widget === 'failed') return '';
      const t = widget && window.turnstile ? window.turnstile.getResponse(widget) : '';
      if (t) return t;
      await new Promise((r) => setTimeout(r, 200));
    }
    return '';
  };

  // ---------- Bulles ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const who = (shop) => el('p', `ct-who${shop ? '' : ' r'}`, shop ? 'LOCO CLOTHINGS' : 'YOU');
  const shopBubble = (m) => {
    if (m && m.returns) {
      const b = el('div', 'ct-b shop');
      b.append('For a return or an exchange, the fastest way is our return form. It only takes a few minutes.');
      const l = el('a', 'ct-link', 'Start a return');
      l.href = '/returns'; l.insertAdjacentHTML('beforeend', ' <span aria-hidden="true">→</span>');
      b.append(l);
      return b;
    }
    return el('div', 'ct-b shop', m);
  };
  const shopGroup = (msgs) => { const f = document.createDocumentFragment(); f.append(who(true)); msgs.forEach((m) => f.append(shopBubble(m))); return f; };
  const answerText = (s) => (s.k === 'order' && !a.order ? NO_ORDER : a[s.k]);
  const youGroup = (s) => {
    const f = document.createDocumentFragment();
    f.append(who(false));
    const b = el('button', 'ct-b you', answerText(s));
    b.type = 'button';
    b.title = 'Change this answer';
    b.addEventListener('click', () => edit(s));
    f.append(b);
    return f;
  };
  const typing = () => { const t = el('div', 'ct-typing'); t.append(el('i'), el('i'), el('i')); return t; };
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
  // Les messages défilent dans la fenêtre ; la page ne bouge que si la fenêtre n'est pas entièrement visible (téléphone)
  const reveal = (node) => {
    if (!node) return;
    const behavior = calm ? 'auto' : 'smooth';
    thread.scrollTo({ top: thread.scrollHeight, behavior });
    const r = chat.getBoundingClientRect();
    if (started && (r.bottom > innerHeight + 1 || r.top < 0)) chat.scrollIntoView({ block: 'nearest', behavior });
  };

  // Carte finale : case d'acceptation + Envoyer
  const sendCard = () => {
    const c = el('div', 'ct-b shop ct-send');
    const lab = el('label', 'consent');
    const box = el('input'); box.type = 'checkbox'; box.name = 'consent';
    const txt = el('span');
    txt.innerHTML = 'I accept the <a href="/page/terms-and-conditions">Terms and Conditions</a> and the <a href="/page/privacy-policy">Privacy Policy</a>, and I authorize LOCO Clothings to process my data in order to respond to my message.';
    lab.append(box, txt);
    const err = el('p', 'ct-err'); err.hidden = true;
    box.addEventListener('change', () => { if (box.checked) err.hidden = true; });
    const btn = el('button', 'btn btn-light', 'Send message');
    btn.type = 'button';
    btn.addEventListener('click', () => send(box, btn, err));
    c.append(lab, err, btn);
    return c;
  };

  // Redessine la conversation ; « fresh » = les nouvelles questions arrivent avec les petits points
  async function render(fresh) {
    // Les bulles déjà affichées ne rejouent pas leur petite animation (sinon tout « saute » à chaque réponse)
    const old = new Set([...thread.querySelectorAll('.ct-b')].map((b) => b.textContent));
    const still = () => thread.querySelectorAll('.ct-b:not(.ct-still)').forEach((b) => { if (old.has(b.textContent)) b.classList.add('ct-still'); });
    thread.textContent = '';
    for (const s of active()) {
      if (!(s.k in a)) {
        const ask = s.ask();
        if (fresh && started) {
          thread.append(who(true));
          still();
          const t = typing(); thread.append(t); reveal(t);
          await wait(650);
          t.previousSibling.remove(); t.remove();
        }
        thread.append(shopGroup(ask));
        if (s.final) thread.append(sendCard());
        break;
      }
      thread.append(shopGroup(s.ask()));
      if (s.k !== 'send') thread.append(youGroup(s));
    }
    still();
    setBar();
    reveal(thread.lastElementChild);
  }

  function setBar() {
    const s = editing || current();
    bar.hidden = !s || s.final;
    if (!s || s.final) return;
    chipsBox.textContent = '';
    chipsBox.hidden = !s.chips;
    (s.chips || []).forEach((label) => {
      const b = el('button', `ct-chip${a[s.k] === label ? ' on' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => answer(s, label, true));
      chipsBox.append(b);
    });
    inputForm.hidden = Boolean(s.only);
    if (s.only) return;
    field.value = editing ? (s.k === 'order' && !a.order ? '' : a[s.k] || '') : '';
    field.placeholder = s.ph || '';
    field.maxLength = s.max || 200;
    field.setAttribute('autocomplete', s.auto || 'off');
    field.setAttribute('inputmode', s.mode || 'text');
    field.setAttribute('autocapitalize', s.mode === 'email' ? 'off' : 'sentences');
    field.setAttribute('enterkeyhint', s.area ? 'enter' : 'send');
    inputForm.classList.toggle('area', Boolean(s.area));
    grow();
    hint('');
    if (fine || started) field.focus({ preventScroll: true });
  }

  const hintEl = el('p', 'ct-hint'); hintEl.hidden = true;
  inputForm.before(hintEl);
  function hint(t) { hintEl.textContent = t; hintEl.hidden = !t; }

  function grow() { field.style.height = 'auto'; field.style.height = `${Math.min(field.scrollHeight, 180)}px`; }
  field.addEventListener('input', grow);
  field.addEventListener('keydown', (e) => {
    const s = editing || current();
    if (e.key !== 'Enter' || e.isComposing) return;
    // Message : Entrée = nouvelle ligne (⌘ / Ctrl + Entrée envoie) ; autres questions : Entrée envoie
    if (s?.area && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    inputForm.requestSubmit();
  });
  inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const s = editing || current();
    if (!s || s.only || busy) return;
    const v = field.value.trim();
    const bad = s.check ? s.check(v) : '';
    if (bad) { hint(bad); field.focus(); return; }
    answer(s, s.clean ? s.clean(v) : v);
  });

  function answer(s, v, chip) {
    started = true;
    if (s.k === 'order' && chip) v = '';
    const wasEditing = Boolean(editing);
    a[s.k] = v;
    // Sujet changé : la question du numéro de commande et le message sont reposés si besoin
    if (s.k === 'topic' && wasEditing) { if (v !== 'My order') delete a.order; }
    editing = null;
    render(!wasEditing || !current() || current().k !== 'send');
  }

  function edit(s) {
    if (busy || s.k === 'send') return;
    editing = s;
    delete a.send;
    started = true;
    setBar();
    hint('Changing your answer.');
    reveal(bar);
  }

  async function send(box, btn, err) {
    if (busy) return;
    const show = (t) => { err.textContent = t; err.hidden = !t; };
    if (!box.checked) { show('Please accept the terms to send your message.'); return; }
    if (preview) { show('Preview: messages are not sent from the editor.'); return; }
    show('');
    busy = true; btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const fd = new FormData();
      fd.set('name', a.name); fd.set('email', a.email); fd.set('topic', a.topic || '');
      fd.set('order', a.order || ''); fd.set('message', a.message); fd.set('consent', 'on'); fd.set('website', '');
      fd.set('cf-turnstile-response', await captchaToken());
      const r = await fetch('/contact', { method: 'POST', body: fd, headers: { accept: 'application/json' } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) {
        show(d.error || (r.status === 429 ? 'Too many messages in a short time. Please wait a minute and try again.' : 'Something went wrong. Please try again in a moment.'));
        if (widget && widget !== 'failed' && window.turnstile) window.turnstile.reset(widget);
        busy = false; btn.disabled = false; btn.textContent = 'Send message';
        return;
      }
      a.send = true;
      done(false);
    } catch {
      show('Something went wrong. Please check your connection and try again.');
      busy = false; btn.disabled = false; btn.textContent = 'Send message';
    }
  }

  // Message envoyé
  async function done(fromPage) {
    if (!fromPage) {
      thread.querySelector('.ct-send')?.remove();
      thread.append(who(false), el('div', 'ct-b you', 'Send'));
      thread.append(who(true));
      const t = typing(); thread.append(t); reveal(t);
      await wait(800);
      t.previousSibling.remove(); t.remove();
    }
    const msgs = fromPage
      ? ["Your message has been sent. We'll get back to you within 24 to 48 hours."]
      : [`Thanks, ${first()}. Your message is on its way.`, `We'll answer you at ${a.email} within 24 to 48 hours. Check your spam folder too, just in case.`];
    thread.append(shopGroup(msgs));
    const again = el('button', 'ct-again', 'Send another message');
    again.type = 'button';
    again.addEventListener('click', () => {
      const keep = { name: a.name, email: a.email };
      a = fromPage ? {} : keep; editing = null; busy = false; started = true;
      if (widget && widget !== 'failed' && window.turnstile) window.turnstile.reset(widget);
      render(true);
    });
    thread.append(again);
    bar.hidden = true;
    reveal(again);
  }

  if (chat.dataset.sent) {
    history.replaceState(null, '', location.pathname);
    done(true);
  } else render(false);
})();
