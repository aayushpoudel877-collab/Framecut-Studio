const T = Auto.TEMPLATES, FPS = 30, PHOTO = /\.(png|jpe?g|webp|bmp|tiff?|heic)$/i;
let now = 0, clips = [], song = null, turn = 0, made = null;

// ---------- choosing ----------
function listClips() {
  made = null; $('add').hidden = $('again').hidden = true;
  $('have').textContent = (clips.length ? `${clips.length} ${clips.length === 1 ? 'clip' : 'clips'}` : 'No clips yet') + (song ? `, song: ${path.basename(song)}` : ', no song');
  $('song').textContent = song ? 'Remove song' : 'Add song';
  const box = $('clips'); box.textContent = ''; box.hidden = !clips.length;
  clips.forEach((c, i) => {
    const li = document.createElement('li'), n = document.createElement('span'), x = document.createElement('button');
    n.textContent = path.basename(c.file); x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove ' + n.textContent);
    x.onclick = () => { clips.splice(i, 1); listClips(); };
    li.append(n, x); box.append(li);
  });
}
$('pick').onclick = () => busy(async () => {
  const got = await ask('Choose your clips and photos', 'Videos and photos:*.mp4;*.mov;*.m4v;*.mkv;*.avi;*.webm;*.mts;*.jpg;*.jpeg;*.png;*.webp;*.heic,All files:*.*', true);
  got.filter(f => !clips.some(c => c.file === f)).forEach(file => clips.push({ file })); listClips();
});
$('mine').onclick = () => busy(async () => {
  const rows = (await host('cpFootage()')).split('\n').slice(1).map(l => decodeURIComponent(l.split('\t')[1]));
  if (!rows.length) throw new Error('No video clips on this timeline.');
  rows.reverse().filter(f => !clips.some(c => c.file === f)).forEach(f => { if (!clips.some(c => c.file === f)) clips.push({ file: f }); }); listClips();
});
$('song').onclick = () => busy(async () => { song = song ? null : (await ask('Choose a song', 'Songs:*.mp3;*.wav;*.m4a;*.aac;*.flac;*.ogg,All files:*.*', false))[0] || null; listClips(); });

const SCENES = [];
function demo(i, g, W, H, sec) { // a small taste of the template on stand-in pictures
  const t = T[i], every = 0.5, beats = t.beats || [2], cut = t.cuts.find(Boolean) || t.at, tr = Transitions.TRANSITIONS.find(x => x.name === cut), len = beats[0] * every, half = tr ? tr.dur / 2 : 0;
  const s = sec === null ? len * 0.4 : sec % (len * 2), p = tr ? (s - len + half) / tr.dur : s < len ? 0 : 1, late = s >= len;
  Scenes.show(g, W, H, tr || { cover() {} }, sec === null ? 0 : clamp01(p));
  const id = W + 'x' + H, look = Grade.LOOKS.find(l => l.name === (late || !t.early ? t.look : t.early)), px = g.getImageData(0, 0, W, H), step = (SCENES[id + look.name + t.strength] = SCENES[id + look.name + t.strength] || table(look, t.strength));
  for (let k = 0; k < px.data.length; k += 4) { const c = ((px.data[k] >> 4) * 256 + (px.data[k + 1] >> 4) * 16 + (px.data[k + 2] >> 4)) * 3; for (let j = 0; j < 3; j++) px.data[k + j] = clamp255(px.data[k + j] + step[c + j]); }
  g.putImageData(px, 0, 0);
  (t.over || []).forEach(([n, a]) => over(g, W, H, n, a, 1 + (sec || 0), 9));
  if (t.layout) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(g.canvas, 0, 0); g.save(); g.filter = 'blur(6px) brightness(0.6)'; g.drawImage(c, 0, 0); g.restore(); print(g, W, H, c, 0.05 * (late ? 1 : -1), 1); }
}
const clamp01 = v => Math.max(0, Math.min(1, v)), clamp255 = v => Math.max(0, Math.min(255, v));
const PLAIN = { gain: [1, 1, 1], lo: 0, hi: 1, top: 1, gamma: 1, curve: 0, sat: 1, skinTurn: 0 };
function table(look, strength) { // small table of colour changes, quick enough for moving tiles
  const fn = Grade.grader(PLAIN, look, strength), out = new Float32Array(16 * 16 * 16 * 3); let k = 0;
  for (let r = 0; r < 16; r++) for (let g = 0; g < 16; g++) for (let b = 0; b < 16; b++) { const v = [r, g, b].map(x => (x * 16 + 8) / 255); fn(...v).forEach((c, j) => { out[k++] = (c - v[j]) * 255; }); }
  return out;
}
let from = 0;
function choose(i) {
  now = i; from = performance.now();
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('about').textContent = `${T[i].name}. ${T[i].about}`;
  document.querySelectorAll('.talk').forEach(e => { e.hidden = T[i].kind !== 'Talking'; });
  $('add').hidden = $('again').hidden = true; made = null;
  if (T[i].kind !== 'Talking' && $('length').value === '3600') $('length').value = '15';
  $('result').hidden = true; $('result').pause(); $('preview').hidden = false;
}
const stillOnly = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview');
  if (!cv.hidden && !working) demo(now, cv.getContext('2d', { willReadFrequently: true }), cv.width, cv.height, stillOnly ? null : (ms - from) / 1000);
  if (!working) animateHover(ms);
  requestAnimationFrame(frame);
}

