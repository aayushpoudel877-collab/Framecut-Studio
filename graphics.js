const L = Graphics.LIST;
let now = 0, from = 0, wide = false, o = Graphics.start(L[0]);
Object.entries(Styles.FONTS).forEach(([id, f]) => $('font').add(new Option(f.name, id)));
soundMenu();

let tiles = [];
const over = document.createElement('canvas');
// The graphic over a stand-in picture
function show(g, W, H, item, t, opts) {
  Scenes.show(g, W, H, {}, 0);
  over.width = W; over.height = H;
  Graphics.draw(over.getContext('2d'), W, H, item, t, opts);
  g.drawImage(over, 0, 0);
}
function choose(i) {
  now = i; const e = L[i]; o = Graphics.start(e);
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('length').value = o.len; $('size').value = o.size; $('x').value = o.x; $('y').value = o.y; $('font').value = o.font; $('card').checked = o.card;
  $('a').hidden = !e.a; $('b').hidden = !e.b; document.querySelector('.colour').hidden = !e.a && !e.b; if (e.a) $('a').value = e.a; if (e.b) $('b').value = e.b;
  $('for-card').hidden = e.card === null; $('for-font').hidden = !Object.keys(e.v).length;
  $('sound').value = e.sound ? e.sound + '.wav' : ''; $('where').textContent = e.name;
  $('fields').textContent = '';
  e.ask.forEach(([key, label, kind]) => {
    const l = document.createElement('label'), f = document.createElement(Array.isArray(kind) ? 'select' : kind === 'area' ? 'textarea' : 'input');
    if (Array.isArray(kind)) kind.forEach(v => f.add(new Option(v, v))); if (kind === 'area') f.rows = 4;
    f.value = o.v[key] || ''; f.oninput = () => { o.v[key] = f.value; from = performance.now() - (Array.isArray(kind) ? 0 : o.len * 600); }; // typing shows the finished graphic, not its start
    l.append(label, f); $('fields').append(l);
  });
  labels(); from = performance.now();
}
const labels = () => { $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; $('amount').textContent = Math.round($('size').value * 100) + '%'; };
['length', 'size', 'x', 'y'].forEach(id => { $(id).oninput = () => { o[id === 'length' ? 'len' : id] = +$(id).value; labels(); from = performance.now() - (id === 'length' ? 0 : o.len * 600); }; });
$('a').oninput = () => { o.a = $('a').value; }; $('b').oninput = () => { o.b = $('b').value; };
$('font').onchange = () => { o.font = $('font').value; from = performance.now(); }; $('card').onchange = () => { o.card = $('card').checked; };
$('sound').onchange = () => { const s = soundOf($('sound').value); if (s) play(s); };
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 960 : 540; $('preview').height = wide ? 540 : 960; };

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview');
  show(cv.getContext('2d'), cv.width, cv.height, L[now], still ? o.len * 0.7 : ((ms - from) / 1000) % (o.len + 0.4), o);
  animateHover(ms); requestAnimationFrame(frame);
}
$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const e = L[now], opts = JSON.parse(JSON.stringify(o)), info = await readTimeline(), [head] = (await host('cpAt()')).split('\t').map(Number), first = Math.round(head * info.fps), n = Math.round(opts.len * info.fps), draw = (g, f) => Graphics.draw(g, info.W, info.H, e, f / info.fps, opts);
  personNote = ''; const paint = $('person').checked ? await tuck(info, first, n, draw, opts.y === Graphics.start(e).y) : draw; // a height chosen by hand is kept
  const file = path.join(outFolder(info, 'Graphics'), stampName(e.name) + '.mov');
  await writeClip(info, file, 0, n, paint, 'Drawing the graphic');
  const add = [[file, first / info.fps, n / info.fps, 'video']], s = soundOf($('sound').value);
  if (s) add.push([path.join(HERE, 'sounds', s.file), first / info.fps, s.length, 'audio']);
  await files(add); say(`${e.name} added on the top track.` + personNote);
});

Render.loadFonts().then(() => { // tiles need the fonts
  tiles = wall(L.map(e => e.name), (i, g, W, H, sec) => { const e = L[i], q = Graphics.start(e); q.y = 0.5; q.size = Math.max(q.size, 0.9); show(g, W, H, e, sec === null ? e.dur * 0.72 : sec % (e.dur + 0.3), q); }, i => { choose(i); const s = soundOf($('sound').value); if (s) play(s); });
  filter($('cats'), new Set(L.map(e => e.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && L[i].cat !== n; }));
  $('preview').width = 540; $('preview').height = 960; choose(0); requestAnimationFrame(frame);
});
