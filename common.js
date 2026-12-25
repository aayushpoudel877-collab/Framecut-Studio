// Shared by all panels: talking to the app, running tools, writing see-through clips.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const $ = id => document.getElementById(id);
const HERE = path.dirname(decodeURIComponent(location.pathname).replace(/^\/([A-Za-z]:)/, '$1'));
const TMP = path.join(os.tmpdir(), 'caption-panel');
fs.mkdirSync(TMP, { recursive: true });

// install.ps1 writes where it found the tools, because the Adobe apps may not see a new PATH yet
let tools = { ffmpeg: 'ffmpeg', uv: 'uv' };
try { tools = Object.assign(tools, JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8').replace(/^\uFEFF/, ''))); } catch (e) { /* not installed by the installer: use PATH */ }

// ---------- talking to the app ----------
function host(call) {
  return new Promise((ok, no) => window.__adobe_cep__.evalScript(call, r => {
    r = String(r);
    if (r.startsWith('OK\n')) ok(r.slice(3));
    else if (r.startsWith('ERR\n')) no(new Error(decodeURIComponent(r.slice(4))));
    else no(new Error('The app did not answer. Close any open dialog in it, then reopen this panel.'));
  }));
}
// Data too long or too odd for a call goes through a file. Returns its name, ready to stand in the call.
function sendJson(name, data) {
  const file = path.join(TMP, name + '.json');
  fs.writeFileSync(file, JSON.stringify(data));
  return JSON.stringify(file);
}
async function readTimeline() {
  const [h, ...clips] = (await host('cpInfo()')).split('\n').map(l => l.split('\t').map(decodeURIComponent));
  return {
    app: h[0], W: +h[1], H: +h[2], rate: h[3] + '/' + h[4], fps: h[3] / h[4], length: +h[5], project: h[6], name: h[7], skipped: +h[8],
    clips: clips.map(c => ({ file: c[0], start: +c[1], end: +c[2], from: +c[3], speed: +c[4] })).filter(c => path.dirname(c.file) !== path.join(HERE, 'sounds')), // not our own effects
  };
}

// ---------- running tools ----------
let job = null, stopped = false;
function run(cmd, args, onLine, cwd) {
  return new Promise((ok, no) => {
    const p = job = spawn(cmd, args, { windowsHide: true, cwd });
    let err = '', buf = '';
    p.stdout.on('data', d => { buf += d; const l = buf.split(/\r?\n/); buf = l.pop(); if (onLine) l.forEach(onLine); });
    p.stderr.on('data', d => { err = (err + d).slice(-4000); });
    p.on('error', e => no(new Error(e.code === 'ENOENT' ? `${cmd} was not found. Run Install.bat again.` : e.message)));
    p.on('close', code => { job = null; code === 0 ? ok() : no(new Error(stopped ? 'Cancelled.' : err.trim().split('\n').slice(-3).join(' ') || `${cmd} stopped with code ${code}`)); });
  });
}
function stop() {
  stopped = true;
  if (job) spawn('taskkill', ['/pid', job.pid, '/T', '/F'], { windowsHide: true }); // uv starts Python as a child; stop both
}
let saying = '', since = 0;
function say(text, part, bad) {
  if (text !== saying) { saying = text; since = Date.now(); }
  const left = part > 0.02 ? (Date.now() - since) / 1000 / part * (1 - part) : 0;
  $('status').hidden = !text;
  $('status').className = bad ? 'bad' : '';
  $('status').firstElementChild.textContent = (text || '') + (left > 15 ? `, about ${left < 95 ? Math.ceil(left / 10) * 10 + ' seconds' : Math.round(left / 60) + ' minutes'} left` : '');
  const bar = $('status').querySelector('progress');
  bar.hidden = part === undefined;
  if (part === null) bar.removeAttribute('value'); else if (part !== undefined) bar.value = part;
  $('cancel').textContent = part === undefined ? 'Close' : 'Cancel';
}
// When the graphics program is restarted, everything drawn so far is lost and later frames come out empty, without an error. card says when that happens.
const card = document.createElement('canvas').getContext('webgl'); let resets = 0;
if (card) { card.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); resets++; }); }
const cardGone = () => { if (!card) return false; const px = new Uint8Array([9, 9, 9, 9]); card.readPixels(0, 0, 1, 1, card.RGBA, card.UNSIGNED_BYTE, px); return px[0] === 9; }; // no answer leaves the nines
async function busy(work) {
  stopped = false;
  const buttons = [...document.querySelectorAll('.main')], was = buttons.map(b => b.disabled);
  buttons.forEach(b => { b.disabled = true; });
  for (let again = 2; again--;) {
    try { await work(); break; } catch (e) {
      if (!e.reset || !again || stopped) { say(e.message, undefined, e.message !== 'Cancelled.'); break; }
      say('The graphics card was reset. Starting again', null); for (let i = 0; i < 100 && !stopped && (i < 20 || card.isContextLost()); i++) await new Promise(ok => setTimeout(ok, 200));
      await new Promise(ok => setTimeout(ok, 500));
    }
  }
  buttons.forEach((b, i) => { b.disabled = was[i]; });
}
addEventListener('beforeunload', stop); // closing the panel must not leave Whisper running
$('cancel').onclick = () => $('cancel').textContent === 'Close' ? say('') : stop();

