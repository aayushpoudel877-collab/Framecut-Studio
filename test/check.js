// node test/check.js : caption logic, preset data and the host scripts against stand-ins.
if (!process.execArgv.includes('--expose-internals')) process.exit(require('child_process').spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' }).status); // for es3.js
const assert = require('assert'), fs = require('fs'), path = require('path');
assert.deepStrictEqual(require('./es3.js')(fs.readFileSync(path.join(__dirname, '..', 'host.jsx'), 'utf8')), [], 'Adobe would read host.jsx differently');
const C = require('../captions.js'), S = require('../styles.js'), { premiere, afterEffects } = require('./fake-host.js');
const w = (t, s, e, k) => ({ t, s, e, k });

// The scripts of a page share their names, so one name used twice stops the whole page
for (const page of fs.readdirSync(path.join(__dirname, '..')).filter(f => f.endsWith('.html'))) {
  const src = [...fs.readFileSync(path.join(__dirname, '..', page), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => fs.readFileSync(path.join(__dirname, '..', m[1]), 'utf8'));
  assert(src.length > 3, page); assert.doesNotThrow(() => new (require('vm').Script)(src.join('\n')), page);
}

// grouping
let g = C.group([w('This', 0, .2), w('is', .2, .3), w('great.', .3, .6), w('Next', .7, .9), w('one', 2, 2.2)], 4);
assert.deepStrictEqual(g.map(c => c.words.map(x => x.t).join(' ')), ['This is great.', 'Next', 'one'], 'breaks after a sentence and at a pause');
assert.strictEqual(g[0].key, 2, 'key word is not a filler word');
g.forEach((c, i) => assert(c.end > c.start && (!g[i + 1] || c.end <= g[i + 1].start), 'captions never overlap'));
assert.strictEqual(C.group([w('big', 0, 1, true), w('elephant', 1, 2)], 4)[0].key, 0, 'a picked key word wins');
assert.strictEqual(C.group([], 4).length, 0);
assert.deepStrictEqual(C.group('one two three four five'.split(' ').map((x, i) => w(x, i / 4, i / 4 + .25)), 4).map(c => c.words.length), [3, 2], 'no lonely last word');
// messy times
const t = C.tidy([w(' a ', 1, 1), w('', 1, 2), w('b', .5, .4), w('c', 1.02, 2)]);
assert.strictEqual(t.map(x => x.t).join(''), 'abc');
t.forEach((x, i) => assert(x.e > x.s && (!i || x.s > t[i - 1].s)));
// letters
assert.strictEqual(C.roman('यो भिडियो SIMPLE छ'), 'yo bhidiyo SIMPLE chha');
assert.strictEqual(C.roman('नमस्ते'), 'namaste');
assert.strictEqual(C.clean('wait,'), 'wait'); assert.strictEqual(C.clean('why?'), 'why?');
assert(C.srt(g).startsWith('1\n00:00:00,000 --> 00:00:00,700\nThis is great.\n'));
// presets
assert(S.PRESETS.length >= 36);
assert.strictEqual(new Set(S.PRESETS.map(p => p.name)).size, S.PRESETS.length);
S.PRESETS.forEach(p => { for (const [k, m] of [['font', S.FONTS], ['side', S.FONTS], ['layout', S.LAYOUTS], ['light', S.LIGHTS], ['box', S.BOXES], ['motion', S.MOTIONS]]) assert(p[k] in m, `${p.name}: ${k}`); });
Object.values(S.FONTS).forEach(f => { assert(fs.existsSync(path.join(__dirname, '../fonts', f.file + '.ttf')), f.file); assert(S.FONTS[f.dev]); });

// host scripts
const ok = r => { assert(r.startsWith('OK\n'), decodeURIComponent(r)); return r.slice(3); };
const err = r => { assert(r.startsWith('ERR\n'), r); return decodeURIComponent(r.slice(4)); };
const media = [{ file: __filename, start: 2, end: 12, from: 5 }];
for (const make of [premiere, afterEffects]) {
  const h = make(media), [head, clip] = ok(h.run('cpInfo()')).split('\n').map(l => l.split('\t').map(decodeURIComponent));
  assert.strictEqual(head[0], h.name); assert.strictEqual(+head[3] / +head[4], 30);
  assert.deepStrictEqual([clip[0], ...clip.slice(1).map(Number)], [__filename, 2, 12, 5, 1]);
}
const me = JSON.stringify(__filename);
let p = premiere(media, { usedTracks: 2, tracks: 2 });
ok(p.run(`cpPlace(${me}, 1.5, 1)`));
assert.deepStrictEqual(p.log, [['track added'], ['alpha', 1], ['place', __filename, 1.5]], 'full timeline gets a new track');
ok(p.run(`cpPlace(${me}, 5, 1)`)); assert.strictEqual(p.video.numTracks, 3, 'a second clip shares that track');
ok(p.run(`cpPlace(${me}, 5.5, 1)`)); assert.strictEqual(p.video.numTracks, 4, 'an overlapping clip does not write over the first');
p = premiere(media, { usedTracks: 1, tracks: 3 });
ok(p.run(`cpPlace(${me}, 0, 1)`)); assert.strictEqual(p.video[1].clips.numItems, 1, 'uses the empty track just above the footage');
ok(p.run(`cpCaptionTrack(${JSON.stringify(__filename)})`)); assert.strictEqual(p.log.pop()[0], 'captions');
p.app.project.activeSequence = null; assert(/Open the sequence/.test(err(p.run('cpInfo()'))));
const a = afterEffects(media);
ok(a.run(`cpPlace(${JSON.stringify(__filename)}, 1.5, 1)`)); assert.strictEqual(a.comp.list[1].startTime, 1.5);
a.app.project.activeItem = null; assert(/composition/.test(err(a.run('cpInfo()'))));
// transitions and sounds
const { TRANSITIONS } = require('../transitions.js'), sounds = JSON.parse(fs.readFileSync(path.join(__dirname, '../sounds/sounds.json'), 'utf8'));
const credits = fs.readFileSync(path.join(__dirname, '../sounds/CREDITS.md'), 'utf8');
assert(TRANSITIONS.length >= 36);
TRANSITIONS.forEach(x => assert(sounds.some(s => s.file === x.sound + '.wav'), `${x.name}: no sound ${x.sound}`));
sounds.forEach(s => { assert(fs.existsSync(path.join(__dirname, '../sounds', s.file)), s.file); assert(credits.includes(`| ${s.file} |`), 'no source for ' + s.file); assert(s.peak <= s.length + 0.1); });
const tmp = path.join(require('os').tmpdir(), 'caption-panel-check.json'), T = JSON.stringify(tmp);
const move = cut => fs.writeFileSync(tmp, JSON.stringify({ name: 'x', cuts: [cut], a: [[-0.1, 1, 0, 0, 0, 0], [-0.05, 2, 0.2, 0, 10, 20]], b: [[0, 2, -0.2, 0, -10, 20], [0.1, 1, 0, 0, 0, 0]] }));
p = premiere(media, { seconds: 10 });
assert.deepStrictEqual(ok(p.run('cpCuts()')), '5.4\n5\t2.5');
move(5); assert.strictEqual(ok(p.run(`cpMove(${T})`)), '1\t0\t0');
const [c1, c2] = p.video[0].clips, m1 = c1.components[1].properties, m2 = c2.components[1].properties;
assert.deepStrictEqual(m1[1].keys, [[104.9, 100], [104.95, 200]], 'first clip: keys end at its out point, in source time');
assert.deepStrictEqual(m2[1].keys, [[105, 200], [105.1, 100]]); assert.deepStrictEqual(m1[0].keys[1][1], [0.7, 0.5]); assert.strictEqual(c1.components[2].properties[0].keys.length, 2);
assert.strictEqual(ok(p.run(`cpMove(${T})`)), '0\t1\t0', 'never touches clips that already have keyframes');
fs.writeFileSync(tmp, JSON.stringify([[__filename, 4.8, 0.4, 'video'], [__filename, 4.9, 0.5, 'audio']]));
ok(p.run(`cpFiles(${T})`)); assert(p.log.some(l => l[0] === 'audio track added') && p.log.some(l => l[0] === 'sound'), 'sound goes on a free track, not over the voice');
const ae = afterEffects([{ file: 'a', start: 0, end: 5 }, { file: 'b', start: 5, end: 10 }], { seconds: 10 });
assert.deepStrictEqual(ok(ae.run('cpCuts()')), '5.4\n5\t2.5');
move(5); assert.strictEqual(ok(ae.run(`cpMove(${T})`)), '1\t0\t0'); assert(ae.comp.list[2].adjustmentLayer); assert.strictEqual(ok(ae.run('cpCuts()')), '5.4\n5\t2.5', 'the adjustment layer is not a cut');
// effects
const { EFFECTS } = require('../effects-list.js'), { moveAt } = require('../transitions.js');
assert(EFFECTS.length >= 36); assert.strictEqual(new Set(EFFECTS.map(e => e.name)).size, EFFECTS.length);
EFFECTS.forEach(e => {
  assert(!e.sound || sounds.some(s => s.file === e.sound + '.wav'), `${e.name}: no sound ${e.sound}`);
  if (e.move) for (const len of [0.2, e.dur, 10]) for (let f = 0; f <= len * 30; f++) { const m = moveAt({ free: e.free, move: () => e.move(f / 30, len, 1.5) }, 0, 1080, 1920); assert(Object.values(m).every(Number.isFinite) && m.s >= (e.free ? 0.001 : 1), `${e.name} at ${f}`); }
});
fs.writeFileSync(tmp, JSON.stringify({ name: 'x', start: 6, length: 1, keys: [[0, 1, 0, 0, 0, 0], [0.5, 1.2, 0, 0, 3, 0]], pr: 'Invert', ae: 'ADBE Invert', set: { ae: { 1: 2 }, pr: { 0: 3 } } }));
p = premiere(media, { seconds: 10 });
assert.deepStrictEqual(ok(p.run('cpAt()')).split('\t').map(Number), [5.4, 10]);
ok(p.run(`cpShift(${T})`)); assert.deepStrictEqual(p.video[0].clips[1].components[1].properties[1].keys, [[106, 100], [106.5, 120]], 'keys count from the source start');
assert(/already has Motion/.test(err(p.run(`cpShift(${T})`))));
{ const was = fs.readFileSync(tmp, 'utf8'), d = JSON.parse(was); d.start = 7; fs.writeFileSync(tmp, JSON.stringify(d)); ok(p.run(`cpShift(${T})`)); assert.deepStrictEqual(p.video[0].clips[1].components[1].properties[1].keys, [[106, 100], [106.5, 120], [107, 120], [107.5, 144]], 'a later movement carries on from the first'); d.start = 6.2; fs.writeFileSync(tmp, JSON.stringify(d)); assert(/already has Motion/.test(err(p.run(`cpShift(${T})`)))); fs.writeFileSync(tmp, was); }
ok(p.run(`cpBuiltIn(${T})`)); assert.strictEqual(p.video[0].clips[1].components[2].properties[0].v, 3);
const count = ae.comp.list.length; ok(ae.run(`cpShift(${T})`)); ok(ae.run(`cpBuiltIn(${T})`)); assert.strictEqual(ae.comp.list.length, count + 2); assert.strictEqual(ae.comp.list[count + 1].outPoint, 7);
// one layer moves by a null object: in and out on the same layer share it, and the layer's own keyframes stay
{
  const a2 = afterEffects(media, { seconds: 10 }), l = a2.comp.list.find(x => x.inPoint <= 6 && x.outPoint > 6), send = o => fs.writeFileSync(tmp, JSON.stringify(Object.assign({ name: 'Pop in', free: true, start: 6, keys: [[0, 0.001, 0, 0, 0, 0], [0.5, 1, 0.1, 0, 5, 20]] }, o)));
  send({}); ok(a2.run(`cpShift(${T})`)); const n = l.parent, tr = n.property('ADBE Transform Group'); assert(/^Move /.test(n.name)); assert.deepStrictEqual(tr.property('ADBE Position').keys, [[6, 6.5], [[540, 960], [648, 960]]]); assert.deepStrictEqual(tr.property('ADBE Scale').keys[1][1], [100, 100]);
  send({ start: 7 }); ok(a2.run(`cpShift(${T})`)); assert.strictEqual(l.parent, n, 'the same null is used again');
  l.parent = { name: 'My logo' }; assert(/already attached/.test(err(a2.run(`cpShift(${T})`)))); l.parent = null; l.threeDLayer = true; assert(/2D layers/.test(err(a2.run(`cpShift(${T})`))));
}
// colour grading: made-up shots with known faults must come out neutral, brighter and separate
const G = require('../grade-core.js');
const pic = (tint, k, base) => { const o = new Uint8Array(64 * 36 * 3); for (let i = 0; i < 64 * 36; i++) { const v = base + k * ((i * 37) % 101) / 100, skin = i % 64 < 12; [1, 0.72, 0.56].forEach((s, c) => { o[i * 3 + c] = Math.min(255, 255 * v * (skin ? s : 1) * tint[c]); }); } return o; };
const meter = G.Meter(30), feed = (n, ...a) => { const p = pic(...a); for (let i = 0; i < n; i++) meter.add(p); };
feed(40, [1, 1, 1], 0.9, 0.05); feed(40, [0.8, 0.95, 1.2], 0.6, 0.1); feed(40, [1, 1, 1], 0.2, 0.02); meter.add(pic([1, 1, 1], 0.1, 0.9)); feed(30, [1, 1, 1], 0.2, 0.02);
assert.deepStrictEqual(meter.shots.slice(0, 3).map(x => x.from), [0, 40, 80], 'finds each cut'); assert(meter.shots.length <= 4, 'a camera flash is not many shots');
const [good, blue, darkShot] = meter.shots.map(G.correction), natural = G.LOOKS[0];
const grey = (p, c) => G.grader(p, natural, 1)(...c), cast = c => Math.abs(c[2] - c[0]);
assert(cast(grey(good, [0.5, 0.5, 0.5])) < 0.02, 'a neutral shot stays neutral');
assert(cast(grey(blue, [0.32, 0.38, 0.48])) < 0.08, 'most of the blue tint is gone'); assert(/blue/.test(blue.note));
assert(G.luma(...grey(darkShot, [0.12, 0.12, 0.12])) > 0.2, 'a dark shot is lifted'); assert(/brightened/.test(darkShot.note));
for (const l of G.LOOKS) { const fn = G.grader(good, l, 1); let was = -1; for (let i = 0; i <= 32; i++) { const c = fn(i / 32, i / 32, i / 32); assert(c.every(v => v >= 0 && v <= 1), l.name); assert(G.luma(...c) >= was - 1e-6, l.name + ' reverses brightness'); was = G.luma(...c); } }
assert.strictEqual(G.cube((r, g, b) => [r, g, b], 3).split('\n')[2], '0.50000 0.00000 0.00000', 'red changes fastest');
p = premiere([{ file: __filename }, { file: __filename, from: 5 }], { seconds: 10, tracks: 2, usedTracks: 1, real: true });
p.video[1].clips.push({ projectItem: { getMediaPath: () => 'C:\\x\\Captions\\a.mov' }, start: { seconds: 0 }, end: { seconds: 9 }, inPoint: { seconds: 0 }, components: { numItems: 0 } }); p.video[1].clips.numItems = 1;
const feet = ok(p.run('cpFootage()')).split('\n').map(l => l.split('\t')); assert.strictEqual(feet.length, 3, 'captions are not footage'); assert.strictEqual(+feet[2][4], 5);
{ // what is under a graphic: every frame knows where the clip is
  const under = ok(p.run('cpUnder(4, 4, 0.5)')).split('\n').map(l => l.split('\t')), near = (a, b) => a.split(' ').map(Number).forEach((v, i) => assert(Math.abs(v - b[i]) < 0.001, a));
  assert.deepStrictEqual(under.map(r => [r[1], r[3], r[4], r[5]].map(Number)), [[0, 1, 0, 2], [2, 1, 0, 2]]); assert(Math.abs(under[1][2] - 5) < 0.01); near(under[0][6], [1, 0, 0, 1, 540, 960, 0.5, 0.5]);
  const q = p.video[0].clips[0].components[1].properties; q[1].v = 200; q[4].vary = true; q[4].keys = [[4, 0], [4.5, 90]];
  const v = ok(p.run('cpUnder(4, 2, 0.5)')).split('\t')[6].split(' '); assert.strictEqual(v.length, 16); near(v.slice(0, 8).join(' '), [2, 0, 0, 2, 540, 960, 0.5, 0.5]); near(v.slice(8).join(' '), [0, 2, -2, 0, 540, 960, 0.5, 0.5]);
  q[1].v = 100; q[4].vary = false; q[4].keys = [];
  const a3 = afterEffects([{ file: 'a', start: 0, end: 5 }], { seconds: 10 }), l = a3.comp.list[0], up = a3.run('app.project.activeItem').layers.addNull(), t = up.property('ADBE Transform Group');
  t.property('ADBE Scale').value = [50, 50]; t.property('ADBE Rotate Z').value = 90; l.parent = up; l.property('ADBE Transform Group').property('ADBE Position').value = [640, 960]; near(ok(a3.run('cpUnder(1, 3, 0.1)')).split('\t')[6], [0, 0.5, -0.5, 0, 540, 1010, 0.5, 0.5]);
}
const src = p.video[0].clips[1].components[1].properties; src[1].v = 140; src[4].vary = true; src[4].keys = [[6, 0], [7, 9]];
fs.writeFileSync(tmp, JSON.stringify([{ id: 0, path: __filename, start: 0, end: 5 }, { id: 0, path: __filename, start: 5, end: 10 }]));
ok(p.run(`cpGraded(${T})`)); assert.strictEqual(p.video.numTracks, 3); assert.strictEqual(p.video[1].clips.numItems, 2, 'new track sits between footage and captions'); assert(/Captions/.test(p.video[2].clips[0].projectItem.getMediaPath()));
const copy = p.video[1].clips[1].components[0].properties; assert.strictEqual(copy[1].v, 140); assert.deepStrictEqual(copy[4].keys, [[1, 0], [2, 9]], 'keyframes follow');
fs.writeFileSync(tmp, JSON.stringify([{ id: 2, path: __filename, start: 5, end: 10 }]));
const ae2 = afterEffects([{ file: 'a', start: 0, end: 5 }, { file: 'b', start: 5, end: 10, from: 2 }], { seconds: 10 });
assert.strictEqual(+ok(ae2.run('cpFootage()')).split('\n')[2].split('\t')[4], 2); ok(ae2.run(`cpGraded(${T})`)); assert.strictEqual(ae2.comp.list[2].parent, ae2.comp.list[1]); assert.strictEqual(ae2.comp.list[2].above, ae2.comp.list[1]);
// auto-edit: beat, moments, plans
const Au = require('../auto-core.js'), trans = TRANSITIONS.map(x => x.name), effs = EFFECTS.map(x => x.name), { PRESETS: PS } = require('../styles.js');
for (const bpm of [92, 128, 140]) {
  const rate = 11025, n = rate * 40, s = new Float32Array(n), step = 60 / bpm; let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < n; i++) s[i] = rnd() * 0.03;
  for (let k = 0; 0.2 + k * step < 39; k++) { const at = Math.round((0.2 + k * step) * rate), loud = 0.2 + k * step > 20 ? 0.9 : 0.35; for (let i = 0; i < 1500; i++) s[at + i] += loud * Math.sin(i * 0.035) * Math.exp(-i / 400); }
  const g = Au.beat(s, rate), k = g.every / step; assert(Math.abs(k - Math.round(k)) < 0.01, `${bpm} bpm read as ${60 / g.every}`);
  const off = ((g.first - 0.2) / step % 1 + 1) % 1; assert(Math.min(off, 1 - off) < 0.07, `${bpm}: beats are off by ${off}`);
  const drop = Au.songStart(g, 8, 12) + 8 * g.every; assert(Math.abs(drop - 20) < 1.1, `${bpm}: drop at ${drop}`);
}
const film = (len, cutAt) => { const c = Au.Scan(64, 36, 10); for (let f = 0; f < len * 10; f++) c.add(pic([1, 1, 1], 0.6, f / 10 < cutAt ? 0.1 : 0.4)); return { len, scan: c }; };
const reel = [film(8, 4), film(3, 99), { len: Infinity, scan: film(0.1, 9).scan }];
Au.TEMPLATES.forEach(x => {
  [x.title || 'Poster', x.caps || 'Poster'].forEach(n => assert(PS.some(q => q.name === n), `${x.name}: no text style ${n}`)); [x.look, x.early || x.look].forEach(n => assert(G.LOOKS.some(l => l.name === n), n));
  x.cuts.concat(x.at || '').filter(Boolean).forEach(n => assert(trans.includes(n) || effs.includes(n), `${x.name}: no transition ${n}`)); (x.fx || []).concat(x.over || []).forEach(f => assert(effs.includes(f[0]), f[0]));
  if (x.kind === 'Talking') return;
  for (const len of [10, 15, 60]) {
    const plan = Au.montage(x, reel, { fps: 30, every: 0.47, length: len }); let at = 0;
    plan.shots.forEach(q => { assert.strictEqual(q.from, at, x.name + ': shots must touch'); assert(q.frames > 0 && q.map.length === q.frames && q.map.every((v, i) => v >= 0 && v < 1 && (!i || v >= q.map[i - 1]))); at += q.frames; if (q.clip === 0) assert(!(q.at < 3.9 && q.at + q.span > 4.15) || q.span > 3.9, x.name + ': shot crosses a cut'); if (isFinite(reel[q.clip].len)) assert(q.at + q.span <= reel[q.clip].len + 0.01); });
    assert.strictEqual(at, len * 30); assert.strictEqual(plan.shots.filter(q => q.drop).length, 1);
  }
});
const said = [['Hello', 1, 1.4], ['um', 1.5, 1.7], ['there', 1.75, 2.1], ['friends', 5, 5.6], ['bye', 5.7, 6]].map(([t, s, e]) => ({ t, s, e, clip: 0 }));
const chat = Au.talk(Au.TEMPLATES.find(x => x.name === 'Bold business'), reel, said, { fps: 30, length: 30 });
assert.strictEqual(chat.shots.length, 3, 'pause and filler removed'); assert(chat.total < 75); assert.deepStrictEqual(chat.shots.flatMap(q => q.words.map(w => w.t)), ['Hello', 'there', 'friends', 'bye']);
chat.shots.forEach(q => q.words.forEach(w => assert(w.s >= q.from / 30 - 0.001 && w.e <= (q.from + q.frames) / 30 + 0.04, 'words stay inside their shot')));
fs.writeFileSync(tmp, JSON.stringify({ name: 'E', W: 1080, H: 1920, fps: 30, length: 3, shots: [__filename, tmp], starts: [0, 1], over: [[path.join(__dirname, 'shell.js'), 0.2, 1]], audio: [path.join(__dirname, 'gallery.html')] }));
p = premiere(media, { usedTracks: 1 }); ok(p.run(`cpBuild(${T})`)); assert.deepStrictEqual(p.log.map(l => l[0]), ['bin', 'sequence', 'track added', 'alpha', 'place', 'sound']);
const ae3 = afterEffects(media); ok(ae3.run(`cpBuild(${T})`)); assert.deepStrictEqual(ae3.log.find(l => l[0] === 'open'), ['open', 4]); assert.strictEqual(ae3.comp.list.length, media.length, 'the open composition is not touched');
// own script: words keep the editor's spelling and land on the voice, heard or not
const Sc = require('../script.js');
{
  const rate = 16000, talk = [[0.5, 1.7], [2.6, 4.2], [5, 5.9]], v = new Float32Array(rate * 7); for (let i = 0; i < v.length; i++) { const t = i / rate; v[i] = (Math.sin(i * 7.77) * 0.002) + (talk.some(p => t >= p[0] && t < p[1]) ? Math.sin(i * 0.09) * 0.3 : 0); }
  const parts = Sc.voiced(v, rate); assert.strictEqual(parts.length, 3); parts.forEach((q, i) => assert(Math.abs(q[0] - talk[i][0]) < 0.05 && Math.abs(q[1] - talk[i][1]) < 0.05, 'pauses found'));
  const text = 'आज हामी सिक्छौँ, नेपालमा राम्रो भिडियो कसरी बनाउने। सुरु गरौँ!', alone = Sc.fit(text, [], parts, 7);
  assert.strictEqual(alone.words.map(w => w.t).join(' '), text); assert.strictEqual(alone.matched, 0);
  const at = t => alone.words.find(w => w.t.startsWith(t)); assert(Math.abs(at('नेपालमा').s - 2.6) < 0.06, 'second phrase starts after the first pause'); assert(Math.abs(at('सुरु').s - 5) < 0.06, 'third phrase starts after the second pause');
  alone.words.forEach(w => assert(talk.some(q => w.s >= q[0] - 0.06 && w.e <= q[1] + 0.06), w.t + ' sits in a pause'));
  assert.deepStrictEqual(Sc.split('🔥 Stop scrolling\n💰 💵 Save money ❤️ now 🎉'), ['🔥Stop', 'scrolling', '💰💵Save', 'money❤️', 'now🎉']); // an emoji in a script is no word, but it stays
  const smile = Sc.fit('Save money 💰. Buy Brand™ now', [], [[0, 3]], 3); assert.deepStrictEqual([smile.total, smile.words.map(w => w.t)], [5, ['Save', 'money.', '💰', 'Buy', 'Brand™', 'now']]); smile.words.slice(1).forEach((w, k) => assert(w.s > smile.words[k].s));
  const heard = [['aja', 0.5, 0.8], ['hami', 0.8, 1.2], ['sikchau', 1.2, 1.7], ['nepalma', 2.6, 3.1], ['video', 3.4, 3.7], ['banaune', 3.9, 4.2]].map(([t, s, e]) => ({ t, s, e })), both = Sc.fit(text, heard, parts, 7);
  assert(both.matched >= 5, 'Latin and Devanagari spellings match: ' + both.matched); assert.strictEqual(both.words.map(w => w.t).join(' '), text); both.words.forEach((w, i) => assert(!i || w.s >= both.words[i - 1].s, 'in order'));
}
// graphics: unique names, every field has a value, numbers keep the way they were typed
const Gx = require('../graphics-list.js'), Ca = require('../carousel-core.js');
assert.strictEqual(new Set(Gx.LIST.map(e => e.name)).size, Gx.LIST.length);
Gx.LIST.forEach(e => { e.ask.forEach(([k]) => assert(k in e.v, e.name + ' ' + k)); if (e.sound) assert(fs.existsSync(path.join(__dirname, '../sounds', e.sound + '.wav')), e.name + ' sound'); });
assert.strictEqual(Gx.format('Rs. 1,25,000+').write(98765), 'Rs. 98,765+'); assert.strictEqual(Gx.format('४८,२५०').write(1234), '१,२३४'); assert.strictEqual(Gx.format('4.5%').write(3), '3.0%');
assert.deepStrictEqual(Gx.rows('Jan 20\nTwo words: 1,200\n-4').map(r => [r.name, r.v]), [['Jan', 20], ['Two words', 1200], ['', -4]]);
// carousels: every card has a real place at any time, and only existing photos are used
Ca.TEMPLATES.forEach(t => [1, 3, 9].forEach(n => [0, 1.3, 47].forEach(s => Ca.cards(t, n, s, Ca.start(t)).forEach(c => { ['x', 'y', 'z', 'rx', 'ry', 'rz', 'a'].forEach(k => assert(Number.isFinite(c[k]), t.name + ' ' + k)); assert(c.photo >= 0 && c.photo < n, t.name + ' photo'); }))));
// layouts that go around a person: the front card is at 0 and the far side is twice R behind it
{ const round = Ca.TEMPLATES.filter(t => t.place.R); assert.strictEqual(round.length, 13); round.forEach(t => { const o = Ca.start(t), m = Math.max(t.min, 4), r = t.place.R(m); let near = -9, far = 9; for (let s = 0; s < 40; s += 0.1) Ca.cards(t, 4, s, o).forEach(c => { near = Math.max(near, c.z); far = Math.min(far, c.z); }); assert(near <= 0.001 && near > -0.05 && Math.abs(far + 2 * r) < 0.2, t.name); }); }
// movements for one clip: in ends at rest, out ends out of sight, moving starts and ends at rest
EFFECTS.filter(e => e.free).forEach(e => { const at = p => Object.assign({ s: 1, x: 0, y: 0, r: 0 }, e.move(p * e.dur, e.dur, 1)), rest = m => Math.abs(m.s - 1) < 0.02 && Math.abs(m.x) < 0.01 && Math.abs(m.y) < 0.01 && Math.abs(m.r % 360) < 0.5, away = m => m.s < 0.01 || Math.abs(m.x) > 1 || Math.abs(m.y) > 1; if (e.cat !== 'Clip out') assert(rest(at(1)), e.name + ' ends at rest'); else assert(away(at(1)) && rest(at(0)), e.name); if (e.cat === 'Clip in') assert(away(at(0)) || at(0).s > 3, e.name + ' starts away'); });
{ // letter animations: every letter moves in After Effects as in the preview, they start away and end at rest, and your own animators stay
  const Tm = require('../text-moves.js'), ae = require('./fake-ae.js'), f = path.join(require('os').tmpdir(), 'cp-letters.json'), names = EFFECTS.concat(Tm.LIST).map(e => e.name); assert.strictEqual(new Set(names).size, names.length);
  const send = (a, d) => { fs.writeFileSync(f, JSON.stringify(d)); const [s, r] = a.run(`cpLetters(${JSON.stringify(f)})`).split('\n'); return [s, ...r.split('\t').map(decodeURIComponent)]; };
  // After Effects' range selector, worked out from the settings on the layer. The curve is found by walking along it.
  const amount = (sel, i, n, t) => {
    const at = m => sel.property('ADBE Text ' + m).valueAtTime(t), more = m => sel.property('ADBE Text Range Advanced').property('ADBE Text ' + m).value, s = (at('Percent Start') + at('Percent Offset')) / 100 * n, e = (at('Percent End') + at('Percent Offset')) / 100 * n;
    const x = Math.max(0, Math.min(1, 0.5 / (e - s) + (i - s) / (e - s))), v = [0, 0, x, 1 - x, x < 0.5 ? 2 * x : 2 - 2 * x, 0, (1 + Math.cos(Math.PI + 2 * Math.PI * x)) / 2][more('Range Shape')], a = more('Levels Min Ease') / 100, c = 1 - more('Levels Max Ease') / 100; let best = 9, y = 0;
    for (let k = 0; k <= 4000; k++) { const u = k / 4000, d = Math.abs(3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * c + u * u * u - v); if (d < best) { best = d; y = 3 * (1 - u) * u * u + u * u * u; } } return y;
  };
  for (const e of Tm.LIST.filter(e => e.parts.length && !e.shake)) for (const out of e.loop || e.only ? [false] : [false, true]) {
    const a = ae.open(), l = a.comp.layers.addText('Sell more'), T = l.property('ADBE Text Properties'), all = T.property('ADBE Text Animators'); all.addProperty('ADBE Text Animator').name = 'My own'; l.selected = true;
    const len = 1.5, o = { len, s: 1, a: '#ff0000', by: e.by, out }, q = Tm.plan(e, o), n = 7, d = Object.assign({ start: 2 }, q); assert.deepStrictEqual(send(a, d), ['OK', '', 'Sell more'], e.name); send(a, d); // twice: the second takes the place of the first
    assert.strictEqual(all.numProperties, 1 + q.parts.length, e.name); assert.deepStrictEqual(ae.REFUSED, []);
    q.parts.forEach((p, k) => {
      const sel = all.property(k + 2).property('ADBE Text Selectors').property(1), away = p.shape < 4, want = t => away ? (q.tag === 'in' ? +(t < 1) : +(t > 1)) : 0;
      for (let i = 0; i < n; i++) { for (const t of [0, 0.3, 0.71, 1.1, 1.5]) assert(Math.abs(amount(sel, i, n, 2 + t) - Tm.pull(p, i, n, t)) < 0.01, `${e.name} ${k} ${i} ${t}`); [0, len].forEach(t => assert(Math.abs(amount(sel, i, n, 2 + t) - want(t)) < 0.01, `${e.name} at ${t}`)); if (e.loop) assert(Math.abs(amount(sel, i, n, 2 + len * 1.4) - amount(sel, i, n, 2 + len * 0.4)) < 0.01, e.name + ' repeats'); }
    });
    if (e === Tm.LIST[4] && !out) { const w = Tm.plan(Tm.LIST[2], Object.assign({}, o, { by: 3, out: true })); send(a, Object.assign({ start: 4 }, w)); assert.strictEqual(all.numProperties, 1 + q.parts.length + 1, 'in and out stay side by side'); send(a, Object.assign({ start: 0 }, Tm.plan(Tm.LIST[Tm.LIST.length - 1], o))); assert.strictEqual(all.numProperties, 1); assert.strictEqual(all.property(1).name, 'My own'); }
  }
  const b = ae.open(), q = Object.assign({ start: 1 }, Tm.plan(Tm.LIST[1], { len: 1, s: 1, by: 2 })); assert(/Select a text layer/.test(send(b, q)[1])); const l = b.comp.layers.addText('पढ्न जाने'); assert.deepStrictEqual(send(b, q), ['OK', '1', 'पढ्न जाने']); // under the playhead, word by word
  assert.strictEqual(l.property('ADBE Text Properties').property('ADBE Text Animators').property(1).property('ADBE Text Selectors').property(1).property('ADBE Text Range Advanced').property('ADBE Text Range Type2').value, 3);
  assert.strictEqual(send(b, Object.assign({ start: 1 }, Tm.plan(Tm.LIST.find(e => e.shake), { len: 1, s: 1, by: 2 })))[0], 'OK'); fs.unlinkSync(f);
}
// colours: same shading, your colour; subtitle files read back the same
const { tint } = require('../styles.js'); assert.deepStrictEqual(tint(['#ff3b6b', '#ff3b6b'], '#00aa00'), ['#00aa00', '#00aa00']); assert(tint(['#ff9ad5', '#ff4fae'], '#0000ff')[0] !== '#0000ff');
{ const w = C.fromSrt('1\r\n00:00:01,000 --> 00:00:02,000\r\n<i>नमस्ते</i> friends\r\n\r\n2\r\n00:01:00,500 --> 00:01:01,000\r\nBye'); assert.deepStrictEqual(w.map(x => x.t), ['नमस्ते', 'friends', 'Bye']); assert.strictEqual(w[2].s, 60.5); assert(Math.abs(w[1].e - 2) < 0.01); }
// the reel editor: what goes where, from the words alone
{
  const Di = require('../director.js'), Sc = require('../script.js'), IC = require('../icons.js'), at = r => r.words.map(w => w.t).join(' '), look = { max: 3, wide: 18, menu: { behind: 6, card: 11, top: 5, icons: 4, number: 5 }, number: { kind: 'big' }, icon: { kind: 'tile', where: 'above' } };
  let t = 0; const say = text => { t = 0; return text.split(' ').map((x, id) => { const d = 0.12 + x.length * 0.045, o = { t: x, s: t, e: t + d, id }; t += d + (/[.?!।]$/.test(x) ? 0.35 : /,$/.test(x) ? 0.12 : 0.02); return o; }); };
  const { nepali, english } = require('./scripts.json');
  const [ne, en] = [nepali, english].map(x => Di.plan(say(x), look, { media: [{ name: 'malta 2.jpg', path: 'a' }, { name: 'nothing.mp4', path: 'b' }] }));
  [[ne, nepali], [en, english]].forEach(([rows, text]) => {
    assert.strictEqual(rows.map(at).join(' '), text, 'every word once, in order');
    rows.forEach((r, i) => { assert(r.to > r.from && r.words.length <= 4 && r.words[r.key], at(r)); assert(!i || r.from >= rows[i - 1].to - 1e-6, 'phrases do not overlap'); assert(!/^(को|मा|ले|लाई|पनि|छ|गर्नुहोस्)$/.test(r.words[0].t), 'a phrase starts with an ending: ' + at(r)); });
    const g = rows.filter(r => r.graphic).map(r => r.graphic); g.forEach((x, i) => assert(x.to > x.from && (!i || x.from >= g[i - 1].to - 1e-6), 'graphics do not overlap'));
    const all = Di.sounds(rows, look, { joins: [3.2], end: 40 }); assert(all.length > rows.length / 2); all.forEach((h, i) => { assert(fs.existsSync(path.join(__dirname, '../sounds', h.id + '.wav')), h.id); assert(!i || h.at >= all[i - 1].at); });
  });
  const kinds2 = rows => rows.filter(r => r.graphic && r.graphic.text).map(r => r.graphic.text), kinds = rows => rows.filter(r => r.graphic).map(Di.what), has = (rows, x) => assert(kinds(rows).some(k => k.startsWith(x)), `${x} is missing: ${kinds(rows)}`);
  ['swap:a', 'list', 'number', 'cta:call'].forEach(x => has(ne, x)); ['top:step', 'list', 'number', 'cta:follow'].forEach(x => has(en, x)); assert(kinds(en).concat(kinds(ne)).some(k => k.endsWith(':b')), 'a picture that is never named is used too');
  assert.strictEqual(en[0].style, 'behind', 'the first words are big'); assert.deepStrictEqual(en.find(r => /captions,/.test(at(r))).graphic.items.map(x => x.t), ['captions', 'transitions', 'sound effects', 'color grading']); // also when the phrases are so short that an item is cut in two
  assert.deepStrictEqual(Di.plan(say(english), Object.assign({}, look, { max: 2, wide: 14 })).find(r => r.graphic && r.graphic.items).graphic.items.map(x => x.t), ['captions', 'transitions', 'sound effects', 'color grading']); assert.deepStrictEqual(ne.find(r => r.graphic && r.graphic.items).graphic.items.map(x => x.t), ['Long gap छ', 'low GPA छ', 'without IELTS']);
  assert(!Di.plan(say('If you edit, and you like it, you should try this.'), look).some(r => r.graphic && r.graphic.items), 'commas alone do not make a list'); assert(kinds2(en).some(k => /open the panel/.test(k)), 'a step shows its whole sentence');
  assert.strictEqual(Di.plan(say('this is *really* very good'), look)[0].words.concat(Di.plan(say('this is *really* very good'), look)[1].words).find(w => w.k).t, 'really', 'stars choose the big word');
  // every choice in the plan can be made, and is read back the same
{ // emoji: from the strongest word that has one, in Nepali and Roman letters too, never twice running, and a typed one stays with its word
  const say = (t, auto = true) => Di.dress(C.group(t.split(' ').map((x, i) => w(x, i * 0.4, i * 0.4 + 0.35)), 4), auto).map(c => c.words.map(x => x.t).join(' ') + (c.emoji ? ' ' + c.emoji.t : ''));
  assert.deepStrictEqual(say('पैसा कमाउन गाह्रो छैन'), ['पैसा कमाउन गाह्रो छैन 💰']); assert.deepStrictEqual(say('paisa kamauna garo chaina'), ['paisa kamauna garo chaina 💰']);
  assert.deepStrictEqual(say('you will be happy and happy again'), ['you will be happy 😊', 'and happy again']); assert.deepStrictEqual(say('this is fire 🚀 bro', false), ['this is fire 🚀', 'bro']); assert.deepStrictEqual(say('🔥'), ['🔥']);
  assert.deepStrictEqual([...new Set(Di.ICON.map(x => x[1]))].filter(k => !Di.EMOJI[k]), [], 'every icon has an emoji');
}
  [['हरेक हप्ता 2 वटा mock test हुन्छ।', 'mock test'], ['MCQ र question को practice', 'MCQ'], ['Post three times a week', 'week'], ['24', '24']].forEach(([t, want]) => assert.strictEqual(Di.title(t.split(' ').map(x => ({ t: x }))), want, 'the title of a step'));
  ['none', 'icons:clock', 'icons:brand:youtube', 'number', 'number:down', 'list', 'top:search', 'top:step', 'roll:a', 'window:b', 'cta:save'].forEach(v => { const rows = Di.plan(say(english), look), i = rows.findIndex(r => /200/.test(at(r))); Di.give(rows, i, v, [{ name: 'a', path: 'a' }, { name: 'b', path: 'b' }]); Di.time(rows, 30, t, look); assert.strictEqual(Di.what(rows[i]), v); });
  Di.plain(en, look).forEach(r => assert(!/behind|stage/.test(r.style) && !(r.graphic && /swap|window/.test(r.graphic.kind)), 'without a cut-out nothing goes behind the person'));
  // shots never cut a phrase in two, and words keep what is known about them
  const said = Di.phrases(say(english).map(w => Object.assign(w, { clip: 0 })), look), shots = Au.talk({ kind: 'Talking', cuts: ['', ''], zoom: [1, 1.2], push: 0.3, max: 2.4, look: 'Vivid', strength: 0.5 }, [{ len: t }], said, { fps: 30, length: 999 });
  { const calm = Au.talk({ kind: 'Talking', calm: true, cuts: ['White flash', 'Zoom in'], zoom: [1], push: 0, max: 1.5, look: 'Vivid', strength: 0.5 }, [{ len: t }], said, { fps: 30, length: 999 }).joins.map(j => j.name); assert(calm.filter(n => n === 'White flash').length === 1 && calm.filter(n => n === 'Zoom in').length > 2, 'one flash in a video: ' + calm); }
  const back = shots.shots.flatMap(s => { assert(s.words[0].first !== false, 'a shot starts inside a phrase'); return s.words; }); assert.strictEqual(back.map(w => w.t).join(' '), english); assert(back.every(w => w.id !== undefined));
  // icons and transcripts
  'visa college money hours youtube विद्यार्थी समय परीक्षा'.split(' ').forEach(w => { const k = Di.icon(w); assert(k && (k.startsWith('brand:') ? IC.BRAND[k.slice(6)] : IC.LINE[k]), w + ': ' + k); });
  assert.strictEqual(Sc.spoken('1\n00:00:01,000 --> 00:00:02,000\nनमस्ते [music]\n\n2\n00:00:03,000 --> 00:00:04,000\n<i>hello</i> again').replace(/\s+/g, ' '), 'नमस्ते hello again'); assert.strictEqual(Sc.spoken('0:00\nso today\n0:05 we go').replace(/\s+/g, ' '), 'so today we go');
  const beds = JSON.parse(fs.readFileSync(path.join(__dirname, '../music/music.json'), 'utf8')), from = fs.readFileSync(path.join(__dirname, '../music/CREDITS.md'), 'utf8'), looks = fs.readFileSync(path.join(__dirname, '../reel-list.js'), 'utf8');
  beds.forEach(b => assert(fs.existsSync(path.join(__dirname, '../music', b.file)) && from.includes(`| ${b.file} |`), b.file)); const used = [...looks.matchAll(/music: '([^']+)'/g)].map(m => m[1]); assert.strictEqual(used.length, 10); used.forEach(m => assert(beds.some(b => b.file === m + '.ogg'), m));
}
// a clip changed later: the new file takes the old one's place, in both apps
for (const make of [premiere, afterEffects]) {
  const h = make([], { tracks: 2, seconds: 20 }), pr = h.name === 'PPRO', [A, B, C, D] = ['Bars', 'Pie', 'Long', 'Late'].map(n => `D:\\f\\Graphics\\${n}.mov`), q = JSON.stringify, rows = r => ok(r).split('\n').filter(Boolean).map(x => x.split('\t')).map(([f, t]) => [decodeURIComponent(f), +t]);
  const go = t => { if (pr) h.head.seconds = t; else h.comp.time = t; }, ours = () => (pr ? [].concat(...h.video).length && [].concat(...h.video.map(t => [...t.clips])).filter(c => /Graphics/.test(c.projectItem.path)).map(c => ({ c, file: c.projectItem.path, from: c.start.seconds, to: c.end.seconds })) : h.comp.list.filter(l => l.source && /Graphics/.test(l.source.file.fsName)).map(c => ({ c, file: c.source.file.fsName, from: c.startTime, to: c.outPoint }))).sort((x, y) => x.from - y.from);
  const shape = () => ours().map(o => [path.win32.basename(o.file, '.mov'), +o.from.toFixed(3), +o.to.toFixed(3)]);
  if (pr) h.video = h.video.map((t, i) => Object.assign(t, { i })); fs.writeFileSync(tmp, JSON.stringify([[A, 2, 1, 'video'], [A, 12, 1, 'video']])); ok(h.run(`cpFiles(${T})`)); if (!pr) ours().forEach(o => { o.c.outPoint = o.from + 1; });
  assert.deepStrictEqual(shape(), [['Bars', 2, 3], ['Bars', 12, 13]]);
  go(2.5); assert.deepStrictEqual(rows(h.run('cpHere()'))[0], [A, 2], h.name + ': the clip at the playhead'); assert(!rows(h.run('cpHere()')).some(r => r[1] === 12));
  { const far = ours()[1].c; far.picked = far.selected = true; assert.deepStrictEqual(rows(h.run('cpHere()')).slice(0, 2), [[A, 12], [A, 2]], 'a selected clip comes first'); far.picked = far.selected = false; }
  go(12.5); assert.deepStrictEqual(rows(h.run(`cpHere(${q(A)})`)), [[A, 12], [A, 2]], 'every place a file is used, the playhead first'); assert.deepStrictEqual(rows(h.run('cpHere("nothing.mov")')), []);
  assert.strictEqual(ok(h.run(`cpSwap(${q(A)}, ${q(B)}, 1, 3, 0)`)), '2'); assert.deepStrictEqual(shape(), [['Pie', 2, 5], ['Pie', 12, 15]], 'whole clips get the new length'); assert.strictEqual(h.log.filter(l => l[0] === 'relink').length, 1);
  { const cut = ours()[0].c; if (pr) cut.end = { seconds: 3.5 }; else cut.outPoint = 3.5; } // the user cut this one shorter
  assert.strictEqual(ok(h.run(`cpSwap(${q(B)}, ${q(C)}, 3, 4, 0)`)), '2'); assert.deepStrictEqual(shape(), [['Long', 2, 3.5], ['Long', 12, 16]], 'a cut clip stays as it was cut');
  ok(h.run(`cpSwap(${q(C)}, ${q(D)}, 4, 1, 1.5)`)); assert.deepStrictEqual(shape(), [['Late', 2, 3.5], ['Late', 13.5, 14.5]], 'a transition stays in the middle of its cut');
  assert(/no longer in the project/.test(err(h.run(`cpSwap(${q(A)}, ${q(B)}, 1, 1, 0)`))));
  // footage under a cutout: off and on again, and a clip that goes on outside that part is left alone
  const f = make([{ file: 'D:\\r\\a.mp4', start: 0, end: 5 }, { file: 'D:\\r\\b.mp4', start: 5, end: 10 }], { seconds: 10, real: true }), hide = (a, z, on) => { fs.writeFileSync(tmp, JSON.stringify({ files: ['D:\\r\\a.mp4', 'D:\\r\\b.mp4'], start: a, end: z, hide: on })); return +ok(f.run(`cpHide(${T})`)); }, off = () => (pr ? [...f.video[0].clips].map(c => !!c.disabled) : f.comp.list.map(l => !l.enabled));
  assert.strictEqual(hide(0, 7, 1), 1); assert.deepStrictEqual(off(), [true, false]); hide(0, 7, 0); assert.deepStrictEqual(off(), [false, false]); assert.strictEqual(hide(0, 10, 1), 0); assert.deepStrictEqual(off(), [true, true]);
}
// the user's own templates
{
  const h = premiere(media, { tracks: 1, seconds: 10 }); assert.strictEqual(decodeURIComponent(ok(h.run('cpTemplate("D:\\\\t\\\\Title.mogrt")'))), 'Title.mogrt');
  const [, file, v, s] = h.log.find(l => l[0] === 'template'); assert.deepStrictEqual([file, v], ['D:\\t\\Title.mogrt', 1], 'above the footage'); assert.strictEqual(s, 1, 'not over the voice'); assert.strictEqual(h.video[1].clips[0].start.seconds, 5.4);
  assert(/could not add/.test(err(h.run('cpTemplate("D:\\\\t\\\\Title.txt")')))); h.head.seconds = 99; assert.strictEqual(ok(h.run('cpAt()')), '99\t1000000000', 'a title can go where there is no clip');
  const a = afterEffects(media, { seconds: 10 }); assert.strictEqual(decodeURIComponent(ok(a.run('cpTemplate("D:\\\\t\\\\Promo.aep")'))), 'Main Comp', 'the composition nothing else uses'); const l = a.comp.list[a.comp.list.length - 1]; assert.deepStrictEqual([l.source.name, l.startTime, l.top], ['Main Comp', 5.4, true]);
  assert(/no composition/.test(err(a.run('cpTemplate("D:\\\\t\\\\empty.aep")')))); assert(/cannot open/.test(err(a.run('cpTemplate("D:\\\\t\\\\Title.mogrt")'))));
}
// every panel is in the manifest and in the tool bar, and loads files that exist
{
  const manifest = fs.readFileSync(path.join(__dirname, '../CSXS/manifest.xml'), 'utf8'), bar = fs.readFileSync(path.join(__dirname, '../common.js'), 'utf8'), pages = fs.readdirSync(path.join(__dirname, '..')).filter(f => f.endsWith('.html'));
  pages.forEach(f => { const id = f === 'index.html' ? 'main' : f.slice(0, -5); assert(manifest.includes(`<MainPath>./${f}</MainPath>`) && manifest.split(`"com.captionpanel.${id}"`).length === 3, f); assert(new RegExp(`\\b${id}: '`).test(bar), id); [...fs.readFileSync(path.join(__dirname, '..', f), 'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)].forEach(m => assert(fs.existsSync(path.join(__dirname, '..', m[1])), `${f}: ${m[1]}`)); });
  assert.strictEqual(pages.length, 10);
}
fs.unlinkSync(tmp);
console.log('All checks passed:', S.PRESETS.length, 'styles,', Object.keys(S.FONTS).length, 'fonts,', TRANSITIONS.length, 'transitions,', EFFECTS.length, 'effects,', require('../text-moves.js').LIST.length, 'text moves,', G.LOOKS.length, 'grades,', Au.TEMPLATES.length, 'templates,', sounds.length, 'sounds,', Gx.LIST.length, 'graphics,', Ca.TEMPLATES.length, 'carousels');
