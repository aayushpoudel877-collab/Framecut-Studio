// Finds the person, pet or product in the footage and puts one see-through clip above it: a new background, an outline or an effect on the body.
const L = Cutout.LOOKS, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let E = null, now = 0, set = {}, colours = {}, words = '', from = 0, wide = false, exporting = false, own = null, media = { path: '', pic: null };
const start = () => { E = Looks.Engine(); E.back = () => { start(); redraw(); }; };
try { start(); if (!E.deep) { E = null; throw new Error('This panel needs a newer graphics card or driver.'); } } catch (e) { say(e.message, undefined, true); }
const face = (size, text, id = 'anton') => `${size}px "CP-${Render.isDev(text) ? Styles.FONTS[id].dev : id}"`;

// ---------- the drawn person, until the user looks at their own frame ----------
const { figure } = Scenes;
const sheets = {};
// The drawn person as a frame for the looks: picture, cover and place
function sample(slot, W, H, t) {
  const s = sheets[slot] || (sheets[slot] = { slot, pic: document.createElement('canvas'), mask: document.createElement('canvas') }), key = [slot, W, H, t.toFixed(3)].join(); if (s.key === key) return s;
  s.key = key; for (const c of [s.pic, s.mask]) { c.width = W; c.height = H; } Scenes.show(s.pic.getContext('2d'), W, H, { cover() {} }, 0); figure(s.pic.getContext('2d'), W, H, t); figure(s.mask.getContext('2d'), W, H, t, true);
  const k = Math.min(H * 0.9, W * 1.25) / H; s.who = { x: 0.5 + Math.sin(t * 1.6) * 0.035, chin: 1 - 0.36 * k, half: 0.3 * k * H / W, top: 1 - 0.78 * k, cut: true }; return s;
}
const boards = {}, board = (W, H) => { const k = W + 'x' + H; if (!boards[k]) { const c = boards[k] = document.createElement('canvas'), g = c.getContext('2d'), n = Math.max(6, Math.round(H / 26)); c.width = W; c.height = H; for (let y = 0; y < H; y += n) for (let x = 0; x < W; x += n) { g.fillStyle = (x + y) / n % 2 ? '#8b8b8b' : '#b9b9b9'; g.fillRect(x, y, n, n); } } return boards[k]; };
const other = {}, before = (W, H) => { const k = W + 'x' + H; if (!other[k]) { const c = other[k] = document.createElement('canvas'); c.width = W; c.height = H; Scenes.show(c.getContext('2d'), W, H, { cover() {} }, 0.9); } return other[k]; }; // the clip before the cut
// A busy street behind the drawn person, from the last picture to this one
const stays = s => s.fast ? Math.sqrt(s.trail / 100 * 0.93) : -1, blank = document.createElement('canvas'), streets = {}; // two moments for every frame
function street(slot, W, H, u, t, s, rest) {
  const was = streets[slot], again = rest || !was || t <= was.t || t - was.t > 0.3, step = again ? 0.04 : t - was.t, c = was ? was.c : document.createElement('canvas'), n = rest ? 8 : 2; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } streets[slot] = { t, c };
  for (let i = 1; i <= n; i++) { Scenes.street(c.getContext('2d'), W, H, 3 + (t + step * (i / 2 - n / 2)) * s.fast); Cutout.flow(E, slot, W, H, u, c, blank, stays(s), again && i === 1); }
}
// A look over the picture it belongs to
function show(g, W, H, look, fr, o) {
  if (E && look.world && !own) street(fr.slot, W, H, o.u || Math.min(W, H) / 1080, o.t, o.set, o.rest);
  g.drawImage(look.hide ? board(W, H) : look.next ? before(W, H) : fr.pic, 0, 0, W, H);
  if (E) E.paint(g, Cutout.draw(E, look, Object.assign({ W, H, u: Math.min(W, H) / 1080, who: fr.who, edge: +$('edge').value, face, world: !own }, o), fr));
}

