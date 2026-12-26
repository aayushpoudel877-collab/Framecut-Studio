// Puts the editor's own script on the voice: finds the pauses, matches the words that were heard, and spreads the rest by their length.
(function (root) {
  // samples: one channel of sound. Returns the parts with a voice as [start, end] in seconds; the gaps between them are the pauses.
  function voiced(samples, rate, least = 0.22) {
    const hop = Math.round(rate * 0.02), n = Math.floor(samples.length / hop), db = [];
    for (let i = 0; i < n; i++) { let e = 0; for (let j = i * hop; j < (i + 1) * hop; j++) e += samples[j] * samples[j]; db.push(10 * Math.log10(e / hop + 1e-9)); }
    const sorted = db.slice().sort((a, b) => a - b), quiet = sorted[Math.floor(n * 0.1)], loud = sorted[Math.floor(n * 0.92)], line = Math.max(quiet + (loud - quiet) * 0.4, loud - 28), parts = [];
    for (let i = 0; i < n; i++) if (db[i] > line) { const p = parts[parts.length - 1], t = i * 0.02; if (p && t - p[1] < least) p[1] = t + 0.02; else parts.push([t, t + 0.02]); }
    return parts.filter(p => p[1] - p[0] > 0.06); // shorter than that is a click or a knock
  }

  // The parts of a voice that no word covers, because they were not understood or are not in the script. A short sound that touches no word is a breath or a knock.
  // um(word): a word that is going to be cut, so a short sound beside it goes too
  function unheard(words, voice, um = () => false) {
    const out = [];
    voice.forEach(([a, b]) => {
      let at = a, left = 0; const add = (to, right) => { if (to - at >= 0.4 || (to - at > 0.04 && left + right > 0 && left >= 0 && right >= 0)) out.push({ s: at, e: to }); };
      words.filter(w => w.e > a && w.s < b).forEach(w => { const side = um(w) ? -1 : 1; add(w.s, side); if (w.e > at) { at = w.e; left = side; } }); add(b, 0);
    });
    return out;
  }
  // The longer ones of those, as [start, end], to tell the user about
  function missing(words, voice) {
    const out = []; unheard(words, voice).forEach(p => { const q = out[out.length - 1]; if (q && p.s - q[1] < 1 && !words.some(w => w.s > q[1] - 0.05 && w.s < p.s)) q[1] = p.e; else out.push([p.s, p.e]); });
    return out.filter(p => p[1] - p[0] >= 1.5);
  }

  const plain = t => root.Captions.roman(t).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');
  function alike(a, b) { // 0 to 1, by the letters that have to change
    if (a === b) return 1; if (!a || !b) return 0;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
    return 1 - row[b.length] / Math.max(a.length, b.length);
  }
  // An emoji goes with the word it is typed after, or at the start of a line with the word that follows
  const E = '(?![©®™])\\p{Extended_Pictographic}[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\u200d\\ufe0f]*', EMOJI = new RegExp(E, 'u'), FIRST = new RegExp(`^[ \\t]*((?:${E}[ \\t]*)+)(?=\\S)`, 'gmu'), ALONE = new RegExp(`\\s+(?=${E}[^\\p{L}\\p{N}\\s]*(\\s|$))`, 'gu');
  const split = text => text.replace(FIRST, (m, e) => e.replace(/\s/g, '')).replace(ALONE, '').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
  const apart = w => { const m = EMOJI.exec(w.t); return m ? [Object.assign({}, w, { t: w.t.replace(m[0], '') }), { t: m[0], s: (w.s + w.e) / 2, e: w.e }] : [w]; };
  // Only what is said: no subtitle numbers, times, speaker labels or [notes]
  const spoken = text => text.replace(/\r/g, '').replace(/^\uFEFF?\d+\s*\n(?=\s*\d+:\d+)/gm, '').replace(/^.*-->.*$/gm, '').replace(/^\s*[[(]?\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?[\])]?\s*/gm, '').replace(/^\s*speaker \w+:\s*/gim, '').replace(/\[[^\]\n]*\]|<[^>\n]*>/g, ' ').trim();

  // Which script word is which heard word: the best pairing that keeps both in order
  function pairs(mine, heard) {
    const A = mine.map(plain), B = heard.map(w => plain(w.t)), w = B.length + 1, best = new Float32Array((A.length + 1) * w), from = new Uint8Array((A.length + 1) * w), out = [];
    for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) {
      const like = alike(A[i - 1], B[j - 1]), at = i * w + j, take = like >= 0.6 ? best[at - w - 1] + like - 0.3 : -1;
      if (take >= best[at - w] && take >= best[at - 1]) { best[at] = take; from[at] = 1; } else if (best[at - w] >= best[at - 1]) { best[at] = best[at - w]; from[at] = 2; } else { best[at] = best[at - 1]; from[at] = 3; }
    }
    for (let i = A.length, j = B.length; i && j;) { const f = from[i * w + j]; if (f === 1) out.unshift([--i, --j]); else if (f === 2) i--; else j--; }
    return out;
  }

  // Spread words over the voice between two times. Pauses are matched to the ends of phrases.
  function spread(words, parts, a, b) {
    let list = parts.map(p => [Math.max(p[0], a), Math.min(p[1], b)]).filter(p => p[1] - p[0] > 0.04);
    if (!list.length) list = [[a, Math.max(b, a + 0.08 * words.length)]];
    while (list.length > words.length) { let k = 1; for (let i = 1; i < list.length; i++) if (list[i][0] - list[i - 1][1] < list[k][0] - list[k - 1][1]) k = i; list.splice(k - 1, 2, [list[k - 1][0], list[k][1]]); }
    const size = words.map(w => plain(w).length + 1.5), sum = [0]; size.forEach(s => sum.push(sum[sum.length - 1] + s));
    const long = list.map(p => p[1] - p[0]), all = long.reduce((x, y) => x + y, 0), n = words.length, m = list.length;
    // Choose how many words go in each part: close to its length, and ending on punctuation when it can
    const cost = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(Infinity)), cut = Array.from({ length: m + 1 }, () => new Int32Array(n + 1)); cost[0][0] = 0;
    for (let k = 1; k <= m; k++) for (let i = k; i <= n - (m - k); i++) for (let h = k - 1; h < i; h++) {
      const got = (sum[i] - sum[h]) / sum[n], want = long[k - 1] / all, c = cost[k - 1][h] + (got - want) ** 2 / (want + 0.02) + (k < m && !/[,.;:?!।—-]["”']?$/u.test(words[i - 1]) ? 0.09 : 0);
      if (c < cost[k][i]) { cost[k][i] = c; cut[k][i] = h; }
    }
    const out = []; for (let k = m, i = n; k; i = cut[k][i], k--) { const h = cut[k][i], [s, e] = list[k - 1], per = (e - s) / (sum[i] - sum[h]); out.unshift(...words.slice(h, i).map((t, x) => ({ t, s: s + (sum[h + x] - sum[h]) * per, e: s + (sum[h + x + 1] - sum[h]) * per }))); }
    return out;
  }

  // Returns the script as timed words, and how many of them were recognised in the voice
  function fit(text, heard, parts, length) {
    const mine = split(text); if (!mine.length) return { words: [], matched: 0, total: 0 };
    let link = pairs(mine, heard);
    if (link.length < mine.length * 0.25) link = []; // too little was understood to trust: use the pauses alone
    const out = [], first = parts.length ? parts[0][0] : 0, last = parts.length ? parts[parts.length - 1][1] : length; let i = 0, t = first;
    link.concat([[mine.length, -1]]).forEach(([to, h]) => {
      const end = h < 0 ? last : heard[h].s;
      if (to > i) out.push(...spread(mine.slice(i, to), parts, t, Math.max(end, t + 0.05 * (to - i))));
      if (h >= 0) { out.push({ t: mine[to], s: heard[h].s, e: heard[h].e }); t = heard[h].e; }
      i = to + 1;
    });
    return { words: root.Captions.tidy(out.flatMap(apart)), matched: link.length, total: mine.length };
  }

  const api = { voiced, unheard, missing, fit, pairs, split, spoken, EMOJI };
  root.Script = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? { Captions: require('./captions.js') } : window);
