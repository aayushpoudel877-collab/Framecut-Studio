// Animated graphics on a see-through background. Each one draws inside its own box, which is then sized and placed in the frame.
// draw(c): c.g canvas, c.w c.h box, c.t seconds, c.len length, c.v typed values, c.a c.b colours, c.font key of Styles.FONTS, c.card dark card on or off
(function (root) {
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), lerp = (a, b, p) => a + (b - a) * p, TAU = Math.PI * 2;
  const out = p => 1 - Math.pow(1 - clamp(p), 3), back = p => { p = clamp(p) - 1; return 1 + 2.4 * p * p * p + 1.4 * p * p; }, both = p => { p = clamp(p); return p * p * (3 - 2 * p); };
  const rand = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const SOFT = '#9c9c9c', INK = '#191919', GRID = '#3a3a3a', DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']; // checked for colour-blind viewers, fixed order

  // ---------- typed values ----------
  const latin = s => s.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)), num = s => parseFloat(latin(String(s)).replace(/,/g, '')) || 0;
  // "Rs. 1,25,000+" -> how to write any number the same way: same commas, decimals, digits and signs around it
  function format(s) {
    const m = /^([^\d०-९]*?)(-?[\d०-९][\d०-९,.]*)(.*)$/u.exec(String(s)) || ['', '', '0', String(s)], n = latin(m[2]), places = (/\.(\d+)$/.exec(n) || ['', ''])[1].length;
    const where = /\d,\d\d,\d{3}/.test(n) ? 'en-IN' : 'en-US', nepali = /[०-९]/.test(m[2]);
    return { value: num(m[2]), write: v => { const x = v.toLocaleString(where, { useGrouping: n.includes(','), minimumFractionDigits: places, maximumFractionDigits: places }); return m[1] + (nepali ? x.replace(/\d/g, d => '०१२३४५६७८९'[d]) : x) + m[3]; } };
  }
  // One row per line: "Jan 20", "Sales: 1,200", "45"
  const rows = s => String(s).split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(?:(.*?)[\s:=,]+)?(-?[\d०-९][\d०-९,.]*\s*\D{0,3})$/u.exec(l); return m ? { name: m[1] || '', v: num(m[2]), text: m[2] } : { name: l, v: 0, text: '0' }; });
  const lines = s => String(s).split('\n').map(l => l.trim()).filter(Boolean);

  // ---------- drawing ----------
  const isDev = s => /[\u0900-\u097F]/.test(s);
  const face = (id, s, size) => `${size}px "CP-${isDev(s) ? root.Styles.FONTS[id].dev : id}"`;
  function txt(c, s, x, y, size, o = {}) { // y is the middle of the letters
    s = String(s); if (!s) return 0;
    const g = c.g, id = o.font || c.font; g.font = face(id, s, size);
    let w = g.measureText(s).width; if (o.max && w > o.max) { size *= o.max / w; w = o.max; g.font = face(id, s, size); }
    g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic';
    g.save(); if (!c.card && !o.flat) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = size * 0.22 * c.k; g.shadowOffsetY = size * 0.05 * c.k; }
    if (o.line) { g.strokeStyle = o.color || '#fff'; g.lineWidth = o.line; g.lineJoin = 'round'; g.strokeText(s, x, y + size * 0.35); } else { g.fillStyle = o.color || '#fff'; g.fillText(s, x, y + size * 0.35); }
    g.restore(); return w;
  }
  const wide = (c, s, size, font) => { c.g.font = face(font || c.font, s, size); return c.g.measureText(s).width; };
  function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function box(c, x, y, w, h, r, color) { rr(c.g, x, y, w, h, r); c.g.fillStyle = color; c.g.fill(); }
  function lift(c, x, y, w, h, r, color) { c.g.save(); c.g.shadowColor = 'rgba(0,0,0,.4)'; c.g.shadowBlur = 34 * c.k; c.g.shadowOffsetY = 12 * c.k; box(c, x, y, w, h, r, color); c.g.restore(); }
  function scaled(c, x, y, s, draw, turn = 0) { if (s <= 0.001) return; c.g.save(); c.g.translate(x, y); c.g.rotate(turn); c.g.scale(s, s); draw(); c.g.restore(); }
  const ink = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114 > 150 ? INK : '#ffffff'; };
  const clear = (h, a) => h + Math.round(clamp(a) * 255).toString(16).padStart(2, '0');
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
  function stroke(c, pts, w, color, p = 1) { // draws the first p of a line, returns its end
    const g = c.g, L = [0]; pts.forEach((q, i) => { if (i) L.push(L[i - 1] + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])); });
    const to = L[L.length - 1] * clamp(p), cut = [pts[0]]; let end = pts[0], turn = 0;
    for (let i = 1; i < pts.length && L[i - 1] < to; i++) { const q = Math.min(1, (to - L[i - 1]) / (L[i] - L[i - 1] || 1)); end = [lerp(pts[i - 1][0], pts[i][0], q), lerp(pts[i - 1][1], pts[i][1], q)]; turn = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]); cut.push(end); }
    if (cut.length > 1) { path(g, cut); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); }
    return { end, turn, cut };
  }
  const curve = (f, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  function card(c) { const p = out(c.t / 0.35); c.g.globalAlpha = p; if (c.card) box(c, 0, 0, c.w, c.h, 36, 'rgba(25,25,25,.95)'); c.g.globalAlpha = 1; }

  // ---------- graphs ----------
  const P = { l: 60, r: 60, t: 170, b: 100 };
  function head(c) { card(c); txt(c, c.v.title, 60, 82, 52, { align: 'left', max: c.w - 120 }); }
  function scale(c, list) { const v = list.map(r => r.v), hi = Math.max(0, ...v), lo = Math.min(0, ...v), y0 = c.h - P.b, span = (hi - lo) || 1; return v2 => y0 - (v2 - lo) / span * (y0 - P.t - 60); }
  function grid(c, y) { const g = c.g, top = P.t + 60, low = c.h - P.b; g.lineWidth = 2; g.strokeStyle = c.card ? GRID : 'rgba(255,255,255,.35)'; for (let i = 0; i < 4; i++) { const q = lerp(top, low, i / 3) ; path(g, [[P.l, q], [P.l + (c.w - P.l - P.r) * out(c.t / 0.5), q]]); g.stroke(); } }
  const names = (c, list, at, size = 28) => { const every = Math.ceil(list.length / 7); list.forEach((r, i) => { if (i % every === 0) txt(c, r.name, at(i), c.h - 52, size, { font: 'semibold', color: c.card ? '#c2c2c2' : '#fff', max: (c.w - 120) / Math.min(list.length, 7) - 10 }); }); };
  function tag(c, x, y, s, color, p) { const w = wide(c, s, 40) + 44; const cx = Math.max(w / 2 + 10, Math.min(c.w - w / 2 - 10, x)); scaled(c, cx, y - 56, p, () => { lift(c, -w / 2, -32, w, 64, 16, color); txt(c, s, 0, 0, 40, { color: ink(color), flat: true }); }); }
  function lineGraph(area) {
    return c => {
      const list = rows(c.v.data), y = scale(c, list), n = Math.max(1, list.length - 1), x = i => P.l + 20 + (c.w - P.l - P.r - 40) * i / n; if (!list.length) return head(c);
      head(c); grid(c); names(c, list, x);
      const pts = list.map((r, i) => [x(i), y(r.v)]); if (pts.length < 2) pts.push([x(1), pts[0][1]]);
      const e = stroke(c, pts, 9, c.a, both((c.t - 0.3) / c.grow));
      if (area && e.cut.length > 1) { const g = c.g, f = g.createLinearGradient(0, P.t, 0, c.h - P.b); f.addColorStop(0, clear(c.a, 0.45)); f.addColorStop(1, clear(c.a, 0.03)); path(g, e.cut.concat([[e.end[0], c.h - P.b], [pts[0][0], c.h - P.b]])); g.closePath(); g.fillStyle = f; g.fill(); }
      const like = format(list[list.length - 1].text), f = clamp((e.end[0] - pts[0][0]) / (pts[pts.length - 1][0] - pts[0][0])) * (list.length - 1), i = Math.min(Math.floor(f), list.length - 1), now = lerp(list[i].v, (list[i + 1] || list[i]).v, f - i);
      if (c.t > 0.3) { c.g.beginPath(); c.g.arc(e.end[0], e.end[1], 15, 0, TAU); c.g.fillStyle = c.card ? INK : '#fff'; c.g.fill(); c.g.beginPath(); c.g.arc(e.end[0], e.end[1], 10, 0, TAU); c.g.fillStyle = c.a; c.g.fill(); tag(c, e.end[0], e.end[1], like.write(now), c.a, back((c.t - 0.3) / 0.35)); }
    };
  }
  function live(c) { // never stops: the line runs through the numbers again and again
    const list = rows(c.v.data), n = list.length || 1, y = scale(c, list), shown = 6, s = c.t * 1.6, at = q => { const i = Math.floor(q), a = list[((i % n) + n) % n], b = list[(((i + 1) % n) + n) % n]; return a ? lerp(a.v, b.v, both(q - i)) : 0; };
    head(c); grid(c); const right = c.w - P.r - 120, pts = curve(p => [lerp(P.l, right, p), y(at(s - shown * (1 - p)))], 120), up = at(s) >= at(s - 0.15), k = up ? c.a : c.b;
    c.g.save(); c.g.globalAlpha = out(c.t / 0.4); stroke(c, pts, 9, k); c.g.restore();
    c.g.beginPath(); c.g.arc(right, pts[120][1], 14 + 5 * Math.sin(c.t * 9), 0, TAU); c.g.fillStyle = k; c.g.fill();
    if (n) tag(c, right, pts[120][1], (up ? '▲ ' : '▼ ') + format((list[0] || { text: '0' }).text).write(at(s)), k, back(c.t / 0.4));
  }
  function columns(moving) {
    return c => {
      const list = rows(c.v.data), y = scale(c, list), step = (c.w - P.l - P.r) / (list.length || 1), w = Math.min(step * 0.62, 130), x = i => P.l + step * (i + 0.5), top = Math.max(...list.map(r => r.v));
      head(c); grid(c); names(c, list, x);
      list.forEach((r, i) => { const p = out((c.t - 0.25 - i * 0.09) / 0.7), v = r.v * p * (moving ? 0.62 + 0.38 * Math.sin(c.t * (2.2 + rand(i) * 2) + i * 1.9) : 1), a = y(0), b = y(v), h = a - b, k = !moving && r.v === top ? c.a : moving ? c.a : c.b; if (Math.abs(h) < 1) return; const g = c.g; g.save(); g.beginPath(); g.rect(x(i) - w / 2, Math.min(a, b), w, Math.abs(h)); g.clip(); box(c, x(i) - w / 2, h > 0 ? b : a - 12, w, Math.abs(h) + 12, 10, k); g.restore(); txt(c, format(r.text).write(v), x(i), (h > 0 ? b - 28 : b + 28), 34, { max: step - 8 }); });
    };
  }
  function sideways(c) { const list = rows(c.v.data).slice(0, 7), hi = Math.max(1, ...list.map(r => Math.abs(r.v))), h = (c.h - 190) / (list.length || 1); head(c); list.forEach((r, i) => { const p = out((c.t - 0.25 - i * 0.1) / 0.8), y = 150 + h * i, w = (c.w - 330) * Math.abs(r.v) / hi * p; txt(c, r.name, 60, y + h * 0.24, 32, { align: 'left', font: 'semibold', max: 640 }); box(c, 60, y + h * 0.46, Math.max(w, 6), h * 0.34, 8, i ? c.b : c.a); txt(c, format(r.text).write(r.v * p), 80 + w, y + h * 0.63, 36, { align: 'left' }); }); }
  function twoLines(c) {
    const cut = lines(c.v.data).map(l => l.split(/\s+/)), a = cut.map(r => ({ name: r.slice(0, -2).join(' '), v: num(r[r.length - 2]) })), b = cut.map(r => ({ v: num(r[r.length - 1]) })), y = scale(c, a.concat(b)), x = i => P.l + 20 + (c.w - P.l - P.r - 40) * i / Math.max(1, a.length - 1), p = both((c.t - 0.3) / c.grow), [n1 = '', n2 = ''] = lines(c.v.names); head(c); if (a.length < 2) return;
    grid(c); names(c, a, x); stroke(c, b.map((r, i) => [x(i), y(r.v)]), 7, c.b, p); stroke(c, a.map((r, i) => [x(i), y(r.v)]), 9, c.a, p);
    let q = 60; [[n1, c.a], [n2, c.b]].forEach(([s, k]) => { box(c, q, 140, 30, 12, 6, k); q += 42; q += txt(c, s, q, 146, 32, { align: 'left', font: 'semibold' }) + 40; });
  }
  function candles(c) {
    const n = 22, up = c.v.way !== 'Down', v = [50]; for (let i = 0; i < n; i++) v.push(v[i] + (rand(i + 3) - (up ? 0.36 : 0.64)) * 16); const hi = Math.max(...v) + 6, lo = Math.min(...v) - 6, y = q => lerp(c.h - 60, 170, (q - lo) / (hi - lo)), step = (c.w - 120) / n, now = (c.t - 0.2) / c.grow * n; head(c);
    for (let i = 0; i < n && i < now; i++) { const p = clamp(now - i), a = v[i], b = lerp(a, v[i + 1], p) + (p < 1 ? Math.sin(c.t * 14) * 2 : 0), x = 60 + step * (i + 0.5), k = b >= a ? c.a : c.b; stroke(c, [[x, y(Math.max(a, b) + rand(i) * 5)], [x, y(Math.min(a, b) - rand(i + 50) * 5)]], 4, k); box(c, x - step * 0.34, Math.min(y(a), y(b)), step * 0.68, Math.max(5, Math.abs(y(a) - y(b))), 3, k); }
  }
  function donut(c) {
    let list = rows(c.v.data).filter(r => r.v > 0); if (list.length > 8) list = list.slice(0, 7).concat({ name: 'Other', v: list.slice(7).reduce((s, r) => s + r.v, 0) }); const all = list.reduce((s, r) => s + r.v, 0) || 1, p = both((c.t - 0.2) / c.grow), g = c.g, x = 300, y = 400, h = Math.min(78, 460 / (list.length || 1)); let a = -Math.PI / 2; head(c);
    list.forEach((r, i) => { const w = r.v / all * TAU * p; g.beginPath(); g.arc(x, y, 175, a + 0.012, Math.max(a + 0.013, a + w - 0.012)); g.lineWidth = 88; g.lineCap = 'butt'; g.strokeStyle = DARK[i]; g.stroke(); a += w; const q = out((c.t - 0.4 - i * 0.12) / 0.4), ly = 400 - h * (list.length - 1) / 2 + i * h; g.globalAlpha = q; box(c, 560, ly - 14, 28, 28, 6, DARK[i]); const pw = txt(c, Math.round(r.v / all * 100 * p) + '%', c.w - 50, ly, 38, { align: 'right' }); txt(c, r.name, 606, ly, 32, { align: 'left', font: 'semibold', max: c.w - 676 - pw }); g.globalAlpha = 1; });
  }
  function ring(half) { return c => { const f = format(c.v.to), p = both((c.t - 0.2) / c.grow), part = clamp(f.value / 100) * p, g = c.g, x = c.w / 2, y = half ? 430 : 350, r = half ? 300 : 230, a0 = half ? Math.PI : -Math.PI / 2, full = half ? Math.PI : TAU; card(c); g.lineWidth = 54; g.lineCap = half ? 'butt' : 'round'; g.beginPath(); g.arc(x, y, r, a0, a0 + full); g.strokeStyle = c.card ? GRID : 'rgba(0,0,0,.45)'; g.stroke(); if (part > 0.002) { g.beginPath(); g.arc(x, y, r, a0, a0 + full * part); g.strokeStyle = c.a; g.stroke(); } if (half) scaled(c, x, y, 1, () => { g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, -r + 60); g.lineTo(10, 0); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); }, -Math.PI / 2 + Math.PI * part + Math.sin(c.t * 22) * 0.02 * (1 - p)); txt(c, f.write(f.value * p), x, half ? y + 84 : y, half ? 90 : 120, { max: 380 }); txt(c, c.v.title, x, c.h - 60, 40, { font: 'semibold', max: c.w - 100 }); }; }
  function arrowUp(c) { const down = c.v.way === 'Down', list = Array.from({ length: 6 }, (_, i) => 0.2 + 0.13 * i + rand(i) * 0.08), g = c.g, step = (c.w - 160) / 6; head(c); list.forEach((v, i) => { const p = back((c.t - 0.2 - i * 0.1) / 0.5), h = (down ? 1.1 - v : v) * 400 * clamp(p); box(c, 80 + step * i + 12, c.h - 60 - h, step - 24, h, 10, c.b); }); const e = stroke(c, curve(q => [90 + (c.w - 230) * q, down ? 230 + 330 * q * q : c.h - 170 - 370 * q * q]), 20, c.a, both((c.t - 0.7) / c.grow)); if (c.t > 0.75) scaled(c, e.end[0], e.end[1], 1, () => { path(g, [[46, 0], [-22, -44], [-22, 44]]); g.closePath(); g.fillStyle = c.a; g.fill(); }, e.turn); }

  // ---------- numbers ----------
  const counter = (size, under = true) => c => { const f = format(c.v.to), from = num(c.v.from || 0), p = both((c.t - 0.1) / c.grow), hit = c.t - 0.1 - c.grow, bump = 1 + 0.08 * Math.max(0, 1 - Math.abs(hit - 0.08) / 0.14); if (c.card) card(c); scaled(c, c.w / 2, under ? c.h * 0.42 : c.h / 2, back(c.t / 0.35) * bump, () => txt(c, f.write(lerp(from, f.value, p)), 0, 0, size, { color: c.a, max: c.w - 80 })); if (under) { c.g.globalAlpha = out((c.t - 0.3) / 0.4); txt(c, c.v.title, c.w / 2, c.h * 0.8, 56, { max: c.w - 80 }); c.g.globalAlpha = 1; } };
  function rolling(c) { // digits on wheels, like a petrol pump
    const s = format(c.v.to).write(format(c.v.to).value), size = 190, g = c.g, w = [...s].map(ch => /[\d०-९]/.test(ch) ? size * 0.72 : wide(c, ch, size)), all = w.reduce((a, b) => a + b, 0), k = Math.min(1, (c.w - 60) / all); let x = -all / 2, n = 0; if (c.card) card(c);
    g.save(); g.translate(c.w / 2, c.h * 0.42); g.scale(k, k); g.beginPath(); g.rect(-all / 2 - 20, -size * 0.55, all + 40, size * 1.1); g.clip();
    [...s].forEach((ch, i) => { const cx = x + w[i] / 2; x += w[i]; if (!/[\d०-९]/.test(ch)) return void txt(c, ch, cx, 0, size); const d = +latin(ch), p = out((c.t - 0.1 - n * 0.08) / c.grow), at = (10 + d) * p; n++; for (let q = Math.floor(at) - 1; q <= Math.floor(at) + 1; q++) if (q >= 0) txt(c, /[०-९]/.test(ch) ? '०१२३४५६७८९'[q % 10] : q % 10, cx, (at - q) * size * 1.1, size, { color: c.a }); }); g.restore(); txt(c, c.v.title, c.w / 2, c.h * 0.82, 54, { max: c.w - 80 });
  }
  function countdown(c) { const n = Math.max(1, Math.round(num(c.v.to))), one = c.len / n, i = Math.min(n - 1, Math.floor(c.t / one)), q = c.t - i * one, g = c.g; g.beginPath(); g.arc(c.w / 2, c.h / 2, 250, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q / one)); g.lineWidth = 26; g.strokeStyle = c.b; g.stroke(); g.globalAlpha = clamp((one - q) / 0.12); scaled(c, c.w / 2, c.h / 2, lerp(1.9, 1, out(q / 0.22)), () => txt(c, /[०-९]/.test(c.v.to) ? '०१२३४५६७८९'[(n - i) % 10] : n - i, 0, 0, 320, { color: c.a })); g.globalAlpha = 1; }
  function timer(c) { const total = Math.round(num(c.v.to)), left = c.v.way === 'Up' ? c.t : Math.max(0, total - c.t), m = Math.floor(left / 60), s = Math.floor(left % 60); lift(c, 60, 60, c.w - 120, c.h - 120, 40, 'rgba(25,25,25,.95)'); const d = [...(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'))]; d.forEach((ch, i) => txt(c, ch, c.w / 2 + (i - 2) * 150, c.h / 2, 210, { color: ch === ':' ? c.a : '#fff', flat: true })); }
  function bar(c) { const f = format(c.v.to), p = both((c.t - 0.2) / c.grow) * clamp(f.value / 100), w = c.w - 120; if (c.card) card(c); txt(c, c.v.title, 60, c.h * 0.3, 52, { align: 'left', max: w - 200 }); txt(c, f.write(p * 100), c.w - 60, c.h * 0.3, 60, { align: 'right', color: c.a }); box(c, 60, c.h * 0.58, w, 46, 23, 'rgba(255,255,255,.22)'); box(c, 60, c.h * 0.58, Math.max(46, w * p), 46, 23, c.a); }
  function stars(c) { const v = num(c.v.to), g = c.g; if (c.card) card(c); for (let i = 0; i < 5; i++) { const s = back((c.t - 0.12 * i) / 0.4), star = k => { g.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 34 : 80, a = -Math.PI / 2 + j * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = k; g.fill(); }; scaled(c, c.w / 2 + (i - 2) * 176, c.h * 0.4, s, () => { star('rgba(255,255,255,.25)'); g.save(); g.beginPath(); g.rect(-90, -90, 180 * clamp(v - i), 180); g.clip(); star(c.a); g.restore(); }); } g.globalAlpha = out((c.t - 0.7) / 0.3); txt(c, c.v.title, c.w / 2, c.h * 0.82, 52, { max: c.w - 80 }); g.globalAlpha = 1; }
  function versus(c) { const L = lines(c.v.data), A = rows(L[0] || '')[0] || { name: '', v: 0, text: '0' }, B = rows(L[1] || '')[0] || A, p = both((c.t - 0.3) / c.grow), g = c.g, half = c.w / 2 - 14; [[A, 0, c.a, -1], [B, half + 28, c.b, 1]].forEach(([r, x, k, d]) => { const s = out(c.t / 0.45); g.save(); g.translate(d * (1 - s) * 300, 0); g.globalAlpha = s; lift(c, x, 60, half, c.h - 120, 30, k); txt(c, format(r.text).write(r.v * p), x + half / 2, c.h * 0.42, 130, { color: ink(k), max: half - 50, flat: true }); txt(c, r.name, x + half / 2, c.h * 0.68, 44, { color: ink(k), max: half - 50, flat: true, font: 'semibold' }); g.restore(); }); scaled(c, c.w / 2, c.h / 2, back((c.t - 0.35) / 0.35), () => { g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fillStyle = '#fff'; g.fill(); txt(c, 'VS', 0, 0, 52, { color: INK, flat: true }); }); }

  // ---------- titles ----------
  function lay(c, text, size, byLetter) { // letters move alone, except in Devanagari where splitting would break the joined forms
    const L = []; let row = [], w = 0; const gap = size * 0.28;
    lines(text).forEach(l => { l.split(/\s+/).forEach(word => { const ww = wide(c, word, size); if (row.length && w + gap + ww > c.w - 40) { L.push([row, w]); row = []; w = 0; } w += (row.length ? gap : 0) + ww; row.push([word, ww]); }); L.push([row, w]); row = []; w = 0; });
    const h = size * 1.18, items = []; L.forEach(([r, rw], j) => { let x = (c.w - rw) / 2; const y = c.h / 2 + (j - (L.length - 1) / 2) * h; r.forEach(([word, ww]) => { if (byLetter && !isDev(word)) [...word].forEach((ch, q, all) => { const upto = wide(c, all.slice(0, q + 1).join(''), size), own = wide(c, ch, size); items.push({ s: ch, x: x + upto - own / 2, y, w: own, row: j }); }); else items.push({ s: word, x: x + ww / 2, y, w: ww, row: j }); x += ww + gap; }); });
    return { items, rows: L.map(([, rw], j) => ({ w: rw, y: c.h / 2 + (j - (L.length - 1) / 2) * h })), size };
  }
  function fit(c, byLetter, size = 170) { let l; do { l = lay(c, c.v.title, size, byLetter); size *= 0.9; } while ((l.rows.length * size * 1.18 > c.h || l.rows.some(r => r.w > c.w - 20)) && size > 30); return l; }
  // move(q, i, n, t) -> { dx, dy, sx, sy, r, a, blur, color, line }; q is seconds since this letter's turn
  const title = (step, move, o = {}) => c => { const l = fit(c, o.letters), g = c.g; if (o.under) o.under(c, l); l.items.forEach((u, i) => { const st = Math.min(step, c.len * 0.45 / l.items.length), q = c.t - 0.05 - i * st; if (q < 0 && !o.early) return; const m = Object.assign({ dx: 0, dy: 0, sx: 1, sy: 1, r: 0, a: 1, blur: 0 }, move(q, i, l.items.length, c)); if (m.a <= 0.003) return; g.save(); if (o.mask) { g.beginPath(); g.rect(0, u.y - l.size * 0.62, c.w, l.size * 1.22); g.clip(); } g.globalAlpha = clamp(m.a); if (m.blur > 0.3) g.filter = `blur(${(m.blur * c.k).toFixed(1)}px)`; g.translate(u.x + m.dx, u.y + m.dy); g.rotate(m.r); g.scale(m.sx, m.sy); if (o.paint) o.paint(c, u, l, m, i); else txt(c, u.s, 0, 0, l.size, { color: m.color, line: m.line }); g.restore(); }); if (o.over) o.over(c, l); };
  const typed = c => { const l = fit(c, true), n = Math.min(l.items.length, Math.floor(c.t / Math.min(0.06, c.len * 0.5 / l.items.length))); l.items.slice(0, n).forEach(u => txt(c, u.s, u.x, u.y, l.size)); const u = l.items[Math.max(0, n - 1)]; if (u && (n < l.items.length || Math.floor(c.t * 2.5) % 2)) box(c, (n ? u.x + u.w / 2 : u.x - u.w / 2) + 6, u.y - l.size * 0.45, 8, l.size * 0.9, 2, c.a); };
  const behindBox = (c, l) => l.rows.forEach((r, i) => { const p = out((c.t - i * 0.12) / 0.4), w = r.w + 60; c.g.save(); box(c, (c.w - w) / 2, r.y - l.size * 0.58, w * p, l.size * 1.14, 10, c.a); c.g.restore(); });
  const sweep = (c, l) => l.rows.forEach((r, i) => box(c, (c.w - r.w) / 2 - 14, r.y + l.size * 0.05, (r.w + 28) * out((c.t - 0.55 - i * 0.15) / 0.5), l.size * 0.42, 6, c.a));
  const scribble = (c, l) => { const r = l.rows[l.rows.length - 1], x = (c.w - r.w) / 2, y = r.y + l.size * 0.62; stroke(c, curve(q => [x + r.w * q, y + Math.sin(q * 9) * 7 - q * 10]), 14, c.a, both((c.t - 0.6) / 0.5)); };

  // ---------- names and pointers ----------
  const lower = {
    bar(c) { const p = out(c.t / 0.45), g = c.g; box(c, 0, 20 + (c.h - 40) * (1 - p) / 2, 14, (c.h - 40) * p, 7, c.a); g.save(); g.beginPath(); g.rect(34, 0, c.w, c.h); g.clip(); const q = out((c.t - 0.2) / 0.5), r = out((c.t - 0.35) / 0.5); txt(c, c.v.title, 44 - 700 * (1 - q), c.h * 0.36, 84, { align: 'left', max: c.w - 60 }); txt(c, c.v.sub, 44 - 700 * (1 - r), c.h * 0.74, 44, { align: 'left', font: 'semibold', color: c.a, max: c.w - 60 }); g.restore(); },
    boxes(c) { const g = c.g; [[c.v.title, 76, 0, 124, c.a, 0], [c.v.sub, 40, 130, 76, '#191919', 0.18]].forEach(([s, size, y, h, k, d]) => { if (!s) return; const w = Math.min(c.w, wide(c, s, size) + 60), p = out((c.t - d) / 0.45); g.save(); g.beginPath(); g.rect(0, y, w * p, h); g.clip(); g.fillStyle = k; g.fillRect(0, y, w, h); txt(c, s, 30, y + h / 2, size, { align: 'left', color: ink(k), flat: true, max: w - 60 }); g.restore(); }); },
    line(c) { const g = c.g, p = out(c.t / 0.5), q = out((c.t - 0.3) / 0.5); box(c, c.w / 2 - c.w * 0.36 * p, c.h * 0.56, c.w * 0.72 * p, 6, 3, c.a); g.save(); g.beginPath(); g.rect(0, 0, c.w, c.h * 0.56); g.clip(); txt(c, c.v.title, c.w / 2, c.h * 0.33 + 130 * (1 - q), 84, { max: c.w - 40 }); g.restore(); g.save(); g.beginPath(); g.rect(0, c.h * 0.6, c.w, c.h); g.clip(); txt(c, c.v.sub, c.w / 2, c.h * 0.8 - 90 * (1 - q), 42, { font: 'semibold', max: c.w - 40 }); g.restore(); },
    handle(c) { const w = Math.min(c.w, wide(c, c.v.title, 60) + 200), p = back(c.t / 0.4), q = out((c.t - 0.25) / 0.45), g = c.g, x = (c.w - w) / 2; g.save(); rr(g, x, 20, 120 + (w - 120) * q, c.h - 40, 80); g.clip(); g.fillStyle = '#fff'; if (q > 0) g.fillRect(x, 0, w, c.h); txt(c, c.v.title, x + 140, c.h / 2, 60, { align: 'left', color: INK, flat: true, max: w - 180 }); g.restore(); scaled(c, x + 60, c.h / 2, p, () => { g.beginPath(); g.arc(0, 0, (c.h - 40) / 2, 0, TAU); g.fillStyle = c.a; g.fill(); txt(c, '@', 0, -4, 70, { color: ink(c.a), flat: true }); }); },
    news(c) { const g = c.g, p = out(c.t / 0.4), lw = wide(c, c.v.sub, 46) + 60; g.save(); g.beginPath(); g.rect(0, 0, c.w * p, c.h); g.clip(); g.fillStyle = c.b; g.fillRect(0, 86, c.w, 110); g.fillStyle = c.a; g.fillRect(0, 0, lw, 86); txt(c, c.v.sub, 30, 43, 46, { align: 'left', color: ink(c.a), flat: true }); const tw = wide(c, c.v.title, 58), run = tw > c.w - 60; txt(c, c.v.title, run ? c.w * 0.5 - c.t * 220 : 30, 141, 58, { align: 'left', color: ink(c.b), flat: true }); g.restore(); },
    quote(c) { const g = c.g; txt(c, '“', 70, 130, 300, { color: c.a, font: 'serif' }); const l = lay(Object.assign({}, c, { h: c.h - 160 }), c.v.title, 72); l.items.forEach((u, i) => { g.globalAlpha = out((c.t - 0.2 - i * 0.06) / 0.3); txt(c, u.s, u.x, u.y + 60, 72); }); g.globalAlpha = out((c.t - 0.3 - l.items.length * 0.06) / 0.4); txt(c, c.v.sub, c.w / 2, c.h - 40, 42, { font: 'semibold', color: c.a, max: c.w - 60 }); g.globalAlpha = 1; },
  };
  const hop = c => Math.sin(c.t * 7) * 14 * clamp((c.t - 0.6) * 3);
  const point = {
    straight(c) { const e = stroke(c, [[60, c.h / 2], [c.w - 90, c.h / 2]].map(p => [p[0] + hop(c), p[1]]), 34, c.a, out(c.t / 0.45)); scaled(c, e.end[0], e.end[1], out(c.t / 0.2), () => { path(c.g, [[70, 0], [-30, -76], [-30, 76]]); c.g.closePath(); c.g.fillStyle = c.a; c.g.fill(); }); },
    curved(c) { const j = hop(c) * 0.5, e = stroke(c, curve(q => [60 + 640 * q + j, 440 - Math.sin(q * 2.2) * 330 + 90 * q + j]), 22, c.a, both(c.t / 0.6)), L = 78; if (c.t > 0.12) [0.55, -0.55].forEach(a => stroke(c, [e.end, [e.end[0] - Math.cos(e.turn + a) * L, e.end[1] - Math.sin(e.turn + a) * L]], 22, c.a)); },
    circle(c) { stroke(c, curve(q => { const a = -2 + q * TAU * 1.12, r = 1 + 0.05 * q; return [c.w / 2 + Math.cos(a) * c.w * 0.43 * r, c.h / 2 + Math.sin(a) * c.h * 0.4 * r]; }, 90), 18, c.a, both(c.t / 0.65)); },
    frame(c) { const p = both(c.t / 0.6), m = 20, w = c.w - 40, h = c.h - 40; stroke(c, [[m, m], [m + w, m], [m + w, m + h], [m, m + h], [m, m - 0]], 16, c.a, p); },
    underline(c) { stroke(c, curve(q => [40 + (c.w - 80) * q, c.h * 0.4 + Math.sin(q * 5) * 12]), 20, c.a, both(c.t / 0.4)); stroke(c, curve(q => [c.w - 90 - (c.w - 220) * q, c.h * 0.65 + Math.sin(q * 4) * 10]), 16, c.a, both((c.t - 0.3) / 0.4)); },
    tick(c) { const g = c.g; scaled(c, c.w / 2, c.h / 2, back(c.t / 0.4), () => { g.beginPath(); g.arc(0, 0, 220, 0, TAU); g.fillStyle = c.a; g.fill(); stroke(c, [[-100, 10], [-25, 85], [115, -75]], 46, ink(c.a), out((c.t - 0.25) / 0.35)); }); },
    cross(c) { const g = c.g; scaled(c, c.w / 2, c.h / 2, back(c.t / 0.4), () => { g.beginPath(); g.arc(0, 0, 220, 0, TAU); g.fillStyle = c.a; g.fill(); stroke(c, [[-85, -85], [85, 85]], 46, '#fff', out((c.t - 0.22) / 0.2)); stroke(c, [[85, -85], [-85, 85]], 46, '#fff', out((c.t - 0.4) / 0.2)); }, Math.sin(c.t * 40) * 0.06 * clamp(1 - c.t)); },
    label(c) { const p = out(c.t / 0.35), g = c.g, w = Math.min(c.w - 260, wide(c, c.v.title, 56) + 60); g.beginPath(); g.arc(50, c.h - 50, 18 * p + 6 * Math.abs(Math.sin(c.t * 4)), 0, TAU); g.fillStyle = c.a; g.fill(); stroke(c, [[50, c.h - 50], [230, 70], [250, 70]], 7, '#fff', p); g.save(); g.beginPath(); g.rect(250, 0, w * out((c.t - 0.3) / 0.4), 150); g.clip(); box(c, 250, 15, w, 110, 14, c.a); txt(c, c.v.title, 250 + w / 2, 70, 56, { color: ink(c.a), flat: true, max: w - 40 }); g.restore(); },
    spot(c) { const g = c.g, p = out(c.t / 0.5), r = Math.min(c.W, c.H) * 0.28 * c.size * lerp(2.4, 1, p); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.72 * p; g.fillStyle = '#000'; g.fillRect(0, 0, c.W, c.H); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; const f = g.createRadialGradient(c.X, c.Y, r * 0.86, c.X, c.Y, r); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.beginPath(); g.arc(c.X, c.Y, r, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; },
  };
  function cursor(c, x, y, press) { scaled(c, x, y, press ? 1.25 : 1.45, () => { path(c.g, [[0, 0], [0, 66], [16, 52], [27, 78], [40, 72], [29, 47], [50, 46]]); c.g.closePath(); c.g.save(); c.g.shadowColor = 'rgba(0,0,0,.5)'; c.g.shadowBlur = 12 * c.k; c.g.fillStyle = '#fff'; c.g.fill(); c.g.restore(); c.g.lineWidth = 4; c.g.lineJoin = 'round'; c.g.strokeStyle = INK; c.g.stroke(); }); }

  // ---------- pop-ups ----------
  const pop = {
    button(c) { const at = c.len * 0.42, done = c.t > at, s = done ? c.v.after : c.v.title, k = done ? '#6a6a6a' : c.a, w = Math.min(c.w - 80, Math.max(wide(c, c.v.title, 76), wide(c, c.v.after, 76)) + 110), dip = 1 - 0.09 * Math.max(0, 1 - Math.abs(c.t - at) / 0.1); scaled(c, c.w / 2, c.h / 2, back(c.t / 0.4) * dip, () => { lift(c, -w / 2, -72, w, 144, 72, k); txt(c, s, 0, 0, 76, { color: ink(k), flat: true, max: w - 80 }); }); const p = both((c.t - 0.35) / (at - 0.45)), q = both((c.t - at - 0.25) / 0.5); cursor(c, lerp(c.w * 0.95, c.w * 0.62, p) + 200 * q, lerp(c.h * 1.25, c.h * 0.55, p) + 260 * q, Math.abs(c.t - at) < 0.1); },
    like(c) { const g = c.g, at = 0.45, s = back((c.t - at) / 0.35); const heart = (x, y, r, k, turn = 0) => scaled(c, x, y, r, () => { g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-62, -6, -46, -52, -18, -46); g.bezierCurveTo(-6, -44, 0, -34, 0, -26); g.bezierCurveTo(0, -34, 6, -44, 18, -46); g.bezierCurveTo(46, -52, 62, -6, 0, 38); g.fillStyle = k; g.fill(); }, turn); heart(c.w / 2, c.h / 2 - 50, 3 * back(c.t / 0.3), c.t < at ? '#ffffff' : c.a); if (c.t > at) { heart(c.w / 2, c.h / 2 - 50, 3 * s, c.a); for (let i = 0; i < 14; i++) { const q = (c.t - at) * (0.5 + rand(i) * 0.4) - rand(i + 9) * 0.4; if (q < 0 || q > 1) continue; g.globalAlpha = 1 - q; heart(c.w / 2 + (rand(i + 20) - 0.5) * 520, c.h / 2 - 80 - q * 330, 0.4 + rand(i + 40) * 0.6, i % 3 ? c.a : c.b, (rand(i) - 0.5)); g.globalAlpha = 1; } } const f = format(c.v.to); txt(c, f.write(f.value * both((c.t - at) / 1.1)), c.w / 2, c.h - 60, 84); },
    note(c) { const p = back(c.t / 0.5), g = c.g; g.save(); g.translate(0, -260 * (1 - p)); g.globalAlpha = clamp(c.t / 0.15); lift(c, 10, 30, c.w - 20, c.h - 60, 44, '#f4f4f4'); box(c, 44, c.h / 2 - 56, 112, 112, 28, c.a); txt(c, [...(c.v.title || ' ')][0].toUpperCase(), 100, c.h / 2, 64, { color: ink(c.a), flat: true }); txt(c, c.v.title, 186, c.h / 2 - 32, 46, { align: 'left', color: INK, flat: true, max: c.w - 330 }); txt(c, c.v.sub, 186, c.h / 2 + 34, 38, { align: 'left', color: '#4d4d4d', flat: true, font: 'semibold', max: c.w - 230 }); txt(c, 'now', c.w - 46, c.h / 2 - 32, 32, { align: 'right', color: '#666666', flat: true, font: 'semibold' }); g.restore(); },
    chat(c) { const L = lines(c.v.data).slice(0, 6), one = Math.min(0.9, c.len * 0.7 / (L.length || 1)); let y = 30; L.forEach((s, i) => { const me = s[0] === '>', t = me ? s.slice(1).trim() : s, w = Math.min(c.w * 0.84, wide(c, t, 48, 'semibold') + 72), k = me ? c.a : '#f1f1f1', q = c.t - i * one; scaled(c, me ? c.w - 20 : 20, y + 100, back(q / 0.3), () => { const x = me ? -w : 0; lift(c, x, -100, w, 100, 40, k); if (q < 0.35 && !me) [0, 1, 2].forEach(d => { c.g.beginPath(); c.g.arc(w / 2 + (d - 1) * 34, -50 + Math.sin(c.t * 14 - d) * 7, 9, 0, TAU); c.g.fillStyle = '#7a7a7a'; c.g.fill(); }); else txt(c, t, x + w / 2, -50, 48, { color: ink(k), font: 'semibold', flat: true, max: w - 50 }); }); y += 124; }); },
    search(c) { const g = c.g, p = back(c.t / 0.4), s = [...c.v.title], n = Math.floor(clamp((c.t - 0.4) / Math.min(c.len * 0.55, s.length * 0.08)) * s.length); scaled(c, c.w / 2, c.h / 2, p, () => { const w = c.w - 40; lift(c, -w / 2, -70, w, 140, 70, '#ffffff'); g.beginPath(); g.arc(-w / 2 + 76, -6, 26, 0, TAU); g.lineWidth = 9; g.strokeStyle = c.a; g.stroke(); stroke(c, [[-w / 2 + 95, 14], [-w / 2 + 116, 35]], 10, c.a); const tw = txt(c, s.slice(0, n).join(''), -w / 2 + 146, 0, 58, { align: 'left', color: INK, flat: true, font: 'semibold', max: w - 210 }); if (Math.floor(c.t * 2.4) % 2 === 0 || n < s.length) box(c, -w / 2 + 152 + tw, -34, 5, 68, 2, INK); }); },
    price(c) { const g = c.g, sway = Math.sin(c.t * 5) * 0.14 * Math.exp(-c.t * 1.1); scaled(c, c.w / 2, 40, back(c.t / 0.45), () => { g.beginPath(); g.moveTo(-230, 90); g.lineTo(-60, 0); g.lineTo(60, 0); g.lineTo(230, 90); g.lineTo(230, 430); g.lineTo(-230, 430); g.closePath(); g.fillStyle = c.a; g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 56, 22, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; const k = ink(c.a); txt(c, c.v.from, 0, 170, 64, { color: k, flat: true, max: 380, font: 'semibold' }); const w = Math.min(380, wide(c, c.v.from, 64, 'semibold')); if (c.v.from) stroke(c, [[-w / 2 - 12, 178], [w / 2 + 12, 162]], 8, k, out((c.t - 0.6) / 0.3)); scaled(c, 0, 310, back((c.t - 0.85) / 0.35), () => txt(c, c.v.to, 0, 0, 120, { color: k, flat: true, max: 400 })); }, sway); },
    burst(c) { const g = c.g; scaled(c, c.w / 2, c.h / 2, back(c.t / 0.4) * (1 + 0.03 * Math.sin(c.t * 6)), () => { g.save(); g.rotate(c.t * 0.35); g.beginPath(); for (let i = 0; i < 32; i++) { const r = i % 2 ? 235 : 285, a = i / 32 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = c.a; g.fill(); g.restore(); txt(c, c.v.title, 0, -34, 140, { color: ink(c.a), flat: true, max: 400 }); txt(c, c.v.sub, 0, 82, 60, { color: ink(c.a), flat: true, max: 360 }); }, -0.12); },
    list(c) { const L = lines(c.v.data).slice(0, 7), one = Math.min(0.7, c.len * 0.65 / (L.length || 1)), h = (c.h - 160) / Math.max(L.length, 4); head(c); L.forEach((s, i) => { const q = c.t - 0.3 - i * one, y = 170 + h * (i + 0.35), g = c.g; g.globalAlpha = out(q / 0.3); box(c, 60, y - 32, 64, 64, 16, clear(c.a, 0.28)); stroke(c, [[76, y + 2], [88, y + 15], [110, y - 14]], 9, c.a, out((q - 0.2) / 0.25)); txt(c, s, 150 + 40 * (1 - out(q / 0.3)), y, 48, { align: 'left', font: 'semibold', max: c.w - 220 }); g.globalAlpha = 1; }); },
    steps(c) { const L = lines(c.v.data).slice(0, 5), n = L.length, x = i => c.w * (i + 0.5) / Math.max(1, n), p = both((c.t - 0.2) / c.grow), g = c.g; if (c.card) card(c); box(c, x(0), c.h * 0.42 - 5, x(n - 1) - x(0), 10, 5, 'rgba(255,255,255,.3)'); box(c, x(0), c.h * 0.42 - 5, (x(n - 1) - x(0)) * p, 10, 5, c.a); L.forEach((s, i) => { const on = n < 2 || p >= i / (n - 1) - 0.01; scaled(c, x(i), c.h * 0.42, 1 + 0.25 * Math.max(0, 1 - Math.abs(p - i / Math.max(1, n - 1)) * 8), () => { g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fillStyle = on ? c.a : '#6a6a6a'; g.fill(); txt(c, i + 1, 0, 0, 46, { color: ink(on ? c.a : '#6a6a6a'), flat: true }); }); txt(c, s, x(i), c.h * 0.76, 38, { font: 'semibold', max: c.w / n - 24 }); }); },
    pin(c) { const g = c.g, q = clamp(c.t / 0.45), y = 250 - 420 * (1 - q * q) - 46 * Math.abs(Math.sin(clamp((c.t - 0.45) / 0.4) * Math.PI)) * (c.t > 0.45 ? 1 : 0); g.beginPath(); g.ellipse(c.w / 2, 392, 80 * q + 30 * (c.t * 0.8 % 1), 20 * q + 8 * (c.t * 0.8 % 1), 0, 0, TAU); g.lineWidth = 5; g.strokeStyle = clear(c.a, 1 - (c.t * 0.8 % 1)); g.stroke(); g.save(); g.translate(c.w / 2, y); g.beginPath(); g.arc(0, -60, 100, Math.PI * 0.86, Math.PI * 0.14); g.quadraticCurveTo(60, 40, 0, 140); g.quadraticCurveTo(-60, 40, -91, -18); g.closePath(); g.fillStyle = c.a; g.fill(); g.beginPath(); g.arc(0, -60, 40, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore(); scaled(c, c.w / 2, 480, back((c.t - 0.5) / 0.35), () => txt(c, c.v.title, 0, 0, 78, { max: c.w - 40 })); },
    music(c) { const g = c.g, p = out(c.t / 0.45); g.save(); g.translate(0, 120 * (1 - p)); g.globalAlpha = p; lift(c, 10, 10, c.w - 20, c.h - 20, 36, 'rgba(25,25,25,.95)'); box(c, 44, 44, 172, 172, 22, c.a); [0, 1, 2, 3].forEach(i => { const h = 30 + 70 * Math.abs(Math.sin(c.t * (5 + i) + i)); box(c, 78 + i * 28, 130 - h / 2, 18, h, 6, ink(c.a)); }); txt(c, c.v.title, 250, 84, 54, { align: 'left', flat: true, max: c.w - 300 }); txt(c, c.v.sub, 250, 146, 38, { align: 'left', color: '#c2c2c2', font: 'semibold', flat: true, max: c.w - 300 }); box(c, 250, 196, c.w - 300, 10, 5, '#5a5a5a'); box(c, 250, 196, Math.max(10, (c.w - 300) * c.t / c.len), 10, 5, c.a); g.restore(); },
    poll(c) { const L = rows(c.v.data).slice(0, 4), all = L.reduce((s, r) => s + r.v, 0) || 1, top = Math.max(...L.map(r => r.v)); head(c); L.forEach((r, i) => { const h = 104, y = 160 + i * (h + 22), p = both((c.t - 0.6 - i * 0.1) / 0.8), w = c.w - 120; box(c, 60, y, w, h, 24, '#3a3a3a'); c.g.save(); rr(c.g, 60, y, w, h, 24); c.g.clip(); c.g.fillStyle = r.v === top ? c.a : '#666666'; c.g.fillRect(60, y, w * r.v / all * p, h); c.g.restore(); txt(c, r.name, 92, y + h / 2, 44, { align: 'left', font: 'semibold', max: w - 220 }); txt(c, Math.round(r.v / all * 100 * p) + '%', c.w - 92, y + h / 2, 46, { align: 'right' }); }); },
  };

  // ---------- the list ----------
  const MONTHS = 'Jan 20\nFeb 34\nMar 30\nApr 52\nMay 61\nJun 88', T1 = [['title', 'Text', 'area']], NAME = [['title', 'Name'], ['sub', 'Second line']], WAY = ['way', 'Direction', ['Up', 'Down']];
  const G = (name, draw, v, o = {}) => Object.assign({ name, cat: 'Graphs', draw, v, w: 1000, h: 720, dur: 4, a: '#0aac23', card: true, sound: '', ask: [['title', 'Title'], ['data', 'One per line: name and number', 'area']] }, o);
  const N = (name, draw, v, o = {}) => Object.assign({ name, cat: 'Numbers', draw, v, w: 1000, h: 420, dur: 3, a: '#ffd23f', card: false, sound: '', ask: [['from', 'Count from'], ['to', 'Count to, as it should look'], ['title', 'Text under it']] }, o);
  const TT = (name, draw, v, o = {}) => Object.assign({ name, cat: 'Titles', draw, v: { title: v }, w: 1000, h: 520, dur: 3, a: '#ffd23f', card: null, sound: '', ask: T1 }, o);
  const X = (cat, o0) => (name, draw, v, o = {}) => Object.assign({ name, cat, draw, v, w: 1000, h: 220, dur: 4, a: '#ffd23f', card: null, sound: '', ask: NAME }, o0, o);
  const LT = X('Names and lower thirds', { y: 0.8 }), PT = X('Arrows and marks', { a: '#ff3b30', h: 500, w: 800, dur: 2.5, ask: [], size: 0.6 }), PP = X('Pop-ups', { a: '#338ced', dur: 3.5 });
  const LIST = [
    G('Growing graph', lineGraph(false), { title: 'Monthly sales', data: MONTHS }),
    G('Falling graph', lineGraph(false), { title: 'Costs', data: 'Jan 90\nFeb 78\nMar 82\nApr 55\nMay 40\nJun 18' }, { a: '#eb6263' }),
    G('Live up and down graph', live, { title: 'Live price', data: '40\n62\n35\n80\n52\n94\n46\n70' }, { b: '#eb6263', dur: 5 }),
    G('Filled graph', lineGraph(true), { title: 'Followers', data: 'W1 120\nW2 340\nW3 310\nW4 780\nW5 1,450' }, { a: '#338ced' }),
    G('Two lines compared', twoLines, { title: 'This year and last year', names: 'This year\nLast year', data: 'Q1 20 30\nQ2 45 38\nQ3 60 41\nQ4 92 47' }, { a: '#338ced', b: '#e76624', ask: [['title', 'Title'], ['names', 'The two names, one per line', 'area'], ['data', 'One per line: name, first number, second number', 'area']] }),
    G('Trading candles', candles, { title: 'Market', way: 'Up' }, { b: '#eb6263', ask: [['title', 'Title'], WAY], h: 680 }),
    G('Bar chart', columns(false), { title: 'Best month', data: MONTHS }, { a: '#338ced', b: '#6a7f96' }),
    G('Bars moving up and down', columns(true), { title: 'Right now', data: 'A 60\nB 85\nC 45\nD 95\nE 70' }, { dur: 5 }),
    G('Sideways bars', sideways, { title: 'Top choices', data: 'Kathmandu 92\nPokhara 74\nChitwan 51\nMustang 38' }, { a: '#338ced', b: '#6a7f96' }),
    G('Bars with an arrow', arrowUp, { title: 'Growth', way: 'Up' }, { b: '#4f6d8c', ask: [['title', 'Title'], WAY], h: 680 }),
    G('Donut chart', donut, { title: 'Where the money goes', data: 'Rent 40\nFood 25\nTravel 20\nSavings 15' }, { a: null }),
    G('Percent ring', ring(false), { title: 'Completed', to: '87%' }, { w: 700, h: 760, a: '#338ced', ask: [['to', 'Percent'], ['title', 'Text under it']] }),
    G('Speedometer', ring(true), { title: 'Performance', to: '92%' }, { w: 800, h: 660, a: '#338ced', ask: [['to', 'Percent'], ['title', 'Text under it']] }),
    N('Number counter', counter(230), { from: '0', to: '10,000+', title: 'happy students' }),
    N('Money counter', counter(210), { from: '0', to: 'Rs. 1,25,000', title: 'earned this month' }, { a: '#53c556', sound: 'impact-05' }),
    N('Percent counter', counter(290), { from: '0', to: '98%', title: 'success rate' }),
    N('Year counter', counter(290, false), { from: '1990', to: '2026' }, { ask: [['from', 'Count from'], ['to', 'Count to']] }),
    N('Rolling digits', rolling, { to: '48,250', title: 'views' }, { ask: [['to', 'Number, as it should look'], ['title', 'Text under it']] }),
    N('Countdown 3 2 1', countdown, { to: '3' }, { w: 640, h: 640, b: '#ffffff', ask: [['to', 'Start from']] }),
    N('Timer', timer, { to: '60', way: 'Down' }, { a: '#ff5d3b', ask: [['to', 'Seconds to start from'], WAY], dur: 5 }),
    N('Progress bar', bar, { title: 'Loading', to: '100%' }, { h: 300, ask: [['title', 'Text'], ['to', 'Percent']] }),
    N('Star rating', stars, { to: '4.8', title: '4.8 from 2,300 reviews' }, { ask: [['to', 'Stars, 0 to 5'], ['title', 'Text under it']] }),
    N('This versus that', versus, { data: 'Before 12\nAfter 86' }, { h: 500, a: '#e24d8b', b: '#338ced', ask: [['data', 'Two lines: name and number', 'area']] }),
    TT('Word pop', title(0.13, q => ({ sx: back(q / 0.3), sy: back(q / 0.3), a: q / 0.08 })), 'Say it with one line'),
    TT('Letters rise', title(0.03, q => ({ dy: 190 * (1 - out(q / 0.55)) }), { letters: true, mask: true }), 'Clean and simple'),
    TT('Letters drop', title(0.045, q => ({ dy: -260 * (1 - back(q / 0.5)), r: (1 - out(q / 0.5)) * 0.5, a: q / 0.1 }), { letters: true }), 'New drop'),
    TT('Typing', typed, 'Typing this live...'),
    TT('Soft blur in', title(0.09, q => ({ blur: 26 * (1 - out(q / 0.6)), a: q / 0.5, dy: 24 * (1 - out(q / 0.6)) })), 'A quiet beginning'),
    TT('Stretch in', title(0.1, q => ({ sx: lerp(3.4, 1, out(q / 0.4)), a: q / 0.2 })), 'Fast forward'),
    TT('Slam', title(0.22, q => ({ sx: lerp(3.6, 1, out(q / 0.18)), sy: lerp(3.6, 1, out(q / 0.18)), a: q / 0.08, dx: q > 0.18 ? Math.sin(q * 90) * 12 * Math.max(0, 1 - (q - 0.18) * 5) : 0 })), 'Never give up', { sound: 'impact-05' }),
    TT('Letters spin', title(0.045, q => ({ sx: Math.cos((1 - out(q / 0.6)) * Math.PI * 1.5), a: q / 0.1 }), { letters: true }), 'Watch closely'),
    TT('Wave', title(0.03, (q, i, n, c) => ({ dy: Math.sin(c.t * 5 - i * 0.5) * 22, a: q / 0.2 }), { letters: true }), 'Good vibes only'),
    TT('Outline fills up', title(0.1, q => ({ a: q / 0.2 }), { paint(c, u, l, m, i) { txt(c, u.s, 0, 0, l.size, { line: 5, color: '#fff', flat: true }); const p = out((c.t - 0.5 - i * 0.12) / 0.5), g = c.g; g.beginPath(); g.rect(-u.w, l.size * 0.65 - l.size * 1.3 * p, u.w * 2, l.size * 1.3); g.clip(); txt(c, u.s, 0, 0, l.size, { color: c.a, flat: true }); } }), 'Coming soon'),
    TT('Neon', title(0.05, (q, i, n, c) => ({ a: q < 0.5 ? (Math.floor(q * 24 + i) % 3 ? 0.25 : 1) : 1 }), { paint(c, u, l) { const g = c.g; [40, 16].forEach(b => { g.shadowColor = c.a; g.shadowBlur = b * c.k; txt(c, u.s, 0, 0, l.size, { color: '#fff', flat: true }); }); } }), 'Open late', { a: '#ff3df2', font: 'pacifico' }),
    TT('Glitch', title(0.02, () => ({}), { early: true, paint(c, u, l, m, i) { const n = Math.floor(c.t * 14), on = c.t < 0.6 || rand(n) > 0.8, d = on ? (rand(n + 5) - 0.5) * 34 : 3; c.g.globalCompositeOperation = 'lighter'; txt(c, u.s, -d, 0, l.size, { color: '#ff0040', flat: true }); txt(c, u.s, d, on ? 6 : 0, l.size, { color: '#00ffbf', flat: true }); txt(c, u.s, 0, 0, l.size, { color: '#0000ff', flat: true }); c.g.globalCompositeOperation = 'source-over'; if (on) return; txt(c, u.s, 0, 0, l.size, { flat: true }); } }), 'System error', { a: null, sound: 'glitch-04' }),
    TT('Deep shadow', title(0.1, q => ({ dy: 80 * (1 - out(q / 0.4)), a: q / 0.2 }), { paint(c, u, l) { const n = Math.round(22 * out((c.t - 0.3) / 0.5)); for (let i = n; i > 0; i--) txt(c, u.s, i, i, l.size, { color: c.a, flat: true }); txt(c, u.s, 0, 0, l.size, { flat: true }); } }), 'Big news', { a: '#ff5d3b', font: 'anton' }),
    TT('Solid box', title(0.08, (q, i, n, c) => ({ a: (q - 0.25) / 0.15, color: ink(c.a), dy: 30 * (1 - out((q - 0.25) / 0.3)) }), { under: behindBox, paint(c, u, l, m) { txt(c, u.s, 0, 0, l.size, { color: m.color, flat: true }); } }), 'Read this first'),
    TT('Highlighter', title(0.06, q => ({ a: q / 0.2 }), { under: sweep }), 'Remember this part', { a: '#ff5d3b' }),
    TT('Hand underline', title(0.08, q => ({ a: q / 0.2, dy: 30 * (1 - out(q / 0.4)) }), { over: scribble }), 'This changes everything', { font: 'serif' }),
    LT('Bar and name', lower.bar, { title: 'Your name', sub: 'What you do' }),
    LT('Two boxes', lower.boxes, { title: 'Your name', sub: 'What you do' }),
    LT('Line opens', lower.line, { title: 'Your name', sub: 'What you do' }, { h: 240 }),
    LT('Social name', lower.handle, { title: 'yourname' }, { ask: [['title', 'Name']], h: 200, a: '#e24d8b' }),
    LT('News strip', lower.news, { title: 'Type the headline here', sub: 'BREAKING' }, { a: '#dc3c3d', b: '#ffffff', ask: [['title', 'Headline'], ['sub', 'Label']] }),
    LT('Quote', lower.quote, { title: 'Start before you feel ready', sub: 'Someone wise' }, { h: 640, y: 0.5, ask: [['title', 'Quote', 'area'], ['sub', 'Who said it']] }),
    PT('Arrow', point.straight, {}, { h: 220 }), PT('Curved arrow', point.curved, {}, { h: 520 }), PT('Drawn circle', point.circle, {}), PT('Drawn box', point.frame, {}), PT('Underline', point.underline, {}, { h: 160 }),
    PT('Tick', point.tick, {}, { a: '#0aac23', w: 500, sound: 'impact-05' }), PT('Cross', point.cross, {}, { w: 500, a: '#dc3c3d' }), PT('Label with a line', point.label, { title: 'Look here' }, { w: 1000, h: 300, ask: [['title', 'Text']], size: 0.8 }), PT('Spotlight', point.spot, {}, { a: null, size: 1 }),
    PP('Subscribe button', pop.button, { title: 'Subscribe', after: 'Subscribed' }, { a: '#dc3c3d', h: 300, sound: 'click-01', y: 0.75, ask: [['title', 'Button'], ['after', 'After the click']] }),
    PP('Follow button', pop.button, { title: 'Follow', after: 'Following' }, { h: 300, sound: 'click-01', y: 0.75, ask: [['title', 'Button'], ['after', 'After the click']] }),
    PP('Likes', pop.like, { to: '24,500' }, { w: 700, h: 640, a: '#ff2d55', b: '#ffffff', ask: [['to', 'Number of likes']] }),
    PP('Phone notification', pop.note, { title: 'New order', sub: 'You received Rs. 4,500' }, { y: 0.16, a: '#0aac23', ask: [['title', 'Title'], ['sub', 'Message']] }),
    PP('Chat messages', pop.chat, { data: 'Hey, did you see this?\n> See what?\nWatch till the end\n> Okay!' }, { h: 780, dur: 5, ask: [['data', 'One per line, start your own with >', 'area']] }),
    PP('Search bar', pop.search, { title: 'how to edit like a pro' }, { ask: [['title', 'Search text']] }),
    PP('Price tag', pop.price, { from: 'Rs. 2,000', to: 'Rs. 999' }, { w: 600, h: 520, a: '#ffd23f', ask: [['from', 'Old price'], ['to', 'New price']] }),
    PP('Sale burst', pop.burst, { title: '50%', sub: 'OFF TODAY' }, { w: 640, h: 640, a: '#dc3c3d', ask: [['title', 'Big text'], ['sub', 'Small text']] }),
    PP('Checklist', pop.list, { title: 'What you get', data: 'Lifetime access\nWeekly live class\nCertificate' }, { h: 700, card: true, dur: 5, a: '#0aac23', ask: [['title', 'Title'], ['data', 'One per line', 'area']] }),
    PP('Steps', pop.steps, { data: 'Sign up\nPick a course\nStart learning' }, { h: 340, card: true, dur: 4, ask: [['data', 'One per line', 'area']] }),
    PP('Poll', pop.poll, { title: 'Which one?', data: 'Tea 64\nCoffee 36' }, { h: 460, card: true, ask: [['title', 'Question'], ['data', 'One per line: answer and number', 'area']] }),
    PP('Map pin', pop.pin, { title: 'Kathmandu' }, { w: 800, h: 560, a: '#dc3c3d', ask: [['title', 'Place']] }),
    PP('Music player', pop.music, { title: 'Song name', sub: 'Artist' }, { h: 260, ask: [['title', 'Song'], ['sub', 'Artist']] }),
  ];
  const start = i => ({ len: i.dur, size: i.size || 1, x: i.x || 0.5, y: i.y || 0.5, a: i.a, b: i.b, font: i.font || 'poppins', card: !!i.card, v: Object.assign({}, i.v) });
  // ---------- pictures ----------
  // need() gives something that takes a moment to load, or null until it is there. The preview keeps drawing, so it turns up by itself;
  // before a clip is written, settle() draws the moments given to it until nothing is missing, and throws if something cannot be opened.
  // shortcut: what was loaded stays until the panel closes, let go of the oldest if people work through hundreds in one go
  const got = new Map(), coming = new Set(); let strict = false;
  function need(key, load) {
    const v = got.get(key); if (v instanceof Error) { if (strict) throw v; return null; } if (v !== undefined) return v; got.set(key, null);
    const p = load().catch(e => e instanceof Error ? e : new Error('A picture could not be opened.')).then(x => { got.set(key, x); coming.delete(p); if (api.changed) api.changed(); }); coming.add(p); return null;
  }
  async function settle(paint) { for (let i = 0; i < 6; i++) { strict = true; try { paint(); } finally { strict = false; } if (!coming.size) return; await Promise.all(coming); } }
  // A picture that fills a box with round corners. far: 1 fills it exactly, more zooms in; x and y: which part stays in view
  function cover(c, pic, x, y, w, h, r = 0, { far = 1, fx = 0.5, fy = 0.5 } = {}) {
    if (!pic || w <= 0 || h <= 0) return; const g = c.g, k = Math.max(w / pic.width, h / pic.height) * far, pw = pic.width * k, ph = pic.height * k; g.save(); rr(g, x, y, w, h, r); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(pic, x + (w - pw) * fx, y + (h - ph) * fy, pw, ph); g.restore();
  }
  // The user's photo or video for one slot, or the sample picture until one is chosen. The panel says where pictures come from
  const samples = {};
  function photo(c, key, n = 0) {
    const file = c.v[key]; if (file) { const p = api.picture && api.picture(file); if (p) return p; }
    if (!samples[n]) { const s = samples[n] = document.createElement('canvas'); s.width = 720; s.height = 900; root.Scenes.show(s.getContext('2d'), 720, 900, {}, n % 2); } return samples[n];
  }

  // Where nobody has moved it, a graphic stays inside the frame: one that sits low in a tall video would be cut off in a wide one
  const spot = (p, usual, size, all) => p === (usual || 0.5) && size < all * 0.94 ? clamp(p * all, size / 2 + all * 0.03, all * 0.97 - size / 2) : p * all;
  // One frame. The canvas must be empty and see-through; everything fades out over the last quarter second.
  function draw(g, W, H, item, t, o) {
    const k = Math.min(W * 0.9 / item.w, H * 0.86 / item.h) * o.size, X = spot(o.x, item.x, item.w * k, W), Y = spot(o.y, item.y, item.h * k, H); g.clearRect(0, 0, W, H);
    g.save(); g.translate(X - item.w * k / 2, Y - item.h * k / 2); g.scale(k, k);
    item.draw({ g, W, H, X, Y, k, w: item.w, h: item.h, t, len: o.len, grow: Math.min(1.8, o.len * 0.5), v: o.v, a: o.a, b: o.b, font: o.font, card: o.card, size: o.size }); g.restore();
    const q = clamp((o.len - t) / 0.25); if (q < 1) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${q})`; g.fillRect(0, 0, W, H); g.restore(); }
  }
  const kit = { clamp, lerp, out, back, both, rand, lines, rows, format, isDev, face, txt, wide, path, scaled, stroke, curve, box, lift, ink, X, need, cover, photo, rr, clear, card, head, tag, lay, fit, title, HUES: DARK }; // for the lists in other files
  const api = { LIST, draw, start, rows, format, settle, need, kit };
  root.Graphics = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
