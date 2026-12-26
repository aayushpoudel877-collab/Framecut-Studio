const isAE = JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName === 'AEFT';
const E = [...Pictures.LIST, ...Effects.EFFECTS, ...(isAE ? TextMoves.LIST : [])]; // Premiere Pro cannot animate the letters of its titles
[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40].forEach(k => $('speed').add(new Option(k + '×', k)));
let now = 0, from = 0, wide = false;
const opts = () => ({ len: +$('length').value, s: +$('strength').value, a: $('a').value, b: $('b').value, by: +$('by').value, out: $('when').value === 'out', speed: +$('speed').value });

const tiles = wall(E.map(e => e.name), (i, g, W, H, sec) => {
  const e = E[i], o = { len: e.dur, s: 1, a: e.a, b: e.b, by: e.by };
  Scenes.effect(g, W, H, e, sec === null ? (e.cat === 'Flash' ? 0.02 : e.name === 'TV switches off' ? 0.22 : e.dur * 0.45) : sec % (e.dur + (e.loop ? 0 : 0.4)), o);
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
  $('for-strength').hidden = !!e.app || e.cat === 'Clip in' || e.cat === 'Clip out' || off || !!e.time || !!e.shot && !e.strong; $('for-speed').hidden = !e.time; if (e.time) $('speed').value = e.time.speed;
  $('for-person').hidden = !e.cover && !e.shot; // the others change the clip itself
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
$('length').oninput = $('strength').oninput = $('speed').onchange = $('by').onchange = $('when').onchange = () => { labels(); from = performance.now(); };
$('sound').onchange = () => { const s = soundOf($('sound').value); if (s) play(s); };
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 640 : 360; $('preview').height = wide ? 360 : 640; };

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const cv = $('preview'), o = opts(), t = still ? o.len * 0.45 : ((ms - from) / 1000) % (o.len + (E[now].loop ? 0 : 0.6));
  Scenes.effect(cv.getContext('2d'), cv.width, cv.height, E[now], Math.max(t, 0), o);
  animateHover(ms);
  requestAnimationFrame(frame);
}

// ---------- the footage, for effects that draw it anew ----------
// The top clip from the playhead on (or before it, when it goes back) at another speed. n: frames wanted, and in the result frames there are
async function retimed(info, f0, n, T, speed) {
  const { fps } = info, [, N, D] = /(\d+)\/(\d+)/.exec(info.rate).map(Number), u = await clipsUnder(info, f0, f0 + 1, true), { c } = u.parts[0], m = u.spot(c, 0), at = f0 / fps;
  if (c.still) throw new Error('This is a photo. A new speed needs a video.');
  const pace = speed * c.speed, left = (T.back ? at - c.start : c.end - at) * c.speed, turns = (T.swing || 0.5) * 2; n = Math.min(n, Math.floor(left / pace * fps * turns + 0.01), T.back ? fps * 6 : 1e9);
  if (n < fps / 3) throw new Error(`Only ${Math.max(0, left).toFixed(1)} seconds of this clip are ${T.back ? 'before' : 'after'} the playhead, which is too short at ${speed} times the speed. Move the playhead ${T.back ? 'on' : 'back'}, or choose a lower speed.`);
  const k = Math.min(1, Math.hypot(m[0], m[1]) / c.w, 1), w = Math.max(16, Math.round(c.w * k / 2) * 2), h = Math.max(16, Math.round(c.h * k / 2) * 2), b = T.warp ? 2 : T.blur || 1, q = T.swing ? Math.floor(n / turns) : n, span = q / fps * pace, start = Math.max(0, c.from - (T.back ? span : 0));
  const base = `${c.hdr}setpts=PTS/${T.warp ? c.speed : pace},fps=${N * b}/${D}:start_time=0,scale=${w}:${h}:in_color_matrix=${c.matrix},setsar=1,format=yuv420p`, input = ['-ss', start.toFixed(4), '-t', (span + 1).toFixed(3), '-i', c.file, '-an'], end = 'tpad=stop_mode=clone:stop=-1'; let trf = '', mix = '';
  if (T.steady) {
    trf = `steady-${process.pid}-${Date.now()}.trf`; say('Steadying the footage', null);
    await run(tools.ffmpeg, ['-v', 'error', ...input, '-vf', `${base},vidstabdetect=shakiness=8:accuracy=10:result=${trf}`, '-frames:v', String(n * b), '-f', 'null', '-'], null, TMP); mix += `,vidstabtransform=input=${trf}:smoothing=${Math.round(fps * b / 2)}:optzoom=1:interpol=bicubic`;
  }
  if (T.light) mix += `,lagfun=decay=${T.light}`; if (b > 1 && !T.warp) mix += `,tmix=frames=${b},select='not(mod(n+1,${b}))',setpts=N*${D}/${N}/TB`;
  const loop = T.swing ? `,trim=end_frame=${q},split[a][b];[b]reverse[c];[a][c]concat=n=2:v=1:a=0,loop=loop=${T.swing - 1}:size=${q * 2}:start=0` : T.back ? `,trim=end_frame=${q},reverse` : '';
  const frames = T.warp ? Math.ceil(span / c.speed * fps * 2) + 3 : n, feed = pictures([...input, '-filter_complex', `[0:v:0]${base}${mix}${loop},${end}[p]`, '-map', '[p]', '-frames:v', String(frames), '-pix_fmt', 'rgba'], w * h * 4);
  const sheet = () => { const s = document.createElement('canvas'); s.width = w; s.height = h; return s.getContext('2d'); }, mixed = sheet(), where = f => T.warp(f / n) * span / c.speed * fps * 2; let was = sheet(), now = sheet(), have = -1;
  const read = async i => { while (have < i) { const r = await feed.next(); have++; if (r.done) { if (have < 1) throw new Error('No picture could be read from ' + path.basename(c.file)); continue; } [was, now] = [now, was]; now.putImageData(new ImageData(new Uint8ClampedArray(r.value.buffer, r.value.byteOffset, r.value.length), w, h), 0, 0); } };
  return {
    n, close: () => { feed.return(); if (trf) fs.unlink(path.join(TMP, trf), () => {}); },
    async draw(g, f) {
      let pic = now; if (!T.warp) { await read(f); pic = now; } else { // several pictures into one where it is fast, two where it is slow
        const a = where(f), z = where(f + 1), s = Math.min(6, Math.floor(z - a)); mixed.globalAlpha = 1;
        if (s > 1) for (let i = 0; i < s; i++) { await read(Math.round(a + i * (z - a) / s)); mixed.globalAlpha = 1 / (i + 1); mixed.drawImage(now.canvas, 0, 0); } else { await read(Math.floor(a) + 1); mixed.drawImage(was.canvas, 0, 0); mixed.globalAlpha = a - Math.floor(a); mixed.drawImage(now.canvas, 0, 0); }
        pic = mixed;
      }
      g.save(); g.fillStyle = '#000000'; g.fillRect(0, 0, info.W, info.H); g.imageSmoothingQuality = 'high'; g.setTransform(...m); g.drawImage(pic.canvas, 0, 0, 1, 1); g.restore();
    },
  };
}

