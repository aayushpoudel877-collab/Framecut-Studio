// Stand-ins for Premiere Pro and After Effects: enough of each to run host.jsx and record what it does.
const fs = require('fs'), path = require('path');
const FILE = p => { function File(x) { this.fsName = path.win32.normalize(String(x)); this.exists = fs.existsSync(x); this.open = () => { try { this.body = fs.readFileSync(x, 'utf8'); return true; } catch (e) { return false; } }; this.read = () => this.body; this.close = () => {}; } File.openDialog = (t, f, many) => { const p = (global.picks || []).shift(); return p ? many ? p.map(x => new File(x)) : new File(p[0]) : null; }; return File; };
// How long a finished clip really is, or 0
const long = f => { try { return /\.mov$/i.test(f) && fs.existsSync(f) ? +require('child_process').execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]) : 0; } catch (e) { return 0; } };

function load(app, globals) {
  const names = Object.keys(globals), src = fs.readFileSync(path.join(__dirname, '..', 'host.jsx'), 'utf8');
  return new Function('app', 'File', 'Folder', ...names, src + '\nreturn function (code) { return eval(code); };')(app, FILE(), { selectDialog: () => { const p = (global.picks || []).shift(); return p ? { fsName: p[0] } : null; } }, ...names.map(n => globals[n]));
}