// ---------- reading the clips ----------
const SMALL = [64, 36], SCAN = 10;
async function study(c, label) { // look through a clip once; kept until it is removed
  if (c.scan) return;
  const f = await facts(c.file), photo = PHOTO.test(c.file), size = SMALL[0] * SMALL[1] * 3, scan = Auto.Scan(...SMALL, SCAN), meter = Grade.Meter(SCAN);
  let rest = Buffer.alloc(0);
  await pipe(['-i', c.file, '-an', '-vf', `${f.hdr}fps=${photo ? 25 : SCAN},scale=${SMALL.join(':')}:flags=area:in_color_matrix=${f.matrix}`, ...(photo ? ['-frames:v', '1'] : []), '-pix_fmt', 'rgb24'], d => {
    rest = rest.length ? Buffer.concat([rest, d]) : d; let at = 0;
    for (; at + size <= rest.length; at += size) { const px = rest.subarray(at, at + size); scan.add(px); meter.add(px); }
    rest = rest.subarray(at); if (!photo) say(label, clamp01(scan.len / f.len));
  });
  if (!scan.len) throw new Error('No picture could be read from ' + path.basename(c.file));
  Object.assign(c, f, { len: photo ? Infinity : scan.len, photo, fixes: meter.shots.map(s => ({ to: s.to / SCAN, fix: Grade.correction(s) })), scan });
}
async function readSong() {
  const parts = [], rate = 11025;
  await pipe(['-t', '240', '-i', song, '-vn', '-ac', '1', '-ar', rate, '-c:a', 'pcm_f32le'], d => parts.push(d), 'f32le');
  const b = Buffer.concat(parts); return Auto.beat(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))), rate);
}
async function readWords() {
  const talkers = clips.filter(c => c.sound && !c.photo); if (!talkers.length) throw new Error('Talking templates need a clip with a voice. Pick a montage template for clips without sound.');
  const wav = path.join(TMP, 'auto-voice.wav'), id = clips.map(c => c.file).join('|') + $('language').value + $('model').value + $('script').value;
  if (readWords.id === id) return readWords.words;
  say('Taking out the voice', null);
  await run(tools.ffmpeg, ['-v', 'error', '-y', ...talkers.flatMap(c => ['-i', c.file]), '-filter_complex', talkers.map((c, i) => `[${i}:a:0]aresample=16000,aformat=channel_layouts=mono,apad,atrim=0:${c.len}[a${i}]`).join(';') + ';' + talkers.map((c, i) => `[a${i}]`).join('') + `concat=n=${talkers.length}:v=0:a=1[o]`, '-map', '[o]', wav]);
  const words = withScript(Captions.tidy((await hear(wav)).words), wav), out = []; let base = 0;
  if (!words.length) throw new Error('No speech found. Pick the language yourself, or use a montage template.');
  talkers.forEach(c => { words.filter(w => w.s >= base && w.s < base + c.len).forEach(w => out.push(Object.assign({}, w, { s: w.s - base, e: Math.min(w.e - base, c.len), clip: clips.indexOf(c) }))); base += c.len; });
  readWords.id = id; return readWords.words = out;
}

