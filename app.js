const { FONTS, PRESETS, LAYOUTS, LIGHTS, BOXES, MOTIONS } = Styles;
const state = { words: [], preset: 0, over: {}, y: 0.7, roman: false, info: null, logo: null };
try { Object.assign(state, JSON.parse(localStorage.getItem('captions') || '{}')); } catch (e) { /* damaged save: start clean */ }
if (!PRESETS[state.preset]) state.preset = 0;
const save = () => { if (!change) localStorage.setItem('captions', JSON.stringify(state)); }; // your own words come back after changing a clip

const SAMPLE = [['make', 0, 0.25], ['your', 0.25, 0.45], ['captions', 0.45, 1], ['pop', 1, 1.6]].map(([t, s, e]) => ({ t, s, e }));
const style = () => Object.assign({}, PRESETS[state.preset], { y: state.y, logo: state.logo }, state.over);
const shown = w => state.roman ? Object.assign({}, w, { t: Captions.roman(w.t) }) : w;
const dressed = list => Director.dress(list, !!style().emoji, w => state.words.length ? state.words[w.i].t : w.t); // with their emoji
let caps = [], renderer = null, at = 0, focusWord = -1;

// ---------- listen ----------
$('listen').onclick = async () => {
  await busy(listen);
  $('add').disabled = !state.words.length;
};
let heardNow = null; // kept so a changed script does not need the whole recording heard again
$('script').value = localStorage.getItem('script') || '';
$('script').oninput = () => localStorage.setItem('script', $('script').value);
$('use').onclick = () => busy(async () => {
  if (!$('script').value.trim()) throw new Error('Paste your script first.');
  if (!heardNow) return listen();
  state.words = withScript(Captions.tidy(heardNow.words), heardNow.wav);
  at = 0; focusWord = -1; rebuild(); drawList();
  say('Script added.' + scriptNote);
}).then(() => { $('add').disabled = !state.words.length; });
async function listen() {
  say('Reading the timeline', null);
  const info = await readTimeline();
  if (!info.clips.length) throw new Error(info.skipped ? 'The sound is inside nested or offline clips, which this panel cannot read. Open the nested sequence, or relink the files.' : 'No sound found. Unmute the track with the voice, then try again.');
  const wav = path.join(TMP, 'voice.wav');
  await run(tools.ffmpeg, mixArgs(info, wav));
  const heard = await hear(wav), words = withScript(Captions.tidy(heard.words), wav);
  heardNow = { words: heard.words, wav };
  if (!words.length) throw new Error('No speech found. Check that the voice track is not muted, or pick the language yourself.');
  state.words = words;
  state.info = info;
  if (state.logo) state.logo.under = await bands();
  at = 0; focusWord = -1;
  rebuild(); drawList(); loadStill();
  tab('words');
  say(`${words.length} words found. Check them, then add the captions.` + scriptNote + noWords(Script.missing(words, voiceIn(wav).parts)) + (info.skipped ? ` ${info.skipped} nested or offline clips were left out.` : ''));
}

// How light and how busy the picture is, for eight bands from top to bottom, twice a second. Only key frames are read, so it takes a moment.
// shortcut: bands follow the clip, not its place in the frame, add clipsUnder if wide clips in tall videos get the wrong stroke
async function bands() {
  const rows = []; say('Looking at the picture behind the words', null);
  try {
    for (const [, file, ...n] of (await host('cpFootage()')).split('\n').slice(1).reverse().map(l => l.split('\t'))) { // bottom first, so a clip above takes its place
      const [start, end, from] = n.map(Number); let k = Math.round(start * 2), row = null;
      for await (const p of pictures(['-skip_frame', 'nokey', '-noaccurate_seek', '-ss', from, '-i', decodeURIComponent(file), '-t', end - start, '-an', '-vf', 'fps=2:start_time=0,scale=16:32:flags=area,format=gray'], 512)) {
        const mean = [], spread = []; for (let b = 0; b < 8; b++) { const v = p.subarray(b * 64, b * 64 + 64), m = v.reduce((s, x) => s + x, 0) / 64; mean.push(+(m / 255).toFixed(2)); spread.push(+(Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / 64) / 255).toFixed(2)); }
        rows[k++] = row = mean.concat(spread);
      }
      while (row && k < end * 2) rows[k++] = row; // after the last key frame
    }
  } catch (e) { if (stopped) throw e; } // then the words alone decide
  return rows;
}

