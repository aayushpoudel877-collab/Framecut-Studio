const isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT', { execFile } = require('child_process');
const AUDIO = /\.(wav|mp3|ogg|flac|m4a|aac|aiff?|wma)$/i, OPENS = /\.(wav|mp3|m4a|aac|aiff?)$/i; // what the Adobe apps can open themselves
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, titled = s => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- what a sound looks like ----------
// Read beside other work, so it does not go through run(), which Cancel stops
const decode = file => new Promise((ok, no) => execFile(tools.ffmpeg, ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { windowsHide: true, encoding: 'buffer', maxBuffer: 1 << 28 }, (e, out) => e ? no(new Error('This sound could not be read.')) : ok(new Int16Array(out.buffer, out.byteOffset, out.length >> 1))));
// Its outline in 60 steps, length, loudest moment in seconds, and highest point from 0 to 1
async function measure(s) {
  if (s.bars) return s;
  const x = await decode(s.file), bars = new Float32Array(60), hop = 160; let top = 1, most = -1, at = 0;
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]), k = Math.floor(i * 60 / x.length); if (v > bars[k]) bars[k] = v; if (v > top) top = v; }
  for (let i = 0; i < x.length; i += hop) { let e = 0; for (let j = i; j < Math.min(i + hop, x.length); j++) e += x[j] * x[j]; if (e > most) { most = e; at = i; } }
  if (s.peak === undefined) Object.assign(s, { length: x.length / 8000, peak: (at + hop / 2) / 8000 });
  return Object.assign(s, { bars: bars.map(v => v / top), top: top / 32768 });
}

// ---------- the sounds ----------
// Every row: { name, words, cat, file, length, peak }. Ones from the internet or the sound maker also have by, licence, credit, link and get(), which brings the file.
const OURS = Object.keys(KINDS).flatMap(k => SOUNDS.filter(s => s.cat === k)).map(s => ({ name: s.name, words: [s.hint, s.words, KINDS[s.cat]].join(' '), cat: s.cat, file: path.join(HERE, 'sounds', s.file), length: s.length, peak: s.peak }));
let mine = [], found = [], kind = 'All', most = 100;
const places = () => { try { return JSON.parse(localStorage.getItem('sound places')) || []; } catch (e) { return []; } };
function readPlaces() { // your own folders are read where they are; nothing is copied
  mine = []; const seen = new Set();
  const take = (file, dir) => { if (!AUDIO.test(file) || seen.has(file) || mine.length >= 5000) return; seen.add(file); const name = path.basename(file).replace(AUDIO, '').replace(/[_-]+/g, ' '), words = path.relative(dir, path.dirname(file)); mine.push({ name, words, file, mine: true, cat: Object.keys(KINDS).find(k => `${name} ${words}`.toLowerCase().includes(k)) }); };
  const walk = (dir, top, deep) => { let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; } list.forEach(f => { const p = path.join(dir, f.name); if (f.isDirectory()) { if (deep) walk(p, top, deep - 1); } else take(p, top); }); };
  places().forEach(p => { try { if (fs.statSync(p).isDirectory()) walk(p, path.dirname(p), 6); else take(p, path.dirname(p)); } catch (e) { /* moved or unplugged */ } });
}
function keepPlaces(list) { localStorage.setItem('sound places', JSON.stringify([...new Set(list)])); readPlaces(); kind = mine.length ? 'Yours' : 'All'; drawKinds(); drawList(); }
$('folder').onclick = () => busy(async () => { const dir = decodeURIComponent(await host('cpFolderPick("Choose a folder with sounds")')); if (!dir) return; keepPlaces([...places(), dir]); say(mine.length ? `${mine.length} of your sounds are in the list.` : 'No sounds found in that folder.'); });
$('file').onclick = () => busy(async () => { const got = await ask('Choose sounds', 'Sounds:*.wav;*.mp3;*.m4a;*.aac;*.aif;*.aiff;*.ogg;*.flac', true); if (got.length) keepPlaces([...places(), ...got]); });

