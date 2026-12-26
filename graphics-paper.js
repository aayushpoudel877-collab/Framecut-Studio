// Paper for the graphics list: letters cut with scissors, torn strips, pages with a marker going over the words.
// Loose pieces move twelve times a second, like stop motion; whole pages move smoothly, like a camera
(function (root) {
  const G = typeof window === 'undefined' ? require('./graphics-list.js') : root.Graphics, { clamp, lerp, out, back, both, rand, lines, isDev, face, txt, wide, path, scaled, stroke, ink, format, X } = G.kit;
  const TAU = Math.PI * 2, CREAM = '#f4ecdb', COAL = '#1e1c1a', WHITE = '#fbfaf5', NEWS = '#e9e3d4', step = t => Math.floor(t * 12 + 0.01) / 12;
  const hum = (x, s) => { const i = Math.floor(x); return lerp(rand(i + s * 57), rand(i + 1 + s * 57), both(x - i)) - 0.5; }; // smooth noise, -0.5 to 0.5
  const mix = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.substr(i, 2), 16), parseInt(b.substr(i, 2), 16), p)).toString(16).padStart(2, '0')).join('');
  const poly = (g, P) => () => { path(g, P); g.closePath(); };

  // ---------- paper ----------
  const kept = new Map(); // what is worth making once: grain, whole pages, the thickest spot of a word
  function once(key, make) {
    if (!kept.has(key)) { kept.set(key, make()); let sum = 0; [...kept].reverse().forEach(([k, v]) => { sum += v.width * v.height || 1; if (sum > 3e7 && k !== key) kept.delete(k); }); }
    return kept.get(key);
  }
  function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); paint(c.getContext('2d'), c.width, c.height); return c; }
  const grit = g => g.createPattern(once('grain', () => canvas(400, 400, (q, n) => {
    const d = q.createImageData(n, n); for (let i = 0; i < n * n; i++) d.data[i * 4 + 3] = rand(i) ** 3 * 34; q.putImageData(d, 0, 0); q.lineWidth = 0.7;
    for (let i = 0; i < 150; i++) { const x = rand(i) * n, y = rand(i + 300) * n, a = rand(i + 600) * TAU; q.strokeStyle = i % 2 ? 'rgba(60,45,25,.16)' : 'rgba(255,255,255,.15)'; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8, x + Math.cos(a + 0.8) * 15, y + Math.sin(a + 0.8) * 15); q.stroke(); }
  })), 'repeat');
  // One piece with its shadow. go() makes the shape, high is how far it lies above what is under it
  function paper(c, go, color, high = 1) {
    const g = c.g; g.save(); if (high) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 20 * high * c.k; g.shadowOffsetX = 2 * high * c.k; g.shadowOffsetY = 8 * high * c.k; }
    go(); g.fillStyle = color; g.fill(); g.restore(); g.fillStyle = grit(g); g.fill();
  }
  // A box torn by hand on the sides named in how: t r b l. The other sides are cut straight
  function rip(x, y, w, h, s, how, rough) {
    const P = [], side = (ax, ay, bx, by, nx, ny, name, n0) => { const on = how.includes(name), L = Math.hypot(bx - ax, by - ay), n = on ? Math.max(2, Math.round(L / 8)) : 1; for (let i = 0; i < n; i++) { const d = i / n * L, e = on ? (hum(d / 80, s + n0) * 2.2 + hum(d / 17, s + n0 + 5) * 1.3 + hum(d / 6, s + n0 + 9) * 0.6) * rough : 0; P.push([lerp(ax, bx, i / n) + nx * e, lerp(ay, by, i / n) + ny * e]); } };
    side(x, y, x + w, y, 0, -1, 't', 0); side(x + w, y, x + w, y + h, 1, 0, 'r', 1); side(x + w, y + h, x, y + h, 0, 1, 'b', 2); side(x, y + h, x, y, -1, 0, 'l', 3); return P;
  }
  // Torn paper shows its white middle along the tear
  function torn(c, x, y, w, h, color, s, how = 'trbl', high = 1) {
    const e = q => how.includes(q) ? 5 : 0; paper(c, poly(c.g, rip(x - e('l'), y - e('t'), w + e('l') + e('r'), h + e('t') + e('b'), s, how, 9)), mix(color, '#ffffff', 0.82), high);
    poly(c.g, rip(x, y, w, h, s + 3, how, 6))(); c.g.fillStyle = color; c.g.fill(); c.g.fillStyle = grit(c.g); c.g.fill();
  }
  const boil = (c, n) => rand(Math.floor(c.t * 4 + rand(n)) * 7 + n) - 0.5; // a loose piece is never quite in the same place

  // ---------- words ----------
  const put = (c, s, x, y, size, font, color, align = 'left', more) => txt(c, s, x, y, size, Object.assign({ font, color, align, flat: true }, more));
  const wrap = (c, text, size, max, font) => { const R = []; lines(text).forEach(l => { let row = ''; l.split(/\s+/).forEach(w => { const more = row ? row + ' ' + w : w; if (row && wide(c, more, size, font) > max) { R.push(row); row = w; } else row = more; }); R.push(row); }); return R; };
  // The largest size at which the text fits
  function sized(c, text, w, h, font, gap = 1.2, size = 220) { let R; do { size *= 0.94; R = wrap(c, text, size, w, font); } while (size > 16 && (R.length * size * gap > h || R.some(r => wide(c, r, size, font) > w))); return { size, R }; }
  const PROSE = [
    'The morning light moved slowly across the table. Nobody in the room said a word for a while. By noon the street below was full of people. She turned the page and kept on reading. It had taken them almost a year to get this far. The answer, as it turned out, was a simple one. Rain fell on the roof until the evening. He wrote the number down and closed the book. Most of the work happens when no one is looking. They agreed to meet again the following week.',
    'बिहानको घाम बिस्तारै आँगनमा आइपुग्यो। बजार खुल्न अझै केही समय बाँकी थियो। सबै जना आ-आफ्नो काममा लागे। बाटोमा हल्का चिसो हावा चलिरहेको थियो। त्यो दिनको कुरा धेरैले अझै सम्झन्छन्। साँझ पर्दा आकाश रातो देखियो। नयाँ कुरा सिक्न कहिल्यै ढिला हुँदैन। उनीहरूले एकअर्कालाई हेरेर मुस्कुराए।'
  ].map(s => s.split(' '));
  const prose = (dev, n) => { const all = PROSE[dev ? 1 : 0]; return () => all[n++ % all.length]; }; // endless filler, in the language of the typed words
  // Words set in rows as wide as the column. next() gives a word, or nothing at the end
  function column(c, next, size, max, font, most = 60) {
    const R = [], gap = wide(c, 'n', size, font) * 0.55; let row = [], x = 0, s;
    while (R.length < most && (s = next())) {
      const w = wide(c, s, size, font); if (row.length && x + w > max) { const l = row[row.length - 1], add = (max - l.x - l.w) / Math.max(1, row.length - 1); if (add < gap * 2) row.forEach((u, i) => { u.x += add * i; }); R.push(row); row = []; x = 0; }
      row.push({ s, x, w }); x += w + gap;
    }
    if (row.length && R.length < most) R.push(row); return R;
  }
  const print = (c, R, x, y, size, gap, font, color) => { c.g.font = face(font, (R[0] && R[0][0].s) || '', size); c.g.textAlign = 'left'; c.g.textBaseline = 'alphabetic'; c.g.fillStyle = color; R.forEach((r, i) => r.forEach(u => c.g.fillText(u.s, x + u.x, y + i * gap + size * 0.35))); };
  const bare = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  // Which words the marker goes over: the ones typed, or all when they are not in the text
  function marked(words, mark) { const w = words.map(bare), m = mark.split(/\s+/).map(bare).filter(Boolean); if (m.length) for (let i = 0; i + m.length <= w.length; i++) if (m.every((s, j) => w[i + j] === s)) return [i, i + m.length]; return [0, w.length]; }
  // A felt marker: wavy edges, darker where it starts and stops, the letters stay dark under it
  function marker(c, x, y, w, h, color, p, s) {
    if (p <= 0) return; const g = c.g, W = w * clamp(p), n = Math.max(2, Math.ceil(W / 26)), P = []; for (let i = 0; i <= n; i++) P.push([x + W * i / n, y - h / 2 + hum(i * W / n / 110, s) * h * 0.16]); for (let i = n; i >= 0; i--) P.push([x + W * i / n + (i === n ? h * 0.06 : 0), y + h / 2 + hum(i * W / n / 90, s + 4) * h * 0.16]);
    g.save(); g.globalCompositeOperation = 'multiply'; poly(g, P)(); g.fillStyle = color; g.fill(); g.clip(); g.globalAlpha = 0.35; g.fillRect(x, y - h, h * 0.22, h * 2); g.fillRect(x + W - h * 0.14, y - h, h * 0.2, h * 2); g.globalAlpha = 0.16; g.fillRect(x, y + h * 0.18, W, h * 0.2); g.restore();
  }
  // Rows one after the other, each for as long as it is wide
  const sweep = (c, L, h, color, from, time) => { const all = L.reduce((s, l) => s + l.w, 0), d = both((c.t - from) / time) * all; let done = 0; L.forEach((l, i) => { marker(c, l.x, l.y, l.w, h, color, (d - done) / l.w, i + 1); done += l.w; }); };

  // ---------- whole pages ----------
  // The frame filled with a page that slowly comes closer. still() is drawn once, live() for every picture; both measure from the middle of the words, 1000 to the short side
  function page(c, id, color, still, live, { turn = -0.025, near = 1.1, ease = p => p, part = 1 } = {}) {
    const { g, W, H } = c, M = 0.14, s = Math.min(W, H) / 1000 * c.size * part, q = Math.min(near, 4000 / Math.max(W, H) / (1 + 2 * M)), w = W * (1 + 2 * M), h = H * (1 + 2 * M), z = lerp(1, near, ease(c.t / c.len));
    const sheet = once(JSON.stringify([id, c.v, c.font, c.X, c.Y, s, W, H]), () => canvas(w * q, h * q, p => { p.fillStyle = color; p.fillRect(0, 0, w * q, h * q); p.scale(q, q); p.translate(W * M + c.X, H * M + c.Y); p.scale(s, s); p.fillStyle = grit(p); p.fillRect(-4000, -4000, 8000, 8000); still(Object.assign({}, c, { g: p, k: s * q })); }));
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.translate(c.X, c.Y); g.rotate(turn); g.scale(z, z); g.drawImage(sheet, -W * M - c.X, -H * M - c.Y, w, h); g.scale(s, s); live(Object.assign({}, c, { k: s * z })); g.restore(); shade(c);
  }
  function shade(c, a = 0.34) { const { g, W, H } = c; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.58); v.addColorStop(0, 'rgba(40,24,8,0)'); v.addColorStop(1, `rgba(40,24,8,${a})`); g.fillStyle = v; g.fillRect(0, 0, W, H); g.restore(); }
  // Text of a book around the typed words; what is far from them goes out of focus
  function around(c, dev, size, gap, x, max, top, low, font, color) {
    const n = 12, up = column(c, prose(dev, 7), size, max, font, n), down = column(c, prose(dev, 31), size, max, font, n);
    [[up, i => top - (n - i) * gap], [down, i => low + (i + 1) * gap]].forEach(([R, at]) => R.forEach((r, i) => { const y = at(i), far = Math.min(Math.abs(y - top), Math.abs(y - low)) / gap; c.g.filter = far > 2.2 ? `blur(${(far - 2) * 0.9 * c.k}px)` : 'none'; print(c, [r], x, y, size, gap, font, color); })); c.g.filter = 'none';
  }
  function book(c) {
    const words = lines(c.v.title).join(' ').split(/\s+/), [a, b] = marked(words, c.v.mark), font = c.font, tall = 1000 * c.H / Math.min(c.W, c.H); let size = 98, R; do { size *= 0.94; let i = 0; R = column(c, () => words[i++], size, 760, font); } while (size > 26 && (R.length * size * 1.6 > tall * 0.46 || R.some(r => r[r.length - 1].x + r[r.length - 1].w > 770)));
    const gap = size * 1.6, L = []; let n = 0; R.forEach((r, i) => { const u = r.filter(() => { const on = n >= a && n < b; n++; return on; }); if (u.length) L.push({ x: u[0].x - 392, w: u[u.length - 1].x + u[u.length - 1].w - u[0].x + 24, i }); });
    const mid = (L[0].i + L[L.length - 1].i) / 2; L.forEach(l => { l.y = (l.i - mid) * gap; });
    page(c, 'book', CREAM, p => { print(p, R, -380, -mid * gap, size, gap, font, COAL); around(p, isDev(c.v.title), size, gap, -380, 760, -mid * gap, (R.length - 1 - mid) * gap, font, '#4b463f'); }, p => sweep(p, L, size * 1.24, c.a, 0.45, Math.min(1.6, c.len * 0.42)), { near: 1.12 });
  }
  function meaning(c) {
    const { title, kind, sub } = c.v, dev = isDev(title), big = sized(c, title, 820, 210, c.font, 1.1, 230), body = sized(c, sub, 800, 420, 'classic', 1.42, 98), w = wide(c, big.R[0], big.size, c.font), y0 = -90, y1 = y0 + big.size * 0.7 + 70;
    page(c, 'meaning', WHITE, p => { big.R.forEach((r, i) => put(p, r, -410, y0 - (big.R.length - 1 - i) * big.size * 1.1, big.size, c.font, COAL)); put(p, kind, -406, y1 - 14, 50, 'editorial', '#6d675e', 'left', { max: 800 }); body.R.forEach((r, i) => put(p, r, -406, y1 + 72 + i * body.size * 1.42, body.size, 'classic', COAL)); around(p, dev, 46, 74, -406, 800, y0 - big.R.length * big.size * 1.1 - 10, y1 + 72 + body.R.length * body.size * 1.42, 'classic', '#8a8378'); },
      p => sweep(p, [{ x: -424, y: y0, w: w + 30 }], big.size * 1.12, c.a, 0.5, 0.6), { turn: 0.02, near: 1.16 });
  }
  // The front of a newspaper, 1000 wide. Returns where the headline is
  function front(c, tall) {
    const { title, sub } = c.v, dev = isDev(title), g = c.g, rule = (y, h) => { g.fillStyle = COAL; g.fillRect(-460, y, 920, h); }, H = sized(c, title, 920, 330, 'serif', 1.06, 230); let y = -tall / 2 + 78;
    put(c, sub, 0, y, 104, 'pirata', COAL, 'center', { max: 900 }); y += 78; rule(y, 5); rule(y + 9, 2); y += 34 + H.size * 0.55; const L = H.R.map((r, i) => { const w = wide(c, r, H.size, 'serif'); put(c, r, 0, y + i * H.size * 1.06, H.size, 'serif', COAL, 'center'); return { x: -w / 2 - 14, w: w + 28, y: y + i * H.size * 1.06 }; });
    y += (H.R.length - 0.5) * H.size * 1.06 + 22; rule(y, 2); y += 24; const h = 340, dots = 11; g.fillStyle = '#d8d2c4'; g.fillRect(-460, y, 606, h); g.fillStyle = COAL;
    for (let j = 0; j < h / dots; j++) for (let i = 0; i < 606 / dots; i++) { const x = i * dots + (j % 2) * 5.5, u = x / 606, v = j * dots / h, hill = 0.62 - 0.2 * Math.sin(u * 5 + 0.6) - 0.05 * Math.sin(u * 17), sun = Math.hypot((u - 0.72) * 1.78, v - 0.24) < 0.14, d = v > hill + 0.16 ? 0.86 : v > hill ? 0.62 : sun ? 0.04 : 0.2 + 0.24 * v; if (x < 600) { g.beginPath(); g.arc(-457 + x, y + 5 + j * dots, dots * 0.62 * Math.sqrt(d), 0, TAU); g.fill(); } } // the photo, in newspaper dots
    [[170, y, Math.floor(h / 27)], [-460, y + h + 34, 40], [-145, y + h + 34, 40], [170, y + h + 34, 40]].forEach(([x, at, n], i) => print(c, column(c, prose(dev, i * 23), 20, 290, 'classic', Math.min(n, Math.floor((tall / 2 - 40 - at) / 27) + 1)), x, at + 10, 20, 27, 'classic', '#37332d'));
    g.fillStyle = 'rgba(30,28,26,.35)'; [-157, 158].forEach(x => g.fillRect(x, y + h + 26, 1.5, Math.max(0, tall / 2 - 40 - y - h - 26))); return L;
  }
  function news(c) { let L = []; const size = JSON.stringify(c.v), tall = 2400, at = once('news' + size, () => ({ L: front(Object.assign({}, c, { g: canvas(8, 8, () => {}).getContext('2d') }), tall) })).L, y = (at[0].y + at[at.length - 1].y) / 2; L = at.map(l => Object.assign({}, l, { y: l.y - y })); page(c, 'news', '#4a3f36', p => { p.g.translate(0, -y); paper(p, () => { p.g.beginPath(); p.g.rect(-512, -tall / 2, 1024, tall); }, NEWS, 2.2); front(p, tall); }, p => sweep(p, L, (L[1] ? L[1].y - L[0].y : 150) * 0.92, c.a, 0.9, 0.9), { part: 0.8, near: 1.3, ease: p => both(p * 1.8), turn: -0.05 }); }
  function spin(c) { const p = clamp(c.t / 0.85), q = out(p), k = c.k, w = 1000, h = 1300, sheet = once(JSON.stringify(['spin', c.v, k]), () => canvas(w * k, h * k, g => { g.scale(k, k); g.translate(w / 2, h / 2); const o = Object.assign({}, c, { g }); g.fillStyle = NEWS; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = grit(g); g.fillRect(-w / 2, -h / 2, w, h); front(o, h); })), z = q * (1 + 0.03 * Math.max(0, 1 - Math.abs(c.t - 0.95) / 0.1)) + 0.02 * c.t / c.len; scaled(c, c.w / 2, c.h / 2, Math.max(0.01, z), () => { c.g.save(); c.g.shadowColor = 'rgba(0,0,0,.5)'; c.g.shadowBlur = 40 * k; c.g.shadowOffsetY = 18 * k; c.g.drawImage(sheet, -w / 2, -h / 2, w, h); c.g.restore(); }, (1 - q) * TAU * 2.5 - 0.07); }
  // The same word in the same place while the pages behind it change
  const PAGES = [[CREAM, 'serif', 0], [WHITE, 'typewriter', 0], [COAL, 'poppins', 1], [NEWS, 'abril', 1], [null, 'anton', 1], [CREAM, 'classic', 0], [WHITE, 'archivo', 1], ['#d9c7a3', 'league', 0], [COAL, 'editorial', 0], [NEWS, 'pirata', 1]];
  function match(c) {
    const each = { Fast: 0.09, Medium: 0.16, Slow: 0.3 }[c.v.way] || 0.16, hold = c.len * 0.68, n = Math.floor(Math.min(c.t, hold) / each), last = Math.floor(hold / each), [bg, font, big] = n >= last ? PAGES[0] : PAGES[(n + 1) % PAGES.length], { g, W, H } = c, s = Math.min(W, H) / 1000 * c.size, k0 = bg || c.b, dark = ink(k0) !== '#191919', color = dark ? WHITE : COAL, word = lines(c.v.title).join(' '), dev = isDev(word);
    let size = 100 * 600 / wide(c, word, 100, font); size = Math.min(size, 230); const w = wide(c, word, size, font), gap = size * 1.34, z = 1 + 0.035 * ((c.t % each) / each) * (n < last ? 1 : 0) + (n >= last ? 0.09 * out((c.t - hold) / (c.len - hold)) : 0), body = big ? Math.max(24, size * 0.2) : size, half = 1000 * Math.max(W, H) / Math.min(W, H) * 0.62 / c.size;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = k0; g.fillRect(0, 0, W, H); g.translate(c.X, c.Y); g.rotate((rand(n + 2) - 0.5) * 0.13 * (n >= last ? 0.35 : 1)); g.scale(s * z, s * z); g.fillStyle = grit(g); g.fillRect(-half * 1.4, -half * 1.4, half * 2.8, half * 2.8); const q = Object.assign({}, c, { k: s });
    const soft = dark ? '#a8a39a' : '#57514a', next = prose(dev, n * 17 + 3), sp = size * 0.26;
    if (big) { [-1, 1].forEach(d => { const rowsN = Math.ceil(half / (body * 1.5)), col = 420; for (let i = -2; i < 2; i++) print(q, column(q, next, body, col - 40, 'classic', rowsN), i * col + 20, d > 0 ? size * 0.82 + 40 : -size * 0.82 - 40 - (rowsN - 1) * body * 1.5, body, body * 1.5, 'classic', soft); }); g.fillStyle = soft; g.fillRect(-half, size * 0.72, half * 2, 3); g.fillRect(-half, -size * 0.76, half * 2, 3); }
    else { const line = (x, y, to) => { while (x < to) x += put(q, next(), x, y, size, font, soft) + sp; }; for (let j = 1; j * gap < half + gap; j++) [-1, 1].forEach(d => line(-half - rand(j * d + n) * 300, d * j * gap, half)); line(w / 2 + sp, 0, half); let x = -w / 2 - sp; while (x > -half) { const u = next(), uw = wide(c, u, size, font); put(q, u, x - uw, 0, size, font, soft); x -= uw + sp; } }
    if (dark) { g.fillStyle = c.a; g.fillRect(-w / 2 - 16, -size * 0.58, w + 32, size * 1.16); put(q, word, 0, 0, size, font, ink(c.a), 'center'); } else { put(q, word, 0, 0, size, font, color, 'center'); marker(q, -w / 2 - 18, 0, w + 36, size * 1.16, c.a, n >= last ? both((c.t - hold) / 0.18 + 0.35) : 1, n); }
    g.restore(); shade(c, 0.4);
  }

  // ---------- loose pieces ----------
  const CUT = ['anton', 'abril', 'bowlby', 'typewriter', 'archivo', 'serif', 'league', 'poppins', 'classic', 'titan'];
  // Every letter on a scrap of its own; a Nepali word stays in one piece, splitting would break its joined forms
  function letters(c) {
    let size = 210, R, all; do {
      size *= 0.93; R = [[]]; let x = 0, n = 0; lines(c.v.title).forEach((l, i) => { if (i) { R.push([]); x = 0; } l.split(/\s+/).forEach(word => {
        const bits = (isDev(word) ? [word] : [...word]).map(ch => { n++; const font = CUT[Math.floor(rand(n * 3 + 1) * CUT.length)], z = size * (0.88 + rand(n) * 0.24), s = rand(n + 40) < 0.3 ? ch.toLowerCase() : ch.toUpperCase(); return { s, n, font, z, w: wide(c, s, z, font) + size * 0.3 }; }), w = bits.reduce((t, b) => t + b.w * 0.97, 0);
        if (x && x + w > c.w) { R.push([]); x = 0; } bits.forEach(b => { b.x = x + b.w / 2; x += b.w * 0.97; R[R.length - 1].push(b); }); x += size * 0.3; }); });
      all = R.map(r => r[r.length - 1].x + r[r.length - 1].w / 2);
    } while (size > 26 && (R.length * size * 1.3 > c.h || all.some(w => w > c.w)));
    const n = R.reduce((t, r) => t + r.length, 0), pal = [COAL, WHITE, CREAM, c.a, c.b, NEWS], each = Math.min(0.09, c.len * 0.4 / n);
    R.forEach((r, j) => r.forEach(b => { const q = step(c.t - 0.05 - (b.n - 1) * each); if (q < 0) return; const e = out(q / 0.25), k = pal[(b.n * 2 + (rand(b.n) > 0.5 ? 1 : 0)) % 6], h = size * (1.1 + rand(b.n + 9) * 0.16), o = i => (rand(b.n * 9 + i) - 0.5) * size * 0.1;
      scaled(c, (c.w - all[j]) / 2 + b.x + boil(c, b.n) * 4, c.h / 2 + (j - (R.length - 1) / 2) * size * 1.3 + (rand(b.n + 5) - 0.5) * size * 0.12 - 70 * (1 - e) + boil(c, b.n + 50) * 4, lerp(1.7, 1, e), () => { paper(c, poly(c.g, [[-b.w / 2 + o(1), -h / 2 + o(2)], [b.w / 2 + o(3), -h / 2 + o(4)], [b.w / 2 + o(5), h / 2 + o(6)], [-b.w / 2 + o(7), h / 2 + o(8)]]), k, lerp(2.4, 0.8, e)); put(c, b.s, 0, 0, b.z, b.font, ink(k), 'center'); }, (rand(b.n + 20) - 0.5) * 0.24 + boil(c, b.n + 90) * 0.04 + (1 - e) * 0.5); }));
  }
  function strips(c) {
    const { size, R } = sized(c, c.v.title, c.w - 130, c.h, c.font, 1.5, 190), h = size * 1.34;
    R.forEach((s, i) => { const q = step(c.t - 0.05 - i * 0.16); if (q < 0) return; const e = out(q / 0.4), w = wide(c, s, size) + 120, k = [c.a, WHITE, COAL][i % 3]; scaled(c, c.w / 2 + (i % 2 ? 1 : -1) * (1 - e) * 1500 + boil(c, i) * 5, c.h / 2 + (i - (R.length - 1) / 2) * h * 1.08 + boil(c, i + 9) * 4, 1, () => { torn(c, -w / 2, -h / 2, w, h, k, i * 7 + 2); put(c, s, 0, 0, size, c.font, ink(k), 'center'); }, (rand(i + 3) - 0.5) * 0.09 + boil(c, i + 30) * 0.02); });
  }
  // Sheets lying on each other with a hole in each, smaller from sheet to sheet. They come in from the edges and leave the same way
  const stack = open => c => {
    const { g, W, H } = c, n = 6, text = lines(c.v.title).length, q = Object.assign({}, c, { k: Math.min(W, H) / 1000 }), go = both((step(c.t) - c.len + 0.7) / 0.55); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = n - 1; i >= 0; i--) { const p = back((step(c.t) - i * 0.07) / 0.6), end = i === n - 1 && !open ? 0 : lerp(1.16, open ? 0.74 : 0.6, i / (n - 1)) * (open ? 1.06 : 1), f = Math.max(0, lerp(lerp(2.4, end, p), 2.4, go)) * c.size; if (f >= 2.3 * c.size) continue;
      paper(q, () => { g.beginPath(); g.rect(-80, -80, W + 160, H + 160); if (f > 0.01) { for (let a = 0; a <= 90; a++) { const t = -a / 90 * TAU, r = f * (1 + 0.075 * Math.sin(t * 3 + i * 1.3) + 0.05 * Math.sin(t * 5 + i * 2.1 + 1) + 0.03 * Math.sin(t * 9 + i)), x = c.X + Math.cos(t) * W / 2 * r, y = c.Y + Math.sin(t) * H / 2 * r; if (a) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); } }, mix(c.a, c.b, i / (n - 1)), 1.8); }
    if (text) { const u = Object.assign({}, c, { k: q.k * c.size }), { size, R } = sized(c, c.v.title, open ? 860 : 700, open ? 200 : 520, c.font, 1.12, 210), low = open ? 1000 * H / Math.min(W, H) * 0.36 : 0; g.translate(c.X, c.Y); g.scale(u.k, u.k);
      R.forEach((s, i) => { const e = back((step(c.t) - 0.55 - i * 0.12) / 0.35) * Math.max(0, 1 - go * 5); if (e > 0.01) scaled(u, boil(c, i) * 4, low + (i - (R.length - 1) / 2) * size * 1.12, e, () => { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 16 * u.k; g.shadowOffsetY = 9 * u.k; put(u, s, 0, 0, size, c.font, WHITE, 'center'); g.restore(); }, boil(c, i + 5) * 0.03); }); }
    g.restore();
  };
  // The point deepest inside the letters, so that a zoom through them ends in a hole and not on the paper
  function deepest(on, w, h) {
    const d = new Float32Array(w * h), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]; let best = 0, X = w / 2, Y = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = on(x, y) ? Math.min(at(x - 1, y), at(x, y - 1)) + 1 : 0;
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const v = d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1), score = v - 0.02 * Math.hypot(x - w / 2, y - h / 2); if (v && score > best) { best = score; X = x + 0.5; Y = y + 0.5; } }
    return [X, Y];
  }
  let sheetOver; // paper over the whole frame, drawn anew for every picture
  function through(c) {
    const { g, W, H } = c, m = Math.min(W, H), s = m / 1000 * c.size, { size, R } = sized(c, c.v.title, 900, 1000 * H / m * 0.6, c.font, 1.02, 420), words = (q, few) => { let n = 0; const all = R.join('').length, each = Math.min(0.07, c.len * 0.3 / all); R.forEach((r, i) => { const y = (i - (R.length - 1) / 2) * size * 1.02; if (few === undefined || isDev(r)) return void (few === undefined || few > n++ * each * 3 ? put(q, r, 0, y, size, c.font, '#000', 'center') : 0); const x0 = -wide(c, r, size) / 2; [...r].forEach((ch, j) => { n++; if (step(few) >= n * each) put(q, ch, x0 + wide(c, r.slice(0, j), size), y, size, c.font, '#000'); }); }); };
    const [hx, hy] = once(JSON.stringify(['hole', c.v.title, c.font]), () => canvas(250, 250 * Math.min(2, R.length * 0.5), (q, w, h) => { q.translate(w / 2, h / 2); q.scale(0.25, 0.25); words(Object.assign({}, c, { g: q })); const d = q.getImageData(0, 0, w, h).data, [x, y] = deepest((a, b) => d[(b * w + a) * 4 + 3] > 128, w, h); q.canvas.spot = [(x - w / 2) * 4, (y - h / 2) * 4]; })).spot;
    const p = clamp((c.t - c.len + 1) / 0.72), z = (1 + 0.05 * c.t / c.len) * Math.exp(p * p * 4.6), o = sheetOver = sheetOver || document.createElement('canvas'); if (o.width !== W || o.height !== H) { o.width = W; o.height = H; } const q = o.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.fillStyle = c.a; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over'; q.scale(m / 1000, m / 1000); q.fillStyle = grit(q); q.fillRect(0, 0, 4000, 4000);
    q.setTransform(1, 0, 0, 1, c.X, c.Y); q.scale(s, s); q.translate(hx, hy); q.scale(z, z); q.translate(-hx, -hy); q.globalCompositeOperation = 'destination-out'; words(Object.assign({}, c, { g: q }), c.t - 0.15); q.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = m * 0.022 * Math.min(z, 3); g.shadowOffsetX = m * 0.004; g.shadowOffsetY = m * 0.012 * Math.min(z, 3); g.globalAlpha = 1 - clamp((p - 0.86) / 0.14); g.drawImage(o, 0, 0); g.restore();
  }
  // A cutting from a newspaper
  function cutting(c, text, w, s, label) {
    const H = sized(c, text, w - 90, 300, ['serif', 'abril', 'archivo', 'league'][s % 4], 1.08, 150), font = ['serif', 'abril', 'archivo', 'league'][s % 4], h = H.R.length * H.size * 1.08 + 178, y = -h / 2; torn(c, -w / 2, y, w, h, [NEWS, WHITE, CREAM][s % 3], s * 5 + 1, s % 2 ? 'trb' : 'rbl', 1.5);
    put(c, label, -w / 2 + 44, y + 42, 24, 'semibold', '#7a7266', 'left', { max: w - 90 }); c.g.fillStyle = COAL; c.g.fillRect(-w / 2 + 44, y + 64, w - 88, 2.5); H.R.forEach((r, i) => put(c, r, -w / 2 + 44, y + 78 + H.size * (0.55 + i * 1.08), H.size, font, COAL)); const half = (w - 88 - 30) / 2; [0, 1].forEach(i => print(c, column(c, prose(isDev(text), s * 11 + i * 19), 17, half, 'classic', 3), -w / 2 + 44 + i * (half + 30), y + h - 74, 17, 22, 'classic', '#59534a')); return { h, y, H };
  }
  function clipping(c) { const e = out(step(c.t) / 0.35), g = c.g; scaled(c, c.w / 2 + boil(c, 1) * 4, c.h / 2 - 160 * (1 - e) + boil(c, 2) * 4, lerp(1.5, 1, e), () => { const { y, H } = cutting(c, c.v.title, 920, 4, c.v.sub); sweep(c, H.R.map((r, i) => ({ x: -424, y: y + 78 + H.size * (0.55 + i * 1.08), w: wide(c, r, H.size, 'serif') + 22 })), H.size * 1.02, c.a, 0.6, Math.min(1, c.len * 0.35)); }, -0.035 - 0.3 * (1 - e) + boil(c, 3) * 0.015); }
  function pile(c) { const L = lines(c.v.data).slice(0, 8), each = Math.min(0.55, c.len * 0.6 / (L.length || 1)); L.forEach((s, i) => { const q = step(c.t - 0.05 - i * each); if (q < 0) return; const e = out(q / 0.3), w = 720 + rand(i + 8) * 120; scaled(c, c.w / 2 + (rand(i + 2) - 0.5) * 170, c.h / 2 + (L.length > 1 ? i / (L.length - 1) - 0.5 : 0) * (c.h - 420) - 120 * (1 - e), lerp(1.8, 1, e), () => cutting(c, s, w, i + 4, c.v.sub), (rand(i + 14) - 0.5) * 0.34 + (1 - e) * 0.4); }); }
  function sticky(c) {
    const e = out(step(c.t - 0.05) / 0.25), g = c.g, n = 620, h = n / 2, k = ink(c.a); if (c.t < 0.05) return; const { size, R } = sized(c, c.v.title, n - 90, n - 150, c.font, 1.24, 150);
    scaled(c, c.w / 2, c.h / 2 - 90 * (1 - e), lerp(1.6, 1, e), () => {
      const lift = 16 + 10 * Math.sin(c.t * 1.7); paper(c, () => { g.beginPath(); g.moveTo(-h, -h); g.lineTo(h, -h); g.quadraticCurveTo(h + 2, h * 0.5, h - 8, h - lift); g.quadraticCurveTo(h * 0.2, h + 8, -h, h - 4); g.closePath(); }, c.a, 1.6);
      const top = g.createLinearGradient(0, -h, 0, h); top.addColorStop(0, 'rgba(0,0,0,.09)'); top.addColorStop(0.16, 'rgba(0,0,0,0)'); top.addColorStop(0.8, 'rgba(255,255,255,0)'); top.addColorStop(1, 'rgba(255,255,255,.28)'); g.fillStyle = top; g.fill(); R.forEach((s, i) => { g.save(); const p = clamp((step(c.t) - 0.35 - i * 0.25) / 0.3), w = wide(c, s, size); g.beginPath(); g.rect(-w / 2 - 20, -n, (w + 40) * p, n * 2); g.clip(); put(c, s, 0, 14 + (i - (R.length - 1) / 2) * size * 1.24, size, c.font, k, 'center'); g.restore(); });
    }, -0.05 + (1 - e) * 0.35);
  }
  function tape(c) { const { size, R } = sized(c, c.v.title, c.w - 150, c.h, c.font, 1.62, 150), h = size * 1.42; R.forEach((s, i) => { const q = step(c.t - 0.05 - i * 0.3); if (q < 0) return; const e = out(q / 0.3), w = (wide(c, s, size) + 110), g = c.g; g.save(); g.translate(c.w / 2, c.h / 2 + (i - (R.length - 1) / 2) * size * 1.62); g.rotate((rand(i + 6) - 0.5) * 0.1); g.globalAlpha = 0.95; paper(c, poly(g, rip(-w / 2, -h / 2, Math.max(20, w * e), h, i * 4 + 1, 'rl', 7)), c.a, 0.6); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-w / 2 + 6, -h * 0.38, Math.max(0, w * e - 12), h * 0.14); g.beginPath(); g.rect(-w / 2, -h, w * e - 20, h * 2); g.clip(); put(c, s, 0, 0, size, c.font, ink(c.a), 'center'); g.restore(); }); }
  function label(c) {
    const { size, R } = sized(c, c.v.title.toUpperCase(), c.w - 150, c.h, 'archivo', 1.55, 130), h = size * 1.4, all = R.join('').length, each = Math.min(0.09, c.len * 0.5 / all); let n = 0;
    R.forEach((s, i) => { const g = c.g, whole = isDev(s), parts = whole ? s.split(/(?<= )/) : [...s], from = n; n += parts.length; const on = clamp((c.t - 0.1 - from * each) / each / parts.length) * parts.length, shown = Math.min(parts.length, Math.ceil(on)); if (on <= 0) return; const full = wide(c, s, size, 'archivo') + 100, w = shown < parts.length ? wide(c, parts.slice(0, shown).join(''), size, 'archivo') + 60 : full, x = -full / 2; g.save(); g.translate(c.w / 2, c.h / 2 + (i - (R.length - 1) / 2) * size * 1.55); g.rotate((rand(i + 2) - 0.5) * 0.06);
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14 * c.k; g.shadowOffsetY = 7 * c.k; g.fillStyle = c.a; g.fillRect(x, -h / 2, w, h); g.shadowColor = 'transparent'; const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, 'rgba(255,255,255,.28)'); f.addColorStop(0.12, 'rgba(255,255,255,.05)'); f.addColorStop(0.88, 'rgba(0,0,0,.05)'); f.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = f; g.fillRect(x, -h / 2, w, h);
      const t = parts.slice(0, shown).join(''); [[3, 3, 'rgba(0,0,0,.35)'], [-2, -2, 'rgba(255,255,255,.5)'], [0, 0, '#f7f5f0']].forEach(([dx, dy, k]) => put(c, t, x + 50 + dx, dy, size, 'archivo', k)); g.restore(); });
  }
  function stamp(c) {
    const at = 0.12, k = c.k, e = clamp(c.t / at), hit = c.t - at, w = c.w, h = c.h, H = sized(c, c.v.title.toUpperCase(), w - 190, 230, c.font, 1.05, 260), low = c.v.sub, tall = H.R.length * H.size * 1.05 + 90 + (low ? 62 : 0);
    const mark = once(JSON.stringify(['stamp', c.v, c.font, c.a, k]), () => canvas(w * k, h * k, g => { g.scale(k, k); g.translate(w / 2, h / 2); const q = Object.assign({}, c, { g }), wd = Math.max(...H.R.map(r => wide(q, r, H.size)), low ? 420 : 0) + 110; g.strokeStyle = g.fillStyle = c.a; g.lineJoin = 'round'; g.lineWidth = 15; g.strokeRect(-wd / 2, -tall / 2, wd, tall); g.lineWidth = 5; g.strokeRect(-wd / 2 + 20, -tall / 2 + 20, wd - 40, tall - 40); H.R.forEach((r, i) => put(q, r, 0, -tall / 2 + 45 + H.size * 0.525 + i * H.size * 1.05, H.size, c.font, c.a, 'center')); if (low) put(q, low, 0, tall / 2 - 62, 44, 'semibold', c.a, 'center', { max: wd - 90 });
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = 0.35 + rand(i) * 0.6; g.beginPath(); g.arc((rand(i + 1000) - 0.5) * w, (rand(i + 2000) - 0.5) * h, 0.8 + rand(i + 3000) ** 5 * 9, 0, TAU); g.fill(); } g.globalAlpha = 1; for (let i = 0; i < 14; i++) { const x = (rand(i + 60) - 0.5) * w, y = (rand(i + 80) - 0.5) * h, r = 60 + rand(i) * 120, f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(0,0,0,.24)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); } })), shake = hit > 0 ? Math.exp(-hit * 16) * Math.sin(hit * 110) * 14 : 0;
    c.g.globalAlpha = lerp(0.2, 0.94, e); scaled(c, w / 2 + shake, h / 2, lerp(2.6, 1, e * e), () => c.g.drawImage(mark, -w / 2, -h / 2, w, h), -0.12); c.g.globalAlpha = 1;
  }
  function note(c) { // written by hand on a page from a notebook
    const g = c.g, w = c.w - 60, gap = 92, font = c.font, size = 74, R = wrap(c, c.v.title, size, w - 210, font), h = Math.min(c.h - 60, R.length * gap + 180), k = Math.min(1, (h - 130) / (R.length * gap)), e = out(step(c.t) / 0.3), all = R.map(r => wide(c, r, size, font)), sum = all.reduce((a, b) => a + b, 0), d = clamp((c.t - 0.35) / Math.min(c.len * 0.6, sum / 900)) * sum; let done = 0, tip = null;
    scaled(c, c.w / 2, c.h / 2 + 200 * (1 - e), 1, () => { torn(c, -w / 2, -h / 2, w, h, WHITE, 8, 'l', 1.6); g.fillStyle = 'rgba(70,120,190,.32)'; for (let y = -h / 2 + 118; y < h / 2 - 20; y += gap * k) g.fillRect(-w / 2 + 12, y, w - 14, 2.5); g.fillStyle = 'rgba(214,60,60,.5)'; g.fillRect(-w / 2 + 112, -h / 2 + 2, 3, h - 4); g.save(); g.globalCompositeOperation = 'destination-out'; for (let y = -h / 2 + 90; y < h / 2 - 40; y += 150) { g.beginPath(); g.arc(-w / 2 + 54, y, 17, 0, TAU); g.fill(); } g.restore();
      R.forEach((r, i) => { const y = -h / 2 + 118 + i * gap * k - 26 * k, x = -w / 2 + 142, p = clamp((d - done) / all[i]); done += all[i]; if (p <= 0) return; g.save(); g.beginPath(); g.rect(x - 10, y - gap, (all[i] * k + 20) * p, gap * 2); g.clip(); put(c, r, x, y, size * k, font, c.a); g.restore(); if (p < 1) tip = [x + all[i] * k * p, y + 14 * k + Math.sin(c.t * 38) * 14 * k]; });
      if (tip) { g.save(); g.translate(...tip); g.rotate(0.62); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16 * c.k; g.shadowOffsetX = 14 * c.k; g.shadowOffsetY = 14 * c.k; path(g, [[0, 0], [-13, -44], [-13, -330], [13, -330], [13, -44]]); g.closePath(); g.fillStyle = COAL; g.fill(); g.shadowColor = 'transparent'; path(g, [[0, 0], [-13, -44], [13, -44]]); g.fillStyle = '#c9a25a'; g.fill(); g.fillStyle = c.a; g.fillRect(-13, -330, 26, 40); g.restore(); } }, -0.02 + (1 - e) * 0.2);
  }
  function unfold(c) {
    const w = 760, h = c.h - 80, third = h / 3, one = sized(c, c.v.title, w - 110, third - 50, c.font, 1.2, 170), { size, R } = one.size > 74 ? one : sized(c, c.v.title, w - 110, h - 130, c.font, 1.2, 100), k = c.k, g = c.g, sheet = once(JSON.stringify(['fold', c.v, c.font, c.a, k]), () => canvas(w * k, h * k, q => { q.scale(k, k); q.fillStyle = c.a; q.fillRect(0, 0, w, h); q.fillStyle = grit(q); q.fillRect(0, 0, w, h); const o = Object.assign({}, c, { g: q }); R.forEach((r, i) => put(o, r, w / 2, h / 2 + (i - (R.length - 1) / 2) * size * 1.2, size, c.font, ink(c.a), 'center')); })), e = out(step(c.t) / 0.3), turn = d => both((step(c.t) - d) / 0.42) * Math.PI;
    // Each outer third turns over the middle one: a = 0 lies on it, a half turn is open
    const flap = (a, up) => { const f = -Math.cos(a), y = up ? -third / 2 : third / 2, dir = up ? -1 : 1; g.save(); g.translate(0, y); g.scale(1 - 0.05 * Math.sin(a), 1); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 24 * k; g.shadowOffsetY = 10 * k; if (f > 0) { const H = third * f; g.drawImage(sheet, 0, up ? 0 : third * 2 * k, w * k, third * k, -w / 2, up ? -H : 0, w, H); g.shadowColor = 'transparent'; g.fillStyle = `rgba(0,0,0,${0.32 * (1 - f)})`; g.fillRect(-w / 2, up ? -H : 0, w, H); } else { const H = -third * f; g.fillStyle = mix(c.a, '#8a7a60', 0.22 + 0.3 * Math.sin(a)); g.fillRect(-w / 2, up ? 0 : -H, w, H); g.shadowColor = 'transparent'; g.fillStyle = grit(g); g.fillRect(-w / 2, up ? 0 : -H, w, H); } g.restore(); return dir; };
    scaled(c, c.w / 2, c.h / 2 + 300 * (1 - e), lerp(0.7, 1, e), () => { const a = turn(0.35), b = turn(0.72); g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30 * k; g.shadowOffsetY = 14 * k; g.drawImage(sheet, 0, third * k, w * k, third * k, -w / 2, -third / 2, w, third); g.restore(); flap(b, false); flap(a, true); [[-third / 2, a], [third / 2, b]].forEach(([y, q]) => { if (q < 1.6) return; const f = g.createLinearGradient(0, y - 26, 0, y + 26); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.48, 'rgba(0,0,0,.16)'); f.addColorStop(0.52, 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(-w / 2, y - 26, w, 52); }); }, 0.025 + (1 - e) * 0.3);
  }
  function receipt(c) {
    const L = lines(c.v.data).slice(0, 9).map(l => { const m = /^(.*?)[\s:]+((?:Rs\.?|NPR|रू\.?|रु\.?|[$€£₹₨])?\s*-?[\d०-९][\d०-९,.]*\S*)$/iu.exec(l) || [l, l, '']; return { name: m[1], text: m[2] }; }), like = format(L.reduce((a, r) => r.text.length > a.length ? r.text : a, '') || '0'), g = c.g, w = 620, line = 62, h = 330 + (L.length + 2) * line, k = Math.min(1, (c.h - 20) / h), out1 = step(clamp((c.t - 0.05) / Math.min(1.6, c.len * 0.5))), p = clamp(out1 * 1.02), F = 'typewriter';
    g.save(); g.translate(c.w / 2, (c.h - h * k) / 2); g.scale(k, k); g.beginPath(); g.rect(-w, -40, w * 2, h + 120); g.clip(); g.translate(0, -h * (1 - p)); const zig = []; for (let i = 0; i <= 31; i++) zig.push([w / 2 - i * 20, h + (i % 2 ? 16 : 0)]); paper(c, poly(g, [[-w / 2, 0], [w / 2, 0], ...zig]), WHITE, 1.4);
    put(c, c.v.title, 0, 74, 66, F, COAL, 'center', { max: w - 80 }); const dash = y => { g.strokeStyle = COAL; g.lineWidth = 2.5; g.setLineDash([12, 9]); path(g, [[-w / 2 + 40, y], [w / 2 - 40, y]]); g.stroke(); g.setLineDash([]); }; dash(130);
    L.forEach((r, i) => { const y = 172 + i * line; put(c, r.name, -w / 2 + 42, y, 40, F, COAL, 'left', { max: w * 0.52 }); put(c, r.text, w / 2 - 42, y, 40, F, COAL, 'right'); }); let y = 172 + L.length * line; dash(y - 18); y += 32; put(c, c.v.after, -w / 2 + 42, y, 56, F, COAL, 'left', { max: w * 0.42 }); put(c, like.write(L.reduce((s, r) => s + format(r.text || '0').value, 0)), w / 2 - 42, y, 56, F, COAL, 'right', { max: w * 0.46 }); y += 56; for (let x = -w / 2 + 70, i = 0; x < w / 2 - 74; i++) { const b = 2 + Math.floor(rand(i + 5) * 4) * 2; g.fillStyle = COAL; g.fillRect(x, y, b, 70); x += b + 3 + Math.floor(rand(i + 50) * 3) * 2; } put(c, c.v.sub, 0, y + 104, 36, F, COAL, 'center', { max: w - 80 }); g.restore();
  }
  function secret(c) { // a typed file with black bars, which slide off the words that matter
    const g = c.g, w = c.w - 60, h = c.h - 40, words = lines(c.v.title).join(' ').split(/\s+/), [a, b] = marked(words, c.v.mark), e = out(step(c.t) / 0.3), F = 'typewriter', dev = isDev(c.v.title); let size = 74, R; do { size *= 0.94; let i = 0; R = column(c, () => words[i++], size, w - 130, F); } while (size > 24 && R.length * size * 1.62 > h - 330); const gap = size * 1.62, y0 = -h / 2 + 200, open = (c.t - 0.9) / 0.5; let n = 0;
    scaled(c, c.w / 2, c.h / 2 + 200 * (1 - e), 1, () => { paper(c, () => { g.beginPath(); g.rect(-w / 2, -h / 2, w, h); }, CREAM, 1.7); put(c, c.v.sub, -w / 2 + 64, -h / 2 + 88, 64, F, '#b3261e', 'left', { max: w - 130 }); g.fillStyle = COAL; g.fillRect(-w / 2 + 64, -h / 2 + 134, w - 128, 3);
      R.forEach((r, i) => r.forEach(u => { const x = -w / 2 + 65 + u.x, y = y0 + i * gap, on = n >= a && n < b, p = on ? both(open - (n - a) * 0.12) : 0, m = n++; put(c, u.s, x, y, size, F, COAL); if (p < 1 && (on || rand(m + 3) < 0.82)) { g.fillStyle = '#0d0d0d'; const q = u.w + 12; g.fillRect(x - 6 + q * p, y - size * (dev ? 0.7 : 0.5), q * (1 - p), size * (dev ? 1.5 : 1.12)); } }));
      const from = y0 + R.length * gap + 12, F2 = Math.floor((h / 2 - 40 - from) / 40); if (F2 > 0) print(c, column(c, prose(dev, 13), 26, w - 130, F, F2), -w / 2 + 65, from, 26, 40, F, '#8b857a'); }, 0.018 + (1 - e) * 0.15);
  }

  const T = [['title', 'Text', 'area']], P = X('Paper', { a: '#d8392b', b: '#2f6f9f', font: 'poppins', sound: '' }), HI = '#ffe14d';
  G.LIST.push(
    P('Paper cut letters', letters, { title: 'Cut it out' }, { h: 620, dur: 3, a: '#e2402f', b: '#f2b632', ask: T, sound: 'paper-15' }),
    P('Torn paper strips', strips, { title: 'Words on torn paper look handmade' }, { h: 640, dur: 3, ask: T, font: 'anton', sound: 'paper-01' }),
    P('Paper cut layers', stack(false), { title: 'Made of paper' }, { h: 1000, a: '#f3a45c', b: '#5b2a5e', ask: T, font: 'titan', sound: 'paper-06' }),
    P('Paper cut frame', stack(true), { title: '' }, { h: 1000, a: '#2e8c82', b: '#0d3b4a', ask: [['title', 'Text at the bottom, or leave empty', 'area']], font: 'titan', sound: 'paper-06' }),
    P('Words cut through paper', through, { title: 'LOOK\nINSIDE' }, { h: 1000, a: '#f4ecdb', ask: T, font: 'anton', b: undefined, sound: 'paper-14' }),
    P('Paper highlight', book, { title: 'Everybody starts with nothing. The ones who keep going get somewhere, one page at a time.', mark: 'The ones who keep going get somewhere' }, { h: 1000, dur: 4, a: HI, b: undefined, font: 'serif', ask: [['title', 'Text', 'area'], ['mark', 'Words to highlight, empty for all']], sound: 'paper-10' }),
    P('Newspaper headline', news, { title: 'Local shop sells out in a day', sub: 'Your Paper Name' }, { h: 1000, dur: 4, a: HI, b: undefined, font: 'serif', ask: [['title', 'Headline', 'area'], ['sub', 'Name of the paper']], sound: 'paper-05' }),
    P('Spinning newspaper', spin, { title: 'You will not believe this', sub: 'Your Paper Name' }, { h: 1300, a: undefined, b: undefined, ask: [['title', 'Headline', 'area'], ['sub', 'Name of the paper']], sound: 'whoosh-14' }),
    P('Word match cut', match, { title: 'focus', way: 'Fast' }, { h: 1000, dur: 3, a: HI, b: '#c8362b', ask: [['title', 'Word, or two short ones'], ['way', 'Speed', ['Fast', 'Medium', 'Slow']]], sound: 'camera-08' }),
    P('Dictionary meaning', meaning, { title: 'focus', kind: 'noun', sub: 'the one thing you give all your attention to' }, { h: 1000, a: HI, b: undefined, font: 'serif', ask: [['title', 'Word'], ['kind', 'Kind of word'], ['sub', 'What it means', 'area']], sound: 'paper-04' }),
    P('Torn headline', clipping, { title: 'Small team, big win', sub: 'LOCAL NEWS' }, { h: 620, a: HI, b: undefined, ask: [['title', 'Headline', 'area'], ['sub', 'Small words above it']], sound: 'paper-02' }),
    P('Headlines pile up', pile, { data: 'Everyone is talking about it\nPrices go up again\nWhat happens next?\nPeople want answers', sub: 'TODAY' }, { h: 1350, a: undefined, b: undefined, ask: [['data', 'One headline per line', 'area'], ['sub', 'Small words above each']], sound: 'paper-08' }),
    P('Sticky note', sticky, { title: 'Call the client!' }, { w: 760, h: 760, a: '#ffe066', b: undefined, size: 0.7, font: 'kalam', ask: T, sound: 'paper-17' }),
    P('Tape label', tape, { title: 'Do not forget' }, { h: 420, a: '#ead9ae', b: undefined, font: 'kalam', ask: T, sound: 'paper-16' }),
    P('Label maker', label, { title: 'Read this' }, { h: 420, a: '#c62f2a', b: undefined, ask: T, sound: 'typing-01' }),
    P('Rubber stamp', stamp, { title: 'Approved', sub: '' }, { h: 560, dur: 2.5, a: '#c8281f', b: undefined, font: 'archivo', ask: [['title', 'Text'], ['sub', 'Small words under it']], sound: 'paper-12' }),
    P('Handwritten page', note, { title: 'Three things I wish somebody had told me when I started' }, { h: 760, dur: 4.5, a: '#1f3f8f', b: undefined, font: 'kalam', ask: T, sound: 'paper-09' }),
    P('Folded note opens', unfold, { title: 'You are invited' }, { w: 860, h: 1000, a: '#f4ecdb', b: undefined, font: 'abril', ask: T, sound: 'paper-07' }),
    P('Receipt', receipt, { title: 'The Corner Shop', data: 'Coffee Rs. 150\nNotebook Rs. 320\nBig idea Rs. 0', after: 'TOTAL', sub: 'Thank you, come again' }, { w: 760, h: 900, a: undefined, b: undefined, ask: [['title', 'Shop'], ['data', 'One per line: thing and price', 'area'], ['after', 'Word for the total'], ['sub', 'Last line']], sound: 'cartoon-18' }),
    P('Secret file', secret, { title: 'The plan was never to be first. The plan was to still be here when everyone else had left.', mark: 'to still be here', sub: 'TOP SECRET' }, { h: 940, dur: 4, a: undefined, b: undefined, ask: [['title', 'Text', 'area'], ['mark', 'Words to uncover, empty for all'], ['sub', 'Red words at the top']], sound: 'paper-10' })
  );
  G.LIST.forEach(e => { if (e.cat === 'Paper') { e.a = e.a || null; if (!e.b) delete e.b; } });
  const api = { marked, deepest };
  root.Paper = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
