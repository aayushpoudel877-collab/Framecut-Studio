// A strict stand-in for Premiere Pro. Its rules are what was measured in the real one (github.com/cavi-ai/premiere-mcp, "Premiere Pro behavior") and the scripting guide.
const path = require('path'), { load } = require('./fake-host.js');
const TICK = 254016000000, num = x => typeof x === 'number' && isFinite(x), copy = v => Array.isArray(v) ? v.slice() : v;
class Time {
  constructor() { this.t = 0; }
  get seconds() { return this.t / TICK; } set seconds(v) { if (!num(v)) throw new Error('Bad time: ' + v); this.t = Math.round(v * TICK); }
  get ticks() { return String(this.t); } set ticks(v) { if (!num(Number(v))) throw new Error('Bad ticks: ' + v); this.t = Number(v); }
  getFormatted(rate, display) { if (!(rate instanceof Time) || !num(display)) throw new Error('Bad format'); const fps = TICK / rate.t, f = Math.round(this.seconds * fps), b = Math.round(fps); return [Math.floor(f / b / 3600), Math.floor(f / b / 60) % 60, Math.floor(f / b) % 60, f % b].map(n => String(n).padStart(2, '0')).join(':'); }
}
const T = s => { const t = new Time(); t.seconds = s; return t; }, sec = t => { if (t instanceof Time) return t.seconds; if (!num(t)) throw new Error('Not a time: ' + t); return t; };
const coll = (list, count = 'numItems') => Object.assign({ [count]: list.length }, list); // numbers and a count, but no length, as in the app
let ids = 0;

class Param {
  constructor(name, v, colour) { Object.assign(this, { displayName: name, v, colour: !!colour, keys: null }); }
  ok(v) { const is = Array.isArray(this.v) ? Array.isArray(v) && v.length === this.v.length && v.every(num) : typeof v === typeof this.v && (typeof v !== 'number' || num(v)); if (!is) throw new Error(`Bad value for ${this.displayName}: ${JSON.stringify(v)}`); return copy(v); }
  areKeyframesSupported() { return typeof this.v !== 'boolean'; } isTimeVarying() { return !!this.keys; }
  setTimeVarying(on) { if (on && !this.keys) this.keys = []; if (!on) { if (this.keys && this.keys.length) this.v = this.keys[0][1]; this.keys = null; } }
  getValue() { if (this.colour) return 4278190080; return copy(this.v); } setValue(v) { if (this.keys) throw new Error(this.displayName + ' has keyframes'); if (this.colour) throw new Error('Use setColorValue'); this.v = this.ok(v); }
  getColorValue() { if (!this.colour) throw new Error('Not a colour'); return copy(this.v); } setColorValue(a, r, g, b) { if (!this.colour || ![a, r, g, b].every(n => num(n) && n >= 0 && n <= 255)) throw new Error('Bad colour'); this.v = [a, r, g, b]; }
  key(t) { const k = (this.keys || []).find(k => Math.abs(k[0] - sec(t)) < 1e-4); if (!k) throw new Error('No keyframe of ' + this.displayName + ' at ' + sec(t)); return k; }
  addKey(t) { if (!this.keys) throw new Error('Not animated: ' + this.displayName); const s = sec(t); if (this.keys.some(k => Math.abs(k[0] - s) < 1e-4)) return; const v = this.getValueAtTime(t); this.keys.push([s, v]); this.keys.sort((a, b) => a[0] - b[0]); }
  removeKey(t) { this.keys.splice(this.keys.indexOf(this.key(t)), 1); }
  getKeys() { return this.keys && this.keys.length ? this.keys.map(k => T(k[0])) : undefined; } getValueAtKey(t) { return copy(this.key(t)[1]); } setValueAtKey(t, v) { this.key(t)[1] = this.ok(v); }
  getValueAtTime(t) { const s = sec(t), k = this.keys; if (!k || !k.length) return copy(this.v); if (s <= k[0][0]) return copy(k[0][1]); const n = k.findIndex(x => x[0] > s); if (n < 0) return copy(k[k.length - 1][1]); const [a, b] = [k[n - 1], k[n]], p = (s - a[0]) / (b[0] - a[0]), mix = (x, y) => typeof x === 'number' ? x + (y - x) * p : x; return Array.isArray(a[1]) ? a[1].map((x, i) => mix(x, b[1][i])) : mix(a[1], b[1]); }
}
class Component { constructor(name, match, params) { Object.assign(this, { displayName: name, matchName: match, list: params }); } get properties() { return coll(this.list); } }
const P = (...a) => new Param(...a);
const FX = {
  'Gaussian Blur': ['AE.ADBE Gaussian Blur 2', () => [P('Blurriness', 0), P('Blur Dimensions', 1), P('Repeat Edge Pixels', false)]],
  'Drop Shadow': ['AE.ADBE Drop Shadow', () => [P('Shadow Color', [255, 0, 0, 0], true), P('Opacity', 50), P('Direction', 135), P('Distance', 5), P('Softness', 0), P('Shadow Only', false)]],
  'Corner Pin': ['AE.ADBE Corner Pin', () => [P('Upper Left', [0, 0]), P('Upper Right', [1, 0]), P('Lower Left', [0, 1]), P('Lower Right', [1, 1])]],
};
for (const n of ['Warp Stabilizer', 'Lumetri Color', 'Crop', 'Ultra Key', 'Basic 3D', 'Directional Blur', 'Black & White', 'Horizontal Flip', 'Vertical Flip', 'Mirror', 'Mosaic', 'Posterize', 'Invert', 'Echo', 'Sharpen', 'Tint', 'Transform', 'Find Edges', 'Brightness & Contrast', 'Alpha Glow', 'Noise', 'Lens Distortion', 'Roughen Edges', 'Strobe Light', 'Replicate']) FX[n] = FX[n] || ['AE.ADBE ' + n, () => [P('Amount', 0)]];
const effect = n => new Component(n, FX[n][0], FX[n][1]());
const parts = kind => kind === 'v' ? [new Component('Opacity', 'AE.ADBE Opacity', [P('Opacity', 100), P('Blend Mode', 18)]), new Component('Motion', 'AE.ADBE Motion', [P('Position', [0.5, 0.5]), P('Scale', 100), P('Scale Width', 100), P('Uniform Scale', true), P('Rotation', 0), P('Anchor Point', [0.5, 0.5]), P('Anti-flicker Filter', 0)])]
  : [new Component('Volume', 'Internal Volume Stereo', [P('Bypass', false), P('Level', 0.17782794)])];