function drawKinds() {
  const box = $('kinds'), fav = listed('Favourites'); box.textContent = '';
  ['All', ...(found.length ? ['Found'] : []), ...(mine.length ? ['Yours'] : []), ...(fav.length ? ['Favourites'] : []), ...Object.values(KINDS)].forEach(k => box.append(el('button', { textContent: k, ariaPressed: String(k === kind), onclick: () => { kind = k; most = 100; drawKinds(); drawList(); } })));
  $('folders').querySelectorAll('span').forEach(e => e.remove());
  if (kind === 'Yours') places().forEach(p => $('folders').append(el('span', { className: 'tag', title: p }, path.basename(p), el('button', { textContent: 'Remove', ariaLabel: 'Remove ' + path.basename(p) + ' from the list', onclick: () => keepPlaces(places().filter(x => x !== p)) }))));
}
const shown = () => {
  const q = $('words-s').value.trim().toLowerCase().split(/\s+/).filter(Boolean), fav = listed('Favourites');
  return [...found, ...mine, ...OURS].filter(s => (found.includes(s) || q.every(w => `${s.name} ${s.words}`.toLowerCase().includes(w))) && (kind === 'All' || kind === 'Found' && found.includes(s) || kind === 'Yours' && s.mine || kind === 'Favourites' && fav.includes(s.name) || KINDS[s.cat] === kind));
};
const waiting = []; let working = 0;
const eye = new IntersectionObserver(list => { list.forEach(e => { if (e.isIntersecting) { waiting.push(e.target); eye.unobserve(e.target); } }); next(); });
function next() { // two at a time, and only rows that can be seen
  while (working < 2 && waiting.length) {
    const cv = waiting.pop(); if (!cv.isConnected || !cv.sound.file) continue;
    working++; measure(cv.sound).then(() => { wave(cv, 0); cv.closest('.sound').querySelector('.long').textContent = seconds(cv.sound); }, () => { cv.closest('.sound').querySelector('.long').textContent = 'cannot be read'; }).then(() => { working--; next(); });
  }
}
const seconds = s => s.length === undefined ? '' : s.length < 60 ? s.length.toFixed(s.length < 10 ? 2 : 1) + ' s' : clock(s.length);
function wave(cv, part) {
  const g = cv.getContext('2d'), { width: W, height: H } = cv, b = cv.sound.bars; g.clearRect(0, 0, W, H); if (!b) return;
  for (let i = 0; i < 60; i++) { const h = Math.max(2, b[i] * H); g.fillStyle = i / 60 < part ? '#4aa3ff' : '#8f8f8f'; g.fillRect(i * W / 60, (H - h) / 2, W / 60 - 1, h); }
}
function soundRow(s) {
  const cv = el('canvas', { width: 180, height: 44, sound: s }), fav = listed('Favourites').includes(s.name), star = el('button', { className: 'star', textContent: fav ? '★' : '☆', title: 'Keep this one in Favourites', ariaLabel: `Favourite: ${s.name}`, ariaPressed: String(fav) });
  star.onclick = () => { const f = listed('Favourites'), on = f.includes(s.name), now = on ? f.filter(x => x !== s.name) : [...f, s.name]; enlist('Favourites', now); star.textContent = on ? '☆' : '★'; star.setAttribute('aria-pressed', !on); if (!f.length || !now.length) drawKinds(); };
  const about = [s.by && `by ${s.by}`, s.licence, s.credit && 'credit needed', s.hint].filter(Boolean).join(', '), name = el('span', { className: 'name' }, s.name); if (about) name.append(el('small', { textContent: about }));
  eye.observe(cv);
  return el('div', { className: 'sound' }, el('button', { textContent: 'Play', ariaLabel: 'Play ' + s.name, onclick: e => playRow(s, e.target, cv) }), cv, name, el('span', { className: 'long', textContent: seconds(s) }), star, el('button', { textContent: 'Add', ariaLabel: `Add ${s.name} at the playhead`, onclick: () => busy(() => addSound(s)) }));
}
function drawList() {
  const all = shown(), q = $('words-s').value.trim(); eye.disconnect(); waiting.length = 0; $('list').replaceChildren(...all.slice(0, most).map(soundRow)); $('more').hidden = all.length <= most;
  $('none').hidden = all.length > 0; $('none').textContent = q ? `Nothing here is called "${q}". Search online, or press Make this sound. Both work best with English words.` : 'Nothing here yet.';
}
$('more').onclick = () => { most += 100; drawList(); };
$('words-s').oninput = () => { if (kind !== 'Yours') kind = 'All'; most = 100; drawKinds(); drawList(); };

