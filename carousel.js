const T = Carousel.TEMPLATES, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let now = 0, from = performance.now(), wide = false, photos = [], o = Carousel.start(T[0]);
// One drawing surface for everything on screen, another for the finished clip
const small = document.createElement('canvas'), eye = Carousel.view(small);
const NAMES = ['speed', 'zoom', 'tilt', 'spin', 'corner', 'blur', 'curve', 'thick', 'shine', 'lamp'], CARD = ['shape', 'corner', 'kind', 'mirror', 'blur', 'curve', 'thick', 'shine', 'lamp', 'edge'];
Carousel.MATERIALS.forEach((m, i) => $('kind').add(new Option(m, i)));

function show(g, W, H, t, sec, opts) {
  if (small.width !== W || small.height !== H) { small.width = W; small.height = H; }
  if ($('behind').value) { g.fillStyle = backdrop(g, W, H); g.fillRect(0, 0, W, H); } else { g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, W, H); g.fillStyle = '#444444'; for (let y = 0; y < H; y += 20) for (let x = (y / 20 % 2) * 20; x < W; x += 40) g.fillRect(x, y, 20, 20); }
  const mode = opts === o ? $('person').value : '', seat = mode === 'around' ? { x: 0.5, chin: 0.56, half: W < H ? 0.32 : 0.12 } : null;
  eye.draw(t, sec, opts, seat, seat ? -1 : 0); g.drawImage(small, 0, 0);
  if (mode) standIn(g, W, H);
  if (seat) { eye.draw(t, sec, opts, seat, 1); g.drawImage(small, 0, 0); }
}
// A plain head and shoulders in the preview, where the person will be
function standIn(g, W, H) {
  const u = Math.min(W, H * 0.5625), x = W / 2, y = H * 0.56; g.fillStyle = '#8d97a5'; g.beginPath(); g.ellipse(x, y - u * 0.15, u * 0.115, u * 0.15, 0, 0, 7); g.fill();
  g.beginPath(); g.rect(x - u * 0.05, y - u * 0.05, u * 0.1, u * 0.15); g.moveTo(x - u * 0.31, y + u * 0.32); g.ellipse(x, y + u * 0.32, u * 0.31, u * 0.27, 0, Math.PI, 0); g.lineTo(x + u * 0.31, H); g.lineTo(x - u * 0.31, H); g.fill();
}
function backdrop(g, W, H) { const f = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H / 2, Math.hypot(W, H) * 0.6), c = $('a').value, up = [1, 3, 5].map(i => Math.min(255, parseInt(c.slice(i, i + 2), 16) + 46)); f.addColorStop(0, `rgb(${up})`); f.addColorStop(1, c); return f; }

const tiles = wall(T.map(t => t.name), (i, g, W, H, sec) => { if (!eye.count) for (let k = 0; k < 7; k++) eye.photo(k, Carousel.sample(k)); show(g, W, H, T[i], sec === null ? 0.9 : sec, Object.assign(Carousel.start(T[i]), { kind: 0 })); }, choose);
filter($('cats'), new Set(T.map(t => t.cat)), n => tiles.forEach((b, i) => { b.hidden = n !== 'All' && T[i].cat !== n; }));
function choose(i) { // a new layout keeps the card look
  now = i; o = Object.assign(Carousel.start(T[i]), Object.fromEntries(CARD.map(k => [k, o[k]])));
  tiles.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); sync(); ring(); $('where').textContent = T[i].name; from = performance.now();
}
const sync = () => { NAMES.forEach(n => { $(n).value = o[n]; }); $('stop').checked = o.stop; $('edge').value = o.edge; $('for-edge').hidden = o.kind !== 1; };
// Only layouts that turn around a middle can go around someone
function ring() { const can = !!T[now].place.R; $('person').options[1].disabled = !can; $('person').options[1].text = can ? 'Cards go around them' : 'Around them (rings and spirals only)'; if (!can && $('person').value === 'around') $('person').value = 'behind'; }
NAMES.forEach(n => { $(n).oninput = () => { o[n] = +$(n).value; }; });
$('kind').onchange = () => { o.kind = +$('kind').value; sync(); }; $('edge').oninput = () => { o.edge = $('edge').value; }; $('shape').onchange = () => { o.shape = +$('shape').value; }; $('stop').onchange = () => { o.stop = $('stop').checked; }; $('mirror').onchange = () => { o.mirror = $('mirror').checked; };
$('behind').onchange = () => { $('a').hidden = !$('behind').value; };
$('length').oninput = () => { $('seconds').textContent = $('length').value + ' s'; }; $('length').oninput();
$('wide').onclick = () => { wide = !wide; $('wide').setAttribute('aria-pressed', wide); $('preview').width = wide ? 960 : 540; $('preview').height = wide ? 540 : 960; };

