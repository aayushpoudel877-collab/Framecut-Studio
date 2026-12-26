// A strict stand-in for After Effects layers. It knows only real names and setting numbers, refuses what After Effects refuses
// and works out expressions, so a look built by host.jsx can be checked, and drawn, without After Effects.
const { load, long } = require('./fake-host.js');
const PropertyType = { PROPERTY: 1, INDEXED_GROUP: 2, NAMED_GROUP: 3 }, MODES = ['NORMAL', 'ADD', 'SUBTRACT', 'SCREEN', 'MULTIPLY', 'OVERLAY', 'LIGHTEN', 'DARKEN', 'SOFT_LIGHT'];
const LIST = {}, path = (v = [], i, o, closed = true) => ({ vertices: v, inTangents: i || v.map(() => [0, 0]), outTangents: o || v.map(() => [0, 0]), closed });
const MOVES = [['Anchor', 'anchorPoint', [0, 0]], ['Position', 'position', [0, 0]], ['Scale', 'scale', [100, 100]], ['Skew', 'skew', 0], ['Skew Axis', 'skewAxis', 0], ['Rotation', 'rotation', 0], ['Group Opacity', 'opacity', 100]];
const V = (kind, say, ...rows) => ['ADBE Vector ' + kind, [say, rows.map(([m, short, first]) => ['ADBE Vector ' + m, short, first])]];
// What can stand in a shape layer: display name, then settings as [match name, name in expressions, first value]
const PARTS = Object.fromEntries([
  ['ADBE Vector Group', ['Group', [['ADBE Vectors Group', 'content', LIST], ['ADBE Vector Transform Group', 'transform', MOVES.map(([m, s, f]) => ['ADBE Vector ' + m, s, f])]]]],
  V('Shape - Rect', 'Rectangle Path', ['Shape Direction', 'dir', 1], ['Rect Size', 'size', [100, 100]], ['Rect Position', 'position', [0, 0]], ['Rect Roundness', 'roundness', 0]),
  V('Shape - Ellipse', 'Ellipse Path', ['Shape Direction', 'dir', 1], ['Ellipse Size', 'size', [100, 100]], ['Ellipse Position', 'position', [0, 0]]),
  V('Shape - Star', 'Polystar Path', ['Star Type', 'type', 1], ['Star Points', 'points', 5], ['Star Position', 'position', [0, 0]], ['Star Rotation', 'rotation', 0], ['Star Inner Radius', 'innerRadius', 50], ['Star Outer Radius', 'outerRadius', 100], ['Star Inner Roundess', 'innerRoundness', 0], ['Star Outer Roundess', 'outerRoundness', 0]),
  V('Shape - Group', 'Path', ['Shape Direction', 'dir', 1], ['Shape', 'path', path()]),
  V('Graphic - Fill', 'Fill', ['Blend Mode', 'mode', 1], ['Composite Order', 'order', 1], ['Fill Rule', 'rule', 1], ['Fill Color', 'color', [1, 0, 0, 1]], ['Fill Opacity', 'opacity', 100]),
  V('Graphic - Stroke', 'Stroke', ['Blend Mode', 'mode', 1], ['Composite Order', 'order', 1], ['Stroke Color', 'color', [1, 1, 1, 1]], ['Stroke Opacity', 'opacity', 100], ['Stroke Width', 'strokeWidth', 2], ['Stroke Line Cap', 'lineCap', 1], ['Stroke Line Join', 'lineJoin', 1], ['Stroke Miter Limit', 'miterLimit', 4], ['Stroke Dashes', 'dash', LIST]),
  V('Filter - Trim', 'Trim Paths', ['Trim Start', 'start', 0], ['Trim End', 'end', 100], ['Trim Offset', 'offset', 0], ['Trim Type', 'type', 1]),
  V('Filter - RC', 'Round Corners', ['RoundCorner Radius', 'radius', 10]),
]);
const DASHES = ['ADBE Vector Stroke Dash 1', 'ADBE Vector Stroke Gap 1', 'ADBE Vector Stroke Offset'];
// Effects: one letter per setting. s number, p point, c colour, l layer, "." something else
const FX = { 'ADBE Gaussian Blur 2': 'sss', 'ADBE Geometry2': 'ppssssssssss', 'ADBE Tint': 'ccs', 'ADBE Tritone': 'cccs', 'ADBE Mosaic': 'sss', 'ADBE Invert': 'ss', 'ADBE Exposure2': '..sss................s', 'ADBE Brightness & Contrast 2': 'sss', 'ADBE Color Balance (HLS)': 'sss', 'ADBE Posterize': 's', 'ADBE Find Edges': 'ss', 'ADBE Noise2': 'sss', 'ADBE Solid Composite': 'scss', 'ADBE Ramp': 'pcpcsss', 'ADBE 4ColorGradient': 'pcpcpcpcss..ss', 'ADBE Displacement Map': 'lsssssss', 'ADBE Turbulent Displace': 'ssspss...s.sss', 'ADBE Wave Warp': 'ssssssss', 'ADBE Roughen Edges': 'sssssspssc...s', 'ADBE Venetian Blinds': 'ssss', 'ADBE Tile': 'psssssss', 'ADBE Shift Channels': 'ssss', 'CC Light Sweep': 'psssssscs', 'ADBE Slider Control': 's', 'ADBE Color Control': 'c', 'ADBE Checkbox Control': 's' };
// What can be added to a text layer, by the list it goes in, and the range each setting allows
const N = (...rows) => rows.map(([m, short, first]) => ['ADBE Text ' + m, short, first]);
const TEXT = {
  'ADBE Text Animators': { Animator: N(['Selectors', 'selector', LIST], ['Animator Properties', 'property', LIST]) },
  'ADBE Text Selectors': {
    Selector: N(['Percent Start', 'start', 0], ['Percent End', 'end', 100], ['Percent Offset', 'offset', 0], ['Range Advanced', 'advanced', N(['Range Units', 'units', 1], ['Range Type2', 'basedOn', 1], ['Selector Mode', 'mode', 1], ['Selector Max Amount', 'amount', 100], ['Range Shape', 'shape', 1], ['Selector Smoothness', 'smoothness', 100], ['Levels Max Ease', 'easeHigh', 0], ['Levels Min Ease', 'easeLow', 0], ['Randomize Order', 'randomizeOrder', 0], ['Random Seed', 'randomSeed', 0])]),
    'Wiggly Selector': N(['Selector Mode', 'mode', 3], ['Wiggly Max Amount', 'maxAmount', 100], ['Wiggly Min Amount', 'minAmount', -100], ['Range Type2', 'basedOn', 1], ['Temporal Freq', 'wigglesSecond', 2], ['Character Correlation', 'correlation', 50]),
  },
  'ADBE Text Animator Properties': { Opacity: 100, 'Position 3D': [0, 0, 0], 'Scale 3D': [100, 100, 100], Rotation: 0, Skew: 0, Blur: [0, 0], 'Tracking Amount': 0, 'Character Offset': 0, 'Fill Color': [1, 0, 0, 1] },
};
const LIMIT = { 'Percent Start': [0, 100], 'Percent End': [0, 100], 'Percent Offset': [-100, 100], 'Levels Max Ease': [-100, 100], 'Levels Min Ease': [-100, 100], 'Range Type2': [1, 4], 'Range Shape': [1, 6], 'Anchor Point Option': [1, 4], 'Random Seed': [0, 10000], Opacity: [0, 100] };
const along = (keys, t) => { const k = keys.findIndex(x => x[0] >= t); if (!k) return keys[0][1]; if (k < 0) return keys[keys.length - 1][1]; const [[a, v], [b, w]] = [keys[k - 1], keys[k]], q = (t - a) / (b - a); return Array.isArray(v) ? v.map((x, i) => x + (w[i] - x) * q) : v + (w - v) * q; };
const USED = new Set(), REFUSED = []; // expressions with an error, which host.jsx takes off again
const FIRST = { s: 0, p: [0, 0], c: [1, 0, 0, 1], l: null };
const copy = v => v && typeof v === 'object' && !(v instanceof Layer) ? JSON.parse(JSON.stringify(v)) : v;

