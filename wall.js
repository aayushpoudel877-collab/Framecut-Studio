// Shared by the transitions and effects panels: the tile wall, filters and sounds.
const SOUNDS = JSON.parse(fs.readFileSync(path.join(HERE, 'sounds', 'sounds.json'), 'utf8'));
const soundOf = id => SOUNDS.find(s => s.file === id + '.wav' || s.file === id);
// ---------- sounds you can hear ----------
let player = null;
function play(s, at) {
  if (player) player.pause();
  player = new Audio('sounds/' + s.file);
  player.currentTime = at || 0;
  player.play().catch(() => {});
}

function filter(box, names, apply) {
  const find = document.createElement('input'); let now = 'All';
  Object.assign(find, { type: 'search', placeholder: 'Search' }); find.setAttribute('aria-label', 'Search by name');
  const show = () => { apply(now); const q = find.value.trim().toLowerCase(); if (q) box.parentNode.querySelectorAll('#wall button, .sound').forEach(e => { e.hidden = e.hidden || !e.textContent.toLowerCase().includes(q); }); };
  const pick = n => { now = n; [...box.querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', x.textContent === n)); show(); };
  find.oninput = () => pick('All'); // a search looks everywhere
  ['All', ...names].forEach(n => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', n === 'All'); b.onclick = () => pick(n); box.append(b); });
  box.append(find);
}
// Tiles that move while the pointer or the keyboard is on them. show(i, g, W, H, seconds); seconds is null at rest.
let hover = null;
function wall(names, show, onPick, [W, H] = [160, 100]) {
  return names.map((name, i) => {
    const b = document.createElement('button'), cv = document.createElement('canvas'), label = document.createElement('span');
    cv.width = W; cv.height = H; label.textContent = name;
    b.append(cv, label);
    const g = cv.getContext('2d'), draw = t => show(i, g, W, H, t);
    draw(null);
    b.onmouseenter = b.onfocus = () => { hover = { draw, from: performance.now() }; };
    b.onmouseleave = b.onblur = () => { if (hover && hover.draw === draw) { hover = null; draw(null); } };
    b.onclick = () => onPick(i);
    $('wall').append(b);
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
const animateHover = ms => { if (hover) hover.draw((ms - hover.from) / 1000); };
function soundMenu() {
  $('sound').add(new Option('None', ''));
  SOUNDS.forEach(s => $('sound').add(new Option(s.name, s.file)));
}
async function files(list) {
  const clip = change && list.find(f => f[3] === 'video'); if (clip) return swap(clip[0], clip[2]); // its sound is on the timeline already
  const file = path.join(TMP, 'files.json');
  fs.writeFileSync(file, JSON.stringify(list));
  await host(`cpFiles(${JSON.stringify(file)})`);
}
