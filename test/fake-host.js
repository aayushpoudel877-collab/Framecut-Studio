// Stand-ins for Premiere Pro and After Effects: enough of each to run host.jsx and record what it does.
const fs = require('fs'), path = require('path');
const FILE = p => { function File(x) { this.fsName = path.win32.normalize(String(x)); this.exists = fs.existsSync(x); this.open = () => { try { this.body = fs.readFileSync(x, 'utf8'); return true; } catch (e) { return false; } }; this.read = () => this.body; this.close = () => {}; } File.openDialog = (t, f, many) => { const p = (global.picks || []).shift(); return p ? many ? p.map(x => new File(x)) : new File(p[0]) : null; }; return File; };

function load(app, globals) {
  const names = Object.keys(globals), src = fs.readFileSync(path.join(__dirname, '..', 'host.jsx'), 'utf8');
  return new Function('app', 'File', ...names, src + '\nreturn function (code) { return eval(code); };')(app, FILE(), ...names.map(n => globals[n]));
}

function premiere(media, { usedTracks = 1, tracks = 1, w = 1080, h = 1920, seconds = 37.7, real = false } = {}) {
  const log = [], items = [];
  const item = p => ({ getMediaPath: () => p, getFootageInterpretation: () => ({}), setFootageInterpretation: f => log.push(['alpha', f.alphaUsage]) });
  const sec = v => ({ seconds: v });
  const placed = (it, t, len) => ({ projectItem: it, start: sec(t.seconds), end: sec(t.seconds + (len || 1)), inPoint: sec(0), components: Object.assign([motion()], { numItems: 1 }) });
  const setting = v => ({ v, keys: [], vary: false, isTimeVarying() { return this.vary; }, setTimeVarying(x) { this.vary = x; }, getValue() { return this.v; }, setValue(x) { this.v = x; }, addKey(t) { this.keys.push([t.seconds]); }, getValueAtTime(t) { const k = this.keys.slice().sort((a, b) => a[0] - b[0]), before = k.filter(x => x[0] <= t.seconds); return (before[before.length - 1] || k[0])[1]; }, getKeys() { return this.keys.map(k => sec(k[0])); }, getValueAtKey(t) { return this.keys.find(k => k[0] === t.seconds)[1]; }, setValueAtKey(t, x) { this.keys.find(k => k[0] === t.seconds)[1] = x; } });
  const motion = () => ({ matchName: 'AE.ADBE Motion', properties: [setting([0.5, 0.5]), setting(100), setting(100), setting(true), setting(0), setting([0.5, 0.5])] });
  const footage = (a, b) => { const comps = [{ matchName: 'AE.ADBE Opacity' }, motion()]; comps.numItems = 2; return { projectItem: item('x'), start: sec(a), end: sec(b), inPoint: sec(100 + a), outPoint: sec(100 + b), components: comps }; };
  const track = kind => { const clips = []; clips.numItems = 0; return { clips, isMuted: () => false, overwriteClip(it, t) { clips.push(placed(it, t)); clips.numItems++; log.push([kind === 'video' ? 'place' : 'sound', it.getMediaPath(), t.seconds]); } }; };
  const video = []; video.numTracks = 0;
  const add = (at = video.numTracks) => { video.splice(at, 0, track('video')); video.numTracks++; };
  for (let i = 0; i < tracks; i++) { add(); if (i < usedTracks) { const c = video[i].clips; c.push(footage(0, seconds / 2), footage(seconds / 2, seconds)); c.numItems = 2; if (real && media.length) c.forEach((x, j) => { x.projectItem = item(media[j].file); x.inPoint = sec(media[j].from || 0); x.outPoint = sec((media[j].from || 0) + seconds / 2); }); } }
  const clips = media.map(m => ({ projectItem: item(m.file), start: sec(m.start), end: sec(m.end), inPoint: sec(m.from || 0), getSpeed: () => m.speed || 1, disabled: false }));
  clips.numItems = clips.length;
  const audio = [{ isMuted: () => false, clips, overwriteClip: () => { throw new Error('wrote over the voice'); } }]; audio.numTracks = 1;
  const seq = { name: 'Reel', getPlayerPosition: () => sec(seconds / 2 + 0.4), frameSizeHorizontal: w, frameSizeVertical: h, timebase: '8467200000', end: String(seconds * 254016000000), audioTracks: audio, videoTracks: video, createCaptionTrack: it => log.push(['captions', it.getMediaPath()]) };
  const children = items; Object.defineProperty(children, 'numItems', { get: () => items.length });
  const app = { project: { activeSequence: seq, path: '', rootItem: { children, createBin: name => { log.push(['bin', name]); return { children }; } }, createNewSequenceFromClips: (name, list) => { log.push(['sequence', name, list.length]); video.length = 0; video.numTracks = 0; add(); let t = 0; list.forEach(it => { video[0].clips.push(placed(it, { seconds: t }, 1)); video[0].clips.numItems++; t++; }); audio.length = 1; audio.numTracks = 1; audio[0] = track('audio'); return seq; }, importFiles: list => { list.forEach(p => items.push(item(p))); return true; } }, enableQE() {} };
  const qe = { project: { getVideoEffectByName: n => n, getActiveSequence: () => ({ addTracks: (v, after, au) => { log.push([v ? 'track added' : 'audio track added']); if (v) add(after); else audio[audio.numTracks++] = track('audio'); }, getVideoTrackAt: i => ({ numItems: video[i].clips.numItems, getItemAt: j => { const c = video[i].clips[j]; return { type: 'Clip', start: { secs: c.start.seconds }, addVideoEffect: () => { c.components.push({ matchName: 'blur', properties: [setting(0), setting(1), setting(false)] }); c.components.numItems++; } }; } }) }) } };
  return { run: load(app, { qe, Time: function () {} }), log, video, audio, name: 'PPRO', app };
}

