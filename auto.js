const T = Auto.TEMPLATES;
let now = 0, turn = 0;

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
async function readSong() {
  const parts = [], rate = 11025;
  await pipe(['-t', '240', '-i', song, '-vn', '-ac', '1', '-ar', rate, '-c:a', 'pcm_f32le'], d => parts.push(d), 'f32le');
  const b = Buffer.concat(parts); return Auto.beat(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))), rate);
}
// ---------- words on screen ----------
async function text(info, words, preset, y, file, end, depth, shots) {
  personNote = '';
  const person = depth && await tryPerson(() => findPerson([{ n: end, args: (w, h) => ['-f', 'concat', '-safe', '0', '-i', joinList(shots), '-filter_complex', `[0:v]scale=${w}:${h},tpad=stop_mode=clone:stop=-1[p]`] }], info.W, info.H, end));
  if (person) y = behindHeight(person);
  const st = Object.assign({}, Styles.PRESETS.find(p => p.name === preset), { y }), caps = Director.dress(Captions.group(words, st.layout === 'one' ? 1 : st.max)), r = Render.make(caps, st, info.W, info.H);
  const f0 = Math.floor(caps[0].start * FPS), f1 = Math.min(end, Math.ceil(caps[caps.length - 1].end * FPS)); let prev = null;
  const paint = person && drawBehind(r, depth, person, info.W, info.H);
  await writeClip(info, file, f0, f1, (g, f) => { if (paint) return paint(g, f / FPS + 1e-6, f); const ops = r.ops(f / FPS + 1e-6), sig = r.sig(ops); if (sig === prev) return false; r.draw(g, ops); prev = sig; }, 'Adding the text');
  return [file, f0 / FPS, (f1 - f0) / FPS];
}

// ---------- the button ----------
let working = false;
async function make() {
  if (!clips.length) throw new Error('Add your clips or photos first.');
  const t = T[now], [app, project] = (await host('cpHome()')).split('\t').map(decodeURIComponent), [W, H] = $('shape').value.split('x').map(Number), info = { W, H, rate: '30/1', fps: FPS, project, app }, length = +$('length').value;
  if (t.kind === 'Photos' && clips.length < 3) throw new Error(`${t.name} needs at least 3 photos or clips.`);
  for (let i = 0; i < clips.length; i++) await study(clips[i], `Watching clip ${i + 1} of ${clips.length}`);
  let grid = { every: 0.5 }, plan, words, start = 0;
  if (song) { say('Finding the beat', null); grid = await readSong(); }
  if (t.kind === 'Talking') plan = Auto.talk(t, clips, words = await readWords(), { fps: FPS, length, keep: $('pauses').value === 'keep' });
  else { plan = Auto.montage(t, clips, { fps: FPS, every: grid.every, length, turn }); if (song) start = Auto.songStart(grid, t.drop, length); }
  if (!plan.shots.length) throw new Error('No usable moments were found in these clips.');
  const name = stampName(t.name), dir = path.join(outFolder(info, 'Auto-edit'), name); fs.mkdirSync(dir);
  made = { plan, info, name, dir }; $('result').hidden = true; $('preview').hidden = false; $('preview').width = W / 3; $('preview').height = H / 3;
  const shots = await draw(info, plan, dir), texts = [], title = $('title').value.trim();
  if (t.kind === 'Talking') texts.push(await text(info, plan.shots.flatMap(s => s.words), t.caps, 0.7, path.join(dir, 'Captions.mov'), plan.total, $('depth').value, shots));
  if (title) { const w = title.split(/\s+/); texts.push(await text(info, w.map((x, i) => ({ t: x, s: 0.15 + i * 0.28, e: 0.15 + (i + 1) * 0.28 + (i === w.length - 1 ? 1.4 : 0) })), t.title || 'Poster', t.kind === 'Talking' ? 0.22 : 0.72, path.join(dir, 'Title.mov'), plan.total)); }
  say('Mixing the sound', null);
  const audio = await mix(plan, dir, start), done = await finish(info, plan, dir, shots, texts.map(t => [t]), audio);
  Object.assign(made, { shots, texts, audio, video: done.out });
  $('result').src = 'file:///' + done.small.replace(/\\/g, '/'); $('result').hidden = false; $('preview').hidden = true;
  $('add').hidden = $('again').hidden = false;
  say(`Done: ${shots.length} shots, ${(plan.total / FPS).toFixed(1)} seconds. Watch it, then put it on the timeline.` + (song || t.kind === 'Talking' ? '' : ' There is no music yet, so add a song here or a trending sound when you post.') + (t.kind === 'Talking' ? (plan.total / FPS < length ? whole(words, plan.total / FPS) : ` It stops at ${length} seconds because of Length. Pick Whole talk to have all of it.`) + scriptNote + personNote : ''));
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