class Item {
  constructor(o) { Object.assign(this, { nodeId: 'i' + ++ids, name: 'Item', file: '', type: 1, w: 1920, h: 1080, video: 0, audio: 0, still: false, up: null, list: [] }, o); this.marks = { 1: [0, this.still ? 5 : this.video], 2: [0, this.audio] }; }
  getMediaPath() { return this.file; } isSequence() { return !!this.sequence; } get children() { return this.type === 1 ? undefined : coll(this.list); }
  getInPoint(k = 4) { return T(this.marks[k === 2 || !this.video && !this.still ? 2 : 1][0]); } getOutPoint(k = 4) { return T(this.marks[k === 2 || !this.video && !this.still ? 2 : 1][1]); }
  clearOutPoint() { this.marks[1][1] = this.still ? 5 : this.video; this.marks[2][1] = this.audio; return 0; } setInPoint(t, k) { this.mark(0, t, k); } setOutPoint(t, k) { this.mark(1, t, k); }
  mark(n, t, k) { if (![1, 2, 4].includes(k)) throw new Error('Which media? ' + k); t = sec(t); for (const j of k === 4 ? [1, 2] : [k]) { const long = j === 1 ? this.still ? 1e6 : this.video : this.audio; if (long) this.marks[j][n] = Math.max(0, Math.min(t, long)); } }
  getProjectMetadata() { return this.type === 1 && (this.video || this.still) ? `<x><premierePrivateProjectMetaData:Column.Intrinsic.VideoInfo>${this.w} x ${this.h} (1.0)</premierePrivateProjectMetaData:Column.Intrinsic.VideoInfo></x>` : '<x/>'; }
  createBin(name) { return new Item({ name, type: 2 }).into(this); } into(bin) { if (this.up) this.up.list.splice(this.up.list.indexOf(this), 1); this.up = bin; bin.list.push(this); return this; } moveBin(bin) { if (bin.type === 1) throw new Error('Not a folder'); this.into(bin); }
  getFootageInterpretation() { return {}; } setFootageInterpretation() {} changeMediaPath(p) { this.file = p; this.name = path.win32.basename(p); return true; }
}