// ---------- the wall ----------
const span = l => l.next ? 0.6 : 4;
function tile(i, g, W, H, sec) {
  const l = L[i], rest = sec === null, len = l.next ? 1 : 4, t = rest ? l.next ? 0.62 : l.name === 'Blow away' ? 1.1 : l.name === 'Made of dust' ? 2.9 : l.kind === 'Crowd' ? 2.6 : /^Burn|^Scan/.test(l.name) ? l.name === 'Burn away' ? 3.3 : 0.55 : 1.3 : sec % (len + 0.3), fr = own ? own.tile : sample(rest ? 'tile' : 'hover', W, H, rest ? 0.4 : l.world ? l.hold(sec, l.set) : sec);
  show(g, W, H, l, fr, { t: Math.min(t, len), len, set: l.set, colours: l.colours, u: H / 1080 * 1.7, media: media.pic || before(320, 200), mediaKey: media.path, words: l.words, edge: 0, rest });
}
let tiles = [];

// ---------- the look and its settings ----------
function choose(i, saved = {}) {
  const was = L[now], l = L[now = i]; set = Object.assign({}, l.set, saved.set); colours = Object.assign({}, l.colours, saved.colours); words = saved.words || l.words || '';
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  knobs($('fields'), set, colours, Cutout.SLIDERS, Cutout.COLOURS);
  if (l.words) { const a = document.createElement('label'), f = document.createElement('textarea'); f.rows = l.sheet ? 4 : 2; f.value = words; f.oninput = () => { words = f.value; }; a.append('Words', f); $('fields').prepend(a); }
  if (!!was.next !== !!l.next || !$('seconds').textContent) { Object.assign($('length'), l.next ? { min: 0.3, max: 2 } : { min: 0.5, max: 30 }); $('length').value = span(l); }
  labels(); from = performance.now();
}
const partOf = l => l.next ? 'clip' : l.world ? 'head' : $('range').value; // a world at another speed starts at the playhead
function labels() {
  const l = L[now], part = partOf(l); $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; $('edging').textContent = ($('edge').value > 0 ? '+' : '') + $('edge').value;
  $('for-range').hidden = !!l.next || !!l.world; $('for-length').hidden = !l.next && part !== 'head'; $('for-fade').hidden = !!l.safe || !!l.next || !!l.hide; $('for-edge').hidden = !!l.safe; $('picture').hidden = !l.media;
  $('add').textContent = l.next ? 'Add before the next clip' : l.hide ? 'Remove background' : 'Cut out'; $('where').textContent = l.name;
}
['length', 'range', 'fade'].forEach(id => { $(id).oninput = () => { labels(); from = performance.now(); }; }); $('edge').oninput = labels;
$('sound').onchange = () => { const s = soundOf($('sound').value); if (s) play(s); };
$('who').onchange = () => { if (own) $('own').click(); };

// ---------- preview ----------
let last = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (!E || exporting || E.gl.isContextLost() || ms - last < 28) return; last = ms;
  const cv = $('preview'), W = cv.width, H = cv.height, l = L[now], len = l.next ? +$('length').value : 4, t = still ? Math.min(1.3, len / 2) : (ms - from) / 1000 % (len + 0.4);
  show(cv.getContext('2d'), W, H, l, own || sample('main', W, H, still ? 0.4 : l.hold ? l.hold(t, set) : t), { t: Math.min(t, len), len, set, colours, words, fade: $('fade').checked, media: media.pic || before(W, H), mediaKey: media.path + W });
  animateHover(ms);
}
function sized(W, H) { const c = $('preview'); c.width = W; c.height = H; $('own').setAttribute('aria-pressed', !!own); $('wide').setAttribute('aria-pressed', !own && wide); redraw(); }
$('wide').onclick = () => { own = null; wide = !wide; sized(wide ? 640 : 360, wide ? 360 : 640); };