// ---------- captions and preview ----------
function rebuild() {
  const st = style(), sample = !state.words.length, i = state.info;
  caps = Captions.group((sample ? SAMPLE : state.words).map(shown), st.layout === 'one' ? 1 : st.max);
  at = Math.min(at, caps.length - 1);
  const W = i ? i.W : 1080, H = i ? i.H : 1920, k = 540 / Math.min(W, H);
  $('preview').width = Math.round(W * k); $('preview').height = Math.round(H * k);
  renderer = Render.make(dressed(caps), st, $('preview').width, $('preview').height);
  clock = 0;
  const key = st.logo ? st.logo.main : st.fill[1] === '#111111' ? st.boxColor : st.fill[1], n = parseInt(key.slice(1), 16);
  $('list').style.setProperty('--key', key);
  $('list').style.setProperty('--key-ink', ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 120 ? '#000' : '#fff');
  $('where').textContent = sample ? 'Sample' : `${at + 1} of ${caps.length}`;
  if (!still) loadStill();
  save();
}

let still = null, stillFor = '';
async function loadStill() { // one frame of the footage under the captions
  const i = state.info, c = caps[at];
  if (!i || !c || !state.words.length) return;
  const t = c.start + (change ? change.at - change.from : 0), clip = i.clips.find(k => t >= k.start && t < k.end && !/\.(wav|mp3|aac|m4a|aif+|flac|ogg)$/i.test(k.file));
  const id = clip ? clip.file + t : '';
  if (id === stillFor) return;
  stillFor = id;
  if (!clip) { still = null; return; }
  const out = path.join(TMP, `still-${process.pid}-${at}.jpg`);
  const p = spawn(tools.ffmpeg, ['-v', 'error', '-y', '-ss', String(clip.from + (t - clip.start) * clip.speed), '-i', clip.file, '-frames:v', '1', '-vf', 'scale=720:-2', out], { windowsHide: true });
  p.on('error', () => {});
  p.on('close', code => {
    if (code || id !== stillFor || !fs.existsSync(out)) return;
    const img = new Image();
    img.onload = () => { if (id === stillFor) still = img; };
    img.src = 'data:image/jpeg;base64,' + fs.readFileSync(out).toString('base64');
    fs.unlink(out, () => {});
  });
}

let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, clock = 0, last = 0;
const layer = document.createElement('canvas');
function paint(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (renderer && caps[at]) {
    const c = caps[at], len = c.end - c.start, cv = $('preview'), g = cv.getContext('2d');
    if (playing) clock = (clock + dt) % (len + 0.35);
    const t = playing ? c.start + clock : Math.max(c.end - 0.14, c.start);
    if (layer.width !== cv.width || layer.height !== cv.height) { layer.width = cv.width; layer.height = cv.height; }
    renderer.draw(layer.getContext('2d'), renderer.ops(t));
    g.fillStyle = '#3b4048'; g.fillRect(0, 0, cv.width, cv.height);
    if (still) { const k = Math.max(cv.width / still.width, cv.height / still.height); g.drawImage(still, (cv.width - still.width * k) / 2, (cv.height - still.height * k) / 2, still.width * k, still.height * k); }
    g.drawImage(layer, 0, 0);
  }
  animateHover(now);
  requestAnimationFrame(paint);
}
function go(i) {
  at = Math.min(Math.max(i, 0), caps.length - 1); clock = 0;
  if (state.words.length) $('where').textContent = `${at + 1} of ${caps.length}`;
  document.querySelectorAll('.cap').forEach((el, k) => el.classList.toggle('on', k === at));
  loadStill();
}
$('prev').onclick = () => go(at - 1);
$('next').onclick = () => go(at + 1);
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play'; };
$('play').textContent = playing ? 'Pause' : 'Play';

