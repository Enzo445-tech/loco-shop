// Easter egg : « Virtual OS », un petit terminal caché derrière le copyright du pied de page (3 clics rapides).
// Commandes : /help, /shop, /play (jeu « Catch the Drop »), /clear, /exit. Chargé seulement à l'ouverture.
(() => {
  if (window.LocoTerminal) return;

  // ---------- Textes (validés par la propriétaire) ----------
  const END_LINES = [
    "You really thought you'd win a promo code? Cute.",
    'Game over. Your wallet is safe. For now.',
    'Congratulations! You won… absolutely nothing.',
    'Impressive. Your boss would be proud of how you spend your work hours.',
    "That score won't pay for a necklace. Just saying.",
    'Error 404: reward not found.',
    'You played. You lost. The shop is still open though.',
    "Real ones don't play games. They buy the drop.",
    'We checked: there is no prize. There never was.',
    'Nice try. The only discount here is on your dignity.',
    'High score saved. Nobody will ever see it.',
    "You found the secret. The secret is that there's no secret.",
    'This game is free. The chains are not.',
    'Still here? Go touch grass. Or buy a hoodie.',
    'Loading your reward… ███████░░░ 70%… just kidding.',
    'You lost faster than our last drop sold out.',
    'Plot twist: the real prize was the time you wasted.',
    "Try again. Or don't. We're not your mom.",
  ];
  const GOOD_LINE = "OK, you're good. Still no code though.";
  const FIFTH_LINE = "5 games in a row? We're starting to worry about you.";
  const WRONG_LINES = [
    'Command not found. Nice try though.',
    "That's not a command. That's a cry for help. Type /help.",
    'Error: user too creative.',
    "I don't know what that means, and honestly, neither do you.",
    "Typing random stuff won't unlock a discount.",
    "Access denied. Not because it's secret, just because it doesn't exist.",
    'Bold move. Wrong, but bold.',
    'Did you just try to hack us? With that?',
    "This incident will be reported. (It won't.)",
    'Unknown command. Have you tried turning yourself off and on again?',
    'Keyboard detected. Skills not detected.',
    'That command is sold out. Like everything else here.',
  ];
  const THREE_WRONG = '3 wrong commands in a row. Impressive consistency. Type /help, seriously.';
  const SPECIAL = [
    [/^sudo\b/, "Nice try. You're not the admin here."],
    [/^rm\s+-rf\b/, "You can't delete us. We tried."],
    [/\bhack/, 'Hacking in progress… ██████████ 100%… nothing happened.'],
    [/\b(promo|discount|code|coupon)s?\b/, 'Still no promo code. Stop asking.'],
    [/^(hello|hi|hey|yo|salut|bonjour)\b/, 'Hi. Now type something useful.'],
    [/\bfree\b/, 'Nothing is free. Except this terminal.'],
    [/\blove\b/, 'We love you too. Now go shopping.'],
  ];
  const COMMANDS = ['help', 'shop', 'play', 'clear', 'exit'];
  const GOOD_SCORE = 40;

  const pick = (list, last) => { let x; do { x = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && x === last); return x; };
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privé */ } } };

  // ---------- Fenêtre ----------
  const dlg = h('dialog', 'vos');
  dlg.setAttribute('aria-label', 'Virtual OS');
  const bar = h('div', 'vos-bar');
  const close = h('button', 'vos-x');
  close.type = 'button'; close.setAttribute('aria-label', 'Close');
  close.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6"/></svg>';
  bar.append(close, h('span', 'vos-title', 'virtual_os.exe'));
  const screen = h('div', 'vos-screen');
  const out = h('div', 'vos-out');
  out.setAttribute('role', 'log'); out.setAttribute('aria-live', 'polite');
  const line = h('form', 'vos-line');
  const input = h('input', 'vos-in');
  Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' });
  input.setAttribute('aria-label', 'Command'); input.setAttribute('autocorrect', 'off'); input.maxLength = 80;
  line.append(h('span', 'vos-prompt', '>'), input);
  const game = h('div', 'vos-game');
  game.hidden = true;
  screen.append(out, line, game);
  dlg.append(bar, screen);
  document.body.append(dlg);

  const print = (text, cls) => { const p = h('div', `vos-l ${cls || ''}`, text); out.append(p); screen.scrollTop = screen.scrollHeight; return p; };
  const blank = () => print(' ');

  let booted = false;
  let wrong = 0;
  let lastWrong = '';
  let lastEnd = '';
  let games = 0;
  let products = null;
  let shopShown = false;
  const history = [];
  let hIdx = 0;

  function boot() {
    out.replaceChildren();
    print('Virtual OS', 'vos-b');
    print(`(c) ${new Date().getFullYear()} LOCO Clothings`, 'vos-dim');
    blank();
    print('type /help to start');
    blank();
  }

  function open() {
    if (dlg.open) return;
    if (!booted) { boot(); booted = true; }
    dlg.showModal();
    // Sur téléphone, le clavier s'ouvre tout de suite pour taper
    setTimeout(() => input.focus(), 30);
  }
  function shut() { stopGame(true); dlg.close(); }

  close.addEventListener('click', shut);
  dlg.addEventListener('cancel', (e) => { if (playing) { e.preventDefault(); stopGame(true); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) shut(); }); // clic sur le fond flouté
  screen.addEventListener('click', () => { if (!playing && !getSelection().toString()) input.focus({ preventScroll: true }); });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx] || ''; }
    if (e.key === 'ArrowDown' && history.length) { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ''; }
  });
  line.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    input.value = '';
    if (!raw) return;
    history.push(raw); hIdx = history.length;
    print(`> ${raw}`, 'vos-me');
    run(raw);
  });

  // ---------- Commandes ----------
  function run(raw) {
    const cmd = raw.toLowerCase().replace(/\s+/g, ' ');
    if (cmd.startsWith('/')) {
      const name = cmd.slice(1).split(' ')[0];
      if (COMMANDS.includes(name)) { wrong = 0; return ({ help, shop, play, clear, exit: shut })[name](); }
      return miss();
    }
    // Après /shop : un numéro ou un nom ouvre le produit
    if (shopShown && products && products.length) {
      const n = /^\d{1,3}$/.test(cmd) ? Number(cmd) : 0;
      const p = n ? products[n - 1] : cmd.length >= 3 ? products.find((x) => x.name.toLowerCase().includes(cmd)) : null;
      if (p) { wrong = 0; print(`Opening ${p.name}…`); setTimeout(() => { location.href = p.url; }, 400); return; }
    }
    if (COMMANDS.includes(cmd)) { print(`Almost. It's /${cmd}. You were so close.`); blank(); return; }
    for (const [re, text] of SPECIAL) if (re.test(cmd)) { print(text); blank(); return; }
    miss();
  }

  function miss() {
    wrong += 1;
    if (wrong >= 3) { wrong = 0; print(THREE_WRONG); } else { lastWrong = pick(WRONG_LINES, lastWrong); print(lastWrong); }
    blank();
  }

  function help() {
    print('Available commands:');
    [['/help', 'show this list'], ['/shop', 'list the products'], ['/play', 'play Catch the Drop'], ['/clear', 'clear the screen'], ['/exit', 'close the terminal']]
      .forEach(([c, d]) => print(`  ${c.padEnd(8)}${d}`));
    blank();
  }

  function clear() { out.replaceChildren(); }

  async function shop() {
    const wait = print('Loading products…', 'vos-dim');
    try {
      const r = await fetch('/api/terminal/shop', { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error();
      products = (await r.json()).items || [];
    } catch { wait.textContent = 'Connection lost. Even the server needs a break.'; blank(); return; }
    wait.remove();
    if (!products.length) { print('Nothing here right now. Come back for the next drop.'); blank(); return; }
    products.forEach((p, i) => {
      const tag = p.available ? ` [AVAILABLE ${p.available}]` : p.soldOut ? ' [SOLD OUT]' : '';
      print(`${String(i + 1).padStart(2, '0')}  ${p.name}  ${p.price}${tag}`);
    });
    blank();
    print('Type a number to open a product.', 'vos-dim');
    blank();
    shopShown = true;
  }

  // ---------- Jeu « Catch the Drop » ----------
  const COLS = 30;
  const ROWS = 15;
  const BAG = '\\_LOCO_/';
  const ITEMS = ['-o-', '(O)', '[H]', '{T}', 'o|o'];
  const BAD = 'SOLD OUT';
  const pre = h('pre', 'vos-pre');
  const hud = h('div', 'vos-hud');
  const pads = h('div', 'vos-pads');
  const left = h('button', 'vos-pad', '←');
  const right = h('button', 'vos-pad', '→');
  left.type = right.type = 'button';
  left.setAttribute('aria-label', 'Left'); right.setAttribute('aria-label', 'Right');
  pads.append(left, right);
  const hint = h('div', 'vos-hint', 'Catch the pieces · avoid SOLD OUT · 3 lives · ← → to move · ESC to quit');
  game.append(h('div', 'vos-b', 'CATCH THE DROP'), hud, pre, pads, hint);

  let playing = false;
  let st = null;
  let raf = 0;
  const keys = { l: false, r: false };

  function play() {
    if (playing) return;
    input.blur();
    out.hidden = true;
    playing = true;
    st = { x: Math.floor((COLS - BAG.length) / 2), items: [], score: 0, lives: 3, fall: 0, move: 0, speed: 210, t: performance.now(), over: false, flash: 0 };
    line.hidden = true;
    game.hidden = false;
    screen.scrollTop = 0;
    draw();
    raf = requestAnimationFrame(loop);
  }

  function spawn() {
    const bad = Math.random() < Math.min(0.32, 0.16 + st.score / 300);
    const text = bad ? BAD : ITEMS[Math.floor(Math.random() * ITEMS.length)];
    const x = Math.floor(Math.random() * (COLS - text.length + 1));
    // Pas deux objets collés sur la même ligne du haut
    if (st.items.some((it) => it.y === 0 && Math.abs(it.x - x) < 9)) return;
    st.items.push({ x, y: 0, text, bad });
  }

  function loop(now) {
    if (!playing) return;
    const dt = Math.min(100, now - st.t); st.t = now;
    // Déplacement du sac (touche maintenue)
    st.move += dt;
    const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    if (dir && st.move >= 55) { st.move = 0; st.x = Math.max(0, Math.min(COLS - BAG.length, st.x + dir)); }
    if (!dir) st.move = 55;
    // Chute
    st.fall += dt;
    if (st.fall >= st.speed) {
      st.fall = 0;
      st.items.forEach((it) => { it.y += 1; });
      const row = ROWS - 1;
      st.items = st.items.filter((it) => {
        if (it.y < row) return true;
        if (it.y === row && it.x < st.x + BAG.length && it.x + it.text.length > st.x) {
          if (it.bad) { st.lives -= 1; st.flash = 4; } else { st.score += 1; st.speed = Math.max(70, 210 - st.score * 3.5); }
          return false;
        }
        return it.y <= row;
      });
      if (Math.random() < 0.55) spawn();
      if (st.flash) st.flash -= 1;
      if (st.lives <= 0) return stopGame(false);
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  function draw() {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(' '));
    st.items.forEach((it) => { if (it.y >= 0 && it.y < ROWS) for (let i = 0; i < it.text.length; i++) grid[it.y][it.x + i] = it.text[i]; });
    for (let i = 0; i < BAG.length; i++) grid[ROWS - 1][st.x + i] = BAG[i];
    pre.textContent = `+${'-'.repeat(COLS)}+\n${grid.map((r) => `|${r.join('')}|`).join('\n')}\n+${'-'.repeat(COLS)}+`;
    pre.classList.toggle('is-hit', st.flash > 0);
    const best = Math.max(Number(store.get('loco_vos_best')) || 0, st.score);
    hud.textContent = `SCORE ${String(st.score).padStart(3, '0')}   BEST ${String(best).padStart(3, '0')}   LIVES ${'■'.repeat(Math.max(0, st.lives))}${'□'.repeat(3 - Math.max(0, st.lives))}`;
  }

  function stopGame(quit) {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(raf);
    keys.l = keys.r = false;
    game.hidden = true;
    line.hidden = false;
    out.hidden = false;
    if (quit) { print('Game aborted. Coward.', 'vos-dim'); blank(); setTimeout(() => input.focus({ preventScroll: true }), 30); return; }
    games += 1;
    const prev = Number(store.get('loco_vos_best')) || 0;
    const record = st.score > prev;
    if (record) store.set('loco_vos_best', String(st.score));
    print('GAME OVER', 'vos-b');
    print(`Score: ${st.score}   Best: ${Math.max(prev, st.score)}${record ? '   (new record)' : ''}`);
    blank();
    let text;
    if (games === 5) text = FIFTH_LINE;
    else if (record && st.score >= GOOD_SCORE) text = GOOD_LINE;
    else { text = pick(END_LINES, lastEnd); lastEnd = text; }
    print(text, 'vos-b');
    blank();
    print('Type /play to try again.', 'vos-dim');
    blank();
    setTimeout(() => input.focus({ preventScroll: true }), 30);
  }

  // Clavier pendant la partie
  dlg.addEventListener('keydown', (e) => {
    if (!playing) return;
    if (['ArrowLeft', 'a', 'q', 'A', 'Q'].includes(e.key)) { keys.l = true; e.preventDefault(); }
    if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.r = true; e.preventDefault(); }
  });
  dlg.addEventListener('keyup', (e) => {
    if (['ArrowLeft', 'a', 'q', 'A', 'Q'].includes(e.key)) keys.l = false;
    if (['ArrowRight', 'd', 'D'].includes(e.key)) keys.r = false;
  });
  // Doigt : boutons ← → (maintenir) ou toucher la moitié gauche / droite du jeu
  const hold = (el, k) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[k] = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { keys[k] = false; }));
  };
  hold(left, 'l'); hold(right, 'r');
  pre.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = pre.getBoundingClientRect();
    const k = e.clientX < r.left + r.width / 2 ? 'l' : 'r';
    keys[k] = true;
    const up = () => { keys[k] = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('blur', () => { keys.l = keys.r = false; });

  window.LocoTerminal = { open };
})();
