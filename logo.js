// Caption colours from a logo. Finds the logo's colours, then decides which word gets a gradient, a plain colour or a stroke.
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // OKLab: equal steps look equally far apart, so "lighter" and "another colour" mean what the eye sees
  const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4), gam = v => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  function lab(c) {
    const [r, g, b] = c.map(v => lin(v / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function hex([L, A, B]) { // a colour no screen can show loses strength, not lightness
    for (let k = 1; ; k -= 0.04) {
      const a = A * Math.max(k, 0), b = B * Math.max(k, 0), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      const c = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (k <= 0 || c.every(v => v > -0.002 && v < 1.002)) return '#' + c.map(v => Math.round(255 * gam(clamp(v))).toString(16).padStart(2, '0')).join('');
    }
  }
  const strong = c => Math.hypot(c[1], c[2]), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const turn = (a, b) => { const d = Math.abs(Math.atan2(a[2], a[1]) - Math.atan2(b[2], b[1])) * 180 / Math.PI; return Math.min(d, 360 - d); };
  const light = (h, L, most = 1) => { const c = lab(rgb(h)); return hex([clamp(c[0], L, most), c[1], c[2]]); };
  const shine = h => rgb(h).reduce((s, v, i) => s + lin(v / 255) * [0.2126, 0.7152, 0.0722][i], 0), contrast = (a, b) => { const [x, y] = [shine(a), shine(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const GREY = 0.045; // weaker colours than this look grey

  // data: RGBA pixels, w by h. Returns { main, second, edge, own, mono, colours }
  function read(data, w, h) {
    const n = w * h, bins = {}, px = i => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], key = c => c.map(v => v >> 4).join(); let clear = 0, ground = null;
    for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 128) clear++;
    if (clear < n * 0.02) { // no see-through part: a white, grey or black edge is the paper, a coloured one belongs to the logo
      const edge = {}; for (let i = 0; i < n; i++) { const x = i % w, y = (i - x) / w; if (!x || !y || x === w - 1 || y === h - 1) { const k = key(px(i)); (edge[k] = edge[k] || []).push(i); } }
      const most = Object.values(edge).sort((a, b) => b.length - a.length)[0], c = [0, 1, 2].map(k => most.reduce((s, i) => s + data[i * 4 + k], 0) / most.length); if (most.length > w + h - 2 && strong(lab(c)) < GREY) ground = c;
    }
    let all = 0;
    for (let i = 0; i < n; i++) { const c = px(i); if (data[i * 4 + 3] < 128 || (ground && Math.hypot(c[0] - ground[0], c[1] - ground[1], c[2] - ground[2]) < 45)) continue; const k = key(c), b = bins[k] = bins[k] || { n: 0, c: [0, 0, 0] }; b.n++; c.forEach((v, j) => { b.c[j] += v; }); all++; }
    const list = Object.values(bins).map(b => ({ n: b.n / all, c: lab(b.c.map(v => v / b.n)) })); let hubs = [];
    if (list.length) hubs.push(list.reduce((a, b) => b.n > a.n ? b : a).c);
    while (hubs.length && hubs.length < Math.min(7, list.length)) hubs.push(list.reduce((a, b) => { const d = Math.sqrt(b.n) * Math.min(...hubs.map(q => far(q, b.c))); return d > a.d ? { d, c: b.c } : a; }, { d: -1 }).c);
    for (let r = 0; r < 12; r++) { const sum = hubs.map(() => [0, 0, 0, 0]); list.forEach(b => { let k = 0; hubs.forEach((q, i) => { if (far(q, b.c) < far(hubs[k], b.c)) k = i; }); sum[k][3] += b.n; b.c.forEach((v, j) => { sum[k][j] += v * b.n; }); }); hubs = hubs.map((q, i) => sum[i][3] ? Object.assign(sum[i].slice(0, 3).map(v => v / sum[i][3]), { n: sum[i][3] }) : Object.assign(q, { n: 0 })); }
    hubs = hubs.filter(q => q.n > 0.015).sort((a, b) => Math.sqrt(b.n) * (0.02 + strong(b)) - Math.sqrt(a.n) * (0.02 + strong(a))).filter((q, i, l) => !l.slice(0, i).some(p => far(p, q) < 0.075));
    const vivid = hubs.filter(q => strong(q) > GREY), colours = hubs.map(hex);
    if (!vivid.length) return { main: '#ffffff', second: '#aeb4bd', edge: '#111111', own: false, mono: true, colours };
    // A logo with its own gradient has many pixels part of the way between its two ends, in many slightly different colours
    let [a, b] = [vivid[0], vivid.slice(1).find(q => turn(q, vivid[0]) > 22 || Math.abs(q[0] - vivid[0][0]) > 0.2)], own = false;
    vivid.forEach(p => vivid.forEach(q => { const D = far(p, q); if (p.n < 0.05 || q.n < 0.05 || D < 0.12 || (own && D <= far(a, b))) return; const mid = list.filter(x => { const u = x.c.reduce((t, v, i) => t + (v - p[i]) * (q[i] - p[i]), 0) / D / D; return u > 0.25 && u < 0.75 && strong(x.c) > GREY; }).map(x => x.n), all = mid.reduce((s, v) => s + v, 0); if (all > 0.14 && Math.max(...mid) < all * 0.4) { own = true; [a, b] = p[0] >= q[0] ? [p, q] : [q, p]; } }));
    const main = hex(a), second = b ? hex(b) : hex([clamp(a[0] + (a[0] > 0.72 ? -0.2 : 0.2), 0.3, 0.95), a[1] * 0.8, a[2] * 0.8]);
    return { main, second, edge: a[0] < 0.7 ? hex([Math.min(a[0], 0.5), a[1], a[2]]) : hex([0.24, a[1] * 0.4, a[2] * 0.4]), own, mono: false, colours };
  }

  const mixes = (p, m, s) => p.own || p.mono || turn(m, s) < 75; // colours further apart, like red and green, turn to mud halfway
  // The logo's colours as caption paints. Letters are kept light enough to read over a video; a dark logo colour becomes the stroke.
  function paints(p) {
    const m = lab(rgb(p.main)), s = lab(rgb(p.second)), near = mixes(p, m, s);
    const top = near ? light(p.main, 0.7) : light(p.main, Math.min(0.94, Math.max(m[0], 0.66) + 0.18)), low = near ? light(p.second, 0.62) : light(p.main, 0.64), plain = light(p.main, 0.7);
    const paper = contrast('#ffffff', p.edge) >= 3 ? (m[0] >= 0.7 ? p.main : '#ffffff') : light(p.main, 0, 0.45);
    return { blend: { fill: [top, low], across: true }, plain: { fill: [plain, plain] }, second: { fill: [light(p.second, 0.74), light(p.second, 0.74)] }, edge: { fill: [paper, paper], edge: p.edge, lit: plain }, firm: { edge: hex([0.2, m[1] * 0.25, m[2] * 0.25]) }, box: onBox(p) };
  }

  // Letters on a coloured box, and the box's second colour when the letters can be read on both
  function onBox(p) {
    const ink = contrast('#ffffff', p.main) >= 2.3 ? '#ffffff' : '#111111';
    return { ink, to: contrast(ink, p.second) >= 2.3 && mixes(p, lab(rgb(p.main)), lab(rgb(p.second))) ? p.second : '' };
  }

  const letters = t => [...t.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '')].length;
  // What each word of each caption gets: blend, plain, second, edge, firm (a neutral word on a hard picture) or '' (neutral).
  // p.under: how light and how busy the picture is, for eight bands from top to bottom, every half second.
  function roles(caps, p, y = 0.7) {
    const was = [], used = { edge: 0, plain: 0, blend: 0 };
    return caps.map(c => {
      const row = p.under && p.under[Math.min(p.under.length - 1, Math.max(0, Math.round((c.start + c.end))))], band = Math.min(7, Math.floor(clamp(y) * 8)), hard = !!row && (row[band] > 0.62 || row[band + 8] > 0.21);
      const word = c.words[c.key].t, size = letters(word), auto = !p.use;
      let kind = p.use || (hard ? 'edge' : /[\d०-९]/.test(word) || (/^[A-Z]/.test(word) && c.key) ? 'plain' : /[!?]$/.test(word) || size <= 4 ? 'edge' : 'blend');
      if (auto && !hard && was[0] === kind && was[1] === kind) kind = Object.keys(used).filter(k => k !== kind).sort((a, b) => used[a] - used[b])[0]; // never three the same in a row
      was.unshift(kind); used[kind]++;
      let also = -1; if (c.words.length > 3) c.words.forEach((w, i) => { const n = letters(w.t) + (/[\d०-९]/.test(w.t) ? 9 : 0); if (Math.abs(i - c.key) > 1 && n > 5 && (also < 0 || n > letters(c.words[also].t))) also = i; });
      return c.words.map((w, i) => w.look !== undefined ? w.look : i === c.key ? kind : i === also && !hard ? 'second' : hard ? 'firm' : '');
    });
  }

  // A logo colour in the place of a style's own colour. It stays about as light as that one was, so what is written on it or in it can still be read.
  function fit(old, logo) { const L = lab(rgb(old))[0]; return light(logo, Math.max(L - 0.18, L < 0.66 ? 0 : 0.62), L < 0.66 ? Math.max(L, 0.62) : Math.min(1, Math.max(0.9, L + 0.14))); }
  const grey = h => strong(lab(rgb(h))) < GREY;
  function wear(look, p) { // a style in the logo's colours
    const third = p.colours.find(h => !grey(h) && [p.main, p.second].every(q => far(lab(rgb(h)), lab(rgb(q))) > 0.12)) || p.second, L = lab(rgb(look.card))[0], own = {};
    own.a = fit(look.a, p.main); if (look.turn !== 'mood') own.b = fit(look.b, p.second); // in a mood style the second colour is the red of a warning
    if (look.c) own.c = fit(look.c, third); if (!grey(look.ink)) own.ink = fit(look.ink, p.main); if (L < 0.5) own.card = light(p.main, L, L + 0.03);
    const lit = light(p.main, 0.7), plain = f => /^#f{6}$/i.test(f) || (f === 'ink' && grey(look.ink)); // a big word that is white in the style takes the logo's colour too
    const mud = !p.mono && !mixes(p, lab(rgb(p.main)), lab(rgb(p.second))), both = l => mud && [/^a/, /^b/].every(x => l.fill.some(f => x.test(f))); // red into blue goes grey halfway, so such a word gets one colour
    ['chest', 'behind', 'roll', 'full'].forEach(k => { const v = look[k]; if (!v) return; const line = l => both(l) ? Object.assign({}, l, { fill: l.fill.map(() => l.fill.find(f => /^a/.test(f))) }) : k !== 'full' && l.of === 'key' && !l.box && l.fill.every(plain) ? Object.assign({}, l, { fill: [lit, lit] }) : l; own[k] = k === 'chest' ? v.map(w => w.map(line)) : v.lines ? Object.assign({}, v, { lines: v.lines.map(line) }) : v.map(line); });
    return own;
  }
  const dye = (e, p) => { const own = {}; [['a', p.main], ['b', p.second]].forEach(([k, h]) => { if (/^#[0-9a-f]{6}$/i.test(e[k] || '') && !grey(e[k])) own[k] = fit(e[k], h); }); return own; }; // a flash or a light leak; white ones stay white

  function load(file) { // browser only
    return new Promise((ok, no) => {
      const i = new Image(); i.onerror = () => no(new Error('This logo could not be read: ' + file));
      i.onload = () => { const k = 180 / Math.max(i.width || 300, i.height || 300), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round((i.width || 300) * k)); c.height = Math.max(1, Math.round((i.height || 300) * k)); g.drawImage(i, 0, 0, c.width, c.height); ok(read(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)); };
      i.src = 'file:///' + encodeURI(file.replace(/\\/g, '/')).replace(/[#?]/g, encodeURIComponent);
    });
  }

  const api = { read, paints, roles, load, contrast, light, wear, dye };
  root.Logo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
