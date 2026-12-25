// Shared by the colour grade and auto-edit panels.
// ---------- reading footage ----------
function pipe(args, onData, format = 'rawvideo') {
  return new Promise((ok, no) => {
    const p = job = spawn(tools.ffmpeg, ['-v', 'error', ...args, '-f', format, '-'], { windowsHide: true });
    let err = '';
    p.stdout.on('data', onData);
    p.stderr.on('data', d => { err = (err + d).slice(-2000); });
    p.on('error', e => no(new Error(e.code === 'ENOENT' ? 'ffmpeg was not found. Run Install.bat again.' : e.message)));
    p.on('close', code => { job = null; stopped ? no(new Error('Cancelled.')) : code ? no(new Error(err.trim().split('\n').pop() || 'ffmpeg stopped')) : ok(); });
  });
}
// What a file is: size as shown, length, sound, and the filter that brings its colours to normal video colours.
async function facts(file) {
  const lines = [];
  await run(tools.ffmpeg.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1'), ['-v', 'error', '-show_entries', 'stream=codec_type,height,color_space,color_transfer:format=duration', '-of', 'compact=p=0', file], l => lines.push(Object.fromEntries(l.split('|').map(x => x.split('=')))));
  const v = lines.find(l => l.codec_type === 'video');
  if (!v) throw new Error('There is no picture in ' + path.basename(file));
  const hdr = /arib-std-b67|smpte2084/.test(v.color_transfer) ? 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv422p10le,' : '';
  const matrix = hdr || !v.color_space || v.color_space === 'unknown' ? (hdr || v.height >= 720 ? 'bt709' : 'bt601') : 'auto';
  return { hdr, matrix, sound: lines.some(l => l.codec_type === 'audio'), len: +(lines.find(l => l.duration) || {}).duration || 0 };
}
// Everything before the grade. The check and the final clip share it, so frame numbers and colours agree.
async function source(c, info) {
  const { hdr, matrix } = await facts(c.file), n = Math.max(1, Math.round((c.end - c.start) * info.fps));
  return {
    n, input: ['-ss', Math.max(0, c.from - 0.25 / info.fps).toFixed(4), '-i', c.file],
    // the last frame is repeated if the file ends a moment early, so no ungraded frame shows at the end
    filter: `${hdr}fps=${info.rate}:start_time=0,tpad=stop_mode=clone:stop_duration=1,`, matrix,
  };
}


// ---------- the person in the picture ----------
// input: ffmpeg arguments that end in a filter graph with the output [p]. Writes one small grey picture per frame: white where a person is.
async function findPerson(input, W, H, frames) {
  const k = 768 / Math.max(W, H), w = Math.round(W * k / 2) * 2, h = Math.round(H * k / 2) * 2, file = path.join(TMP, 'person.gray'), name = 'u2net_human_seg.onnx';
  const model = [path.join(os.homedir(), '.cache', 'hyperframes', 'background-removal', 'models', name), path.join(os.homedir(), '.cache', 'caption-panel', name)].find((f, i) => i || fs.existsSync(f));
  say('Finding the person', null);
  await new Promise((ok, no) => {
    const v = spawn(tools.ffmpeg, ['-v', 'error', ...input(w, h), '-map', '[p]', '-frames:v', frames, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { windowsHide: true });
    const p = job = spawn(tools.uv, ['run', '--no-project', '--python', '3.11', '--with', 'onnxruntime-directml==1.24.4', '--with', 'numpy', 'python', path.join(HERE, 'person.py'), model, w, h], { windowsHide: true });
    const out = fs.createWriteStream(file); let bad = '', err = '', got = 0;
    v.stdout.pipe(p.stdin); p.stdin.on('error', () => {}); v.stderr.on('data', d => { bad = (bad + d).slice(-1000); }); v.on('error', no); p.on('error', e => no(new Error(e.code === 'ENOENT' ? 'uv was not found. Run Install.bat again.' : e.message)));
    p.stdout.on('data', d => { got += d.length; say('Finding the person', got / (w * h * frames)); }); p.stdout.pipe(out);
    p.stderr.on('data', d => { const m = /STATUS (.*)/.exec(d); if (m) say(m[1], null); else err = (err + d).slice(-1000); });
    out.on('close', () => { v.kill(); job = null; stopped ? no(new Error('Cancelled.')) : got >= w * h ? ok() : no(new Error((bad || err).trim().split('\n').pop() || 'No picture was found under the captions.')); });
  });
  // Where the top of the person usually is, 0 to 1, so words can sit just behind the head
  const all = fs.readFileSync(file), n = Math.floor(all.length / (w * h)), tops = [];
  for (let f = 0; f < n; f += 5) for (let y = 0; y < h; y++) { let sum = 0; for (let x = 0; x < w; x += 2) sum += all[f * w * h + y * w + x]; if (sum / 255 > w * 0.05) { tops.push(y / h); break; } }
  tops.sort((a, b) => a - b);
  return { all, n, w, h, top: tops.length ? tops[Math.floor(tops.length / 2)] : null };
}
const behindHeight = p => p.top === null ? 0.4 : Math.max(0.14, Math.min(0.6, p.top + 0.035));
// Draws captions with the person in front. mode: 'all' words behind, or only the 'key' word.
function drawBehind(r, mode, person, W, H) {
  const back = document.createElement('canvas'), cut = document.createElement('canvas'), bg = (back.width = W, back.height = H, back.getContext('2d')), cg = (cut.width = person.w, cut.height = person.h, cut.getContext('2d')), px = cg.createImageData(person.w, person.h);
  let empty = false;
  return (g, t, f) => {
    const ops = r.ops(t);
    if (!ops.length) { if (empty) return false; empty = true; g.clearRect(0, 0, W, H); return true; }
    empty = false;
    // Only the key word: the lines under it go behind as well, or they would cover the face. Styles that follow the voice have no fixed key word, so all of it does.
    const key = ops[0].L.units.find(u => u.role === 'key'), hidden = o => mode === 'all' || r.moving || !key || o.key || (o.n || o).y > key.y + 1, at = Math.min(f, person.n - 1) * person.w * person.h;
    for (let i = 0; i < person.w * person.h; i++) px.data[i * 4 + 3] = person.all[at + i];
    cg.putImageData(px, 0, 0);
    r.draw(bg, ops.filter(hidden)); bg.save(); bg.globalCompositeOperation = 'destination-out'; bg.imageSmoothingQuality = 'high'; bg.drawImage(cut, 0, 0, W, H); bg.restore();
    r.draw(g, ops.filter(o => !hidden(o))); g.save(); g.globalCompositeOperation = 'destination-over'; g.drawImage(back, 0, 0); g.restore();
    return true;
  };
}