// Speech to words, on this PC. Uses the panel's #language and #model menus.
async function hear(wav) {
  if ($('model').value === 'none') return { words: [] }; // the editor's script and the pauses are enough
  const json = path.join(TMP, 'words.json');
  let label = 'Listening';
  say('Starting', null);
  await run(tools.uv, ['run', '--no-project', '--python', '3.11', '--with', 'faster-whisper==1.2.1', 'python', path.join(HERE, 'transcribe.py'), wav, json, $('language').value, $('model').value], l => {
    if (l.startsWith('STATUS ')) say(label = l.slice(7), null);
    if (l.startsWith('PROGRESS ')) say(label, +l.slice(9));
  });
  return JSON.parse(fs.readFileSync(json, 'utf8'));
}

// The editor's own script, put on the voice. Without a script the heard words are used as they are.
let scriptNote = '';
function withScript(heard, wav) {
  const text = $('script').value.trim(); scriptNote = '';
  if (!text) { if ($('model').value === 'none') throw new Error('Paste your script first, or pick another accuracy.'); return heard; }
  const b = fs.readFileSync(wav), at = b.indexOf('data') + 8, s = new Float32Array((b.length - at) >> 1); for (let i = 0; i < s.length; i++) s[i] = b.readInt16LE(at + i * 2) / 32768;
  const parts = Script.voiced(s, 16000), r = Script.fit(text, heard, parts, s.length / 16000);
  if (!parts.length) throw new Error('No voice found to put the script on.');
  scriptNote = ` Your script has ${r.total} words: ${r.matched} were matched to the voice` + (r.matched < r.total ? ', the rest were placed by its pauses.' : '.');
  return r.words;
}

// ---------- output files ----------
function outFolder(info, name = 'Captions') {
  const dir = path.join(info.project ? path.dirname(info.project) : path.join(os.homedir(), 'Documents'), name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
const stampName = what => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${what} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`; };


// Draws frames f0..f1 and writes ProRes 4444, which keeps the see-through background and opens in both apps.
// paint(g, f) draws one frame, or returns false when it looks the same as the last one.
// solid: a normal picture without see-through parts, as ProRes 422.
async function writeClip(info, file, f0, f1, paint, label, solid) {
  const { W, H } = info, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const p = job = spawn(tools.ffmpeg, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', info.rate, '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'prores_ks', ...(solid ? ['-profile:v', '2', '-pix_fmt', 'yuv422p10le'] : ['-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-alpha_bits', '8']), '-qscale:v', '9', '-vendor', 'apl0',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', file], { windowsHide: true });
  let err = '', dead = null, pixels = null; const calm = resets;
  p.stderr.on('data', d => { err = (err + d).slice(-2000); });
  p.stdin.on('error', () => {}); // the close handler below reports why
  const done = new Promise(ok => { p.on('error', e => { dead = e; ok(); }); p.on('close', code => { dead = dead || (code ? new Error(err.trim() || 'ffmpeg stopped') : null); job = null; ok(); }); });
  for (let f = f0; f < f1 && !dead && !stopped && resets === calm; f++) {
    if ((await paint(g, f)) !== false) pixels = Buffer.from(g.getImageData(0, 0, W, H).data.buffer);
    if (!p.stdin.write(pixels)) await Promise.race([new Promise(ok => p.stdin.once('drain', ok)), done]);
    if (f % 15 === 0) { if (label) say(label, (f - f0) / (f1 - f0)); await new Promise(ok => setTimeout(ok)); }
  }
  if (!stopped) p.stdin.end();
  await done;
  if (!stopped && !dead && (resets !== calm || cardGone())) dead = Object.assign(new Error('The graphics card was reset while the clip was being drawn. Close other programs that use it, open this panel again, then try once more.'), { reset: true });
  if (dead && dead.reset) { fs.unlink(file, () => {}); throw dead; }
  if (stopped || dead) { fs.unlink(file, () => {}); throw stopped ? new Error('Cancelled.') : new Error(dead.code === 'ENOENT' ? 'ffmpeg was not found. Run Install.bat again.' : dead.message); }
}

const ask = async (title, filter, many) => (await host(`cpPick(${JSON.stringify(title)}, ${JSON.stringify(filter)}, ${many})`)).split('\n').filter(Boolean).map(decodeURIComponent);
if ($('language')) { // every language Whisper knows, after the usual four
  const names = new Intl.DisplayNames(['en'], { type: 'language' }), have = [...$('language').options].map(o => o.value);
  'af am ar as az ba be bg bn bo br bs ca cs cy da de el es et eu fa fi fo fr gl gu ha haw he hr ht hu hy id is it ja jw ka kk km kn ko la lb ln lo lt lv mg mi mk ml mn mr ms mt my nl nn no oc pa pl ps pt ro ru sa sd si sk sl sn so sq sr su sv sw ta te tg th tk tl tr tt uk ur uz vi yi yo zh yue'.split(' ')
    .filter(c => !have.includes(c)).map(c => [names.of(c === 'jw' ? 'jv' : c), c]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, c]) => $('language').add(new Option(n, c)));
}