// ---------- drawing ----------
const move = name => Transitions.TRANSITIONS.find(t => t.name === name) || Effects.EFFECTS.find(e => e.name === name && e.cover);
const effect = name => Effects.EFFECTS.find(e => e.name === name);
let layer = null;
function cover(g, W, H, t, extra) { // on its own canvas, because some covers cut holes in themselves
  layer = layer || document.createElement('canvas'); layer.width = W; layer.height = H;
  t.cover(Object.assign({ g: layer.getContext('2d'), W, H, s: 1, k: 1, a: t.a, b: t.b }, extra)); g.drawImage(layer, 0, 0);
}
function over(g, W, H, name, s, t, len) { const e = effect(name); cover(g, W, H, e, Object.assign({ s }, Effects.at(t, len))); }
const add = (a, b) => ({ s: a.s * (b.s || 1), x: a.x + (b.x || 0), y: a.y + (b.y || 0), r: a.r + (b.r || 0), b: a.b + (b.b || 0) });
function place(g, W, H, img, m) {
  const v = Transitions.moveAt({ move: () => m }, 0, W, H);
  g.save(); if (v.b * W > 0.5) g.filter = `blur(${v.b * W}px)`;
  g.translate(W * (0.5 + v.x), H * (0.5 + v.y)); g.rotate(v.r * Math.PI / 180); g.scale(v.s, v.s); g.drawImage(img, -W / 2, -H / 2, W, H); g.restore();
}
function print(g, W, H, img, turn, k) { // a white-edged print; k 0 to 1 is how far it has landed
  const s = 0.74 * (1 + (1 - k) * 0.5), e = W * 0.028; g.save(); g.globalAlpha = clamp01(k * 2); g.translate(W * (0.5 + turn * 0.35), H * (0.49 - turn * 0.2)); g.rotate(turn); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = W * 0.06; g.shadowOffsetY = W * 0.02; g.fillStyle = '#fbfaf6'; g.fillRect(-W / 2 - e, -H / 2 - e, W + e * 2, H + e * 4.5); g.shadowColor = 'transparent'; g.drawImage(img, -W / 2, -H / 2, W, H); g.restore();
}
// Camera movement of one shot at frame f: framing, slow push, effects, and its half of the transitions
function moves(plan, s, i, f) {
  const t = plan.template, len = s.frames / plan.fps, sec = f / plan.fps, z = s.zoom * (1 + (s.push || 0) * 0.3 * f / s.frames); let m = { s: z, x: (0.5 - s.x) * (z - 1), y: (0.45 - s.y) * (z - 1), r: 0, b: 0 };
  if (clips[s.clip].photo && !t.layout) m = add(m, { s: i % 2 ? 1.18 - 0.14 * f / s.frames : 1.04 + 0.14 * f / s.frames });
  (t.fx || []).forEach(([name, on, k]) => { const e = effect(name), l = Math.min(e.dur, len); if (e.move && (on === 'all' || on === 'late' && s.late || on === 'drop' && s.drop) && sec < (/Slow|Handheld/.test(name) ? len : l)) m = add(m, e.move(sec, /Slow|Handheld/.test(name) ? len : l, k)); });
  plan.joins.forEach(j => { const tr = move(j.name); if (!tr.move) return; const n = Math.min(tr.dur * plan.fps, j.room), p = (s.from + f + 0.5 - j.cut) / n + 0.5; if (p > 0 && p < 1) m = add(m, tr.move(p)); });
  return m;
}
async function* pictures(args, size) { // raw frames from ffmpeg, one at a time; it waits for us
  const p = spawn(tools.ffmpeg, ['-v', 'error', ...args, '-f', 'rawvideo', '-'], { windowsHide: true, cwd: TMP }); let err = '', at = 0; const buf = Buffer.alloc(size);
  p.stderr.on('data', d => { err = (err + d).slice(-1000); }); p.on('error', e => { err = e.message; });
  try { for await (const d of p.stdout) for (let k = 0; k < d.length;) { const n = Math.min(size - at, d.length - k); d.copy(buf, at, k, k + n); at += n; k += n; if (at === size) { at = 0; yield buf; } } if (err) throw new Error(err.trim().split('\n').pop()); } finally { p.kill(); }
}
function shotSource(s, n, W, H, still) {
  const c = clips[s.clip], fix = (c.fixes.find(x => s.at + s.span / 2 < x.to) || c.fixes[c.fixes.length - 1]).fix, look = Grade.LOOKS.find(l => l.name === s.look), cube = `auto-${n}${still ? 's' : ''}.cube`;
  fs.writeFileSync(path.join(TMP, cube), Grade.cube(Grade.grader(fix, look, made.plan.template.strength)));
  const smooth = c.photo || still || s.span >= s.frames / FPS * 0.95 ? 1 : 2; // slow motion: blend in-between frames
  const at = (v, size, out) => `min(max(${v.toFixed(4)}*${size}-${out}/2\\,0)\\,${size}-${out})`; // keep the subject inside the new shape
  const vf = `${c.hdr}scale=${W}:${H}:force_original_aspect_ratio=increase:in_color_matrix=${c.matrix},format=gbrp,crop=${W}:${H}:${at(s.x, 'iw', 'ow')}:${at(s.y, 'ih', 'oh')},${c.photo ? '' : smooth > 1 ? `framerate=fps=${FPS * 2}:interp_start=0:interp_end=255:scene=100,` : `fps=${FPS},`}format=gbrp16le,lut3d=${cube}`;
  return { rate: FPS * smooth, args: [...(c.photo ? [] : ['-ss', s.at.toFixed(4)]), '-i', c.file, '-an', '-vf', vf, ...(c.photo || still ? ['-frames:v', '1'] : ['-t', (s.span + 0.2).toFixed(4)]), '-pix_fmt', 'rgba'] };
}

