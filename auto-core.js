// Auto-edit without any app or page: find the beat, find the best moments, turn a template into a list of shots.
(function (root) {
  const unheard = (...a) => (root.Script || require('./script.js')).unheard(...a);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

  // ---------- the beat ----------
  // samples: one channel of sound. Returns seconds per beat, the first beat, and how loud each beat is.
  function beat(samples, rate) {
    const hop = Math.round(rate / 100), n = Math.floor(samples.length / hop), on = new Float32Array(n), loud = new Float32Array(n);
    let low = 0, wasLow = 0, wasHigh = 0;
    for (let i = 0; i < n; i++) {
      let a = 0, b = 0;
      for (let j = i * hop; j < (i + 1) * hop; j++) { low += (samples[j] - low) * 0.08; a += low * low; b += (samples[j] - low) ** 2; }
      a = Math.log(1 + 1000 * a / hop); const h = Math.log(1 + 1000 * b / hop);
      on[i] = Math.max(0, a - wasLow) * 2 + Math.max(0, h - wasHigh); loud[i] = Math.sqrt(low * low + b / hop); wasLow = a; wasHigh = h;
    }
    const level = mean(Array.from(on)); for (let i = 0; i < n; i++) on[i] -= level;
    let lag = 50, best = -Infinity;
    for (let l = 33; l <= 100; l++) { let s = 0; for (let i = l; i < n; i++) s += on[i] * on[i - l]; s *= Math.exp(-0.5 * (Math.log2(l / 52) / 0.6) ** 2); if (s > best) { best = s; lag = l; } }
    // Fit one steady grid to the whole song, so the last cut is as tight as the first
    let every = lag, first = 0; best = -Infinity;
    for (let p = lag * 0.98; p <= lag * 1.02; p += 0.01) for (let o = 0; o < p; o++) { let s = 0; for (let t = o; t < n; t += p) s += on[Math.round(t)] || 0; s /= n / p; if (s > best) { best = s; every = p; first = o; } }
    while (every < 42) every *= 2;
    while (every >= 84) every /= 2;
    const beats = [];
    for (let t = first; t + every <= n; t += every) { let s = 0; for (let i = Math.round(t); i < t + every; i++) s += loud[i] || 0; beats.push(s / every); }
    return { every: every / 100, first: first / 100, beats };
  }
  // Where to start the song so its biggest lift lands on the template's drop
  function songStart(song, dropBeat, length) {
    const b = song.beats, need = Math.ceil(length / song.every); let at = dropBeat, best = -Infinity;
    for (let i = dropBeat; i + need - dropBeat <= b.length; i++) { const s = mean(b.slice(i, i + 8)) - mean(b.slice(Math.max(0, i - 8), i)) + mean(b.slice(i, i + 8)) * 0.3; if (s > best) { best = s; at = i; } }
    return song.first + (at - dropBeat) * song.every;
  }

  // ---------- the best moments ----------
  // Feed it small RGB pictures, ten a second.
  function Scan(W, H, fps) {
    const s = { fps, move: [], light: [], sharp: [], x: [], y: [], len: 0 }; let last = null;
    s.add = px => {
      let d = 0, l = 0, e = 0, wx = 0, wy = 0, w = 0.001;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3, r = px[i], g = px[i + 1], b = px[i + 2], v = (r * 2 + g * 5 + b) / 8, m = last ? Math.abs(r - last[i]) + Math.abs(g - last[i + 1]) + Math.abs(b - last[i + 2]) : 0;
        d += m; l += v;
        const edge = x && y ? Math.abs(v - (px[i - 3] * 2 + px[i - 2] * 5 + px[i - 1]) / 8) + Math.abs(v - (px[i - W * 3] * 2 + px[i - W * 3 + 1] * 5 + px[i - W * 3 + 2]) / 8) : 0;
        e += edge;
        const skin = r > 70 && r > g * 1.15 && g > b * 1.02 && r < b * 3 && r - b < 130 ? 60 : 0, k = Math.min(m, 90) + edge * 0.3 + skin; // people, then movement, then detail
        const near = 1 - Math.abs(x / W - 0.5) * 0.8; wx += k * near * x; wy += k * near * y; w += k * near;
      }
      const n = W * H;
      s.move.push(d / n / 765); s.light.push(l / n / 255); s.sharp.push(e / n / 255); s.x.push((wx / w + 0.5) / W); s.y.push((wy / w + 0.5) / H);
      last = Uint8Array.from(px); s.len = s.move.length / fps;
    };
    return s;
  }
  function moments(s, span) { // every start time with a score; higher is better
    const n = clamp(Math.ceil(span * s.fps - 0.001), 1, s.move.length), sharp = mean(s.sharp) || 1, out = [], usual = s.move.slice().sort((a, b) => a - b)[Math.floor(s.move.length / 2)] || 0.001;
    for (let i = 0; i + n <= s.move.length; i += 2) {
      let cut = false, m = 0, l = 0, e = 0;
      for (let j = i; j < i + n; j++) { if (j > i && s.move[j] > 0.09 && s.move[j] > usual * 4) cut = true; m += s.move[j]; l += s.light[j]; e += s.sharp[j]; }
      m /= n; l /= n; e /= n;
      const edge = i < 3 || i + n > s.move.length - 3 ? 0.25 : 0; // the first and last moments of a clip are usually the camera being started and stopped
      out.push({ at: i / s.fps, score: Math.min(e / sharp, 1.4) + Math.min(m / 0.03, 1) * 0.7 - Math.max(0, m - 0.09) * 6 - (l < 0.12 || l > 0.88 ? 1 : 0) - edge - (cut ? 3 : 0) });
    }
    return out;
  }

  // ---------- speed ----------
  const RAMPS = { // speed at each point of the shot
    normal: () => 1, slow: () => 0.5, film: () => 0.7,
    velocity: p => 0.45 + 2.6 * Math.pow(Math.abs(2 * p - 1), 2.5),
    snap: p => p < 0.6 ? 0.4 : 0.4 + 2.2 * Math.sin((p - 0.6) / 0.4 * Math.PI),
    freeze: p => p < 0.55 ? 1.2 : 0,
  };
  // How much of the source has played at each of n frames (0 to 1), and the average speed
  function ramp(name, n) {
    const v = RAMPS[name], sum = [0]; for (let i = 0; i < n; i++) sum.push(sum[i] + v((i + 0.5) / n));
    return { map: sum.slice(0, n).map(x => x / sum[n]), rate: sum[n] / n };
  }

  // ---------- templates ----------
  // beats: shot lengths in beats, repeated. drop: the beat where the big moment lands. cuts: transitions in turn, "" is a plain cut.
  // fx: [effect, on which shots, strength]. over: drawn over the whole video. look: grade; early: grade before the drop.
  const T = [
    { name: 'Velocity', kind: 'Montage', about: 'Fast, slow, fast on every beat, with a flash and a shake on the drop.', beats: [2, 2, 1, 1, 2], drop: 8, cuts: ['Zoom in', '', 'Whip left', 'Beat punch'], at: 'White flash', ramp: 'velocity', look: 'Moody', strength: 0.75, fx: [['Shake', 'drop', 1], ['Beat zoom', 'late', 0.5]], title: 'Poster' },
    { name: 'Smooth slow-mo', kind: 'Montage', about: 'Slow motion that snaps to full speed as each cut arrives.', beats: [4, 2, 2], drop: 8, cuts: ['Blur through', 'Zoom in', 'Soft flash'], at: 'White flash', ramp: 'snap', look: 'Golden hour', strength: 0.7, fx: [['Punch in', 'drop', 0.7]], title: 'Signature' },
    { name: 'Beat sync', kind: 'Montage', about: 'A cut on every beat, double speed after the drop.', beats: [2, 2, 1, 1, 1, 1], late: [1, 1, 0.5, 0.5, 1], drop: 8, cuts: ['', 'Beat punch', '', 'White flash'], at: 'Camera flash', look: 'Vivid', strength: 0.6, fx: [['Punch in', 'all', 0.5]], title: 'One Word' },
    { name: 'Attitude', kind: 'Montage', about: 'Black and white slow motion that bursts into colour on the drop.', beats: [4, 4], late: [2, 2, 1, 1], drop: 8, cuts: ['Dip to black', '', 'Shake', '', 'Beat punch', '', '', 'Shake', '', 'White flash', '', 'Beat punch'], at: 'White flash', ramp: 'slow', early: 'Black and white', look: 'Teal and orange', strength: 0.9, fx: [['Earthquake', 'drop', 0.7], ['Beat zoom', 'late', 0.7]], over: [['Cinema bars', 0.8]], title: 'Red Alert' },
    { name: 'Glow up', kind: 'Montage', about: 'A soft, slow start, then rapid cuts after the drop.', beats: [4, 4], late: [1, 1, 1, 0.5, 0.5], drop: 8, cuts: ['Blur through', 'Zoom in', '', 'Whip right', ''], at: 'White flash', ramp: 'slow', lateRamp: 'velocity', early: 'Faded', look: 'Bright and airy', strength: 0.85, fx: [['Punch in', 'late', 0.6]], title: 'Hot Pink' },
    { name: 'Soft cinematic', kind: 'Montage', about: 'Long shots, slow camera, film grain and wide bars.', beats: [4, 4, 6], drop: 8, cuts: ['', 'Film burn', 'Dip to black'], at: 'Film burn', ramp: 'film', look: 'Teal and orange', strength: 0.7, fx: [['Slow push in', 'all', 0.5]], over: [['Cinema bars', 0.9], ['Film grain', 0.5]], title: 'Film Title' },
    { name: 'Mini vlog', kind: 'Montage', about: 'Five quick highlights first, then the day at an easy pace.', beats: [1, 1, 1, 1, 1, 3], late: [3, 2, 3], drop: 8, cuts: ['', '', '', '', '', 'Slide left', '', 'Zoom out'], at: 'Circle', look: 'Bright and airy', strength: 0.7, fx: [['Handheld', 'late', 0.5]], title: 'Editorial' },
    { name: 'Travel', kind: 'Montage', about: 'Whip pans that carry the eye from place to place.', beats: [2, 2, 2, 1, 1], drop: 8, cuts: ['Whip left', 'Whip up', 'Spin right', 'Whip right', 'Zoom in'], at: 'Twist zoom', look: 'Vivid', strength: 0.55, fx: [['Slow push in', 'all', 0.4]], title: 'Brush' },
    { name: 'Glitch hype', kind: 'Montage', about: 'Hard cuts, glitches and strobes for gaming, sport and dance.', beats: [1, 1, 2], late: [1, 0.5, 0.5], drop: 8, cuts: ['Glitch', '', 'TV static', ''], at: 'Glitch', look: 'Cool blue', strength: 0.9, fx: [['Shake', 'late', 0.6], ['Glitch hits', 'drop', 1]], title: 'Glitch' },
    { name: 'Memory rewind', kind: 'Montage', about: 'Old camcorder, warm film colours and tape glitches.', beats: [2, 3, 3], drop: 8, cuts: ['Old tape', '', 'Film burn'], at: 'Warm light leak', ramp: 'film', look: 'Vintage film', strength: 0.95, fx: [['Handheld', 'all', 0.6]], over: [['Film grain', 0.8], ['Dust', 0.8], ['Camcorder', 0.85]], title: 'Typewriter' },
    { name: 'Wedding film', kind: 'Montage', about: 'Slow motion, soft light and gentle light leaks.', beats: [4, 6, 4], drop: 8, cuts: ['Warm light leak', 'Blur through', 'Soft flash'], at: 'Warm light leak', ramp: 'slow', look: 'Soft wedding', strength: 0.9, fx: [['Slow push in', 'all', 0.35]], over: [['Dust', 0.6]], title: 'Love Letter' },
    { name: 'Photo dump', kind: 'Photos', about: 'Prints land on top of each other on the beat.', beats: [1, 1, 2], drop: 8, cuts: [''], at: 'Camera flash', look: 'Natural', strength: 0.5, layout: 'print', fx: [], hit: 'click-09', title: 'Follow Box' },
    { name: 'Photo in a photo', kind: 'Photos', about: 'Zooms through each picture into the next, without end.', beats: [2], drop: 8, cuts: [''], at: '', look: 'Natural', strength: 0.5, layout: 'nest', fx: [], hit: 'whoosh-08', title: 'Highlighter' },
    { name: 'Year recap', kind: 'Photos', about: 'One long opening, then the whole year in rapid flashes.', beats: [8], late: [1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5], drop: 8, cuts: ['', 'Beat punch', ''], at: 'White flash', look: 'Golden hour', strength: 0.55, fx: [['Slow push in', 'all', 0.6]], title: 'Gold Foil' },
    { name: 'Bold business', kind: 'Talking', about: 'Pauses removed, punch-ins on every cut, big captions with a yellow key word.', zoom: [1, 1.16, 1.06, 1.22], max: 2.8, look: 'Moody', strength: 0.35, caps: 'Follow Yellow', cuts: [''] },
    { name: 'High energy', kind: 'Talking', about: 'Punch-ins with sounds, flashes and bright 3D captions.', zoom: [1, 1.2, 1.08, 1.28], max: 2.2, look: 'Vivid', strength: 0.45, caps: 'Block 3D', cuts: ['Beat punch', '', 'White flash', ''], hit: 'pop-06' },
    { name: 'Clean talk', kind: 'Talking', about: 'Calm cuts, natural colour and quiet captions.', zoom: [1, 1.08], max: 5, look: 'Natural', strength: 1, caps: 'Glass Pill', cuts: [''], push: 0.25 },
    { name: 'Documentary talk', kind: 'Talking', about: 'Slow zooms, film colour, wide bars and serif captions.', zoom: [1, 1.12], max: 6, look: 'Teal and orange', strength: 0.55, caps: 'Editorial', cuts: ['', '', 'Dip to black'], push: 0.45, over: [['Cinema bars', 0.6], ['Film grain', 0.45]] },
    { name: 'Gym power', kind: 'Montage', about: 'Heavy hits, hard shakes and embers for training and sport.', beats: [2, 1, 1, 2], late: [1, 1, 0.5, 0.5], drop: 8, cuts: ['Beat punch', '', 'Shake', 'White flash'], at: 'Camera flash', ramp: 'velocity', look: 'Bleach bypass', strength: 0.85, fx: [['Earthquake', 'drop', 0.8], ['Beat zoom', 'late', 0.6]], over: [['Embers', 0.6]], title: 'Sprint' },
    { name: 'Luxury reveal', kind: 'Montage', about: 'Slow light, dark fades and one bright reveal. Cars, homes, watches.', beats: [4, 4], late: [2, 2, 4], drop: 8, cuts: ['Dip to black', 'Lens streak', '', 'Blur through'], at: 'Lens streak', ramp: 'slow', look: 'Golden hour', strength: 0.7, fx: [['Slow push in', 'all', 0.6]], over: [['Cinema bars', 0.7], ['Dust', 0.5]], title: 'Gold Foil' },
    { name: 'Product drop', kind: 'Montage', about: 'Quick details first, then the whole product on the drop.', beats: [1, 1, 1, 1, 2, 2], late: [2, 2, 1, 1], drop: 8, cuts: ['Zoom in', 'Slide left', 'Zoom out', 'Slide up'], at: 'White flash', ramp: 'snap', look: 'Natural', strength: 1, fx: [['Punch in', 'drop', 0.8]], title: 'Block 3D' },
    { name: 'Food close-up', kind: 'Montage', about: 'Warm, bright and slow, with soft circles between dishes.', beats: [3, 3, 2], drop: 8, cuts: ['Circle', 'Blur through', 'Zoom in'], at: 'Warm light leak', ramp: 'slow', look: 'Vivid', strength: 0.6, fx: [['Slow push in', 'all', 0.5]], title: 'Brush' },
    { name: 'Night drive', kind: 'Montage', about: 'Blue night colours, streaks of light and glitches on the beat.', beats: [2, 2, 1, 1], late: [1, 1, 0.5, 0.5], drop: 8, cuts: ['Speed lines', '', 'Blue light leak', 'Whip right'], at: 'Lens streak', ramp: 'velocity', look: 'Night', strength: 0.6, fx: [['Glitch hits', 'drop', 0.7], ['Handheld', 'all', 0.5]], over: [['Dark edges', 0.6]], title: 'Neon Blue' },
    { name: 'Party lights', kind: 'Montage', about: 'Coloured strobes and spins for events and dance floors.', beats: [1, 1, 2], late: [0.5, 0.5, 1], drop: 8, cuts: ['', 'Spin right', '', 'Camera flash'], at: 'Pink light leak', look: 'Vivid', strength: 0.8, fx: [['Colour strobe', 'drop', 0.6], ['Beat zoom', 'late', 0.7]], over: [['Edge glow', 0.6]], title: 'Neon Sign' },
    { name: 'Paper collage', kind: 'Photos', about: 'Photos torn from paper that land on each other. Handmade and playful.', beats: [2, 1, 1], drop: 8, cuts: ['Torn paper', '', 'Ink'], at: 'Torn paper', look: 'Faded', strength: 0.5, layout: 'print', fx: [], hit: 'click-09', title: 'Highlighter' },
    { name: 'Love story', kind: 'Photos', about: 'Soft photos with hearts, sparkles and light leaks.', beats: [4, 2, 2], drop: 8, cuts: ['Heart', 'Warm light leak', 'Blur through'], at: 'Pink light leak', look: 'Soft wedding', strength: 0.85, fx: [['Slow push in', 'all', 0.5]], over: [['Sparkles', 0.5]], title: 'Love Letter' },
    { name: 'Interview', kind: 'Talking', about: 'Long, steady shots with a gentle zoom, natural colour and a highlighted word.', zoom: [1, 1.1, 1.04], max: 6, look: 'Natural', strength: 1, caps: 'Highlighter', cuts: ['', '', '', 'Blur through'], push: 0.35 },
    { name: 'Coach', kind: 'Talking', about: 'Warm colour, firm punch-ins and gold captions.', zoom: [1, 1.18, 1.08, 1.24], max: 3, look: 'Golden hour', strength: 0.6, caps: 'Gold Foil', cuts: ['', 'Beat punch', '', 'Zoom in'], hit: 'whoosh-05' },
    { name: 'Tech review', kind: 'Talking', about: 'Cool colour, quick zooms, small glitches and neon captions.', zoom: [1, 1.16, 1.06, 1.26], max: 2.6, look: 'Cool blue', strength: 0.6, caps: 'Neon Blue', cuts: ['', 'Glitch', '', 'Zoom in'], hit: 'click-07' },
    { name: 'Story time', kind: 'Talking', about: 'Sunset colour, a slow push and typed captions for personal stories.', zoom: [1, 1.12, 1.06], max: 4.5, look: 'Sunset', strength: 0.45, caps: 'Typewriter', cuts: ['', '', 'Warm light leak'], push: 0.4, over: [['Dark edges', 0.5]] },
  ];

  // ---------- planning ----------
  // clips: [{ len seconds (Infinity for a photo), scan }]. Returns shots measured in frames.
  function montage(t, clips, { fps, every, length, turn = 0 }) {
    const shots = [], used = clips.map(() => []), total = Math.round(length * fps);
    let b = 0, i = 0, k = 0;
    while (Math.round(b * every * fps) < total - 6) {
      const late = b >= t.drop, list = late && t.late || t.beats, from = Math.round(b * every * fps);
      if (late && !shots.some(s => s.late)) k = 0;
      let next = b + list[k++ % list.length];
      if (!late && next > t.drop) next = t.drop;
      let to = Math.min(total, Math.round(next * every * fps)); if (total - to <= 6) to = total;
      shots.push({ from, frames: to - from, late, drop: late && !shots.some(s => s.late) }); b = next; i++;
    }
    // Best moment first, second best on the drop, the rest in the order the clips were added
    const ramps = shots.map(s => ramp(s.late && t.lateRamp || t.ramp || 'normal', s.frames));
    const order = shots.map((s, n) => n).sort((x, y) => (y === 0) * 2 + shots[y].drop - (x === 0) * 2 - shots[x].drop || x - y);
    order.forEach(n => {
      const s = shots[n], need = s.frames / fps * ramps[n].rate; let best = null;
      clips.forEach((c, ci) => {
        const least = Math.min(...used.map(u => u.length)), prefer = (used[ci].length - least) * 1.2 + (n && !s.drop ? ((ci - n - turn) % clips.length + clips.length) % clips.length * 0.15 : 0) + ((shots[n - 1] || {}).clip === ci || (shots[n + 1] || {}).clip === ci ? 0.8 : 0);
        const still = !isFinite(c.len), span = still ? 0 : Math.min(need, c.len), list = still ? [{ at: 0, score: 1 }] : moments(c.scan, span);
        if (!list.length) list.push({ at: 0, score: 0 });
        list.forEach(m => {
          const over = still ? used[ci].length : used[ci].reduce((x, u) => x + Math.max(0, Math.min(u[1], m.at + span) - Math.max(u[0], m.at)), 0) / (span || 1);
          const score = m.score - prefer - over * 2 + (turn ? Math.abs(Math.sin((m.at + 1) * 12.9 * turn + ci)) * 0.6 : 0);
          if (!best || score > best.score) best = { score, clip: ci, at: m.at, span };
        });
      });
      used[best.clip].push([best.at, best.at + best.span]);
      Object.assign(s, { clip: best.clip, at: best.at, span: best.span, map: ramps[n].map, look: s.late || !t.early ? t.look : t.early, zoom: 1 });
    });
    return finish(t, clips, shots, fps, total);
  }

  // Talking: words are [{ t, s, e, clip }] with times inside their clip. Only silence and "um" are cut. A voice without words stays in: clip.voice has the parts of the clip with a voice, as [start, end].
  // keep: nothing at all is cut
  function talk(t, clips, words, { fps, length, keep }) {
    const parts = [], um = w => /^(um+|uh+|erm+|hmm+|aa+|अँ+|उम्+)[,.…]*$/i.test(w.t.trim());
    const all = clips.flatMap((c, clip) => {
      const mine = words.filter(w => w.clip === clip), said = mine.filter(w => !um(w)), rest = !c.voice ? [] : keep ? unheard(said, [[0, c.len]]) : unheard(mine, c.voice, um);
      return said.concat(rest.flatMap(({ s, e }) => { const n = Math.ceil((e - s) / t.max), d = (e - s) / n; return Array.from({ length: n }, (_, i) => ({ t: '', mute: true, clip, s: s + i * d, e: s + (i + 1) * d, first: e - s < 1 ? false : undefined })); })).sort((a, b) => a.s - b.s);
    });
    all.forEach(w => {
      const p = parts[parts.length - 1], q = p && p.words[p.words.length - 1];
      if (p && p.clip === w.clip && w.s - q.e < 0.32 && (w.e - p.words[0].s <= t.max || w.first === false)) p.words.push(w); else parts.push({ clip: w.clip, words: [w] });
    });
    const shots = []; let at = 0;
    parts.forEach((p, n) => {
      if (at / fps > length) return;
      const a = p.words[0], z = p.words[p.words.length - 1], was = parts[n - 1], next = parts[n + 1];
      const before = was && was.clip === p.clip ? was.words[was.words.length - 1].e : 0, after = next && next.clip === p.clip ? next.words[0].s : clips[p.clip].len;
      const from = Math.max(0, a.s - clamp((a.s - before) / 2, 0, 0.09)), to = Math.min(clips[p.clip].len, z.e + clamp((after - z.e) / 2, 0, 0.14)), frames = Math.max(3, Math.round((to - from) * fps));
      shots.push({ from: at, frames, clip: p.clip, at: from, span: frames / fps, map: Array.from({ length: frames }, (_, i) => i / frames), look: t.look, zoom: t.zoom[n % t.zoom.length], push: t.push, words: p.words.filter(w => !w.mute).map(w => Object.assign({}, w, { s: at / fps + w.s - from, e: at / fps + w.e - from })) });
      at += frames;
    });
    return finish(t, clips, shots, fps, at);
  }

  function finish(t, clips, shots, fps, total) {
    const joins = [], sounds = [];
    shots.forEach((s, i) => {
      const c = clips[s.clip], a = Math.floor(s.at * 10), b = Math.max(a + 1, Math.ceil((s.at + s.span) * 10));
      s.x = c.scan ? mean(c.scan.x.slice(a, b)) || 0.5 : 0.5; s.y = c.scan ? mean(c.scan.y.slice(a, b)) || 0.5 : 0.5;
      if (!i) return;
      let name = s.drop ? t.at : t.cuts[(i - 1) % t.cuts.length]; if (t.calm && /flash|leak/i.test(name) && joins.some(j => j.name === name)) name = ''; const room = Math.min(s.frames, shots[i - 1].frames) * 0.8;
      if (name) joins.push({ name, cut: s.from, room });
      else if (t.hit) sounds.push({ id: t.hit, at: s.from / fps });
      if (s.drop) { sounds.push({ id: 'impact-10', at: s.from / fps }); if (s.from / fps > 2) sounds.push({ id: 'riser-01', at: s.from / fps }); }
    });
    return { template: t, shots, joins, sounds, fps, total };
  }

  const api = { beat, songStart, Scan, moments, ramp, TEMPLATES: T, montage, talk };
  root.Auto = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
