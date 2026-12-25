// Builds every look on every kind of drawing in a strict stand-in for After Effects, and compares it with what the panel worked out.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { open, mask, REFUSED } = require('./fake-ae.js'), { Shapes } = require('../shapes-list.js'), { Looks } = require('../looks-gl.js');
const file = path.join(os.tmpdir(), 'cp-look-check.json'), ok = r => { const [s, ...t] = r.split('\n'); assert.strictEqual(s, 'OK', decodeURIComponent(t.join('\n'))); return t.join('\n'); };
const near = (a, b) => Array.isArray(b) ? b.slice(0, 2).every((x, i) => near(a[i], x)) : Math.abs(a - b) <= 0.02 + Math.abs(b) * 1e-3;

// A drawing: a scaled, turned rectangle in a parent, a circle, a pen path, a text and a mask on a picture
const DRAW = {
  rect(a) { const S = a.comp.layers.addShape(), holder = a.comp.layers.addShape(); holder.name = 'Holder'; holder.property('ADBE Transform Group').property('ADBE Position').setValue([140, 60]); const g = S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group'); g.name = 'Rectangle "1"'; const c = g.property('ADBE Vectors Group'), r = c.addProperty('ADBE Vector Shape - Rect'); r.property('ADBE Vector Rect Size').setValue([300, 180]); r.property('ADBE Vector Rect Position').setValue([20, -10]); c.addProperty('ADBE Vector Graphic - Stroke'); c.addProperty('ADBE Vector Graphic - Fill'); S._parent = holder; const t = S.property('ADBE Transform Group'); t.property('ADBE Position').setValue([400, 900]); t.property('ADBE Scale').setValue([200, 200]); t.property('ADBE Rotate Z').setValue(12); return S; },
  circle(a) { const S = a.comp.layers.addShape(); S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Ellipse').property('ADBE Vector Ellipse Size').setValue([420, 420]); return S; },
  path(a) { const S = a.comp.layers.addShape(); S.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Group').property('ADBE Vector Shape').setValue({ vertices: [[-200, 0], [0, -160], [220, 40], [60, 200], [-90, 150]], inTangents: Array(5).fill([0, 0]), outTangents: Array(5).fill([0, 0]), closed: true }); return S; },
  text(a) { return a.comp.layers.addText('SALE'); },
  mask(a) { const l = a.comp.layers.addSolid([0.2, 0.3, 0.4], 'Clip', 1080, 1920); mask(l, [[200, 500], [800, 500], [800, 900], [200, 900]]); return l; },
};
let built = 0, worked = 0;
for (const version of [22, 24]) for (const kind of Object.keys(DRAW)) for (const [n, look] of Shapes.LOOKS.entries()) {
  if (version === 22 && n % 5) continue; // the old matte way needs only a sample
  if (kind === 'text' && look.noText) continue;
  const a = open({ version }), S = DRAW[kind](a); a.comp.time = 1.5; S.inPoint = 0.5; S.outPoint = 6; S.selected = true;
  const before = JSON.stringify(a.comp.list.map(l => l.plain())), rows = ok(a.run('cpShapes()')).split('\n').map(r => r.split('\t')), [W, H] = rows[0].map(Number), [at, is, cx, cy, w, h, turn, start, end] = rows[1].map((x, i) => i === 1 ? x : +x);
  assert.strictEqual(is, { rect: 'rect', circle: 'circle', path: 'path', text: 'text', mask: 'rect' }[kind]);
  const how = Shapes.ARRIVE[n % 4], now = { W, H, u: Math.min(W, H) / 1080, t: 1.5 - start, length: end - start, set: look.set, colours: look.colours, box: { cx, cy, w, h, turn }, round: is === 'rect' ? 24 : 0 };
  const want = Shapes.forApp(Shapes.arrive(look, how), now); fs.writeFileSync(file, JSON.stringify({ name: look.name, items: [Object.assign({ layer: at }, want)], media: look.kind === 'Picture' ? 'D:/x/photo.jpg' : '' }));
  assert.strictEqual(ok(a.run(`cpLook(${JSON.stringify(file)})`)), '', look.name); built++; assert.deepStrictEqual(REFUSED, [], look.name);
  // Every expression works, at several times, and gives what the panel worked out
  const where = `${look.name} on ${kind} in ${version}`, comps = a.project.list.filter(i => i.list), D = kind === 'mask' ? a.comp.list.find(l => l.name === 'Clip shape') : S; assert(D.adjustmentLayer && D.selected, where);
  for (const c of comps) for (const l of c.list) { const each = g => g.kids ? g.kids.forEach(each) : g.expr && [0, 0.6, 1.5, 5.9, 8].forEach(t => { assert(!g.wrong, where + ': ' + g.wrong); g.at(t); worked++; }); l.groups.forEach(each); }
  const twins = a.comp.list.filter(l => l !== D && l.enabled && l.comment.startsWith('part of')).reverse(); assert.strictEqual(twins.length, want.parts.length, where); assert(twins.every(l => l.locked && l.shy && l.index > D.index), where);
  want.parts.forEach((p, i) => {
    const l = twins[i], fx = l.group('ADBE Effect Parade').kids; assert.strictEqual(l.blendingMode, p.mode); assert.strictEqual(l.adjustmentLayer, p.kind === 'lens'); assert.strictEqual(!!l.matte, p.clip); if (p.clip) assert(l.matte.index === l.index - 1 && !l.matte.enabled, where);
    assert.strictEqual(fx.length, p.fx.length); p.fx.forEach(([name, set], j) => { assert(Looks.KNOWS(name), name); assert.strictEqual(fx[j].match, name); set.forEach(([k, v]) => { if (typeof v === 'string') return assert(fx[j].kids[k - 1].value.source.list, where); const got = fx[j].kids[k - 1].at(1.5), hope = v && v.f ? v.v : v; assert(near(got, hope), `${where}: ${name} ${k} is ${got}, the panel says ${hope}`); }); });
    assert(near(l.tr('ADBE Opacity').at(1.5), p.opacity.v), where); assert.strictEqual(l.tr('ADBE Opacity').at(0.1), 0); assert.strictEqual(l.tr('ADBE Opacity').at(6), 0);
    if (l.shape && !p.out && !p.corners && !p.place) { const x = l.outline(1.5)[0].points, y = D.outline(1.5)[0].points; x.forEach((q, k) => assert(near(l.toFrame(q, 1.5), D.toFrame(y[k], 1.5)), where)); } // the copy lies on the drawing
  });
  assert.strictEqual(comps.length, 1 + want.maps.length);
  if (kind !== 'mask') { ok(a.run('cpLookOff()')); S.selected = true; assert.strictEqual(JSON.stringify(a.comp.list.map(l => l.plain())), before, where + ': removing leaves the drawing as it was'); assert.strictEqual(a.project.list.filter(i => i.list).length, 1); }
}
fs.unlinkSync(file);
{ const a = open(); assert.strictEqual(ok(a.run('cpShapes()')).split('\n').length, 1); } // nothing drawn: the panel makes a new shape
console.log(`shapes ok: ${built} looks built, ${worked} expressions worked out`);