class Clip {
  constructor(seq, kind, item, a, len, from) { Object.assign(this, { seq, kind, item, a, b: a + len, i: from, o: from + len, rate: 1, back: false, comps: parts(kind), link: 0, sel: false, disabled: false, name: item.name, nodeId: 'c' + ++ids }); }
  get projectItem() { return this.item; } get mediaType() { return this.kind === 'v' ? 'Video' : 'Audio'; } get components() { return coll(this.comps); } get type() { return 1; }
  get start() { return T(this.a); } get end() { return T(this.b); } get inPoint() { return T(this.i); } get outPoint() { return T(this.o); } get duration() { return T(this.b - this.a); }
  set start(t) { if (!(sec(t) < this.b)) throw new Error('The start is past the end'); this.a = sec(t); } set end(t) { if (!(sec(t) > this.a)) throw new Error('The end is before the start'); this.b = sec(t); }
  set inPoint(t) { this.i = sec(t); } set outPoint(t) { this.o = sec(t); }
  isSelected() { return this.sel; } setSelected(on) { this.sel = !!on; } getSpeed() { return this.rate; } isSpeedReversed() { return this.back ? 1 : 0; } isAdjustmentLayer() { return !!this.item.adjust; }
  getLinkedItems() { const g = this.link ? this.seq.all().filter(c => c.link === this.link) : []; return g.length > 1 ? coll(g) : null; }
  move(t) { const by = sec(t); if (this.a + by < -1e-6) throw new Error('Before the start of the sequence'); this.a += by; this.b += by; }
  remove(ripple, align) { if (ripple === undefined || align === undefined) throw new Error('remove needs both answers'); const l = this.lane(); l.clips.splice(l.clips.indexOf(this), 1); l.gen++; }
  lane() { return this.seq.lanes[this.kind].find(l => l.clips.includes(this)); }
  twin(seq) { const c = new Clip(seq, this.kind, this.item, this.a, this.b - this.a, this.i); Object.assign(c, { rate: this.rate, back: this.back, disabled: this.disabled, name: this.name, comps: this.comps.map(k => new Component(k.displayName, k.matchName, k.list.map(p => Object.assign(P(p.displayName, copy(p.v), p.colour), { keys: p.keys && p.keys.map(q => [q[0], copy(q[1])]) })))) }); return c; }
}