// ---------- the footage ----------
const how = () => ({ who: $('who').value, grid: 1024 });
const nobody = () => new Error($('who').value === 'person' ? 'No person was found there. Move the playhead to a frame where they are seen, or choose "Pet or product".' : 'Nothing was found there that stands out from its background.');
const copy = (c, W = c.width, H = c.height, x = 0, y = 0, w = W, h = H) => { const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, h); return o; };
$('own').onclick = () => busy(async () => {
  say('Reading your picture', null);
  const info = await readTimeline(), f = await playhead(info), f0 = Math.max(0, f - 5), u = await pictureUnder(info, f, f + 1); let pic; // a few frames before it help the finder
  try { pic = toCanvas(await u.at(0), 640); } finally { u.close(); }
  const p = await personUnder(info, f0, f + 1, how());
  try {
    if (p.top === null) throw nobody(); const who = Object.assign(seats(p, f + 1 - f0, info.fps)(f - f0), { top: p.top }), mask = copy(p.cut(f - f0)), key = 'own' + Date.now();
    // the tiles show the head and shoulders
    const k = Math.max(160 / pic.width, 100 / pic.height, Math.min(1, 62 / Math.max(20, (who.chin - who.top) * pic.height))), w = pic.width * k, h = pic.height * k, x = Math.min(0, Math.max(160 - w, 80 - who.x * w)), y = Math.min(0, Math.max(100 - h, 14 - who.top * h));
    own = { slot: 'main', key, pic, mask, who, tile: { slot: 'tile', key, pic: copy(pic, 160, 100, x, y, w, h), mask: copy(mask, 160, 100, x, y, w, h), who: { x: (who.x * w + x) / 160, chin: (who.chin * h + y) / 100, half: who.half * w / 160, top: (who.top * h + y) / 100 } } };
  } finally { p.close(); }
  sized(own.pic.width, own.pic.height); say('');
});
const chooseMedia = async () => { media = await pickMedia() || media; redraw(i => L[i].media); };
$('picture').onclick = () => busy(chooseMedia);