// ---------- tabs ----------
const TABS = ['styles', 'words', 'adjust'];
function tab(name, focus) {
  TABS.forEach(n => { const on = n === name, b = $('tab-' + n); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(n).hidden = !on; if (on && focus) b.focus(); });
}
TABS.forEach((n, i) => {
  $('tab-' + n).onclick = () => tab(n);
  $('tab-' + n).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (d) tab(TABS[(i + d) % 3], true); };
});

// ---------- styles ----------
let dye = () => {}; // shows every style in the logo's colours, or in its own again
function buildWall() {
  const W = 320, H = 200, off = document.createElement('canvas'); off.width = W; off.height = H;
  const make = () => PRESETS.map(p => { const c = Captions.group(SAMPLE, p.max); c[c.length - 1].end = 2.1; return Render.make(c, Object.assign({}, p, { y: 0.5, size: p.size * (p.layout === 'poster' ? 0.8 : 1.1), logo: state.logo && Object.assign({}, state.logo, { under: null }) }), W, H); });
  let looks = make(); dye = () => { looks = make(); redraw(); };
  const tiles = wall(PRESETS.map(p => p.name), (i, g, w, h, sec) => {
    const p = PRESETS[i], r = looks[i], tint = state.logo ? '#8a93a3' : p.fill[1] === '#111111' || p.fill[1] === '#ffffff' ? p.boxColor === '#ffffff' ? '#8a93a3' : p.boxColor : p.fill[1];
    g.globalAlpha = 1; g.fillStyle = '#17181a'; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.2; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    r.draw(off.getContext('2d'), r.ops(sec === null ? p.max === 1 ? 0.8 : p.max === 3 ? 0.9 : 1.7 : sec % 2.2)); g.drawImage(off, 0, 0);
  }, i => {
    state.preset = i; state.over = {};
    tiles.forEach((x, k) => x.setAttribute('aria-pressed', k === i));
    rebuild(); drawAdjust(); drawList();
  }, [W, H]);
  tiles.forEach((b, i) => b.setAttribute('aria-pressed', i === state.preset));
  filter($('cats'), new Set(PRESETS.map(p => p.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && PRESETS[i].cat !== n; }));
}

// ---------- words ----------
const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function drawList() {
  const list = $('list');
  list.textContent = '';
  if (!state.words.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'No words yet. Open your sequence or composition, mute the music track, then press "Listen to timeline".';
    list.append(p);
    return;
  }
  caps.forEach((c, ci) => {
    const row = document.createElement('div'), b = document.createElement('button'), box = document.createElement('div');
    row.className = 'cap' + (ci === at ? ' on' : '');
    b.textContent = time(c.start); b.setAttribute('aria-label', `Preview caption at ${time(c.start)}`); b.onclick = () => go(ci);
    c.words.forEach((w, k) => {
      const f = document.createElement('input');
      f.value = w.t; f.className = k === c.key ? 'key' : ''; f.dataset.i = w.i;
      f.setAttribute('aria-label', k === c.key ? 'Key word' : 'Word');
      const fit = () => { f.style.width = Math.max(2.4, [...f.value].length * 0.62 + 1.6) + 'em'; };
      fit(); f.oninput = fit;
      f.onfocus = () => { focusWord = w.i; $('key').disabled = $('remove').disabled = $('look').disabled = false; const l = state.words[w.i].look; $('look').value = l === undefined ? 'auto' : l; if (ci !== at) go(ci); };
      f.onkeydown = e => { if (e.key === 'Enter') f.blur(); };
      f.onchange = () => editWord(w.i, f.value.trim());
      box.append(f);
    });
    row.append(b, box);
    list.append(row);
  });
}
function editWord(i, text) {
  const w = state.words[i], parts = text.split(/\s+/).filter(Boolean), step = (w.e - w.s) / Math.max(parts.length, 1);
  // two words typed into one box share its time; an emptied box removes the word
  state.words.splice(i, 1, ...parts.map((t, k) => ({ t, s: w.s + step * k, e: w.s + step * (k + 1), k: k === 0 ? w.k : undefined, look: w.look })));
  afterEdit();
}
function afterEdit() {
  const top = $('words').scrollTop;
  focusWord = -1; $('key').disabled = $('remove').disabled = $('look').disabled = true;
  rebuild(); drawList(); $('words').scrollTop = top;
  $('add').disabled = !state.words.length;
}
// keep focus in the word box while its button is pressed
[$('key'), $('remove')].forEach(b => { b.onmousedown = e => e.preventDefault(); });
$('key').onclick = () => {
  const c = caps.find(c => c.words.some(w => w.i === focusWord));
  if (!c) return;
  const el = document.activeElement;
  if (el && el.dataset.i) state.words[focusWord].t = el.value.trim() === shown(state.words[focusWord]).t ? state.words[focusWord].t : el.value.trim() || state.words[focusWord].t;
  c.words.forEach(w => { state.words[w.i].k = w.i === focusWord; });
  afterEdit();
};
$('remove').onclick = () => { if (focusWord >= 0) editWord(focusWord, ''); };
$('look').onchange = () => { const w = state.words[focusWord]; if (!w) return; if ($('look').value === 'auto') delete w.look; else w.look = $('look').value; rebuild(); };
$('roman').checked = state.roman;
$('roman').onchange = () => { state.roman = $('roman').checked; rebuild(); drawList(); };

