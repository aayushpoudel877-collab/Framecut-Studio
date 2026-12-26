// Transitions. Two kinds here (a third, that shows both clips at once, is in transitions-more.js), all centred on the cut (p = 0 start, 0.5 the cut, 1 end):
//   move(p)  -> how the footage itself moves: { s scale, x, y shift (part of the frame), r degrees, b blur (part of the width) }
//   cover(c) -> a drawing laid over the cut. c: { g canvas, W, H, p, a colour 1, b colour 2 }
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const inn = p => p * p * p, out = p => 1 - Math.pow(1 - p, 3);
  const both = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const peak = (p, hold = 0) => clamp((1 - Math.abs(p - 0.5) * 2) / (1 - hold)); // 0 .. 1 at the cut .. 0
  const rand = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const TAU = Math.PI * 2;

  // Leaves on the first half, arrives on the second: go(1) just before the cut, come(-1) just after.
  const through = (p, f) => p < 0.5 ? f(inn(p * 2)) : f(-(1 - out((p - 0.5) * 2)));

  // Smallest scale that keeps a shifted, turned frame covering the screen. Without it, black edges show.
  function fill(m, W, H) {
    const r = Math.abs(m.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    const soft = 4 * (m.b || 0) * W; // blur fades the outer edge, so keep that part off screen
    const w = W * (1 + 2 * Math.abs(m.x || 0)) + soft, h = H * (1 + 2 * Math.abs(m.y || 0)) + soft;
    return Math.max(m.s || 1, (w * c + h * s) / W, (w * s + h * c) / H);
  }
  function moveAt(t, p, W, H) {
    const m = Object.assign({ s: 1, x: 0, y: 0, r: 0, b: 0 }, t.move(clamp(p)));
    if (!t.free) m.s = fill(m, W, H); // free: one clip over others may show what is behind it
    return m;
  }

  // ---------- drawing helpers ----------
  const wash = (c, color, a) => { c.g.globalAlpha = clamp(a); c.g.fillStyle = color; c.g.fillRect(0, 0, c.W, c.H); c.g.globalAlpha = 1; };
  const rgba = (h, a) => `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join()},${a})`;
  function blob(c, x, y, r, color, a) {
    const g = c.g.createRadialGradient(x, y, 0, x, y, Math.max(r, 1));
    g.addColorStop(0, rgba(color, clamp(a))); g.addColorStop(0.5, rgba(color, clamp(a) * 0.55)); g.addColorStop(1, rgba(color, 0));
    c.g.fillStyle = g; c.g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // A sheet that crosses the screen. dir: right, left, up, down. edge(v) bends its sides; v runs 0..1 along the edge.
  function sheet(c, color, dir, p, edge, early = 0) {
    const flat = dir === 'left' || dir === 'right', L = flat ? c.W : c.H, B = flat ? c.H : c.W, reach = 0.35;
    const front = lerp(-reach, 1 + reach, both(clamp((p + early) / 0.5))), rear = lerp(-reach, 1 + reach, both(clamp((p - 0.5 - early) / 0.5)));
    if (front <= -reach || rear >= 1 + reach) return;
    const n = 60, pt = (at, v, side) => {
      let u = (at + edge(v, side)) * L;
      if (dir === 'left' || dir === 'up') u = L - u;
      return flat ? [u, v * B] : [v * B, u];
    };
    c.g.fillStyle = color; c.g.beginPath();
    for (let i = 0; i <= n; i++) c.g.lineTo(...pt(front, i / n, 0));
    for (let i = n; i >= 0; i--) c.g.lineTo(...pt(rear, i / n, 1));
    c.g.closePath(); c.g.fill();
  }
  const lerp = (a, b, p) => a + (b - a) * p;
  const mix = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), p)).toString(16).padStart(2, '0')).join('');
  const straight = () => 0, slant = v => (v - 0.5) * 0.5;
  const wave = (v, s) => Math.sin(v * TAU * 1.5 + s * 2) * 0.07 + Math.sin(v * TAU * 3.2 + s) * 0.03;
  const torn = (v, s) => Math.sin(v * 9 + s * 4) * 0.03 + (rand(Math.round(v * 60) + s * 99) - 0.5) * 0.035;
  const bristle = (v, s) => (v - 0.5) * 0.25 + (rand(Math.round(v * 60) + s * 77) - 0.5) * 0.24;

  // Shapes that grow to fill the screen, then open up again from the middle.
  function shape(g, kind, x, y, r) {
    if (kind === 'circle') { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); g.closePath(); return; }
    const n = kind === 'star' ? 10 : 60;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      let px, py;
      if (kind === 'star') { const k = i % 2 ? 0.45 : 1; px = Math.cos(a) * r * k; py = Math.sin(a) * r * k; } else {
        const t = (i / n) * TAU; px = r * 0.062 * 16 * Math.pow(Math.sin(t), 3); py = -r * 0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - r * 0.1;
      }
      i ? g.lineTo(x + px, y + py) : g.moveTo(x + px, y + py);
    }
    g.closePath();
  }
  function grow(c, kind) {
    const far = Math.hypot(c.W, c.H) * (kind === 'circle' ? 0.52 : 1.3), { g, W, H, p } = c;
    if (p < 0.5) {
      for (const [color, late] of [[c.b, 0], [c.a, 0.12]]) { const k = clamp((p - late * 0.5) / (0.46 - late * 0.5)); if (k > 0) { g.fillStyle = color; g.beginPath(); shape(g, kind, W / 2, H / 2, far * both(k)); g.fill(); } }
    } else {
      for (const [color, late] of [[c.a, 0.12], [c.b, 0]]) { // the hole in the top sheet opens first, showing the second colour
        const k = both(clamp((p - 0.52 - (color === c.b ? 0.06 : 0)) / 0.42));
        if (k >= 1) continue;
        g.fillStyle = color; g.beginPath(); g.rect(0, 0, W, H); if (k > 0) shape(g, kind, W / 2, H / 2, far * k); g.fill('evenodd');
      }
    }
  }
  function bars(c, n, upright) {
    const L = upright ? c.W : c.H, B = upright ? c.H : c.W;
    for (let i = 0; i < n; i++) {
      const d = (i / n) * 0.16, inP = both(clamp((c.p - d) / 0.3)), outP = both(clamp((c.p - 0.52 - d) / 0.3));
      const from = outP * B, to = inP * B;
      if (to <= from) continue;
      c.g.fillStyle = i % 2 ? c.a : c.b;
      const at = Math.floor(i * L / n), w = Math.ceil(L / n) + 1;
      upright ? c.g.fillRect(at, from, w, to - from) : c.g.fillRect(from, at, to - from, w);
    }
  }
  function cells(c, across, draw) {
    const s = c.W / across, rows = Math.ceil(c.H / s);
    for (let y = 0; y < rows; y++) for (let x = 0; x < across; x++) draw(x * s, y * s, s, x + y * across, x / across, y / rows);
  }
  function snow(c, a, size) {
    const w = Math.ceil(c.W / size), h = Math.ceil(c.H / size), n = document.createElement('canvas'), f = Math.floor(c.p * 40);
    n.width = w; n.height = h;
    const g = n.getContext('2d'), d = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = rand(i * 0.37 + f * 13.7) * 255; d.data.set([v, v, v, 255], i * 4); }
    g.putImageData(d, 0, 0);
    c.g.save(); c.g.globalAlpha = clamp(a); c.g.imageSmoothingEnabled = false; c.g.drawImage(n, 0, 0, c.W, c.H); c.g.restore();
  }
  function leak(c, c1, c2, c3) {
    const k = peak(c.p, 0.1), { W, H, p } = c, R = Math.max(W, H);
    blob(c, W * lerp(-0.2, 0.9, p), H * 0.25, R * 0.8, c1, k * 1.2);
    blob(c, W * lerp(1.1, 0.1, p), H * 0.7, R * 0.7, c2, k * 1.1);
    blob(c, W * lerp(0.1, 1.1, p), H * lerp(0.8, 0.4, p), R * 0.5, c3, k);
    wash(c, c3, Math.pow(k, 5) * 0.98);
  }

  const M = (name, cat, dur, sound, move) => ({ name, cat, dur, sound, move });
  const C = (name, cat, dur, sound, cover, a, b) => ({ name, cat, dur, sound, cover, a, b });

  const TRANSITIONS = [
    M('Zoom in', 'Camera', 0.5, 'whoosh-08', p => p < 0.5 ? { s: 1 + inn(p * 2) * 1.6, b: inn(p * 2) * 0.02 } : { s: 1 + (1 - out(p * 2 - 1)) * 0.5, b: (1 - out(p * 2 - 1)) * 0.02 }),
    M('Zoom out', 'Camera', 0.5, 'whoosh-08', p => p < 0.5 ? { s: 1 + inn(p * 2) * 0.4, b: inn(p * 2) * 0.02 } : { s: 1 + (1 - out(p * 2 - 1)) * 1.8, b: (1 - out(p * 2 - 1)) * 0.02 }),
    M('Whip left', 'Camera', 0.5, 'transition-03', p => through(p, k => ({ x: -k * 0.4, b: Math.abs(k) * 0.035 }))),
    M('Whip right', 'Camera', 0.5, 'transition-03', p => through(p, k => ({ x: k * 0.4, b: Math.abs(k) * 0.035 }))),
    M('Whip up', 'Camera', 0.5, 'transition-02', p => through(p, k => ({ y: -k * 0.4, b: Math.abs(k) * 0.035 }))),
    M('Whip down', 'Camera', 0.5, 'transition-02', p => through(p, k => ({ y: k * 0.4, b: Math.abs(k) * 0.035 }))),
    M('Spin right', 'Camera', 0.6, 'whoosh-03', p => through(p, k => ({ r: k * 90, b: Math.abs(k) * 0.02 }))),
    M('Spin left', 'Camera', 0.6, 'whoosh-03', p => through(p, k => ({ r: -k * 90, b: Math.abs(k) * 0.02 }))),
    M('Twist zoom', 'Camera', 0.6, 'whoosh-08', p => through(p, k => ({ r: k * 25, s: 1 + Math.abs(k) * 1.8, b: Math.abs(k) * 0.02 }))),
    M('Corner throw', 'Camera', 0.5, 'transition-03', p => through(p, k => ({ x: -k * 0.3, y: -k * 0.3, r: k * 12, b: Math.abs(k) * 0.03 }))),
    M('Shake', 'Camera', 0.5, 'impact-05', p => { const k = peak(p), f = Math.floor(p * 15); return { x: (rand(f) - 0.5) * 0.12 * k, y: (rand(f + 50) - 0.5) * 0.12 * k, r: (rand(f + 90) - 0.5) * 6 * k, b: k * 0.004 }; }),
    M('Beat punch', 'Camera', 0.5, 'impact-06', p => p < 0.5 ? {} : { s: 1 + (1 - out(p * 2 - 1)) * 0.35 }),
    M('Heartbeat', 'Camera', 0.7, 'impact-08', p => ({ s: 1 + 0.18 * (Math.max(0, Math.sin(clamp(p / 0.35) * Math.PI)) + Math.max(0, Math.sin(clamp((p - 0.45) / 0.35) * Math.PI))) })),
    M('Blur through', 'Camera', 0.6, 'whoosh-07', p => ({ s: 1 + peak(p) * 0.12, b: both(peak(p)) * 0.06 })),

    C('White flash', 'Light', 0.4, 'click-01', c => wash(c, c.a, Math.pow(peak(c.p, 0.1), 1.6)), '#ffffff'),
    C('Camera flash', 'Light', 0.5, 'camera-01', c => { const f = c.p < 0.5 ? c.p > 0.3 && c.p < 0.38 ? 0.7 : c.p > 0.44 ? 1 : 0 : 1 - out((c.p - 0.5) * 2); wash(c, c.a, f); }, '#ffffff'),
    C('Dip to black', 'Light', 0.8, 'whoosh-07', c => wash(c, c.a, both(peak(c.p, 0.1))), '#000000'),
    C('Warm light leak', 'Light', 1, 'transition-01', c => leak(c, '#ff6a00', '#ff2d55', '#ffd28a')),
    C('Pink light leak', 'Light', 1, 'transition-01', c => leak(c, '#ff3da6', '#7a4dff', '#ffd6f0')),
    C('Blue light leak', 'Light', 1, 'transition-01', c => leak(c, '#0a84ff', '#00e0c6', '#dff6ff')),
    C('Film burn', 'Light', 0.9, 'whoosh-07', c => {
      const k = peak(c.p, 0.12), f = Math.floor(c.p * 26), R = Math.max(c.W, c.H), n = 9;
      for (let i = 0; i < n; i++) blob(c, rand(i) * c.W, rand(i + 20) * c.H, R * (0.15 + 0.6 * k) * (0.8 + rand(f + i) * 0.4), i % 3 ? '#ff5a00' : '#c81800', k * 1.4);
      for (let i = 0; i < 5; i++) blob(c, rand(i + 40) * c.W, rand(i + 60) * c.H, R * 0.6 * k * k, '#ffd24a', k * 1.2);
      wash(c, '#fff3c4', Math.pow(k, 4));
    }),
    C('Lens streak', 'Light', 0.6, 'transition-03', c => {
      const k = peak(c.p), y = c.H / 2, w = c.W;
      wash(c, '#ffffff', Math.pow(k, 5));
      for (const [h, col, a] of [[0.28, c.a, 0.6], [0.09, c.a, 0.9], [0.02, '#ffffff', 1]]) {
        const s = c.H * h * k, g = c.g.createLinearGradient(0, y - s, 0, y + s);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, a * k)); g.addColorStop(1, rgba(col, 0)); c.g.fillStyle = g; c.g.fillRect(0, y - s, w, s * 2);
      }
      blob(c, w * c.p, y, c.H * 0.35 * k, '#ffffff', k);
    }, '#4aa8ff'),

    C('Glitch', 'Digital', 0.5, 'transition-06', c => {
      const k = peak(c.p, 0.25), f = Math.floor(c.p * 14), cols = ['#00f0ff', '#ff0055', '#ffffff', '#101014', '#7a2dff'];
      for (let i = 0; i < 70; i++) {
        if (rand(i + f * 71) > k * 1.05) continue;
        const h = c.H * (0.006 + rand(i + f * 3) * 0.07), w = c.W * (0.15 + rand(i + f * 7) * 0.9);
        c.g.globalAlpha = 0.75 + rand(i) * 0.25; c.g.fillStyle = cols[Math.floor(rand(i + f * 11) * cols.length)];
        c.g.fillRect((rand(i + f * 5) * 1.3 - 0.3) * c.W, rand(i + f * 13) * c.H, w, h);
      }
      c.g.globalAlpha = 1;
    }),
    C('TV static', 'Digital', 0.5, 'glitch-02', c => { snow(c, peak(c.p, 0.4) * 1.05, c.W / 180); }),
    C('Old tape', 'Digital', 0.7, 'glitch-02', c => {
      const k = peak(c.p, 0.3), f = c.p * 3;
      snow(c, Math.pow(k, 2), c.W / 140);
      for (let i = 0; i < 6; i++) { const y = ((rand(i) + f * (0.5 + rand(i + 9))) % 1.2 - 0.1) * c.H, h = c.H * 0.03 * (1 + rand(i + 4) * 2); c.g.globalAlpha = k * 0.8; c.g.fillStyle = i % 2 ? '#e8f4ff' : '#1b2a6b'; c.g.fillRect(0, y, c.W, h); c.g.fillStyle = '#ff2a6d'; c.g.fillRect(0, y + h, c.W, h * 0.15); }
      c.g.globalAlpha = 1;
    }),
    C('Pixels', 'Digital', 0.8, 'typing-04', c => cells(c, 14, (x, y, s, i) => {
      const r = rand(i) * 0.38;
      if (c.p > r + 0.04 && c.p < 0.55 + r) { c.g.fillStyle = rand(i + 5) > 0.35 ? c.a : c.b; c.g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(s) + 1, Math.ceil(s) + 1); }
    }), '#111827', '#4aa3ff'),
    C('Dots', 'Digital', 0.8, 'transition-08', c => cells(c, 11, (x, y, s, i, u, v) => {
      const d = (u + v) * 0.1, k = out(clamp((c.p - d) / 0.26)) * (1 - inn(clamp((c.p - 0.52 - d) / 0.26)));
      if (k > 0) { c.g.fillStyle = c.a; c.g.beginPath(); c.g.arc(x + s / 2, y + s / 2, s * 0.76 * k, 0, TAU); c.g.fill(); }
    }), '#ff4fae'),

    C('Slide right', 'Slides', 0.7, 'transition-02', c => { sheet(c, c.b, 'right', c.p, straight, 0.05); sheet(c, c.a, 'right', c.p, straight); }, '#0060a1', '#e58821'),
    C('Slide left', 'Slides', 0.7, 'transition-02', c => { sheet(c, c.b, 'left', c.p, straight, 0.05); sheet(c, c.a, 'left', c.p, straight); }, '#0060a1', '#e58821'),
    C('Slide up', 'Slides', 0.7, 'transition-02', c => { sheet(c, c.b, 'up', c.p, straight, 0.05); sheet(c, c.a, 'up', c.p, straight); }, '#0060a1', '#e58821'),
    C('Diagonal', 'Slides', 0.7, 'transition-03', c => { sheet(c, c.b, 'right', c.p, slant, 0.05); sheet(c, c.a, 'right', c.p, slant); }, '#ff4d12', '#ffe23d'),
    C('Columns', 'Slides', 0.8, 'transition-12', c => bars(c, 6, true), '#111827', '#374151'),
    C('Blinds', 'Slides', 0.8, 'transition-12', c => bars(c, 9, false), '#7a4dff', '#ff4fae'),
    C('Liquid', 'Slides', 0.9, 'transition-05', c => { sheet(c, c.b, 'up', c.p, wave, 0.06); sheet(c, c.a, 'up', c.p, wave); }, '#1268ff', '#7fd0ff'),

    C('Circle', 'Shapes', 0.8, 'transition-08', c => grow(c, 'circle'), '#ff5a1f', '#ffd23d'),
    C('Star', 'Shapes', 0.8, 'ding-06', c => grow(c, 'star'), '#ffd23d', '#ffffff'),
    C('Heart', 'Shapes', 0.8, 'pop-06', c => grow(c, 'heart'), '#ff2d6f', '#ffc2d6'),
    C('Eye blink', 'Shapes', 0.6, 'whoosh-07', c => {
      const k = 1 - both(peak(c.p, 0.16)), { g, W, H } = c;
      g.fillStyle = c.a; g.beginPath(); g.rect(0, 0, W, H);
      if (k > 0.002) g.ellipse(W / 2, H / 2, W * (0.75 + k * 0.4), H * 0.9 * k, 0, 0, TAU);
      if (k < 0.999) g.fill('evenodd');
    }, '#000000'),
    C('Speed lines', 'Shapes', 0.5, 'whoosh-08', c => {
      const k = peak(c.p), f = Math.floor(c.p * 15), R = Math.hypot(c.W, c.H), { g } = c;
      g.fillStyle = c.a;
      for (let i = 0; i < 90; i++) {
        const a = (i + rand(i + f * 31)) / 90 * TAU, w = 0.006 + rand(i + f) * 0.022, near = R * lerp(0.52, 0.03, k) * (1 + rand(i + f * 9) * 0.4);
        g.beginPath(); g.moveTo(c.W / 2 + Math.cos(a) * near, c.H / 2 + Math.sin(a) * near); g.lineTo(c.W / 2 + Math.cos(a - w) * R, c.H / 2 + Math.sin(a - w) * R); g.lineTo(c.W / 2 + Math.cos(a + w) * R, c.H / 2 + Math.sin(a + w) * R); g.fill();
      }
      wash(c, c.a, Math.pow(k, 6));
    }, '#ffffff'),

    C('Torn paper', 'Texture', 0.9, 'paper-01', c => {
      c.g.save(); c.g.shadowColor = 'rgba(0,0,0,.5)'; c.g.shadowBlur = c.W * 0.03;
      sheet(c, '#ffffff', 'right', c.p, torn, 0.02); c.g.restore();
      sheet(c, c.a, 'right', c.p, torn);
    }, '#efe6d2'),
    C('Brush stroke', 'Texture', 0.8, 'transition-04', c => { sheet(c, c.a, 'right', c.p, bristle, 0.03); sheet(c, c.b, 'right', c.p, (v, s) => bristle(v, s) * 0.9 - 0.04 + s * 0.08); }, '#111111', '#1c1c1c'),
    C('Ink', 'Texture', 1, 'transition-01', c => {
      const { g, W, H, p } = c, R = Math.hypot(W, H);
      const spread = (k, hole) => { g.beginPath(); for (let i = 0; i < 16; i++) { const x = rand(i + hole) * W, y = rand(i + 30 + hole) * H, late = rand(i + 60) * 0.35, q = both(clamp((k - late) / (1 - late))); if (q > 0) { g.moveTo(x, y); for (let j = 0; j <= 40; j++) { const a = j / 40 * TAU, w = 1 + 0.12 * Math.sin(a * 5 + i) + 0.07 * Math.sin(a * 9 + i * 2); g.lineTo(x + Math.cos(a) * R * 0.45 * q * w, y + Math.sin(a) * R * 0.45 * q * w); } } } g.fill(); };
      g.fillStyle = c.a; spread(clamp(p / 0.46), 0);
      if (p > 0.52) { g.save(); g.globalCompositeOperation = 'destination-out'; spread(clamp((p - 0.52) / 0.46), 200); g.restore(); }
    }, '#0b0b12'),
  ];

  const api = { TRANSITIONS, moveAt, draw: { clamp, rand, lerp, mix, wash, blob, rgba, leak, shape, snow, peak, out, both } };
  root.Transitions = api; // the panel has Node too, so "module" alone does not mean Node
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
