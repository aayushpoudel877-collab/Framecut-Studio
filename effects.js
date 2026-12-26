const isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT';
const E = isAE ? Effects.EFFECTS.concat(TextMoves.LIST) : Effects.EFFECTS; // Premiere Pro cannot animate the letters of its titles
let now = 0, from = 0, wide = false;
const opts = () => ({ len: +$('length').value, s: +$('strength').value, a: $('a').value, b: $('b').value, by: +$('by').value, out: $('when').value === 'out' });

const tiles = wall(E.map(e => e.name), (i, g, W, H, sec) => {
  const e = E[i], o = { len: e.dur, s: 1, a: e.a, b: e.b, by: e.by };
  Scenes.effect(g, W, H, e, sec === null ? (e.cat === 'Flash' ? 0.02 : e.dur * 0.45) : sec % (e.dur + (e.loop ? 0 : 0.4)), o);
}, i => { choose(i); const s = soundOf($('sound').value); if (s) play(s); });
filter($('cats'), new Set(E.map(e => e.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && E[i].cat !== n; }));
soundMenu();

const labels = () => { $('seconds').textContent = (+$('length').value).toFixed(1) + ' s'; $('amount').textContent = Math.round($('strength').value * 100) + '%'; };
function choose(i) {
  now = i;
  const e = E[i];
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('length').value = e.dur; $('strength').value = 1; labels();
  const off = e.text && !e.parts.length; $('for-by').hidden = !e.text || off; $('for-when').hidden = !e.text || off || !!e.loop || !!e.only; if (e.text) $('by').value = e.by;
  $('for-strength').hidden = !!e.app || e.cat === 'Clip in' || e.cat === 'Clip out' || off;
  $('for-person').hidden = !e.cover; // the others change the clip itself
  $('for-length').hidden = !!e.app && !isAE || off || !!e.shake; // in Premiere Pro these go on the whole clip
  document.querySelector('.colour').hidden = !e.a;
  if (e.a) $('a').value = e.a;
  $('b').hidden = !e.b;
  if (e.b) $('b').value = e.b;
  $('sound').value = e.sound ? e.sound + '.wav' : '';
  $('where').textContent = e.name + (e.app && !isAE ? ' (whole clip)' : e.text ? ' (selected text layer)' : e.free ? (isAE ? ' (selected layer)' : ' (top clip at the playhead)') : '');
  $('add').textContent = e.app && !isAE ? 'Add to clip' : off ? 'Take off' : 'Add at playhead';
  from = performance.now();
}
$('length').oninput = $('strength').oninput = $('by').onchange = $('when').onchange = () => { labels(); from = performance.now(); };
$('sound').onchange = () => { const s = soundOf($('sound').value); if (s) play(s); };
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 640 : 360; $('preview').height = wide ? 360 : 640; };

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview'), o = opts(), t = still ? o.len * 0.45 : ((ms - from) / 1000) % (o.len + (E[now].loop ? 0 : 0.6));
  Scenes.effect(cv.getContext('2d'), cv.width, cv.height, E[now], Math.max(t, 0), o);
  animateHover(ms);
  requestAnimationFrame(frame);
}

$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const e = E[now], o = opts(), info = await readTimeline(), [, end] = (await host('cpAt()')).split('\t').map(Number);
  if (change && !e.cover) throw new Error(`${e.name} changes the clip itself, so it cannot take the place of this one. Pick another effect, or press Stop changing.`);
  const start = Math.round(await startAt() * info.fps) / info.fps, add = [];
  let note = ''; personNote = '';
  // covers may run on past the clip; movement and After Effects layers stop where it ends
  const len = e.cover ? Math.min(o.len, info.length - start) : Math.min(o.len, end - start), n = Math.floor(len * info.fps + 0.01);
  if (n < 2) throw new Error('The playhead is at the end. Move it back a little, then try again.');
  if (e.text) {
    const [words, ...on] = (await host(`cpLetters(${sendJson('effect', Object.assign(TextMoves.plan(e, Object.assign(o, { len })), { start }))})`)).split('\t').map(decodeURIComponent);
    note = ` ${e.parts.length ? 'It is on' : 'It was on'} ${on.map(n => `"${n}"`).join(', ')}.${words ? ' Nepali goes word by word, so joined letters stay together.' : ''}`;
  } else if (e.app) {
    await host(`cpBuiltIn(${sendJson('effect', Object.assign({ name: e.name, start, length: len }, e.app))})`);
  } else if (e.move) {
    const keys = [];
    for (let f = 0; f <= n; f++) {
      const m = Transitions.moveAt({ free: e.free, move: () => e.move(f / info.fps, n / info.fps, o.s) }, 0, info.W, info.H);
      keys.push([f / info.fps, m.s, m.x, m.y, m.r, m.b * info.W * 2].map(v => +v.toFixed(5)));
    }
    if (+(await host(`cpShift(${sendJson('effect', { name: e.name, start, keys, free: e.free })})`)) !== 1) note = ' Blur could not be added in this version of Premiere Pro; the movement was.';
  } else {
    const file = path.join(outFolder(info), stampName(e.name) + '.mov');
    const draw = (g, f) => { g.clearRect(0, 0, info.W, info.H); g.save(); e.cover(Object.assign({ g, W: info.W, H: info.H }, o, Effects.at(f / info.fps, n / info.fps))); g.restore(); };
    await writeClip(info, file, 0, n, $('person').checked ? await tuck(info, Math.round(start * info.fps), n, draw) : draw, 'Drawing the effect');
    add.push([file, start, n / info.fps, 'video']);
  }
  const s = soundOf($('sound').value);
  if (s) add.push([path.join(HERE, 'sounds', s.file), start, s.length, 'audio']);
  if (add.length) await files(add);
  say((e.text && !e.parts.length ? 'Text animation taken off.' : added(e.name)) + note + personNote);
});
changeable(() => ({ name: E[now].name, controls: readControls() }), s => { choose(named(E, s.name)); setControls(s.controls); });

choose(0);
requestAnimationFrame(frame);
