// Turns timed words into captions. No DOM, so test/check.js can run it in Node.
(function (root) {
  const STOP = new Set(('a an the and or but so to of in on at for with is are was were be been am i you he she it we they me my your his her our their this that these those do does did have has had not no yes will would can could just very as if from by about what when how who ' +
    'र छ हो को का की मा ले लाई यो त्यो छन् थियो पनि त नै म तपाईं हामी है और के में से पर यह वह ये वो हैं था थी भी तो ही मैं आप हम एक ' +
    'ra cha chha ho ko ka ki ma le lai yo tyo pani ta nai hai aur ke mein se par yah vah ye vo ek').split(' '));
  const bare = s => s.toLowerCase().replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');

  // Trending captions drop commas and full stops but keep ? and !
  const clean = s => s.replace(/[,.;:।"“”]+$/u, '').replace(/^["“”]+/u, '');

  function keyIndex(words) {
    const picked = words.findIndex(w => w.k);
    if (picked >= 0) return picked;
    let best = 0, score = -1;
    words.forEach((w, i) => {
      const b = bare(w.t);
      const s = (STOP.has(b) ? 0 : 10) + (/\d/.test(b) ? 8 : 0) + Math.min([...b].length, 10) + i * 0.1;
      if (s > score) { score = s; best = i; }
    });
    return best;
  }

  // words: [{t, s, e, k?}] in seconds -> [{words, key, start, end}]
  function group(words, max) {
    const phrases = [], out = [];
    words.forEach((w, i) => {
      const p = words[i - 1];
      if (!p || w.s - p.e > 0.6 || /[.?!।]$/u.test(p.t)) phrases.push([]);
      phrases[phrases.length - 1].push(Object.assign({ i }, w));
    });
    phrases.forEach(ph => {
      // split evenly, so a phrase never leaves one lonely word at the end
      const split = n => Array.from({ length: n }, (_, k) => ph.slice(Math.round(k * ph.length / n), Math.round((k + 1) * ph.length / n)));
      let n = Math.ceil(ph.length / max);
      while (n < ph.length && split(n).some(c => c.length > max || (c.length > 1 && c.reduce((l, x) => l + x.t.length + 1, 0) > 31))) n++;
      split(n).forEach(c => out.push({ words: c, key: keyIndex(c), start: c[0].s }));
    });
    out.forEach((c, i) => {
      const next = out[i + 1], last = c.words[c.words.length - 1];
      c.end = Math.max(last.e, last.s + 0.15) + 0.35;
      if (next) c.end = Math.min(c.end, next.start);
    });
    return out.filter(c => c.end > c.start);
  }

  // Whisper sometimes returns overlapping or empty words. Put them in order with real lengths.
  function tidy(words) {
    let t = 0;
    return words.filter(w => w.t && w.t.trim()).map(w => {
      const s = Math.max(+w.s || 0, t), e = Math.max(+w.e || 0, s + 0.06);
      t = s + 0.03;
      return Object.assign({}, w, { t: w.t.trim(), s, e });
    });
  }

  const CONS = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'ny', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'w', श: 'sh', ष: 'sh', स: 's', ह: 'h', Z: 'z', F: 'f' };
  const VOW = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e' };
  const SIGN = { 'ा': 'aa', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
  const DIGIT = '०१२३४५६७८९';

  // shortcut: rule-based, so some words come out oddly spelled; the transcript stays editable.
  function roman(text) {
    return text.replace(/[\u0900-\u097F]+/g, word => {
      const u = []; // [consonant, vowel] pairs; vowel '*' is the unwritten "a"
      for (const c of word.normalize('NFD').replace(/ज\u093C/g, 'Z').replace(/फ\u093C/g, 'F').replace(/\u093C/g, '')) {
        const last = u[u.length - 1];
        if (CONS[c]) u.push([CONS[c], '*']);
        else if (SIGN[c] && last) last[1] = SIGN[c];
        else if (c === '्' && last) last[1] = '';
        else if (VOW[c]) u.push(['', VOW[c]]);
        else if ((c === 'ं' || c === 'ँ') && last) u.push(['n', '']);
        else if (DIGIT.includes(c)) u.push([String(DIGIT.indexOf(c)), '']);
      }
      const n = u.length;
      if (n > 1 && u[n - 1][1] === '*' && u[n - 2][1] !== '') u[n - 1][1] = '';
      for (let i = n - 2; i > 0; i--) // silent "a" between two spoken syllables: kamaraa -> kamraa
        if (u[i][1] === '*' && u[i][0] && u[i - 1][1] && u[i + 1][0] && !['', '*'].includes(u[i + 1][1])) u[i][1] = '';
      return u.map(([c, v]) => c + (v === '*' ? 'a' : v)).join('').replace(/aa/g, 'a');
    });
  }

  const stamp = t => {
    const ms = Math.round(t * 1000), p = (n, l) => String(n).padStart(l, '0');
    return p(Math.floor(ms / 3600000), 2) + ':' + p(Math.floor(ms / 60000) % 60, 2) + ':' + p(Math.floor(ms / 1000) % 60, 2) + ',' + p(ms % 1000, 3);
  };
  const srt = caps => caps.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.words.map(w => w.t).join(' ')}\n`).join('\n');

  // Subtitle file -> timed words. Each line's time is shared out by the length of its words.
  function fromSrt(text) {
    const sec = s => { const [h, m, r] = s.replace(',', '.').split(':'); return h * 3600 + m * 60 + +r; }, out = [];
    text.replace(/\r/g, '').split(/\n\s*\n/).forEach(b => {
      const m = /(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)[^\n]*\n([\s\S]+)/.exec(b); if (!m) return;
      const w = m[3].replace(/<[^>]*>|\{[^}]*\}/g, '').split(/\s+/).filter(Boolean), a = sec(m[1]), len = sec(m[2]) - a, all = w.reduce((s, x) => s + x.length + 1, 0); let t = a;
      w.forEach(x => { const e = t + len * (x.length + 1) / all; out.push({ t: x, s: t, e }); t = e; });
    });
    return tidy(out);
  }

  const api = { fromSrt, group, tidy, roman, srt, clean, keyIndex };
  root.Captions = api; // the panel has Node too, so "module" alone does not mean Node
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === "undefined" ? {} : window);
