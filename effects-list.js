// Effects that start at the playhead. Three kinds:
//   cover(c): drawn over the footage. c: { g, W, H, t seconds, len, p 0..1, k fades in and out, s strength, a, b colours }
//   move(t, len, s): moves the footage, same numbers as in transitions.js
//   app: the editing app's own effect. look: a canvas filter that imitates it in the preview
(function (root) {
  const { clamp, rand, lerp, wash, blob, rgba, leak, shape, snow, peak, out, both } = (typeof require === 'function' && typeof window === 'undefined' ? require('./transitions.js') : root.Transitions).draw;
  const TAU = Math.PI * 2, frac = v => v - Math.floor(v);
  const mod = (v, n) => ((v % n) + n) % n;
  // Eases a movement in and out, so the footage starts and ends exactly where it was
  const env = (t, len, i = 0.15, o = 0.25) => clamp(Math.min(t / Math.min(i, len / 3), (len - t) / Math.min(o, len / 3)));
  const wander = (t, seed) => Math.sin(t * 1.3 + seed) * 0.5 + Math.sin(t * 2.1 + seed * 2.7) * 0.3 + Math.sin(t * 3.7 + seed * 5.1) * 0.2;
  const step = (t, rate, seed) => rand(Math.floor(t * rate) + seed) * 2 - 1;

  function vignette(c, color, a, inner) {
    const g = c.g.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(inner, rgba(color, 0)); g.addColorStop(1, rgba(color, clamp(a)));
    c.g.save(); c.g.translate(c.W / 2, c.H / 2); c.g.scale(c.W * 0.72, c.H * 0.72); c.g.fillStyle = g; c.g.fillRect(-1, -1, 2, 2); c.g.restore();
  }
  // n things drifting through the frame for ever: draw(x, y, size 0..1, i)
  function drift(c, n, vx, vy, sway, draw) {
    for (let i = 0; i < n; i++) {
      const z = 0.35 + rand(i + 0.5) * 0.65;
      const x = mod(rand(i) * 1.2 + (vx * c.t * z) / 1 + Math.sin(c.t * 1.5 + i) * sway, 1.2) - 0.1, y = mod(rand(i + 300) * 1.2 + vy * c.t * z, 1.2) - 0.1;
      draw(x * c.W, y * c.H, z, i);
    }
  }
  const u = c => Math.min(c.W, c.H) / 1080;
  function scan(c, a) { const h = Math.max(2, 6 * u(c)); c.g.fillStyle = `rgba(0,0,0,${a})`; for (let y = 0; y < c.H; y += h) c.g.fillRect(0, y, c.W, h / 2); }

  const O = (name, cat, dur, sound, cover, a, b) => ({ name, cat, dur, sound, cover, a, b });
  const M = (name, dur, sound, move) => ({ name, cat: 'Movement', dur, sound, move });
  // One clip, logo or picture, not the whole frame. In: ends at rest. Out: ends gone, and stays gone.
  const C = (cat, name, dur, sound, f) => ({ name, cat, dur, sound, free: true, move: (t, len, s) => f(clamp(t / len), t, s, env(t, len)) });
  const spring = p => 1 - Math.exp(-6 * p) * Math.cos(p * 13) * (1 - p), tiny = v => Math.max(0.001, v), gone = p => p * p * p;
  const A = (name, look, app) => ({ name, cat: 'App effects', dur: 2, sound: '', look, app });

  const EFFECTS = [
    O('White flash', 'Flash', 0.4, 'click-01', c => wash(c, c.a, c.s * (1 - out(c.p))), '#ffffff'),
    O('Soft flash', 'Flash', 0.7, 'whoosh-07', c => wash(c, c.a, c.s * both(peak(c.p))), '#fff3dc'),
    O('Double flash', 'Flash', 0.5, 'click-09', c => wash(c, c.a, c.s * (c.p < 0.3 ? 1 - c.p / 0.3 : c.p < 0.42 ? 0 : 1 - out((c.p - 0.42) / 0.58))), '#ffffff'),
    O('Strobe', 'Flash', 1, 'glitch-04', c => { if (Math.floor(c.t * 12) % 2 === 0) wash(c, c.a, c.s * 0.9); }, '#ffffff'),
    O('Colour strobe', 'Flash', 1, 'impact-05', c => wash(c, Math.floor(c.t * 8) % 2 ? c.a : c.b, c.s * 0.55), '#ff1f6d', '#1f6dff'),
    O('Beat colour', 'Flash', 2, '', c => wash(c, c.a, c.s * 0.6 * Math.pow(1 - frac(c.t * 2), 2) * c.k), '#ff3b1f'),
    O('Lightning', 'Flash', 1.2, 'impact-10', c => {
      const f = [0, 0.09, 0.35, 0.44].some(s => c.t >= s && c.t < s + 0.06) ? 1 : 0; wash(c, '#dfe9ff', c.s * Math.max(f * 0.75, 0.25 * (1 - out(c.p))));
      if (!f) return;
      const n = c.t < 0.3 ? 1 : 2; let x = c.W * (0.3 + rand(n) * 0.4); c.g.strokeStyle = '#ffffff'; c.g.lineJoin = 'round'; c.g.shadowColor = '#7fa8ff'; c.g.shadowBlur = 50 * u(c); c.g.lineWidth = 9 * u(c);
      c.g.beginPath(); c.g.moveTo(x, 0); for (let i = 1; i < 15; i++) { x += (rand(i * 3 + n * 40) - 0.5) * c.W * 0.2; c.g.lineTo(x, (i / 20) * c.H); } c.g.stroke(); c.g.shadowBlur = 0;
    }),
    O('Paparazzi', 'Flash', 1.5, 'camera-02', c => { for (let i = 0; i < 9; i++) { const q = (c.t - i * c.len / 10) / 0.22; if (q > 0 && q < 1) { blob(c, rand(i + 3) * c.W, rand(i + 13) * c.H, c.W * 0.8, '#ffffff', c.s * (1 - q)); wash(c, '#ffffff', c.s * 0.25 * (1 - q)); } } }),

    M('Shake', 0.6, 'impact-05', (t, len, s) => { const e = env(t, len, 0.02, len) * s; return { x: step(t, 24, 1) * 0.03 * e, y: step(t, 24, 50) * 0.03 * e, r: step(t, 24, 90) * 1.5 * e }; }),
    M('Earthquake', 1.5, 'impact-10', (t, len, s) => { const e = env(t, len) * s; return { x: step(t, 30, 1) * 0.055 * e, y: step(t, 30, 50) * 0.04 * e, r: step(t, 30, 90) * 3 * e, b: 0.003 * e }; }),
    M('Handheld', 4, '', (t, len, s) => { const e = env(t, len, 0.6, 0.6) * s; return { x: wander(t, 1) * 0.02 * e, y: wander(t, 9) * 0.015 * e, r: wander(t * 0.8, 4) * 1.2 * e, s: 1 + 0.05 * e }; }),
    M('Punch in', 0.6, 'impact-06', (t, len, s) => ({ s: 1 + 0.35 * s * (1 - out(t / len)) })),
    M('Beat zoom', 2, 'impact-08', (t, len, s) => ({ s: 1 + 0.16 * s * Math.pow(1 - frac(t * 2), 2) * env(t, len, 0.01) })),
    M('Heartbeat', 1.6, 'cinematic-11', (t, len, s) => { const q = frac(t / 0.8); return { s: 1 + 0.12 * s * (Math.max(0, Math.sin(clamp(q / 0.22) * Math.PI)) + 0.7 * Math.max(0, Math.sin(clamp((q - 0.26) / 0.22) * Math.PI))) }; }),
    M('Slow push in', 4, '', (t, len, s) => ({ s: 1 + 0.25 * s * (t / len) })),
    M('Slow pull out', 4, '', (t, len, s) => ({ s: 1 + 0.25 * s * (1 - t / len) })),
    M('Fast zoom and back', 0.8, 'whoosh-08', (t, len, s) => { const k = peak(t / len, 0.3); return { s: 1 + 0.9 * s * both(k), b: k > 0 && k < 1 ? 0.012 * s : 0 }; }),
    M('Swing', 2, 'whoosh-03', (t, len, s) => ({ r: Math.sin(t * TAU) * 8 * s * (1 - t / len) })),
    M('Drunk', 4, '', (t, len, s) => { const e = env(t, len, 0.8, 0.8) * s; return { x: Math.sin(t * 1.7) * 0.03 * e, r: Math.sin(t * 1.1) * 5 * e, s: 1 + (0.1 + Math.sin(t * 1.9) * 0.05) * e, b: (0.5 + 0.5 * Math.sin(t * 2.3)) * 0.008 * e }; }),
    M('Focus pull', 1, 'whoosh-07', (t, len, s) => ({ b: 0.05 * s * (1 - out(t / len)), s: 1 + 0.08 * (1 - out(t / len)) })),

    O('Warm light leak', 'Light', 3, '', c => { const q = Math.sin(c.t * 1.1) * 0.5 + 0.5; blob(c, c.W * lerp(-0.1, 0.3, q), c.H * 0.2, c.H * 0.55, '#ff6a00', 0.8 * c.s * c.k); blob(c, c.W * lerp(1.1, 0.8, q), c.H * lerp(0.9, 0.6, q), c.H * 0.45, '#ff2d55', 0.6 * c.s * c.k); }),
    O('Rainbow leak', 'Light', 3, '', c => ['#ff2d55', '#ffb020', '#2de0a5', '#2a8cff', '#a24bff'].forEach((k, i) => blob(c, c.W * (0.5 + 0.7 * Math.cos(c.t * 0.7 + i * 1.25)), c.H * (0.5 + 0.55 * Math.sin(c.t * 0.7 + i * 1.25)), c.H * 0.32, k, 0.55 * c.s * c.k))),
    O('Sun rays', 'Light', 3, '', c => {
      c.g.save(); c.g.translate(c.W * 0.95, -c.H * 0.05);
      for (let i = 0; i < 9; i++) { const a = 1.7 + i * 0.16 + Math.sin(c.t * 0.5 + i) * 0.03, w = 0.03 + rand(i) * 0.05, R = Math.hypot(c.W, c.H) * 1.2, g = c.g.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, rgba(c.a, 0.6 * c.s * c.k)); g.addColorStop(1, rgba(c.a, 0)); c.g.fillStyle = g; c.g.beginPath(); c.g.moveTo(0, 0); c.g.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R); c.g.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R); c.g.fill(); }
      c.g.restore();
    }, '#ffe2a0'),
    O('Bokeh', 'Light', 4, '', c => drift(c, 26, 0.02, -0.05, 0.02, (x, y, z, i) => { const r = z * 90 * u(c), a = (0.18 + 0.25 * Math.abs(Math.sin(c.t + i))) * c.s * c.k; c.g.fillStyle = rgba(i % 3 ? c.a : c.b, a); c.g.strokeStyle = rgba(i % 3 ? c.a : c.b, a * 1.4); c.g.lineWidth = 3 * u(c); c.g.beginPath(); c.g.arc(x, y, r, 0, TAU); c.g.fill(); c.g.stroke(); }), '#ffc46b', '#ff7ab8'),
    O('Edge glow', 'Light', 3, '', c => vignette(c, c.a, (0.65 + 0.3 * Math.sin(c.t * 5)) * c.s * c.k, 0.55), '#7a4dff'),
    O('Police lights', 'Light', 3, '', c => { const on = Math.floor(c.t * 6) % 2; blob(c, on ? 0 : c.W, c.H * 0.4, c.H * 0.6, on ? '#ff1030' : '#1040ff', 0.8 * c.s * c.k); }),

    O('Film grain', 'Film and retro', 3, '', c => snow(c, 0.13 * c.s, Math.max(1, 3 * u(c)))),
    O('Old film', 'Film and retro', 3, '', c => {
      const f = Math.floor(c.t * 16), { g, W, H } = c;
      wash(c, '#8a5a20', 0.22 * c.s); snow(c, 0.1 * c.s, 4 * u(c)); wash(c, '#000000', rand(f) * 0.12 * c.s); vignette(c, '#000000', 0.85 * c.s, 0.5);
      g.strokeStyle = rgba('#fff6e0', 0.5 * c.s); g.lineWidth = 2 * u(c);
      for (let i = 0; i < 3; i++) if (rand(f + i * 9) > 0.45) { const x = rand(Math.floor(f / 6) + i * 5) * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6 * u(c), H); g.stroke(); }
      g.fillStyle = rgba('#1a1208', 0.8 * c.s); for (let i = 0; i < 7; i++) if (rand(f * 3 + i) > 0.5) { g.beginPath(); g.ellipse(rand(f + i * 21) * W, rand(f + i * 31) * H, (3 + rand(i + f) * 9) * u(c), 4 * u(c), rand(i) * 3, 0, TAU); g.fill(); }
    }),
    O('VHS', 'Film and retro', 3, 'glitch-02', c => {
      scan(c, 0.16 * c.s); wash(c, '#2040c0', 0.07 * c.s);
      const y = mod(c.t * 0.35, 1.3) * c.H - c.H * 0.15, h = c.H * 0.07; c.g.fillStyle = rgba('#ffffff', 0.16 * c.s); c.g.fillRect(0, y, c.W, h);
      const f = Math.floor(c.t * 24); for (let i = 0; i < 40; i++) { c.g.fillStyle = rgba(i % 4 ? '#ffffff' : '#ff3a8c', 0.7 * c.s); c.g.fillRect(rand(i + f) * c.W, (i < 26 ? c.H * 0.965 + rand(i * 2 + f) * c.H * 0.035 : y + rand(i * 2 + f) * h), rand(i + f * 2) * c.W * 0.16, 3 * u(c)); }
    }),
    O('Old TV', 'Film and retro', 3, 'glitch-04', c => { scan(c, 0.32 * c.s); snow(c, 0.08 * c.s, 4 * u(c)); vignette(c, '#000000', c.s, 0.6); wash(c, '#a8ffd0', 0.05 * c.s * (0.5 + rand(Math.floor(c.t * 20)))); }),
    O('Glitch hits', 'Film and retro', 1.5, 'glitch-05', c => {
      const f = Math.floor(c.t * 18), cols = ['#00f0ff', '#ff0055', '#ffffff', '#101014'];
      if (rand(Math.floor(c.t * 5) + 2) < 0.4) return;
      for (let i = 0; i < 16; i++) { c.g.fillStyle = rgba(cols[Math.floor(rand(i + f * 3) * 4)], 0.8 * c.s); c.g.fillRect((rand(i + f) * 1.2 - 0.2) * c.W, rand(i * 3 + f) * c.H, (0.1 + rand(i + f * 7) * 0.6) * c.W, (0.004 + rand(i + f * 5) * 0.025) * c.H); }
    }),
    O('Dust', 'Film and retro', 4, '', c => drift(c, 60, 0.03, -0.02, 0.03, (x, y, z, i) => { c.g.fillStyle = rgba('#fff6e0', (0.2 + 0.5 * Math.abs(Math.sin(c.t * 2 + i))) * c.s * c.k); c.g.beginPath(); c.g.arc(x, y, z * 4.5 * u(c), 0, TAU); c.g.fill(); })),

    O('Snow', 'Weather and particles', 4, '', c => drift(c, 130, 0.03, 0.22, 0.025, (x, y, z) => { c.g.fillStyle = rgba('#ffffff', 0.85 * z * c.s * c.k); c.g.beginPath(); c.g.arc(x, y, z * z * 13 * u(c), 0, TAU); c.g.fill(); })),
    O('Rain', 'Weather and particles', 4, '', c => { c.g.lineCap = 'round'; drift(c, 160, -0.12, 2.4, 0, (x, y, z) => { c.g.strokeStyle = rgba('#d6e6ff', 0.5 * z * c.s * c.k); c.g.lineWidth = z * 3.5 * u(c); c.g.beginPath(); c.g.moveTo(x, y); c.g.lineTo(x - 5 * u(c), y + z * 95 * u(c)); c.g.stroke(); }); }),
    O('Embers', 'Weather and particles', 4, '', c => drift(c, 70, 0.05, -0.32, 0.04, (x, y, z, i) => { const k = (0.5 + 0.5 * Math.sin(c.t * 7 + i * 3)) * c.s * c.k; blob(c, x, y, z * 26 * u(c), '#ff6a00', k); c.g.fillStyle = rgba('#ffe0a0', k); c.g.beginPath(); c.g.arc(x, y, z * 4.5 * u(c), 0, TAU); c.g.fill(); })),
    O('Fog', 'Weather and particles', 5, '', c => drift(c, 14, 0.07, 0, 0.02, (x, y, z, i) => blob(c, x, c.H * (0.55 + rand(i + 7) * 0.5), c.H * 0.3 * (0.6 + z * 0.6), '#e6ebf0', 0.34 * c.s * c.k))),
    O('Confetti', 'Weather and particles', 3, 'cartoon-07', c => { const cols = ['#ff3b6b', '#ffd23d', '#2dc8ff', '#55e07a', '#a24bff']; for (let i = 0; i < 150; i++) { const v = 0.35 + rand(i) * 0.6, x = rand(i + 9) + Math.sin(c.t * 3 + i) * 0.03, y = -0.1 - rand(i + 70) * 0.7 + c.t * v; if (y > 1.05) continue; c.g.save(); c.g.translate(x * c.W, y * c.H); c.g.rotate(c.t * 4 * (rand(i + 5) - 0.5) + i); c.g.scale(1, Math.cos(c.t * 8 + i)); c.g.globalAlpha = clamp(c.s * c.k); c.g.fillStyle = cols[i % 5]; c.g.fillRect(-13 * u(c), -7 * u(c), 26 * u(c), 14 * u(c)); c.g.restore(); } }),
    O('Hearts', 'Weather and particles', 3, 'pop-06', c => drift(c, 26, 0, -0.35, 0.03, (x, y, z, i) => { c.g.fillStyle = rgba(i % 3 ? c.a : c.b, 0.9 * c.s * c.k); c.g.beginPath(); shape(c.g, 'heart', x, y, z * 52 * u(c)); c.g.fill(); }), '#ff2d6f', '#ff9dbb'),
    O('Sparkles', 'Weather and particles', 3, 'magic-02', c => { for (let i = 0; i < 34; i++) { const q = frac(c.t * 0.8 + rand(i)), n = Math.floor(c.t * 0.8 + rand(i)), r = Math.sin(q * Math.PI) * (18 + rand(i + 4) * 46) * u(c), x = rand(i * 7 + n) * c.W, y = rand(i * 11 + n) * c.H; c.g.fillStyle = rgba(c.a, c.s * c.k); c.g.beginPath(); for (let j = 0; j < 8; j++) { const R = j % 2 ? r * 0.16 : r, a = j * TAU / 8; c.g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.g.fill(); } }, '#fff2b8'),

    O('Speed lines', 'Frames', 1, 'whoosh-08', c => { const f = Math.floor(c.t * 15), R = Math.hypot(c.W, c.H); c.g.fillStyle = rgba(c.a, 0.9 * c.s); for (let i = 0; i < 80; i++) { const a = (i + rand(i + f * 31)) / 80 * TAU, w = 0.004 + rand(i + f) * 0.016, near = R * (0.3 + rand(i + f * 9) * 0.14); c.g.beginPath(); c.g.moveTo(c.W / 2 + Math.cos(a) * near, c.H / 2 + Math.sin(a) * near); c.g.lineTo(c.W / 2 + Math.cos(a - w) * R, c.H / 2 + Math.sin(a - w) * R); c.g.lineTo(c.W / 2 + Math.cos(a + w) * R, c.H / 2 + Math.sin(a + w) * R); c.g.fill(); } }, '#ffffff'),
    O('Cinema bars', 'Frames', 4, '', c => { const h = c.H * 0.12 * c.s * out(clamp(Math.min(c.t / 0.4, (c.len - c.t) / 0.4))); c.g.fillStyle = c.a; c.g.fillRect(0, 0, c.W, h); c.g.fillRect(0, c.H - h, c.W, h); }, '#000000'),
    O('Dark edges', 'Frames', 4, '', c => vignette(c, c.a, 0.9 * c.s * c.k, 0.45), '#000000'),
    O('Camcorder', 'Frames', 4, 'ding-03', c => {
      const { g, W, H } = c, m = 60 * u(c), L = 90 * u(c), p2 = n => String(Math.floor(n)).padStart(2, '0'); g.strokeStyle = g.fillStyle = rgba('#ffffff', c.s); g.lineWidth = 5 * u(c);
      g.beginPath(); [[m, m, 1, 1], [W - m, m, -1, 1], [W - m, H - m, -1, -1], [m, H - m, 1, -1]].forEach(([x, y, a, b]) => { g.moveTo(x + L * a, y); g.lineTo(x, y); g.lineTo(x, y + L * b); }); g.stroke();
      g.font = `600 ${44 * u(c)}px Consolas, monospace`; g.textBaseline = 'middle'; g.fillText('REC', m * 2.6, m * 2.2); g.textAlign = 'right'; g.fillText(`00:00:${p2(c.t)}:${p2(frac(c.t) * 30)}`, W - m * 1.7, H - m * 2);
      if (frac(c.t) < 0.6) { g.fillStyle = rgba('#ff2020', c.s); g.beginPath(); g.arc(m * 2, m * 2.2, 15 * u(c), 0, TAU); g.fill(); }
    }),
    O('Neon frame', 'Frames', 3, '', c => { const m = 50 * u(c), f = rand(Math.floor(c.t * 14)) > 0.12 ? 1 : 0.35; c.g.globalAlpha = clamp(c.s * c.k * f); c.g.shadowColor = c.a; c.g.strokeStyle = c.a; c.g.shadowBlur = 60 * u(c); c.g.lineWidth = 14 * u(c); c.g.strokeRect(m, m, c.W - m * 2, c.H - m * 2); c.g.strokeStyle = '#ffffff'; c.g.shadowBlur = 0; c.g.lineWidth = 5 * u(c); c.g.strokeRect(m, m, c.W - m * 2, c.H - m * 2); }, '#ff2fa0'),

    A('Glow', 'brightness(1.25) blur(0.6px) saturate(1.3)', { pr: 'VR Glow', ae: 'ADBE Glo2', set: { ae: { 2: 153, 3: 60, 4: 0.8 }, pr: {} } }),
    A('Blur', 'blur(4px)', { pr: 'Gaussian Blur', ae: 'ADBE Gaussian Blur 2', set: { ae: { 1: 40, 3: 1 }, pr: { 0: 40, 2: true } } }),
    A('Black and white', 'grayscale(1)', { pr: 'Black & White', ae: 'ADBE Tint', set: { ae: {}, pr: {} } }),
    A('Negative', 'invert(1)', { pr: 'Invert', ae: 'ADBE Invert', set: { ae: {}, pr: {} } }),
    A('Mosaic', 'mosaic', { pr: 'Mosaic', ae: 'ADBE Mosaic', set: { ae: { 1: 30, 2: 50 }, pr: { 0: 30, 1: 50 } } }),
    A('Poster colours', 'contrast(2.2) saturate(1.8)', { pr: 'Posterize', ae: 'ADBE Posterize', set: { ae: { 1: 5 }, pr: { 0: 5 } } }),
    A('Waves', 'waves', { pr: 'Wave Warp', ae: 'ADBE Wave Warp', set: { ae: {}, pr: {} } }),
    C('Clip in', 'Slide in from left', 0.5, 'whoosh-07', p => ({ x: -1.1 * (1 - out(p)), b: 0.012 * (1 - out(p)) })),
    C('Clip in', 'Slide in from right', 0.5, 'whoosh-07', p => ({ x: 1.1 * (1 - out(p)), b: 0.012 * (1 - out(p)) })),
    C('Clip in', 'Slide in from top', 0.5, 'whoosh-07', p => ({ y: -1.1 * (1 - out(p)), b: 0.012 * (1 - out(p)) })),
    C('Clip in', 'Slide in from below', 0.5, 'whoosh-07', p => ({ y: 1.1 * (1 - out(p)), b: 0.012 * (1 - out(p)) })),
    C('Clip in', 'Pop in', 0.5, 'click-01', p => ({ s: tiny(spring(p)) })),
    C('Clip in', 'Drop and bounce', 0.9, 'impact-05', p => { const q = p * 2.2; return { y: q < 1 ? -1.1 * (1 - q * q) : -0.16 * Math.abs(Math.sin((q - 1) / 1.2 * Math.PI * 2)) * (1 - (q - 1) / 1.2) }; }),
    C('Clip in', 'Spin in', 0.7, 'whoosh-07', p => ({ s: tiny(out(p)), r: -360 * (1 - out(p)) })),
    C('Clip in', 'Swing in', 0.9, 'whoosh-07', p => ({ y: -1.1 * (1 - out(clamp(p * 1.6))), r: 26 * Math.cos(p * 12) * (1 - p) * (1 - p) })),
    C('Clip in', 'Land from big', 0.45, 'impact-05', p => ({ s: 1 + 2.6 * (1 - out(p)), b: 0.02 * (1 - out(p)) })),
    C('Clip out', 'Slide out to left', 0.4, 'whoosh-07', p => ({ x: -1.1 * gone(p), b: 0.012 * p })),
    C('Clip out', 'Slide out to right', 0.4, 'whoosh-07', p => ({ x: 1.1 * gone(p), b: 0.012 * p })),
    C('Clip out', 'Slide out up', 0.4, 'whoosh-07', p => ({ y: -1.1 * gone(p), b: 0.012 * p })),
    C('Clip out', 'Slide out down', 0.4, 'whoosh-07', p => ({ y: 1.1 * gone(p), b: 0.012 * p })),
    C('Clip out', 'Shrink away', 0.35, '', p => ({ s: tiny((1 + 0.12 * Math.sin(Math.min(p * 2.5, 1) * Math.PI)) * (1 - gone(p))) })),
    C('Clip out', 'Spin away', 0.6, 'whoosh-07', p => ({ s: tiny(1 - gone(p)), r: 360 * gone(p) })),
    C('Clip moving', 'Float', 4, '', (p, t, s, k) => ({ y: 0.018 * s * k * Math.sin(t * 2.2), x: 0.008 * s * k * Math.sin(t * 1.3) })),
    C('Clip moving', 'Sway', 4, '', (p, t, s, k) => ({ r: 5 * s * k * Math.sin(t * 2.6) })),
    C('Clip moving', 'Breathing', 4, '', (p, t, s, k) => ({ s: 1 + 0.05 * s * k * Math.sin(t * 3) })),
    C('Clip moving', 'Clip heartbeat', 3, '', (p, t, s, k) => { const q = frac(t * 1.2); return { s: 1 + 0.14 * s * k * (Math.exp(-Math.pow((q - 0.1) * 18, 2)) + 0.7 * Math.exp(-Math.pow((q - 0.32) * 16, 2))) }; }),
    C('Clip moving', 'Wiggle', 1.2, '', (p, t, s, k) => ({ r: 7 * s * k * Math.sin(t * 26), s: 1 + 0.06 * s * k })),
    C('Clip moving', 'Full turn', 1.2, 'whoosh-07', p => ({ r: 360 * both(p) })),
  ];

  const at = (t, len) => ({ t, len, p: clamp(t / len), k: clamp(Math.min(t / 0.2, (len - t) / 0.2)) });
  const api = { EFFECTS, at };
  root.Effects = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
