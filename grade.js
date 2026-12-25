const L = Grade.LOOKS, SMALL = [64, 36];
let now = 1, checked = null; // checked: { key, shots, fixes, still: { W, H, data }, shot }
const plain = { gain: [1, 1, 1], lo: 0, hi: 1, top: 1, gamma: 1, curve: 0, sat: 1, skinTurn: 0 };

async function check(c, info, label) {
  const s = await source(c, info), meter = Grade.Meter(info.fps), size = SMALL[0] * SMALL[1] * 3;
  let rest = Buffer.alloc(0), seen = 0;
  await pipe([...s.input, '-an', '-vf', `${s.filter}scale=${SMALL.join(':')}:flags=area:in_color_matrix=${s.matrix}`, '-frames:v', s.n, '-pix_fmt', 'rgb24'], d => {
    rest = rest.length ? Buffer.concat([rest, d]) : d;
    let at = 0;
    for (; at + size <= rest.length; at += size) { meter.add(rest.subarray(at, at + size)); seen++; }
    rest = rest.subarray(at);
    say(label, seen / s.n);
  });
  if (!meter.shots.length) throw new Error('No picture could be read from ' + path.basename(c.file));
  return { source: s, shots: meter.shots, fixes: meter.shots.map(Grade.correction) };
}
async function still(c, s, info, frame) {
  const parts = [], k = Math.min(1, 640 / Math.max(info.W, info.H)), W = Math.round(info.W * k), H = Math.round(info.H * k);
  await pipe([...s.input, '-an', '-vf', `${s.filter}select=gte(n\\,${frame}),scale=${W}:${H}:force_original_aspect_ratio=decrease:in_color_matrix=${s.matrix},pad=${W}:${H}:-1:-1`, '-frames:v', '1', '-pix_fmt', 'rgba'], d => parts.push(d));
  return { W, H, data: new Uint8ClampedArray(Buffer.concat(parts)) };
}

// ---------- preview ----------
function paint(from, W, H, fix, look, strength, split) {
  const fn = Grade.grader(fix, look, strength), out = new ImageData(new Uint8ClampedArray(from), W, H), d = out.data, x0 = Math.round(W * split);
  for (let y = 0; y < H; y++) for (let x = x0; x < W; x++) { const i = (y * W + x) * 4, c = fn(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255); d[i] = c[0] * 255; d[i + 1] = c[1] * 255; d[i + 2] = c[2] * 255; }
  return out;
}
const scene = document.createElement('canvas'); scene.width = 360; scene.height = 640;
Scenes.show(scene.getContext('2d'), 360, 640, { cover() {} }, 0);
const picture = () => checked ? checked.still : { W: 360, H: 640, data: scene.getContext('2d').getImageData(0, 0, 360, 640).data };
const fixNow = () => checked ? checked.fixes[checked.shot] : plain;
let queued = false;
function draw() {
  $('amount').textContent = Math.round($('strength').value * 100) + '%';
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const p = picture(), cv = $('preview'), split = +$('split').value;
    cv.width = p.W; cv.height = p.H;
    const g = cv.getContext('2d');
    g.putImageData(paint(p.data, p.W, p.H, fixNow(), L[now], +$('strength').value, split), 0, 0);
    if (split > 0 && split < 1) { g.fillStyle = '#fff'; g.fillRect(Math.round(p.W * split) - 1, 0, 2, p.H); }
  });
}
let small = null; // the picture at tile size, cropped to fill
function shrink() {
  const p = picture(), a = document.createElement('canvas'), b = document.createElement('canvas'), k = Math.max(160 / p.W, 100 / p.H);
  a.width = p.W; a.height = p.H; a.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.data), p.W, p.H), 0, 0);
  b.width = 160; b.height = 100; const g = b.getContext('2d'); g.drawImage(a, (160 - p.W * k) / 2, (100 - p.H * k) * 0.35, p.W * k, p.H * k);
  small = g.getImageData(0, 0, 160, 100).data;
}
shrink();
const tile = (i, g) => g.putImageData(paint(small, 160, 100, fixNow(), L[i], 1, 0), 0, 0);
const tiles = wall(L.map(l => l.name), tile, i => choose(i));
function choose(i) { now = i; tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); draw(); }
$('strength').oninput = $('split').oninput = draw;

