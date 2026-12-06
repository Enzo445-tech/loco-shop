// Formulaire de paiement Stripe (Payment Element : carte, Apple Pay, Google Pay, Link…)
// Utilisé par le paiement du panier (site.js) et l'achat d'une carte cadeau (giftcard.js).
// Le montant et le paiement sont créés par le serveur ; ici on affiche seulement le formulaire de Stripe,
// aux couleurs et à la police du site, puis on confirme le paiement.
(() => {
  // Couleurs et police du thème (réglées dans l'éditeur visuel)
  const theme = () => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    const bg = v('--bg', '#000000');
    const n = parseInt(bg.replace('#', '').slice(0, 6), 16);
    const light = Number.isFinite(n) && (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150;
    return { bg, fg: v('--fg', '#ffffff'), muted: v('--muted', '#8a8a8a'), line: v('--line', '#333333'), font: v('--mono', 'monospace'), light };
  };

  // Polices du site (fichiers @font-face de nos feuilles de style) pour que Stripe écrive comme le site
  const fonts = (family) => {
    const first = family.split(',')[0].replace(/["']/g, '').trim();
    const out = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules || []) {
        if (!(r instanceof CSSFontFaceRule)) continue;
        if (r.style.getPropertyValue('font-family').replace(/["']/g, '').trim() !== first) continue;
        const m = /url\(["']?([^"')]+)["']?\)/.exec(r.style.getPropertyValue('src'));
        if (!m) continue;
        const url = new URL(m[1], location.href);
        if (url.protocol !== 'https:') continue; // Stripe n'accepte que des polices en https
        out.push({ family: first, src: `url(${url.href})`, weight: r.style.getPropertyValue('font-weight') || '400' });
      }
    }
    return out.slice(0, 4);
  };

  const appearance = () => {
    const t = theme();
    const border = `1px solid ${t.line}`;
    return {
      theme: t.light ? 'stripe' : 'night',
      variables: {
        colorPrimary: t.fg, colorBackground: t.bg, colorText: t.fg, colorTextSecondary: t.muted, colorTextPlaceholder: t.muted,
        colorDanger: '#ff6b6b', fontFamily: t.font, fontSizeBase: '15px', borderRadius: '0px', spacingUnit: '4px', focusBoxShadow: 'none',
      },
      rules: {
        '.Input': { border, boxShadow: 'none', padding: '12px' },
        '.Input:focus': { border: `1px solid ${t.fg}`, boxShadow: 'none' },
        '.Tab': { border, boxShadow: 'none' },
        '.Tab:hover': { border: `1px solid ${t.muted}` },
        '.Tab--selected, .Tab--selected:focus, .Tab--selected:hover': { border: `1px solid ${t.fg}`, boxShadow: 'none' },
        '.AccordionItem': { border, boxShadow: 'none' },
        '.Block': { border, boxShadow: 'none' },
        '.Label': { color: t.muted },
      },
    };
  };

  const FAILED_LOAD = 'The payment form could not be loaded. Please check your connection and reload the page.';

  // Affiche le formulaire dans `box` ; `button` confirme le paiement.
  // opts : { publishableKey, clientSecret, totalCents, returnUrl, billing, onPaid, onError }
  // Renvoie { unmount } pour revenir aux coordonnées.
  function mount(box, button, opts) {
    const label = `Pay ${new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(opts.totalCents / 100)}`;
    if (!window.Stripe || !opts.publishableKey || !opts.clientSecret) { opts.onError(FAILED_LOAD); button.hidden = true; return { unmount() {} }; }
    const stripe = window.Stripe(opts.publishableKey, { locale: 'en' });
    const t = theme();
    const elements = stripe.elements({ clientSecret: opts.clientSecret, appearance: appearance(), fonts: fonts(t.font), loader: 'always' });
    const el = elements.create('payment', {
      layout: { type: 'tabs' },
      business: { name: 'LOCO Clothings' },
      defaultValues: { billingDetails: opts.billing || {} },
    });
    el.mount(box);
    let ready = false; let busy = false;
    button.hidden = false;
    button.disabled = true;
    button.textContent = label;
    el.on('ready', () => { ready = true; button.disabled = false; });
    el.on('loaderror', () => opts.onError(FAILED_LOAD));
    const pay = async () => {
      if (!ready || busy) return;
      busy = true; button.disabled = true; button.textContent = 'Processing…';
      try {
        // 3-D Secure s'ouvre dans une fenêtre de Stripe ; seuls certains moyens de paiement quittent la page (retour sur returnUrl)
        const { error, paymentIntent } = await stripe.confirmPayment({ elements, confirmParams: { return_url: opts.returnUrl }, redirect: 'if_required' });
        if (error) {
          opts.onError(error.type === 'card_error' || error.type === 'validation_error' ? error.message : 'The payment did not go through. Please try again or use another payment method.');
        } else if (paymentIntent && ['succeeded', 'processing', 'requires_capture'].includes(paymentIntent.status)) {
          await opts.onPaid();
          return;
        } else {
          opts.onError('The payment did not go through. Please try again or use another payment method.');
        }
      } catch {
        opts.onError('The payment did not go through. Please check your connection and try again.');
      }
      busy = false; button.disabled = false; button.textContent = label;
    };
    button.onclick = pay;
    return { unmount() { try { el.destroy(); } catch { /* ignoré */ } button.onclick = null; button.hidden = true; } };
  }

  window.LocoPay = { mount };
})();
