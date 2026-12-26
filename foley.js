// Which sound goes where, by fixed rules. Nothing here reads files or draws, so it can be tested.
(function (root) {
  // For each feel: sounds for a cut, for something that comes in, for fast movement, and what may lead up to a big moment
  const KITS = {
    Clean: { cut: ['transition-01', 'whoosh-12', 'transition-04', 'transition-07'], appear: ['pop-03', 'pop-06', 'click-05', 'pop-11'], move: ['whoosh-12', 'whoosh-03', 'whoosh-16'] },
    Punchy: { cut: ['whoosh-11', 'whoosh-15', 'transition-03', 'whoosh-12'], appear: ['pop-04', 'impact-05', 'pop-09'], move: ['whoosh-10', 'whoosh-11'], rise: ['riser-16', 'riser-18'] },
    Cinematic: { cut: ['whoosh-13', 'impact-13', 'whoosh-09', 'impact-18'], appear: ['impact-14', 'whoosh-16', 'cinematic-14'], move: ['whoosh-14', 'whoosh-13'], rise: ['riser-15', 'riser-17', 'riser-14'] },
    Funny: { cut: ['scifi-07', 'transition-05', 'whoosh-02'], appear: ['cartoon-01', 'cartoon-02', 'cartoon-05', 'cartoon-06'], move: ['scifi-07', 'scifi-08', 'cartoon-09'] },
    Digital: { cut: ['glitch-08', 'glitch-09', 'transition-02', 'glitch-10'], appear: ['click-03', 'scifi-07', 'tick-02'], move: ['scifi-08', 'whoosh-12'], rise: ['scifi-05'] },
    Paper: { cut: ['paper-04', 'paper-05', 'paper-06'], appear: ['paper-12', 'paper-17', 'paper-06'], move: ['paper-05', 'paper-02'] },
  };
  const GAP = { Few: 2.5, Normal: 0.8, Many: 0.3 }, POWER = { appear: 3, cut: 2, move: 1 };
  // How loud each kind is, in dB, under a voice of normal loudness. Every bundled sound has the same highest point.
  const LOUD = { pop: -13, tick: -17, click: -14, whoosh: -15, transition: -13, impact: -11, riser: -17, ding: -15, typing: -18, glitch: -14, paper: -12, camera: -13, cinematic: -13, scifi: -15, cartoon: -13, magic: -16, combat: -12, nature: -18, people: -14, everyday: -13 };

  // moments: [{ t, kind: 'cut' | 'appear' | 'move', why, id? }], seconds; id is a sound that belongs to it.
  // sounds: the list in sounds.json. busy: times that have a sound already. voice: [[from, to]] where someone talks. level: how far the voice is from normal, in dB.
  // Returns what to add, in order: { t, why, sound, at, db }; at is where the sound starts, so that its loudest moment falls on t.
  function place(moments, sounds, { feel = 'Clean', amount = 'Normal', busy = [], voice = [], level = 0, duck = true } = {}) {
    const kit = KITS[feel], gap = GAP[amount], turn = {}, taken = [], of = id => sounds.find(s => s.file === id + '.wav' || s.file === id);
    const near = (t, list, d) => list.some(x => Math.abs(x - t) < d), talks = t => voice.some(([a, b]) => t > a - 0.1 && t < b + 0.1);
    moments.filter(m => (amount === 'Many' || m.kind !== 'move') && !near(m.t, busy, gap - 1e-6)).sort((a, b) => POWER[b.kind] - POWER[a.kind] || a.t - b.t)
      .forEach(m => { if (!near(m.t, taken.map(x => x.t), gap - 1e-6)) taken.push(m); });
    const out = [], next = (kind, t) => { // the next one in turn that can still reach its loudest moment in time
      const list = kit[kind], from = turn[kind] || 0; let k = 0; while (k < list.length - 1 && of(list[(from + k) % list.length]).peak > t) k++;
      turn[kind] = from + k + 1; return of(list[(from + k) % list.length]);
    };
    const put = (m, sound, t, why, extra = 0) => out.push({ t, why, sound, at: Math.max(0, t - sound.peak), db: Math.round(LOUD[sound.cat] + level + extra + (duck && talks(t) ? -5 : 0)) });
    taken.sort((a, b) => a.t - b.t).forEach((m, i) => {
      const quiet = m.t - (i ? taken[i - 1].t : 0);
      if (kit.rise && m.kind === 'appear' && quiet > 4 && !near(m.t, busy, 4)) { const s = next('rise', m.t); put(m, s, m.t, 'Builds up to the next one'); }
      put(m, m.id && of(m.id) || next(m.kind, m.t), m.t, m.why);
    });
    return out;
  }

  // near, far: how much each small grey picture differs from the one before it, and from the one a tenth of a second before (0 to 255).
  // Returns the frames where the picture is cut, and those where something moves fastest.
  function scan(near, far, fps) {
    const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1] || 0, cuts = [], moves = [], calm = mid(far), reach = Math.round(fps * 0.6);
    near.forEach((d, i) => { if (i && d > 16 && d > 3.5 * mid(near.slice(Math.max(1, i - 8), i).concat(near.slice(i + 1, i + 9))) && !(i - cuts[cuts.length - 1] < fps / 5)) cuts.push(i); });
    far.forEach((d, i) => { if (d > Math.max(6, calm * 2.5) && !cuts.some(c => Math.abs(c - i) < fps * 0.4) && far.slice(Math.max(0, i - reach), i + reach + 1).every((x, k) => x < d || x === d && Math.max(0, i - reach) + k >= i)) moves.push(i); });
    return { cuts, moves };
  }
  // How loud someone talks, in dB from the level the sounds were set for
  function level(samples, rate, voice) {
    let e = 0, n = 0; voice.forEach(([a, b]) => { for (let i = Math.floor(a * rate); i < Math.min(samples.length, b * rate); i++) { e += samples[i] * samples[i]; n++; } });
    return n ? Math.max(-14, Math.min(4, 10 * Math.log10(e / n + 1e-9) + 18)) : 0;
  }
  const api = { KITS, GAP, LOUD, place, scan, level };
  root.Foley = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
