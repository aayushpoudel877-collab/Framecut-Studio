const T = Transitions.TRANSITIONS;
let now = 0, colours = {}, wide = false, from = 0;
const pick = () => T[now];

// ---------- transitions ----------
const tiles = wall(T.map(t => t.name), (i, g, W, H, sec) => Scenes.show(g, W, H, T[i], sec === null ? (T[i].move ? 0.4 : 0.26) : (sec % (T[i].dur + 0.7) - 0.15) / T[i].dur), i => choose(i, true));
filter($('cats'), new Set(T.map(t => t.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && T[i].cat !== n; }));

soundMenu();

function choose(i, loud) {
  now = i;
  const t = pick();
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('length').value = t.dur; $('seconds').textContent = t.dur.toFixed(1) + ' s';
  colours = { a: t.a, b: t.b };
  document.querySelector('.colour').hidden = !t.a;
  if (t.a) $('a').value = t.a;
  $('b').hidden = !t.b;
  if (t.b) $('b').value = t.b;
  $('sound').value = t.sound + '.wav';
  $('where').textContent = t.name;
  from = performance.now();
  if (loud) hear();
}
// Start the preview half a second before the cut and line the sound's loudest point up with the cut
const LEAD = 0.6;
function hear() {
  const s = soundOf($('sound').value);
  if (!s) return;
  const wait = LEAD + $('length').value / 2 - s.peak;
  if (player) player.pause();
  clearTimeout(hear.timer);
  if (wait < 0) play(s, -wait); else hear.timer = setTimeout(() => play(s), wait * 1000);
}
$('sound').onchange = () => { from = performance.now(); hear(); };
$('length').oninput = () => { $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; from = performance.now(); };
$('a').oninput = () => { colours.a = $('a').value; };
$('b').oninput = () => { colours.b = $('b').value; };
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 640 : 360; $('preview').height = wide ? 360 : 640; };

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview'), len = +$('length').value, t = ((ms - from) / 1000) % (LEAD * 2 + len + 0.4);
  if (!$('moves').hidden) Scenes.show(cv.getContext('2d'), cv.width, cv.height, pick(), still ? 0.35 : (Math.max(t, 0) - LEAD) / len, colours.a, colours.b);
  animateHover(ms);
  requestAnimationFrame(frame);
}

// ---------- sounds ----------
const rows = SOUNDS.map(s => {
  const r = document.createElement('div'), p = document.createElement('button'), n = document.createElement('span'), l = document.createElement('span'), add = document.createElement('button');
  r.className = 'sound';
  p.textContent = 'Play'; p.setAttribute('aria-label', 'Play ' + s.name); p.onclick = () => play(s);
  n.textContent = s.name; if (s.hint) { const h = document.createElement('small'); h.textContent = s.hint; n.append(h); }
  l.textContent = s.length.toFixed(2) + ' s';
  add.textContent = 'Add at playhead'; add.setAttribute('aria-label', `Add ${s.name} at the playhead`);
  add.onclick = () => busy(async () => {
    const { head } = await cuts();
    await files([[path.join(HERE, 'sounds', s.file), head, s.length, 'audio']]);
    say(`${s.name} added at the playhead.`);
  });
  r.append(p, n, l, add);
  $('list').append(r);
  return r;
});
filter($('kinds'), new Set(SOUNDS.map(s => s.name.replace(/ \d+$/, ''))), n => rows.forEach((r, i) => { r.hidden = n !== 'All' && !SOUNDS[i].name.startsWith(n + ' '); }));

['moves', 'sounds'].forEach((n, i, all) => {
  const open = focus => all.forEach(k => {
    const on = k === n, b = $('tab-' + k);
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(k).hidden = !on;
    $('options').hidden = $('stage').hidden = n === 'sounds';
    if (on && focus) b.focus();
  });
  $('tab-' + n).onclick = () => open();
  $('tab-' + n).onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') $('tab-' + all[1 - i]).click(), $('tab-' + all[1 - i]).focus(); };
});

