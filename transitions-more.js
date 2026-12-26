// More transitions for the list: liquid, colour bands, light, camera moves, and the ones that show both clips at once.
//   pair(c) -> the whole picture of one moment. c: { g, W, H, p, a, b, dir, A the clip before, B the clip after }. At 0 it is A, at 1 it is B
//   dir: the way it goes, when that can be chosen: right, left, down or up
(function (root) {
  const node = typeof window === 'undefined', T = node ? require('./transitions.js') : root.Transitions, P = node ? require('./picture-list.js') : root.Pictures;
  const { clamp, rand, lerp, wash, blob, rgba, leak, shape, snow, peak, out, both: ease, mix } = T.draw, { sheet, rings, pieces, bit, inside } = P.kit;
  const TAU = Math.PI * 2, inn = p => p * p * p, frac = v => v - Math.floor(v), unit = c => Math.min(c.W, c.H), part = (p, a, b) => clamp((p - a) / (b - a));
  const sign = c => c.dir === 'left' || c.dir === 'up' ? -1 : 1, lying = c => c.dir === 'down' || c.dir === 'up';
  // Turns a drawing that goes to the right the way it should go. Gives its length and its breadth
  function aim(g, W, H, dir) {
    if (dir === 'left') g.transform(-1, 0, 0, 1, W, 0); else if (dir === 'down') g.transform(0, 1, 1, 0, 0, 0); else if (dir === 'up') g.transform(0, -1, 1, 0, 0, H);
    return dir === 'down' || dir === 'up' ? [H, W] : [W, H];
  }

  // ---------- liquid ----------
  // Shapes that touch melt together: blurred, then cut off sharply again. at: where, 0.5 keeps the edge in place, more makes the shape thinner
  function goo(size, at = 0.44) {
    const s = Math.max(0.5, Math.round(size * 2) / 2), id = `goo-${s * 10}-${Math.round(at * 100)}`, k = clamp(s * 1.5, 5, 24);
    if (!document.getElementById(id)) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.style.cssText = 'position:absolute;width:0;height:0'; e.setAttribute('aria-hidden', 'true');
      e.innerHTML = `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${s}"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${k} ${0.5 - k * at}"/></filter>`;
      document.body.append(e);
    }
    return `url(#${id})`;
  }
  const bell = q => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(q))), 0.7), dot = (g, x, y, r) => { if (r > 0.2) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } };
  const limb = (g, x, y, X, Y, r) => { g.lineWidth = r * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); dot(g, X, Y, r * 1.22); };
  function body(g, L, B, at, high, s) { g.beginPath(); g.moveTo(-L, -B); for (let i = -4; i <= 28; i++) { const v = i / 24; g.lineTo(at + high * Math.sin(v * 11 + s) + high * 0.5 * Math.sin(v * 23 + s * 2), v * B); } g.lineTo(-L, B * 2); g.closePath(); g.fill(); }
  // A front with fingers that run ahead of it and drops thrown off their tips
  function front(g, L, B, q, s, gap, fat, reach) {
    const M = Math.min(L, B), n = Math.max(3, Math.round(B / (M * gap))), at = lerp(-0.12, 1.14, q) * L, k = bell(q); body(g, L, B, at, L * 0.02 * k, s + q * 5);
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5 + (rand(i + s * 7) - 0.5) * 0.5) / n * B, r = fat * M * (0.6 + 0.8 * rand(i * 3 + s)), far = at + reach * L * (0.25 + 0.75 * rand(i * 5 + s * 11)) * k; limb(g, at - r * 2, y, far, y, r);
      for (let j = 0; j < 2; j++) { const a = rand(i * 7 + j * 31 + s); dot(g, far + r * 1.6 + (0.03 + 0.09 * j + 0.08 * a) * L * k, y + (a - 0.5) * r, r * (0.8 - 0.32 * j) * k); }
    }
  }
  function splash(g, L, B, q, s) {
    const M = Math.min(L, B), n = Math.max(4, Math.round(B / (M * 0.16))), at = lerp(-0.1, 1.14, q) * L, k = bell(q); body(g, L, B, at, L * 0.03 * k, s + q * 4);
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5 + (rand(i + s) - 0.5) * 0.7) / n * B, w = M * (0.05 + 0.06 * rand(i * 3 + s)), far = (0.08 + 0.4 * rand(i * 5 + s)) * L * k, Y = y + (rand(i * 9 + s) - 0.5) * M * 0.3 * k;
      g.beginPath(); g.moveTo(at - w, y - w); g.quadraticCurveTo(at + far * 0.3, y - w * 0.25, at + far, Y); g.quadraticCurveTo(at + far * 0.3, y + w * 0.25, at - w, y + w); g.fill(); dot(g, at + far, Y, w * 0.24 * k);
    }
    for (let j = 0; j < 60; j++) { const a = rand(j * 3 + s), r = M * (0.005 + 0.018 * Math.pow(rand(j * 7 + s), 2)) * (1.2 - a) * k; g.beginPath(); g.ellipse(at + (0.04 + 0.6 * a * a) * L * k, rand(j * 5 + s) * B, r * 1.7, r, 0, 0, TAU); g.fill(); }
  }
  function burst(g, L, B, q, s, ox, oy) {
    const x = ox * L, y = oy * B, R = 1.06 * Math.hypot(Math.max(x, L - x), Math.max(y, B - y)), k = bell(q), n = 15; dot(g, x, y, R * q);
    for (let i = 0; i < n; i++) {
      const a = (i + rand(i + s) * 0.7) / n * TAU, far = R * (q + (0.08 + 0.3 * rand(i * 3 + s)) * k), w = R * 0.04 * (0.6 + rand(i * 5 + s)) * (0.35 + q), C = Math.cos(a), S = Math.sin(a); limb(g, x + C * R * q * 0.7, y + S * R * q * 0.7, x + C * far, y + S * far, w);
      for (let j = 0; j < 2; j++) { const z = far + w * 2 + R * (0.04 + 0.08 * j + 0.06 * rand(i * 7 + j + s)) * k; dot(g, x + C * z, y + S * z, w * (0.75 - 0.3 * j) * k); }
    }
  }
  const LIQUID = { // f(g, length, breadth, q, seed): nothing at q = 0. size: how far it melts, as part of the picture
    flow: { size: 0.016, dir: 'right', f: (g, L, B, q, s) => front(g, L, B, q, s, 0.3, 0.075, 0.36) },
    drip: { size: 0.012, dir: 'down', f: (g, L, B, q, s) => front(g, L, B, q, s, 0.115, 0.032, 0.5) },
    splash: { size: 0.004, dir: 'right', f: splash },
    ribbons: {
      size: 0.012, dir: 'right', f(g, L, B, q, s) {
        const n = Math.max(5, Math.round(B / Math.min(L, B) * 6)), w = B / n; g.lineWidth = w * 1.3;
        for (let i = 0; i < n; i++) { const late = rand(i * 3 + s) * 0.42, x = lerp(-0.25, 1.35, part(q, late, 1)) * L, y = u => (i + 0.5) * w + Math.sin(u * 7 + i * 2.2 + q * 6) * w * 0.55 * (1 - q); g.beginPath(); g.moveTo(-L, y(0)); for (let j = -2; j <= 30; j++) { const X = Math.min(x, j / 28 * L * 1.1); g.lineTo(X, y(X / L)); if (X === x) break; } g.stroke(); dot(g, x, y(x / L), w * 0.78); }
      },
    },
    sides: { size: 0.016, dir: 'right', f(g, L, B, q, s) { front(g, L / 2, B, q, s, 0.62, 0.15, 0.4); g.translate(L, 0); g.scale(-1, 1); front(g, L / 2, B, q, s + 4, 0.62, 0.15, 0.4); } },
    burst: { size: 0.016, f: (g, L, B, q, s) => burst(g, L, B, q, s, 0.5, 0.5) },
    corner: { size: 0.016, f: (g, L, B, q, s) => burst(g, L, B, q, s, -0.02, 1.02) },
    blobs: { size: 0.022, f(g, L, B, q, s) { const n = 22, R = Math.hypot(L, B) * 0.27; for (let i = 0; i < n; i++) dot(g, frac(i * 0.618 + s * 0.31) * L, (i + 0.5) / n * B, R * Math.pow(part(q, rand(i * 3 + s) * 0.45, 1), 0.8)); } },
    swirl: {
      size: 0.012, f(g, L, B, q, s) {
        const R = Math.hypot(L, B) * 0.56, to = Math.min(1, q * 1.7); if (!q) return; g.lineWidth = R * (0.02 + 0.5 * q * q);
        for (let i = 0; i < 3; i++) { g.beginPath(); for (let j = 0; j <= 40; j++) { const t = j / 40 * to, a = i * TAU / 3 + t * 5 - q * 4 + s; g.lineTo(L / 2 + Math.cos(a) * t * R, B / 2 + Math.sin(a) * t * R); } g.stroke(); }
      },
    },
  };
  // Every sheet of liquid is wider than the picture by m on each side, so that its own edges lie outside
  const size = (c, k) => { const s = k.size * unit(c), m = Math.ceil(s * 3 + unit(c) * 0.02) + 1; return { s, m, w: c.W + 2 * m, h: c.H + 2 * m }; };
  function bare(c, k, z, q) {
    const g = sheet('bare', z.w, z.h); g.lineCap = g.lineJoin = 'round'; if (q >= 1) g.fillRect(0, 0, z.w, z.h); else { g.translate(z.m, z.m); k.f(g, ...aim(g, c.W, c.H, c.dir), q, k.seed || 2); }
    return g.canvas;
  }
  // Liquid of one colour that has come in as far as q, with a hole in it as far as h. thin: how much thinner, 0 to 0.4
  function pool(c, k, z, id, q, h, color, thin = 0) {
    const g = sheet(id, z.w, z.h); g.filter = goo(z.s, 0.44 + thin); g.drawImage(bare(c, k, z, q), 0, 0); if (h > 0) { g.globalCompositeOperation = 'destination-out'; g.filter = goo(z.s, 0.44 - thin); g.drawImage(bare(c, k, z, h), 0, 0); }
    g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, z.w, z.h); return g.canvas;
  }
  const waves = (c, list) => list.map(([color, first, last]) => [color, ease(part(c.p, first, 0.48)), ease(part(c.p, 0.52 + last, 1))]).filter(([, q, h]) => q > 0 && h < 1); // the colour that comes first goes last
  function cartoon(c, k) { const z = size(c, k); for (const [color, q, h] of waves(c, [[c.b, 0, 0.1], [mix(c.a, c.b, 0.5), 0.05, 0.05], [c.a, 0.1, 0]])) c.g.drawImage(pool(c, k, z, 'pool', q, h, color), -z.m, -z.m); }
  function neon(c, k) {
    const z = size(c, k), g = c.g; for (const [color, q, h] of waves(c, [[c.b, 0, 0.09], [c.a, 0.09, 0]])) {
      const line = pool(c, k, z, 'pool', q, h, color, -0.12), dark = pool(c, k, z, 'dark', q, h, '#07070e', 0.2);
      g.save(); g.shadowColor = color; for (const r of [0.07, 0.025]) { g.shadowBlur = r * unit(c); g.drawImage(line, -z.m, -z.m); } g.restore(); g.drawImage(dark, -z.m, -z.m);
    }
  }
  function glossy(c, k) {
    const z = size(c, k), g = c.g, d = 0.016 * unit(c);
    for (const [color, q, h] of waves(c, [[c.b, 0, 0.08], [c.a, 0.08, 0]])) {
      const all = pool(c, k, z, 'pool', q, h, color), crescent = (id, img, x, tint, alpha) => { const s = sheet(id, z.w, z.h); s.drawImage(img, 0, 0); s.globalCompositeOperation = 'destination-out'; s.drawImage(img, x, x); s.globalCompositeOperation = 'source-in'; s.fillStyle = tint; s.fillRect(0, 0, z.w, z.h); g.globalAlpha = alpha; g.drawImage(s.canvas, -z.m, -z.m); g.globalAlpha = 1; };
      g.drawImage(all, -z.m, -z.m); crescent('shade', all, -d, mix(color, '#000000', 0.45), 0.55); const inner = sheet('inner', z.w, z.h); inner.filter = goo(Math.max(z.s, d * 0.8), 0.86); inner.drawImage(all, 0, 0); inner.filter = 'none'; crescent('shine', inner.canvas, d * 0.55, '#ffffff', 0.9);
    }
  }
  function seamless(c, k) {
    const z = size(c, k), g = c.g; full(c, c.A);
    for (const [color, from] of [[c.b, 0], [c.a, 0.05]]) { const q = ease(part(c.p, from, from + 0.86)); if (q > 0) g.drawImage(pool(c, k, z, 'pool', q, 0, color), -z.m, -z.m); }
    const q = ease(part(c.p, 0.14, 1)); if (q <= 0) return; const s = pool(c, k, z, 'pool', q, 0, '#000000').getContext('2d'); s.globalCompositeOperation = 'source-in'; s.drawImage(c.B, z.m, z.m, c.W, c.H); g.drawImage(s.canvas, -z.m, -z.m);
  }

  // ---------- colour bands ----------
  const shades = (c, n) => Array.from({ length: n }, (_, i) => mix(c.b, c.a, i / (n - 1))), RAINBOW = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#5856d6', '#af52de'];
  // The colours come in one after another and leave the other way round. lanes: rows beside each other, each as late as late(row) says
  function bands(c, colours, { lanes = 1, late = () => 0, skew = 0, how = 'run' } = {}) {
    const { g, p } = c, [L, B] = aim(g, c.W, c.H, c.dir), n = colours.length, e = Math.abs(skew) * B / 2, span = lanes > 1 ? 0.1 : 0.2; if (skew) g.transform(1, 0, skew, 1, -skew * B / 2, 0);
    colours.forEach((color, i) => {
      g.fillStyle = color; for (let j = 0; j < lanes; j++) {
        const d = late(j / Math.max(1, lanes - 1), j) * 0.16, f = ease(part(p, i / n * span + d, 0.48)), r = ease(part(p, 0.52 + (n - 1 - i) / n * span + d, 1)), x = v => lerp(-e, L + e, v), y = j * B / lanes, h = B / lanes + 0.6; if (f <= 0 || r >= 1) continue;
        if (how === 'middle') { for (const s of [-1, 1]) { const from = L / 2 + s * (L / 2 + e) * r, to = L / 2 + s * (L / 2 + e) * f; g.fillRect(Math.min(from, to) - 0.3, y, Math.abs(to - from) + 0.6, h); } }
        else if (how === 'cross' && j % 2) g.fillRect(L - x(f), y, x(f) - x(r), h); else g.fillRect(x(r), y, x(f) - x(r), h);
      }
    });
  }
  function circles(c, colours) {
    const { g, W, H, p } = c, R = Math.hypot(W, H) * 0.51, n = colours.length;
    colours.forEach((color, i) => { const f = ease(part(p, i / n * 0.22, 0.48)), r = ease(part(p, 0.52 + (n - 1 - i) / n * 0.22, 1)); if (f <= 0 || r >= 1) return; g.fillStyle = color; g.beginPath(); g.arc(W / 2, H / 2, R * f, 0, TAU); if (r > 0) g.arc(W / 2, H / 2, R * r, 0, TAU, true); g.fill(); });
  }

  // ---------- light ----------
  function glare(c, color, core) { // a soft wall of light that crosses the picture
    const { g, p } = c, [L, B] = aim(g, c.W, c.H, c.dir), k = peak(p, 0.05), x = lerp(-0.5, 1.5, p) * L, w = L * (0.45 + 0.75 * k), s = g.createLinearGradient(x - w, 0, x + w, 0);
    [[0, 0], [0.3, 0.55], [0.5, 1], [0.7, 0.55], [1, 0]].forEach(([at, a]) => s.addColorStop(at, rgba(at === 0.5 ? core : color, clamp(a * k * 1.5)))); g.fillStyle = s; g.fillRect(0, 0, L, B);
    for (let i = 0; i < 6; i++) { const y = rand(i) * B, h = B * (0.05 + rand(i + 9) * 0.14); g.globalAlpha = k * 0.35; const t = g.createLinearGradient(0, y - h, 0, y + h); t.addColorStop(0, rgba(core, 0)); t.addColorStop(0.5, core); t.addColorStop(1, rgba(core, 0)); g.fillStyle = t; g.fillRect(0, y - h, L, h * 2); } g.globalAlpha = 1;
    wash({ g, W: L, H: B }, core, Math.pow(k, 5));
  }
  function burn(c, hot, mid, core, from) { // film that catches fire. from(i): where each flame starts, or anywhere
    const k = peak(c.p, 0.12), f = Math.floor(c.p * 26), R = Math.max(c.W, c.H), n = 12;
    for (let i = 0; i < n; i++) { const [x, y] = from ? from(i, k) : [rand(i), rand(i + 20)]; blob(c, x * c.W, y * c.H, R * (0.12 + 0.62 * k) * (0.8 + rand(f + i) * 0.4), i % 3 ? mid : hot, k * 1.4); }
    for (let i = 0; i < 5; i++) blob(c, rand(i + 40) * c.W, rand(i + 60) * c.H, R * 0.6 * k * k, core, k * 1.2); wash(c, core, Math.pow(k, 4));
  }

  // ---------- both clips ----------
  const full = (c, img, g = c.g) => g.drawImage(img, 0, 0, c.W, c.H), over = (c, img, alpha) => { c.g.globalAlpha = clamp(alpha); full(c, img); c.g.globalAlpha = 1; };
  // What a camera sees when things are fast: several moments in one picture. width: how much of p that is
  function smear(c, width, paint, n = 16) {
    const all = sheet('sum', c.W, c.H), s = sheet('smear', c.W, c.H); for (let i = 0; i < n; i++) { s.clearRect(0, 0, c.W, c.H); s.save(); paint(s, clamp(c.p + (i / (n - 1) - 0.5) * width * peak(c.p))); s.restore(); all.globalAlpha = 1 / (i + 1); all.drawImage(s.canvas, 0, 0); } c.g.drawImage(all.canvas, 0, 0);
  }
  // The picture with its mirror image all around, so that no edge shows when it moves, turns or shrinks
  function endless(c, g, img, { x = 0, y = 0, s = 1, r = 0 }) {
    const { W, H } = c, n = s >= 1 && !r && !x && !y ? 0 : r || s < 0.4 ? 2 : 1, e = n && 0.006 * clamp(Math.abs(1 - s) * 8 + Math.abs(r) / 10 + (Math.abs(x) + Math.abs(y)) * 20), w = img.width, h = img.height, o = n ? 0.5 : 0; g.save(); g.translate(W * (0.5 + x), H * (0.5 + y)); g.rotate(r * Math.PI / 180); g.scale(s, s);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { g.save(); g.translate(i * W, j * H); g.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1); g.drawImage(img, w * e, h * e, w * (1 - 2 * e), h * (1 - 2 * e), -W / 2 - o, -H / 2 - o, W + 2 * o, H + 2 * o); g.restore(); } g.restore(); // e: many videos have a thin dark border
  }
  // Pictures in a row that pass by. at: how many have passed; list: [picture, mirrored]
  function row(c, g, at, list, gap = 0) {
    const d = sign(c), v = lying(c), i = Math.floor(at); for (const j of [i, i + 1]) { const [img, turned] = list[clamp(j, 0, list.length - 1)], o = (at - j) * d * (1 + gap); g.save(); g.translate(v ? 0 : o * c.W, v ? o * c.H : 0); if (turned) { g.translate(v ? 0 : c.W, v ? c.H : 0); g.scale(v ? 1 : -1, v ? -1 : 1); } g.drawImage(img, 0, 0, c.W, c.H); g.restore(); }
  }
  // A picture as a card in space. at(u) gives [place, depth] for the line at u, 0 to 1 along the way it goes, both as part of the length. Lines are drawn from the far end back
  function card(c, img, at, { from = 0, to = 1, shade = () => 0, back } = {}) {
    const { g, W, H } = c, v = lying(c), mirror = sign(c) < 0, L = v ? H : W, B = v ? W : H, n = Math.round(100 * (to - from)), far = 1.7, iw = img.width, ih = img.height, spot = u => { const [x, z] = at(u), k = far / Math.max(0.2, far + z); return [L / 2 + (mirror ? -x : x) * k * L, k]; };
    for (let i = n - 1; i >= 0; i--) {
      const u0 = from + (to - from) * i / n, u1 = from + (to - from) * (i + 1) / n, [a, ka] = spot(u0), [b, kb] = spot(u1), x = Math.min(a, b) - 0.35, w = Math.abs(b - a) + 0.7, h = B * (ka + kb) / 2, y = (B - h) / 2, s = mirror ? 1 - u1 : u0, d = (to - from) / n; if (w < 0.72 || !back && (b < a) !== mirror) continue; // seen from behind
      v ? g.drawImage(img, 0, s * ih, iw, d * ih, y, x, h, w) : g.drawImage(img, s * iw, 0, d * iw, ih, x, y, w, h);
      const dark = shade((u0 + u1) / 2), white = back && back((u0 + u1) / 2); if (dark > 0 || white) { g.fillStyle = white ? `rgba(244,241,234,0.72)` : `rgba(0,0,0,${dark})`; v ? g.fillRect(y, x, h, w) : g.fillRect(x, y, w, h); if (white && dark > 0) { g.fillStyle = `rgba(0,0,0,${dark})`; v ? g.fillRect(y, x, h, w) : g.fillRect(x, y, w, h); } }
    }
  }
  const flood = (c, color) => { c.g.fillStyle = color; c.g.fillRect(0, 0, c.W, c.H); };
  // The second clip comes in where a map of the picture is lowest first. map(u, v, x, y, tall): u and v run along and across the way it goes, x and y over the picture.
  // Its values are spread evenly, so half of the picture has changed at 0.5. soft: width of the edge. rims: [colour, how far it runs ahead], widest first
  const maps = {};
  function reveal(c, id, map, soft, rims = [], wide = 540) {
    const { W, H, p } = c, k = Math.min(1, wide / W), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), key = `${id} ${w} ${h} ${c.dir}`, n = w * h; let m = maps[key];
    if (!m) {
      const raw = new Float32Array(n); let lo = 1e9, hi = -1e9; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (x + 0.5) / w, Y = (y + 0.5) / h, along = c.dir === 'left' ? 1 - X : c.dir === 'down' ? Y : c.dir === 'up' ? 1 - Y : X, t = raw[y * w + x] = map(along, lying(c) ? X : Y, X, Y, h / w); if (t < lo) lo = t; if (t > hi) hi = t; }
      const bins = new Uint32Array(2049), of = t => Math.floor((t - lo) / (hi - lo || 1) * 2047); for (let i = 0; i < n; i++) bins[of(raw[i]) + 1]++; for (let i = 0; i < 2048; i++) bins[i + 1] += bins[i];
      m = raw.map(t => { const x = (t - lo) / (hi - lo || 1) * 2047, i = Math.floor(x); return lerp(bins[i], bins[i + 1], x - i) / n; }); if (id) maps[key] = m;
    }
    const s = sheet('mask', w, h), im = s.createImageData(w, h), d = im.data, lead = rims.length ? rims[0][1] : 0, g = c.g; full(c, c.A);
    const paint = (q, color) => { const [R, G, B] = color ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : [0, 0, 0], at = q * (1 + soft); for (let i = 0, j = 0; i < n; i++, j += 4) { d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = clamp((at - m[i]) / soft) * 255; } s.putImageData(im, 0, 0); };
    const e = p * (1 + lead); g.imageSmoothingQuality = 'high'; for (const [color, ahead] of rims) { const q = clamp(e - lead + ahead); if (q > 0) { paint(q, color); full(c, s.canvas); } }
    const q = clamp(e - lead); if (q <= 0) return; paint(q); const f = sheet('shown', W, H); f.imageSmoothingQuality = 'high'; f.drawImage(s.canvas, 0, 0, W, H); f.globalCompositeOperation = 'source-in'; f.drawImage(c.B, 0, 0, W, H); g.drawImage(f.canvas, 0, 0);
  }
  const grain = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), r = (a, b) => rand(a * 57.3 + b * 131.7 + s); return lerp(lerp(r(i, j), r(i + 1, j), u), lerp(r(i, j + 1), r(i + 1, j + 1), u), v); };
  function cloud(x, y, s) { let v = 0, a = 0.5, X = x + grain(y * 1.7, x * 1.3, s + 40), Y = y + grain(x * 1.7 + 5, y * 1.3, s + 60); for (let i = 0; i < 4; i++) { v += grain(X, Y, s + i * 17) * a; const z = X * 1.6 - Y * 1.2; Y = X * 1.2 + Y * 1.6; X = z; a /= 2; } return v; } // turned at every step, so that no squares show
  const cell = (x, y, tall, n) => { const a = x * n, b = y * tall * n; return [Math.floor(a), Math.floor(b), frac(a) - 0.5, frac(b) - 0.5]; };
  const opens = (c, kind) => { const { g, W, H, p } = c, far = Math.hypot(W, H) * (kind === 'circle' ? 0.52 : 1.3); full(c, c.A); [[c.b, 0], [c.a, 0.05], [null, 0.12]].forEach(([color, late]) => { const q = ease(part(p, late, late + 0.88)); if (q > 0) inside(g, () => shape(g, kind, W / 2, H / 2, far * q), () => color ? flood(c, color) : full(c, c.B)); }); };
  function split(c, up) { const { g, W, H, p } = c, q = ease(p), e = 0.012 * unit(c) * peak(p); endless(c, g, c.B, { s: 1 + 0.12 * (1 - q) }); for (const s of [0, 1]) { const x = up ? 0 : s * W / 2, y = up ? s * H / 2 : 0, w = up ? W : W / 2, h = up ? H / 2 : H, o = (s ? 1 : -1) * q; g.save(); g.translate(up ? 0 : o * W / 2 * 1.03, up ? o * H / 2 * 1.03 : 0); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = e * 4; g.fillStyle = c.a; g.fillRect(x - e, y - e, w + e * 2, h + e * 2); g.shadowBlur = 0; g.drawImage(c.A, x / W * c.A.width, y / H * c.A.height, w / W * c.A.width, h / H * c.A.height, x, y, w, h); g.restore(); } }
  function halves(c) { // torn from the top like a sheet of paper
    const { g, W, H, p } = c, u = unit(c), q = inn(p) * 0.5 + p * p * 0.5, edge = (s, i) => W / 2 + (rand(i * 3 + 1) - 0.5) * u * 0.05 + Math.sin(i * 0.7) * u * 0.025 + s * u * (0.006 + 0.022 * rand(i * 7 + 5)); full(c, c.B);
    for (const s of [-1, 1]) {
      const shapeOf = out => { g.moveTo(s < 0 ? -W : W * 2, -H); for (let i = 0; i <= 46; i++) { const y = (i - 3) / 40 * H; g.lineTo(edge(out ? -s : 0, i), y); } g.lineTo(s < 0 ? -W : W * 2, H * 2); g.closePath(); };
      g.save(); g.translate(W / 2 + s * W * 0.75 * inn(p), H * 1.08); g.rotate(s * q * 0.75); g.translate(-W / 2, -H * 1.08); g.shadowColor = `rgba(0,0,0,${0.55 * clamp(p * 6)})`; g.shadowBlur = u * 0.05; g.fillStyle = '#f7f4ec'; if (p > 0) { g.beginPath(); shapeOf(true); g.fill(); } g.shadowBlur = 0; inside(g, () => shapeOf(false), () => g.drawImage(c.A, 0, 0, W, H)); g.restore();
    }
  }
  function shatter(c) {
    const { g, W, H, p } = c, u = unit(c); full(c, c.B); const list = P.shards(W, H);
    if (p < 0.12) { full(c, c.A); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = u * 0.003; for (const b of list) if (b.far < p * 11) { g.beginPath(); b.p.forEach((q, i) => i ? g.lineTo(b.x + q[0], b.y + q[1]) : g.moveTo(b.x + q[0], b.y + q[1])); g.closePath(); g.stroke(); } return; }
    for (const b of list.slice().reverse()) {
      const q = part(p, 0.12 + b.far * 0.22, 1), s = 1 + q * 0.9 * rand(b.x); g.save(); g.translate(b.x + b.dx * q * 1.1, b.y + b.dy * q * 0.6 + H * 1.5 * q * q); g.rotate((rand(b.y) - 0.5) * 5 * q); g.scale(s, s); g.globalAlpha = clamp((1 - q) * 5);
      const outline = () => b.p.forEach((z, i) => i ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1])); inside(g, () => { outline(); g.closePath(); }, () => g.drawImage(c.A, -b.x, -b.y, W, H)); g.beginPath(); outline(); g.closePath(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = u * 0.0025; g.stroke(); g.restore();
    }
  }
  function photos(c) {
    const { g, W, H, p } = c, u = unit(c); flood(c, c.a); const glow = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2); glow.addColorStop(0, 'rgba(255,255,255,0.14)'); glow.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const print = (img, k, x, y, r) => { const s = lerp(1, 0.66, k), e = u * 0.045 * k; g.save(); g.translate(W * (0.5 + x), H * (0.5 + y)); g.rotate(r * k); g.scale(s, s); if (k > 0) { g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = u * 0.06; g.shadowOffsetY = u * 0.02; g.fillStyle = '#fbfaf6'; g.fillRect(-W / 2 - e, -H / 2 - e, W + e * 2, H + e * 3.4); g.shadowColor = 'transparent'; } g.drawImage(img, -W / 2, -H / 2, W, H); g.restore(); };
    print(c.A, ease(part(p, 0, 0.32)), -1.5 * inn(part(p, 0.3, 0.62)), -0.1 * part(p, 0.3, 0.62), -0.09); if (p > 0.36) print(c.B, 1 - ease(part(p, 0.68, 1)), 1.5 * Math.pow(1 - part(p, 0.36, 0.68), 3), 0.1 * (1 - part(p, 0.36, 0.68)), 0.08);
  }
  function glitch(c) {
    const { g, W, H, p } = c, f = Math.floor(p * 16), k = peak(p); full(c, p < 0.5 ? c.A : c.B); if (k < 0.02) return; let y = 0;
    for (let i = 0; y < 1; i++) { const h = 0.015 + rand(i + f * 7) * 0.09, img = rand(i * 3 + f * 13) < ease(p) ? c.B : c.A, x = rand(i + f * 3) < k ? (rand(i * 5 + f) - 0.5) * 0.4 * k : 0, sy = Math.min(y, 1), sh = Math.min(h, 1 - sy); for (const o of x ? [-1, 0, 1] : [0]) g.drawImage(img, 0, sy * img.height, img.width, sh * img.height, (x + o) * W, y * H, W, sh * H + 1); y += h; }
    for (const [color, d] of [['#ff0050', -1], ['#00e5ff', 1]]) { const s = sheet('tint', W, H); s.drawImage(p < 0.5 ? c.A : c.B, 0, 0, W, H); s.globalCompositeOperation = 'multiply'; s.fillStyle = color; s.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 * k; g.drawImage(s.canvas, d * W * 0.035 * k * (0.5 + rand(f)), 0); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    for (let i = 0; i < 9; i++) if (rand(i + f * 11) < k * 0.6) { g.fillStyle = ['#ffffff', c.a, c.b][i % 3]; g.fillRect(rand(i * 3 + f) * W, rand(i * 7 + f) * H, W * (0.05 + rand(i + f * 5) * 0.3), H * 0.008); }
  }
  function squares(c) { const { W, H, p } = c, k = peak(p), n = Math.max(6, Math.round(lerp(W / 3, 9, Math.pow(k, 0.35)))), m = Math.max(2, Math.round(n * H / W)); const draw = (img, alpha) => { const s = sheet('small', n, m); s.imageSmoothingQuality = 'high'; s.drawImage(img, 0, 0, n, m); c.g.globalAlpha = alpha; c.g.imageSmoothingEnabled = k < 0.02; c.g.drawImage(k < 0.02 ? img : s.canvas, 0, 0, W, H); }; draw(p < 0.5 ? c.A : c.B, 1); if (Math.abs(p - 0.5) < 0.06) draw(c.B, part(p, 0.44, 0.56)); c.g.globalAlpha = 1; c.g.imageSmoothingEnabled = true; }
  function channel(c) {
    const { g, W, H, p } = c, k = peak(p, 0.2), img = p < 0.5 ? c.A : c.B, roll = p < 0.5 ? inn(p * 2) * 1.2 : (1 - out(p * 2 - 1)) * 1.2, y = frac(roll) * H; for (const o of [y - H, y]) g.drawImage(img, 0, o, W, H);
    for (let i = 0; i < 26; i++) { const h = H / 26, x = Math.sin(i * 1.3 + p * 40) * W * 0.05 * k * k; g.drawImage(g.canvas, 0, i * h, W, h, x, i * h, W, h); } g.fillStyle = '#05060a'; g.fillRect(0, y - H * 0.03, W, H * 0.06 * clamp(roll * 9)); snow(c, k * k * 0.75, W / 170); if (Math.abs(p - 0.5) < 0.05) wash(c, '#dfe8ff', 0.8);
  }
  function stretch(c) { // the edge is drawn out into stripes
    const { g, W, H, p } = c, v = lying(c), d = sign(c), L = v ? H : W, show = (img, o, q) => { // moved on by o, the gap behind it (or in front of it) filled with its last line
      const x = o * d * L, w = img.width, h = img.height, e = 0.015 * clamp(Math.abs(o) * 20); g.drawImage(img, v ? 0 : x, v ? x : 0, W, H); const start = x > 0, z = Math.abs(x) + 1 + e * L, line = n => Math.floor(clamp(start ? e : 1 - e) * (n - 1)); if (x) v ? g.drawImage(img, 0, line(h), w, 1, 0, start ? 0 : H - z, W, z) : g.drawImage(img, line(w), 0, 1, h, start ? 0 : W - z, 0, z, H); }; // e: a little inside, past a dark border
    if (p < 0.56) show(c.A, inn(part(p, 0, 0.5))); if (p > 0.44) { g.globalAlpha = part(p, 0.44, 0.56); show(c.B, -(1 - out(part(p, 0.5, 1)))); g.globalAlpha = 1; }
  }
  const mixed = (c, first, second, w = 0.08) => { if (c.p < 0.5 + w) first(part(c.p, 0, 0.5)); if (c.p > 0.5 - w) { const s = sheet('second', c.W, c.H); second(part(c.p, 0.5, 1), s); c.g.globalAlpha = part(c.p, 0.5 - w, 0.5 + w); c.g.drawImage(s.canvas, 0, 0); c.g.globalAlpha = 1; } }; // one drawing until the middle, then the other
  // Both, seen through a filter, the second as strong as k. The plain picture lies under it, because a blur fades out at the edges
  function hazy(c, how, a, b, k) { const { g } = c; for (const [img, s, alpha] of [[c.A, a, 1], [c.B, b, k]]) if (alpha > 0) { g.globalAlpha = alpha; full(c, img); g.filter = how; endless(c, g, img, { s }); g.filter = 'none'; } g.globalAlpha = 1; }
  const echoes = (c, g, img, k) => { full(c, img, g); if (k > 0.01) for (let i = 1; i <= 7; i++) { g.globalAlpha = (1 - i / 8) * 0.55 * clamp(k * 3); const s = 1 + i * 0.13 * k; g.drawImage(img, c.W * (1 - s) / 2, c.H * (1 - s) / 2, c.W * s, c.H * s); } g.globalAlpha = 1; };
  const ringed = (c, g, img, n, f) => rings({ g, W: c.W, H: c.H, pic: () => img }, n, f), whip = p => p < 0.5 ? 16 * Math.pow(p, 5) : 1 - Math.pow(2 - 2 * p, 5) / 2, spring = p => 1 - Math.pow(2, -9 * p) * Math.cos(p * 11) * (1 - p);

  // ---------- the list ----------
  const C = (name, cat, dur, sound, cover, a, b, dir) => ({ name, cat, dur, sound, cover, a, b, dir }), M = (name, cat, dur, sound, move) => ({ name, cat, dur, sound, move }), B2 = (name, cat, dur, sound, pair, dir, a, b) => ({ name, cat, dur, sound, pair, dir, a, b });
  const through = (p, f) => p < 0.5 ? f(inn(p * 2)) : f(-(1 - out((p - 0.5) * 2)));
  const style = (word, paint, colours, kind) => Object.entries(LIQUID).map(([id, k], i) => {
    const [a, b] = colours[i % colours.length], sound = { drip: 'nature-11', splash: 'nature-10', burst: 'nature-10', blobs: 'cartoon-05', corner: 'nature-09' }[id] || 'nature-09', draw = c => paint(c, k); return Object.assign({ name: `${word} ${id}`, cat: 'Liquid', dur: 1.1, sound, a, b, dir: k.dir }, { [kind]: draw });
  });
  T.TRANSITIONS.push(
    ...style('Cartoon', cartoon, [['#ff4d6d', '#ffd23f'], ['#5b2be0', '#ff8fd8'], ['#1268ff', '#7fe3ff'], ['#12b76a', '#d7ff5a']], 'cover'),
    ...style('Neon', neon, [['#00f0ff', '#ff2bd6'], ['#8b5cff', '#00ffa3'], ['#ffe600', '#ff3d00']], 'cover'),
    ...style('Glossy', glossy, [['#ff2e93', '#ffb3dc'], ['#7a3cff', '#c9b3ff'], ['#ff6a00', '#ffd08a'], ['#00a6fb', '#b5ecff']], 'cover'),
    ...style('Seamless', seamless, [['#ffffff', '#ff4d6d'], ['#ffffff', '#5b2be0'], ['#ffffff', '#1268ff']], 'pair'),

    C('Colour bands', 'Colour bands', 0.9, 'transition-12', c => bands(c, shades(c, 5)), '#1268ff', '#7fe3ff', 'right'),
    C('Slanted bands', 'Colour bands', 0.9, 'transition-12', c => bands(c, shades(c, 5), { skew: -0.4 }), '#ff3d00', '#ffe600', 'right'),
    C('Rainbow bands', 'Colour bands', 1.1, 'transition-12', c => bands(c, RAINBOW, { skew: -0.25 }), undefined, undefined, 'right'),
    C('Thin bands', 'Colour bands', 1, 'transition-02', c => bands(c, shades(c, 3), { lanes: 14, late: (v, i) => rand(i * 7 + 3) }), '#5b2be0', '#ff8fd8', 'right'),
    C('Stair bands', 'Colour bands', 1, 'transition-02', c => bands(c, shades(c, 3), { lanes: 7, late: v => v }), '#111827', '#f5b700', 'right'),
    C('Crossing bands', 'Colour bands', 0.9, 'transition-12', c => bands(c, shades(c, 3), { lanes: 8, how: 'cross' }), '#0f766e', '#a7f3d0', 'right'),
    C('Bands from the middle', 'Colour bands', 0.9, 'transition-12', c => bands(c, shades(c, 4), { how: 'middle' }), '#be123c', '#fecdd3', 'right'),
    C('Round bands', 'Colour bands', 1, 'transition-08', c => circles(c, shades(c, 6)), '#ff4fae', '#fff07a'),

    C('Gold light leak', 'Light', 1, 'transition-01', c => leak(c, '#ffb300', '#ff7a00', '#fff1b8')),
    C('Red light leak', 'Light', 1, 'transition-01', c => leak(c, '#ff1f3d', '#b3001b', '#ffc2b0')),
    C('Green light leak', 'Light', 1, 'transition-01', c => leak(c, '#00c96b', '#b6ff3d', '#efffd6')),
    C('Rainbow light leak', 'Light', 1.1, 'transition-01', c => { const k = peak(c.p, 0.1), R = Math.max(c.W, c.H); RAINBOW.forEach((q, i) => blob(c, c.W * (lerp(-0.6, 0.6, c.p) + i / 6), c.H * (0.5 + 0.35 * Math.sin(i * 2)), R * 0.5, q, k * 1.1)); wash(c, '#ffffff', Math.pow(k, 5)); }),
    C('Light sweep', 'Light', 0.9, 'transition-01', c => glare(c, c.a, c.b), '#ff9a3c', '#fff6e0', 'right'),
    C('Prism flash', 'Light', 0.7, 'magic-04', c => { const { g, W, H, p } = c, k = peak(p), R = Math.hypot(W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(0.5); RAINBOW.forEach((q, i) => { const x = ((i - 3) / 7 + (p - 0.5) * 1.4) * R * 0.6, w = R * 0.09 * (0.6 + k), s = g.createLinearGradient(x - w, 0, x + w, 0); s.addColorStop(0, rgba(q, 0)); s.addColorStop(0.5, rgba(q, k)); s.addColorStop(1, rgba(q, 0)); g.fillStyle = s; g.fillRect(x - w, -R, w * 2, R * 2); }); g.restore(); wash(c, '#ffffff', Math.pow(k, 3)); }),
    C('Sun burst', 'Light', 0.9, 'magic-03', c => { const { g, W, H, p } = c, k = peak(p), R = Math.hypot(W, H) * 1.1; g.save(); g.translate(W * 0.8, H * 0.12); g.rotate(p * 0.5); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, w = 0.05 + rand(i) * 0.07, s = g.createRadialGradient(0, 0, 0, 0, 0, R); s.addColorStop(0, rgba(c.b, k)); s.addColorStop(1, rgba(c.a, 0)); g.fillStyle = s; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a - w, a + w); g.fill(); } g.restore(); blob(c, W * 0.8, H * 0.12, R * (0.3 + 0.9 * k), c.a, k * 1.2); wash(c, c.b, Math.pow(k, 4)); }, '#ffb443', '#fff8e1'),
    C('Film burn sweep', 'Light', 1, 'whoosh-07', c => { const s = c.dir === 'left' || c.dir === 'up', v = lying(c); burn(c, '#c81800', '#ff5a00', '#ffe08a', (i, k) => { const at = lerp(-0.15, 1.15, clamp(c.p + (rand(i) - 0.5) * 0.35)), x = s ? 1 - at : at; return v ? [rand(i + 20), x] : [x, rand(i + 20)]; }); }, undefined, undefined, 'right'),
    C('Red film burn', 'Light', 0.9, 'whoosh-07', c => burn(c, '#6b0000', '#ff1a1a', '#ffb199')),
    C('White film burn', 'Light', 0.9, 'whoosh-07', c => burn(c, '#ff9d5c', '#ffe3c2', '#ffffff')),
    C('Burnt edges', 'Light', 1, 'whoosh-07', c => burn(c, '#8a1500', '#ff7a1a', '#fff0c2', (i, k) => { const a = i / 12 * TAU, r = lerp(0.85, 0.2, k); return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; })),

    M('Crash zoom', 'Camera', 0.5, 'whoosh-15', p => p < 0.5 ? { s: 1 + Math.pow(p * 2, 6) * 2.4, b: Math.pow(p * 2, 6) * 0.03 } : { s: 1 + Math.abs(Math.sin((p - 0.5) * 34)) * 0.12 * (1 - (p - 0.5) * 2) }),
    M('Double zoom', 'Camera', 0.8, 'whoosh-08', p => { const k = p < 0.5 ? inn(p * 2) : 1 - out(p * 2 - 1), j = Math.floor(clamp(p * 1.999) * 4) % 2; return { s: 1 + k * (j ? 1.6 : 0.8), b: k * 0.018 }; }),
    M('Tilt right', 'Camera', 0.6, 'whoosh-16', p => through(p, k => ({ r: k * 22, x: k * 0.12, b: Math.abs(k) * 0.02 }))),
    M('Tilt left', 'Camera', 0.6, 'whoosh-16', p => through(p, k => ({ r: -k * 22, x: -k * 0.12, b: Math.abs(k) * 0.02 }))),
    M('Half turn', 'Camera', 0.7, 'whoosh-11', p => through(p, k => ({ r: k * 180, b: Math.abs(k) * 0.02 }))),
    M('Zoom and spin', 'Camera', 0.7, 'whoosh-10', p => through(p, k => ({ r: -k * 60, s: 1 + Math.abs(k) * 2.2, b: Math.abs(k) * 0.022 }))),
    M('Pendulum', 'Camera', 0.9, 'whoosh-16', p => { const k = peak(p); return { r: Math.sin(p * 9.4) * 14 * k, x: Math.sin(p * 9.4) * 0.08 * k, b: k * 0.008 }; }),
    M('Rumble', 'Camera', 0.7, 'impact-14', p => { const k = peak(p), f = p * 60; return { x: Math.sin(f) * 0.03 * k, y: Math.cos(f * 1.3) * 0.03 * k, s: 1 + 0.15 * k, b: k * 0.006 }; }),
    M('Drop in', 'Camera', 0.6, 'whoosh-15', p => p < 0.5 ? { y: inn(p * 2) * 0.3, b: inn(p * 2) * 0.025 } : { y: -(1 - spring(p * 2 - 1)) * 0.3, b: (1 - out(p * 2 - 1)) * 0.02 }),
    M('Jelly', 'Camera', 0.8, 'cartoon-01', p => p < 0.5 ? { s: 1 + inn(p * 2) * 0.5, b: inn(p * 2) * 0.01 } : { s: 1 + 0.5 * Math.abs(1 - spring(p * 2 - 1)) }),
    M('Dizzy', 'Camera', 1, 'whoosh-13', p => { const k = peak(p); return { r: Math.sin(p * 12) * 8 * k, x: Math.cos(p * 9) * 0.06 * k, y: Math.sin(p * 11) * 0.06 * k, s: 1 + 0.3 * k, b: k * 0.02 }; }),
    M('Slow push through', 'Camera', 1.4, 'whoosh-09', p => p < 0.5 ? { s: 1 + p * p * 2, b: inn(p * 2) * 0.02 } : { s: 1 + Math.pow(1 - p, 2) * 1.2, b: (1 - out(p * 2 - 1)) * 0.02 }),

    B2('Push', 'Seamless', 0.7, 'transition-03', c => smear(c, 0.1, (g, p) => row(c, g, ease(p), [[c.A], [c.B]])), 'left'),
    B2('Whip pan', 'Seamless', 0.7, 'whoosh-11', c => smear(c, 0.09, (g, p) => row(c, g, whip(p) * 3, [[c.A], [c.A, 1], [c.B, 1], [c.B]]), 30), 'left'),
    B2('Film roll', 'Seamless', 0.9, 'camera-08', c => smear(c, 0.05, (g, p) => { g.fillStyle = '#07070a'; g.fillRect(0, 0, c.W, c.H); row(c, g, whip(p) * 5, [[c.A], [c.B], [c.A], [c.B], [c.A], [c.B]], 0.05); }, 26), 'up'),
    B2('Bounce slide', 'Seamless', 0.9, 'cartoon-01', c => smear(c, 0.06, (g, p) => row(c, g, p < 0.3 ? inn(p / 0.3) * 0.5 : 0.5 + 0.5 * spring(part(p, 0.3, 1)), [[c.A], [c.B], [c.B, 1]])), 'left'),
    B2('Zoom through', 'Seamless', 0.7, 'whoosh-08', c => smear(c, 0.12, (g, p) => p < 0.5 ? endless(c, g, c.A, { s: 1 + inn(p * 2) * 2.6 }) : endless(c, g, c.B, { s: lerp(0.34, 1, out(p * 2 - 1)) }), 20)),
    B2('Zoom back', 'Seamless', 0.7, 'whoosh-08', c => smear(c, 0.12, (g, p) => p < 0.5 ? endless(c, g, c.A, { s: lerp(1, 0.34, inn(p * 2)) }) : endless(c, g, c.B, { s: 1 + (1 - out(p * 2 - 1)) * 2.6 }), 20)),
    B2('Spin through', 'Seamless', 0.8, 'whoosh-03', c => smear(c, 0.08, (g, p) => p < 0.5 ? endless(c, g, c.A, { r: inn(p * 2) * 110, s: 1 - 0.2 * inn(p * 2) }) : endless(c, g, c.B, { r: -110 * (1 - out(p * 2 - 1)), s: 0.8 + 0.2 * out(p * 2 - 1) }), 22)),
    B2('Pixel stretch', 'Seamless', 0.7, 'transition-06', stretch, 'left'),
    B2('Echo zoom', 'Seamless', 0.8, 'whoosh-10', c => mixed(c, q => echoes(c, c.g, c.A, inn(q)), (q, g) => echoes(c, g, c.B, 1 - out(q)))),

    B2('Cube', '3D and paper', 0.9, 'whoosh-10', c => { flood(c, c.a); const t = ease(c.p) * Math.PI / 2, dip = 0.3 * Math.sin(t * 2), side = a => u => [(u - 0.5) * Math.cos(a) + 0.5 * Math.sin(a), 0.5 + (u - 0.5) * Math.sin(a) - 0.5 * Math.cos(a) + dip]; card(c, c.A, side(t), { shade: () => 0.55 * Math.sin(t) }); card(c, c.B, side(t - Math.PI / 2), { shade: () => 0.55 * Math.cos(t) }); }, 'left', '#0b0d12'),
    B2('Flip card', '3D and paper', 0.8, 'paper-05', c => { flood(c, c.a); const t = ease(c.p) * Math.PI, a = t < Math.PI / 2 ? t : t - Math.PI, dip = 0.55 * Math.sin(t); card(c, t < Math.PI / 2 ? c.A : c.B, u => [(u - 0.5) * Math.cos(a), (u - 0.5) * Math.sin(a) + dip], { shade: () => 0.4 * Math.abs(Math.sin(a)) }); }, 'left', '#0b0d12'),
    B2('Doors', '3D and paper', 0.9, 'whoosh-16', c => { const q = ease(c.p), t = q * 1.62; endless(c, c.g, c.B, { s: 1 + 0.18 * (1 - q) }); wash(c, '#000000', 0.5 * (1 - q)); if (c.p < 1) for (const s of [0, 1]) { const w = Math.cos(t), z = Math.sin(t); if (w > 0.01) card(c, c.A, u => s ? [0.5 - (1 - u) * w, -(1 - u) * z] : [-0.5 + u * w, -u * z], { from: s / 2, to: (s + 1) / 2, shade: () => 0.45 * z }); } }, 'right'),
    B2('Page turn', '3D and paper', 1, 'paper-04', c => {
      const { g, W, H, p } = c, r = 0.11, f = lerp(1, -r * 1.3, ease(p)), v = lying(c), L = v ? H : W; full(c, c.B); const x = L / 2 + (0.5 - f - r) * L, m = sign(c) < 0 ? L - x : x, w = L * 0.16 * sign(c), s = v ? g.createLinearGradient(0, m, 0, m - w) : g.createLinearGradient(m, 0, m - w, 0); s.addColorStop(0, `rgba(0,0,0,${0.55 * clamp(p * 8) * clamp((1 - p) * 8)})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; v ? g.fillRect(0, Math.min(m, m - w), W, Math.abs(w)) : g.fillRect(Math.min(m, m - w), 0, Math.abs(w), H);
      const at = u => { const d = 1 - u - f, a = d / r; return d <= 0 ? [u - 0.5, 0] : a < Math.PI ? [0.5 - f - r * Math.sin(a), -r * (1 - Math.cos(a))] : [0.5 - f + (d - Math.PI * r), -2 * r]; }; card(c, c.A, at, { back: u => 1 - u - f > r * Math.PI / 2, shade: u => { const a = (1 - u - f) / r; return a <= 0 ? 0 : a < Math.PI ? 0.38 * Math.sin(a) : 0.06; } });
    }, 'left'),
    B2('Folding paper', '3D and paper', 1, 'paper-06', c => { full(c, c.B); const t = ease(c.p) * Math.PI / 2, n = 6, w = 1 / n; if (c.p < 1) card(c, c.A, u => { const j = Math.min(n - 1, Math.floor((1 - u) * n)), z = (1 - u) * n - j; return [0.5 - (j + z) * w * Math.cos(t), (j % 2 ? 1 - z : z) * w * Math.sin(t)]; }, { shade: u => (Math.floor((1 - u) * n) % 2 ? 0.5 : 0.12) * Math.sin(t) }); }, 'left'),
    B2('Shatter', '3D and paper', 1.1, 'everyday-05', shatter),
    B2('Torn in half', '3D and paper', 0.9, 'paper-01', halves),
    B2('Blocks flip', '3D and paper', 1, 'paper-19', c => { flood(c, c.a); const n = c.W > c.H ? 8 : 5; pieces(c, n, b => { const q = ease(part(c.p, (b.x + b.y) / (b.nx + b.ny) * 0.55, (b.x + b.y) / (b.nx + b.ny) * 0.55 + 0.45)), k = Math.cos(q * Math.PI); c.g.save(); c.g.translate(b.X + b.w / 2, b.Y + b.h / 2); c.g.scale(Math.max(0.001, Math.abs(k)), 1 - 0.08 * Math.sin(q * Math.PI)); bit(c, k > 0 ? c.A : c.B, b); c.g.fillStyle = `rgba(0,0,0,${0.45 * Math.sin(q * Math.PI)})`; c.g.fillRect(-b.w / 2 - 0.5, -b.h / 2 - 0.5, b.w + 1, b.h + 1); c.g.restore(); }); }, undefined, '#0b0d12'),
    B2('Strips slide', '3D and paper', 0.9, 'transition-12', c => { const v = lying(c), n = 7, S = v ? c.W : c.H, L = v ? c.H : c.W; full(c, c.p < 0.5 ? c.A : c.B); for (let i = 0; i < n; i++) { const q = ease(part(c.p, i / n * 0.35, i / n * 0.35 + 0.65)), d = (i % 2 ? -1 : 1) * sign(c); inside(c.g, () => v ? c.g.rect(i * S / n - 0.3, 0, S / n + 0.6, c.H) : c.g.rect(0, i * S / n - 0.3, c.W, S / n + 0.6), () => { for (const [img, o] of [[c.A, q * d], [c.B, (q - 1) * d]]) c.g.drawImage(img, v ? 0 : o * L, v ? o * L : 0, c.W, c.H); }); } }, 'down'),
    B2('Photo swap', '3D and paper', 1.4, 'camera-01', photos, undefined, '#24344d'),

    B2('Circle opens', 'Wipes', 0.8, 'transition-08', c => opens(c, 'circle'), undefined, '#ffffff', '#ff5a1f'),
    B2('Star opens', 'Wipes', 0.9, 'ding-06', c => opens(c, 'star'), undefined, '#ffffff', '#ffd23d'),
    B2('Heart opens', 'Wipes', 0.9, 'pop-06', c => opens(c, 'heart'), undefined, '#ffffff', '#ff2d6f'),
    B2('Split sideways', 'Wipes', 0.8, 'transition-12', c => split(c, false), undefined, '#ffffff'),
    B2('Split up and down', 'Wipes', 0.8, 'transition-12', c => split(c, true), undefined, '#ffffff'),
    B2('Soft wipe', 'Wipes', 0.8, 'whoosh-07', c => reveal(c, 'soft', u => u, 0.3), 'right'),
    B2('Clock wipe', 'Wipes', 1, 'cinematic-12', c => reveal(c, 'clock', (u, v, x, y, tall) => frac(Math.atan2(x - 0.5, (0.5 - y) * tall) / TAU + 1), 0.004), undefined),
    B2('Spiral wipe', 'Wipes', 1, 'whoosh-03', c => reveal(c, 'spiral', (u, v, x, y, tall) => { const a = frac(Math.atan2(x - 0.5, (0.5 - y) * tall) / TAU + 1), r = Math.hypot(x - 0.5, (y - 0.5) * tall) * 4.5; return Math.floor(r - a + 1) + a; }, 0.006), undefined),
    B2('Random blocks', 'Wipes', 0.9, 'typing-04', c => reveal(c, 'blocks', (u, v, x, y, tall) => { const [i, j] = cell(x, y, tall, 9); return rand(i * 7 + j * 31); }, 0.05), undefined),
    B2('Diamonds', 'Wipes', 0.9, 'transition-08', c => reveal(c, 'diamonds', (u, v, x, y, tall) => { const [, , a, b] = cell(x, y, tall, 8); return (Math.abs(a) + Math.abs(b)) * 0.35 + u; }, 0.01), 'right'),
    B2('Growing dots', 'Wipes', 0.9, 'transition-08', c => reveal(c, 'dots', (u, v, x, y, tall) => { const [, , a, b] = cell(x, y, tall, 11); return Math.hypot(a, b) * 0.6 + u; }, 0.01), 'right'),
    B2('Zigzag wipe', 'Wipes', 0.8, 'transition-03', c => reveal(c, 'zigzag', (u, v) => u + Math.abs(frac(v * 7) - 0.5) * 0.22, 0.004, [[c.a, 0.06]]), 'right', '#ffe600'),
    B2('Thin blinds', 'Wipes', 0.8, 'transition-12', c => reveal(c, 'blinds', u => frac(u * 9) + Math.floor(u * 9) * 0.06, 0.01), 'right'),
    B2('Scan line', 'Wipes', 0.9, 'scifi-03', c => reveal(c, 'scan', u => u, 0.012, [[c.b, 0.05], [c.a, 0.018]]), 'right', '#ffffff', '#00e5ff'),

    B2('Paint strokes', 'Blends', 1.1, 'paper-10', c => reveal(c, 'paint', (u, v) => { const n = 5, w = v + (grain(u * 5, v * 3, 4) - 0.5) * 0.05, i = clamp(Math.floor(w * n), 0, n - 1); return i + (i % 2 ? 1 - u : u) * 0.92 + (grain(u * 3, v * 90, 7) - 0.5) * 0.22; }, 0.012), 'right'),
    B2('Ink bleed', 'Blends', 1.2, 'nature-12', c => reveal(c, 'ink', (u, v, x, y, tall) => { let d = 9; for (let i = 0; i < 9; i++) d = Math.min(d, Math.hypot(x - rand(i + 3), (y - rand(i + 40)) * tall) + rand(i + 70) * 0.25); return d + cloud(x * 6, y * tall * 6, 5) * 0.42; }, 0.02, [[c.a, 0.09]]), undefined, '#0b0b12'),
    B2('Smoke', 'Blends', 1.2, 'whoosh-13', c => reveal(c, 'smoke', (u, v, x, y, tall) => cloud(x * 2.4, y * tall * 2.4, 11) + (1 - y) * 0.12, 0.4), undefined),
    B2('Burn through', 'Blends', 1.3, 'everyday-10', c => reveal(c, 'burn', (u, v, x, y, tall) => cloud(x * 4, y * tall * 4, 2) + Math.hypot(x - 0.5, (y - 0.5) * tall) * 0.35, 0.012, [['#1c0d06', 0.12], [c.a, 0.045], [c.b, 0.016]]), undefined, '#ff5a00', '#fff2b0'),
    B2('Light first', 'Blends', 1.1, 'magic-02', c => { const s = sheet('light', 96, Math.max(2, Math.round(96 * c.H / c.W))); s.imageSmoothingQuality = 'high'; s.drawImage(c.A, 0, 0, 96, s.canvas.height); const h = s.canvas.height, d = s.getImageData(0, 0, 96, h).data; reveal(c, '', (u, v, x, y) => { const X = clamp(x * 96 - 0.5, 0, 94.99), Y = clamp(y * h - 0.5, 0, h - 1.01), i = Math.floor(X), j = Math.floor(Y), at = (a, b) => { const k = (b * 96 + a) * 4; return d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; }; return -lerp(lerp(at(i, j), at(i + 1, j), X - i), lerp(at(i, j + 1), at(i + 1, j + 1), X - i), Y - j) + grain(x * 16, y * 24, 3) * 14; }, 0.45, [], 160); }, undefined),
    B2('Dream dissolve', 'Blends', 1.2, 'magic-08', c => { const k = peak(c.p); hazy(c, `blur(${k * unit(c) * 0.022 + 0.01}px) brightness(${1 + 0.45 * k})`, 1 + 0.14 * c.p, 1 + 0.14 * (1 - c.p), ease(c.p)); }, undefined),
    B2('Focus change', 'Blends', 0.9, 'whoosh-07', c => { const k = ease(peak(c.p)), s = 1 + 0.2 * k; hazy(c, `blur(${k * unit(c) * 0.05 + 0.01}px)`, s, s, ease(part(c.p, 0.32, 0.68))); }, undefined),
    B2('Double exposure', 'Blends', 1.4, 'cinematic-05', c => { const { g, p } = c, k = peak(p, 0.25); full(c, c.A); over(c, c.B, ease(part(p, 0.55, 1))); g.globalCompositeOperation = 'screen'; over(c, p < 0.55 ? c.B : c.A, k * 0.95); g.globalCompositeOperation = 'source-over'; wash(c, '#0b1020', 0.16 * k); }, undefined),
    B2('Water ripple', 'Blends', 1.1, 'nature-12', c => { const k = peak(c.p), f = r => ({ s: 1 + Math.sin(r * 46 - c.p * 26) * 0.045 * k * (1 - r * 0.6) }); if (c.p < 0.99) ringed(c, c.g, c.A, 70, f); if (c.p > 0.01) { const s = sheet('second', c.W, c.H); ringed(c, s, c.B, 70, f); over(c, s.canvas, ease(c.p)); } }, undefined),
    B2('Swirl away', 'Blends', 1, 'whoosh-03', c => mixed(c, q => ringed(c, c.g, c.A, 80, r => ({ a: inn(q) * 7 * Math.pow(1 - r, 2) })), (q, g) => ringed(c, g, c.B, 80, r => ({ a: -(1 - out(q)) * 7 * Math.pow(1 - r, 2) })), 0.12)),
    B2('Light bloom', 'Blends', 0.9, 'magic-03', c => { const k = peak(c.p), s = 1 + 0.08 * k; hazy(c, `brightness(${1 + 2.6 * k * k}) saturate(${1 + 0.6 * k}) blur(${0.01 + k * unit(c) * 0.012}px)`, s, s, ease(part(c.p, 0.4, 0.6))); wash(c, c.a, 0.75 * Math.pow(k, 3)); }, undefined, '#fff4dc'),
    B2('Glitch mix', 'Digital', 0.6, 'glitch-02', glitch, undefined, '#00f0ff', '#ff0055'),
    B2('Pixel dissolve', 'Digital', 0.8, 'typing-04', squares),
    B2('TV channel', 'Digital', 0.6, 'glitch-02', channel)
  );
  T.TRANSITIONS.forEach(t => ['a', 'b', 'dir'].forEach(k => { if (t[k] === undefined) delete t[k]; }));
})(typeof window === 'undefined' ? {} : window);