function show(result) {
  checked = result;
  shrink();
  tiles.forEach((b, i) => tile(i, b.querySelector('canvas').getContext('2d')));
  const box = $('found'); box.textContent = '';
  const h = document.createElement('p'); h.textContent = `${result.source.n} frames checked, ${result.shots.length === 1 ? '1 shot' : result.shots.length + ' shots'} found.`; box.append(h);
  const ul = document.createElement('ul'); box.append(ul);
  result.fixes.slice(0, 12).forEach((f, i) => { const li = document.createElement('li'); li.textContent = `Shot ${i + 1}: ${f.note}`; ul.append(li); });
  if (result.fixes.length > 12) { const li = document.createElement('li'); li.textContent = `and ${result.fixes.length - 12} more`; ul.append(li); }
  draw();
}

// ---------- work ----------
async function footage() {
  const info = await readTimeline(), [head, ...rows] = (await host('cpFootage()')).split('\n').map(l => l.split('\t'));
  return { info, head: +head[0], skipped: +head[1], list: rows.map(r => ({ id: +r[0], file: decodeURIComponent(r[1]), start: +r[2], end: +r[3], from: +r[4] })) };
}
const keyOf = (c, info) => [c.file, c.from, c.end - c.start, info.rate].join('|');
const under = f => { const c = f.list.find(c => c.start <= f.head + 0.001 && c.end > f.head + 0.001); if (!c) throw new Error('Put the playhead on a video clip, then try again. Photos and clips with changed speed cannot be graded here.'); return c; };
async function examine(c, f, label) {
  if (checked && checked.key === keyOf(c, f.info)) return checked;
  const r = await check(c, f.info, label), frame = Math.min(r.source.n - 1, Math.max(0, Math.floor((f.head - c.start) * f.info.fps + 0.01)));
  const at = c.end > f.head && c.start <= f.head ? frame : Math.floor(r.source.n / 2);
  r.key = keyOf(c, f.info); r.still = await still(c, r.source, f.info, at); r.shot = Math.max(0, r.shots.findIndex(s => at < s.to));
  show(r);
  return r;
}
$('check').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const f = await footage();
  await examine(under(f), f, 'Checking every frame');
  say('');
});
$('add').onclick = () => busy(async () => {
  say('Reading the timeline', null);
  const f = await footage(), all = $('place').value === 'all', list = all ? f.list : [under(f)], look = L[now], strength = +$('strength').value, out = [];
  if (!list.length) throw new Error('No video clips to grade. Photos and clips with changed speed cannot be graded here.');
  for (let i = 0; i < list.length; i++) {
    const c = list[i], of = list.length > 1 ? ` (clip ${i + 1} of ${list.length})` : '';
    const r = await examine(c, f, 'Checking every frame' + of);
    const luts = r.shots.map((s, k) => { const name = `grade-${k}.cube`; fs.writeFileSync(path.join(TMP, name), Grade.cube(Grade.grader(r.fixes[k], look, strength))); return `lut3d=${name}:enable='between(n,${s.from},${s.to - 1 + (k === r.shots.length - 1 ? 1e6 : 0)})'`; });
    const file = path.join(outFolder(f.info, 'Graded'), `${stampName(look.name)}${list.length > 1 ? ' ' + (i + 1) : ''}.mov`);
    // names without a folder, because a Windows path needs heavy escaping inside a filter
    try {
      await run(tools.ffmpeg, ['-v', 'error', '-y', '-progress', '-', ...r.source.input, '-an', '-sn', '-dn', '-map_metadata', '-1',
        '-vf', `${r.source.filter}scale=trunc(iw/2)*2:trunc(ih/2)*2:in_color_matrix=${r.source.matrix},format=gbrp16le,${luts.join(',')},scale=out_color_matrix=bt709:out_range=tv,format=yuv422p10le`,
        '-frames:v', r.source.n, '-c:v', 'prores_ks', '-profile:v', '2', '-qscale:v', '9', '-vendor', 'apl0', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', file],
      l => { if (l.startsWith('frame=')) say('Grading' + of, l.slice(6) / r.source.n); }, TMP);
    } catch (e) { fs.unlink(file, () => {}); throw e; }
    out.push({ id: c.id, path: file, start: c.start, end: c.end });
  }
  say('Placing it on the timeline', null);
  const json = path.join(TMP, 'graded.json');
  fs.writeFileSync(json, JSON.stringify(out));
  await host(`cpGraded(${JSON.stringify(json)})`);
  say(`${look.name} grade added to ${out.length === 1 ? '1 clip' : out.length + ' clips'}. The original is underneath.` + (all && f.skipped ? ` ${f.skipped} skipped: photos or clips with changed speed.` : ''));
});
choose(1);