// ---------- colours ----------
function drawColours() {
  const st = style(), box = $('colours'), [effect, own] = Styles.EFFECT[st.light] || [], L = state.logo; box.textContent = ''; $('for-look').hidden = !L;
  const button = (text, work) => { const b = document.createElement('button'); b.textContent = text; b.onclick = work; box.append(b); };
  const add = (label, value, put) => { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'color'; c.value = value; c.oninput = () => { put(c.value); rebuild(); }; c.onchange = () => { drawAdjust(); if (L) dye(); }; l.append(c, label); box.append(l); };
  if (L) {
    [['main', 'Main'], ['second', 'Second'], ['edge', 'Stroke']].forEach(([k, n]) => add(n, L[k], v => { L[k] = v; })); add('Other words', st.other, v => { state.over.other = v; });
    const s = document.createElement('select'); Object.entries({ '': 'Best for each word', blend: 'Gradient on all', plain: 'Plain on all', edge: 'Stroke on all' }).forEach(([v, n]) => s.add(new Option(n, v, false, v === (L.use || '')))); s.setAttribute('aria-label', 'Where the logo colours go'); s.onchange = () => { L.use = s.value; rebuild(); dye(); }; box.append(s);
    button('Stop using my logo', () => { state.logo = null; rebuild(); drawAdjust(); dye(); }); return;
  }
  add(st.follow ? 'Spoken word' : 'Key word', st.fill[1], v => { state.over.fill = Styles.tint(PRESETS[state.preset].fill, v); });
  if (st.layout !== 'one') add('Other words', st.other, v => { state.over.other = v; });
  if (st.box !== 'none' && st.box !== 'glass') add('Box', st.boxColor, v => { state.over.boxColor = v; });
  if (effect) add(effect, st.glow || own(st), v => { state.over.glow = v; });
  if (['fill', 'other', 'boxColor', 'glow'].some(k => k in state.over)) button('Undo colours', () => { ['fill', 'other', 'boxColor', 'glow'].forEach(k => delete state.over[k]); rebuild(); drawAdjust(); });
  button('Colours from my logo', () => busy(async () => {
    const [file] = await ask('Choose your logo', 'Pictures:*.png;*.jpg;*.jpeg;*.webp;*.svg,All files:*.*', false); if (!file) return;
    const p = await Logo.load(file); p.under = state.words.length && state.info ? await bands() : null; state.logo = p; rebuild(); drawAdjust(); dye();
    say((p.mono ? 'Your logo is black, white or grey, so the captions use white, silver and black. ' : 'Your logo colours are on. ') + 'Main words get a gradient, numbers and names a plain colour, and short words a stroke. Words over a bright or busy picture get a stroke too.');
  }));
}

