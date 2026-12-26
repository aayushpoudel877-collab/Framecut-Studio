// npx electron test/transitions-check.js : draws every transition in two shapes and every direction. Covers must hide the cut and leave nothing behind; the ones that show both clips must start as the first and end as the second.
process.argv = [process.argv[0], 'x', 'PPRO', '', '', 'fx.html'];
const { app } = require('electron');
require('./shell.js').then(w => w.webContents.executeJavaScript(`(async () => {
  const bad = [], lists = {}; let drawn = 0;
  for (const [W, H] of [[108, 192], [192, 108]]) {
    const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); }, g = make(), plain = second => { const p = make(); Scenes.show(p, W, H, { cover: () => {} }, second ? 1 : 0); return p; };
    const A = plain(false), B = plain(true), pixels = c => c.getImageData(0, 0, W, H).data, far = (x, y) => { let sum = 0; for (let i = 0; i < x.length; i++) sum += Math.abs(x[i] - y[i]); return sum / x.length; }, a = pixels(A), b = pixels(B);
    for (const t of T) for (const dir of t.dir ? ['right', 'left', 'down', 'up'] : [undefined]) {
      const say = why => bad.push([t.name, dir, W + 'x' + H, why].filter(Boolean).join(' ')), draw = p => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.save(); (t.pair || t.cover)({ g, W, H, p, a: t.a, b: t.b, dir, A: A.canvas, B: B.canvas }); g.restore(); drawn++; return pixels(g); };
      if (t.move) { for (let p = 0; p <= 1; p += 0.05) if (!Object.values(Transitions.moveAt(t, p, W, H)).every(Number.isFinite)) say('no place at ' + p); const m = [0, 1].map(p => Transitions.moveAt(t, p, W, H)); if (m.some(x => Math.abs(x.s - 1) + Math.abs(x.x) + Math.abs(x.y) + Math.abs(x.r) > 0.02)) say('does not start and end in place'); continue; }
      if (t.pair) { const from = far(draw(0), a), to = far(draw(1), b), mid = draw(0.5); if (from > 1.2) say('starts ' + from.toFixed(1) + ' off'); if (to > 1.2) say('ends ' + to.toFixed(1) + ' off'); if (mid.some((v, i) => i % 4 === 3 && v < 250)) say('has holes'); continue; }
      const alpha = d => { let lo = 255, sum = 0; for (let i = 3; i < d.length; i += 4) { lo = Math.min(lo, d[i]); sum += d[i]; } return [lo, sum / d.length * 4]; }; if (alpha(draw(0.5))[0] < 245 && t.name !== 'Glitch') say('lets the cut show'); for (const p of [0, 1]) if (alpha(draw(p))[1] > 2) say('is seen at ' + p); if ([0.26, 0.35, 0.42].every(p => alpha(draw(p))[1] < 3)) say('shows nothing');
    }
  }
  if (bad.length) throw new Error(bad.length + ' wrong: ' + bad.slice(0, 40).join('; ')); return T.length + ' transitions, ' + drawn;
})()`)).then(n => { console.log('transitions ok:', n, 'pictures drawn'); app.exit(); }).catch(e => { console.log('FAIL', e.message || e); app.exit(1); });
