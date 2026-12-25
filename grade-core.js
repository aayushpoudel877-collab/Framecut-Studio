// Colour grading without any app or page: measure frames, decide a correction for each shot, add a look.
// Colours are 0 to 1 as stored in the video.
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hueOf = (r, g, b) => { const h = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI; return h < 0 ? h + 360 : h; };
  const SKIN = 22; // people of every skin tone sit close to this hue; only lightness and strength differ

  // ---------- measuring ----------
  // Feed it every frame as small RGB pictures. It keeps totals per shot, not the frames.
  function Meter(fps) {
    const shots = [], gap = Math.max(2, Math.round(fps * 0.3)), recent = [];
    let last = null, n = 0, s = null;
    const open = () => shots.push(s = { from: n, to: n, count: 0, hist: new Float64Array(256), near: {}, all: [0, 0, 0], skin: [0, 0, 0, 0], chroma: 0 });
    return {
      shots,
      add(px) {
        if (last) {
          let d = 0;
          for (let i = 0; i < px.length; i++) d += Math.abs(px[i] - last[i]);
          d /= px.length * 255;
          const usual = recent.reduce((a, b) => a + b, 0) / (recent.length || 1);
          if (d > 0.08 && d > usual * 4 && n - s.from >= gap) { open(); recent.length = 0; }
          else { recent.push(d); if (recent.length > 12) recent.shift(); }
        } else open();
        for (let i = 0; i < px.length; i += 3) {
          const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, y = luma(r, g, b), hi = Math.max(r, g, b), c = hi - Math.min(r, g, b);
          s.hist[Math.round(y * 255)]++; s.count++; s.chroma += c;
          s.all[0] += r; s.all[1] += g; s.all[2] += b;
if (y > 0.12 && y < 0.95 && c / hi < 0.5) { // sort by tint; the biggest group near grey is the walls, shirts and paper
            const k = (Math.round(Math.log(r / g) * 16) + 12) * 25 + Math.round(Math.log(b / g) * 16) + 12, q = s.near[k] = s.near[k] || [0, 0, 0, 0];
            q[0] += r * y; q[1] += g * y; q[2] += b * y; q[3] += y;
          }
          const h = hueOf(r, g, b);
          if (y > 0.05 && y < 0.92 && c / hi > 0.15 && c / hi < 0.7 && (h < 48 || h > 350)) { s.skin[0] += r; s.skin[1] += g; s.skin[2] += b; s.skin[3]++; }
        }
        last = Uint8Array.from(px); n++; s.to = n;
      },
    };
  }

  // ---------- deciding ----------
  function correction(s) {
    const at = q => { let sum = 0; for (let i = 0; i < 256; i++) { sum += s.hist[i]; if (sum >= q * s.count) return i / 255; } return 1; };
    const dark = at(0.01), mid = at(0.5), light = at(0.99);
    // White balance: make what is nearly grey fully grey. If almost nothing is, trust the average picture less.
    let grey = [0, 0, 0, 0], best = 0;
    for (const id in s.near) {
      const at = +id, sum = [0, 0, 0, 0], u = Math.floor(at / 25) - 12, v = at % 25 - 12;
      for (const d of [0, -1, 1, -25, 25, -26, 26, -24, 24]) { const q = s.near[at + d]; if (q) q.forEach((x, i) => { sum[i] += x; }); }
      const worth = sum[3] * Math.exp(-(u * u + v * v) / 45);
      if (worth > best) { best = worth; grey = sum; }
    }
    const sure = grey[3] / s.count > 0.03, m = (sure ? grey : s.all).slice(0, 3).map(v => Math.pow(Math.max(v / (sure ? grey[3] : s.count), 0.001), 2.2));
    const gains = k => { const g = m.map(v => Math.pow(clamp(luma(...m) / v, 0.45, 2.2), k)), y = luma(...g.map((v, i) => v * m[i])) / luma(...m); return g.map(v => Math.pow(v / y, 1 / 2.2)); };
    let k = sure ? 0.85 : 0.35, skinTurn = 0;
    const face = s.skin[3] / s.count > 0.03 ? s.skin.slice(0, 3).map(v => v / s.skin[3]) : null;
    const off = g => { const h = hueOf(...face.map((v, i) => v * g[i])); return (h > 180 ? h - 360 : h) - SKIN; };
    if (face) {
      const before = Math.abs(off([1, 1, 1]));
      while (k > 0.05 && Math.abs(off(gains(k))) > Math.max(14, before)) k *= 0.75; // never fix the walls by spoiling the faces
      skinTurn = clamp(-off(gains(k)) * 0.4, -8, 8);
    }
    const gain = gains(k);
    // Levels, then lift or lower the middle about halfway to a normal exposure, so a night scene stays a night scene
    const lo = Math.min(dark * 0.85, 0.2), hi = Math.max(light, 0.6), top = Math.max(light, 0.95), level = v => clamp((v - lo) / (hi - lo)) * top;
    const middle = clamp(level(mid), 0.02, 0.98);
    let gamma = clamp(Math.log(lerp(middle, 0.43, 0.55)) / Math.log(middle), 0.6, 1.3);
    if (face) { // expose for the face: never darker than it was filmed, and a face lost in shadow is lifted part of the way
      const was = luma(...face), seen = level(luma(...face.map((v, i) => v * gain[i]))), want = Math.max(was, Math.min(lerp(was, 0.4, 0.6), 0.36)) + 0.02;
      while (gamma > 0.5 && Math.pow(seen, gamma) < want) gamma -= 0.02;
    }
    let mean = 0, sq = 0;
    for (let i = 0; i < 256; i++) { const v = Math.pow(level(i / 255), gamma); mean += v * s.hist[i]; sq += v * v * s.hist[i]; }
    mean /= s.count;
    const spread = Math.sqrt(Math.max(0, sq / s.count - mean * mean));
    return { gain, lo, hi, top, gamma, curve: (0.08 + clamp((0.24 - spread) * 2.5, 0, 0.35)) * clamp((gamma - 0.45) / 0.5), sat: clamp(Math.sqrt(0.24 / Math.max(s.chroma / s.count / (hi - lo), 0.02)), 0.88, 1.22), skinTurn, note: note(gain, gamma, hi - lo) };
  }
  function note(gain, gamma, range) {
    const n = [], warm = gain[0] / gain[2];
    if (warm > 1.04) n.push('warmed up a blue tint'); else if (warm < 0.96) n.push('cooled an orange tint');
    if (gain[1] / Math.sqrt(gain[0] * gain[2]) < 0.97) n.push('removed a green tint');
    if (gamma < 0.93) n.push('brightened'); else if (gamma > 1.07) n.push('darkened');
    if (range < 0.8) n.push('added contrast');
    return n.length ? n.join(', ') : 'already good, small touch-ups';
  }

  // ---------- looks ----------
  const sat = (c, k) => { const y = luma(...c); return c.map(v => y + (v - y) * k); };
  const curve = (c, k) => c.map(v => { v = clamp(v); return v - k * Math.sin(2 * Math.PI * v) / (2 * Math.PI); });
  const fade = (c, lo, hi) => c.map(v => lo + v * (hi - lo));
  const bend = (c, g) => c.map(v => Math.pow(clamp(v), g));
  // Tint the shadows and the highlights separately
  const tone = (c, shadow, light) => { const y = clamp(luma(...c)), a = (1 - y) * (1 - y) * smooth(0, 0.12, y), b = y * y * (1 - smooth(0.9, 1, y) * 0.6); return c.map((v, i) => v + shadow[i] * a + light[i] * b); };
  const LOOKS = [
    ['Natural', c => c],
    ['Teal and orange', c => sat(tone(curve(c, 0.25), [-0.07, 0.015, 0.07], [0.07, 0.02, -0.07]), 1.08)],
    ['Golden hour', c => tone(sat(c, 1.08), [0.03, 0, -0.03], [0.09, 0.035, -0.1])],
    ['Cool blue', c => tone(sat(curve(c, 0.15), 0.9), [-0.05, 0, 0.07], [-0.03, 0.005, 0.04])],
    ['Moody', c => fade(sat(tone(bend(curve(c, 0.3), 1.22), [-0.03, 0.01, 0.03], [0.03, 0.01, -0.03]), 0.78), 0.015, 0.95)],
    ['Bright and airy', c => fade(tone(sat(bend(c, 0.78), 0.92), [0.01, 0.01, 0.02], [0.02, 0.01, 0]), 0.03, 1)],
    ['Vivid', c => sat(curve(c, 0.3), 1.35)],
    ['Vintage film', c => fade(tone(sat(c, 0.75), [0.03, 0.02, -0.03], [0.05, 0.03, -0.08]), 0.06, 0.94)],
    ['Faded', c => fade(tone(sat(c, 0.7), [0, 0.02, 0.05], [0.02, 0.01, -0.02]), 0.1, 0.93)],
    ['Bleach bypass', c => sat(curve(c, 0.6), 0.45)],
    ['Soft wedding', c => fade(tone(sat(bend(c, 0.88), 0.88), [0.03, 0.01, 0.02], [0.04, 0.02, 0]), 0.03, 0.99)],
    ['Sunset', c => tone(sat(curve(c, 0.2), 1.1), [0.05, -0.02, 0.07], [0.1, 0.01, -0.09])],
    ['Night', c => tone(sat(bend(c, 1.45), 0.7), [-0.03, 0, 0.09], [-0.07, -0.01, 0.07])],
    ['Black and white', c => sat(curve(c, 0.35), 0)],
  ].map(([name, fn]) => ({ name, fn }));

  // One shot's correction plus the look: a function from colour to colour
  function grader(p, look, strength) {
    return (r, g, b) => {
      let c = [r, g, b].map((v, i) => Math.pow(clamp((v * p.gain[i] - p.lo) / (p.hi - p.lo)) * p.top, p.gamma));
      c = curve(c, p.curve);
      const hi = Math.max(...c), chroma = hi - Math.min(...c), s = hi ? chroma / hi : 0;
      c = sat(c, lerp(p.sat, Math.min(p.sat, 1), smooth(0.5, 0.9, s))); // colours that are already strong stay as they are
      if (p.skinTurn && chroma) {
        let h = hueOf(...c); if (h > 180) h -= 360;
        const on = smooth(-14, 2, h) * (1 - smooth(40, 54, h)) * smooth(0.08, 0.2, s) * (1 - smooth(0.65, 0.85, s));
        if (on) { // turn the hue about the grey line; brightness is kept
          const a = p.skinTurn * on * Math.PI / 180, cos = Math.cos(a), t = (1 - cos) / 3, q = Math.sin(a) / Math.sqrt(3), [x, y, z] = c, l = luma(x, y, z);
          c = [(cos + t) * x + (t - q) * y + (t + q) * z, (t + q) * x + (cos + t) * y + (t - q) * z, (t - q) * x + (t + q) * y + (cos + t) * z];
          const fix = l - luma(...c); c = c.map(v => v + fix);
        }
      }
      const out = look.fn(c);
      return c.map((v, i) => clamp(lerp(v, out[i], strength)));
    };
  }
  function cube(fn, n = 33) {
    const rows = [`LUT_3D_SIZE ${n}`];
    for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) rows.push(fn(r / (n - 1), g / (n - 1), b / (n - 1)).map(v => v.toFixed(5)).join(' '));
    return rows.join('\n') + '\n';
  }

  const api = { Meter, correction, grader, cube, LOOKS, luma, hueOf };
  root.Grade = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
