// After Effects: the look goes on the shape you drew there, as layers you can edit. Premiere Pro: the shape is drawn here and becomes a see-through clip.
const L = Shapes.LOOKS, isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let E = null, now = 0, set = {}, colours = {}, from = 0, wide = false, exporting = false, touched = false;
let box = { cx: 0.5, cy: 0.5, w: 0.76, h: 0.24 }; // the shape drawn here, in parts of the frame
let comp = null, mine = []; // After Effects: the composition, and the shapes the look will go on
let own = null, media = { path: '', pic: null }; // the user's frame, and the picture for "Picture" looks
const start = () => { E = Looks.Engine(); E.back = () => { start(); sized(cv.width, cv.height); }; };
try { start(); } catch (e) { say(e.message, undefined, true); }

const scenes = {}, sample = (W, H, second) => { const k = [W, H, second].join(); if (!scenes[k]) { const c = scenes[k] = document.createElement('canvas'); c.width = W; c.height = H; Scenes.show(c.getContext('2d'), W, H, { cover() {} }, second ? 0.9 : 0); } return scenes[k]; };
const face = (text, size) => { const id = $('font').value; return `${size}px "CP-${Render.isDev(text) ? Styles.FONTS[id].dev : id}"`; };
function shapeOf(o, W, H) { // o: { kind, box, round, words }
  const b = { cx: o.box.cx * W, cy: o.box.cy * H, w: o.box.w * W, h: o.box.h * H };
  if (o.kind !== 'text') return Shapes.shape(Object.assign({ kind: o.kind === 'circle' ? 'circle' : 'rect', round: o.round }, b));
  const g = shapeOf.g = shapeOf.g || document.createElement('canvas').getContext('2d'), text = o.words || ' '; g.font = face(text, b.h * 1.38); b.w = g.measureText(text).width;
  return Shapes.shape(Object.assign({ kind: 'text', text, face: s => face(text, s) }, b));
}
// A look over a picture. o: { look, how, t, len, u, set, colours, pic, key, media } and what shapeOf needs
function draw(W, H, o) {
  const shape = shapeOf(o, W, H); E.begin(W, H, o.t, o.u);
  const below = E.load('frame', o.pic, o.key);
  return { below, look: Shapes.draw(E, Shapes.arrive(o.look, o.how), { W, H, u: o.u, t: o.t, length: o.len, set: o.set, colours: o.colours, box: shape.box }, shape, below, o.media) };
}

// ---------- the wall ----------
const ROUND = ['Bubble', 'Magnifier', 'Night vision'];
function tile(i, g, W, H, sec) {
  const l = L[i], ball = ROUND.includes(l.name); if (!E) { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, W, H); return; }
  const night = l.kind !== 'Card' || own, s = sec === null ? 1.2 : sec % 4.4, glide = sec === null ? 0 : Math.sin(sec * 1.1) * 0.12;
  const r = draw(W, H, { look: l, how: 'None', t: s, len: 9, u: H / 1080 * 2.6, set: l.set, colours: l.colours, kind: ball ? 'circle' : 'rect', round: l.round, box: { cx: 0.5 + glide, cy: 0.5, w: ball ? 0.45 : 0.66, h: ball ? 0.72 : 0.58 }, pic: own ? own.small : sample(W, H, night), key: own ? own.key + 's' : 'tile' + night, media: media.pic || sample(320, 200, !night) });
  E.paint(g, r.look.pic);
}
let tiles = [];

// ---------- the look and its settings ----------
function choose(i, saved = {}) {
  now = i; const l = L[i]; set = Object.assign({}, l.set, saved.set); colours = Object.assign({}, l.colours, saved.colours); touched = false;
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('round').value = l.round; if (!isAE) $('how').value = l.still || l.kind === 'Lens' || l.name === 'Draw on' ? 'None' : l.kind === 'Border' ? 'Fade' : 'Pop'; // hiding something must not start late
  $('picture').hidden = l.kind !== 'Picture'; const text = $('shape').querySelector('[value=text]'); text.hidden = isAE || !!l.noText; if (text.hidden && $('shape').value === 'text') $('shape').value = 'rect';
  knobs($('fields'), set, colours, Shapes.SLIDERS, Shapes.COLOURS);
  labels(); from = performance.now();
}
function labels() {
  const kind = mine.length ? mine[0].kind : $('shape').value, few = mine.length;
  $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; $('rounding').textContent = $('round').value + '%';
  $('for-shape').hidden = $('for-length').hidden = few > 0; $('for-words').hidden = few > 0 || kind !== 'text'; $('for-round').hidden = kind === 'circle' || kind === 'text';
  $('add').textContent = !isAE ? 'Add at playhead' : few > 1 ? `Put on ${few} shapes` : few ? 'Put on my shape' : 'Add this shape'; $('off').hidden = !mine.some(m => m.dressed);
  $('where').textContent = few ? (few > 1 ? `${few} shapes in After Effects` : 'Your shape in After Effects') : L[now].name;
}
['length', 'shape', 'words', 'font', 'how'].forEach(id => { $(id).oninput = () => { labels(); from = performance.now(); }; });
$('round').oninput = () => { touched = true; labels(); };
$('sound').onchange = () => { const s = soundOf($('sound').value); if (s) play(s); };