class Node {
  constructor(layer, up, match, name, first, short) {
    Object.assign(this, { layer, up, match, name, short: short || name, gen: 0 });
    if (first === LIST) this.kids = []; else if (Array.isArray(first) && Array.isArray(first[0])) this.kids = first.map(([m, s, f]) => new Node(layer, this, m, s, f)); else this.value = copy(first);
    this.list = first === LIST;
  }
  clone(layer, up) { const n = Object.assign(Object.create(Node.prototype), this, { layer, up, value: copy(this.value) }); if (this.kids) n.kids = this.kids.map(k => k.clone(layer, n)); return n; }
  plain() { return this.kids ? [this.match, this.name, this.kids.map(k => k.plain())] : [this.match, this.value instanceof Layer ? this.value.name : this.value, this.expr || '', this.mode]; }
  at(t) { return this.expr ? work(this, t) : this.keyed ? along(this.keyed, t) : this.value; }
}
// What a script holds: goes stale when the list it is in changes, as in After Effects
class Ref {
  constructor(n) { this._n = n; this._marks = []; for (let k = n; k; k = k.up) if (k.up && k.up.list) this._marks.push([k.up, k.up.gen]); }
  get n() { if (this._marks.some(([l, g]) => l.gen !== g) || this._n.gone) throw new Error('Object is invalid: ' + this._n.match); return this._n; }
  get matchName() { return this.n.match; } get name() { return this.n.name; } set name(v) { this.n.name = v; }
  get propertyType() { return this.n.kids ? this.n.list ? 2 : 3 : 1; } get numProperties() { return this.n.kids ? this.n.kids.length : undefined; }
  property(k) { if (!this.n.kids) throw new Error(this.n.match + ' is not a group'); const hit = typeof k === 'number' ? this.n.kids[k - 1] : this.n.kids.find(x => x.match === k || x.name === k); if (typeof k === 'number' && !hit) throw new Error('No property ' + k); return hit ? new Ref(hit) : null; }
  addProperty(m) {
    const n = this.n; if (!n.list) throw new Error('Cannot add to ' + n.match);
    let kid;
    if (n.match === 'ADBE Effect Parade') { if (!FX[m]) throw new Error('No effect ' + m); kid = new Node(n.layer, n, m, m, [...FX[m]].map((c, i) => [`${m}-${String(i + 1).padStart(4, '0')}`, '', FIRST[c]])); kid.kids.forEach((k, i) => { k.kind = FX[m][i]; }); }
    else if (TEXT[n.match]) { const short = m.replace('ADBE Text ', ''), first = TEXT[n.match][short]; if (first === undefined || short === m) throw new Error('Cannot add ' + m + ' to ' + n.match); kid = new Node(n.layer, n, m, short + ' ' + (n.kids.length + 1), first); }
    else if (n.match === 'ADBE Vector Stroke Dashes') { if (!DASHES.includes(m)) throw new Error('No ' + m); kid = new Node(n.layer, n, m, m, m === DASHES[2] ? 0 : 10); }
    else { if (!PARTS[m] || !/^ADBE (Root Vectors|Vectors) Group$/.test(n.match)) throw new Error('Cannot add ' + m + ' to ' + n.match); kid = new Node(n.layer, n, m, PARTS[m][0] + ' ' + (n.kids.filter(k => k.match === m).length + 1), PARTS[m][1]); }
    n.kids.push(kid); n.gen++; return new Ref(kid);
  }
  remove() { const n = this.n; if (!n.up.list) throw new Error('Cannot remove ' + n.match); n.up.kids.splice(n.up.kids.indexOf(n), 1); n.up.gen++; n.gone = true; }
  get maskMode() { return this.n.mode; } set maskMode(v) { if (v === undefined) throw new Error('No such mask mode'); this.n.mode = v; }
  get dimensionsSeparated() { return !!this.n.separate; } set dimensionsSeparated(v) { this.n.separate = v; }
  get value() { return copy(this.n.at(this.n.layer.comp.time)); }
  valueAtTime(t) { return copy(this.n.at(t)); }
  setValue(v) {
    const n = this.n, was = n.value, bad = () => { throw new Error(`Bad value for ${n.match}: ${JSON.stringify(v)}`); }, num = x => typeof x === 'number' && isFinite(x);
    const span = LIMIT[n.match.replace('ADBE Text ', '')]; if (n.keyed || span && !(v >= span[0] && v <= span[1])) bad();
    if (n.kids || n.kind === '.' || n.separate) bad();
    if (n.kind === 'l') { if (!Number.isInteger(v) || !(v = n.layer.comp.list[v - 1])) bad(); } else if (Array.isArray(was)) { if (!Array.isArray(v) || !v.every(num) || (was.length === 4 ? v.length < 3 : v.length < 2) || v.length > 4) bad(); if (was.length === 3 && v.length === 2) v = [v[0], v[1], was[2]]; } else if (typeof was === 'number') { if (!num(v)) bad(); } else if (was && was.vertices) { if (!v.vertices) bad(); }
    n.value = copy(v);
  }
  get canSetExpression() { return !this.n.kids; } get expression() { return this.n.expr || ''; } get expressionError() { return this.n.wrong || ''; }
  set expression(s) { const n = this.n; if (n.kids) throw new Error('No expressions on ' + n.match); n.expr = s; n.wrong = ''; if (s) USED.add(s); if (s) try { work(n, n.layer.comp.time); work(n, 0); } catch (e) { n.wrong = e.message; REFUSED.push(e.message + ' in ' + s); } }
  get numKeys() { return this.n.keyed ? this.n.keyed.length : this.n.keys || 0; } removeKey() { this.n.keys--; }
  setValueAtTime(t, v) { const n = this.n, had = n.keyed || [], still = n.value; n.keyed = null; this.setValue(v); n.keyed = had.filter(k => k[0] !== t).concat([[t, n.value]]).sort((a, b) => a[0] - b[0]); n.value = still; }
}
const vec = (a, b) => Math.hypot(a[0] - (b ? b[0] : 0), a[1] - (b ? b[1] : 0));
// The value of an expression, which must be the same kind of thing as the value it replaces
function work(n, t) {
  const l = n.layer, c = l.comp, env = { time: t, thisComp: compOf(c, t), thisLayer: layerOf(l, t), comp: name => { const hit = c.project.list.filter(i => i instanceof CompItem && i.name === name); if (!hit.length) throw new Error('No composition ' + name); return compOf(hit[0], t); }, parent: l._parent && layerOf(l._parent, t), effect: name => layerOf(l, t).effect(name), value: n.keyed ? along(n.keyed, t) : n.value, loopOut: kind => { const k = n.keyed, a = k && k[0][0], b = k && k[k.length - 1][0]; if (kind !== 'cycle' || !k || k.length < 2) throw new Error('Nothing to loop'); return along(k, t > b ? a + (t - a) % (b - a) : t); }, length: vec, radiansToDegrees: r => r * 180 / Math.PI, degreesToRadians: d => d * Math.PI / 180, createPath: (v, i, o, closed) => path(v, i && i.length ? i : null, o && o.length ? o : null, closed), Math, width: 1, height: 1, speed: 0, index: l.index, window: undefined, document: undefined, require: undefined, module: undefined };
  const out = new Function('E', 's', 'with (E) { return eval(s); }')(env, n.expr), was = n.value, num = x => typeof x === 'number' && isFinite(x);
  if (Array.isArray(was) ? !(Array.isArray(out) && out.length >= 2 && out.every(num)) : typeof was === 'number' ? !num(out) : was && was.vertices ? !(out && out.vertices) : out === undefined) throw new Error(`Expression on ${n.match} gave ${JSON.stringify(out)}: ${n.expr}`);
  return was && was.text !== undefined ? Object.assign({}, was, { text: out.text === undefined ? String(out) : out.text }) : out;
}
const compOf = (c, t) => ({ name: c.name, width: c.width, height: c.height, duration: c.duration, layer: k => { const l = typeof k === 'number' ? c.list[k - 1] : c.list.find(x => x.name === k); if (!l) throw new Error('No layer ' + k); return layerOf(l, t); } });
const inside = (n, t) => new Proxy({}, { get: (_, k) => {
  if (k === 'content') return name => { const from = n.match === 'ADBE Root Vectors Group' ? n : n.kids.find(x => x.match === 'ADBE Vectors Group'), hit = (from && from.kids || []).find(x => x.name === name); if (!hit) throw new Error('No content ' + name); return inside(hit, t); };
  const hit = n.kids.find(x => x.short === k); if (!hit) { if (typeof k === 'symbol') return undefined; throw new Error(`${n.match} has no ${String(k)}`); } return hit.kids ? inside(hit, t) : copy(hit.at(t));
} });
function layerOf(l, t) {
  const tr = {}; for (const [k, m] of [['anchorPoint', 'ADBE Anchor Point'], ['position', 'ADBE Position'], ['scale', 'ADBE Scale'], ['rotation', 'ADBE Rotate Z'], ['opacity', 'ADBE Opacity']]) Object.defineProperty(tr, k, { get: () => l.tr(m).at(t) });
  return { name: l.name, index: l.index, width: l.width, height: l.height, inPoint: l.inPoint, outPoint: l.outPoint, transform: tr, get parent() { return l._parent && layerOf(l._parent, t); }, get text() { return { sourceText: l.group('ADBE Text Properties').kids[0].at(t) }; },
    content: name => inside(l.group('ADBE Root Vectors Group'), t).content(name), effect: name => { const fx = l.group('ADBE Effect Parade').kids.find(x => x.name === name); if (!fx) throw new Error('No effect ' + name + ' on ' + l.name); return k => copy(fx.kids[k - 1].at(t)); },
    sourceRectAtTime: s => l.sourceRectAtTime(s), toComp: p => l.toFrame(p, t), fromComp: p => l.fromFrame(p, t) };
}

