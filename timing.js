// Lines recordings up by their sound, and looks for mistakes in an edit. No app needed, so it can be tested.
(root => {
  const FINE = 100, COARSE = 10; // steps a second

  // How much louder the sound gets in each hundredth of a second. x: samples, rate of them a second
  function onsets(x, rate) {
    const hop = Math.round(rate / FINE), n = Math.floor(x.length / hop), e = new Float64Array(n), out = new Float32Array(n); let top = 0;
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * hop; k < (i + 1) * hop; k++) s += x[k] * x[k]; e[i] = s; if (s > top) top = s; }
    for (let i = 1; i < n; i++) out[i] = Math.max(0, Math.log((e[i] + top * 1e-4) / (e[i - 1] + top * 1e-4))); // hiss 40 dB below the loudest moment does not count
    return out;
  }
  const even = v => { let m = 0; for (const x of v) m += x; m /= v.length || 1; return v.map(x => x - m); };
  const alike = (a, b, lag) => { let s = 0; for (let i = Math.max(0, lag), to = Math.min(a.length, b.length + lag); i < to; i++) s += a[i] * b[i - lag]; return s; };
  // Two recordings of the same moment, as onsets: how many seconds after a does b start, or null when they do not sound alike
  function offset(a, b) {
    const thin = v => { const o = new Float32Array(Math.ceil(v.length / (FINE / COARSE))); v.forEach((x, i) => { o[Math.floor(i * COARSE / FINE)] += x; }); return even(o); }, A = thin(a), B = thin(b), all = [];
    if (Math.min(a.length, b.length) < FINE) return null; // less than a second
    for (let lag = 1 - B.length; lag < A.length; lag++) all.push([alike(A, B, lag), lag]);
    all.sort((p, q) => q[0] - p[0]);
    const x = even(a), y = even(b), seen = new Set(), found = [];
    for (const [, lag] of all) { // the best few places, looked at closely
      if ([-1, 0, 1].some(d => seen.has(lag + d))) continue; seen.add(lag); if (seen.size > 8) break;
      let best = [-Infinity, 0]; for (let f = lag * FINE / COARSE - 15; f <= lag * FINE / COARSE + 15; f++) { const s = alike(x, y, f); if (s > best[0]) best = [s, f]; } found.push(best);
    }
    found.sort((p, q) => q[0] - p[0]); const other = found.find(f => Math.abs(f[1] - found[0][1]) > FINE / 4);
    return found[0][0] > 0 && (!other || found[0][0] > other[0] * 1.35) ? found[0][1] / FINE : null;
  }

  const say = s => s < 0.995 ? `${Math.max(1, Math.round(s * 100)) / 100} s` : `${Math.round(s * 10) / 10} s`;
  // items: { kind: 'v' or 'a', from, to, path, name } in seconds. whole: length of an After Effects composition. Gives [{ at, to, gap, text }]
  function problems(items, fps, whole = 0, there = () => true) {
    const frame = 1 / fps, out = [], seen = items.filter(i => i.kind === 'v').sort((a, b) => a.from - b.from), end = k => Math.max(0, ...items.filter(i => i.kind === k).map(i => i.to)), lost = new Set(); let at = 0;
    if (!seen.length) return [{ at: 0, text: 'There is no picture on the timeline' }];
    seen.forEach(c => { if (c.from - at > frame / 2) out.push({ at, to: c.from, gap: true, text: `Black for ${say(c.from - at)}` }); at = Math.max(at, c.to); });
    if (whole - at > frame / 2) out.push({ at, text: `Black for the last ${say(whole - at)} of the composition` });
    seen.forEach(c => { if (c.to - c.from < frame * 1.5) out.push({ at: c.from, text: `"${c.name}" shows for a single frame` }); });
    items.forEach(c => { if (c.path && !there(c.path) && !lost.has(c.path)) { lost.add(c.path); out.push({ at: c.from, text: `The file of "${c.name}" is missing` }); } });
    if (end('a')) { const d = end('a') - at; if (d > frame * 1.5) out.push({ at, text: `The sound goes on ${say(d)} after the picture` }); else if (d < frame * -1.5) out.push({ at: end('a'), text: `No sound for the last ${say(-d)}` }); }
    return out.sort((a, b) => a.at - b.at);
  }

  const api = { onsets, offset, problems };
  root.Timing = api; if (typeof module === 'object') module.exports = api;
})(typeof window === 'object' ? window : globalThis);