// ---------- preview ----------
const span = () => mine.length ? Math.min(6, mine[0].end - mine[0].start) : +$('length').value;
const corners = kind => kind === 'rect' || touched ? +$('round').value : 0; // other drawings keep their own corners unless asked
function state(W, H, t) {
  const m = mine[0], kind = m ? m.kind : $('shape').value;
  return { look: L[now], how: $('how').value, t, len: span(), u: Math.min(W, H) / 1080, set, colours, kind, round: corners(kind), words: m ? m.words : $('words').value, box: m ? { cx: m.cx / comp.W, cy: m.cy / comp.H, w: m.w / comp.W, h: m.h / comp.H } : box };
}
let last = 0, over = false;
function frame(ms) {
  requestAnimationFrame(frame); if (!E || exporting || E.gl.isContextLost() || ms - last < 28) return; last = ms;
  const cv = $('preview'), W = cv.width, H = cv.height, g = cv.getContext('2d'), len = span(), t = still ? Math.min(1, len / 2) : ((ms - from) / 1000) % (len + 0.4), o = state(W, H, Math.max(0, t));
  o.pic = own ? own.pic : sample(W, H, true); o.key = own ? own.key : 'scene' + W; o.media = media.pic || sample(640, 400, false);
  const r = draw(W, H, o); E.paint(g, t < len ? r.look.pic : r.below);
  if (over && !mine.length) { const b = shapeOf(o, W, H).box, x = b.cx - b.w / 2, y = b.cy - b.h / 2; g.lineWidth = 1.5; [['#000', 0], ['#fff', 5]].forEach(([c, d]) => { g.strokeStyle = c; g.setLineDash([5, 5]); g.lineDashOffset = d; g.strokeRect(x, y, b.w, b.h); }); g.setLineDash([]); g.fillStyle = '#4aa3ff'; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, c]) => g.fillRect(x + b.w * a - 5, y + b.h * c - 5, 10, 10)); }
  animateHover(ms);
}
// Drag inside the shape to move it, its edge to resize it, anywhere else to draw a new one
const cv = $('preview');
const spot = e => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / cv.width, r.height / cv.height); return [(e.clientX - r.left - (r.width - cv.width * k) / 2) / k / cv.width, (e.clientY - r.top - (r.height - cv.height * k) / 2) / k / cv.height]; };
const grip = ([x, y]) => { const w = $('shape').value === 'text' ? shapeOf(state(cv.width, cv.height, 0), cv.width, cv.height).box.w / cv.width : box.w, dx = Math.abs(x - box.cx) - w / 2, dy = Math.abs(y - box.cy) - box.h / 2, tx = 16 / cv.width, ty = 16 / cv.height, h = Math.abs(dx) < tx && dy < ty, v = Math.abs(dy) < ty && dx < tx; return { h, v, move: !h && !v && dx < 0 && dy < 0 }; };
cv.onpointerenter = cv.onfocus = () => { over = true; }; cv.onpointerleave = cv.onblur = () => { over = false; };
cv.onpointerdown = e => {
  if (mine.length) return; const p = spot(e), b = Object.assign({}, box), k = grip(p); let fx = b.cx - Math.sign(p[0] - b.cx) * b.w / 2, fy = b.cy - Math.sign(p[1] - b.cy) * b.h / 2; // the corner that stays
  if (!k.h && !k.v && !k.move) { [fx, fy] = p; k.h = k.v = true; }
  cv.setPointerCapture(e.pointerId);
  cv.onpointermove = m => { const q = spot(m); if (k.move) { box.cx = b.cx + q[0] - p[0]; box.cy = b.cy + q[1] - p[1]; } else { if (k.h) { box.w = Math.max(0.04, Math.abs(q[0] - fx)); box.cx = (q[0] + fx) / 2; } if (k.v) { box.h = Math.max(0.02, Math.abs(q[1] - fy)); box.cy = (q[1] + fy) / 2; } } };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = hint; }; e.preventDefault(); cv.focus();
};
const hint = e => { const k = grip(spot(e)); cv.style.cursor = mine.length ? '' : k.move ? 'move' : k.h && k.v ? 'nwse-resize' : k.h ? 'ew-resize' : k.v ? 'ns-resize' : 'crosshair'; };
cv.onpointermove = hint;
cv.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || mine.length) return; e.preventDefault(); if (e.shiftKey) { box.w = Math.max(0.04, box.w + d[0] * 0.02); box.h = Math.max(0.02, box.h + d[1] * 0.02); } else { box.cx += d[0] * 0.01; box.cy += d[1] * 0.01; } };
$('shape').addEventListener('input', () => { if ($('shape').value === 'circle') { box.w = Math.min(box.w, 0.6); box.h = box.w * cv.width / cv.height; } if ($('shape').value === 'text') box.h = Math.min(box.h, 0.12); });
$('wide').onclick = () => { own = null; wide = !wide; sized(wide ? 640 : 360, wide ? 360 : 640); };
function sized(W, H) { cv.width = W; cv.height = H; $('own').setAttribute('aria-pressed', !!own); $('wide').setAttribute('aria-pressed', !own && wide); if ($('shape').value === 'circle') box.h = box.w * W / H; tiles.forEach((b, i) => tile(i, b.querySelector('canvas').getContext('2d'), 160, 100, null)); }