// ---------- add ----------
async function cuts() {
  const [head, ...rest] = (await host('cpCuts()')).split('\n');
  return { head: +head, list: rest.map(l => l.split('\t').map(Number)).sort((x, y) => x[0] - y[0]) };
}
// Each frame of the move, split at the cut. Times are seconds from the cut.
function moveKeys(t, info, half) {
  const n = Math.max(2, Math.round(half * info.fps)), a = [], b = [];
  const key = (f, p) => { const m = Transitions.moveAt(t, p, info.W, info.H); return [f / info.fps, m.s, m.x, m.y, m.r, m.b * info.W * 2].map(v => +v.toFixed(5)); };
  for (let f = -n; f < 0; f++) a.push(key(f, 0.5 + f / n / 2));
  for (let f = 0; f <= n; f++) b.push(key(f, 0.5 + f / n / 2));
  return { a, b };
}
async function drawn(t, n, info) {
  const file = path.join(outFolder(info), stampName(t.name) + '.mov');
  await writeClip(info, file, 0, n, (g, f) => { g.clearRect(0, 0, info.W, info.H); g.save(); t.cover({ g, W: info.W, H: info.H, p: (f + 0.5) / n, a: colours.a, b: colours.b }); g.restore(); }, 'Drawing the transition');
  return file;
}
$('add').onclick = () => busy(async () => {
  say('Finding the cuts', null);
  const t = pick(), len = +$('length').value, info = await readTimeline(), long = Math.max(2, Math.round(len * info.fps));
  if (change) { // its middle stays on the cut
    if (t.move) throw new Error(`${t.name} moves the clips themselves, so it cannot take the place of this one. Pick one from Light, Slides or Shapes, or press Stop changing.`);
    await startAt(); const was = Math.round(change.length * info.fps); await swap(await drawn(t, long, info), long / info.fps, (Math.floor(was / 2) - Math.floor(long / 2)) / info.fps); return say(added(t.name));
  }
  const { head, list } = await cuts();
  if (!list.length) throw new Error(info.app === 'AEFT' ? 'No cut found. Put one layer where the other ends, so there is a cut between them.' : 'No cut found. Two clips must touch each other on the same track, with no gap.');
  const near = list.slice().sort((x, y) => Math.abs(x[0] - head) - Math.abs(y[0] - head))[0];
  const wanted = $('place').value === 'all' ? list : [near], fit = wanted.filter(c => c[1] >= len / 2);
  if (!fit.length) throw new Error(`The clips around that cut are too short for a ${len.toFixed(1)} s transition. Make the length shorter.`);
  let at = fit.map(c => c[0]), skipped = wanted.length - fit.length, note = '';
  const add = [];
  if (t.move) {
    const file = path.join(TMP, 'move.json');
    fs.writeFileSync(file, JSON.stringify(Object.assign({ name: t.name, cuts: at }, moveKeys(t, info, len / 2))));
    say('Moving the clips', null);
    const [done, kept, plain] = (await host(`cpMove(${JSON.stringify(file)})`)).split('\t').map(Number);
    if (!done) throw new Error('Nothing was changed: these clips already have Motion keyframes, and adding more would undo yours. Pick a transition from Light, Slides or Shapes instead.');
    skipped += kept;
    if (plain) note = ' Blur could not be added in this version of Premiere Pro; the movement was.';
  } else {
    const file = await drawn(t, long, info);
    at.forEach(c => add.push([file, Math.max(0, Math.round(c * info.fps) - Math.floor(long / 2)) / info.fps, long / info.fps, 'video']));
  }
  const s = soundOf($('sound').value);
  if (s) at.forEach(c => add.push([path.join(HERE, 'sounds', s.file), Math.max(0, c - s.peak), s.length, 'audio']));
  say('Placing it on the timeline', null);
  if (add.length) await files(add);
  const count = at.length - (skipped - (wanted.length - fit.length));
  say(`${t.name} added to ${count === 1 ? '1 cut' : count + ' cuts'}.` + (skipped ? ` ${skipped} skipped: clips too short, or already animated.` : '') + note);
});

changeable(() => ({ name: pick().name, controls: readControls(), colours }), s => { choose(named(T, s.name)); setControls(s.controls); colours = s.colours; });
choose(0);
requestAnimationFrame(frame);
