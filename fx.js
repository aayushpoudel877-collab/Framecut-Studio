const T = Transitions.TRANSITIONS;
let now = 0, colours = {}, wide = false, from = 0;
const pick = () => T[now];

// ---------- transitions ----------
const tiles = wall(T.map(t => t.name), (i, g, W, H, sec) => Scenes.show(g, W, H, T[i], sec === null ? (T[i].move ? 0.4 : T[i].pair ? 0.45 : 0.26) : (sec % (T[i].dur + 0.7) - 0.15) / T[i].dur), i => choose(i, true));
filter($('cats'), new Set(T.map(t => t.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && T[i].cat !== n; }));

soundMenu();

function choose(i, loud) {
  now = i;
  const t = pick();
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('length').value = t.dur; $('seconds').textContent = t.dur.toFixed(1) + ' s';
  colours = { a: t.a, b: t.b };
  $('turn').hidden = !t.dir; if (t.dir) $('way').value = t.dir;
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
const way = () => pick().dir && $('way').value;
$('way').onchange = () => { from = performance.now(); };
$('sound').onchange = () => { from = performance.now(); hear(); };
$('length').oninput = () => { $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; from = performance.now(); };
$('a').oninput = () => { colours.a = $('a').value; };
$('b').oninput = () => { colours.b = $('b').value; };
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 640 : 360; $('preview').height = wide ? 360 : 640; };

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview'), len = +$('length').value, t = ((ms - from) / 1000) % (LEAD * 2 + len + 0.4);
  Scenes.show(cv.getContext('2d'), cv.width, cv.height, pick(), still ? 0.35 : (Math.max(t, 0) - LEAD) / len, colours.a, colours.b, way());
  animateHover(ms);
  requestAnimationFrame(frame);
}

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
// Both clips at every moment of the transition. Each goes on in the part of its file that the cut left out; where there is none, it holds its last or first picture
async function twoClips(info, cut, n) {
  const half = Math.floor(n / 2), open = [], reel = async (...a) => { const r = await film(info, ...a); if (r) open.push(r); return r; }, live = await reel(cut - half, n);
  const early = await reel(cut, 1, {}, [-half, 0]), first = early || await reel(cut, 1), late = await reel(cut - 1, 1, {}, [1, n - half + 1]), held = document.createElement('canvas'); held.width = info.W; held.height = info.H;
  return {
    async at(f) {
      await live.go(f); if (f < half) { await first.go(early ? f : 0); if (f === half - 1 && !late) held.getContext('2d').drawImage(live.pic(0), 0, 0); return { A: live.pic(0), B: first.pic(0) }; }
      if (late) await late.go(f - half); return { A: late ? late.pic(0) : held, B: live.pic(0) };
    },
    close: () => open.forEach(r => r.close()),
  };
}
async function drawn(t, n, info, cut, label = 'Drawing the transition') {
  const file = fresh(outFolder(info), t.name, '.mov');
  const both = t.pair && await twoClips(info, cut, n);
  try { await writeClip(info, file, 0, n, async (g, f) => { const c = Object.assign({ g, W: info.W, H: info.H, p: (f + 0.5) / n, a: colours.a, b: colours.b, dir: way() }, both && await both.at(f)); g.clearRect(0, 0, info.W, info.H); g.save(); (t.pair || t.cover)(c); g.restore(); }, label, !!both); } finally { if (both) both.close(); }
  return file;
}
$('add').onclick = () => busy(async () => {
  say('Finding the cuts', null);
  const t = pick(), len = +$('length').value, info = await readTimeline(), long = Math.max(2, Math.round(len * info.fps));
  if (change) { // its middle stays on the cut
    if (t.move) throw new Error(`${t.name} moves the clips themselves, so it cannot take the place of this one. Pick one from any other group than Camera, or press Stop changing.`);
    const was = Math.round(change.length * info.fps), cut = Math.round(await startAt() * info.fps) + Math.floor(was / 2); await swap(await drawn(t, long, info, cut), long / info.fps, (Math.floor(was / 2) - Math.floor(long / 2)) / info.fps); return say(added(t.name));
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
    if (!done) throw new Error('Nothing was changed: these clips already have Motion keyframes at the cut, and adding more would undo yours. Pick a transition from any other group than Camera instead.');
    skipped += kept;
    if (plain) note = ' Blur could not be added in this version of Premiere Pro; the movement was.';
  } else {
    let file = ''; for (const [i, c] of at.entries()) { const cut = Math.round(c * info.fps); if (t.pair || !file) file = await drawn(t, long, info, cut, at.length > 1 && t.pair ? `Drawing transition ${i + 1} of ${at.length}` : undefined); add.push([file, Math.max(0, cut - Math.floor(long / 2)) / info.fps, long / info.fps, 'video']); }
  }
  const s = soundOf($('sound').value);
  if (s) at.forEach(c => add.push([path.join(HERE, 'sounds', s.file), Math.max(0, c - s.peak), s.length, 'audio']));
  say('Placing it on the timeline', null);
  if (add.length) await files(add);
  const count = at.length - (skipped - (wanted.length - fit.length));
  say(`${t.name} added to ${count === 1 ? '1 cut' : count + ' cuts'}.` + (skipped ? ` ${skipped} skipped: clips too short, or already animated there.` : '') + note);
});

changeable(() => ({ name: pick().name, controls: readControls(), colours }), s => { choose(named(T, s.name)); setControls(s.controls); colours = s.colours; });
choose(0);
requestAnimationFrame(frame);