async function draw(info, plan, dir) {
  const { W, H } = info, t = plan.template, pic = document.createElement('canvas'), hold = document.createElement('canvas'), next = document.createElement('canvas'), files = [];
  [pic, hold, next].forEach(c => { c.width = W; c.height = H; }); const size = W * H * 4;
  const put = (cv, b) => cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer, b.byteOffset, size), W, H), 0, 0), join = plan.joins.filter(j => move(j.name).cover);
  for (let i = 0; i < plan.shots.length; i++) {
    const s = plan.shots[i], src = shotSource(s, i, W, H), feed = pictures(src.args, size), file = path.join(dir, `Shot ${String(i + 1).padStart(2, '0')}.mov`); let have = -1, done = false, keep = null;
    if (t.layout === 'nest') { const n = plan.shots[(i + 1) % plan.shots.length]; for await (const b of pictures(shotSource(n, i, W, H, true).args, size)) put(next, b); }
    say(`Editing shot ${i + 1} of ${plan.shots.length}`, s.from / plan.total);
    try {
      await writeClip(info, file, 0, s.frames, async (g, f) => {
        const want = Math.round(s.map[f] * s.span * src.rate);
        while (have < want && !done) { const r = await feed.next(); if (r.done) { done = true; if (keep) put(pic, keep); } else { keep = r.value; have++; if (have === want) put(pic, r.value); } }
        if (have < 0) throw new Error('No picture could be read from ' + path.basename(clips[s.clip].file));
        const F = s.from + f, m = moves(plan, s, i, f), p = f / s.frames; g.save(); g.clearRect(0, 0, W, H);
        if (t.layout === 'print') { if (i) g.drawImage(hold, 0, 0); else { g.filter = `blur(${W * 0.04}px) brightness(0.55)`; g.drawImage(pic, -W * 0.1, -H * 0.1, W * 1.2, H * 1.2); g.filter = 'none'; } const k = clamp01(f / 5); print(g, W, H, pic, (i % 2 ? 1 : -1) * (0.035 + (i * 7 % 5) * 0.014), 1 - (1 - k) ** 2); }
        else if (t.layout === 'nest') { // the next picture waits in a frame below the face, and we fly into it
          const q = 0.24, cy = 0.76, hub = (cy / q - 0.5) / (1 / q - 1), top = H * (cy - 0.5), k = p < 0.35 ? 0 : (p - 0.35) / 0.65, z = Math.pow(1 / q, k * k * (3 - 2 * k)), e = W * 0.02; g.translate(W / 2, H * hub); g.scale(z, z); g.translate(0, H * (0.5 - hub)); g.drawImage(pic, -W / 2, -H / 2, W, H); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = W * 0.03; g.fillStyle = '#fff'; g.fillRect(-W * q / 2 - e, top - H * q / 2 - e, W * q + e * 2, H * q + e * 2); g.shadowColor = 'transparent'; g.drawImage(next, -W * q / 2, top - H * q / 2, W * q, H * q); }
        else place(g, W, H, pic, m);
        g.restore();
        if (t.layout === 'print' && f === s.frames - 1) hold.getContext('2d').drawImage(g.canvas, 0, 0);
        (t.fx || []).forEach(([name, on, k]) => { const e = effect(name); if (e.cover && (on === 'all' || s.drop && on === 'drop') && f / FPS < e.dur) over(g, W, H, name, k, f / FPS, e.dur); });
        (t.over || []).forEach(([name, k]) => over(g, W, H, name, k, F / FPS, plan.total / FPS));
        join.forEach(j => { const e = move(j.name), n = Math.min(e.dur * FPS, j.room), q = (F + 0.5 - j.cut) / n + 0.5; if (q > 0 && q < 1) cover(g, W, H, e, Object.assign({}, Effects.at(q * e.dur, e.dur), { p: q })); });
        if (f % 6 === 0) { say(`Editing shot ${i + 1} of ${plan.shots.length}`, F / plan.total); $('preview').getContext('2d').drawImage(g.canvas, 0, 0, $('preview').width, $('preview').height); }
      }, '', true);
    } finally { feed.return(); }
    files.push(file);
  }
  return files;
}