// The world behind the person, k times as fast, for n frames from f0. step(f, take) gives take(picture, person) every moment of it in frame f
async function worldUnder(info, f0, n, k) {
  const { c } = (await clipsUnder(info, f0, f0 + 1, true)).parts[0], end = Math.min(c.end, info.length), room = end - c.start, len = n / info.fps; if (c.still) throw new Error('This clip is a photo, so nothing moves in it.');
  k = Math.min(k, room / len); if (k < 1.2) throw new Error(`This clip is ${room.toFixed(1)} seconds long, which is not enough footage for a faster world. Choose a shorter length.`);
  const fps = info.fps * 2 / k, fast = Object.assign({}, info, { fps, rate: Math.round(fps * 1000) + '/1000', mix: 4 }), a = Math.max(c.start, Math.min(f0 / info.fps, end - len * k)) * fps, person = await personUnder(fast, a, a + n * 2, { who: $('who').value, grid: 384 }), pics = await pictureUnder(fast, a, a + n * 2);
  return { k, close() { person.close(); pics.close(); }, async step(f, take) { for (const i of [f * 2, f * 2 + 1]) take(await pics.at(i), person.cut(i)); } };
}
// Draws the look over frames f0 to f1. Returns the clip and the footage it was made from.
async function make(info, look, f0, f1) {
  const { W, H, fps } = info, end = Math.round(info.length * fps), n = f1 - f0;
  if (look.next && f1 >= end) throw new Error('There is no clip after this one. Put the playhead on the clip before a cut.');
  if (n < 2) throw new Error('This part is too short. Move the playhead back a little, then try again.');
  const a = look.next ? f1 : f0, z = look.next ? Math.min(end, f1 + 1) : f1, person = await personUnder(info, a, z, how()), file = path.join(outFolder(info, 'Cutouts'), stampName(look.name) + '.mov'); let below = null, feed = null, world = null;
  exporting = true;
  try {
    if (person.top === null) throw nobody(); const seat = seats(person, z - a, fps); below = await pictureUnder(info, a, z);
    if (look.world && set.fast) world = await worldUnder(info, a, n, set.fast);
    if (look.media) feed = await mediaFrames(media.path, info.rate, Math.max(W, H) * 1.5);
    const o = { W, H, u: Math.min(W, H) / 1080, len: n / fps, set, colours, words, edge: +$('edge').value, fade: $('fade').checked, face };
    const files = [...new Set(below.clips.map(c => c.file))]; if (snapped) snapped.files = files;
    await writeClip(info, file, 0, n, async (g, f) => {
      const t = f / fps, s = look.next ? 0 : look.hold ? Math.min(n - 1, Math.round(look.hold(t, set) * fps)) : f, pic = await below.at(s), m = feed && await feed.at(f), more = (p, who) => Cutout.flow(E, 'out', W, H, o.u, p, who, stays(set), false);
      if (world) await world.step(f, more); else if (look.world) more(pic, person.cut(s));
      const r = Cutout.draw(E, look, Object.assign({}, o, { t, world: true, who: Object.assign(seat(s), { top: person.top }), media: m, mediaKey: f }), { slot: 'out', key: file + s, pic, mask: person.cut(s) });
      g.clearRect(0, 0, W, H); E.paint(g, r);
    }, 'Drawing the cutout', !!look.world && !o.fade);
    return { file, files, note: world && world.k < set.fast - 0.1 ? ` The world runs ${world.k.toFixed(1)} times as fast, because the clip has no more footage.` : '' };
  } finally { exporting = false; Cutout.done('out'); person.close(); if (world) world.close(); if (below) below.close(); if (feed) feed.close(); }
}
const tell = (look, left, note = '') => say(added(look.name, ' above your clip') + (look.hide ? left ? ` ${left === 1 ? 'One clip goes' : left + ' clips go'} on outside this part and could not be switched off. Cut there and switch off the piece under the cutout.` : ' The clip under it is switched off. Put any background below.' : ' Keep the clip under it where it is: you see it through the cutout.') + note);
$('add').onclick = () => busy(async () => {
  const look = L[now]; if (!E) throw new Error('This panel needs a graphics card with WebGL 2.'); say('Reading the timeline', null);
  if (look.media && !media.path) { await chooseMedia(); if (!media.path) throw new Error('Choose a picture or video for the background first.'); }
  const info = await readTimeline(), { fps } = info, end = Math.round(info.length * fps), part = partOf(look), len = Math.max(2, Math.round(+$('length').value * fps));
  if (change) return redo(info, look, part === 'head' || look.next ? len : 0);
  const at = await playhead(info); let f0 = 0, f1 = end, under = null;
  if (part === 'clip') { const u = await clipsUnder(info, at, at + 1, true), c = u.parts[0].c; f0 = Math.max(0, Math.round(c.start * fps)); f1 = Math.min(end, Math.round(c.end * fps)); if (look.next) { under = u.parts.map(p => p.c.file); f0 = Math.max(f0, f1 - len); } }
  if (part === 'head') { f0 = at; f1 = Math.min(end, at + len); }
  const { file, files: found, note } = await make(info, look, f0, f1), left = +await host(`cpAbove(${sendJson('cutout', { path: file, start: f0 / fps, end: f1 / fps, files: under || found, hide: look.hide ? 1 : 0 })})`), s = soundOf($('sound').value);
  if (s) await files([[path.join(HERE, 'sounds', s.file), f0 / fps, s.length, 'audio']]);
  tell(look, left, note);
});
// A new look in the place of the one that was opened. len: its new length in frames, or 0 to keep it
let opened = null;
async function redo(info, look, len) {
  const { fps } = info, old = L[named(L, opened.name)], was = Math.round(change.length * fps);
  if (!!old.next !== !!look.next) throw new Error(`${look.name} goes ${look.next ? 'before a cut' : 'over a clip'}, so it cannot take the place of ${old.name}. Pick another look, or press Stop changing.`);
  let f0 = Math.round(await startAt() * fps), f1 = f0 + was, shown = old, left = 0, note = '';
  const hide = on => host(`cpHide(${sendJson('hide', { files: opened.files, start: f0 / fps, end: f1 / fps, hide: on })})`);
  if (old.hide) await hide(0); // the footage under it was switched off
  const a = look.next ? f1 - len : f0, z = look.next || !len ? f1 : Math.min(Math.round(info.length * fps), f0 + len);
  try { const made = await make(info, look, a, z), { file } = made; note = made.note; await swap(file, (z - a) / fps, (a - f0) / fps); opened = snapped; shown = look; f1 = z; } finally { if (shown.hide) left = +await hide(1); }
  tell(look, left, note);
}
changeable(() => ({ name: L[now].name, set, colours, words, media: media.path, controls: readControls() }), async s => {
  opened = s; $('who').value = s.controls.who; choose(named(L, s.name), s); setControls(s.controls); media = await mediaAgain(s.media); redraw(i => L[i].media); return goneNote(media);
});

soundMenu();
Render.loadFonts().then(() => {
  tiles = wall(L.map(l => l.name), tile, choose);
  filter($('cats'), new Set(L.map(l => l.kind)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && L[i].kind !== n; }));
  choose(1); requestAnimationFrame(frame);
});
