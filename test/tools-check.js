// Every tool of the Toolbox panel, on strict stand-ins for both apps
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), PR = require('./fake-pr.js'), AE = require('./fake-ae.js');
const tmp = path.join(os.tmpdir(), `cp-tools-${process.pid}.json`), text = r => decodeURIComponent(r.slice(4));
const call = (p, act, d) => { fs.writeFileSync(tmp, JSON.stringify(Object.assign({ act }, d))); return p.run(`cpTool(${JSON.stringify(tmp)})`); };
const tool = (p, act, d) => { const r = call(p, act, d); assert(r.startsWith('OK\n'), act + ': ' + text(r)); if (p.seq) p.seq.sound(); return JSON.parse(r.slice(3)); };
const refuses = (p, act, d, why) => { const before = p.seq ? lay(p) : null, r = call(p, act, d); assert(r.startsWith('ERR\n'), act + ' should refuse'); assert(why.test(text(r)), text(r)); if (before) assert.deepStrictEqual(lay(p), before, act + ' changed something before it refused'); };
const near = (a, b, why, by = 0.01) => { const x = [].concat(a), y = [].concat(b); assert(x.length === y.length && x.every((n, i) => Math.abs(n - y[i]) <= by), `${why || ''} ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const r2 = n => Math.round(n * 100) / 100;

// ---------- Premiere Pro ----------
// Two shots with their sound, a title above them and music below
const film = o => { const p = PR.open(o), i = p.add('D:\\f\\shot.mp4', { video: 30, audio: 30, w: 1920, h: 1080 }), put = (at, a, b) => { i.setInPoint(a, 4); i.setOutPoint(b, 4); p.seq.overwriteClip(i, at, 0, 0); }; put(0, 2, 6); put(4, 10, 15); p.seq.track('v', 1).overwriteClip(p.add('D:\\f\\title.png', { still: true, w: 1080, h: 1920 }), 1); p.seq.lanes.v[1].clips[0].b = 3; p.seq.lanes.v[1].clips[0].o = 2; p.seq.track('a', 1).overwriteClip(p.add('D:\\f\\music.wav', { audio: 12 }), 0); p.seq.sound(); return p; };
const lay = p => { const s = p.app.project.activeSequence; return ['v', 'a'].flatMap(k => s.lanes[k].flatMap((l, n) => l.clips.slice().sort((x, y) => x.a - y.a).map(c => `${k}${n} ${c.name.replace(/\.\w+$/, '')} ${r2(c.a)}-${r2(c.b)} ${r2(c.i)}-${r2(c.o)}`))); };
const at = (p, k, n, i) => p.seq.lanes[k][n].clips.slice().sort((x, y) => x.a - y.a)[i], pick = (p, ...list) => { p.seq.all().forEach(c => { c.sel = list.includes(c); }); };
const fxOf = c => c.comps.slice(c.kind === 'v' ? 2 : 1).map(k => k.displayName), motion = c => c.comps[1].list.map(x => x.v);
// The corners of a clip in the frame
const corners = (c, W = 1080, H = 1920, t) => { const val = n => t === undefined ? c.comps[1].list[n].v : c.comps[1].list[n].getValueAtTime(t), [p, s, , , r, a] = [0, 1, 2, 3, 4, 5].map(val), q = r * Math.PI / 180, w = c.item.w, h = c.item.h; return [[0, 0], [w, 0], [0, h], [w, h]].flatMap(([x, y]) => { const dx = (x - a[0] * w) * s / 100, dy = (y - a[1] * h) * s / 100; return [p[0] * W + Math.cos(q) * dx - Math.sin(q) * dy, p[1] * H + Math.sin(q) * dx + Math.cos(q) * dy]; }); };

{ // what the panel shows
  const p = film(); p.seq.head = 2; let n = tool(p, 'now'); assert.deepStrictEqual([n.n, n.names, n.picked], [1, ['title.png'], false]); near([n.at.x, n.at.y, n.at.size, n.at.turn, n.at.see], [540, 960, 100, 0, 100]);
  p.seq.lanes.v[1].locked = true; n = tool(p, 'now'); assert.deepStrictEqual(n.names, ['shot.mp4'], 'the shot, not its sound too'); assert.strictEqual(n.n, 1);
  p.seq.head = 20; assert.strictEqual(tool(p, 'now').n, 0); refuses(p, 'align', { x: 0, y: null }, /Select a video clip/);
}
{ // numbers, keyframes and reset
  const p = film(), c = at(p, 'v', 0, 1); pick(p, c); p.seq.head = 5; tool(p, 'number', { what: 'x', value: 270 }); tool(p, 'number', { what: 'size', value: 150 }); tool(p, 'number', { what: 'see', value: 40 }); near(motion(c)[0], [0.25, 0.5]); assert.strictEqual(motion(c)[1], 150); assert.strictEqual(c.comps[0].list[0].v, 40);
  tool(p, 'key', { what: 'turn' }); p.seq.head = 6; tool(p, 'number', { what: 'turn', value: 90 }); assert.deepStrictEqual(c.comps[1].list[4].keys, [[11, 0], [12, 90]], 'in seconds of the source'); assert.strictEqual(tool(p, 'now').keys.turn, true); assert.strictEqual(tool(p, 'now').at.turn, 90);
  tool(p, 'reset'); near(motion(c)[0], [0.5, 0.5]); assert(!c.comps[1].list[4].keys && motion(c)[4] === 0 && motion(c)[1] === 100 && c.comps[0].list[0].v === 100);
}
{ // the anchor moves and the picture stays, also when it is turned, scaled and animated
  const p = film(), c = at(p, 'v', 0, 0), m = c.comps[1].list; pick(p, c); m[1].v = 60; m[4].v = 30; m[0].v = [0.4, 0.3]; let was = corners(c); tool(p, 'anchor', { x: 0, y: 1 }); near(m[5].v, [0, 1]); near(corners(c), was, 'anchor'); tool(p, 'anchor', { x: 0.5, y: 0.5 }); near(corners(c), was, 'back');
  m[1].keys = [[2, 50], [6, 100]]; m[0].keys = [[2, [0.2, 0.2]], [6, [0.8, 0.6]]]; was = [2, 6].map(t => corners(c, 1080, 1920, t)); tool(p, 'anchor', { x: 1, y: 0 }); [2, 6].forEach((t, i) => near(corners(c, 1080, 1920, t), was[i], 'animated')); assert(m[0].keys.length === 2 && !m[5].keys);
}
{ // to the edges, and to the size of the frame
  const p = film(), c = at(p, 'v', 0, 0), box = () => { const q = corners(c), x = q.filter((_, i) => i % 2 === 0), y = q.filter((_, i) => i % 2); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }; pick(p, c); c.comps[1].list[1].v = 50; p.seq.head = 1;
  tool(p, 'align', { x: 0, y: null }); near(box(), [0, 690, 960, 1230]); tool(p, 'align', { x: 1, y: 1 }); near(box(), [120, 1380, 1080, 1920]); tool(p, 'align', { x: 0.5, y: 0.5 }); near(box(), [60, 690, 1020, 1230]);
  tool(p, 'fit', { fill: true }); near(box(), [540 - 1920 / 1080 * 960, 0, 540 + 1920 / 1080 * 960, 1920]); tool(p, 'fit', { fill: false }); near(box(), [0, 960 - 303.75, 1080, 960 + 303.75]); c.comps[1].list[4].v = 90; tool(p, 'fit', { fill: true }); near(box(), [0, 0, 1080, 1920], 'on its side');
  Object.assign(c.comps[1].list[3], { v: false }); c.comps[1].list[1].v = 100; c.comps[1].list[2].v = 20; c.comps[1].list[4].v = 0; tool(p, 'number', { what: 'size', value: 200 }); near([motion(c)[1], motion(c)[2]], [200, 40], 'a stretched clip keeps its shape');
}
{ // mirrored, and back again
  const p = film(), c = at(p, 'v', 0, 0); pick(p, c); tool(p, 'flip', { down: false }); assert.deepStrictEqual(fxOf(c), ['Horizontal Flip']); tool(p, 'flip', { down: true }); assert.deepStrictEqual(fxOf(c), ['Horizontal Flip', 'Vertical Flip']); tool(p, 'flip', { down: false }); assert.deepStrictEqual(fxOf(c), ['Vertical Flip']);
}
{ // one after the other, with their sound; no room is said before anything moves
  const p = film(), last = at(p, 'v', 0, 1), title = at(p, 'v', 1, 0); pick(p, last, title); tool(p, 'stagger', { step: 0.5, down: false }); assert.deepStrictEqual(lay(p), ['v0 shot 0-4 2-6', 'v0 shot 4-9 10-15', 'v1 title 1.5-3.5 0-2', 'a0 shot 0-4 2-6', 'a0 shot 4-9 10-15', 'a1 music 0-12 0-12']);
  tool(p, 'stagger', { step: 1, down: true }); assert.deepStrictEqual(lay(p).slice(1, 5), ['v0 shot 5-10 10-15', 'v1 title 1.5-3.5 0-2', 'a0 shot 0-4 2-6', 'a0 shot 5-10 10-15']);
  const q = film(); pick(q, at(q, 'v', 0, 0), at(q, 'v', 1, 0)); refuses(q, 'stagger', { step: 1, down: true }, /not enough empty room on V1/); pick(q, at(q, 'v', 1, 0)); refuses(q, 'stagger', { step: 1 }, /two or more/);
}
{ // the sound leads or lags at a cut
  const p = film(); p.seq.head = 1; assert.deepStrictEqual(tool(p, 'split', { which: 'near', frames: 12, lead: true }), [1, 0]); assert.deepStrictEqual(lay(p).slice(3, 5), ['a0 shot 0-3.6 2-5.6', 'a0 shot 3.6-9 9.6-15']); assert.strictEqual(lay(p)[1], 'v0 shot 4-9 10-15');
  refuses(p, 'split', { which: 'all', frames: 12, lead: false }, /No cut found/);
  const q = film(); assert.deepStrictEqual(tool(q, 'split', { which: 'all', frames: 12, lead: false }), [1, 0]); assert.deepStrictEqual(lay(q).slice(3, 5), ['a0 shot 0-4.4 2-6.4', 'a0 shot 4.4-9 10.4-15']);
  const r = film(); refuses(r, 'split', { which: 'chosen', frames: 12, lead: true }, /both sides/); pick(r, at(r, 'a', 0, 0), at(r, 'a', 0, 1)); const one = at(r, 'a', 0, 0); one.item = Object.assign(Object.create(Object.getPrototypeOf(one.item)), one.item, { audio: 6.1, marks: { 1: [2, 6], 2: [2, 6] } }); assert.deepStrictEqual(tool(r, 'split', { which: 'chosen', frames: 12, lead: false }), [0, 1], 'no more sound was recorded there');
}
{ // a still picture for two seconds: all later clips move, the music plays on, movement and effects stop where they are
  const p = film(), c = at(p, 'v', 0, 0), still = path.join(os.tmpdir(), 'still.png'); pick(p, c); p.seq.head = 2; c.comps[1].list[1].keys = [[2, 100], [6, 200]]; assert.deepStrictEqual(tool(p, 'moment'), { file: 'D:\\f\\shot.mp4', at: 4 }); c.comps.push(Object.assign(Object.create(Object.getPrototypeOf(c.comps[0])), { displayName: 'Gaussian Blur', matchName: 'AE.ADBE Gaussian Blur 2', list: PR.FX['Gaussian Blur'][1]() })); c.comps[2].list[0].keys = [[2, 0], [4, 30]];
  tool(p, 'freeze', { file: still, seconds: 2, push: true }); assert.deepStrictEqual(lay(p), ['v0 shot 0-2 2-4', 'v0 still 2-4 0-2', 'v0 shot 4-6 4-6', 'v0 shot 6-11 10-15', 'v1 title 1-2 0-1', 'v1 title 4-5 1-2', 'a0 shot 0-2 2-4', 'a0 shot 4-6 4-6', 'a0 shot 6-11 10-15', 'a1 music 0-12 0-12']);
  const s = at(p, 'v', 0, 1); assert.strictEqual(motion(s)[1], 150); assert(!s.comps[1].list[1].keys); assert.strictEqual(s.comps[2].list[0].v, 30); assert.strictEqual(p.project.rootItem.list.find(i => i.name === 'still.png').marks[1][1], 2);
  const q = film(); pick(q, at(q, 'v', 0, 0)); q.seq.head = 2; tool(q, 'freeze', { file: still, seconds: 1.5, push: false }); assert.deepStrictEqual(lay(q).slice(0, 4), ['v0 shot 0-4 2-6', 'v0 shot 4-9 10-15', 'v1 title 1-3 0-2', 'v2 still 2-3.5 0-1.5']); q.seq.head = 8; refuses(q, 'freeze', { file: still, seconds: 1, push: true }, /Put the playhead on the moment/);
}
{ // speed, forwards and backwards, with and without room
  const p = film(); pick(p, at(p, 'v', 0, 0)); assert.deepStrictEqual(tool(p, 'speed', { rate: 0.5, push: true }), [1, 0]); assert.deepStrictEqual(lay(p).filter(x => /shot/.test(x)), ['v0 shot 0-8 4-12', 'v0 shot 8-13 10-15', 'a0 shot 0-8 4-12', 'a0 shot 8-13 10-15']); assert.strictEqual(at(p, 'v', 0, 0).rate, 0.5);
  tool(p, 'speed', { rate: 2, push: true }); assert.deepStrictEqual(lay(p).filter(x => /shot/.test(x)), ['v0 shot 0-2 1-3', 'v0 shot 2-7 10-15', 'a0 shot 0-2 1-3', 'a0 shot 2-7 10-15']); tool(p, 'speed', { back: true, push: false }); assert(at(p, 'v', 0, 0).back && at(p, 'a', 0, 0).back && at(p, 'v', 0, 0).rate === 2); tool(p, 'speed', { back: true }); assert(!at(p, 'v', 0, 0).back);
  const q = film(); pick(q, at(q, 'v', 0, 0)); assert.deepStrictEqual(tool(q, 'speed', { rate: 0.5, push: false }), [1, 1], 'it says that it ran into the next clip'); assert.strictEqual(lay(q)[0], 'v0 shot 0-4 4-8');
  const r = film(); pick(r, at(r, 'v', 0, 0), at(r, 'v', 0, 1)); tool(r, 'speed', { rate: 2, push: true }); assert.deepStrictEqual(lay(r).filter(x => /^v0/.test(x)), ['v0 shot 0-2 1-3', 'v0 shot 2-4.5 5-7.5'], 'two at once close up');
  const t = film(); pick(t, at(t, 'v', 0, 0), at(t, 'v', 1, 0)); refuses(t, 'speed', { rate: 2, push: true }, /same time/);
}
{ // cuts at scene changes: only the chosen clip is looked at
  const p = film(), c = at(p, 'v', 0, 1); pick(p, c); p.seq.performSceneEditDetectionOnSelection = function (what, sound) { assert.deepStrictEqual([what, sound, this.getSelection().every(x => x === c)], ['ApplyCuts', true, true]); this.split(c, 6); return true; }; assert.strictEqual(tool(p, 'scenes'), 1);
}
{ // lined up by their sound
  const p = film(); pick(p, at(p, 'v', 0, 0), at(p, 'v', 0, 1)); assert.deepStrictEqual(tool(p, 'heard').map(x => [x[0], x[1], x[2], x[3], x[4]]), [[0, 'D:\\f\\shot.mp4', 0, 2, 1], [1, 'D:\\f\\shot.mp4', 4, 10, 1]]); tool(p, 'nudge', { by: [[1, 2.5]] }); assert.strictEqual(lay(p)[1], 'v0 shot 6.5-11.5 10-15'); assert.strictEqual(lay(p)[4], 'a0 shot 6.5-11.5 10-15');
}
{ // pictures into a nest, each on its own or all in one, and out again
  const p = film(), before = lay(p); pick(p, at(p, 'v', 0, 1), at(p, 'v', 1, 0)); p.seq.span = [1, 7]; assert.strictEqual(tool(p, 'nest', { apart: false }), 1); assert.strictEqual(p.project.activeSequence, p.seq); assert.deepStrictEqual(lay(p), ['v0 shot 0-4 2-6', 'v1 title nest 1-9 0-8', 'a0 shot 0-4 2-6', 'a0 shot 4-9 10-15', 'a1 music 0-12 0-12']); assert.deepStrictEqual(p.seq.span, [1, 7], 'the in and out points are back'); assert.deepStrictEqual(p.app.list.map(s => s.name), ['Reel', 'title nest']);
  assert.strictEqual(p.seq.getSelection().length, 1); assert.deepStrictEqual(tool(p, 'unnest'), [1, []], 'the new nest is selected'); assert.strictEqual(p.seq.getSelection().length, 2); assert.deepStrictEqual(lay(p).map(x => x.replace(/^v\d/, 'v')).sort(), before.map(x => x.replace(/^v\d/, 'v')).sort());
  const q = film(); pick(q, at(q, 'v', 0, 0), at(q, 'v', 0, 1)); assert.strictEqual(tool(q, 'nest', { apart: true }), 2); assert.deepStrictEqual(lay(q).slice(0, 3), ['v0 shot nest 0-4 0-4', 'v0 shot nest 4-9 0-5', 'v1 title 1-3 0-2']); assert.strictEqual(q.app.list.length, 3); pick(q, at(q, 'v', 0, 1)); assert.deepStrictEqual(tool(q, 'copy'), [1, []]); assert.strictEqual(at(q, 'v', 0, 1).item.name, 'shot nest copy'); assert.strictEqual(q.app.list.length, 4); assert.strictEqual(q.project.activeSequence, q.seq);
}
{ // a nest with sound, sped-up clips, effects and movement, cut at both ends
  const p = film(), sub = new p.seq.constructor(p.app, 'Inner', 1080, 1920, 30), i = p.project.rootItem.list.find(x => x.name === 'shot.mp4'); i.setInPoint(0, 4); i.setOutPoint(8, 4); sub.overwriteClip(i, 0, 1, 0); const c = sub.lanes.v[1].clips[0], a = sub.lanes.a[0].clips[0]; Object.assign(c, { rate: 2, b: 4, o: 4 }); Object.assign(a, { rate: 2, b: 4, o: 4 }); c.comps[1].list[1].keys = [[0, 100], [8, 200]]; c.comps.push(Object.assign(Object.create(Object.getPrototypeOf(c.comps[0])), { displayName: 'Gaussian Blur', matchName: 'AE.ADBE Gaussian Blur 2', list: PR.FX['Gaussian Blur'][1]() }), Object.assign(Object.create(Object.getPrototypeOf(c.comps[0])), { displayName: 'Bought Glow', matchName: 'x', list: [] })); c.comps[2].list[0].v = 12; sub.fit();
  sub.projectItem.setInPoint(1, 4); sub.projectItem.setOutPoint(3, 4); p.seq.overwriteClip(sub.projectItem, 10, 0, 0); pick(p, at(p, 'v', 0, 2)); assert.deepStrictEqual(tool(p, 'unnest'), [1, ['Bought Glow']]); const n = p.seq.all().filter(x => x.a === 10); assert.deepStrictEqual(n.map(x => [x.kind, x.name, x.b, x.i, x.o, x.rate]), [['v', 'shot.mp4', 12, 1, 3, 2], ['a', 'shot.mp4', 12, 1, 3, 2]]); near([n[0].comps[1].list[1].getValueAtTime(2), n[0].comps[1].list[1].getValueAtTime(6)], [125, 175], 'the zoom goes on where it was'); assert.strictEqual(n[0].comps[2].list[0].v, 12); assert(n[0].link && n[0].link === n[1].link, 'sound and picture are linked');
}
{ // adjustment layer: made once, used again
  const p = film(); p.seq.head = 1; assert.strictEqual(tool(p, 'layer', { kind: 'adjust', seconds: 5 }), 'Adjustment Layer'); assert(lay(p).includes('v2 Adjustment Layer 1-6 0-5')); p.seq.head = 7; tool(p, 'layer', { kind: 'adjust', seconds: 2 }); assert.strictEqual(p.project.rootItem.list.filter(i => i.adjust).length, 1); assert(lay(p).includes('v1 Adjustment Layer 7-9 0-2') || lay(p).includes('v2 Adjustment Layer 7-9 0-2'), lay(p).join());
}
{ // effects of the app, kept and put on another clip, whose own start and speed count
  const p = film(), [c, e] = [at(p, 'v', 0, 0), at(p, 'v', 0, 1)]; pick(p, c); refuses(p, 'read', {}, /no effects/); tool(p, 'fx', { name: 'Gaussian Blur', pr: 'Gaussian Blur', ae: 'x', set: { 0: 25 } }); assert.strictEqual(c.comps[2].list[0].v, 25); refuses(p, 'fx', { name: 'Nope', pr: 'Nope' }, /did not add/); tool(p, 'fx', { name: 'Drop Shadow', pr: 'Drop Shadow' });
  c.comps[2].list[0].keys = [[2, 0], [3, 40]]; c.comps[3].list[0].v = [255, 200, 30, 40]; const rows = tool(p, 'read'); assert.deepStrictEqual(rows.map(r => r.n), ['Gaussian Blur', 'Drop Shadow']); Object.assign(e, { rate: 2, i: 5, o: 10 }); pick(p, e); assert.deepStrictEqual(tool(p, 'dress', { rows: rows.concat([{ n: 'Bought Glow', m: 'x', p: [] }]) }), [1, ['Bought Glow']]); assert.deepStrictEqual(e.comps[2].list[0].keys, [[10, 0], [12, 40]]); assert.deepStrictEqual(e.comps[3].list[0].v, [255, 200, 30, 40]);
}
{ // notes on the timeline, a gap closed, another shape, tidy project
  const p = film(); p.seq.markers.createMarker(1).name = 'Mine'; tool(p, 'marks', { list: [[2, 'Black gap'], [3, 'Short shot']] }); assert.deepStrictEqual(p.seq.notes.map(m => m.name), ['Mine', 'Check: Black gap', 'Check: Short shot']); assert.strictEqual(tool(p, 'marks', {}), 2); assert.deepStrictEqual(p.seq.notes.map(m => m.name), ['Mine']);
  const e = p.seq.all().filter(c => c.a === 4); e.forEach(c => { c.a += 2; c.b += 2; }); tool(p, 'gap', { from: 4, to: 6 }); assert.strictEqual(lay(p)[1], 'v0 shot 4-9 10-15');
  p.add('D:\\f\\old.mp4', { video: 5 }); assert.strictEqual(tool(p, 'tidy'), 1); const bin = p.project.rootItem.list.find(i => i.type === 2); assert.deepStrictEqual([bin.name, bin.list.map(i => i.name)], ['Unused', ['old.mp4']]); assert.strictEqual(tool(p, 'tidy'), 0); refuses(p, 'purge', {}, /Media Cache/);
  assert.strictEqual(tool(p, 'frame', { w: 1, h: 1 }), 'Reel 1x1'); assert.strictEqual(p.project.activeSequence.frameSizeHorizontal, 1920);
}
{ // locked tracks are left alone
  const p = film(); p.seq.lanes.v[0].locked = p.seq.lanes.a[0].locked = true; p.seq.head = 6; refuses(p, 'speed', { rate: 2 }, /locked tracks/);
}

// ---------- After Effects ----------
// Two shots, a title above them, music below
const reel = o => { const p = AE.open(Object.assign({ seconds: 12 }, o)); AE.clip(p.comp, { file: 'D:/f/a.mp4', start: 0, end: 4, from: 2, w: 1920, h: 1080, long: 30 }); AE.clip(p.comp, { file: 'D:/f/b.mp4', start: 4, end: 9, from: 10, w: 1920, h: 1080, long: 30 }); const m = AE.clip(p.comp, { file: 'D:/f/music.wav', start: 0, end: 12, w: 0, h: 0, long: 60 }); m.hasVideo = false; const t = p.comp.layers.addText('SALE'); t.name = 'Title'; t.inPoint = 1; t.outPoint = 3; p.comp.list.forEach(l => { l.selected = false; }); return p; };
const rows = (p, c = p.comp) => c.list.map(l => `${l.name} ${r2(l.inPoint)}-${r2(l.outPoint)} from ${r2(l.startTime)}`), by = (p, name, c = p.comp) => c.list.find(l => l.name === name), sel = (p, ...names) => { p.comp.list.forEach(l => { l.selected = names.includes(l.name); }); }, val = (l, m, t = l.comp.time) => l.tr('ADBE ' + m).at(t);
const frame = (l, t = l.comp.time) => { const r = l.sourceRectAtTime(t), q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => l.toFrame([r.left + x * r.width, r.top + y * r.height], t)); return [Math.min(...q.map(k => k[0])), Math.min(...q.map(k => k[1])), Math.max(...q.map(k => k[0])), Math.max(...q.map(k => k[1]))]; };
{ // place, numbers and keyframes, also on a layer that hangs on a turned one
  const p = reel(); p.comp.time = 2; let n = tool(p, 'now'); assert.deepStrictEqual([n.n, n.names, n.picked], [1, ['Title'], false]); sel(p, 'a.mp4'); const a = by(p, 'a.mp4'); tool(p, 'number', { what: 'size', value: 50 }); assert.deepStrictEqual(val(a, 'Scale').slice(0, 2), [50, 50]);
  tool(p, 'align', { x: 0, y: 1 }); near(frame(a), [0, 1380, 960, 1920]); const up = p.comp.layers.addNull(); up.name = 'Up'; up.tr('ADBE Rotate Z').value = 30; up.tr('ADBE Scale').value = [80, 80, 100]; sel(p, 'a.mp4'); a.parent = up; near(frame(a), [0, 1380, 960, 1920], 'the parent is set without a jump', 0.5); tool(p, 'align', { x: 0.5, y: 0.5 }); near(frame(a), [60, 690, 1020, 1230], 'inside a turned parent', 0.5);
  a.setParentWithJump(null); a.tr('ADBE Rotate Z').value = 20; const was = frame(a); tool(p, 'anchor', { x: 0, y: 0 }); near(val(a, 'Anchor Point').slice(0, 2), [0, 0]); near(frame(a), was, 'anchor'); tool(p, 'flip', { down: false }); near(frame(a), was, 'mirrored in place'); assert(val(a, 'Scale')[0] < 0); assert(tool(p, 'now').at.size > 0); tool(p, 'number', { what: 'size', value: 40 }); near(val(a, 'Scale').slice(0, 2).map(Math.abs), [40, 40]); assert(val(a, 'Scale')[0] < 0 && val(a, 'Scale')[1] > 0, 'still mirrored');
  tool(p, 'reset'); near([...val(a, 'Position').slice(0, 2), ...val(a, 'Scale').slice(0, 2), val(a, 'Rotate Z')], [540, 960, 100, 100, 0]); tool(p, 'fit', { fill: true }); near(frame(a), [540 - 960 * 16 / 9, 0, 540 + 960 * 16 / 9, 1920]); tool(p, 'key', { what: 'see' }); p.comp.time = 3; tool(p, 'number', { what: 'see', value: 20 }); assert.deepStrictEqual(a.tr('ADBE Opacity').keyed.map(k => k.slice(0, 2)), [[2, 100], [3, 20]]);
  a.threeDLayer = true; refuses(p, 'align', { x: 0, y: 0 }, /3D switch/); a.threeDLayer = false; a.tr('ADBE Position').separate = true; refuses(p, 'align', { x: 0, y: 0 }, /Separate Dimensions/);
}
{ // a text sits by its letters, not by the frame
  const p = reel(); sel(p, 'Title'); p.comp.time = 2; tool(p, 'align', { x: 0.5, y: 0 }); const b = frame(by(p, 'Title')); near([(b[0] + b[2]) / 2, b[1]], [540, 0]);
}
{ // stagger, and a still picture: the shots after it move, title and music last longer, movement stops
  const p = reel(); sel(p, 'a.mp4', 'Title'); tool(p, 'stagger', { step: 0.5 }); assert.deepStrictEqual(rows(p), ['Title 1.5-3.5 from 0.5', 'a.mp4 0-4 from -2', 'b.mp4 4-9 from -6', 'music.wav 0-12 from 0']);
  const q = reel(); q.comp.time = 2; sel(q, 'a.mp4'); const a = by(q, 'a.mp4'); a.tr('ADBE Scale').keyed = [[0, [100, 100, 100]], [4, [200, 200, 100]]]; assert.strictEqual(tool(q, 'freeze', { seconds: 2, push: true }), 1); assert.deepStrictEqual(rows(q), ['Title 1-5 from 0', 'a.mp4 (still) 2-4 from -2', 'a.mp4 4-6 from 0', 'a.mp4 0-2 from -2', 'b.mp4 6-11 from -4', 'music.wav 0-14 from 0']); assert.strictEqual(q.comp.duration, 14);
  const [s, r] = [q.comp.list[1], q.comp.list[2]]; assert.deepStrictEqual(s.group('ADBE Time Remapping').keyed.map(k => k.slice(0, 2)), [[2, 4]], 'one keyframe, at the fourth second of the file'); near(val(s, 'Scale', 3).slice(0, 2), [150, 150]); near(val(r, 'Scale', 4).slice(0, 2), [150, 150], 'the zoom goes on where it stopped'); near(val(r, 'Scale', 6).slice(0, 2), [200, 200]); assert(!s.audioEnabled && !s.locked);
  const u = reel(); u.comp.time = 2; sel(u, 'a.mp4'); tool(u, 'freeze', { seconds: 1, push: false }); assert.deepStrictEqual(rows(u).slice(0, 3), ['Title 1-3 from 0', 'a.mp4 (still) 2-3 from -2', 'a.mp4 0-4 from -2']); sel(u, 'Title'); refuses(u, 'freeze', { seconds: 1 }, /video or a composition/); by(u, 'a.mp4').stretch = -100; sel(u, 'a.mp4'); refuses(u, 'freeze', { seconds: 1 }, /backwards/);
}
{ // speed keeps the start, moves what follows once, and backwards mirrors what was there
  const p = reel(); sel(p, 'a.mp4'); assert.deepStrictEqual(tool(p, 'speed', { rate: 2, push: true }), [1, 0]); assert.deepStrictEqual(rows(p).slice(1, 3), ['a.mp4 0-2 from -1', 'b.mp4 2-7 from -8']); tool(p, 'speed', { rate: 1, push: false }); assert.deepStrictEqual(rows(p)[1], 'a.mp4 0-4 from -2');
  const q = reel(), a = by(q, 'a.mp4'), f = 1 / 30; sel(q, 'a.mp4'); tool(q, 'speed', { back: true }); const g = a.group('ADBE Time Remapping'); near([g.at(0), g.at(4 - f), g.at(2 - f / 2)], [6 - f, 2, 4 - f / 2]); assert.strictEqual(g.keyed.length, 2); assert.deepStrictEqual([a.inPoint, a.outPoint], [0, 4]); tool(q, 'speed', { back: true }); near([g.at(0), g.at(4 - f)], [2, 6 - f], 'and round again');
  const r = reel(); sel(r, 'a.mp4', 'Title'); by(r, 'Title').outPoint = 4; refuses(r, 'speed', { rate: 0.5, push: true }, /same time/); by(r, 'Title').inPoint = 0; tool(r, 'speed', { rate: 0.5, push: true }); assert.strictEqual(rows(r)[2], 'b.mp4 8-13 from -2', 'two that end together push once');
}
{ // cuts at scene changes
  const p = reel(); by(p, 'a.mp4').scenes = [1, 3]; sel(p, 'a.mp4'); assert.strictEqual(tool(p, 'scenes'), 2);
}
{ // lined up by their sound
  const p = reel(); sel(p, 'a.mp4', 'b.mp4'); assert.deepStrictEqual(tool(p, 'heard').map(x => x.slice(0, 5)), [[0, 'D:\\f\\b.mp4', 4, 10, 1], [1, 'D:\\f\\a.mp4', 0, 2, 1]]); tool(p, 'nudge', { by: [[1, 0.5]] }); assert.strictEqual(rows(p)[1], 'a.mp4 0.5-4.5 from -1.5');
}
{ // pre-compositions: in, own copy, and out again with parents, locks and times as they were
  const p = reel(); sel(p, 'a.mp4', 'Title'); assert.strictEqual(tool(p, 'nest', { apart: false }), 1); assert.deepStrictEqual(rows(p), ['Title nest 0-4 from 0', 'b.mp4 4-9 from -6', 'music.wav 0-12 from 0']); const inner = p.comp.list[0].source; assert.deepStrictEqual(rows(p, inner), ['Title 1-3 from 0', 'a.mp4 0-4 from -2']);
  const t = by(p, 'Title', inner), a = by(p, 'a.mp4', inner); a.tr('ADBE Position').value = [300, 400, 0]; t.setParentWithJump(a); a.locked = true; sel(p, 'Title nest'); assert.deepStrictEqual(tool(p, 'copy'), [1, []]); assert.notStrictEqual(p.comp.list[0].source, inner); assert.strictEqual(p.comp.list[0].source.name, 'Title nest copy'); assert.strictEqual(p.comp.list[0].source.list[0].parent, p.comp.list[0].source.list[1], 'links stay inside the copy');
  p.comp.list[0].source = inner; const was = t.toFrame([0, 0], 2); assert.deepStrictEqual(tool(p, 'unnest'), [1, []]); assert.deepStrictEqual(rows(p), ['Title 1-3 from 0', 'a.mp4 0-4 from -2', 'b.mp4 4-9 from -6', 'music.wav 0-12 from 0']); const T = by(p, 'Title'); assert.strictEqual(T.parent, by(p, 'a.mp4')); near(T.toFrame([0, 0], 2), was, 'in the same place'); assert(by(p, 'a.mp4').locked && a.locked && t.parent === a, 'the pre-composition is as it was');
}
{ // out of one that was moved, scaled and cut: it stays as a hidden holder; what was never seen is left out
  const p = reel(); sel(p, 'a.mp4', 'b.mp4', 'Title'); tool(p, 'nest', { apart: false }); const pre = p.comp.list[0]; pre.tr('ADBE Scale').value = [50, 50, 100]; pre.tr('ADBE Position').value = [200, 500, 0]; pre.startTime = 2; pre.inPoint = 2; pre.outPoint = 5; const a = by(p, 'a.mp4', pre.source), want = pre.toFrame(a.toFrame([0, 0], 1), 3); sel(p, pre.name); assert.deepStrictEqual(tool(p, 'unnest'), [1, []]);
  assert.deepStrictEqual(rows(p), ['Title 3-5 from 2', 'a.mp4 2-5 from 0', 'Title nest 2-5 from 2', 'music.wav 0-12 from 0']); assert(!pre.enabled && !pre.audioEnabled); near(by(p, 'a.mp4').toFrame([0, 0], 3), want, 'moved along'); pre.stretch = 200; pre.selected = true; refuses(p, 'unnest', {}, /speed/);
}
{ // each on its own
  const p = reel(); sel(p, 'a.mp4', 'b.mp4'); assert.strictEqual(tool(p, 'nest', { apart: true }), 2); assert.deepStrictEqual(rows(p), ['Title 1-3 from 0', 'a nest 0-4 from 0', 'b nest 4-9 from 0', 'music.wav 0-12 from 0']);
}
{ // new layers
  const p = reel(); p.comp.time = 2; for (const kind of ['text', 'adjust', 'colour', 'null']) tool(p, 'layer', { kind, seconds: 3, colour: '#ff8800' }); assert.deepStrictEqual(p.comp.list.slice(0, 4).map(l => [l.inPoint, l.outPoint, !!l.nullLayer, l.adjustmentLayer]), [[2, 5, true, false], [2, 5, false, false], [2, 5, false, true], [2, 5, false, false]]);
}
{ // effects of the app, kept with their keyframes and pace, and ready-made presets
  const p = reel(); sel(p, 'a.mp4'); tool(p, 'fx', { name: 'Gaussian Blur', ae: 'ADBE Gaussian Blur 2', set: { 1: 30 } }); const a = by(p, 'a.mp4'), b = by(p, 'b.mp4'), fx = l => l.group('ADBE Effect Parade').kids; assert.strictEqual(fx(a)[0].kids[0].value, 30); refuses(p, 'fx', { name: 'Ultra Key', pr: 'Ultra Key' }, /has no "Ultra Key"/); tool(p, 'fx', { name: 'Mirror', ae: 'ADBE Mirror', set: { 1: 'middle' } }); assert.deepStrictEqual(fx(a)[1].kids[0].value, [960, 540]); fx(a).pop();
  tool(p, 'fx', { name: 'Crop', pr: 'Crop' }); assert.deepStrictEqual(a.group('ADBE Mask Parade').kids[0].kids[0].value.vertices, [[0, 129.6], [1920, 129.6], [1920, 950.4], [0, 950.4]]);
  const pr = a.property('ADBE Effect Parade').property(1).property(1); pr.setValueAtTime(1, 0); pr.setValueAtTime(2, 50); const E = AE.KeyframeEase; pr.setTemporalEaseAtKey(2, [new E(0, 80)], [new E(0, 33)]); const kept = tool(p, 'read'); assert.deepStrictEqual(kept[0].m, 'ADBE Gaussian Blur 2'); sel(p, 'b.mp4'); assert.deepStrictEqual(tool(p, 'dress', { rows: kept.concat([{ n: 'Bought Glow', m: 'NOPE', p: [] }]) }), [1, ['Bought Glow']]); assert.deepStrictEqual(fx(b)[0].kids[0].keyed.map(k => k.slice(0, 2)), [[5, 0], [6, 50]]); assert.strictEqual(fx(b)[0].kids[0].keyed[1][2].ie[0].influence, 80);
  sel(p, 'a.mp4', 'b.mp4'); tool(p, 'ffx', { path: 'D:/p/one.ffx' }); assert.deepStrictEqual([a.presets.length, b.presets.length, a.selected, b.selected], [1, 1, true, true], 'once on each');
}
{ // notes, a gap closed, another shape, tidy project, memory
  const p = reel(); tool(p, 'marks', { list: [[2, 'Black gap']] }); assert.deepStrictEqual(p.comp.marks.map(m => [m[0], m[1].comment]), [[2, 'Check: Black gap']]); tool(p, 'marks', {}); assert.strictEqual(p.comp.marks.length, 0); by(p, 'b.mp4').startTime += 1; tool(p, 'gap', { from: 4, to: 5 }); assert.strictEqual(rows(p)[2], 'b.mp4 4-9 from -6'); assert.strictEqual(p.comp.duration, 12);
  p.project.list.push(p.comp.list[1].source); const old = p.project.importFile({ fsName: 'D:/f/old.mp4' }); assert.strictEqual(tool(p, 'tidy'), 1); assert.strictEqual(old.parentFolder.name, 'Unused'); assert.strictEqual(tool(p, 'tidy'), 0); tool(p, 'purge'); assert.strictEqual(p.app.purged, 'ALL_CACHES');
  p.comp.time = 2; const a = by(p, 'a.mp4'), was = frame(a, 2), names = rows(p); a.locked = true; assert.strictEqual(tool(p, 'frame', { w: 1, h: 1 }), 'Reel 1x1'); const c = p.project.activeItem; assert.deepStrictEqual([c.width, c.height], [1080, 1080]); assert.deepStrictEqual(rows(p), names, 'the first one is as it was'); c.time = 2; const n = frame(by(p, 'a.mp4', c), 2); near([(n[0] + n[2]) / 2, (n[1] + n[3]) / 2, n[2] - n[0]], [540, 540, was[2] - was[0]]); assert(by(p, 'a.mp4', c).locked);
  p.project.activeItem = p.comp; tool(p, 'frame', { w: 16, h: 9 }); const wide = p.project.activeItem; assert.deepStrictEqual([wide.width, wide.height], [1920, 1080]); near(frame(by(p, 'a.mp4', wide), 2)[2] - frame(by(p, 'a.mp4', wide), 2)[0], (was[2] - was[0]) * 1920 / 1080, 'filled');
  refuses(p, 'split', {}, /Premiere Pro/);
}
{ // a layer that cannot be copied: nothing is changed
  const p = reel(); sel(p, 'a.mp4', 'Title'); tool(p, 'nest', { apart: false }); const inner = p.comp.list[0].source, was = JSON.stringify([rows(p), rows(p, inner)]); by(p, 'Title', inner).setParentWithJump(by(p, 'a.mp4', inner)); by(p, 'Title', inner).copyToComp = () => { throw new Error('No'); }; sel(p, 'Title nest'); refuses(p, 'unnest', {}, /nothing was changed/); assert.strictEqual(JSON.stringify([rows(p), rows(p, inner)]), was); assert.strictEqual(by(p, 'Title', inner).parent, by(p, 'a.mp4', inner));
}
// ---------- The older panels in Premiere Pro: a clip at double speed, and full tracks ----------
for (const version of ['25.2', '26.0']) {
  const ok = r => { assert(r.startsWith('OK\n'), text(r)); return r.slice(3); }, T = JSON.stringify(tmp), p = PR.open({ version }), i = p.add(__filename, { video: 20, audio: 20, w: 1080, h: 1920 }); // cpInfo only lists files that exist
  i.setInPoint(4, 4); i.setOutPoint(12, 4); p.seq.overwriteClip(i, 2, 0, 0); pick(p, at(p, 'v', 0, 0)); tool(p, 'speed', { rate: 2 });
  const c = at(p, 'v', 0, 0); assert.deepStrictEqual([c.a, c.b, c.i, c.o, c.rate], [2, 6, 2, 6, 2]); near(ok(p.run('cpItems()')).split('\n')[0].split('\t').slice(2, 6).map(Number), [2, 6, 4, 2], 'start in the source, and speed'); near(ok(p.run('cpInfo()')).split('\n')[1].split('\t').slice(1).map(Number), [2, 6, 4, 2]); near(+ok(p.run('cpUnder(3, 2, 0.5, false)')).split('\t')[2], 6, 'one second into the clip is two into its source', 0.02);
  p.seq.head = 3; fs.writeFileSync(tmp, JSON.stringify({ name: 'Zoom', start: 3, keys: [[0, 1, 0, 0, 0, 0], [0.5, 2, 0, 0, 0, 30], [1, 1, 0, 0, 0, 0]] })); assert.strictEqual(ok(p.run(`cpShift(${T})`)), '1'); assert.deepStrictEqual(c.comps[1].list[1].keys, [[6, 100], [7, 200], [8, 100]], 'keyframes in seconds of the source'); near(+ok(p.run('cpUnder(3.5, 1, 0.01, false)')).split('\t')[6].split(' ')[0], 2, 'twice the size half way');
  const s = p.add('D:\\s\\x.wav', { audio: 30 }); for (let k = 0; k < 3; k++) p.seq.track('a', k).overwriteClip(s, 0); fs.writeFileSync(tmp, JSON.stringify([['D:\\s\\hit.wav', 1, 2, 'audio', 0, 0]])); ok(p.run(`cpFiles(${T})`)); assert.strictEqual(p.seq.lanes.a.length, 4, version); assert.strictEqual(p.seq.lanes.a[3].clips.length, 1); p.seq.sound();
}
fs.unlinkSync(tmp);
console.log('toolbox ok');