// ---------- words on screen ----------
async function text(info, words, preset, y, file, end, depth, shots) {
  personNote = '';
  const person = depth && await tryPerson(() => findPerson([{ n: end, args: (w, h) => ['-f', 'concat', '-safe', '0', '-i', joinList(shots), '-filter_complex', `[0:v]scale=${w}:${h},tpad=stop_mode=clone:stop=-1[p]`] }], info.W, info.H, end));
  if (person) y = behindHeight(person);
  const st = Object.assign({}, Styles.PRESETS.find(p => p.name === preset), { y }), caps = Captions.group(words, st.layout === 'one' ? 1 : st.max), r = Render.make(caps, st, info.W, info.H);
  const f0 = Math.floor(caps[0].start * FPS), f1 = Math.min(end, Math.ceil(caps[caps.length - 1].end * FPS)); let prev = null;
  const paint = person && drawBehind(r, depth, person, info.W, info.H);
  await writeClip(info, file, f0, f1, (g, f) => { if (paint) return paint(g, f / FPS + 1e-6, f); const ops = r.ops(f / FPS + 1e-6), sig = r.sig(ops); if (sig === prev) return false; r.draw(g, ops); prev = sig; }, 'Adding the text');
  return [file, f0 / FPS, (f1 - f0) / FPS];
}

