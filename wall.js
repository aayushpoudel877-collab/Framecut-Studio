// Shared by the panels with tiles: the wall, filters, favourites and sounds.
const SOUNDS = JSON.parse(fs.readFileSync(path.join(HERE, 'sounds', 'sounds.json'), 'utf8'));
const soundOf = id => SOUNDS.find(s => s.file === id + '.wav' || s.file === id);
const KINDS = { whoosh: 'Whooshes', transition: 'Swipes', impact: 'Impacts', riser: 'Risers', pop: 'Pops', click: 'Clicks', tick: 'Ticks', ding: 'Dings', typing: 'Typing', glitch: 'Glitches', paper: 'Paper and pen', camera: 'Camera and tape', cinematic: 'Cinematic', scifi: 'Sci-fi and tech', cartoon: 'Cartoon and game', magic: 'Magic', combat: 'Action and sport', nature: 'Nature and animals', people: 'People', everyday: 'Everyday' };
// ---------- sounds you can hear ----------
let player = null;
function play(s, at) {
  if (player) player.pause();
  player = new Audio('sounds/' + s.file);
  player.currentTime = at || 0;
  player.play().catch(() => {});
}

// Favourites and the looks used lately, by name, remembered for each panel
const listed = k => { try { return JSON.parse(localStorage.getItem(`${k} ${TOOL}`)) || []; } catch (e) { return []; } };
const enlist = (k, names) => localStorage.setItem(`${k} ${TOOL}`, JSON.stringify(names));
function filter(box, names, apply) {
  const tiles = box.parentNode.querySelector('#wall'), OWN = tiles ? ['Favourites', 'Recent'] : [], chips = {}; let now = 'All';
  const button = (text, work) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', false); b.onclick = work; return b; };
  const find = document.createElement('input'); Object.assign(find, { type: 'search', placeholder: 'Search' }); find.setAttribute('aria-label', 'Search by name');
  const pick = n => {
    now = n; Object.entries(chips).forEach(([k, b]) => b.setAttribute('aria-pressed', k === n));
    const own = OWN.includes(n) && listed(n), q = find.value.trim().toLowerCase(); apply(own ? 'All' : n);
    box.parentNode.querySelectorAll('#wall button').forEach(e => { const name = e.textContent; if (own && !own.includes(name) || q && !name.toLowerCase().includes(q)) e.hidden = true; e.style.order = n === 'Recent' ? own.indexOf(name) : ''; });
  };
  find.oninput = () => pick('All'); // a search looks everywhere
  ['All', ...OWN, ...names].forEach(n => box.append(chips[n] = button(n, () => pick(n)))); chips.All.setAttribute('aria-pressed', true);
  const tail = document.createElement('span'); tail.className = 'tail'; box.append(tail);
  if (tiles) {
    const chosen = () => tiles.querySelector('[aria-pressed=true]'), star = button('', () => {
      const n = chosen().textContent, f = listed('Favourites'); enlist('Favourites', f.includes(n) ? f.filter(x => x !== n) : [...f, n]); mark(); if (now === 'Favourites') pick(f.length === 1 && f[0] === n ? 'All' : now);
    });
    const mark = () => {
      const f = listed('Favourites'), c = chosen(), on = !!c && f.includes(c.textContent); star.disabled = !c; star.textContent = on ? '★' : '☆'; star.setAttribute('aria-pressed', on);
      [...tiles.children].forEach(b => b.classList.toggle('fav', f.includes(b.textContent))); OWN.forEach(n => { chips[n].hidden = !listed(n).length; });
    };
    star.setAttribute('aria-label', 'Favourite'); star.title = 'Keep this one in Favourites'; (document.querySelector('.transport') || tail).append(star);
    new MutationObserver(mark).observe(tiles, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] }); mark();
    document.querySelector('footer').addEventListener('click', e => { const c = chosen(); if (c && e.target.closest('.main')) { enlist('Recent', [c.textContent, ...listed('Recent').filter(x => x !== c.textContent)].slice(0, 12)); mark(); } });
    const all = button('Play all', () => { parade = parade === null ? performance.now() : null; all.setAttribute('aria-pressed', parade !== null); if (parade === null) redraw(); }); tail.append(all);
  }
  tail.append(find);
}
// Tiles that move while the pointer or the keyboard is on them. show(i, g, W, H, seconds); seconds is null at rest.
let hover = null, parade = null, tileAt = 0; const wallTiles = []; // parade: when "Play all" was pressed
const seeing = new IntersectionObserver(list => list.forEach(e => { const t = e.target.tile; if (e.isIntersecting && !t.seen) { t.seen = true; t.draw(null); } }), { rootMargin: '300px' }); // a tile is drawn when it is first scrolled to
const redraw = which => wallTiles.forEach((t, i) => { if (t.seen && (!which || which(i)) && !(hover && hover.draw === t.draw)) t.draw(null); });
function wall(names, show, onPick, [W, H] = [160, 100]) {
  return names.map((name, i) => {
    const b = document.createElement('button'), cv = document.createElement('canvas'), label = document.createElement('span');
    cv.width = W; cv.height = H; label.textContent = name;
    b.append(cv, label);
    const g = cv.getContext('2d'), draw = t => show(i, g, W, H, t);
    b.onmouseenter = b.onfocus = () => { hover = { draw, from: performance.now() }; };
    b.onmouseleave = b.onblur = () => { if (hover && hover.draw === draw) { hover = null; draw(null); } };
    const put = document.createElement('span'); put.className = 'put'; put.title = 'Put it on the timeline'; b.append(put); // + chooses it and presses the main button in one click
    b.onclick = e => { onPick(i); if (e.target === put) { const main = [...document.querySelectorAll('footer .main')].find(m => !m.hidden); if (main && !main.disabled) main.click(); else if (main && !locked) say('Press Listen to timeline first. Then + puts this style on your video.'); } };
    $('wall').append(b); const tile = { b, draw, seen: false }; b.tile = tile; wallTiles.push(tile); seeing.observe(b);
    return b;
  });
}
// The sliders and colours of a look. names: { id: [label, smallest, largest] }, colourNames: { id: label }
function knobs(box, set, colours, names, colourNames) {
  box.textContent = '';
  const add = (name, input, change) => { const a = document.createElement('label'), s = document.createElement('span'), o = document.createElement('output'); s.textContent = name; if (input.type === 'range') o.textContent = input.value; s.append(o); a.append(s, input); box.append(a); input.oninput = () => { change(input.value); if (input.type === 'range') o.textContent = input.value; }; };
  Object.keys(set).forEach(k => { const [name, lo, hi] = names[k], n = document.createElement('input'); Object.assign(n, { type: 'range', min: lo, max: hi, value: set[k] }); add(name, n, v => { set[k] = +v; }); });
  Object.keys(colours).forEach(k => { const n = document.createElement('input'); Object.assign(n, { type: 'color', value: colours[k] }); add(colourNames[k], n, v => { colours[k] = v; }); });
}
const animateHover = ms => {
  if (hover) hover.draw((ms - hover.from) / 1000);
  if (parade === null || locked) return;
  const seen = wallTiles.filter(({ b }) => { const r = b.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; }), stop = performance.now() + 10; // as many as fit in one frame, in turn
  for (let k = 0; k < seen.length && performance.now() < stop; k++) seen[tileAt++ % seen.length].draw((ms - parade) / 1000);
};
function soundMenu(menu = $('sound')) {
  menu.add(new Option('None', ''));
  Object.entries(KINDS).forEach(([cat, name]) => { const g = document.createElement('optgroup'); g.label = name; g.append(...SOUNDS.filter(s => s.cat === cat).map(s => new Option(s.name, s.file))); menu.add(g); });
}
async function files(list) {
  const clip = change && list.find(f => f[3] === 'video'); if (clip) return swap(clip[0], clip[2]); // its sound is on the timeline already
  const file = path.join(TMP, 'files.json');
  fs.writeFileSync(file, JSON.stringify(list));
  await host(`cpFiles(${JSON.stringify(file)})`);
}