class Layer {
  constructor(c, o) {
    Object.assign(this, { comp: c, name: 'Layer', comment: '', enabled: true, hasVideo: true, audioEnabled: false, locked: false, shy: false, selected: false, adjustmentLayer: false, threeDLayer: false, blendingMode: 'NORMAL', inPoint: 0, outPoint: c.duration, startTime: 0, stretch: 100, width: c.width, height: c.height, source: null, hasAudio: false, groups: [] }, o);
    this.placed = true;
    const add = (m, first) => { const n = new Node(this, null, m, m, first); this.groups.push(n); return n; };
    add('ADBE Transform Group', [['ADBE Anchor Point', '', [0, 0, 0]], ['ADBE Position', '', [c.width / 2, c.height / 2, 0]], ['ADBE Position_0', '', 0], ['ADBE Position_1', '', 0], ['ADBE Scale', '', [100, 100, 100]], ['ADBE Rotate Z', '', 0], ['ADBE Opacity', '', 100]]);
    if (this.source) this.tr('ADBE Anchor Point').value = [this.width / 2, this.height / 2, 0];
    add('ADBE Effect Parade', LIST); add('ADBE Mask Parade', LIST);
    if (o.shape) add('ADBE Root Vectors Group', LIST);
    if (o.words) { add('ADBE Text Properties', N(['Document', 'sourceText', 0], ['More Options', 'moreOption', N(['Anchor Point Option', 'anchorPointGrouping', 1], ['Anchor Point Align', 'groupingAlignment', [0, 0]])], ['Animators', 'animator', LIST])).kids[0].value = { text: o.words, fontSize: 120, fillColor: [1, 1, 1], strokeColor: [0, 0, 0], strokeWidth: 0, applyFill: true, applyStroke: false }; }
  }
  get startTime() { return this._start; } set startTime(v) { if (this.placed) { this.inPoint += v - this._start; this.outPoint += v - this._start; } this._start = v; } // moving a layer moves both its ends
  group(m) { return this.groups.find(g => g.match === m); } tr(m) { return this.group('ADBE Transform Group').kids.find(k => k.match === m); }
  get index() { return this.comp.list.indexOf(this) + 1; } get containingComp() { return this.comp; }
  property(m) { this.alive(); const g = this.group(m); return g ? new Ref(g) : null; }
  alive(edit) { if (!this.index) throw new Error('Layer is gone: ' + this.name); if (edit && this.locked) throw new Error('Layer is locked: ' + this.name); }
  get parent() { return this._parent || null; } set parent(p) { if (p === this) throw new Error('Own parent'); this._parent = p; for (const m of ['ADBE Position', 'ADBE Scale']) this.tr(m).value = [4321, 4321, 0]; } // After Effects rewrites these so the layer stays in place
  spot(t) { const [a, p, s, r, x, y] = ['ADBE Anchor Point', 'ADBE Position', 'ADBE Scale', 'ADBE Rotate Z', 'ADBE Position_0', 'ADBE Position_1'].map(m => this.tr(m).at(t)), q = r * Math.PI / 180, at = this.tr('ADBE Position').separate ? [x, y] : p; return { a, p: at, m: [Math.cos(q) * s[0] / 100, Math.sin(q) * s[0] / 100, -Math.sin(q) * s[1] / 100, Math.cos(q) * s[1] / 100] }; }
  toFrame([x, y], t) { const { a, p, m } = this.spot(t), q = [p[0] + m[0] * (x - a[0]) + m[2] * (y - a[1]), p[1] + m[1] * (x - a[0]) + m[3] * (y - a[1])]; return this._parent ? this._parent.toFrame(q, t) : q; }
  fromFrame(q, t) { if (this._parent) q = this._parent.fromFrame(q, t); const { a, p, m } = this.spot(t), d = m[0] * m[3] - m[1] * m[2], x = q[0] - p[0], y = q[1] - p[1]; return [a[0] + (m[3] * x - m[2] * y) / d, a[1] + (-m[1] * x + m[0] * y) / d]; }
  // Every path as points, with corners, trims and group moves worked in
  outline(t) { return this.shape ? walk(this.group('ADBE Root Vectors Group'), t).lines : []; }
  sourceRectAtTime(t) {
    if (this.words) { const d = this.group('ADBE Text Properties').kids[0].at(t), w = d.text.length * d.fontSize * 0.62; return { left: -w / 2, top: -d.fontSize * 0.72, width: w, height: d.fontSize * 0.72 }; }
    if (!this.shape) return { left: 0, top: 0, width: this.width, height: this.height };
    const p = this.outline(t).flatMap(l => l.points), x = p.map(q => q[0]), y = p.map(q => q[1]), left = Math.min(...x), top = Math.min(...y); return p.length ? { left, top, width: Math.max(...x) - left, height: Math.max(...y) - top } : { left: 0, top: 0, width: 0, height: 0 };
  }
  duplicate() { const l = this.twin(this.comp); this.comp.list.splice(this.index - 1, 0, l); return l; }
  twin(c) { const l = Object.assign(Object.create(Layer.prototype), this, { comp: c, selected: false }); l.groups = this.groups.map(g => g.clone(l, null)); return l; }
  copyToComp(c) { this.alive(); if (this._parent) throw new Error('Cannot copy a layer with a parent'); c.list.unshift(this.twin(c)); }
  remove() { this.alive(true); this.comp.list.splice(this.index - 1, 1); }
  put(i) { this.alive(true); const l = this.comp.list; l.splice(l.indexOf(this), 1); l.splice(i(), 0, this); }
  moveAfter(o) { this.put(() => this.comp.list.indexOf(o) + 1); } moveBefore(o) { this.put(() => this.comp.list.indexOf(o)); } moveToBeginning() { this.put(() => 0); } moveToEnd() { this.put(() => this.comp.list.length); }
  plain() { return [this.name, this.comment, this.enabled, this.locked, this.shy, this.adjustmentLayer, this.blendingMode, this.inPoint, this.outPoint, this._parent && this._parent.name, this.groups.map(g => g.plain())]; }
}
const bend = (a, b, c, d, k) => [0, 1].map(i => (1 - k) ** 3 * a[i] + 3 * (1 - k) ** 2 * k * b[i] + 3 * (1 - k) * k * k * c[i] + k ** 3 * d[i]);
function points({ vertices: v, inTangents: a, outTangents: b, closed }) {
  const out = []; for (let i = 0; i < v.length - (closed ? 0 : 1); i++) { const j = (i + 1) % v.length, straight = !vec(b[i]) && !vec(a[j]); for (let k = 0; k < (straight ? 1 : 24); k++) out.push(bend(v[i], [v[i][0] + b[i][0], v[i][1] + b[i][1]], [v[j][0] + a[j][0], v[j][1] + a[j][1]], v[j], straight ? 0 : k / 24)); }
  if (v.length) out.push(v[closed ? 0 : v.length - 1]); return out;
}
function rounded(s, r) { // corners between straight lines become arcs
  const { vertices: v, inTangents: a, outTangents: b, closed } = s, V = [], I = [], O = []; if (!r) return s;
  v.forEach((p, i) => { const q = v[(i + v.length - 1) % v.length], n = v[(i + 1) % v.length]; if (vec(a[i]) || vec(b[i]) || !closed && (!i || i === v.length - 1)) { V.push(p); I.push(a[i]); O.push(b[i]); return; }
    const x = vec(q, p), y = vec(n, p), k = Math.min(r, x / 2, y / 2), e = [(q[0] - p[0]) / x, (q[1] - p[1]) / x], f = [(n[0] - p[0]) / y, (n[1] - p[1]) / y], h = k * 0.5523; V.push([p[0] + e[0] * k, p[1] + e[1] * k], [p[0] + f[0] * k, p[1] + f[1] * k]); I.push([0, 0], [-f[0] * h, -f[1] * h]); O.push([-e[0] * h, -e[1] * h], [0, 0]); });
  return path(V, I, O, closed);
}
function walk(g, t) {
  let shapes = [], paints = [];
  const get = (n, m) => n.kids.find(k => k.match === 'ADBE Vector ' + m).at(t);
  for (const n of g.kids) {
    const kind = n.match.replace('ADBE Vector ', '');
    if (kind === 'Group') { const q = walk(n.kids[0], t), T = n.kids[1], [a, p, s, r] = ['Anchor', 'Position', 'Scale', 'Rotation'].map(m => get(T, m)), c = Math.cos(r * Math.PI / 180), z = Math.sin(r * Math.PI / 180), turn = (x, y) => [(c * x * s[0] - z * y * s[1]) / 100, (z * x * s[0] + c * y * s[1]) / 100], at = q => { const k = turn(q[0] - a[0], q[1] - a[1]); return [k[0] + p[0], k[1] + p[1]]; }, by = q => turn(q[0], q[1]); shapes.push(...q.shapes.map(s => Object.assign(path(s.vertices.map(at), s.inTangents.map(by), s.outTangents.map(by), s.closed), { trim: s.trim }))); paints.push(...q.paints); }
    else if (kind === 'Shape - Rect') { const [w, h] = get(n, 'Rect Size'), [x, y] = get(n, 'Rect Position'); shapes.push(rounded(path([[x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2], [x - w / 2, y - h / 2]]), get(n, 'Rect Roundness'))); }
    else if (kind === 'Shape - Ellipse') { const [w, h] = get(n, 'Ellipse Size').map(k => k / 2), [x, y] = get(n, 'Ellipse Position'), k = 0.5523; shapes.push(path([[x, y - h], [x + w, y], [x, y + h], [x - w, y]], [[-w * k, 0], [0, -h * k], [w * k, 0], [0, h * k]], [[w * k, 0], [0, h * k], [-w * k, 0], [0, -h * k]])); }
    else if (kind === 'Shape - Star') { const c = get(n, 'Star Points'), [x, y] = get(n, 'Star Position'), r = [get(n, 'Star Outer Radius'), get(n, 'Star Inner Radius')], turn = get(n, 'Star Rotation'); shapes.push(path(Array.from({ length: c * 2 }, (_, i) => { const a = (i * 180 / c + turn - 90) * Math.PI / 180; return [x + r[i % 2] * Math.cos(a), y + r[i % 2] * Math.sin(a)]; }))); }
    else if (kind === 'Shape - Group') { const s = get(n, 'Shape'); if (s.vertices.length) shapes.push(copy(s)); }
    else if (kind === 'Filter - RC') shapes = shapes.map(s => Object.assign(rounded(s, get(n, 'RoundCorner Radius')), { trim: s.trim }));
    else if (kind === 'Filter - Trim') shapes.forEach(s => { s.trim = ['Trim Start', 'Trim End', 'Trim Offset'].map(m => get(n, m)); });
    else if (/^Graphic/.test(kind)) paints.push(n);
  }
  return { shapes, paints, lines: g.match === 'ADBE Root Vectors Group' ? shapes.map(s => ({ points: points(s), closed: s.closed, trim: s.trim })) : [] };
}