// ---------- sound ----------
async function mix(plan, dir, start) {
  const len = plan.total / FPS, out = [], talk = plan.template.kind === 'Talking', wav = n => path.join(dir, n), end = ['-t', String(len), '-ar', '48000', '-ac', '2'];
  if (talk) {
    const ids = [...new Set(plan.shots.map(s => s.clip))]; // short fades hide the joins
    await run(tools.ffmpeg, ['-v', 'error', '-y', ...ids.flatMap(c => ['-i', clips[c].file]), '-filter_complex', plan.shots.map((s, i) => `[${ids.indexOf(s.clip)}:a:0]atrim=${s.at}:${s.at + s.span},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${s.span},afade=d=0.008,afade=t=out:st=${s.span - 0.008}:d=0.008[a${i}]`).join(';') + ';' + plan.shots.map((s, i) => `[a${i}]`).join('') + `concat=n=${plan.shots.length}:v=0:a=1,highpass=f=70,loudnorm=I=-16:TP=-2[o]`, '-map', '[o]', ...end, wav('Voice.wav')]); out.push(wav('Voice.wav'));
  }
  if (song) { await run(tools.ffmpeg, ['-v', 'error', '-y', '-ss', String(Math.max(0, start)), '-i', song, '-vn', '-af', `loudnorm=I=${talk ? -32 : -15}:TP=-2,afade=t=out:st=${Math.max(0, len - 1)}:d=1,apad`, ...end, wav('Music.wav')]); out.push(wav('Music.wav')); }
  const hits = plan.sounds.concat(plan.joins.map(j => ({ id: move(j.name).sound, at: j.cut / FPS }))).map(h => ({ s: soundOf(h.id), at: h.at })).filter(h => h.s && h.s.peak <= Math.max(h.at, 0.4) && h.s.peak < 2.1);
  if (hits.length) {
    const used = [...new Set(hits.map(h => h.s))], n = used.map(s => hits.filter(h => h.s === s).length), chain = used.map((s, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${n[i]}${Array.from({ length: n[i] }, (_, k) => `[s${i}_${k}]`).join('')}`), ends = [], seen = {};
    hits.forEach((h, i) => { const u = used.indexOf(h.s), k = seen[u] = (seen[u] || 0) + 1; chain.push(`[s${u}_${k - 1}]volume=${talk ? 0.22 : 0.4},adelay=${Math.max(0, Math.round((h.at - h.s.peak) * 1000))}:all=1[h${i}]`); ends.push(`[h${i}]`); });
    await run(tools.ffmpeg, ['-v', 'error', '-y', ...used.flatMap(s => ['-i', path.join(HERE, 'sounds', s.file)]), '-filter_complex', `${chain.join(';')};${ends.join('')}amix=inputs=${hits.length}:normalize=0,alimiter=limit=0.8,apad[o]`, '-map', '[o]', ...end, wav('Sounds.wav')]); out.push(wav('Sounds.wav'));
  }
  return out;
}
function joinList(shots) { const list = path.join(TMP, 'auto-list.txt'); fs.writeFileSync(list, shots.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n')); return list; }
async function finish(info, plan, dir, shots, texts, audio) {
  const list = joinList(shots), out = path.join(dir, 'Finished video.mp4'), n = texts.length + 1;
  const v = texts.map((t, i) => `[${i + 1}:v]setpts=PTS+${t[1]}/TB[t${i}];[v${i}][t${i}]overlay=eof_action=pass:format=yuv422p10[v${i + 1}]`), a = audio.map((_, i) => `[${n + i}:a]`).join('');
  await run(tools.ffmpeg, ['-v', 'error', '-y', '-progress', '-', '-f', 'concat', '-safe', '0', '-i', list, ...texts.flatMap(t => ['-i', t[0]]), ...audio.flatMap(f => ['-i', f]),
    '-filter_complex', ['[0:v]null[v0]', ...v, `[v${texts.length}]format=yuv420p[v]`, ...(a ? [`${a}amix=inputs=${audio.length}:normalize=0,alimiter=limit=0.89[a]`] : [])].join(';'), '-map', '[v]', ...(a ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '256k'] : []),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', '-t', String(plan.total / FPS), out], l => { if (l.startsWith('frame=')) say('Finishing the video', l.slice(6) / plan.total); });
  const small = path.join(TMP, `auto-${Date.now()}.webm`); // Adobe's panels cannot always play MP4
  await run(tools.ffmpeg, ['-v', 'error', '-y', '-i', out, '-vf', 'scale=-2:640', '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '2M', '-c:a', 'libopus', small]);
  return { out, small };
}

// ---------- the button ----------
let working = false;
async function make() {
  if (!clips.length) throw new Error('Add your clips or photos first.');
  const t = T[now], [app, project] = (await host('cpHome()')).split('\t').map(decodeURIComponent), [W, H] = $('shape').value.split('x').map(Number), info = { W, H, rate: '30/1', fps: FPS, project, app }, length = +$('length').value;
  if (t.kind === 'Photos' && clips.length < 3) throw new Error(`${t.name} needs at least 3 photos or clips.`);
  for (let i = 0; i < clips.length; i++) await study(clips[i], `Watching clip ${i + 1} of ${clips.length}`);
  let grid = { every: 0.5 }, plan, start = 0;
  if (song) { say('Finding the beat', null); grid = await readSong(); }
  if (t.kind === 'Talking') plan = Auto.talk(t, clips, await readWords(), { fps: FPS, length });
  else { plan = Auto.montage(t, clips, { fps: FPS, every: grid.every, length, turn }); if (song) start = Auto.songStart(grid, t.drop, length); }
  if (!plan.shots.length) throw new Error('No usable moments were found in these clips.');
  const name = stampName(t.name), dir = path.join(outFolder(info, 'Auto-edit'), name); fs.mkdirSync(dir);
  made = { plan, info, name, dir }; $('result').hidden = true; $('preview').hidden = false; $('preview').width = W / 3; $('preview').height = H / 3;
  const shots = await draw(info, plan, dir), texts = [], title = $('title').value.trim();
  if (t.kind === 'Talking') texts.push(await text(info, plan.shots.flatMap(s => s.words), t.caps, 0.7, path.join(dir, 'Captions.mov'), plan.total, $('depth').value, shots));
  if (title) { const w = title.split(/\s+/); texts.push(await text(info, w.map((x, i) => ({ t: x, s: 0.15 + i * 0.28, e: 0.15 + (i + 1) * 0.28 + (i === w.length - 1 ? 1.4 : 0) })), t.title || 'Poster', t.kind === 'Talking' ? 0.22 : 0.72, path.join(dir, 'Title.mov'), plan.total)); }
  say('Mixing the sound', null);
  const audio = await mix(plan, dir, start), done = await finish(info, plan, dir, shots, texts, audio);
  Object.assign(made, { shots, texts, audio, video: done.out });
  $('result').src = 'file:///' + done.small.replace(/\\/g, '/'); $('result').hidden = false; $('preview').hidden = true;
  $('add').hidden = $('again').hidden = false;
  say(`Done: ${shots.length} shots, ${(plan.total / FPS).toFixed(1)} seconds. Watch it, then put it on the timeline.` + (song || t.kind === 'Talking' ? '' : ' There is no music yet, so add a song here or a trending sound when you post.') + (t.kind === 'Talking' ? scriptNote + personNote : ''));
  $('result').play().catch(() => {});
}
const press = fresh => busy(async () => { working = true; if (fresh) turn++; else turn = 0; $('add').hidden = $('again').hidden = true; try { await make(); } catch (e) { made = null; throw e; } finally { working = false; } });
$('make').onclick = () => press(false); $('again').onclick = () => press(true);
$('add').onclick = () => busy(async () => {
  say('Building the timeline', null);
  const { plan, info } = made, json = path.join(TMP, 'auto.json');
  fs.writeFileSync(json, JSON.stringify({ name: made.name, W: info.W, H: info.H, fps: FPS, length: plan.total / FPS, shots: made.shots, starts: plan.shots.map(s => s.from / FPS), over: made.texts, audio: made.audio }));
  await host(`cpBuild(${JSON.stringify(json)})`);
  say(`"${made.name}" is a new ${info.app === 'AEFT' ? 'composition' : 'sequence'}, with every shot, text and sound on its own.`);
});
const tiles = wall(T.map(t => t.name), demo, i => choose(i));
filter($('cats'), new Set(T.map(t => t.kind)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && T[i].kind !== n; }));
$('script').value = localStorage.getItem('script') || ''; $('script').oninput = () => localStorage.setItem('script', $('script').value);
listClips(); choose(0); Render.loadFonts(); requestAnimationFrame(frame);