function afterEffects(media, { w = 1080, h = 1920, seconds = 37.7 } = {}) {
  const log = [];
  function prop(name) {
    return { name, kids: {}, added: [], value: { resetCharStyle() {} },
      property(k) { return this.kids[k] || (this.kids[k] = prop(k)); },
      addProperty(k) { const p = prop(k); this.added.push(p); return p; },
      setValue(v) { if (v === undefined || (Array.isArray(v) && v.some(n => typeof n !== 'number' || Number.isNaN(n)))) throw new Error('bad value for ' + name); this.set = v; },
      valueAtTime() { return this.value; },
      setValuesAtTimes(t, v) { if (t.length !== v.length) throw new Error('keys differ'); t.forEach((x, i) => { if (i && x <= t[i - 1]) throw new Error('key times not rising in ' + name + ': ' + t); }); this.keys = [t, v]; } };
  }
  function CompItem(name, W, H, dur, fps) { Object.assign(this, { name, width: W, height: H, duration: dur, frameRate: fps, pixelAspect: 1, list: [] }); }
  const full = () => { const p = prop('layer'), t = p.property('ADBE Transform Group'); t.property('ADBE Scale').value = [100, 100, 100]; t.property('ADBE Position').value = [w / 2, h / 2, 0]; t.property('ADBE Anchor Point').value = [w / 2, h / 2, 0]; t.property('ADBE Rotate Z').value = 0; return p; };
  const layer = o => Object.assign(full(), { startTime: 0, inPoint: 0, outPoint: seconds, stretch: 100, name: 'x', enabled: true, moveToBeginning() { this.top = true; }, moveToEnd() { this.top = false; }, moveBefore(o) { this.above = o; } }, o);
  CompItem.prototype = { selectedLayers: [], get numLayers() { return this.list.length; }, layer(i) { return this.list[i - 1]; },
    get layers() { const c = this,  add = o => { const l = layer(o); c.list.push(l); return l; }; return { add: source => add({ source }), addText: text => add({ text }), addShape: () => add({ shape: true }), addNull: () => add({ nullLayer: true }), addSolid: (k, name) => add({ name, hasVideo: true, enabled: true }) }; } };
  function FootageItem(f) { this.width = w; this.height = h; this.file = { fsName: f }; this.mainSource = {}; }
  const comp = new CompItem('Reel', w, h, seconds, 30);
  comp.time = seconds / 2 + 0.4;
  media.forEach(m => comp.list.push(layer({ source: new FootageItem(m.file), hasAudio: true, hasVideo: true, audioEnabled: true, startTime: m.start - (m.from || 0), inPoint: m.start, outPoint: m.end })));
  const app = { project: { activeItem: comp, file: null, numItems: 0, importFile: o => new FootageItem(o.fsName), items: { addFolder: name => { log.push(['bin', name]); return {}; }, addComp: (n, W, H, a, d, f) => { const c = new CompItem(n, W, H, d, f); log.push(['comp', c]); c.openInViewer = () => log.push(['open', c.list.length]); return c; } } }, beginUndoGroup: () => log.push(['undo start']), endUndoGroup: () => log.push(['undo end']) };
  return { run: load(app, { CompItem, FootageItem, ImportOptions: function (f) { return f; }, AlphaMode: { STRAIGHT: 1 }, ParagraphJustification: { CENTER_JUSTIFY: 1 } }), log, comp, name: 'AEFT', app };
}
module.exports = { premiere, afterEffects, load };
