// npx electron test/reel-check.js : draws every kind of moment in every style of the Reel Editor, in three shapes and two languages, and fails on any error.
process.argv = [process.argv[0], 'x', 'PPRO', '', '', 'reel.html'];
const { app } = require('electron');
require('./shell.js').then(w => w.webContents.executeJavaScript(`(async () => {
  const texts = ['Stop scrolling now', 'Visa को 45% मात्र', 'captions, music, colour', 'Rs. 1,25,000 in 3 hours', 'सम्पर्क गर्नुहोस्'], pic = figure(320, 200).room, media = [{ path: 'a', name: 'a.jpg', pic }];
  const graphics = ['none', 'icons:clock', 'icons:brand:youtube', 'number', 'number:up', 'number:down', 'list', 'top:search', 'top:chat', 'top:note', 'top:step', 'top:warn', 'roll:a', 'swap:a', 'window:a', 'cta:follow', 'cta:subscribe', 'cta:comment', 'cta:share', 'cta:save', 'cta:call', 'cta:message', 'cta:download', 'cta:link', 'cta:visit'];
  const brand = { name: 'Your Name', topic: 'नेपाली topic', lines: ['98XXXXXXXX', 'your-site.com', 'you@your-site.com'], button: 'Call now', logo: pic }; let drawn = 0, empty = [];
  for (const L of LOOKS) for (const [W, H] of [[108, 192], [150, 150], [192, 108]]) {
    const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
    for (const [n, value] of graphics.entries()) for (const style of n % 5 ? ['chest'] : Object.keys(Director.STYLE)) {
      let t = 0.1; const rows = Director.plan(texts.flatMap(s => { const o = s.split(' ').map((x, i) => ({ t: x, s: t + i * 0.3, e: t + i * 0.3 + 0.28, first: !i })); t += o.length * 0.3 + 0.6; return o; }), Object.assign({}, L, { menu: { behind: false, stage: false, card: false, icons: false, number: false, list: false, top: false } }));
      const i = n % texts.length; Director.give(rows, i, value, media); rows[i].style = value === 'list' ? 'none' : style; Director.time(rows, FPS, t, L);
      const seat = () => figure(W, H).seat, show = Reel.make(L, rows, W, H, { seat, media: x => x.media && x.media.pic, brand, badge: !!L.badge, end: t, total: t + 2 }), r = rows[i], x = r.graphic, at = x ? x.from + 0.8 : r.from + 0.5;
      g.clearRect(0, 0, W, H); for (const time of [at, r.from + 0.02, r.to - 0.05, t + 1]) for (const layer of ['back', 'front']) show.paint(layer, g, time); show.spans(); Reel.need(L, r, W, H, !!L.badge); drawn++;
      g.clearRect(0, 0, W, H); show.paint('back', g, at); show.paint('front', g, at); if ((x || style !== 'none') && !g.getImageData(0, 0, W, H).data.some((v, k) => k % 4 === 3 && v > 40)) empty.push([L.name, W, value, style].join(' '));
    }
  }
  // Slow and fast talkers: every phrase is seen, and long enough to read
  const lost = [], scripts = ${JSON.stringify(Object.values(require('./scripts.json')))};
  for (const L of LOOKS) for (const text of scripts) for (const speed of [0.7, 1, 1.5]) {
    let t = 0; const words = text.split(' ').map(x => { const d = (0.12 + x.length * 0.045) / speed, o = { t: x, s: t, e: t + d }; t += d + (/[.?!।]$/.test(x) ? 0.3 : /,$/.test(x) ? 0.1 : 0.01) / speed; return o; });
    const rows = Director.plan(words, L, { media, fps: FPS });
    rows.filter(r => r.style !== 'none').forEach(r => {
      const say = why => lost.push([L.name, speed, r.words.map(w => w.t).join(' '), r.style, why].join(' | ')), by = rows.map(o => o.graphic).filter(g => g && g !== r.graphic && g.from < r.to - 0.05 && g.to > r.from + 0.05), seen = by.reduce((a, g) => a + Math.min(g.to, r.to) - Math.max(g.from, r.from), 0) / (r.to - r.from);
      if (r.under && r.under !== 'swap' && r.under !== 'roll' && !(r.graphic && r.graphic.kind === r.under) && seen < 0.45) say('hidden by a graphic that covers ' + seen.toFixed(2));
      if (r.to - Math.max(...r.words.map(w => w.on)) < Math.min(0.3, r.to - r.from - 0.01)) say('the last word is too short'); if (/card|stage/.test(r.style) && r.to - r.from < 0.6) say('only ' + (r.to - r.from).toFixed(2));
    });
    const all = rows.filter(r => !rows.some(o => o !== r && o.words[0].s < r.words[0].s && o.to > r.from + 0.01)); if (all.length !== rows.length) lost.push(L.name + ' overlaps');
  }
  for (const L of LOOKS) for (const [text, want] of [['they waste three hours', '3'], ['मात्र ४५% भए', '४५%']]) { // a number word counts up as a figure, and Nepali figures stay Nepali
    const rows = Director.plan(text.split(' ').map((x, i) => ({ t: x, s: i * 0.4, e: i * 0.4 + 0.35 })), Object.assign({}, L, { max: 4, wide: 30 })); Director.give(rows, 0, 'number'); Director.time(rows, FPS, 3, L); const g = rows[0].graphic; if (!g.value || g.value.text !== want) lost.push(L.name + ' number: ' + JSON.stringify(g.value));
    Reel.make(L, rows, 108, 192, { seat: () => figure(108, 192).seat, media: () => null, brand: {}, total: 3 }).at.forEach(v => v.b && v.b.lines.forEach(l => { if (l.count && l.u[0].text !== want) lost.push(L.name + ' counts ' + l.u[0].text); }));
  }
  if (lost.length) throw new Error(lost.length + ' lost: ' + lost.slice(0, 14).join('\\n'));
  if (empty.length) throw new Error('Nothing was drawn for: ' + empty.slice(0, 12).join('; ') + ' (' + empty.length + ')');
  return drawn;
})()`)).then(n => { console.log('reel ok:', n, 'moments drawn'); app.exit(); }).catch(e => { console.log('FAIL', e.message || e); app.exit(1); });