class Sequence {
  constructor(app, name, w, h, fps, v = 3, a = 3) {
    Object.assign(this, { app, name, sequenceID: 's' + ++ids, frameSizeHorizontal: w, frameSizeVertical: h, fps, timebase: String(Math.round(TICK / fps)), head: 0, span: [0, 0], notes: [], lanes: { v: [], a: [] } });
    for (let i = 0; i < v; i++) this.lanes.v.push({ clips: [], gen: 0 }); for (let i = 0; i < a; i++) this.lanes.a.push({ clips: [], gen: 0 });
    this.projectItem = new Item({ name, w, h, sequence: this }).into(app.project.rootItem); app.list.push(this);
    const seq = this; Object.defineProperty(this.projectItem, 'name', { get: () => seq.name, set: v => { seq.name = v; } }); this.markers = { get numMarkers() { return seq.notes.length; }, createMarker(s) { const m = { start: T(s), name: '', comments: '', setColorByIndex(n) { m.colour = n; } }; seq.notes.push(m); seq.notes.sort((x, y) => x.start.t - y.start.t); return m; }, getFirstMarker: () => seq.notes[0], getNextMarker: m => seq.notes[seq.notes.indexOf(m) + 1], deleteMarker(m) { seq.notes.splice(seq.notes.indexOf(m), 1); } };
  }
  all() { return [...this.lanes.v, ...this.lanes.a].flatMap(l => l.clips); }
  get end() { return String(Math.round(Math.max(0, ...this.all().map(c => c.b)) * TICK)); }
  get videoTracks() { return coll(this.lanes.v.map((l, i) => this.track('v', i)), 'numTracks'); } get audioTracks() { return coll(this.lanes.a.map((l, i) => this.track('a', i)), 'numTracks'); }
  track(kind, i) { // out of date once a clip was removed from it
    const seq = this, l = this.lanes[kind][i], gen = l.gen, alive = () => { if (l.gen !== gen) throw new Error('This track object is out of date'); };
    return { name: kind + i, get clips() { alive(); l.clips.sort((x, y) => x.a - y.a); return coll(l.clips); }, isMuted: () => !!l.muted, setMute(x) { l.muted = !!x; }, isLocked: () => !!l.locked, setLocked(x) { l.locked = !!x; }, overwriteClip(item, at) { alive(); const other = kind === 'v' ? 'a' : 'v'; if (item[other === 'a' ? 'audio' : 'video']) { let n = i; if (!seq.lanes[other][n] || seq.lanes[other][n].locked) n = seq.lanes[other].push({ clips: [], gen: 0 }) - 1; seq.put(item, at, kind === 'v' ? i : n, kind === 'v' ? n : i); } else seq.put(item, at, kind === 'v' ? i : -1, kind === 'v' ? -1 : i); return true; } };
  }
  overwriteClip(item, at, v, a) { if (!this.lanes.v[v] || !this.lanes.a[a]) throw new Error(`No track ${v} or ${a}`); this.put(item, at, v, a); return true; }
  put(item, at, v, a) {
    if (item.type !== 1) throw new Error('Not a clip'); if (item.sequence === this) throw new Error('A sequence cannot hold itself');
    at = Math.round(sec(at) * this.fps) / this.fps; const made = [];
    for (const [kind, n, long, k] of [['v', v, item.still ? 1 : item.video, 1], ['a', a, item.audio, 2]]) {
      if (!long || n < 0) continue; const l = this.lanes[kind][n]; if (l.locked) throw new Error('Locked track'); const [from, to] = item.marks[k], len = Math.round((to - from) * this.fps) / this.fps; if (!(len > 0)) throw new Error('Nothing between the in and out points');
      this.wipe(kind, n, at, at + len); const c = new Clip(this, kind, item, at, len, from); l.clips.push(c); made.push(c);
    }
    if (made.length === 2) made.forEach(c => { c.link = made[0].nodeId; }); return made;
  }
  wipe(kind, n, from, to) { const l = this.lanes[kind][n], e = 1e-6; for (const c of l.clips.slice()) { if (c.b <= from + e || c.a >= to - e) continue; if (c.a < from - e && c.b > to + e) this.split(c, to); if (c.a < from - e) { c.o -= c.b - from; c.b = from; } else if (c.b > to + e) { c.i += to - c.a; c.a = to; } else l.clips.splice(l.clips.indexOf(c), 1); } }
  split(c, t, link) { const d = c.twin(this); d.i += t - c.a; d.a = t; c.o -= c.b - t; c.b = t; d.link = link || 0; c.lane().clips.push(d); return d; }
  getPlayerPosition() { return T(this.head); } setPlayerPosition(ticks) { if (typeof ticks !== 'string') throw new Error('Ticks are text'); this.head = Number(ticks) / TICK; }
  getSelection() { return this.all().filter(c => c.sel); } getSettings() { return { videoFrameRate: Object.assign(new Time(), { t: Number(this.timebase) }), videoDisplayFormat: 100 }; }
  getInPoint() { return String(this.span[0]); } getOutPoint() { return String(this.span[1]); } getInPointAsTime() { return T(this.span[0]); } getOutPointAsTime() { return T(this.span[1]); } setInPoint(t) { this.span[0] = sec(t); } setOutPoint(t) { this.span[1] = sec(t); }
  group(on) { const s = this.getSelection(); if (on ? s.length < 2 : !s.length || s.some(c => this.all().some(x => x.link && x.link === c.link && !x.sel))) return false; s.forEach(c => { c.link = on ? s[0].nodeId : 0; }); return true; }
  linkSelection() { return this.group(true); } unlinkSelection() { return this.group(false); }
  createSubsequence(all) {
    if (typeof all !== 'boolean') throw new Error('createSubsequence needs true or false'); const [a, b] = this.span; if (!(b > a)) throw new Error('No in and out points');
    const s = new Sequence(this.app, this.name + '_Sub', this.frameSizeHorizontal, this.frameSizeVertical, this.fps, this.lanes.v.length, this.lanes.a.length), some = this.getSelection().length;
    for (const kind of ['v', 'a']) this.lanes[kind].forEach((l, n) => l.clips.forEach(c => { if (some && !c.sel || c.b <= a || c.a >= b) return; const d = c.twin(s); d.a -= a; d.b -= a; d.link = c.link; s.lanes[kind][n].clips.push(d); s.wipe(kind, n, b - a, 1e6); }));
    s.fit(); return s;
  }
  fit() { const long = Number(this.end) / TICK; this.projectItem.video = long; this.projectItem.audio = this.lanes.a.some(l => l.clips.length) ? long : 0; this.projectItem.marks = { 1: [0, long], 2: [0, this.projectItem.audio] }; }
  clone() { const s = new Sequence(this.app, this.name + ' Copy', this.frameSizeHorizontal, this.frameSizeVertical, this.fps, 0, 0); for (const k of ['v', 'a']) s.lanes[k] = this.lanes[k].map(l => ({ clips: l.clips.map(c => Object.assign(c.twin(s), { link: c.link })), gen: 0 })); s.fit(); this.app.project.activeSequence = s; return true; }
  autoReframeSequence(num, den, how, name, nested) { if (!['slower', 'default', 'faster'].includes(how) || typeof nested !== 'boolean') throw new Error('Bad reframe'); const s = new Sequence(this.app, name, Math.round(this.frameSizeVertical * num / den), this.frameSizeVertical, this.fps); this.app.project.activeSequence = s; return s; }
  performSceneEditDetectionOnSelection(what) { if (!this.getSelection().length) throw new Error('Nothing selected'); this.found = what; return true; }
  createCaptionTrack() {}
  // What must be true of every timeline after a tool was used
  sound() { const near = 0.6 / this.fps; for (const k of ['v', 'a']) this.lanes[k].forEach((l, n) => { const s = l.clips.slice().sort((x, y) => x.a - y.a); s.forEach((c, i) => { const say = `${k}${n} ${c.name} ${c.a.toFixed(3)}-${c.b.toFixed(3)} shows ${c.i.toFixed(3)}-${c.o.toFixed(3)}`, long = c.item.still ? 1e9 : c.kind === 'v' ? c.item.video : c.item.audio; if (i && s[i - 1].b > c.a + 1e-4) throw new Error('Clips overlap: ' + say); if (Math.abs(c.b - c.a - c.o + c.i) > near) throw new Error('Length and source differ: ' + say); if (c.a < -1e-4 || c.i < -near || c.o * c.rate > long + near) throw new Error('Outside its source: ' + say); if (Math.abs(c.a * this.fps - Math.round(c.a * this.fps)) > 0.01) throw new Error('Not on a frame: ' + say); }); }); }
}

