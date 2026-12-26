// Fonts and presets. Data only: render.js draws them.
(function (root) {
  // file name = PostScript name, which After Effects needs. dev = the font used for Devanagari letters.
  const FONTS = {
    poppins:   { name: 'Poppins ExtraBold', file: 'Poppins-ExtraBold', dev: 'poppins' },
    semibold:  { name: 'Poppins SemiBold', file: 'Poppins-SemiBold', dev: 'semibold' },
    slant:     { name: 'Poppins Black Italic', file: 'Poppins-BlackItalic', dev: 'poppins' },
    archivo:   { name: 'Archivo Black', file: 'ArchivoBlack-Regular', dev: 'poppins' },
    anton:     { name: 'Anton', file: 'Anton-Regular', dev: 'khand' },
    sprint:    { name: 'Barlow Condensed Italic', file: 'BarlowCondensed-ExtraBoldItalic', dev: 'khand' },
    bowlby:    { name: 'Bowlby One', file: 'BowlbyOne-Regular', dev: 'modak' },
    titan:     { name: 'Titan One', file: 'TitanOne', dev: 'modak' },
    serif:     { name: 'DM Serif Display', file: 'DMSerifDisplay-Regular', dev: 'rozha' },
    serifit:   { name: 'DM Serif Display Italic', file: 'DMSerifDisplay-Italic', dev: 'rozha' },
    abril:     { name: 'Abril Fatface', file: 'AbrilFatface-Regular', dev: 'rozha' },
    editorial: { name: 'Instrument Serif Italic', file: 'InstrumentSerif-Italic', dev: 'rozha' },
    dafoe:     { name: 'Mr Dafoe', file: 'MrDafoe-Regular', dev: 'kalam' },
    yellowtail:{ name: 'Yellowtail', file: 'Yellowtail-Regular', dev: 'kalam' },
    pacifico:  { name: 'Pacifico', file: 'Pacifico-Regular', dev: 'kalam' },
    kaushan:   { name: 'Kaushan Script', file: 'KaushanScript-Regular', dev: 'kalam' },
    pirata:    { name: 'Pirata One', file: 'PirataOne-Regular', dev: 'rozha' },
    typewriter:{ name: 'Special Elite', file: 'SpecialElite-Regular', dev: 'semibold' },
    khand:     { name: 'Khand Bold (Nepali)', file: 'Khand-Bold', dev: 'khand' },
    rozha:     { name: 'Rozha One (Nepali)', file: 'RozhaOne-Regular', dev: 'rozha' },
    modak:     { name: 'Modak (Nepali)', file: 'Modak', dev: 'modak' },
    kalam:     { name: 'Kalam Bold (Nepali)', file: 'Kalam-Bold', dev: 'kalam' },
    baloo:     { name: 'Baloo 2 ExtraBold', file: 'Baloo2-ExtraBold', dev: 'baloo' },
    league:    { name: 'League Gothic', file: 'LeagueGothic-Regular', dev: 'khand' },
    bebas:     { name: 'Bebas Neue', file: 'BebasNeue-Regular', dev: 'khand' },
    classic:   { name: 'Instrument Serif', file: 'InstrumentSerif-Regular', dev: 'rozha' },
  };

  // font/side: key word font, other words' font. fill: [top, bottom]. up: 'key' or 'all' for capitals.
  const BASE = { cat: 'Glow', font: 'poppins', side: 'semibold', fill: ['#ffffff', '#ffffff'], other: '#ffffff', layout: 'stack', light: 'shadow', box: 'none', boxColor: '#ffffff', motion: 'rise', up: '', size: 1, y: 0.7, tilt: 0, max: 4, follow: false };
  const P = (name, cat, o) => Object.assign({}, BASE, { name, cat }, o);

  const PRESETS = [
    P('Red Alert', 'Glow', { font: 'slant', fill: ['#ff6a5a', '#ff1a1a'], light: 'glow', motion: 'punch' }),
    P('Ember', 'Glow', { font: 'serif', side: 'editorial', fill: ['#ffb066', '#ff6a00'], light: 'glow', motion: 'blur' }),
    P('Limelight', 'Glow', { font: 'abril', side: 'editorial', fill: ['#a4ff4f', '#17d92b'], light: 'glow' }),
    P('Moonlight', 'Glow', { fill: ['#ffffff', '#b9c4ff'], light: 'glow', motion: 'blur' }),
    P('Mint', 'Glow', { fill: ['#6dffb0', '#12c96b'], light: 'glow', motion: 'letters' }),
    P('Honey', 'Glow', { font: 'serif', fill: ['#ffe08a', '#ffa41b'], light: 'glow' }),
    P('Hot Pink', 'Glow', { font: 'slant', fill: ['#ff7ad0', '#ff1f9d'], light: 'glow', up: 'key', motion: 'whip' }),
    P('Violet Hour', 'Glow', { side: 'yellowtail', fill: ['#ff5fd2', '#9b5cff'], light: 'glow', motion: 'blur' }),
    P('Ice', 'Glow', { font: 'anton', side: 'editorial', fill: ['#e6fdff', '#6fe3f5'], light: 'glow', up: 'key' }),
    P('Acid', 'Glow', { font: 'bowlby', fill: ['#e2ff3d', '#8be000'], light: 'glow', up: 'key', motion: 'pop' }),
    P('Sunset', 'Glow', { font: 'serifit', side: 'editorial', fill: ['#ffd0b0', '#ff5a5a'], light: 'glow', motion: 'focus' }),
    P('Neon Sign', 'Neon', { font: 'dafoe', side: 'yellowtail', fill: ['#ff3b6b', '#ff3b6b'], light: 'neon', motion: 'flicker', size: 1.25 }),
    P('Neon Blue', 'Neon', { font: 'pacifico', side: 'yellowtail', fill: ['#2aa8ff', '#2aa8ff'], light: 'neon', motion: 'flicker' }),
    P('Chrome', 'Shine', { font: 'archivo', fill: ['#ffffff', '#7d8794'], light: 'shine' }),
    P('Gold Foil', 'Shine', { font: 'abril', side: 'editorial', fill: ['#fff0b8', '#c98a1b'], light: 'shine', motion: 'blur' }),
    P('Ruby', 'Shine', { font: 'abril', side: 'serifit', fill: ['#ff9aa8', '#d1122f'], light: 'shine' }),
    P('Viral Blue', 'Shine', { font: 'slant', fill: ['#8fd0ff', '#1268ff'], light: 'shine', motion: 'punch' }),
    P('Block 3D', '3D', { font: 'archivo', fill: ['#ffe45c', '#ffc400'], light: 'depth', up: 'key', motion: 'drop' }),
    P('Candy 3D', '3D', { font: 'titan', fill: ['#ff9ad5', '#ff4fae'], light: 'depth', motion: 'pop' }),
    P('Red 3D', '3D', { font: 'slant', fill: ['#ff5c5c', '#f01616'], light: 'depth', motion: 'punch', tilt: -4 }),
    P('Royal 3D', '3D', { font: 'bowlby', fill: ['#ffffff', '#cfe0ff'], light: 'depth', depth: '#1c4fd8', up: 'key', motion: 'flip' }),
    P('Editorial', 'Serif', { font: 'editorial', side: 'semibold', layout: 'line', motion: 'blur', size: 0.95, max: 5 }),
    P('Film Title', 'Serif', { font: 'serifit', side: 'serif', fill: ['#f6d58a', '#f6d58a'], layout: 'line', motion: 'focus', size: 0.8, max: 5 }),
    P('Love Letter', 'Script', { font: 'dafoe', side: 'editorial', fill: ['#ffd3ea', '#ff8fc4'], motion: 'blur', size: 1.25 }),
    P('Signature', 'Script', { font: 'yellowtail', side: 'yellowtail', motion: 'focus', size: 1.2 }),
    P('Brush', 'Script', { font: 'kaushan', side: 'semibold', fill: ['#ffcf5c', '#ff8a1f'], motion: 'whip', size: 1.1 }),
    P('Blackletter', 'Script', { font: 'pirata', fill: ['#79a8ff', '#2f62ff'], light: 'glow', motion: 'blur', size: 1.3 }),
    P('Sprint', 'Bold', { font: 'sprint', side: 'sprint', fill: ['#ff8a3c', '#ff4d12'], layout: 'poster', up: 'all', motion: 'whip' }),
    P('Poster', 'Bold', { font: 'anton', side: 'anton', fill: ['#ffb52e', '#ffb52e'], layout: 'poster', up: 'all', motion: 'roll', max: 5 }),
    P('Outline Echo', 'Bold', { font: 'archivo', light: 'echo', up: 'key' }),
    P('Thick Outline', 'Bold', { font: 'titan', side: 'titan', fill: ['#ffe23d', '#ffe23d'], light: 'outline', layout: 'line', up: 'all', motion: 'pop', max: 3 }),
    P('Glitch', 'Bold', { font: 'archivo', light: 'rgb', up: 'key', motion: 'flicker' }),
    P('One Word', 'Bold', { font: 'poppins', layout: 'one', light: 'shadow', motion: 'pop', max: 1, size: 1.05 }),
    P('Zigzag', 'Bold', { font: 'poppins', fill: ['#a9c8ff', '#5f8dff'], layout: 'zigzag', light: 'glow' }),
    P('Highlighter', 'Boxes', { font: 'serifit', fill: ['#111111', '#111111'], light: 'flat', box: 'marker', boxColor: '#ffe23d', motion: 'pop' }),
    P('Orange Tag', 'Boxes', { font: 'archivo', light: 'flat', box: 'solid', boxColor: '#ff5a1f', up: 'key', motion: 'pop', tilt: -3 }),
    P('Underline', 'Boxes', { box: 'underline', boxColor: '#ff9d2e' }),
    P('Circled', 'Boxes', { font: 'poppins', side: 'kaushan', box: 'circle', boxColor: '#ff4040' }),
    P('Frame', 'Boxes', { font: 'serif', side: 'editorial', box: 'frame', boxColor: '#ffffff', motion: 'focus' }),
    P('Glass Pill', 'Boxes', { font: 'semibold', side: 'semibold', layout: 'bubble', light: 'flat', box: 'glass', motion: 'rise', size: 0.6, max: 4 }),
    P('Follow Yellow', 'Follow', { font: 'poppins', side: 'poppins', other: '#ffffff', fill: ['#ffe23d', '#ffe23d'], layout: 'line', light: 'outline', follow: true, up: 'all', motion: 'pop', size: 0.72, max: 4 }),
    P('Follow Green', 'Follow', { font: 'anton', side: 'anton', fill: ['#3dff6e', '#3dff6e'], layout: 'line', light: 'outline', follow: true, up: 'all', motion: 'pop', size: 0.85, max: 4 }),
    P('Follow Box', 'Follow', { font: 'poppins', side: 'poppins', layout: 'line', light: 'shadow', box: 'solid', boxColor: '#7a4dff', follow: true, motion: 'pop', size: 0.68, max: 4 }),
    P('Typewriter', 'Follow', { font: 'typewriter', side: 'typewriter', layout: 'line', light: 'shadow', motion: 'type', size: 0.65, max: 6 }),
  ];

  const LAYOUTS = { stack: 'Big word stack', line: 'Lines', poster: 'Poster fill', one: 'One word', zigzag: 'Zigzag', bubble: 'Bubble' };
  const LIGHTS = { flat: 'None', shadow: 'Shadow', glow: 'Glow', neon: 'Neon', shine: 'Shine', depth: '3D depth', outline: 'Outline', echo: 'Echo', rgb: 'Colour split' };
  const BOXES = { none: 'None', solid: 'Solid', marker: 'Marker', underline: 'Underline', circle: 'Circle', frame: 'Frame', glass: 'Glass' };
  const MOTIONS = { cut: 'Cut', rise: 'Rise', blur: 'Blur in', pop: 'Pop', punch: 'Punch', drop: 'Bounce drop', flip: 'Flip', whip: 'Whip', roll: 'Slot roll', flicker: 'Flicker', letters: 'Letters rise', focus: 'Letters focus', type: 'Typewriter' };

  // A new colour with the shading the style had: as much lighter at the top as before
  function tint(fill, color) {
    const light = h => [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0), a = light(fill[0]), b = light(fill[1]);
    const k = a > b ? Math.min(0.7, (a - b) / (256 - b)) : 0, up = v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0');
    return ['#' + [1, 3, 5].map(i => up(parseInt(color.slice(i, i + 2), 16))).join(''), color];
  }
  // What each light does with the effect colour, and the colour it has when none is chosen
  const EFFECT = { shadow: ['Shadow', () => '#000000'], glow: ['Glow', s => s.fill[1]], neon: ['Glow', s => s.fill[1]], depth: ['Side', s => s.depth || s.fill[1]], outline: ['Outline', () => '#000000'], echo: ['Echo', s => s.fill[0]], rgb: ['Split', () => '#ff1744'] };

  const api = { tint, EFFECT, FONTS, PRESETS, BASE, LAYOUTS, LIGHTS, BOXES, MOTIONS };
  root.Styles = api; // the panel has Node too, so "module" alone does not mean Node
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === "undefined" ? {} : window);