// ---------- the app ----------
$('own').onclick = () => busy(async () => {
  say('Reading your picture', null);
  const info = await readTimeline(), f = await playhead(info), u = await pictureUnder(info, f, f + 1);
  try { const pic = toCanvas(await u.at(0), 640), small = document.createElement('canvas'), k = Math.max(160 / pic.width, 100 / pic.height); small.width = 160; small.height = 100; small.getContext('2d').drawImage(pic, (160 - pic.width * k) / 2, (100 - pic.height * k) * 0.3, pic.width * k, pic.height * k); own = { pic, small, key: 'own' + Date.now() }; } finally { u.close(); }
  if (isAE) await see().catch(() => {});
  sized(own.pic.width, own.pic.height); labels(); say('');
});
// After Effects: which shapes are selected
async function see() {
  mine = []; const [c, ...rows] = (await host('cpShapes()')).split('\n').map(r => r.split('\t'));
  comp = { W: +c[0], H: +c[1], length: +c[2], time: +c[3] };
  mine = rows.map(r => ({ index: +r[0], kind: r[1], cx: +r[2], cy: +r[3], w: +r[4], h: +r[5], turn: +r[6], start: +r[7], end: +r[8], dressed: r[9] === '1', own: +r[10], words: decodeURIComponent(r[11] || '') }));
}
if (isAE) document.documentElement.onmouseenter = () => { if (!exporting) see().catch(() => {}).then(labels); }; // a wrong selection is explained when the button is pressed
const choosePicture = async () => { media = await pickMedia() || media; };
$('picture').onclick = () => busy(choosePicture);