// ---------- adjust ----------
function drawAdjust() {
  drawColours();
  const st = style(), box = $('adjust');
  box.textContent = '';
  const field = (label, el) => { const l = document.createElement('label'); l.append(label, el); box.append(l); return l; };
  const set = (k, v) => { if (k === 'y') state.y = v; else state.over[k] = v; rebuild(); if (k === 'max' || k === 'layout') drawList(); };
  const pick = (label, k, opts) => { const s = document.createElement('select'); Object.entries(opts).forEach(([v, n]) => s.add(new Option(n, v, false, v === st[k]))); s.onchange = () => set(k, s.value); field(label, s); };
  const slide = (label, k, min, max, step, show) => {
    const r = document.createElement('input'), o = document.createElement('output'), head = document.createElement('span');
    Object.assign(r, { type: 'range', min, max, step }); r.value = st[k]; o.textContent = show(st[k]);
    r.oninput = () => { o.textContent = show(+r.value); set(k, +r.value); };
    head.append(label, o); field(head, r);
  };
  const color = (label, get, put) => { const c = document.createElement('input'); c.type = 'color'; c.value = get(st); c.oninput = () => { put(c.value); rebuild(); }; field(label, c); };
  const pct = v => Math.round(v * 100) + '%', fonts = Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f.name]));

  slide('Size', 'size', 0.4, 1.8, 0.05, pct);
  slide('Height on screen', 'y', 0.05, 0.95, 0.01, v => v < 0.35 ? 'Top ' + pct(v) : v > 0.65 ? 'Low ' + pct(v) : 'Middle ' + pct(v));
  slide('Words per caption', 'max', 1, 8, 1, String);
  slide('Tilt', 'tilt', -12, 12, 1, v => v + '°');
  pick('Key word font', 'font', fonts);
  pick('Other words font', 'side', fonts);
  pick('Depth', 'behind', { '': 'In front of everything', key: 'Key word behind the person', all: 'All words behind the person' });
  pick('Emoji', 'emoji', { '': 'Only the ones I type', above: 'Above the words', below: 'Under the words' });
  pick('Movement', 'motion', MOTIONS);
  pick('Layout', 'layout', LAYOUTS);
  pick('Light', 'light', LIGHTS);
  pick('Box', 'box', BOXES);
  pick('Capitals', 'up', { '': 'As written', key: 'Key word', all: 'All words' });
  if (!st.logo) { color('Key word, top colour', s => s.fill[0], v => { state.over.fill = [v, style().fill[1]]; }); color('Key word, bottom colour', s => s.fill[1], v => { state.over.fill = [style().fill[0], v]; }); }
  const reset = document.createElement('button');
  reset.textContent = `Reset to ${PRESETS[state.preset].name}`;
  reset.onclick = () => { state.over = {}; state.y = 0.7; rebuild(); drawAdjust(); drawList(); };
  box.append(reset);
}