// ---------- hearing them ----------
let button = null;
const web = file => 'file:///' + encodeURI(file.replace(/\\/g, '/')).replace(/[#?]/g, encodeURIComponent);
async function playRow(s, b, cv) {
  const same = button === b; if (player) player.pause(); if (button) button.textContent = 'Play'; button = null; if (same) return;
  const start = file => new Promise((ok, no) => {
    player = new Audio(web(file)); const now = player; now.volume = Math.min(1, 10 ** ($('volume').value / 20)); now.onerror = no; now.onended = () => { if (button === b) { b.textContent = 'Play'; button = null; } if (cv) wave(cv, 0); };
    now.play().then(ok, no); (function step() { if (cv && button === b && player === now) { wave(cv, now.currentTime / (now.duration || 1)); requestAnimationFrame(step); } else if (cv) wave(cv, 0); })();
  });
  button = b; b.textContent = 'Stop';
  try {
    if (!s.file) { b.textContent = 'Wait'; await s.get(); await measure(s); if (cv && cv.isConnected) cv.closest('.sound').querySelector('.long').textContent = seconds(s); if (button !== b) return b.textContent = 'Play'; b.textContent = 'Stop'; }
    await start(s.file).catch(async () => { const wav = path.join(TMP, `heard-${Date.now()}.wav`); await new Promise((ok, no) => execFile(tools.ffmpeg, ['-v', 'error', '-nostdin', '-y', '-i', s.file, '-map', '0:a:0', '-c:a', 'pcm_s16le', wav], { windowsHide: true }, e => e ? no(e) : ok())); await start(wav); }); // older panels cannot play MP3 and AAC themselves
  } catch (e) { if (button === b) button = null; b.textContent = 'Play'; say(e.message || 'This sound could not be played.', undefined, true); }
}
const loud = () => +$('volume').value;
$('volume').oninput = () => { $('db').textContent = `${loud() > 0 ? '+' : ''}${loud()} dB`; if (player) player.volume = Math.min(1, 10 ** (loud() / 20)); };

// ---------- on the timeline ----------
const FOLDER = 'Sounds and photos', first = () => isAE ? 0 : +$('track').value;
function credit(dir, line) { const file = path.join(dir, 'Credits.txt'), had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'Put these lines in the description of your video.\r\n\r\n'; if (!had.includes(line)) fs.writeFileSync(file, had + line + '\r\n'); }
// A sound that came from the internet or the sound maker, or that the Adobe apps cannot open, is saved beside the project as a WAV
async function settle(s, info) {
  if (!s.file) { say('Getting the sound', null); await s.get(); } await measure(s);
  if (!s.get && OPENS.test(s.file)) return s.file;
  if (s.kept && path.dirname(s.kept) === outFolder(info, FOLDER) && fs.existsSync(s.kept)) return s.kept;
  const file = fresh(outFolder(info, FOLDER), s.name, '.wav'), up = s.get ? -3 - 20 * Math.log10(s.top || 1) : 0; // found ones are brought to the same level as the plugin's own
  await run(tools.ffmpeg, ['-v', 'error', '-nostdin', '-y', '-i', s.file, '-map', '0:a:0', '-af', `volume=${Math.min(30, up).toFixed(1)}dB,alimiter=limit=0.95:level=0`, '-ar', '48000', '-c:a', 'pcm_s16le', file]);
  if (s.credit) credit(path.dirname(file), s.credit); return s.kept = file;
}
async function addSound(s) {
  const info = await readTimeline(), file = await settle(s, info), at = await startAt();
  await files([[file, Math.max(0, at - ($('line').value === 'peak' ? s.peak : 0)), s.length, 'audio', loud(), first()]]);
  say(`${s.name} added at the playhead.` + (s.credit ? ` It needs a credit: the line is in Credits.txt, in the "${FOLDER}" folder beside your project.` : ''));
}

// ---------- from the internet ----------
const TOO_BIG = 6e7, ending = url => (/\.(mp3|wav|ogg|oga|opus|flac|m4a|aiff?|jpe?g|png|webp|tiff?|gif)$/i.exec(new URL(url).pathname) || ['.bin'])[0].toLowerCase();
const fetched = (item, what) => async () => { const file = path.join(TMP, `${what}-${Date.now()}${ending(item.url)}`); fs.writeFileSync(file, await Online.get(item.url, TOO_BIG)); return item.file = file; };
$('find').onsubmit = e => {
  e.preventDefault(); const q = $('words-s').value.trim(); if (!q) return $('words-s').focus();
  busy(async () => {
    say('Searching', null); const got = await Online.search('sounds', q, false);
    found = [...got.map(x => { const s = Object.assign({}, x, { words: '', length: x.length || undefined }); s.get = fetched(s, 'sound'); return s; }), ...found.filter(s => !s.url)]; kind = 'All'; drawKinds(); drawList(); $('sounds').scrollTop = 0;
    say(got.length ? `${got.length} free sounds found, at the top of the list.` : `No free sound found for "${q}". Try other English words, or press Make this sound.`);
  });
};
// Earshot, a free sound maker that runs on this PC. The version is fixed, so it stays the one that was checked.
const EARSHOT = 'earshot @ https://github.com/Leonxlnx/earshot/archive/613c86743cc912c1dbbbf7a8c54ac472184b5b05.zip';
$('make').onclick = () => {
  const q = $('words-s').value.trim(); if (!q) { say('Type what it should sound like, in English, for example "old door creaks".'); return $('words-s').focus(); }
  busy(async () => {
    const dir = fs.mkdtempSync(path.join(TMP, 'made-')), lines = []; say(localStorage.getItem('sound maker') ? 'Making three takes' : 'Getting the sound maker. This is needed only once', null);
    try { await run(tools.uv, ['run', '-q', '--no-project', '--python', '3.11', '--with', EARSHOT, 'earshot', 'make', q.replace(/^-+/, ''), '-o', path.join(dir, 'take.wav'), '--n', '3', '--json'], l => lines.push(l)); } catch (e) { if (stopped) throw e; throw new Error(/resolve|download|connect|dns|network/i.test(e.message) ? 'The sound maker could not be downloaded. Check your internet connection, then try again.' : `No sound could be made for "${q}". Try simpler English words, for example "paper tear" or "deep boom".`); }
    localStorage.setItem('sound maker', '1');
    const d = JSON.parse(lines.join('\n')), what = titled(d.sound.replace('/', ', ').replace(/_/g, ' ')), guess = /pick is a guess/.test(d.summary);
    found = [...d.takes.map((t, i) => { const file = path.isAbsolute(t.file) ? t.file : path.join(dir, path.basename(t.file)); return { name: `${guess ? what : titled(q)}, take ${i + 1}`, words: q, hint: 'made on this PC, free to use', file, get: async () => file }; }), ...found.filter(s => !s.url)].slice(0, 30);
    kind = 'All'; drawKinds(); drawList(); $('sounds').scrollTop = 0;
    say(guess ? `The sound maker does not know "${q}". These are the nearest it has: ${what.toLowerCase()}.` : `Three takes made, at the top of the list. They are free to use in any video.`);
  });
};

// ---------- auto sounds ----------
let heard = null, plan = []; // heard: what was found on the timeline
const PICTURE = /\.(png|jpe?g|bmp|webp|tiff?|gif|psd|svg)$/i, menuOf = document.createElement('select'); soundMenu(menuOf);
Object.keys(Foley.KITS).forEach(k => $('feel').add(new Option(k)));
// Small grey pictures of a clip, as fast as ffmpeg can read them, and how much each one changed
async function watch(c, info, part) {
  const W = 64, H = 36, size = W * H, last = [], near = [], far = [], buf = Buffer.alloc(size), back = Math.max(2, Math.round(info.fps / 10)), n = Math.round((c.end - c.start) * info.fps); let fill = 0;
  const differ = (a, b) => { let d = 0; for (let i = 0; i < size; i++) d += Math.abs(a[i] - b[i]); return d / size; };
  await pipe(['-ss', c.from.toFixed(3), '-t', ((c.end - c.start) * c.speed).toFixed(3), '-i', c.file, '-an', '-vf', `setpts=PTS/${c.speed},fps=${info.rate},scale=${W}:${H}`, '-pix_fmt', 'gray'], d => {
    for (let k = 0; k < d.length;) { const m = Math.min(size - fill, d.length - k); d.copy(buf, fill, k, k + m); fill += m; k += m; if (fill < size) continue; fill = 0; const now = Uint8Array.from(buf); near.push(last.length ? differ(now, last[last.length - 1]) : 0); far.push(last.length >= back ? differ(now, last[last.length - back]) : 0); last.push(now); if (last.length > back) last.shift(); if (near.length % 60 === 0) part(near.length / n); }
  });
  return Foley.scan(near, far, info.fps);
}
async function findMoments() {
  say('Reading the timeline', null); const info = await readTimeline(), frame = 1 / info.fps;
  const items = (await host('cpItems()')).split('\n').filter(Boolean).map(l => { const r = l.split('\t'); return { kind: r[0], track: +r[1], start: +r[2], end: +r[3], from: +r[4], speed: +r[5], file: decodeURIComponent(r[6]), name: decodeURIComponent(r[7]) }; });
  const seen = items.filter(i => i.kind === 'v'); if (!seen.length) throw new Error('There is nothing on the timeline yet.');
  const moments = [], busyAt = [], base = [];
  items.filter(i => i.kind === 'a').forEach(i => { const s = path.dirname(i.file) === path.join(HERE, 'sounds') && soundOf(path.basename(i.file)); if (s) busyAt.push(i.start + s.peak - i.from); else if (path.basename(path.dirname(i.file)) === FOLDER) busyAt.push(i.start); });
  seen.forEach(c => {
    let own = null; if (/\.mov$/i.test(c.file)) try { own = JSON.parse(fs.readFileSync(beside(c.file), 'utf8')); } catch (e) { /* footage */ }
    const under = seen.some(o => o.track < c.track && o.start < c.start - frame && o.end > c.start + frame);
    if (!own && c.file && !PICTURE.test(c.file)) base.push(c);
    if (c.start < 0.05 || own && (own.tool === 'main' || own.tool === 'grade')) return;
    const name = own ? own.state.name : (c.name || path.basename(c.file)).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/ \d{4}-\d\d-\d\d \d\d-\d\d-\d\d$/, '');
    const id = own && own.state.controls && own.state.controls.sound;
    if (own && own.tool === 'fx') moments.push({ t: c.start + own.length / 2, kind: 'cut', why: name, id }); else moments.push({ t: c.start, kind: under ? 'appear' : 'cut', why: under ? `${name} comes in` : 'Cut', id });
  });
  let notRead = 0; for (let i = 0; i < base.length; i++) {
    const c = base[i]; if (base.some((o, k) => k < i && o.file === c.file && Math.abs(o.from - c.from) < frame && Math.abs(o.start - c.start) < frame)) continue;
    say('Watching your clips', i / base.length);
    try { const r = await watch(c, info, p => say('Watching your clips', (i + Math.min(1, p)) / base.length)); r.cuts.forEach(f => moments.push({ t: c.start + f * frame, kind: 'cut', why: 'Cut inside the clip' })); r.moves.forEach(f => moments.push({ t: c.start + f * frame, kind: 'move', why: 'Fast movement' })); } catch (e) { if (stopped) throw e; notRead++; }
  }
  let voice = [], level = 0; if (info.clips.length) {
    say('Listening for the voice', null); const wav = path.join(TMP, 'voice.wav');
    try { await run(tools.ffmpeg, mixArgs(info, wav)); const x = await decode(wav), s = Float32Array.from(x, v => v / 32768); voice = Script.voiced(s, 8000); level = Foley.level(s, 8000, voice); } catch (e) { if (stopped) throw e; }
  }
  heard = { moments, busy: busyAt, voice, level, notRead }; arrange();
}
function arrange() {
  if (!heard) return; plan = Foley.place(heard.moments, SOUNDS, Object.assign({ feel: $('feel').value, amount: $('amount').value, duck: $('duck').checked }, heard)).map(p => Object.assign(p, { on: true }));
  $('how').hidden = plan.length > 0; if (!plan.length) $('how').textContent = heard.moments.some(m => m.kind !== 'move') ? 'Every moment found has a sound already.' : heard.moments.length ? 'No cuts or text found, only fast movement. Choose Many to use it.' : 'No cuts, text or fast movement found on this timeline.';
  $('moments').replaceChildren(...plan.map(momentRow)); count();
}
const count = () => { const n = plan.filter(p => p.on).length; $('add-auto').disabled = !n; $('add-auto').textContent = n === 1 ? 'Add 1 sound' : `Add ${n || 'the'} sounds`; };
function momentRow(p) {
  const menu = el('select', { ariaLabel: `Sound at ${clock(p.t)}` }), fill = () => { if (menu.options.length > 1) return; const v = menu.value; menu.replaceChildren(...[...menuOf.children].slice(1).map(o => o.cloneNode(true))); menu.value = v; };
  menu.add(new Option(p.sound.name, p.sound.file)); menu.onfocus = menu.onmousedown = fill; // hundreds of names each, so only when it is opened
  menu.onchange = () => { const s = soundOf(menu.value); Object.assign(p, { db: p.db - Foley.LOUD[p.sound.cat] + Foley.LOUD[s.cat], sound: s, at: Math.max(0, p.t - s.peak) }); };
  return el('div', { className: 'sound' }, el('input', { type: 'checkbox', checked: true, ariaLabel: `Use the sound at ${clock(p.t)}`, onchange: e => { p.on = e.target.checked; count(); } }), el('button', { textContent: clock(p.t), title: 'Move the playhead here', onclick: () => busy(() => host(`cpGo(${p.t})`)) }), el('span', { className: 'name', textContent: p.why }), menu, el('button', { textContent: 'Play', ariaLabel: 'Play this sound', onclick: e => playRow({ file: path.join(HERE, 'sounds', p.sound.file) }, e.target) }));
}
['feel', 'amount', 'duck'].forEach(i => { $(i).onchange = arrange; });
$('look').onclick = () => busy(async () => { await findMoments(); say(plan.length ? `${plan.length === 1 ? '1 moment' : plan.length + ' moments'} found. Untick what you do not want, then add them.` + ($('amount').value !== 'Many' && heard.moments.some(m => m.kind === 'move') ? ' For fast movement too, choose Many.' : '') + (heard.notRead ? ` ${heard.notRead} clips could not be read.` : '') : ''); }).then(count);
$('add-auto').onclick = () => busy(async () => {
  const on = plan.filter(p => p.on); say('Placing the sounds', null);
  await files(on.map(p => [path.join(HERE, 'sounds', p.sound.file), p.at, p.sound.length, 'audio', p.db, first()]));
  heard = null; plan = []; $('moments').textContent = ''; $('how').hidden = false; $('how').textContent = 'Press Find the moments again after you change your timeline. Moments that have a sound are left alone.';
  say(`${on.length === 1 ? '1 sound' : on.length + ' sounds'} added, each with its loudest point on the moment. Listen once, and lower or delete what is too much.`);
}).then(count);

// ---------- photos ----------
let photo = null;
$('seek').onsubmit = e => {
  e.preventDefault(); const q = $('words-p').value.trim(); if (!q) return $('words-p').focus();
  busy(async () => {
    say('Searching', null); photo = null; const got = await Online.search('photos', q, $('licence').value === 'free', $('form').value);
    $('shots').replaceChildren(...got.map(x => { const pic = el('img', { src: x.thumb, alt: '', loading: 'lazy' }), b = el('button', { ariaPressed: 'false', title: x.name }, pic, el('span', { textContent: x.name }), el('small', { textContent: `by ${x.by}, ${x.licence}${x.credit ? ', credit needed' : ''}` })); pic.onerror = () => { b.hidden = true; }; b.onclick = () => { $('shots').querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); photo = x; $('add-photo').disabled = false; }; b.ondblclick = () => $('add-photo').click(); return b; }));
    $('about').hidden = got.length > 0; if (!got.length) $('about').textContent = `No free photo found for "${q}". Try fewer or other English words, another shape, or allow photos that need a credit.`; $('photos').scrollTop = 0; say('');
  }).then(() => { $('add-photo').disabled = !photo; });
};
$('add-photo').onclick = () => busy(async () => {
  const x = photo, info = await readTimeline(), at = await startAt(), secs = Math.max(0.5, Math.min(60, +$('seconds').value || 4)), fit = $('fit').value, { W, H } = info;
  if (!x.file || !fs.existsSync(x.file)) { say('Getting the photo', null); const file = path.join(TMP, `photo-${Date.now()}${ending(x.url)}`); fs.writeFileSync(file, await Online.get(x.url, TOO_BIG, 5, p => say('Getting the photo', p))); x.file = file; }
  const { clear } = await facts(x.file), out = fresh(outFolder(info, FOLDER), x.name, clear ? '.png' : '.jpg'), [w, h] = fit === 'small' ? [W * 0.8, H * 0.5].map(Math.round) : [W, H];
  await run(tools.ffmpeg, ['-v', 'error', '-nostdin', '-y', '-i', x.file, '-frames:v', '1', '-vf', fit === 'fill' ? `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}` : `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos`, '-q:v', '2', out]); // made to the size of the frame, so it sits right whatever the app's scaling setting is
  if (x.credit) credit(path.dirname(out), x.credit);
  await files([[out, at, secs, 'video', 0, 0, 100]]);
  say(`${x.name} added at the playhead.` + (x.credit ? ` It needs a credit: the line is in Credits.txt, in the "${FOLDER}" folder beside your project.` : ''));
});

// ---------- tabs ----------
const TABS = ['sounds', 'auto', 'photos'];
function tab(name, focus) {
  TABS.forEach(n => { const on = n === name, b = $('tab-' + n); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(n).hidden = !on; if (on && focus) b.focus(); });
  document.querySelectorAll('footer > *').forEach(e => { e.hidden = !e.classList.contains('on-' + name) || isAE && e.id === 'tracks'; });
}
TABS.forEach((n, i) => { $('tab-' + n).onclick = () => tab(n); $('tab-' + n).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) tab(TABS[(i + d + TABS.length) % TABS.length], true); }; });
readPlaces(); drawKinds(); drawList(); tab('sounds'); count();