class Item { remove() { this.project.list = this.project.list.filter(i => i !== this); this.project.list.forEach(c => { if (c.list) c.list = c.list.filter(l => l.source !== this); }); } }
class CompItem extends Item {
  constructor(p, name, w, h, dur, fps) { super(); Object.assign(this, { project: p, name, width: w, height: h, pixelAspect: 1, duration: dur, frameRate: fps, time: 0, list: [] }); }
  get numLayers() { return this.list.length; } layer(i) { if (!this.list[i - 1]) throw new Error('No layer ' + i); return this.list[i - 1]; } get selectedLayers() { return this.list.filter(l => l.selected); }
  get layers() { const add = o => { const l = new Layer(this, o); this.list.unshift(l); return l; }; return { addShape: () => add({ shape: true, name: 'Shape Layer 1' }), addText: words => add({ words, name: words }), addSolid: (colour, name, w, h) => add({ colour, name, width: w, height: h, source: { solid: true } }), add: i => add({ source: i, name: i.name, width: i.width, height: i.height, hasAudio: !!i.hasAudio, outPoint: Math.min(this.duration, i.duration || this.duration) }) }; }
}
class FootageItem extends Item { replace(f) { this.file = f; this.duration = long(f.fsName); } } class FolderItem extends Item {}
// version 22 has no setTrackMatte
function open({ version = 24, w = 1080, h = 1920, seconds = 10, name = 'Reel' } = {}) {
  const project = { list: [], get numItems() { return this.list.length; }, item(i) { return this.list[i - 1]; } }, put = i => { i.project = project; project.list.push(i); return i; };
  project.items = { addComp: (n, W, H, a, d, f) => put(new CompItem(project, n, W, H, d, f)), addFolder: n => put(Object.assign(new FolderItem(), { name: n })) };
  project.importFile = o => put(Object.assign(new FootageItem(), { name: String(o.fsName).split(/[\\/]/).pop(), file: o, mainSource: {}, width: 1600, height: 900, duration: long(o.fsName) }));
  if (version >= 23) Layer.prototype.setTrackMatte = function (m, type) { this.alive(true); this.matte = m; this.matteType = type; }; else delete Layer.prototype.setTrackMatte;
  Object.defineProperty(Layer.prototype, 'trackMatteType', { configurable: true, get() { return this.matteType; }, set(v) { this.matteType = v; this.matte = this.comp.list[this.index - 2]; } });
  const comp = project.activeItem = project.items.addComp(name, w, h, 1, seconds, 30), app = { project, beginUndoGroup() {}, endUndoGroup() {} };
  return { app, comp, project, run: load(app, { CompItem, FootageItem, FolderItem, PropertyType, BlendingMode: new Proxy(Object.fromEntries(MODES.map(m => [m, m])), { get: (o, k) => { if (!o[k]) throw new Error('No blending mode ' + String(k)); return o[k]; } }), TrackMatteType: { ALPHA: 'ALPHA', LUMA: 'LUMA' }, AlphaMode: { STRAIGHT: 'STRAIGHT' }, MaskMode: { NONE: 'NONE', ADD: 'ADD' }, ImportOptions: function (f) { return f; } }) };
}
// Puts a video on the timeline, at the bottom
function clip(comp, { file, start, end, from = 0, w, h }) { comp.list.push(new Layer(comp, { name: String(file).split(/[\\/]/).pop(), hasAudio: true, audioEnabled: true, startTime: start - from, inPoint: start, outPoint: end, width: w, height: h, source: Object.assign(new FootageItem(), { file: { fsName: String(file).split('/').join('\\') }, mainSource: { isStill: false }, width: w, height: h }) })); return comp.list[comp.list.length - 1]; }
// Puts a mask on a layer, as drawn by hand
function mask(l, v) { const g = l.group('ADBE Mask Parade'), n = new Node(l, g, 'ADBE Mask Atom', 'Mask ' + (g.kids.length + 1), [['ADBE Mask Shape', 'maskPath', path(v)]]); n.mode = 'ADD'; g.kids.push(n); }
module.exports = { open, clip, mask, path, FX, Layer, REFUSED, USED };