// ---------- add ----------
$('open-srt').onclick = () => busy(async () => {
  const [file] = await ask('Open a subtitle file', 'Subtitles:*.srt', false); if (!file) return;
  const words = Captions.fromSrt(fs.readFileSync(file, 'utf8')); if (!words.length) throw new Error('No subtitles found in ' + path.basename(file));
  state.info = await readTimeline(); state.words = words; heardNow = null; at = 0; focusWord = -1; rebuild(); drawList(); say(`${words.length} words opened. Pick a style, then add the captions.`);
}).then(() => { $('add').disabled = !state.words.length; });
$('save-srt').onclick = () => busy(async () => {
  if (!state.words.length) throw new Error('There are no captions to save yet.');
  const file = path.join(outFolder(await readTimeline()), stampName('captions') + '.srt');
  fs.writeFileSync(file, '\uFEFF' + Captions.srt(Captions.group(state.words.map(shown), style().max))); say('Saved: ' + file);
});
async function renderClip(info, list, file) {
  list = dressed(list); let r = Render.make(list, style(), info.W, info.H); const last = list[list.length - 1].end;
  // a clip that is being changed keeps its first frame and does not get shorter, so cuts made in it stay right
  const f0 = change ? Math.round(change.from * info.fps) : Math.floor(list[0].start * info.fps), f1 = change ? Math.max(f0 + Math.round(change.length * info.fps), Math.ceil(last * info.fps)) : Math.ceil(Math.min(last, info.length) * info.fps), moved = change ? Math.round(await startAt() * info.fps) - f0 : 0;
  if (f1 <= f0) throw new Error('The captions are past the end of this timeline. Press "Listen to timeline" again.');
  personNote = '';
  const person = style().behind && await tryPerson(() => personUnder(info, f0 + moved, f1 + moved));
  if (person) {
    const st = style();
    if (state.y === 0.7) r = Render.make(list, Object.assign({}, st, { y: behindHeight(person) }), info.W, info.H); // unless a height was chosen: just behind the head
    const paint = drawBehind(r, st.behind, person, info.W, info.H);
    await writeClip(info, file, f0, f1, (g, f) => paint(g, f / info.fps + 1e-6, f - f0), 'Drawing the captions');
    return [f0 / info.fps, (f1 - f0) / info.fps];
  }
  let prev = null;
  await writeClip(info, file, f0, f1, (g, f) => {
    const ops = r.ops(f / info.fps + 1e-6), sig = r.sig(ops);
    if (sig === prev) return false;
    r.draw(g, ops); prev = sig;
  }, 'Drawing the captions');
  return [f0 / info.fps, (f1 - f0) / info.fps];
}
$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  if (!state.words.length) throw new Error('There are no words yet. Press "Listen to timeline" first.');
  const info = await readTimeline(), kind = change ? 'clip' : $('output').value;
  const list = Captions.group(state.words.map(shown), style().layout === 'one' ? 1 : style().max);
  if (style().behind && kind !== 'clip') throw new Error('Captions behind the person need "Add as" set to the finished clip. Change that, or set Depth to in front.');
  if (!change && state.info && (info.name !== state.info.name || info.W !== state.info.W || info.H !== state.info.H)) throw new Error(`These words came from "${state.info.name}", but "${info.name}" is open. Open "${state.info.name}", or press "Listen to timeline" again.`);
  if (kind === 'layers') {
    const file = path.join(TMP, 'layers.json');
    fs.writeFileSync(file, JSON.stringify(Render.make(list, style(), info.W, info.H).layers(info.fps)));
    say('Making the text layers', null);
    await host(`cpLayers(${JSON.stringify(file)})`);
    say('Added. Open the "captions" composition on the top layer to edit the text.' + (style().emoji ? ' Emoji are only in the finished clip.' : ''));
  } else if (kind === 'track') {
    const file = path.join(outFolder(info), stampName('captions') + '.srt');
    fs.writeFileSync(file, '\uFEFF' + Captions.srt(list));
    await host(`cpCaptionTrack(${JSON.stringify(file)})`);
    say('Added as a caption track.');
  } else {
    const file = path.join(outFolder(info), stampName('captions') + '.mov');
    const [start, length] = await renderClip(info, list, file);
    say('Placing the clip', null);
    await (change ? swap(file, length) : host(`cpPlace(${JSON.stringify(file)}, ${start}, ${length})`));
    say(added('Captions', ' on the top track') + ' To change them later, press Change clip.' + personNote);
  }
});

changeable(() => Object.assign({}, state, { preset: PRESETS[state.preset].name }), async s => {
  Object.assign(state, { logo: null }, s, { preset: named(PRESETS, s.preset), info: change ? await readTimeline() : s.info });
  at = 0; focusWord = -1; still = null; stillFor = ''; $('roman').checked = state.roman; [...$('wall').children].forEach((b, i) => b.setAttribute('aria-pressed', i === state.preset));
  rebuild(); drawAdjust(); drawList(); dye();
});

// ---------- start ----------
(async () => {
  const app = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName;
  const outs = app === 'AEFT' ? { layers: 'Editable text layers', clip: 'Finished clip (exact look)' } : { clip: 'Styled clip', track: 'Plain caption track' };
  Object.entries(outs).forEach(([v, n]) => $('output').add(new Option(n, v)));
  ['language', 'model'].forEach(id => { const v = localStorage.getItem(id); if (v) $(id).value = v; $(id).onchange = () => localStorage.setItem(id, $(id).value); });
  await Render.loadFonts();
  buildWall(); rebuild(); drawAdjust(); drawList();
  $('add').disabled = !state.words.length;
  requestAnimationFrame(paint);
})().catch(e => say(e.message, undefined, true));
