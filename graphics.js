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
// Fields that suggest what can be typed
const HINTS = { country: () => Maps.names(), place: () => Maps.towns(), icon: () => Icons.names(), logo: () => Icons.logos() };
function hints(kind) { if ($('hints-' + kind)) return; const d = document.createElement('datalist'); d.id = 'hints-' + kind; d.append(...HINTS[kind]().map(n => { const e = document.createElement('option'); e.value = n; return e; })); document.body.append(d); }
// A photo or video of the user inside a graphic
Graphics.picture = f => Graphics.need('photo ' + f, async () => (await openMedia(f)).pic);
const slot = kind => String(kind).startsWith('photo'); // 'photo?' may stay empty
function photoField(key, label) {
  const l = document.createElement('div'), s = document.createElement('span'), b = document.createElement('button'), x = document.createElement('button'), named = () => { b.textContent = o.v[key] ? path.basename(o.v[key]) : 'Choose photo or video'; x.hidden = !o.v[key]; };
  l.className = 'photo'; s.textContent = label; x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove: ' + label); b.setAttribute('aria-label', label); named(); l.append(s, b, x); $('fields').append(l); const set = v => { o.v[key] = v; named(); from = performance.now() - o.len * 600; };
  b.onclick = () => busy(async () => { const m = await pickMedia(); if (m) set(m.path); say(''); }); x.onclick = () => set('');
}
function choose(i, saved) {
  now = i; const e = L[i]; o = Object.assign(Graphics.start(e), saved);
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('length').value = o.len; $('size').value = o.size; $('x').value = o.x; $('y').value = o.y; $('font').value = o.font; $('card').checked = o.card;
  $('a').hidden = !e.a; $('b').hidden = !e.b; document.querySelector('.colour').hidden = !e.a && !e.b; if (e.a) $('a').value = o.a; if (e.b) $('b').value = o.b;
  ['size', 'x', 'y'].forEach(id => { $(id).parentElement.hidden = !!e.whole; }); $('for-card').hidden = e.card === null; $('for-font').hidden = !Object.keys(e.v).length;
  $('sound').value = e.sound ? e.sound + '.wav' : ''; $('where').textContent = e.name;
  $('fields').textContent = '';
  e.ask.forEach(([key, label, kind]) => {
    const l = document.createElement('label'), f = document.createElement(Array.isArray(kind) ? 'select' : kind === 'area' ? 'textarea' : 'input');
    if (slot(kind)) return photoField(key, label); if (HINTS[kind]) { hints(kind); f.setAttribute('list', 'hints-' + kind); }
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
  requestAnimationFrame(frame); // first, so that one failed drawing does not stop the preview
  const cv = $('preview');
  show(cv.getContext('2d'), cv.width, cv.height, L[now], still ? o.len * 0.7 : ((ms - from) / 1000) % (o.len + 0.4), o);
  animateHover(ms);
}
$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const e = L[now], opts = JSON.parse(JSON.stringify(o)), wrong = e.check && e.check(opts.v); if (wrong) throw new Error(wrong);
  const own = e.ask.filter(a => a[2] === 'photo' && !opts.v[a[0]]); if (own.length) throw new Error(`Choose a photo or video first: ${own.map(a => a[1]).join(', ')}.`);
  const info = await readTimeline(), first = Math.round(await startAt() * info.fps), n = Math.round(opts.len * info.fps), draw = (g, f) => Graphics.draw(g, info.W, info.H, e, f / info.fps, opts);
  personNote = ''; const paint = $('person').checked ? await tuck(info, first, n, draw, opts.y === Graphics.start(e).y) : draw; // a height chosen by hand is kept
  const file = path.join(outFolder(info, 'Graphics'), stampName(e.name) + '.mov');
  const reels = []; let at = -1; // the user's videos move along with the graphic
  try {
    for (const f of new Set(e.ask.filter(a => slot(a[2]) && opts.v[a[0]]).map(a => opts.v[a[0]]))) reels.push([f, await mediaFrames(f, info.rate, Math.max(info.W, info.H)), null]);
    const usual = Graphics.picture; Graphics.picture = f => (reels.find(r => r[0] === f) || [])[2] || usual(f);
    try {
      const look = document.createElement('canvas'); look.width = info.W; look.height = info.H; await Graphics.settle(() => [0, 0.2, 0.4, 0.6, 0.8, 0.95].forEach(p => draw(look.getContext('2d'), Math.floor(p * n))));
      await writeClip(info, file, 0, n, reels.length ? async (g, f) => { if (f !== at) { at = f; for (const r of reels) r[2] = await r[1].at(f); } return paint(g, f); } : paint, 'Drawing the graphic');
    } finally { Graphics.picture = usual; }
  } finally { reels.forEach(r => r[1].close()); }
  const add = [[file, first / info.fps, n / info.fps, 'video']], s = soundOf($('sound').value);
  if (s) add.push([path.join(HERE, 'sounds', s.file), first / info.fps, s.length, 'audio']);
  await files(add); say(added(e.name, ' on the top track') + personNote);
});
changeable(() => ({ name: L[now].name, o, person: $('person').checked }), s => {
  choose(named(L, s.name), s.o); $('person').checked = s.person;
  const gone = L[now].ask.filter(a => slot(a[2]) && o.v[a[0]] && !fs.existsSync(o.v[a[0]])).map(a => { const f = path.basename(o.v[a[0]]); o.v[a[0]] = ''; return f; }); if (gone.length) choose(now, o); return gone.length ? ` No longer on this computer: ${gone.join(', ')}.` : '';
});

// Templates made by others keep their own controls, so they are edited in the app
const isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT';
$('template').textContent = isAE ? 'Choose an .aep file' : 'Choose a .mogrt file';
$('template').onclick = () => busy(async () => {
  const [file] = await ask('Choose a template', isAE ? 'After Effects projects:*.aep;*.aet' : 'Motion Graphics templates:*.mogrt', false); if (!file) return;
  say('Adding the template', null); const name = decodeURIComponent(await host(`cpTemplate(${JSON.stringify(file)})`));
  say(`"${name}" added at the playhead. ` + (isAE ? 'Double-click its layer to open it and change its words and pictures.' : 'Select it on the timeline, then change its words and colours in Properties, or in Essential Graphics > Edit in older versions.'));
});

let again = 0; Graphics.changed = () => { again = again || requestAnimationFrame(() => { again = 0; redraw(); }); }; // a flag or an icon has loaded
Render.loadFonts().then(() => { // tiles need the fonts
  tiles = wall(L.map(e => e.name), (i, g, W, H, sec) => { const e = L[i], q = Graphics.start(e); q.x = q.y = 0.5; q.size = Math.max(q.size, 0.9); show(g, W, H, e, sec === null ? e.dur * 0.72 : sec % (e.dur + 0.3), q); }, i => { choose(i); const s = soundOf($('sound').value); if (s) play(s); });
  filter($('cats'), new Set(L.map(e => e.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && L[i].cat !== n; }));
  $('preview').width = 540; $('preview').height = 960; choose(0); requestAnimationFrame(frame);
});