// version: which way round addTracks takes its last two numbers changed between 2025 and 2026
function open({ w = 1080, h = 1920, fps = 30, version = '26.0', v = 3, a = 3 } = {}) {
  const root = new Item({ name: 'Root', type: 3 }), log = [], app = { version, list: [], enableQE() { app.qe = true; } };
  const rows = list => Object.assign(coll(list, 'numSequences'));
  app.project = { rootItem: root, path: '', activeSequence: null, get sequences() { return rows(app.list); }, openSequence(id) { const s = app.list.find(x => x.sequenceID === id); if (!s) throw new Error('No sequence ' + id); app.project.activeSequence = s; return true; }, importFiles(files, quiet, bin) { files.forEach(f => file(f).into(bin)); return true; } };
  const file = f => new Item(Object.assign({ file: f, name: path.win32.basename(f) }, media[f] || (/\.(png|jpe?g)$/i.test(f) ? { still: true, w, h } : /\.(wav|mp3)$/i.test(f) ? { audio: 2 } : { video: 2, w, h }))), media = {};
  const name = c => c.item.sequence ? c.item.sequence.name : c.name;
  const qeSeq = () => { if (!app.qe) throw new Error('QE is off'); const s = app.project.activeSequence; return {
    getVideoTrackAt: i => qeTrack(s, 'v', i), getAudioTrackAt: i => qeTrack(s, 'a', i),
    addTracks(nv, at, na, p, q) { for (let i = 0; i < nv; i++) s.lanes.v.splice(Math.min(at + 1, s.lanes.v.length), 0, { clips: [], gen: 0 }); if (!na) return; const [after, type] = parseInt(version) >= 26 ? [p, q] : [q - 1, p]; if (type !== 1) throw new Error('Unknown kind of track: ' + type); if (after >= s.lanes.a.length) return; for (let i = 0; i < na; i++) s.lanes.a.splice(after + 1, 0, { clips: [], gen: 0 }); },
    exportFramePNG(code, to) { log.push(['frame', code, to]); return true; },
  }; };
  const at = (s, code) => { const m = /^(\d\d):(\d\d):(\d\d):(\d\d)$/.exec(code); if (!m) throw new Error('Not a timecode: ' + code); return m[1] * 3600 + m[2] * 60 + +m[3] + m[4] / s.fps; };
  const cuts = {}, qeTrack = (s, kind, n) => { const l = s.lanes[kind][n]; if (!l) throw new Error('No track ' + n); l.clips.sort((x, y) => x.a - y.a); const items = []; let t = 0; for (const c of l.clips) { if (c.a > t + 1e-6) items.push({ type: 'Empty', start: { secs: t } }); items.push(qeItem(s, c)); t = c.b; }
    return { numItems: items.length, getItemAt: i => items[i], razor(code) { const t = at(s, code), c = l.clips.find(c => c.a < t - 1e-6 && c.b > t + 1e-6); if (l.locked || !c) return false; const id = c.link && `${c.link} ${code}`; s.split(c, t, id && (cuts[id] = cuts[id] || 'k' + ++ids)); return true; } }; };
  const qeItem = (s, c) => ({ type: 'Clip', name: name(c), start: { secs: c.a }, end: { secs: c.b },
    addVideoEffect(e) { if (!e || c.kind !== 'v') return false; c.comps.push(effect(e.name)); log.push(['effect', e.name]); return true; },
    get numComponents() { return c.comps.length; }, getComponentAt: i => ({ name: c.comps[i].displayName, remove() { if (/^(Motion|Opacity|Volume)$/.test(c.comps[i].displayName)) return false; c.comps.splice(i, 1); return true; } }),
    setSpeed(rate, code, back, pitch, ripple) { if (![back, pitch, ripple].every(x => typeof x === 'boolean') || !(rate > 0)) throw new Error('Bad speed'); const l = c.lane(), len = at(s, code), old = c.i * c.rate, long = (c.item.still ? 1e6 : c.kind === 'v' ? c.item.video : c.item.audio), next = l.clips.filter(x => x.a >= c.b - 1e-6).sort((x, y) => x.a - y.a)[0]; let b = c.a + Math.min(len, (long - old) / rate); if (next && b > next.a) { if (ripple) l.clips.filter(x => x.a >= next.a).forEach(x => { x.b += b - c.b; x.a += b - c.b; }); else b = next.a; } Object.assign(c, { rate, back, b, i: old / rate, o: old / rate + b - c.a }); return true; } });
  const qe = { project: { getActiveSequence: qeSeq, getVideoEffectByName: n => FX[n] ? { name: n } : null, newAdjustmentLayer() { new Item({ name: 'Adjustment Layer', still: true, adjust: true, w, h }).into(root); return true; } } };
  const seq = app.project.activeSequence = new Sequence(app, 'Reel', w, h, fps, v, a);
  const add = (f, o) => { media[f] = o; return file(f).into(root); };
  return { run: load(app, { qe, Time, ProjectItemType: { CLIP: 1, BIN: 2, ROOT: 3, FILE: 4 } }), app, seq, log, add, name: 'PPRO', project: app.project };
}
module.exports = { open, T, FX };