// ---------- photos and videos ----------
const isPhoto = f => /\.(jpe?g|png|webp|heic|bmp|gif)$/i.test(f);
const load = file => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not open ' + path.basename(file))); i.src = 'file:///' + encodeURI(file.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F'); });
const folder = path.join(TMP, 'carousel');
// ffmpeg opens every format and turns phone photos the right way up. frames: how many to keep, at the timeline's speed
async function decode(file, name, rate, seconds, side, from = 0) {
  const dir = path.join(folder, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const hdr = isPhoto(file) ? '' : (await facts(file)).hdr;
  await run(tools.ffmpeg, ['-v', 'error', '-y', ...(from ? ['-ss', String(from)] : []), ...(seconds ? ['-t', String(seconds)] : []), '-i', file, '-vf', `${hdr}${seconds ? `fps=${rate},` : ''}scale=${side}:${side}:force_original_aspect_ratio=decrease:force_divisible_by=2`, ...(seconds ? [] : ['-frames:v', '1']), '-q:v', '3', path.join(dir, '%05d.jpg')]);
  return fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort().map(f => path.join(dir, f));
}
async function refresh() {
  eye.clear();
  for (let i = 0; i < (photos.length || 7); i++) eye.photo(i, photos.length ? photos[i].img : Carousel.sample(i));
  $('have').textContent = photos.length ? `${photos.length} chosen` : 'Coloured cards show until you choose'; $('clear').hidden = !photos.length;
  $('clips').textContent = '';
  photos.forEach((p, i) => {
    const li = document.createElement('li'), s = document.createElement('span'), box = document.createElement('div'); s.textContent = path.basename(p.file);
    [['Earlier', () => { photos.splice(i - 1, 0, photos.splice(i, 1)[0]); }, i === 0], ['Remove', () => { photos.splice(i, 1); }]].forEach(([n, f, off]) => { const b = document.createElement('button'); b.textContent = n; b.disabled = !!off; b.setAttribute('aria-label', `${n}: ${path.basename(p.file)}`); b.onclick = () => { f(); refresh(); }; box.append(b); });
    if (!isPhoto(p.file)) { // where the video starts inside its card
      const l = document.createElement('label'), n = document.createElement('input'); Object.assign(n, { type: 'number', min: 0, step: 0.5, value: p.from || 0 }); n.setAttribute('aria-label', `Start of ${path.basename(p.file)}, in seconds`); l.append('Starts at', n, 's');
      n.onchange = () => busy(async () => { const was = p.from; p.from = Math.max(0, +n.value || 0); try { p.img = await first(p); } catch (e) { p.from = was; await refresh(); throw e; } await refresh(); say(''); }); box.prepend(l);
    }
    li.append(s, box); $('clips').append(li);
  });
}
const first = async p => { const len = p.from && (await facts(p.file)).len; if (len && p.from > len - 0.1) throw new Error(`${path.basename(p.file)} is only ${len.toFixed(1)} seconds long.`); return load((await decode(p.file, 'look', 0, 0, 720, p.from))[0]); };
const take = async list => { for (let i = 0; i < list.length; i++) { const p = typeof list[i] === 'string' ? { file: list[i] } : list[i]; say('Opening ' + path.basename(p.file), i / list.length); photos.push({ file: p.file, from: p.from || 0, img: await first(p) }); } };
$('choose').onclick = () => busy(async () => {
  const got = await ask('Choose photos and videos', 'Photos and videos:*.jpg;*.jpeg;*.png;*.webp;*.heic;*.mp4;*.mov;*.m4v;*.mkv;*.webm,All files:*.*', true);
  if (photos.length + got.length > 50) throw new Error('A carousel holds up to 50 photos and videos.');
  await take(got);
  say(''); await refresh();
});
$('clear').onclick = () => { photos = []; refresh(); };
changeable(() => ({ name: T[now].name, o, controls: readControls(), photos: photos.map(p => ({ file: p.file, from: p.from })) }), async s => {
  const name = p => p.file || p, here = s.photos.filter(p => fs.existsSync(name(p))), gone = s.photos.filter(p => !here.includes(p)).map(p => path.basename(name(p))); photos = []; await take(here); await refresh();
  choose(named(T, s.name)); setControls(s.controls); o = Object.assign(Carousel.start(T[now]), s.o); sync(); return gone.length ? ` No longer on this computer: ${gone.join(', ')}.` : '';
});

$('add').onclick = () => busy(async () => {
  if (!photos.length) throw new Error('Choose your photos or videos first.');
  say('Reading the timeline', null);
  const t = T[now], opts = Object.assign({}, o), info = await readTimeline(), first = Math.round(await startAt() * info.fps), n = Math.round(+$('length').value * info.fps), solid = !!$('behind').value;
  const cv = document.createElement('canvas'), big = Carousel.view(cv), clips = []; cv.width = info.W; cv.height = info.H;
  const side = photos.length > 12 ? 1080 : 1440;
  try {
    for (let i = 0; i < photos.length; i++) {
      say('Preparing ' + path.basename(photos[i].file), i / photos.length); const video = !isPhoto(photos[i].file), list = await decode(photos[i].file, String(i), info.rate, video ? n / info.fps : 0, video ? 960 : side, photos[i].from);
      if (!list.length) throw new Error('Could not open ' + path.basename(photos[i].file)); big.photo(i, await load(list[0])); if (list.length > 1) clips.push([i, list]);
    }
    const file = path.join(outFolder(info, 'Carousels'), stampName(t.name) + '.mov');
    const mode = $('person').value; let at = 0, seat = null, half = 0;
    const draw = async (g, f) => {
      if (f !== at) { at = f; await Promise.all(clips.map(async ([i, list]) => big.photo(i, await load(list[f % list.length])))); } // short videos start again
      big.draw(t, f / info.fps, opts, seat && seat(f), half); if (half < 1) g.clearRect(0, 0, info.W, info.H); if (solid && half < 1) { g.fillStyle = backdrop(g, info.W, info.H); g.fillRect(0, 0, info.W, info.H); } g.drawImage(cv, 0, 0);
    };
    personNote = ''; let paint = draw;
    if (mode === 'behind') paint = await tuck(info, first, n, draw, !solid);
    const person = mode === 'around' && await tryPerson(() => personUnder(info, first, first + n));
    if (person) { // the far cards, then the hole where the person shows through, then the near cards
      seat = seats(person, n, info.fps);
      paint = async (g, f) => {
        half = -1; await draw(g, f); g.save(); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingQuality = 'high'; g.drawImage(person.cut(f), 0, 0, info.W, info.H); g.restore();
        half = 1; await draw(g, f);
      };
    }
    await writeClip(info, file, 0, n, paint, 'Drawing the carousel', solid && paint === draw);
    await files([[file, first / info.fps, n / info.fps, 'video']]);
    say(added(t.name, ' on the top track') + personNote);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); cv.width = cv.height = 1; }
});

function frame(ms) { const cv = $('preview'); if (!document.hidden) { show(cv.getContext('2d'), cv.width, cv.height, T[now], still ? 0.9 : (ms - from) / 1000, o); animateHover(ms); } requestAnimationFrame(frame); }
choose(0); refresh(); requestAnimationFrame(frame);
