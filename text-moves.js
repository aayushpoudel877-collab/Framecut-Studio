// Animations for text layers in After Effects: letter by letter, word by word or line by line.
// A pattern travels along the text. It is made of parts, one after the other: [kind, width, change]. Width 1 covers the whole text.
//   land, hit: the letter is away until this part has passed it. land arrives softly, hit at full speed
//   over: there and back once, the end of a bounce. pass: the same but softer, for patterns that only pass by
// change: x, y, blur in font sizes; sx, sy size; r, skew degrees; o opacity; track tracking; code letters further in the alphabet; fill your colour
(function (root) {
  const clamp = v => Math.max(0, Math.min(1, v)), TAU = Math.PI * 2, LETTERS = 2, WORDS = 3, LINES = 4; // After Effects' own numbers
  const T = (name, by, dur, parts, o) => Object.assign({ name, cat: 'Text', text: true, by, dur, sound: '', parts }, o);
  const pop = [['hit', 0.25, { o: 0, sx: 0, sy: 0 }], ['over', 0.2, { sx: 1.2, sy: 1.2 }], ['over', 0.15, { sx: 0.94, sy: 0.94 }]];
  const LIST = [
    T('Typewriter', LETTERS, 2, [['hit', 0.02, { o: 0 }]], { sound: 'typing-04' }),
    T('Letters fade in', LETTERS, 1.1, [['land', 0.45, { o: 0 }]]),
    T('Words rise', WORDS, 1, [['land', 0.6, { o: 0, y: 0.9 }]]),
    T('Lines slide up', LINES, 1, [['land', 0.8, { o: 0, y: 1.3 }]]),
    T('Letters pop', LETTERS, 1.1, pop),
    T('Random pop', LETTERS, 1.2, pop, { random: true }),
    T('Words stamp down', WORDS, 0.9, [['hit', 0.35, { o: 0, sx: 2.6, sy: 2.6, blur: 0.1 }], ['over', 0.25, { sx: 0.92, sy: 0.92 }]]),
    T('Letters drop and bounce', LETTERS, 1.4, [['hit', 0.25, { o: 0, y: -1.6 }], ['over', 0.25, { y: -0.34 }], ['over', 0.15, { y: -0.1 }]]),
    T('Blur to sharp', LETTERS, 1.2, [['land', 0.7, { o: 0, blur: 0.4 }]]),
    T('Letters spin in', LETTERS, 1.2, [['hit', 0.35, { o: 0, r: -150, sx: 0.2, sy: 0.2 }], ['over', 0.25, { r: 14 }]]),
    T('Letters swing in', LETTERS, 1.3, [['hit', 0.3, { o: 0, r: 42, y: 0.5 }], ['over', 0.25, { r: -14 }], ['over', 0.2, { r: 6 }]]),
    T('Fly in from the left', LETTERS, 1, [['land', 0.55, { o: 0, x: -2.2 }]]),
    T('Fast wind', LETTERS, 1, [['hit', 0.35, { o: 0, x: 2.2, skew: -34, blur: 0.08 }], ['over', 0.25, { x: -0.07, skew: 9 }]]),
    T('Letters stretch up', LETTERS, 1.1, [['hit', 0.3, { sy: 0 }], ['over', 0.2, { sy: 1.28 }], ['over', 0.15, { sy: 0.9 }]]),
    T('Film title', LETTERS, 2.4, [['land', 1, { o: 0, track: 60, blur: 0.06 }]]),
    T('Random letters', LETTERS, 1.1, [['hit', 0.12, { o: 0 }]], { random: true }),
    T('Secret code', LETTERS, 1.6, [['hit', 0.45, { code: 18 }]]),
    T('Colour fills in', WORDS, 1.6, [['land', 0.25, { fill: 1 }]], { a: '#ffd23e', only: 'out' }),
    T('Wave', LETTERS, 1.8, [['pass', 0.6, { y: -0.32 }]], { loop: true }),
    T('Jump one by one', LETTERS, 1.6, [['pass', 0.24, { y: -0.3, sx: 1.12, sy: 1.12 }]], { loop: true }),
    T('Colour passes by', LETTERS, 1.8, [['pass', 0.45, { fill: 1 }]], { a: '#4aa3ff', loop: true }),
    T('Shaky letters', LETTERS, 2, [['pass', 1, { x: 0.05, y: 0.05, r: 5 }]], { loop: true, shake: true }),
    T('Take text animation off', LETTERS, 1, []),
  ];

  // The numbers for After Effects' range selector. o: { len, s strength, a colour, by, out }
  function plan(e, o) {
    const out = e.only === 'out' || !e.loop && !!o.out, all = e.parts.reduce((a, p) => a + p[1], 0); let at = 0;
    return { name: e.name, tag: e.loop || e.only ? 'moves' : out ? 'out' : 'in', by: o.by, random: !!e.random, loop: !!e.loop, shake: !!e.shake, parts: e.parts.map(([kind, wide, to]) => {
      let a = at, b = at += wide; if (out) [a, b] = [all - b, all - a]; // leaving is arriving played backwards
      const away = kind === 'land' || kind === 'hit', set = {};
      Object.entries(to).forEach(([k, v]) => { set[k] = k === 'o' ? v : k === 'fill' ? o.a : k === 'sx' || k === 'sy' ? Math.max(0, 1 + (v - 1) * o.s) : v * o.s; });
      return { shape: !away ? kind === 'over' ? 4 : 6 : out ? 3 : 2, low: kind === 'land' ? 80 : 0, high: kind === 'over' ? 50 : 0, wide, from: -b, end: o.len * (1 + b) / (1 + all), set };
    }) };
  }
  function curve(x, a, b, c, d) { let lo = 0, hi = 1, u = 0.5; for (let k = 0; k < 18; k++) { u = (lo + hi) / 2; if (3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * c + u * u * u < x) lo = u; else hi = u; } return 3 * (1 - u) * (1 - u) * u * b + 3 * (1 - u) * u * u * d + u * u * u; }
  // How far a part pulls unit i of n away, 0 to 1: the same sums After Effects does
  function pull(p, i, n, t) {
    const from = p.from + (1 - p.from) * clamp(t / p.end), x = clamp(((i + 0.5) / n - from) / p.wide);
    const v = p.shape === 2 ? x : p.shape === 3 ? 1 - x : p.shape === 4 ? 1 - Math.abs(2 * x - 1) : (1 - Math.cos(x * TAU)) / 2;
    return v <= 0 ? 0 : v >= 1 ? 1 : p.low || p.high ? curve(v, p.low / 100, 0, 1 - p.high / 100, 1) : v;
  }

  // The preview: a sample text at t seconds
  const SAMPLE = ['Make every', 'word count'], mix = (c, k) => `rgb(${[1, 3, 5].map(i => Math.round(255 + (parseInt(c.slice(i, i + 2), 16) - 255) * k))})`;
  function draw(g, W, H, e, t, o) {
    const q = plan(e, o), size = Math.min(W * 0.14, H * 0.24), letters = []; if (q.loop) t %= o.len;
    g.save(); g.font = `700 ${size}px "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    let word = -1; SAMPLE.forEach((line, row) => { word++; [...line].forEach((c, i) => { if (c === ' ') word++; else letters.push({ c, row, word, i }); }); });
    const unit = l => q.by === LETTERS ? letters.indexOf(l) : q.by === WORDS ? l.word : l.row, n = Math.max(...letters.map(unit)) + 1, order = Array.from({ length: n }, (_, i) => i); if (q.random) order.sort((a, b) => Math.sin(a * 91.7 + 3) - Math.sin(b * 91.7 + 3));
    const now = letters.map(l => {
      const u = unit(l), m = { x: 0, y: 0, sx: 1, sy: 1, r: 0, skew: 0, o: 1, blur: 0, track: 0, code: 0, fill: 0 };
      q.parts.forEach(p => {
        const k = q.shake ? 1 : pull(p, order.indexOf(u), n, t), sway = i => q.shake ? Math.sin(t * 19 + u * 7.3 + i * 2.1) * 0.6 + Math.sin(t * 31 + u * 3.7 + i) * 0.4 : 1; if (!k) return;
        Object.entries(p.set).forEach(([key, v], i) => { if (key === 'fill') m.fill = k; else if (key === 'o' || key === 'sx' || key === 'sy') m[key] *= 1 + (v - 1) * k; else m[key] += v * k * sway(i); });
      });
      return m;
    });
    letters.forEach((l, k) => { const n = Math.round(now[k].code), base = l.c < 'a' ? 65 : 97; if (n) l.c = String.fromCharCode((l.c.charCodeAt(0) - base + n) % 26 + base); });
    SAMPLE.forEach((line, row) => { // each letter in its place, once it is known which letters show
      const mine = letters.filter(l => l.row === row), shown = [...line]; mine.forEach(l => { shown[l.i] = l.c; }); const width = n => g.measureText(shown.slice(0, n).join('')).width, left = (W - width(line.length)) / 2;
      mine.forEach(l => { l.x = left + (width(l.i) + width(l.i + 1)) / 2; l.y = H / 2 + (row - 0.5) * size * 1.25; });
    });
    letters.forEach((l, i) => {
      const m = now[i], mates = letters.filter(x => unit(x) === unit(l)), cx = (mates[0].x + mates[mates.length - 1].x) / 2, mine = letters.map((x, k) => k).filter(k => letters[k].row === l.row), wide = k => now[k].track * size / 1000 * 4; // four times as wide as real tracking, to be seen at this size
      const push = mine.reduce((a, k) => a + (k < i ? wide(k) : 0), 0) - mine.reduce((a, k) => a + wide(k), 0) / 2; if (m.o < 0.004 || !m.sx || !m.sy) return;
      g.save(); g.globalAlpha = m.o; if (m.blur * size > 0.3) g.filter = `blur(${m.blur * size}px)`; g.fillStyle = m.fill ? mix(o.a, m.fill) : '#ffffff';
      g.translate(cx + m.x * size, l.y + m.y * size); g.rotate(m.r * TAU / 360); g.transform(1, 0, Math.tan(m.skew * TAU / 360), 1, 0, 0); g.scale(m.sx, m.sy);
      g.fillText(l.c, l.x - cx + push, 0); g.restore();
    });
    g.restore();
  }

  const api = { LIST, plan, pull, draw };
  root.TextMoves = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
