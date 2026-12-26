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
  const kept = {};
  function show(g, W, H, t, p, a, b) {
    const s = kept[W + 'x' + H] = kept[W + 'x' + H] || [scene(W, H), scene(W, H, true)], img = s[p < 0.5 ? 0 : 1];
    g.clearRect(0, 0, W, H);
    if (t.move && p >= 0 && p <= 1) {
      const m = Transitions.moveAt(t, p, W, H);
      g.save();
      if (m.b * W > 0.4) g.filter = `blur(${m.b * W}px)`;
      g.translate(W * (0.5 + m.x), H * (0.5 + m.y)); g.rotate(m.r * Math.PI / 180); g.scale(m.s, m.s);
      g.drawImage(img, -W / 2, -H / 2); g.restore();
    } else g.drawImage(img, 0, 0);
    if (t.cover && p > 0 && p < 1) { // on its own canvas, as in the exported clip: some covers cut holes in themselves
      const c = s.over = s.over || document.createElement('canvas');
      c.width = W; c.height = H;
      t.cover({ g: c.getContext('2d'), W, H, p, a: a || t.a, b: b || t.b });
      g.drawImage(c, 0, 0);
    }
  }
  // An effect at t seconds over the first picture. o: { len, s, a, b }
  function effect(g, W, H, e, t, o) {
    const id = W + 'x' + H, on = t <= o.len, img = (kept[id] = kept[id] || [scene(W, H), scene(W, H, true)])[e.cat === 'Light' || e.cat === 'Weather and particles' ? 1 : 0];
    if (e.text) { g.drawImage(kept[id][1], 0, 0); g.fillStyle = 'rgba(8,14,26,0.5)'; g.fillRect(0, 0, W, H); TextMoves.draw(g, W, H, e, t, o); return; }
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
  root.Scenes = { show, effect };
})(window);