async function addAE(look) {
  await see(); const { W, H } = comp, how = $('how').value, u = Math.min(W, H) / 1080, end = Math.min(comp.time + +$('length').value, comp.length);
  const rows = mine.length ? mine : [{ index: 0, kind: $('shape').value, cx: box.cx * W, cy: box.cy * H, w: box.w * W, h: box.h * H, own: box.w * W, turn: 0, start: comp.time, end }];
  if (look.noText && rows.some(r => r.kind === 'text')) throw new Error(`${look.name} needs a drawn shape. It does not work on text.`);
  const items = rows.map(r => Object.assign({ layer: r.index, cx: r.cx, cy: r.cy, w: r.w, h: r.h, circle: r.kind === 'circle', start: r.start, end: r.end }, Shapes.forApp(Shapes.arrive(look, how), { W, H, u, t: Math.max(0, Math.min(comp.time, r.end) - r.start), length: r.end - r.start, set, colours, box: r, round: corners(r.kind) / 100 * Math.min(r.w, r.h) / 2 * r.own / r.w })));
  if ($('person').checked) {
    const info = await readTimeline();
    for (const [i, r] of rows.entries()) {
      const f0 = Math.max(0, Math.round(r.start * info.fps)), n = Math.min(Math.round(r.end * info.fps), Math.round(info.length * info.fps)) - f0, person = await tryPerson(() => personUnder(info, f0, f0 + n, { grid: 1280 })); if (!person) continue;
      const file = path.join(outFolder(info, 'Graphics'), stampName(`${look.name} person ${i + 1}`) + '.mov');
      try { await personMatte(info, file, n, person); } finally { person.close(); }
      items[i].front = { path: file, start: f0 / info.fps, files: [...new Set((await clipsUnder(info, f0, f0 + n, true)).parts.map(p => p.c.file))] };
    }
  }
  say('Building the layers', null);
  const gone = await host(`cpLook(${sendJson('look', { name: look.name, items, media: look.kind === 'Picture' ? media.path : '' })})`), start = rows[0].start;
  await see().catch(() => {}); labels();
  return { start, note: gone ? ` This version of After Effects does not have: ${gone}.` : ' Move, resize or animate your shape and the look follows. Its sliders are in Effect Controls.' };
}
async function addClip(look) {
  const info = await readTimeline(), { W, H } = info, first = change ? Math.round(await startAt() * info.fps) : await playhead(info), n = Math.min(Math.round(+$('length').value * info.fps), Math.round(info.length * info.fps) - first), u = Math.min(W, H) / 1080, o = state(W, H, 0), file = path.join(outFolder(info, 'Graphics'), stampName(look.name) + '.mov');
  if (n < 2) throw new Error('The playhead is at the end. Move it back a little, then try again.');
  const below = await pictureUnder(info, first, first + n), feed = look.kind === 'Picture' ? await mediaFrames(media.path, info.rate, Math.max(o.box.w * W, o.box.h * H) * 2) : null; o.len = n / info.fps; o.u = u; o.box = Object.assign({}, o.box);
  try {
    const paint = async (g, f) => { const pic = await below.at(f), m = feed && await feed.at(f), r = draw(W, H, Object.assign({}, o, { t: f / info.fps, pic, key: 'out' + f, media: m })); g.clearRect(0, 0, W, H); E.paint(g, E.over(r.look, r.below)); };
    await writeClip(info, file, 0, n, $('person').checked ? await tuck(info, first, n, paint) : paint, 'Drawing the look');
  } finally { below.close(); if (feed) feed.close(); }
  await files([[file, first / info.fps, n / info.fps, 'video']]);
  return { start: first / info.fps, note: ' It is made from the picture under it. If you change that clip later, open this one with Change clip and press Update clip.' };
}
$('add').onclick = () => busy(async () => {
  const look = L[now]; say('Reading the timeline', null); personNote = '';
  if (look.kind === 'Picture' && !media.path) { await choosePicture(); if (!media.path) throw new Error('Choose a picture or video for the shape first.'); }
  if (!isAE && !E) throw new Error('This needs a graphics card with WebGL 2.');
  exporting = true;
  try {
    const r = await (isAE ? addAE(look) : addClip(look)), s = soundOf($('sound').value); if (s && !change) await files([[path.join(HERE, 'sounds', s.file), r.start, s.length, 'audio']]);
    say(added(look.name) + r.note + personNote);
  } finally { exporting = false; }
});
$('off').onclick = () => busy(async () => { await host('cpLookOff()'); await see().catch(() => {}); labels(); say('The look is off. Your shape is as you drew it.'); });

if (!isAE) changeable(() => ({ name: L[now].name, set, colours, box, touched, media: media.path, controls: readControls() }), async s => { // in After Effects the look stays on the shape and can be changed there
  $('shape').querySelector('[value=text]').hidden = false; choose(named(L, s.name), s); setControls(s.controls); box = Object.assign({}, s.box); touched = s.touched; labels(); media = await mediaAgain(s.media); return goneNote(media);
});

Shapes.ARRIVE.forEach(n => $('how').add(new Option(n === 'None' ? 'At once' : n, n)));
Object.entries(Styles.FONTS).forEach(([id, f]) => $('font').add(new Option(f.name, id)));
soundMenu();
Render.loadFonts().then(() => {
  tiles = wall(L.map(l => l.name), tile, choose);
  filter($('cats'), new Set(L.map(l => l.kind)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && L[i].kind !== n; }));
  choose(0); requestAnimationFrame(frame);
});
