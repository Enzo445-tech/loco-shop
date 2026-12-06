// Script chargé dans l'aperçu de l'éditeur : survol et clic sur les zones modifiables
(() => {
  if (window.parent === window) return;
  const LABELS = { banner: "Bandeau d'annonce", header: 'En-tête : logo et menu', footer: 'Pied de page', page: 'Contenu de la page', notfound: 'Page introuvable (404)', closed: 'Page boutique fermée', cookies: 'Bandeau cookies', welcome: 'Pop-up de bienvenue', home: 'Section' };
  const style = document.createElement('style');
  style.textContent = `
    [data-section]{position:relative;cursor:pointer}
    [data-section]::after{content:"";position:absolute;inset:0;pointer-events:none;outline:2px solid transparent;outline-offset:-2px;transition:outline-color .12s;z-index:60}
    [data-section]:hover::after{outline-color:#005bd3}
    [data-section].ed-on::after{outline:3px solid #005bd3}
    .ed-tag{position:absolute;z-index:61;top:0;left:0;background:#005bd3;color:#fff;font:600 12px/1 -apple-system,system-ui,sans-serif;padding:5px 8px;pointer-events:none;opacity:0;transition:opacity .12s;text-transform:none;letter-spacing:0}
    [data-section]:hover>.ed-tag,[data-section].ed-on>.ed-tag{opacity:1}
    .hdr[data-section]{position:sticky}
    .cookie-bar[data-section],.wc[data-section]{position:fixed}
    .wc[data-section]::after{display:none}
    [data-section=home],[data-section=page],[data-section=footer]{scroll-margin-top:90px}`;
  document.head.append(style);
  const send = (msg) => window.parent.postMessage({ source: 'loco-frame', ...msg }, location.origin);
  document.querySelectorAll('[data-section]').forEach((el) => {
    const tag = document.createElement('span');
    tag.className = 'ed-tag';
    tag.textContent = el.dataset.label || LABELS[el.dataset.section] || 'Section';
    el.prepend(tag);
  });
  // Un clic sélectionne la zone (les liens et boutons du site sont désactivés dans l'aperçu)
  document.addEventListener('click', (e) => {
    const sec = e.target.closest('[data-section]');
    if (e.target.closest('[data-dot], [data-thumb], [data-menu-toggle], [data-mnav-sub], [data-mnav-back], [data-dd-btn]') && !e.target.closest('a')) {
      if (sec) send({ type: 'select', section: sec.dataset.section, id: sec.dataset.id || '' });
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (!sec) return;
    // Bouton d'une section de l'accueil : l'éditeur ouvre directement le champ de son texte
    const btn = sec.dataset.section === 'home' ? e.target.closest('a.btn, a.explore, .waitlist button') : null;
    const slide = btn && btn.closest('[data-slide]');
    send({ type: 'select', section: sec.dataset.section, id: sec.dataset.id || '',
      field: btn ? (btn.closest('.waitlist') ? 'waitlist_button' : 'button') : '',
      slide: slide ? [...slide.parentNode.children].indexOf(slide) : -1 });
  }, true);
  document.addEventListener('submit', (e) => e.preventDefault(), true);
  // Garder la position après un rechargement
  const K = `ed-scroll:${location.pathname}`;
  try { const y = sessionStorage.getItem(K); if (y) requestAnimationFrame(() => scrollTo(0, +y)); } catch { /* ignoré */ }
  addEventListener('scroll', () => { try { sessionStorage.setItem(K, String(scrollY)); } catch { /* ignoré */ } }, { passive: true });
  // Ordres de l'éditeur
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.source !== 'loco-editor') return;
    const { type, section, id, slide } = e.data;
    if (type === 'highlight') {
      const bar = document.querySelector('[data-cookie-bar]');
      if (bar) bar.hidden = section !== 'cookies';
      if (window.locoFxPreview) window.locoFxPreview(section === 'fx' ? (e.data.step || 'snow') : null);
      if (window.locoWelcomePreview) window.locoWelcomePreview(section === 'welcome' ? (e.data.step || 'form') : null);
      document.querySelectorAll('.ed-on').forEach((x) => x.classList.remove('ed-on'));
      const el = document.querySelector(`[data-section="${section}"]${id ? `[data-id="${CSS.escape(id)}"]` : ''}`);
      if (el) {
        el.classList.add('ed-on');
        // Défilement de la page seule (scrollIntoView ferait aussi bouger l'éditeur autour de l'aperçu)
        if (e.data.scroll) {
          const r = el.getBoundingClientRect();
          const y = section === 'footer' ? scrollY + r.bottom - innerHeight : scrollY + r.top;
          const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
          scrollTo({ top: Math.min(max, Math.max(0, y)), behavior: 'smooth' });
        }
        if (slide != null) el.querySelector('[data-slider]')?.goTo?.(slide);
      }
    }
  });
  send({ type: 'ready', path: location.pathname });
})();
