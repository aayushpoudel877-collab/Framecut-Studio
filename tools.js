// Toolbox: small jobs on the selected clips, or on the top clip at the playhead. The work itself is in host.jsx, under cpTools.
const isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT';
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`, titled = s => s.charAt(0).toUpperCase() + s.slice(1);
document.querySelectorAll('.on-PPRO, .on-AEFT').forEach(e => { e.hidden = e.classList.contains(isAE ? 'on-PPRO' : 'on-AEFT'); });

const call = async (act, d = {}, label) => JSON.parse(await host(`cpTool(${sendJson(act === 'now' ? 'now' : 'tool', Object.assign({ act, label }, d))})`));
// One after another, so a number that was just typed is not lost when a button is pressed right after it
let turn = Promise.resolve(), waiting = 0;
function queue(work) {
  if (waiting > 2) return; waiting++;
  turn = turn.then(() => busy(async () => { say(''); await work(); })).then(look).then(() => { waiting--; });
}

// ---------- what it works on ----------
const FIELDS = ['x', 'y', 'size', 'turn', 'see'];
let stamp = 0;
async function look() {
  let n; try { n = await call('now'); } catch (e) { n = { n: 0, names: [], bad: e.message }; }
  const more = n.n - n.names.length, names = n.names.join(', ') + (more > 0 ? ` and ${more} more` : '');
  $('what').firstElementChild.textContent = n.bad || (n.n ? (n.picked ? `Selected: ${names}` : `At the playhead: ${names}`) + (n.note ? `. ${n.note}` : '') : 'Select a clip, or put the playhead on one.');
  FIELDS.forEach(f => { const e = $(f); e.disabled = !n.at; if (e !== document.activeElement) e.value = n.at ? Math.round(n.at[f] * 10) / 10 : ''; });
  document.querySelectorAll('[data-key]').forEach(b => { const on = !!(n.keys && n.keys[b.dataset.key]); b.disabled = !n.at; b.setAttribute('aria-pressed', on); });
  [...$('anchor').children].forEach((b, k) => b.setAttribute('aria-pressed', !!n.at && Math.abs(n.at.ax - k % 3 / 2) < 0.005 && Math.abs(n.at.ay - Math.floor(k / 3) / 2) < 0.005));
  stamp = n.saved || 0; age();
}
const age = () => { const m = Math.floor((Date.now() - stamp) / 60000); $('saved').textContent = !stamp ? '' : m < 1 ? 'Saved just now' : m < 60 ? `Saved ${m} min ago` : `Saved ${count(Math.floor(m / 60), 'hour')} ago`; $('saved').className = stamp && m > 14 ? 'late' : ''; };
setInterval(age, 30000);
document.documentElement.addEventListener('mouseenter', () => { if (!waiting) look(); }); // the selection may have changed in the app

// ---------- buttons that only pass something on ----------
const and = lost => lost.length ? ` Left out: ${lost.join(', ')}.` : '';
const nests = isAE ? 'pre-composition' : 'nest';
const SAID = {
  stagger: n => `${count(n, 'clip')} staggered.`, scenes: n => n ? `${count(n, 'cut')} made.` : 'No scene change found.',
  speed: ([n, short]) => short ? 'There was no room to get longer, so the end is cut off. Turn on "Move what follows" to keep all of it.' : '',
  split: ([n, short]) => `${count(n, 'cut')} changed.${short ? ` ${count(short, 'cut')} left alone, because there is no more recorded sound there.` : ''}`,
  nest: n => `${count(n, nests)} made.`, unnest: ([n, lost]) => n ? `${count(n, nests)} taken apart.${and(lost)}` : `This is not a ${nests}.`, copy: ([n, lost]) => n ? `${count(n, 'copy').replace('copys', 'copies')} made. Changing it leaves the others alone.${and(lost)}` : `This is not a ${nests}.`,
  frame: name => `"${name}" is ready. ${isAE ? 'Everything hangs on the layer "Reframe", so you can move it all at once.' : 'Check each shot, because Premiere Pro chose what to show.'}`,
  tidy: n => n ? `${count(n, 'unused file')} moved to the "Unused" folder.` : 'Every file is used.', purge: () => 'Memory is free again.', marks: () => { $('found').textContent = ''; return ''; },
};
const typed = v => { if (typeof v !== 'string' || v[0] !== '#') return v; const e = $(v.slice(1)); return e.type === 'checkbox' ? e.checked : e.type === 'number' ? number(e) : e.value; }; // "#step" is what is typed in that field
const number = e => { const v = Math.min(+e.max || 1e6, Math.max(e.min === '' ? -1e6 : +e.min, Number.isFinite(e.valueAsNumber) ? e.valueAsNumber : +e.defaultValue || 0)); e.value = v; return v; };
document.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => queue(async () => {
  const d = JSON.parse(b.dataset.with || '{}'), act = b.dataset.act; Object.keys(d).forEach(k => { d[k] = typed(d[k]); });
  if (/^(scenes|nest|unnest|copy|frame|speed)$/.test(act)) say('Working', null);
  const r = await call(act, d, b.textContent); say(SAID[act] ? SAID[act](r) : '');
}); });
if (isAE) { $('nests').textContent = 'Pre-compositions'; document.querySelectorAll('[data-act=nest], [data-act=unnest]').forEach(b => { b.textContent = b.textContent.replace('Un-nest', 'Take apart').replace('Nest', 'Pre-compose'); }); }

FIELDS.forEach(f => { $(f).onchange = () => { if ($(f).value !== '') queue(() => call('number', { what: f, value: number($(f)), key: $('keyed').checked }, titled(f))); else look(); }; $(f).onkeydown = e => { if (e.key === 'Enter') $(f).blur(); }; });
const NAMES = { place: 'position', size: 'size', turn: 'rotation', see: 'opacity' };
document.querySelectorAll('[data-key]').forEach(b => { const what = NAMES[b.dataset.key]; b.textContent = '◆'; b.className = 'key'; b.title = b.ariaLabel = `Add a ${what} keyframe at the playhead`; b.onclick = () => queue(() => call('key', { what: b.dataset.key }, `${titled(what)} keyframe`)); });

// ---------- anchor and place ----------
const icon = (d, turn) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); if (turn) p.setAttribute('transform', turn); s.append(p); return s; };
const pad = (box, title, act, d, d0, turned) => { const b = el('button', { title, ariaLabel: title, onclick: () => queue(() => call(act, d, title)) }, icon(d0, turned)); $(box).append(b); return b; };
const ACROSS = ['left', 'middle', 'right'], DOWN = ['Top', 'Middle', 'Bottom'], DOT = 'M10 7a3 3 0 1 0 .01 0z', EDGE = 'M3 2v16M6 5h11v3H6zM6 12h7v3H6z', MIDDLE = 'M10 2v3M10 8v4M10 15v3M4 5h12v3H4zM6 12h8v3H6z';
DOWN.forEach((n, j) => ACROSS.forEach((m, i) => pad('anchor', `Anchor point ${n === 'Middle' && m === 'middle' ? 'in the middle' : `${n.toLowerCase()} ${m}`}`, 'anchor', { x: i / 2, y: j / 2 }, DOT)));
[['Left edge', 0, null, EDGE], ['Middle, sideways', 0.5, null, MIDDLE], ['Right edge', 1, null, EDGE, 'matrix(-1 0 0 1 20 0)'], ['Top edge', null, 0, EDGE, 'rotate(90 10 10)'], ['Middle, up and down', null, 0.5, MIDDLE, 'rotate(90 10 10)'], ['Bottom edge', null, 1, EDGE, 'rotate(-90 10 10)']].forEach(([title, x, y, d, t]) => pad('align', title, 'align', { x, y }, d, t));
$('align').append(el('button', { className: 'wide', textContent: 'Centre', onclick: () => queue(() => call('align', { x: 0.5, y: 0.5 }, 'Centre')) }));

// ---------- time ----------
// The frame that the app shows at a second of a file, as a picture of the same size
async function still(file, at, out) {
  const v = await facts(file);
  await run(tools.ffmpeg, ['-v', 'error', '-nostdin', '-y', '-ss', Math.max(0, at - 0.95 / v.fps).toFixed(4), '-i', file, '-frames:v', '1', '-vf', `${v.hdr}scale=in_color_matrix=${v.matrix},format=${v.clear ? 'rgba' : 'rgb24'}`, out]);
  if (!fs.existsSync(out)) throw new Error('There is no picture at this moment of ' + path.basename(file));
}
$('freeze').onclick = () => queue(async () => {
  const d = { seconds: number($('hold')), push: $('push').checked };
  if (!isAE) { say('Taking the picture', null); const m = await call('moment'), info = await readTimeline(); d.file = fresh(outFolder(info, 'Stills'), path.parse(m.file).name, '.png'); await still(m.file, m.at, d.file); }
  await call('freeze', d, 'Freeze frame'); say('');
});
$('sync').onclick = () => queue(async () => {
  const list = await call('heard'), heard = []; if (list.length < 2) throw new Error('Select two or more clips of the same moment, each with sound, on different tracks.');
  for (const [i, file, start, from, speed, name, end] of list) {
    if (Math.abs(speed - 1) > 0.001) throw new Error(`Set the speed of "${name}" back to 100% first.`);
    say(`Listening to ${name}`, heard.length / list.length); const bits = []; await pipe(['-ss', String(Math.max(0, from)), '-t', String(end - start), '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', '8000'], b => bits.push(b), 's16le');
    const b = Buffer.concat(bits), x = new Float32Array(b.length >> 1); for (let k = 0; k < x.length; k++) x[k] = b.readInt16LE(k * 2) / 32768;
    heard.push({ i, start, name, on: Timing.onsets(x, 8000), to: start }); await new Promise(ok => setTimeout(ok));
  }
  const [first, ...rest] = heard, odd = []; rest.forEach(h => { const by = Timing.offset(first.on, h.on); if (by === null) odd.push(h.name); else h.to = first.start + by; });
  const early = Math.min(0, ...heard.map(h => h.to)), by = heard.map(h => [h.i, h.to - early - h.start]).filter(b => Math.abs(b[1]) > 0.002);
  if (odd.length === rest.length) throw new Error(`No shared sound found between "${first.name}" and "${odd.join('", "')}".`);
  if (by.length) await call('nudge', { by }, 'Line up by sound');
  say((by.length ? `${count(heard.length - odd.length, 'clip')} lined up.` : 'They were lined up already.') + (odd.length ? ` No shared sound found in "${odd.join('", "')}".` : ''));
});

// ---------- new layers ----------
$('text').onclick = () => queue(async () => {
  if (isAE) return call('layer', { kind: 'text', seconds: number($('long')), colour: $('tint').value }, 'Text layer');
  if (window.__adobe_cep__.requestOpenExtension) window.__adobe_cep__.requestOpenExtension('com.captionpanel.graphics', '');
  say('Premiere Pro lets no plugin add its own text layers. The Graphics panel has titles you can type into.');
});
// A picture at the playhead, made to the size of the frame so that it sits right whatever the scaling setting of the app is
async function place(from, name, fit) {
  const info = await readTimeline(), out = fresh(outFolder(info, 'Stills'), name, '.png'), at = +(await host('cpAt()')).split('\t')[0];
  await run(tools.ffmpeg, ['-v', 'error', '-nostdin', '-y', ...from(info), '-frames:v', '1', ...(fit ? ['-vf', `scale='min(${info.W},iw)':'min(${info.H},ih)':force_original_aspect_ratio=decrease:flags=lanczos`] : []), out]);
  await host(`cpFiles(${sendJson('files', [[out, at, number($('long')), 'video', 0, 0, 100]])})`);
}
$('colour').onclick = () => queue(async () => {
  if (isAE) return call('layer', { kind: 'colour', seconds: number($('long')), colour: $('tint').value }, 'Colour layer');
  await place(i => ['-f', 'lavfi', '-i', `color=${$('tint').value.replace('#', '0x')}:s=${i.W}x${i.H}`], 'Colour');
});
const CLIPBOARD = `Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$d = [Windows.Forms.Clipboard]::GetDataObject(); $f = $env:CP_OUT
if (!$d) { exit }
if ($d.GetDataPresent('PNG')) { [IO.File]::WriteAllBytes($f, $d.GetData('PNG').ToArray()); $f }
elseif ($d.GetDataPresent('FileDrop')) { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $d.GetData('FileDrop') | Select-Object -First 1 }
elseif ($d.GetDataPresent('Bitmap')) { $d.GetData('Bitmap').Save($f, [Drawing.Imaging.ImageFormat]::Png); $f }`; // PNG first, because it keeps the see-through parts
$('paste').onclick = () => queue(async () => {
  const file = path.join(TMP, 'pasted.png'); let got = '';
  await new Promise((ok, no) => require('child_process').execFile('powershell.exe', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', CLIPBOARD], { windowsHide: true, timeout: 20000, encoding: 'utf8', env: Object.assign({}, process.env, { CP_OUT: file }) }, (e, out) => { got = String(out).trim(); e ? no(new Error('Windows did not hand over the copied picture. Copy it again.')) : ok(); }));
  if (!/\.(png|jpe?g|webp|bmp|gif|tiff?)$/i.test(got)) throw new Error('There is no picture on the clipboard. Copy one first, then press Paste image.');
  await place(() => ['-i', got], got === file ? 'Pasted' : path.parse(got).name, true);
});

// ---------- effects of the app ----------
// Name, After Effects name, starting values by number (Premiere Pro counts from 0, After Effects from 1), what to do next. Values are only set where the effect shows nothing at first.
const LUMETRI = 'Now set the colours in Effect Controls.', CORNERS = 'Click its name in Effect Controls, then pull the corners in the picture.';
const FX = [
  ['Warp Stabilizer', 'ADBE SubspaceStabilizer', null, 'It looks through the clip first. That can take a few minutes.'], ['Lumetri Color', 'ADBE Lumetri', null, LUMETRI],
  ['Drop Shadow', 'ADBE Drop Shadow', { 3: 25, 4: 40 }], ['Gaussian Blur', 'ADBE Gaussian Blur 2', { 0: 25 }], ['Crop', '', { 1: 12, 3: 12 }], ['Ultra Key', 'Keylight 906', null, 'Now pick the green with the dropper in Effect Controls.'],
  ['Basic 3D', 'ADBE Basic 3D', { 0: 25 }], ['Corner Pin', 'ADBE Corner Pin', null, CORNERS], ['Directional Blur', 'ADBE Motion Blur', { 1: 25 }], ['Black & White', 'ADBE Black&White'], ['Mirror', 'ADBE Mirror', { 0: 'middle' }], ['Mosaic', 'ADBE Mosaic', { 0: 30, 1: 50 }],
  ['Posterize', 'ADBE Posterize'], ['Invert', 'ADBE Invert'], ['Echo', 'ADBE Echo', { 1: 3, 2: 0.5, 3: 0.5 }], ['Sharpen', 'ADBE Sharpen', { 0: 40 }], ['Tint', 'ADBE Tint'], ['Find Edges', 'ADBE Find Edges'], ['Brightness & Contrast', 'ADBE Brightness & Contrast 2', { 0: 5, 1: 20 }], ['Transform', 'ADBE Geometry2'],
];
FX.forEach(([name, ae, first, next]) => $('fx').append(el('button', { textContent: isAE && name === 'Ultra Key' ? 'Keylight' : name, onclick: () => queue(async () => {
  const set = {}; Object.keys(first || {}).forEach(k => { set[+k + (isAE ? 1 : 0)] = first[k]; });
  await call('fx', { name, pr: name, ae, set }, name); if (next) say(next);
}) })));

// Kept as files in Documents, so they stay when the app or this plugin is updated
const KEPT = path.join(os.homedir(), 'Documents', 'Caption Panel', `Effects for ${isAE ? 'After Effects' : 'Premiere Pro'}`);
function mine() {
  let list = []; try { list = fs.readdirSync(KEPT).filter(f => f.endsWith('.json')); } catch (e) { /* nothing kept yet */ }
  $('how').hidden = list.length > 0;
  $('mine').replaceChildren(...list.map(f => {
    const name = f.slice(0, -5), gone = el('button', { textContent: 'Remove', ariaLabel: `Remove ${name}` });
    gone.onclick = () => { if (gone.textContent === 'Remove') { gone.textContent = 'Really?'; setTimeout(() => { gone.textContent = 'Remove'; }, 3000); } else { fs.unlinkSync(path.join(KEPT, f)); mine(); } };
    return el('span', { className: 'tag' }, el('button', { textContent: name, title: 'Put these effects on the clip', onclick: () => queue(async () => {
      let rows; try { rows = JSON.parse(fs.readFileSync(path.join(KEPT, f), 'utf8')); } catch (e) { throw new Error(`"${name}" cannot be read any more.`); }
      const [n, lost] = await call('dress', { rows }, name); say(`${name} is on ${count(n, 'clip')}.${lost.length ? ` Not installed here: ${lost.join(', ')}.` : ''}`);
    }) }), gone);
  }));
}
$('keep').onsubmit = e => { e.preventDefault(); queue(async () => {
  const name = $('name').value.replace(/[\\/:*?"<>|]/g, '').trim(); if (!name) { $('name').focus(); throw new Error('Type a name for these effects first.'); }
  if (fs.existsSync(path.join(KEPT, name + '.json'))) throw new Error(`"${name}" exists already. Choose another name.`);
  const rows = await call('read'); fs.mkdirSync(KEPT, { recursive: true }); fs.writeFileSync(path.join(KEPT, name + '.json'), JSON.stringify(rows)); $('name').value = ''; mine(); say(`${count(rows.length, 'effect')} kept as "${name}".`);
}); };
$('ffx').onclick = () => queue(async () => { const [file] = await ask('Choose a preset', 'After Effects presets:*.ffx', false); if (file) { const n = await call('ffx', { path: file }, path.parse(file).name); say(`${path.parse(file).name} is on ${count(n, 'layer')}.`); } });

// ---------- check the edit ----------
const clock = (t, fps) => { const f = Math.round(t * fps), s = Math.floor(f / fps); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}:${String(Math.round(f - s * fps)).padStart(2, '0')}`; };
async function check() {
  const info = await readTimeline(), items = (await host('cpItems()')).split('\n').filter(Boolean).map(l => l.split('\t')).map(r => ({ kind: r[0], from: +r[2], to: +r[3], path: decodeURIComponent(r[6]), name: decodeURIComponent(r[7]) }));
  const all = Timing.problems(items, info.fps, isAE ? info.length : 0, fs.existsSync); await call('marks', { list: all.map(p => [p.at, p.text]) }, 'Check the edit');
  $('found').replaceChildren(el('p', { className: 'empty', textContent: all.length ? `${count(all.length, 'thing')} to look at. Each has a marker on the timeline.` : 'Nothing found. No gaps, flash frames or missing files, and sound and picture end together.' }), ...all.map(p => el('div', { className: 'cap' },
    el('button', { textContent: clock(p.at, info.fps), title: 'Go there', onclick: () => queue(() => host(`cpGo(${p.at})`)) }), el('span', { textContent: p.text }), ...(p.gap ? [el('button', { textContent: 'Close gap', title: 'Moves everything after it forward', onclick: () => queue(async () => { await call('gap', { from: p.at, to: p.to }, 'Close gap'); await check(); }) })] : []))));
}
$('check').onclick = () => queue(check);

mine(); look();