function premiere(media, { usedTracks = 1, tracks = 1, w = 1080, h = 1920, seconds = 37.7, real = false } = {}) {
  const log = [], items = [];
  const item = p => ({ path: p, name: path.win32.basename(p), getMediaPath() { return this.path; }, changeMediaPath(to) { this.path = to; log.push(['relink', to]); return 0; }, getFootageInterpretation: () => ({}), setInPoint() {}, setOutPoint(s) { this.out = s; }, setFootageInterpretation: f => log.push(['alpha', f.alphaUsage]) });
  const sec = v => ({ seconds: v });
  const placed = (it, t, len, sound) => ({ projectItem: it, start: sec(t.seconds), end: sec(t.seconds + (len = len || it.out || long(it.getMediaPath()) || 1)), inPoint: sec(0), outPoint: sec(len), picked: false, isSelected() { return this.picked; }, components: Object.assign([sound ? { matchName: 'Internal Volume Stereo', properties: [setting(false), setting(0.17782794)] } : motion()], { numItems: 1 }) });
  const setting = v => ({ v, keys: [], vary: false, isTimeVarying() { return this.vary; }, setTimeVarying(x) { this.vary = x; }, getValue() { return this.v; }, setValue(x) { this.v = x; }, addKey(t) { this.keys.push([t.seconds]); }, getValueAtTime(t) { const k = this.keys.slice().sort((a, b) => a[0] - b[0]), before = k.filter(x => x[0] <= t.seconds); return (before[before.length - 1] || k[0])[1]; }, getKeys() { return this.keys.map(k => sec(k[0])); }, getValueAtKey(t) { return this.keys.find(k => k[0] === t.seconds)[1]; }, setValueAtKey(t, x) { this.keys.find(k => k[0] === t.seconds)[1] = x; } });
  const motion = () => ({ matchName: 'AE.ADBE Motion', properties: [setting([0.5, 0.5]), setting(100), setting(100), setting(true), setting(0), setting([0.5, 0.5])] });
  const footage = (a, b) => { const comps = [{ matchName: 'AE.ADBE Opacity' }, motion()]; comps.numItems = 2; return { projectItem: item('x'), start: sec(a), end: sec(b), inPoint: sec(100 + a), outPoint: sec(100 + b), components: comps }; };
  const track = kind => { const clips = []; clips.numItems = 0; return { clips, isMuted: () => false, overwriteClip(it, t, len) { const c = placed(it, t, len, kind === 'audio'); c.remove = () => { clips.splice(clips.indexOf(c), 1); clips.numItems--; log.push(['removed', it.getMediaPath()]); }; clips.push(c); clips.numItems++; log.push([kind === 'video' ? 'place' : 'sound', it.getMediaPath(), t.seconds]); } }; };
  const video = []; video.numTracks = 0;
  const add = (at = video.numTracks) => { video.splice(at, 0, track('video')); video.numTracks++; };
  for (let i = 0; i < tracks; i++) { add(); if (i < usedTracks) { const c = video[i].clips; (real && media.length ? media : [{ start: 0, end: seconds / 2 }, { start: seconds / 2, end: seconds }]).forEach(m => { const x = footage(m.start, m.end); if (m.file) { x.projectItem = item(m.file); x.inPoint = sec(m.from || 0); x.outPoint = sec((m.from || 0) + m.end - m.start); } c.push(x); }); c.numItems = c.length; } }
  const clips = media.map(m => ({ projectItem: item(m.file), start: sec(m.start), end: sec(m.end), inPoint: sec((m.from || 0) / (m.speed || 1)), getSpeed: () => m.speed || 1, disabled: false }));
  clips.numItems = clips.length;
  const audio = [{ isMuted: () => false, clips, overwriteClip: () => { throw new Error('wrote over the voice'); } }]; audio.numTracks = 1;
  const head = { seconds: seconds / 2 + 0.4, get ticks() { return String(Math.round(this.seconds * 254016000000)); } };
  const seq = { name: 'Reel', getPlayerPosition: () => head, setPlayerPosition: t => { head.seconds = t / 254016000000; }, importMGT: (p, ticks, v, a) => { if (!/\.mogrt$/i.test(p)) return null; log.push(['template', p, v, a]); video[v].overwriteClip(item(p), sec(ticks / 254016000000), 5); return video[v].clips[video[v].clips.length - 1]; }, frameSizeHorizontal: w, frameSizeVertical: h, timebase: '8467200000', end: String(seconds * 254016000000), audioTracks: audio, videoTracks: video, createCaptionTrack: it => log.push(['captions', it.getMediaPath()]) };
  const children = items; Object.defineProperty(children, 'numItems', { get: () => items.length });
  const app = { project: { activeSequence: seq, path: '', rootItem: { children, createBin: name => { log.push(['bin', name]); return { children, createBin: n => { log.push(['layer bin', n]); return { children }; } }; } }, createNewSequenceFromClips: (name, list) => { log.push(['sequence', name, list.length]); video.length = 0; video.numTracks = 0; add(); let t = 0; list.forEach(it => { video[0].clips.push(placed(it, { seconds: t }, 1)); video[0].clips.numItems++; t++; }); audio.length = 1; audio.numTracks = 1; audio[0] = track('audio'); return seq; }, importFiles: list => { list.forEach(p => items.push(item(p))); return true; } }, enableQE() {} };
  const qe = { project: { getVideoEffectByName: n => n, getActiveSequence: () => ({ addTracks: (v, after, au) => { log.push([v ? 'track added' : 'audio track added']); if (v) for (let i = 0; i < v; i++) add(after); else for (let i = 0; i < au; i++) audio[audio.numTracks++] = track('audio'); }, getVideoTrackAt: i => ({ numItems: video[i].clips.numItems, getItemAt: j => { const c = video[i].clips[j]; return { type: 'Clip', start: { secs: c.start.seconds }, addVideoEffect: () => { c.components.push({ matchName: 'blur', properties: [setting(0), setting(1), setting(false)] }); c.components.numItems++; } }; } }) }) } };
  return { run: load(app, { qe, Time: function () {} }), log, video, audio, head, name: 'PPRO', app };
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
  const layer = o => slides(Object.assign(full(), { startTime: 0, inPoint: 0, outPoint: o.source && o.source.duration || seconds, stretch: 100, name: 'x', enabled: true, moveToBeginning() { this.top = true; }, moveToEnd() { this.top = false; }, moveBefore(o) { this.above = o; } }, o));
  const slides = l => { let at = l.startTime; return Object.defineProperty(l, 'startTime', { get: () => at, set: v => { l.inPoint += v - at; l.outPoint += v - at; at = v; } }); }; // moving a layer moves both its ends
  CompItem.prototype = { selectedLayers: [], get numLayers() { return this.list.length; }, layer(i) { return this.list[i - 1]; },
    get layers() { const c = this,  add = o => { const l = layer(o); c.list.push(l); return l; }; return { add: source => { const f = source.file ? source.file.fsName : ''; return add({ source, hasVideo: !/\.(wav|mp3)$/i.test(f), hasAudio: /\.(wav|mp3|mp4)$/i.test(f), audioEnabled: true }); }, addText: text => add({ text }), addShape: () => add({ shape: true }), addNull: () => add({ nullLayer: true }), addSolid: (k, name) => add({ name, hasVideo: true, enabled: true }) }; } };
  function FootageItem(f) { this.width = w; this.height = h; this.file = { fsName: f }; this.mainSource = {}; this.duration = long(f); this.replace = to => { this.file = { fsName: to.fsName }; this.duration = long(to.fsName); log.push(['relink', to.fsName]); }; }
  function FolderItem(list) { this.list = list; this.numItems = list.length; this.item = i => list[i - 1]; }
  const all = [], comps = rows => rows.map(([name, length, used]) => Object.assign(new CompItem(name, 1920, 1080, length, 30), { usedIn: used ? [1] : [] }));
  const open = f => { const it = !/\.aep$/i.test(f.fsName) ? new FootageItem(f.fsName) : new FolderItem(/empty/.test(f.fsName) ? [] : [new FootageItem('logo.png'), new FolderItem(comps([['Final photo', 90, true], ['Notes', 60]])), ...comps([['Main Comp', 8]])]); all.push(it); return it; };
  const comp = new CompItem('Reel', w, h, seconds, 30);
  comp.time = seconds / 2 + 0.4;
  media.forEach(m => comp.list.push(layer({ source: new FootageItem(m.file), hasAudio: true, hasVideo: true, audioEnabled: true, startTime: m.start - (m.from || 0), inPoint: m.start, outPoint: m.end })));
  const app = { project: { activeItem: comp, file: null, get numItems() { return all.length; }, item: i => all[i - 1], importFile: o => open(o.file), items: { addFolder: name => { log.push(['bin', name]); return {}; }, addComp: (n, W, H, a, d, f) => { const c = new CompItem(n, W, H, d, f); log.push(['comp', c]); c.openInViewer = () => log.push(['open', c.list.length]); return c; } } }, beginUndoGroup: () => log.push(['undo start']), endUndoGroup: () => log.push(['undo end']) };
  return { run: load(app, { CompItem, FootageItem, FolderItem, ImportOptions: function (f) { this.file = f; this.canImportAs = () => /\.aep$/i.test(f.fsName); }, ImportAsType: { PROJECT: 1 }, AlphaMode: { STRAIGHT: 1 }, ParagraphJustification: { CENTER_JUSTIFY: 1 } }), log, comp, name: 'AEFT', app };
}
module.exports = { premiere, afterEffects, load, long };
