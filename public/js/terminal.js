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
    'Your reflexes called. They want a refund.',
    'Sold out. Just like your chances.',
    'The bag is empty. So is your excuse.',
    'That was painful to watch.',
    'Even our mannequins play better.',
    'You dropped more than you caught. Iconic.',
    'Game over. The hoodies are disappointed.',
    'Not bad for someone who should be working.',
    'Somewhere, a necklace hit the floor because of you.',
    'Practice makes perfect. You need a lot of practice.',
    'Your score has been sent to your mom.',
    "Legends say you're still missing that last piece.",
  ];
  const ZERO_LINE = 'Zero. Impressive in its own way.';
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
    'Nope.',
    'Interesting. Wrong, but interesting.',
    'Even autocorrect gave up on you.',
    'Our servers laughed. Then crashed.',
    'That command was discontinued in 1998.',
    'Command not found. Neither is your sense of direction.',
    "I'm a terminal, not a mind reader.",
    'Close. Not really. But close.',
    'Syntax error. Life error. Pick one.',
    "That's not how any of this works.",
    "Have you considered /help? It's right there.",
    'Computer says no.',
    'Request denied by the fashion police.',
    'You type like you dress. Bold.',
    'Wrong. But we admire the confidence.',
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
    [/^(thanks|thank you|thx|merci)\b/, "You're welcome. Now buy something."],
    [/^(bye|goodbye|ciao)\b/, 'Leaving already? Type /exit, drama queen.'],
    [/\b(admin|password)\b/, 'The password is *********. Oh wait, it\'s hidden.'],
    [/^why\b/, 'Why not?'],
    [/\b(money|cash)\b/, 'Speaking of money… /shop.'],
    [/\b(bitcoin|crypto)\b/, 'We accept cards. And good taste.'],
    [/^(ok|okay|k)$/, 'OK.'],
    [/^help$/, "So close. It's /help."],
    [/\b(chatgpt|ai)\b/, "I'm not ChatGPT. I'm cooler."],
    [/\bloco\b/, "That's us. Hi."],
  ];
  // Fausse liste de fichiers (/ls, /cat)
  const FILES = [
    ['secret_discount_codes.txt', '0 KB', 'File is empty. Shocking, right?'],
    ['next_drop_plans.pdf', 'locked', 'Access denied. Nice try, detective.'],
    ['ceo_playlist.mp3', '12 MB', "100% bangers. You can't handle it."],
  ];
  const FORTUNES = [
    'A new chain will find you this week.',
    'Your outfit is a mirror. Fix it.',
    "The drop you skip is the one you'll regret.",
    'Confidence is 90% of the fit. The rest is the hoodie.',
    'You will be asked "where did you get that?"',
  ];
  const IDLE_LINE = 'Still there? I can hear you breathing.';
  const COMMANDS = ['help', 'shop', 'random', 'play', 'clear', 'exit'];
  const HIDDEN = ['ls', 'cat', 'whoami', 'weather', 'coffee', 'time', 'ping', 'matrix', 'reboot', 'dance', 'fortune', '42'];
  const GOOD_SCORE = 40;

  const pick = (list, last) => { let x; do { x = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && x === last); return x; };
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privé */ } } };

  // ---------- Bruitages (synthétisés, aucun fichier) ----------
  const Sound = (() => {
    let ctx = null;
    let on = store.get('loco_vos_sound') !== '0';
    const ac = () => {
      if (!on) return null;
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { return null; }
      return ctx;
    };
    const tone = (f, d = 0.08, { type = 'square', vol = 0.035, to = 0, at = 0 } = {}) => {
      const a = ac(); if (!a) return;
      const t0 = a.currentTime + at;
      const o = a.createOscillator(); const gn = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
      gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(gn).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
    };
    const noise = (d = 0.15, vol = 0.05) => {
      const a = ac(); if (!a) return;
      const b = a.createBuffer(1, Math.floor(a.sampleRate * d), a.sampleRate);
      const data = b.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const s = a.createBufferSource(); const gn = a.createGain(); gn.gain.value = vol;
      s.buffer = b; s.connect(gn).connect(a.destination); s.start();
    };
    return {
      get on() { return on; },
      toggle() { on = !on; store.set('loco_vos_sound', on ? '1' : '0'); if (on) tone(880, 0.06); return on; },
      unlock: () => ac(),
      tone,
      boot() { [330, 495, 660, 990].forEach((f, i) => tone(f, 0.06, { at: i * 0.07 })); },
      error() { tone(140, 0.16, { type: 'sawtooth', vol: 0.03, to: 90 }); },
      blip() { tone(1320, 0.04, { vol: 0.02 }); tone(1760, 0.04, { vol: 0.02, at: 0.05 }); },
      // Petit bruit d'électronique, de temps en temps seulement
      chatter() { if (Math.random() > 0.2) return; for (let i = 0; i < 5; i++) tone(900 + Math.random() * 1800, 0.025, { vol: 0.012, at: i * 0.035 }); },
      catch() { tone(880, 0.07, { to: 1500 }); },
      hit() { noise(0.2, 0.06); tone(110, 0.25, { type: 'sawtooth', vol: 0.04, to: 55 }); },
      over() { [523, 440, 349, 262].forEach((f, i) => tone(f, 0.14, { at: i * 0.15 })); },
      record() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.09, { at: i * 0.08 })); },
    };
  })();

  // ---------- Fenêtre ----------
  const dlg = h('dialog', 'vos');
  dlg.setAttribute('aria-label', 'Virtual OS');
  const bar = h('div', 'vos-bar');
  const close = h('button', 'vos-x');
  close.type = 'button'; close.setAttribute('aria-label', 'Close');
  close.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6"/></svg>';
  const mute = h('button', 'vos-snd');
  mute.type = 'button';
  const drawMute = () => {
    mute.setAttribute('aria-label', Sound.on ? 'Sound off' : 'Sound on');
    mute.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"/>${Sound.on ? '<path d="M11 5.5c1 .7 1 4.3 0 5M13 4c2 1.6 2 6.4 0 8" stroke="currentColor" stroke-width="1.3" fill="none"/>' : '<path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" stroke-width="1.3"/>'}</svg>`;
  };
  drawMute();
  mute.addEventListener('click', () => { Sound.toggle(); drawMute(); if (!playing) input.focus({ preventScroll: true }); });
  bar.append(close, h('span', 'vos-title', 'virtual_os.exe'), mute);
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
  let busy = false; // animation en cours (matrix, reboot, dance) : on ne tape pas
  let anim = null;
  let pings = 0;
  let lastFortune = '';
  let idleTimer = 0;
  let idleDone = false;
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
    idleDone = false; armIdle();
    Sound.boot();
    // Sur téléphone, le clavier s'ouvre tout de suite pour taper
    setTimeout(() => input.focus(), 30);
  }
  function shut() { stopGame(true); stopAnim(); clearTimeout(idleTimer); dlg.close(); }
  // Rien tapé pendant 45 s : une phrase, une seule fois par ouverture
  function armIdle() {
    clearTimeout(idleTimer);
    if (idleDone) return;
    idleTimer = setTimeout(() => {
      if (!dlg.open || playing || busy) return armIdle();
      idleDone = true; Sound.blip(); print(IDLE_LINE, 'vos-dim'); blank();
    }, 45000);
  }
  function stopAnim() { if (anim) { clearInterval(anim); anim = null; } busy = false; }

  close.addEventListener('click', shut);
  // Safari : le son ne démarre qu'après un geste dans la fenêtre
  ['pointerdown', 'keydown'].forEach((ev) => dlg.addEventListener(ev, () => Sound.unlock(), { once: true }));
  dlg.addEventListener('cancel', (e) => { if (playing) { e.preventDefault(); stopGame(true); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) shut(); }); // clic sur le fond flouté
  screen.addEventListener('click', () => { if (!playing && !getSelection().toString()) input.focus({ preventScroll: true }); });

  input.addEventListener('keydown', (e) => {
    armIdle();
    if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx] || ''; }
    if (e.key === 'ArrowDown' && history.length) { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ''; }
  });
  line.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    input.value = '';
    if (!raw || busy) return;
    history.push(raw); hIdx = history.length;
    print(`> ${raw}`, 'vos-me');
    run(raw);
  });

  // ---------- Commandes ----------
  function run(raw) {
    const cmd = raw.toLowerCase().replace(/\s+/g, ' ');
    if (cmd.startsWith('/')) {
      const [name, ...args] = cmd.slice(1).split(' ');
      if (!COMMANDS.includes(name) && !HIDDEN.includes(name)) return miss();
      wrong = 0;
      // Commande tapée en MAJUSCULES : petite remarque, puis elle marche quand même
      const typed = raw.slice(1).split(/\s+/)[0];
      if (/[A-Z]/.test(typed) && typed === typed.toUpperCase()) print('No need to shout.', 'vos-dim');
      if (!['play', 'exit', 'reboot', 'matrix', 'dance'].includes(name)) Sound.chatter();
      const fn = { help, shop, random, play, clear, exit: shut, ls, cat, whoami, weather, coffee, time, ping, matrix, reboot, dance, fortune, 42: answer }[name];
      return fn(args.join(' '));
    }
    // Après /shop : un numéro ou un nom ouvre le produit
    if (shopShown && products && products.length) {
      const n = /^\d{1,3}$/.test(cmd) ? Number(cmd) : 0;
      const p = n ? products[n - 1] : cmd.length >= 3 ? products.find((x) => x.name.toLowerCase().includes(cmd)) : null;
      if (p) { wrong = 0; print(`Opening ${p.name}…`); setTimeout(() => { location.href = p.url; }, 400); return; }
    }
    if (cmd === 'help') { Sound.blip(); print("So close. It's /help."); blank(); return; }
    if (COMMANDS.includes(cmd)) { print(`Almost. It's /${cmd}. You were so close.`); blank(); return; }
    for (const [re, text] of SPECIAL) if (re.test(cmd)) { Sound.blip(); print(text); blank(); return; }
    miss();
  }

  function miss() {
    wrong += 1;
    Sound.error();
    if (wrong >= 3) { wrong = 0; print(THREE_WRONG); } else { lastWrong = pick(WRONG_LINES, lastWrong); print(lastWrong); }
    blank();
  }

  function help() {
    print('Available commands:');
    [['/help', 'show this list'], ['/shop', 'list the products'], ['/random', 'open a random product'], ['/play', 'play Catch the Drop'], ['/clear', 'clear the screen'], ['/exit', 'close the terminal']]
      .forEach(([c, d]) => print(`  ${c.padEnd(9)}${d}`));
    blank();
    print('Some commands are hidden. Good luck.', 'vos-dim');
    blank();
  }

  function clear() { out.replaceChildren(); }

  async function loadProducts() {
    const wait = print('Loading products…', 'vos-dim');
    try {
      const r = await fetch('/api/terminal/shop', { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error();
      products = (await r.json()).items || [];
    } catch { wait.textContent = 'Connection lost. Even the server needs a break.'; blank(); return false; }
    wait.remove();
    return true;
  }

  async function random() {
    if (!products && !(await loadProducts())) return;
    if (!products.length) { print('Nothing here right now. Come back for the next drop.'); blank(); return; }
    const p = products[Math.floor(Math.random() * products.length)];
    print('Feeling lucky? Opening something…');
    setTimeout(() => { location.href = p.url; }, 700);
  }

  function ls() {
    FILES.forEach(([f, size]) => print(`${f.padEnd(28)}${size}`));
    blank();
  }
  function cat(arg) {
    const name = (arg || '').trim();
    if (!name) { print('cat what? Try /ls.'); blank(); return; }
    const f = FILES.find(([n]) => n === name || (name.length >= 3 && n.startsWith(name)));
    if (!f) { Sound.error(); print(`cat: ${name}: no such file. Try /ls.`); blank(); return; }
    print(f[2]); blank();
  }
  function whoami() { print('A visitor with too much free time.'); blank(); }
  function weather() { print('Forecast: 100% chance of drip.'); blank(); }
  function coffee() {
    ['    ( (', '     ) )', '  ........', '  |      |]', '  \\      /', "   `----'"].forEach((l) => print(l));
    blank();
    Sound.error();
    print("Error 418: I'm a teapot.", 'vos-b');
    blank();
  }
  function time() {
    const d = new Date();
    print(`It's ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}. Perfect time to buy a hoodie.`);
    blank();
  }
  function ping() { pings += 1; print(pings === 1 ? 'pong.' : 'Stop it.'); blank(); }
  function fortune() { lastFortune = pick(FORTUNES, lastFortune); print(lastFortune); blank(); }
  function answer() { print("Yes. That's the answer. Now what was the question?"); blank(); }

  // Petites animations : on bloque la saisie le temps qu'elles se jouent
  function animate(frames, ms, total, done) {
    busy = true;
    const box = print('', 'vos-anim');
    let i = 0;
    const t0 = performance.now();
    const step = () => {
      if (performance.now() - t0 >= total) { stopAnim(); box.remove(); done(); input.focus({ preventScroll: true }); return; }
      box.textContent = typeof frames === 'function' ? frames(i) : frames[i % frames.length];
      i += 1; screen.scrollTop = screen.scrollHeight;
    };
    step(); anim = setInterval(step, ms);
  }
  function matrix() {
    const cols = 30; const rows = 12;
    const drops = Array.from({ length: cols }, () => -Math.floor(Math.random() * rows));
    const chars = '01LOCO#$%&*+=<>/\\|';
    const grid = Array.from({ length: rows }, () => Array(cols).fill(' '));
    animate(() => {
      for (let c = 0; c < cols; c++) {
        for (let r = rows - 1; r > 0; r--) grid[r][c] = grid[r - 1][c] === ' ' || Math.random() < 0.08 ? ' ' : grid[r][c] === ' ' ? ' ' : grid[r][c];
        drops[c] += 1;
        if (drops[c] >= 0 && drops[c] < rows) grid[drops[c]][c] = chars[Math.floor(Math.random() * chars.length)];
        if (drops[c] > rows + Math.random() * 8) drops[c] = -Math.floor(Math.random() * 6);
        if (Math.random() < 0.15) for (let r = 0; r < rows; r++) if (grid[r][c] !== ' ' && Math.random() < 0.3) grid[r][c] = chars[Math.floor(Math.random() * chars.length)];
      }
      if (Math.random() < 0.3) Sound.tone(1200 + Math.random() * 1600, 0.02, { vol: 0.008 });
      return grid.map((r) => r.join('')).join('\n');
    }, 80, 4000, () => { print('Wake up. Go shopping.', 'vos-b'); blank(); });
  }
  function dance() {
    const frames = [' o \n/|\\\n/ \\', '\\o/\n | \n/ \\', ' o/\n/| \n /\\', '\\o \n |\\\n/\\ '];
    let k = 0;
    animate((i) => { if (i % 2 === 0) Sound.tone(k++ % 2 ? 660 : 440, 0.05, { vol: 0.02 }); return frames[i % frames.length]; }, 250, 3000, () => { print("That's all you get."); blank(); });
  }
  function reboot() {
    busy = true;
    out.replaceChildren();
    Sound.tone(220, 0.3, { type: 'sawtooth', vol: 0.02, to: 60 });
    const steps = ['Rebooting…', 'Loading drip… OK', 'Loading attitude… OK', 'Loading discount codes… FAILED'];
    steps.forEach((s, i) => setTimeout(() => { if (!busy) return; print(s, i === 3 ? 'vos-b' : 'vos-dim'); Sound.tone(i === 3 ? 160 : 900, 0.05, { vol: 0.02 }); }, 500 + i * 550));
    anim = setTimeout(() => {
      anim = null;
      if (!busy) return;
      busy = false;
      boot(); Sound.boot();
      print('Nothing changed. As expected.', 'vos-b'); blank();
      input.focus({ preventScroll: true });
    }, 500 + steps.length * 550 + 500);
  }

  async function shop() {
    if (!(await loadProducts())) return;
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

  // ---------- Jeu « Catch the Drop » (dessins en gros pixels, noir et blanc) ----------
  const W = 150;
  const H = 120;
  const sprite = (rows) => rows.map((r) => [...r].map((ch) => ch === '#'));
  const SPRITES = {
    necklace: sprite(['#.........#', '#.........#', '.#.......#.', '.#.......#.', '..#.....#..', '...##.##...', '.....#.....', '....###....', '...#####...', '....###....', '.....#.....']),
    ring: sprite(['....###....', '...#.#.#...', '....###....', '..##...##..', '.#.......#.', '#.........#', '#.........#', '#.........#', '.#.......#.', '..##...##..', '....###....']),
    hoodie: sprite(['...#####...', '..##...##..', '.###...###.', '####.#.####', '###########', '##.#####.##', '##.#####.##', '##.#####.##', '##.#####.##', '...#####...', '...##.##...']),
    tee: sprite(['.###...###.', '####...####', '###########', '###########', '.#.#####.#.', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...']),
  };
  const KINDS = Object.keys(SPRITES);
  const FONT = {
    S: ['###', '#..', '###', '..#', '###'], O: ['###', '#.#', '#.#', '#.#', '###'], L: ['#..', '#..', '#..', '#..', '###'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
    C: ['###', '#..', '#..', '#..', '###'], G: ['###', '#..', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'], ' ': ['...', '...', '...', '...', '...'],
  };
  const BAG = { w: 22, h: 13 };
  const BAD = { w: 35, h: 9 };

  const canvas = h('canvas', 'vos-cv');
  canvas.width = W; canvas.height = H; canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Catch the Drop');
  const g = canvas.getContext('2d');
  const hud = h('div', 'vos-hud');
  const legend = h('div', 'vos-legend', 'Catch the pieces. Avoid the white SOLD OUT boxes. 3 lives.');
  const pads = h('div', 'vos-pads');
  const left = h('button', 'vos-pad', '←');
  const right = h('button', 'vos-pad', '→');
  left.type = right.type = 'button';
  left.setAttribute('aria-label', 'Left'); right.setAttribute('aria-label', 'Right');
  pads.append(left, right);
  const hint = h('div', 'vos-hint', '← → to move · ESC to quit');
  const frame = h('div', 'vos-frame');
  frame.append(canvas);
  game.append(h('div', 'vos-b', 'CATCH THE DROP'), legend, hud, frame, pads, hint);

  let playing = false;
  let st = null;
  let raf = 0;
  const keys = { l: false, r: false };

  const px = (x, y, w = 1, hh = 1) => g.fillRect(Math.round(x), Math.round(y), w, hh);
  function drawSprite(sp, x, y, s = 1) { sp.forEach((row, j) => row.forEach((on, i) => { if (on) px(x + i * s, y + j * s, s, s); })); }
  function text(str, x, y, s = 1) { [...str].forEach((ch, k) => { const gl = FONT[ch]; if (gl) drawSprite(sprite(gl), x + k * 4 * s, y, s); }); }
  const textW = (str, s = 1) => str.length * 4 * s - s;

  function play() {
    if (playing) return;
    input.blur();
    out.hidden = true; line.hidden = true; game.hidden = false;
    screen.scrollTop = 0;
    playing = true;
    st = { x: (W - BAG.w) / 2, items: [], pops: [], score: 0, lives: 3, t: performance.now(), spawn: 0.4, count: 2.4, flash: 0, shake: 0, lastCount: 4 };
    canvas.focus({ preventScroll: true });
    addEventListener('keydown', onKey, true);
    addEventListener('keyup', onKeyUp, true);
    raf = requestAnimationFrame(loop);
  }

  function spawn() {
    const bad = Math.random() < Math.min(0.34, 0.18 + st.score / 220);
    const w = bad ? BAD.w : 11;
    const x = 2 + Math.random() * (W - w - 4);
    if (st.items.some((it) => it.y < 14 && Math.abs(it.x - x) < 28)) return;
    st.items.push({ x, y: -12, w, h: bad ? BAD.h : 11, bad, kind: KINDS[Math.floor(Math.random() * KINDS.length)] });
  }

  function loop(now) {
    if (!playing) return;
    const dt = Math.min(0.05, (now - st.t) / 1000); st.t = now;
    const bagY = H - BAG.h - 3;
    if (st.count > 0) {
      // Compte à rebours 3, 2, 1
      st.count -= dt;
      const n = Math.ceil(st.count / 0.8);
      if (n !== st.lastCount && n > 0) { st.lastCount = n; Sound.tone(520, 0.08); }
      if (st.count <= 0) Sound.tone(1040, 0.12);
    } else {
      const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      st.x = Math.max(1, Math.min(W - BAG.w - 1, st.x + dir * 125 * dt));
      const speed = Math.min(105, 34 + st.score * 1.7);
      st.spawn -= dt;
      if (st.spawn <= 0) { spawn(); st.spawn = Math.max(0.42, 1.05 - st.score * 0.018); }
      st.items.forEach((it) => { it.y += speed * dt; });
      st.items = st.items.filter((it) => {
        const hitY = it.y + it.h >= bagY + 2 && it.y < bagY + BAG.h;
        const hitX = it.x < st.x + BAG.w - 2 && it.x + it.w > st.x + 2;
        if (hitY && hitX) {
          if (it.bad) { st.lives -= 1; st.flash = 0.18; st.shake = 0.25; Sound.hit(); } else { st.score += 1; st.pops.push({ x: st.x + BAG.w / 2 - 3, y: bagY - 8, t: 0.6 }); Sound.catch(); }
          return false;
        }
        return it.y < H;
      });
      if (st.lives <= 0) { draw(bagY); return stopGame(false); }
    }
    st.pops.forEach((p) => { p.t -= dt; p.y -= 14 * dt; });
    st.pops = st.pops.filter((p) => p.t > 0);
    st.flash = Math.max(0, st.flash - dt); st.shake = Math.max(0, st.shake - dt);
    draw(bagY);
    raf = requestAnimationFrame(loop);
  }

  function draw(bagY) {
    const inv = st.flash > 0;
    g.setTransform(1, 0, 0, 1, st.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0, 0);
    g.fillStyle = inv ? '#fff' : '#000'; g.fillRect(-4, 0, W + 8, H);
    g.fillStyle = inv ? '#000' : '#fff';
    px(0, H - 2, W, 1); // sol
    st.items.forEach((it) => {
      if (!it.bad) return drawSprite(SPRITES[it.kind], it.x, it.y);
      // SOLD OUT : boîte pleine, texte en creux
      px(it.x, it.y, it.w, it.h);
      g.fillStyle = inv ? '#fff' : '#000'; text('SOLD OUT', it.x + 2, it.y + 2); g.fillStyle = inv ? '#000' : '#fff';
    });
    // Sac LOCO
    const bx = Math.round(st.x);
    px(bx + 7, bagY, 1, 3); px(bx + 14, bagY, 1, 3); px(bx + 7, bagY, 8, 1);
    px(bx, bagY + 3, BAG.w, 1); px(bx, bagY + BAG.h - 1, BAG.w, 1); px(bx, bagY + 3, 1, BAG.h - 3); px(bx + BAG.w - 1, bagY + 3, 1, BAG.h - 3);
    text('LOCO', bx + 3, bagY + 6);
    st.pops.forEach((p) => text('+1', p.x, p.y));
    if (st.count > 0) { const n = String(Math.max(1, Math.ceil(st.count / 0.8))); text(n, (W - textW(n, 4)) / 2, 40, 4); }
    const best = Math.max(Number(store.get('loco_vos_best')) || 0, st.score);
    hud.textContent = `SCORE ${String(st.score).padStart(3, '0')}   BEST ${String(best).padStart(3, '0')}   LIVES ${'■'.repeat(Math.max(0, st.lives))}${'□'.repeat(3 - Math.max(0, st.lives))}`;
  }

  function stopGame(quit) {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKeyUp, true);
    keys.l = keys.r = false;
    game.hidden = true; line.hidden = false; out.hidden = false;
    const refocus = () => setTimeout(() => input.focus({ preventScroll: true }), 30);
    if (quit) { print('Game aborted. Coward.', 'vos-dim'); blank(); refocus(); return; }
    games += 1;
    const prev = Number(store.get('loco_vos_best')) || 0;
    const record = st.score > prev;
    if (record) store.set('loco_vos_best', String(st.score));
    print('GAME OVER', 'vos-b');
    print(`Score: ${st.score}   Best: ${Math.max(prev, st.score)}${record ? '   (new record)' : ''}`);
    blank();
    let msg;
    if (games === 5) msg = FIFTH_LINE;
    else if (st.score === 0) msg = ZERO_LINE;
    else if (record && st.score >= GOOD_SCORE) msg = GOOD_LINE;
    else { msg = pick(END_LINES, lastEnd); lastEnd = msg; }
    print(msg, 'vos-b');
    blank();
    print('Type /play to try again.', 'vos-dim');
    blank();
    if (record && st.score > 0) Sound.record(); else Sound.over();
    refocus();
    armIdle();
  }

  // Clavier : écouté sur toute la page pendant la partie (le focus peut être n'importe où)
  const LEFT = ['ArrowLeft', 'a', 'q', 'A', 'Q'];
  const RIGHT = ['ArrowRight', 'd', 'D'];
  function onKey(e) {
    if (LEFT.includes(e.key)) { keys.l = true; e.preventDefault(); }
    else if (RIGHT.includes(e.key)) { keys.r = true; e.preventDefault(); }
  }
  function onKeyUp(e) {
    if (LEFT.includes(e.key)) keys.l = false;
    if (RIGHT.includes(e.key)) keys.r = false;
  }
  // Doigt : boutons ← → (maintenir) ou toucher la moitié gauche / droite du jeu
  const hold = (el, k) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[k] = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { keys[k] = false; }));
  };
  hold(left, 'l'); hold(right, 'r');
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const k = e.clientX < r.left + r.width / 2 ? 'l' : 'r';
    keys[k] = true;
    const up = () => { keys[k] = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('blur', () => { keys.l = keys.r = false; });

  window.LocoTerminal = { open };
})();