$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const e = E[now], o = opts(), info = await readTimeline(), [, end] = (await host('cpAt()')).split('\t').map(Number);
  if (change && !e.cover && !e.shot && !e.time) throw new Error(`${e.name} changes the clip itself, so it cannot take the place of this one. Pick another effect, or press Stop changing.`);
  const start = Math.round(await startAt() * info.fps) / info.fps, add = [];
  let note = ''; personNote = '';
  // covers may run on past the clip; movement and After Effects layers stop where it ends
  const len = e.time ? o.len : Math.min(o.len, (e.cover || e.shot ? info.length : end) - start), n = Math.floor(len * info.fps + 0.01);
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
    const file = path.join(outFolder(info), stampName(e.name) + '.mov'), f0 = Math.round(start * info.fps);
    if (e.time) {
      const r = await retimed(info, f0, n, e.time, o.speed);
      try { await writeClip(info, file, 0, r.n, async (g, f) => { await r.draw(g, f); if (e.over) { g.save(); e.over({ g, W: info.W, H: info.H, t: f / info.fps }); g.restore(); } }, 'Drawing the new speed', true); } finally { r.close(); }
      add.push([file, start, r.n / info.fps, 'video']); note = ` The sound under it stays as it is.${r.n < n - 1 ? ` It is ${(r.n / info.fps).toFixed(1)} seconds long, because the clip has no more footage ${e.time.back ? 'before' : 'after'} the playhead.` : ''}`;
    } else if (e.shot) {
      const v = await film(info, f0, n, e), draw = async (g, f) => { await v.go(f); g.save(); e.shot(Object.assign({ g, W: info.W, H: info.H, pic: v.pic, first: v.first() }, o, Effects.at(f / info.fps, n / info.fps))); g.restore(); };
      try { await writeClip(info, file, 0, n, $('person').checked ? await tuck(info, f0, n, draw) : draw, 'Drawing the effect', !$('person').checked); } finally { v.close(); }
      add.push([file, start, n / info.fps, 'video']);
    } else {
    const draw = (g, f) => { g.clearRect(0, 0, info.W, info.H); g.save(); e.cover(Object.assign({ g, W: info.W, H: info.H }, o, Effects.at(f / info.fps, n / info.fps))); g.restore(); };
    await writeClip(info, file, 0, n, $('person').checked ? await tuck(info, f0, n, draw) : draw, 'Drawing the effect');
    add.push([file, start, n / info.fps, 'video']);
    }
  }
  const s = soundOf($('sound').value);
  if (s) add.push([path.join(HERE, 'sounds', s.file), start, s.length, 'audio']);
  if (add.length) await files(add);
  say((e.text && !e.parts.length ? 'Text animation taken off.' : added(e.name)) + note + personNote);
});
changeable(() => ({ name: E[now].name, controls: readControls() }), s => { choose(named(E, s.name)); setControls(s.controls); });

choose(0);
requestAnimationFrame(frame);
