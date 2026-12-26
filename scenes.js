// Two simple pictures that stand in for the footage before and after a cut, and the preview of a transition over them.
(function (root) {
  function scene(W, H, second) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    const sky = g.createLinearGradient(0, 0, 0, H);
    (second ? ['#10233f', '#36527c', '#c98a6b'] : ['#7fb7d6', '#cfe3df', '#f1d9a8']).forEach((k, i) => sky.addColorStop(i / 2, k));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (second) { // a city at dusk
      for (let i = 0; i < 9; i++) {
        const h = H * (0.25 + ((i * 37) % 10) / 28), x = (i / 9) * W; g.fillStyle = i % 2 ? '#16202f' : '#1e2b3e'; g.fillRect(x, H - h, W / 9 + 1, h);
        g.fillStyle = '#f5c76a'; for (let j = 0; j < 14; j++) if ((i * 7 + j * 5) % 3) g.fillRect(x + W * (0.02 + (j % 2) * 0.045), H - h + H * 0.03 * (1 + Math.floor(j / 2) * 1.4), W * 0.022, H * 0.016);
      }
    } else { // hills by day
      g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(W * 0.7, H * 0.28, Math.min(W, H) * 0.1, 0, 7); g.fill();
      [['#6f9a86', 0.55, 0.12], ['#4b7a63', 0.68, 0.09], ['#2f5545', 0.82, 0.06]].forEach(([k, y, a], i) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += W / 40) g.lineTo(x, H * (y + Math.sin(x / W * 5 + i * 2) * a)); g.lineTo(W, H); g.fill(); });
    }
    return c;
  }
  // A drawn person who waves. solid: all black, as a cover
  function figure(g, W, H, t, solid) {
    const s = Math.min(H * 0.9, W * 1.25), x = W / 2 + Math.sin(t * 1.6) * W * 0.035, y = H, ink = c => { g.fillStyle = g.strokeStyle = solid ? '#000' : c; }, wave = Math.sin(t * 5) * 0.28 - 0.35;
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round';
    ink('#2b1c18'); g.beginPath(); g.ellipse(0, -0.6, 0.15, 0.185, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(-0.15, -0.62, 0.3, 0.27, 0.06); g.fill();
    ink('#24508f'); g.lineWidth = 0.1; g.beginPath(); g.moveTo(0.24, -0.27); g.lineTo(0.36, -0.36); g.stroke(); ink('#b97f5c'); g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.36, -0.36); g.lineTo(0.36 + Math.sin(wave) * 0.17, -0.36 - Math.cos(wave) * 0.17); g.stroke(); g.beginPath(); g.arc(0.36 + Math.sin(wave) * 0.2, -0.36 - Math.cos(wave) * 0.2, 0.048, 0, 7); g.fill();
    ink('#2f66b8'); g.beginPath(); g.moveTo(-0.33, 0.05); g.bezierCurveTo(-0.33, -0.24, -0.27, -0.33, -0.1, -0.36); g.lineTo(0.1, -0.36); g.bezierCurveTo(0.27, -0.33, 0.33, -0.24, 0.33, 0.05); g.fill();
    ink('#b97f5c'); g.beginPath(); g.moveTo(-0.075, -0.5); g.lineTo(-0.075, -0.37); g.quadraticCurveTo(0, -0.29, 0.075, -0.37); g.lineTo(0.075, -0.5); g.fill();
    ink('#d29a73'); g.beginPath(); g.ellipse(0, -0.585, 0.108, 0.138, 0, 0, 7); g.fill();
    ink('#2b1c18'); g.beginPath(); g.moveTo(-0.115, -0.58); g.quadraticCurveTo(-0.1, -0.7, 0.03, -0.69); g.quadraticCurveTo(0.12, -0.68, 0.115, -0.57); g.quadraticCurveTo(0.09, -0.65, 0.01, -0.655); g.quadraticCurveTo(-0.08, -0.655, -0.115, -0.58); g.fill();
    if (!solid) { g.beginPath(); g.arc(-0.04, -0.585, 0.011, 0, 7); g.arc(0.045, -0.585, 0.011, 0, 7); g.fill(); g.lineWidth = 0.009; g.strokeStyle = '#7a3b2c'; g.beginPath(); g.arc(0.002, -0.535, 0.032, 0.35, 2.8); g.stroke(); }
    g.restore();
  }
  // A drive through a town as the light changes, for effects that change the speed
  function road(g, W, H, t) {
    const y0 = H * 0.44, day = 0.5 + 0.5 * Math.cos(t * 0.09), mix = (a, b) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(b.slice(i, i + 2), 16) + (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) * day))})`, frac = v => v - Math.floor(v), sky = g.createLinearGradient(0, 0, 0, y0);
    sky.addColorStop(0, mix('#6fb1e0', '#141c40')); sky.addColorStop(1, mix('#f3e3c0', '#d9734e')); g.fillStyle = sky; g.fillRect(0, 0, W, y0 + 1);
    g.fillStyle = mix('#ffffff', '#6d6f9a'); for (let i = 0; i < 5; i++) { const x = (frac(i * 0.23 + t * 0.012 * (1 + i * 0.3)) * 1.5 - 0.25) * W, y = y0 * (0.18 + 0.14 * i); g.globalAlpha *= 0.55; g.beginPath(); g.ellipse(x, y, W * 0.17, H * 0.014, 0, 0, 7); g.ellipse(x + W * 0.06, y - H * 0.012, W * 0.09, H * 0.016, 0, 0, 7); g.fill(); g.globalAlpha /= 0.55; }
    g.fillStyle = mix('#7d9a6b', '#26303c'); g.fillRect(0, y0, W, H - y0); g.fillStyle = mix('#565b63', '#2a2c36'); g.beginPath(); g.moveTo(W * 0.48, y0); g.lineTo(W * 0.52, y0); g.lineTo(W * 1.1, H); g.lineTo(-W * 0.1, H); g.fill();
    const n = 9, things = Array.from({ length: n * 2 }, (_, i) => ({ i, d: frac(i / (n * 2) - t * 0.16) })).sort((a, b) => b.d - a.d), size = d => 1 / (1 + d * 14);
    g.fillStyle = mix('#fff6d8', '#ffe08a'); for (let i = 0; i < 12; i++) { const d = frac(i / 12 - t * 0.16), a = size(d), b = size(Math.min(1, d + 0.035)), w = W * 0.012; g.beginPath(); g.moveTo(W / 2 - w * a, y0 + (H - y0) * a); g.lineTo(W / 2 + w * a, y0 + (H - y0) * a); g.lineTo(W / 2 + w * b, y0 + (H - y0) * b); g.lineTo(W / 2 - w * b, y0 + (H - y0) * b); g.fill(); }
    for (const { i, d } of things) { const s = size(d), side = i % 2 ? 1 : -1, x = W / 2 + side * W * 0.68 * s, y = y0 + (H - y0) * s * 0.92, h = H * (0.42 + (i * 37 % 10) / 22) * s, w = W * 0.42 * s; g.fillStyle = mix(['#c8876a', '#8fa3b5', '#d8b97a', '#9c7f8f'][i % 4], ['#3a2b3a', '#232c3f', '#40352f', '#2c2535'][i % 4]); g.fillRect(side > 0 ? x : x - w, y - h, w, h); g.fillStyle = mix('#5d6b7a', '#ffd27a'); for (let j = 0; j < 6; j++) g.fillRect((side > 0 ? x : x - w) + w * (0.14 + 0.44 * (j % 2)), y - h * (0.9 - 0.27 * Math.floor(j / 2)), w * 0.24, h * 0.13); }
  }
  // People who walk past in a street, for looks that change the speed of the world behind someone
  function street(g, W, H, t) {
    const rand = n => { const x = Math.sin(n * 127.1 + 3) * 43758.5453; return x - Math.floor(x); }, y0 = H * 0.66, sky = g.createLinearGradient(0, 0, 0, y0); sky.addColorStop(0, '#2b3a6b'); sky.addColorStop(1, '#eaa06f'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { const x = i * W / 5.5 - W * 0.04, h = H * (0.3 + rand(i) * 0.26); g.fillStyle = ['#46507c', '#5a5480', '#3d4670'][i % 3]; g.fillRect(x, y0 - h, W / 5.7, h); g.fillStyle = '#ffd489'; for (let j = 0; j < 12; j++) if (rand(i * 13 + j) > 0.35) g.fillRect(x + W * (0.022 + (j % 3) * 0.045), y0 - h + H * (0.03 + Math.floor(j / 3) * 0.06), W * 0.026, H * 0.03); }
    g.fillStyle = '#6b6478'; g.fillRect(0, y0, W, H - y0); g.lineCap = 'round';
    for (let i = 0; i < 21; i++) { // the ones at the back first
      const k = 0.6 + Math.floor(i / 7) * 0.28, v = (rand(i) > 0.5 ? 1 : -1) * (0.09 + rand(i + 30) * 0.08), x = ((rand(i + 60) + t * v) % 1 + 1) % 1 * W * 1.3 - W * 0.15, h = H * 0.36 * k, y = y0 + H * 0.3 * (k - 0.45), s = Math.sin(t * 7 + i * 2) * h * 0.12;
      g.strokeStyle = '#23243a'; g.lineWidth = h * 0.075; for (const q of [s, -s]) { g.beginPath(); g.moveTo(x, y - h * 0.45); g.lineTo(x + q, y); g.stroke(); }
      g.fillStyle = ['#e4572e', '#f3c13a', '#2e86ab', '#f5f1e6', '#7fb069', '#b56576'][i % 6]; g.beginPath(); g.roundRect(x - h * 0.105, y - h * 0.85, h * 0.21, h * 0.45, h * 0.09); g.fill(); g.fillStyle = ['#c58c66', '#8d5b3e', '#e0b08a'][i % 3]; g.beginPath(); g.arc(x, y - h * 0.92, h * 0.075, 0, 7); g.fill();
    }
  }
  // The sample picture with the person in it, t seconds along. Each moment has its own canvas for as long as an effect may look back at it
  const film = {};
  function moment(W, H, t) {
    const id = W + 'x' + H, f = film[id] = film[id] || { all: [], next: 0 }, at = Math.round(Math.max(0, t) * 30), had = f.all.find(x => x.at === at); if (had) return had.c;
    const m = f.all[f.next] || (f.all[f.next] = { c: document.createElement('canvas') }); f.next = (f.next + 1) % 40; m.at = at; m.c.width = W; m.c.height = H; const g = m.c.getContext('2d'); kept[id] = kept[id] || [scene(W, H), scene(W, H, true)]; g.drawImage(kept[id][0], 0, 0); if (H > W) { g.translate(W / 2, H); g.scale(1.5, 1.5); g.translate(-W / 2, -H); } figure(g, W, H, at / 30); return m.c;
  }
  const kept = {};
  function show(g, W, H, t, p, a = t.a, b = t.b, dir = t.dir) {
    const s = kept[W + 'x' + H] = kept[W + 'x' + H] || [scene(W, H), scene(W, H, true)], img = s[p < 0.5 ? 0 : 1];
    g.clearRect(0, 0, W, H);
    if (t.move && p >= 0 && p <= 1) {
      const m = Transitions.moveAt(t, p, W, H);
      g.save();
      if (m.b * W > 0.4) g.filter = `blur(${m.b * W}px)`;
      g.translate(W * (0.5 + m.x), H * (0.5 + m.y)); g.rotate(m.r * Math.PI / 180); g.scale(m.s, m.s);
      g.drawImage(img, -W / 2, -H / 2); g.restore();
    } else if (t.pair && p > 0 && p < 1) { g.save(); t.pair({ g, W, H, p, a, b, dir, A: s[0], B: s[1] }); g.restore(); } else g.drawImage(img, 0, 0);
    if (t.cover && p > 0 && p < 1) { // on its own canvas, as in the exported clip: some covers cut holes in themselves
      const c = s.over = s.over || document.createElement('canvas');
      c.width = W; c.height = H;
      t.cover({ g: c.getContext('2d'), W, H, p, a, b, dir });
      g.drawImage(c, 0, 0);
    }
  }
  // An effect at t seconds over the first picture. o: { len, s, a, b }
  function effect(g, W, H, e, t, o) {
    const id = W + 'x' + H, on = t <= o.len, img = (kept[id] = kept[id] || [scene(W, H), scene(W, H, true)])[e.cat === 'Light' || e.cat === 'Weather and particles' ? 1 : 0];
    if (e.text) { g.drawImage(kept[id][1], 0, 0); g.fillStyle = 'rgba(8,14,26,0.5)'; g.fillRect(0, 0, W, H); TextMoves.draw(g, W, H, e, t, o); return; }
    if (e.shot) { const at = on ? t : 0; if (on) { g.save(); e.shot(Object.assign({ g, W, H, pic: ago => moment(W, H, at - ago / 30), first: moment(W, H, 0) }, o, Effects.at(at, o.len))); g.restore(); } else g.drawImage(moment(W, H, 0), 0, 0); return; }
    if (e.time) {
      const T = e.time, speed = o.speed || T.speed, span = o.len * speed, half = o.len / (T.swing || 1) / 2, at = x => T.swing ? (half - Math.abs(x % (half * 2) - half)) * speed : T.back ? span - x * speed : T.warp ? T.warp(x / o.len) * span : x * speed;
      const n = on ? Math.min(5, Math.max(1, Math.round(Math.abs(at(t + 0.03) - at(t)) * 25))) : 1; for (let i = 0; i < n; i++) { g.globalAlpha = 1 / (i + 1); road(g, W, H, on ? at(t) + (at(t + 0.03) - at(t)) * i / n : span + t - o.len); } g.globalAlpha = 1;
      if (e.over && on) { g.save(); e.over({ g, W, H, t }); g.restore(); } return;
    }
    if (e.move && on) {
      const m = Transitions.moveAt({ free: e.free, move: () => e.move(t, o.len, o.s) }, 0, W, H);
      if (e.free) { g.drawImage(kept[id][1], 0, 0); m.s *= 0.62; }
      g.save(); if (m.b * W > 0.4) g.filter = `blur(${m.b * W}px)`;
      g.translate(W * (0.5 + m.x), H * (0.5 + m.y)); g.rotate(m.r * Math.PI / 180); g.scale(m.s, m.s); g.drawImage(img, -W / 2, -H / 2); g.restore();
      return;
    }
    g.save();
    if (e.look === 'mosaic' && on) { const s = document.createElement('canvas'); s.width = 16; s.height = Math.round(16 * H / W); s.getContext('2d').drawImage(img, 0, 0, s.width, s.height); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, W, H); }
    else if (e.look === 'waves' && on) for (let y = 0; y < H; y += 2) g.drawImage(img, 0, y, W, 2, Math.sin(y / H * 25 + t * 6) * W * 0.03 - W * 0.04, y, W * 1.08, 2);
    else { if (e.look && on) g.filter = e.look; g.drawImage(img, 0, 0); }
    g.restore();
    if (e.cover && on) {
      const c = effect.over = effect.over || document.createElement('canvas');
      c.width = W; c.height = H;
      e.cover(Object.assign({ g: c.getContext('2d'), W, H }, o, Effects.at(t, o.len)));
      g.drawImage(c, 0, 0);
    }
  }
  root.Scenes = { show, effect, figure, street };
})(window);
