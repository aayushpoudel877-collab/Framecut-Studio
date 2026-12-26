// The looks for shapes. Each one is a recipe: layers from the bottom up, made of After Effects' own effects.
// Values are numbers, or formulas in text. After Effects gets the formulas as expressions, so the look follows the shape and its sliders.
(function (root) {
  const BLUR = 'ADBE Gaussian Blur 2', MAP = 'ADBE Displacement Map', TURB = 'ADBE Turbulent Displace', MOVE = 'ADBE Geometry2', TINT = 'ADBE Tint', EXPO = 'ADBE Exposure2', SOLID = 'ADBE Solid Composite', FOUR = 'ADBE 4ColorGradient', RAMP = 'ADBE Ramp', SWEEP = 'CC Light Sweep', NOISE = 'ADBE Noise2', HLS = 'ADBE Color Balance (HLS)', VIVID = 'ADBE Vibrance', ROUGH = 'ADBE Roughen Edges', BLINDS = 'ADBE Venetian Blinds';
  const white = [1, 1, 1, 1], black = [0, 0, 0, 1], grey = k => [k, k, k, 1], mid = '[cx,cy]';
  const soft = n => [BLUR, { 1: n, 2: 1, 3: 0 }], frost = n => [BLUR, { 1: n, 2: 1, 3: 1 }], grain = (n, colour = 0) => [NOISE, { 1: n, 2: colour, 3: 1 }];
  const four = (c, more) => [FOUR, Object.assign({ 1: '[p0[0],p0[1]]', 2: c[0], 3: '[p1[0],p1[1]]', 4: c[1], 5: '[p2[0],p2[1]]', 6: c[2], 7: '[p3[0],p3[1]]', 8: c[3], 9: 100, 10: 0, 13: 100, 14: 1 }, more)];
  const drift = (c, far, more) => { const at = k => `[cx+Math.cos(t*speed/40+${k})*w*${far},cy+Math.sin(t*speed/40+${k})*h*${far}]`; return four(c, Object.assign({ 1: at(0), 3: at(1.57), 5: at(4.71), 7: at(3.14) }, more)); };

  const shade = { fill: black, fx: [soft('(50+shadow)*u')], move: [0, '16*u'], opacity: 'shadow' };
  const lift = [EXPO, { 3: '-Math.log(1-shadow/100)/Math.LN2', 4: 0, 5: 1, 22: 1 }]; // the shadow also lies behind the glass: brighten it back
  const tint = (c, k) => [SOLID, { 1: `100-${k}`, 2: c, 3: 100, 4: 1 }];
  const bend = [MAP, { 1: '#edge', 2: 1, 3: '-bend/100*m', 4: 2, 5: '-bend/100*m', 6: 1 }];
  const rim = { line: white, width: '2.6*u', fx: [four([white, grey(0.22), grey(0.22), grey(0.8)])], mode: 'ADD', opacity: 'light' };
  const sheen = { line: white, width: '20*u', fx: [soft('30*u')], clip: true, mode: 'ADD', opacity: 'light*.45' };
  // How far to look sideways at each point, as colours: red across, green down, middle grey is no change. Four soft copies of the shape make the edge.
  const push = (c, x, y, mode) => ({ fill: c, fx: [soft('m*width/160')], move: [x, y], mode });
  const EDGE = { edge: { base: grey(0.5), parts: [push([0.5, 0, 0, 1], 'm*width/500', 0, 'ADD'), push([0.5, 0, 0, 1], '-m*width/500', 0, 'SUBTRACT'), push([0, 0.5, 0, 1], 0, 'm*width/500', 'ADD'), push([0, 0.5, 0, 1], 0, '-m*width/500', 'SUBTRACT')] } };
  const RIBS = { edge: { base: grey(0.5), parts: [], fx: [[RAMP, { 1: [0, 0], 2: [0, 0.5, 0.5, 1], 3: '[W,0]', 4: [1, 0.5, 0.5, 1], 5: 1, 6: 0, 7: 0 }], ['ADBE Tile', { 1: '[size*u,H/2]', 2: 'size*u*200/W', 3: 100, 4: 100, 5: 100, 6: 0 }]] } };

  // A line that shines: a wide light, a near light, then the line
  const shine = (line, colour, k, more = {}) => [{ line: colour, width: `(${line}*2+44)*u`, fx: [soft('150*u')], mode: 'ADD', opacity: `glow*${k}` }, { line: colour, width: `(${line}+13)*u`, fx: [soft('38*u')], mode: 'ADD', opacity: `glow*${k}` }, { line: `mix(${colour},[1,1,1,1],.72)`, width: `${line}*u`, opacity: `100*${k}` }].map(p => Object.assign(p, more, more.fx && { fx: more.fx.concat(p.fx || []) }));
  const flicker = '(Math.sin(t*37)*Math.sin(t*61)>.72?.55:1)';
  const scan = { fill: black, fx: [[BLINDS, { 1: 50, 2: 90, 3: '7*u', 4: 0 }]], opacity: 26 }, corners = { line: black, width: '110*u', fx: [soft('190*u')], clip: true, opacity: 75 };
  const split = (n, x) => ({ lens: true, mode: 'LIGHTEN', fx: [[MOVE, { 1: mid, 2: `[cx+${x},cy]`, 11: 1, 3: 100 }], ['ADBE Shift Channels', { 1: 1, 2: n === 0 ? 2 : 10, 3: n === 1 ? 3 : 10, 4: n === 2 ? 4 : 10 }]] });
  // Light and dark inside edges, from everything around the shape, softened and moved in
  const inside = (c, x, y, n, opacity, mode) => ({ fill: c, out: true, clip: true, move: [`${x}*u`, `${y}*u`], fx: [soft(`${n}*u`)], opacity, mode });
  const lens = (fx, more) => Object.assign({ lens: true, fx }, more);
  const metal = (a, b, c) => [shade, { fill: b, fx: [[RAMP, { 1: '[p0[0],p0[1]]', 2: a, 3: '[p3[0],p3[1]]', 4: b, 5: 1, 6: 0, 7: 0 }], ...[[-0.3, 0.08, 60], [0.05, 0.035, 45], [0.33, 0.06, 55]].map(([x, k, n]) => [SWEEP, { 1: `[cx+w*${x},cy]`, 2: 24, 3: 2, 4: `w*${k}`, 5: n, 6: 0, 7: 0, 8: c, 9: 1 }]), [SWEEP, { 1: '[cx-w+((t*speed/50)%2.4)*w,cy]', 2: 24, 3: 3, 4: 'w*.07', 5: 90, 6: 0, 7: 0, 8: white, 9: 1 }], grain(3)] }, inside(black, -8, -10, 26, 45), inside(white, 5, 6, 14, 60), { line: c, width: '2.5*u', opacity: 80 }];

  const G = { blur: 5, bend: 30, width: 26, tint: 6, light: 90, shadow: 26 };
  const glass = (name, set, colours, fx, more = [], maps) => ({ name, kind: 'Glass', round: 30, set, colours, maps, parts: [shade, lens([].concat(...fx.map(f => typeof f === 'function' ? [f()] : [f])).concat([lift])), sheen, rim, ...more] });
  const LOOKS = [
    glass('Liquid glass', G, { colour: '#ffffff' }, [bend, frost('blur*u*2'), [VIVID, { 1: 0, 2: 24 }], tint('colour', 'tint')], [], EDGE),
    glass('Clear glass', { bend: 44, width: 22, light: 95, shadow: 22 }, {}, [bend, [EXPO, { 3: 0.12, 4: 0, 5: 1, 22: 1 }]], [], EDGE),
    glass('Frosted glass', { blur: 40, tint: 16, light: 60, shadow: 24 }, { colour: '#ffffff' }, [frost('blur*u*3'), [VIVID, { 1: 0, 2: 30 }], tint('colour', 'tint'), grain(4)]),
    glass('Dark glass', { blur: 34, tint: 48, light: 55, shadow: 34 }, { colour: '#0b0d12' }, [frost('blur*u*3'), [VIVID, { 1: 0, 2: 20 }], tint('colour', 'tint')]),
    glass('Coloured glass', { blur: 20, bend: 26, width: 40, tint: 38, light: 80, shadow: 26 }, { colour: '#2f7bff' }, [bend, frost('blur*u*3'), tint('colour', 'tint')], [], EDGE),
    glass('Gradient glass', { blur: 34, tint: 52, light: 70, speed: 40, shadow: 28 }, { colour: '#ff5fa2', second: '#5b7bff' }, [frost('blur*u*3'), drift(['colour', 'mix(colour,second,.5)', 'mix(second,[1,1,1,1],.3)', 'second'], 0.6, { 13: 'tint', 14: 2 }), grain(3)]),
    glass('Rainbow edge glass', { blur: 4, bend: 34, width: 28, light: 100, speed: 40, shadow: 26 }, {}, [bend, frost('blur*u*2')], [Object.assign({ line: white, width: '46*u', clip: true, mode: 'SCREEN', opacity: 'light*.95' }, { fx: [drift([[1, 0.2, 0.45, 1], [1, 0.75, 0.15, 1], [0.15, 0.9, 1, 1], [0.55, 0.3, 1, 1]], 0.7), soft('34*u')] })], EDGE),
    glass('Ribbed glass', { size: 30, bend: 60, blur: 6, light: 60, shadow: 26 }, {}, [[MAP, { 1: '#edge', 2: 1, 3: 'bend*size*u/40', 4: 11, 5: 0, 6: 1 }], frost('blur*u*2')], [], RIBS),
    glass('Water glass', { bend: 40, size: 60, speed: 50, light: 80, shadow: 24 }, {}, [[TURB, { 1: 5, 2: 'bend', 3: 'size*2*u', 4: mid, 5: 1, 6: 't*speed*3', 10: 1, 12: 1 }], [EXPO, { 3: 0.1, 4: 0, 5: 1, 22: 1 }]]),
    glass('Ice glass', { bend: 60, size: 16, blur: 8, tint: 14, light: 80, shadow: 24 }, { colour: '#d8f1ff' }, [[TURB, { 1: 1, 2: 'bend*2', 3: 'size*u', 4: mid, 5: 3, 6: 0, 10: 3, 12: 1 }], frost('blur*u'), tint('colour', 'tint')]),
    glass('Pixel glass', { size: 34, tint: 8, light: 70, shadow: 26 }, { colour: '#ffffff' }, [['ADBE Mosaic', { 1: 'Math.ceil(W/(size*u))', 2: 'Math.ceil(H/(size*u))', 3: 0 }], tint('colour', 'tint')]),
    glass('Bubble', { bend: -46, width: 60, light: 90, speed: 50, shadow: 14 }, {}, [bend, [EXPO, { 3: 0.15, 4: 0, 5: 1, 22: 1 }]], [Object.assign({ line: white, width: '60*u', clip: true, mode: 'SCREEN', opacity: 'light*.9' }, { fx: [drift([[1, 0.35, 0.75, 1], [0.35, 1, 0.8, 1], [0.3, 0.6, 1, 1], [1, 0.9, 0.4, 1]], 0.7), soft('60*u')] })], EDGE),

    { name: 'Neon', kind: 'Border', round: 20, set: { line: 6, glow: 60 }, colours: { colour: '#ff2e88' }, parts: shine('line', 'colour', flicker) },
    { name: 'Double neon', kind: 'Border', round: 20, set: { line: 5, glow: 42, gap: 26 }, colours: { colour: '#ff2e88', second: '#19d3ff' }, parts: [...shine('line', 'colour', '1'), ...shine('line', 'second', '1', { size: ['1+gap*2*u/w', '1+gap*2*u/h'] })] },
    { name: 'Running light', kind: 'Border', round: 20, set: { line: 6, glow: 60, size: 22, speed: 50 }, colours: { colour: '#33e1ff' }, parts: [{ line: 'colour', width: 'line*u*.5', opacity: 30 }, ...shine('line', 'colour', '1', { trim: [0, 'size', 't*speed*5'] }), ...shine('line', 'colour', '1', { trim: [0, 'size', 't*speed*5+180'] })] },
    { name: 'Draw on', kind: 'Border', round: 16, set: { line: 9, speed: 50 }, colours: { colour: '#ffd23f' }, parts: [{ line: 'colour', width: 'line*u', trim: [0, '100*(1-Math.pow(1-Math.min(1,Math.max(0,t*speed/60)),3))', 0] }] },
    { name: 'Rainbow line', kind: 'Border', round: 24, set: { line: 9, glow: 70, speed: 60 }, colours: {}, parts: [['80*u', '(line+8)*u', 'glow'], ['0', 'line*u', '100']].map(([n, width, opacity]) => ({ line: white, width, opacity, mode: n === '0' ? 'NORMAL' : 'ADD', fx: [drift([[1, 0.16, 0.42, 1], [1, 0.8, 0.12, 1], [0.12, 0.72, 1, 1], [0.6, 0.25, 1, 1]], 0.7), soft(n)] })) },
    { name: 'Moving dashes', kind: 'Border', round: 16, set: { line: 6, size: 26, speed: 50 }, colours: { colour: '#ffffff' }, parts: [Object.assign({}, shade, { fill: undefined, line: black, width: 'line*u', opacity: 40, fx: [soft('16*u')], move: [0, '4*u'], dash: ['size*u', 'size*u*.7', '-t*speed*2*u'] }), { line: 'colour', width: 'line*u', dash: ['size*u', 'size*u*.7', '-t*speed*2*u'] }] },
    { name: 'Breathing glow', kind: 'Border', round: 24, set: { line: 4, glow: 65, speed: 40 }, colours: { colour: '#8b5cff' }, parts: shine('line', 'colour', '(.62+.38*Math.sin(t*speed/14))') },
    { name: 'Electric', kind: 'Border', round: 20, set: { line: 4, glow: 50, size: 34, bend: 60 }, colours: { colour: '#4db4ff' }, parts: [1, 2].flatMap(n => shine('line', 'colour', n === 1 ? '1' : '.6', { fx: [[TURB, { 1: 1, 2: 'bend', 3: 'size*u', 4: mid, 5: 3, 6: `Math.floor(t*18)*${n * 97}`, 10: n, 12: 1 }]] })) },
    { name: 'Hand drawn', kind: 'Border', round: 10, set: { line: 6, bend: 20 }, colours: { colour: '#ffffff' }, parts: [1, 2].map(n => ({ line: 'colour', width: n === 1 ? 'line*u' : 'line*.6*u', size: n === 1 ? undefined : ['1+10*u/w', '1-8*u/h'], fx: [[TURB, { 1: 5, 2: 'bend', 3: '60*u', 4: mid, 5: 2, 6: `Math.floor(t*7)*${n * 71}`, 10: n, 12: 1 }]] })) },
    { name: 'Corner marks', kind: 'Border', round: 0, set: { line: 7, size: 24, speed: 40 }, colours: { colour: '#ffffff' }, parts: [{ line: black, width: 'line*u', corners: 'm*size/100', fx: [soft('20*u')], opacity: 45, move: [0, '4*u'], size: ['1+.03*Math.sin(t*speed/12)', '1+.03*Math.sin(t*speed/12)'] }, { line: 'colour', width: 'line*u', corners: 'm*size/100', size: ['1+.03*Math.sin(t*speed/12)', '1+.03*Math.sin(t*speed/12)'] }] },
    { name: 'Pulse rings', kind: 'Border', round: 30, set: { line: 5, size: 40, speed: 50 }, colours: { colour: '#ffffff' }, parts: [0, 1, 2].map(n => { const k = `((t*speed/90+${n}/3)%1)`; return { line: 'colour', width: 'line*u', size: [`1+${k}*size/100*m/w`, `1+${k}*size/100*m/h`], opacity: `100*(1-${k})` }; }).concat({ line: 'colour', width: 'line*u' }) },
    { name: 'Gradient line', kind: 'Border', round: 24, set: { line: 10, glow: 50, speed: 40 }, colours: { colour: '#ff7a18', second: '#af2bff' }, parts: [['90*u', '(line+6)*u', 'glow'], ['0', 'line*u', '100']].map(([n, width, opacity]) => ({ line: white, width, opacity, mode: n === '0' ? 'NORMAL' : 'ADD', fx: [drift(['colour', 'mix(colour,second,.5)', 'mix(colour,second,.5)', 'second'], 0.7), soft(n)] })) },

    { name: 'Moving gradient', kind: 'Card', round: 26, set: { speed: 50, light: 40, shadow: 34 }, colours: { colour: '#ff5f6d', second: '#6a5cff' }, parts: [shade, { fill: 'colour', fx: [drift(['colour', 'mix(colour,[1,.85,.4,1],.55)', 'mix(second,[.1,.8,1,1],.45)', 'second'], 0.55), grain(5)] }, rim] },
    { name: 'Glow card', kind: 'Card', round: 24, set: { speed: 40, light: 60, shadow: 44 }, colours: { colour: '#7a5cff', second: '#12c2e9' }, parts: [shade, { fill: black, fx: [drift(['mix([.03,.035,.06,1],colour,.8)', [0.03, 0.035, 0.06, 1], [0.03, 0.035, 0.06, 1], 'mix([.03,.035,.06,1],second,.55)'], 0.62, { 9: 70 }), grain(4)] }, { line: white, width: '3*u', opacity: 'light', fx: [drift(['mix(colour,[1,1,1,1],.4)', grey(0.2), grey(0.2), 'mix(second,[1,1,1,1],.4)'], 0.7)] }] },
    { name: 'Soft 3D', kind: 'Card', round: 34, set: { size: 40, light: 80, shadow: 60 }, colours: { colour: '#dfe5ee' }, parts: [{ fill: 'mix(colour,[.1,.13,.25,1],.55)', move: ['size*.4*u', 'size*.4*u'], fx: [soft('size*2*u')], opacity: 'shadow' }, { fill: 'mix(colour,[1,1,1,1],.85)', move: ['-size*.35*u', '-size*.35*u'], fx: [soft('size*1.8*u')], opacity: 'light' }, { fill: 'colour' }] },
    { name: 'Clay', kind: 'Card', round: 46, set: { light: 70, shadow: 50 }, colours: { colour: '#ff8fb1' }, parts: [{ fill: 'mix(colour,[.15,.05,.2,1],.55)', move: [0, '26*u'], fx: [soft('90*u')], opacity: 'shadow' }, { fill: 'colour' }, inside('mix(colour,[.2,0,.25,1],.6)', -14, -18, 60, 'shadow+20'), inside(white, 14, 16, 46, 'light')] },
    { name: 'Gold', kind: 'Card', round: 16, set: { speed: 50, shadow: 40 }, colours: {}, parts: metal([0.52, 0.33, 0.07, 1], [0.93, 0.7, 0.28, 1], [1, 0.93, 0.66, 1]) },
    { name: 'Silver', kind: 'Card', round: 16, set: { speed: 50, shadow: 40 }, colours: {}, parts: metal([0.36, 0.39, 0.44, 1], [0.78, 0.81, 0.86, 1], [1, 1, 1, 1]) },
    { name: 'Hologram', kind: 'Card', round: 22, set: { speed: 60, light: 80, shadow: 26 }, colours: {}, parts: [shade, { fill: white, fx: [drift([[0.62, 0.93, 1, 1], [1, 0.72, 0.93, 1], [0.76, 0.7, 1, 1], [0.74, 1, 0.86, 1]], 0.6), [SWEEP, { 1: '[cx-w+((t*speed/50)%2.4)*w,cy]', 2: 28, 3: 2, 4: 'w*.1', 5: 45, 6: 0, 7: 0, 8: white, 9: 1 }], grain(7)] }, rim] },
    { name: 'Glossy', kind: 'Card', round: 60, set: { light: 70, shadow: 40 }, colours: { colour: '#1597ff' }, parts: [shade, { fill: 'colour', fx: [[RAMP, { 1: '[p0[0],p0[1]]', 2: 'mix(colour,[0,0,.12,1],.35)', 3: '[p2[0],p2[1]]', 4: 'mix(colour,[.75,1,1,1],.45)', 5: 1, 6: 0, 7: 0 }]] }, inside(black, 0, -6, 20, 30), { fill: white, size: [0.95, 0.46], pivot: [0.5, 0.06], fx: [soft('6*u')], opacity: 'light*.6' }, { line: white, width: '2*u', opacity: 60 }] },
    { name: 'Sticker', kind: 'Card', round: 24, set: { line: 18, shadow: 40 }, colours: { colour: '#ffcf33' }, parts: [{ line: black, width: 'line*2*u', move: [0, '10*u'], fx: [soft('40*u')], opacity: 'shadow' }, { line: white, width: 'line*2*u' }, { fill: 'colour' }] },
    { name: 'Pop block', kind: 'Card', round: 8, set: { line: 7, size: 18 }, colours: { colour: '#ffd400', second: '#111111' }, parts: [{ fill: 'second', move: ['size*u', 'size*u'] }, { line: 'second', width: 'line*u', move: ['size*u', 'size*u'] }, { fill: 'colour' }, { line: 'second', width: 'line*u' }] },
    { name: 'Paper', kind: 'Card', round: 0, set: { size: 40, shadow: 40 }, colours: { colour: '#f4ecdc' }, parts: [Object.assign({}, shade, { fx: [soft('34*u')], move: [0, '8*u'] }), { fill: 'colour', fx: [[ROUGH, { 1: 1, 2: 'Math.min(size*.8*u,m*.06)', 3: 1, 4: 1, 5: 'size*.9', 8: 3, 9: 0, 14: 2 }], grain(8)] }] },
    { name: 'Highlighter', kind: 'Card', round: 6, still: true, set: { size: 30, strength: 92, speed: 50 }, colours: { colour: '#ffe600' }, parts: [{ fill: 'colour', mode: 'MULTIPLY', opacity: 'strength', pivot: [0, 0.5], size: ['Math.max(.001,1-Math.pow(1-Math.min(1,Math.max(0,t*speed/35)),3))', 1], fx: [[ROUGH, { 1: 1, 2: 'Math.min(size*.8*u,m*.06)', 3: 0.6, 4: 1, 5: 'size*1.05', 8: 2, 9: 0, 14: 5 }]] }] },

    { name: 'Magnifier', kind: 'Lens', round: 100, set: { zoom: 170, bend: 24, width: 40, light: 90, shadow: 36 }, colours: {}, maps: EDGE, parts: [shade, lens([[MOVE, { 1: mid, 2: mid, 11: 1, 3: 'zoom' }], bend, lift]), sheen, { line: white, width: '7*u' }, rim] },
    { name: 'Blur area', kind: 'Lens', round: 20, set: { blur: 60 }, colours: {}, parts: [lens([frost('blur*2*u')])] },
    { name: 'Pixel area', kind: 'Lens', round: 0, set: { size: 40 }, colours: {}, parts: [lens([['ADBE Mosaic', { 1: 'Math.ceil(W/(size*u))', 2: 'Math.ceil(H/(size*u))', 3: 0 }]])] },
    { name: 'Black bar', kind: 'Lens', round: 0, set: {}, colours: { colour: '#000000' }, parts: [{ fill: 'colour' }] },
    { name: 'Spotlight', kind: 'Lens', round: 40, noText: true, set: { strength: 70, blur: 20 }, colours: { colour: '#000000' }, parts: [{ fill: 'colour', out: true, opacity: 'strength', fx: [soft('blur*2*u')] }] },
    { name: 'Blur around it', kind: 'Lens', round: 40, noText: true, set: { blur: 45, strength: 30, light: 60 }, colours: {}, parts: [lens([frost('blur*2*u'), [EXPO, { 3: '-strength/50', 4: 0, 5: 1, 22: 1 }]], { out: true }), rim] },
    { name: 'Colour inside only', kind: 'Lens', round: 24, noText: true, set: { strength: 100, line: 5 }, colours: { colour: '#ffffff' }, parts: [lens([[HLS, { 1: 0, 2: 0, 3: '-strength' }]], { out: true }), { line: 'colour', width: 'line*u' }] },
    { name: 'Black and white', kind: 'Lens', round: 16, set: { strength: 100, line: 5 }, colours: { colour: '#ffffff' }, parts: [lens([[HLS, { 1: 0, 2: 0, 3: '-strength' }], ['ADBE Brightness & Contrast 2', { 1: 0, 2: 22, 3: 1 }]]), { line: 'colour', width: 'line*u' }] },
    { name: 'Negative', kind: 'Lens', round: 16, set: { line: 5 }, colours: { colour: '#ffffff' }, parts: [lens([['ADBE Invert', { 1: 1, 2: 0 }]]), { line: 'colour', width: 'line*u' }] },
    { name: 'X-ray', kind: 'Lens', round: 16, set: { light: 80 }, colours: { colour: '#7fd8ff' }, parts: [lens([['ADBE Invert', { 1: 1, 2: 0 }], [TINT, { 1: [0, 0.02, 0.08, 1], 2: 'colour', 3: 100 }], ['ADBE Brightness & Contrast 2', { 1: 0, 2: 45, 3: 1 }]]), corners, rim] },
    { name: 'Night vision', kind: 'Lens', round: 100, set: { strength: 50 }, colours: {}, parts: [lens([[EXPO, { 3: 'strength/60', 4: 0, 5: 1, 22: 1 }], [TINT, { 1: [0, 0.05, 0.02, 1], 2: [0.5, 1, 0.55, 1], 3: 100 }], grain(26)]), scan, corners, { line: black, width: '14*u' }] },
    { name: 'Heat camera', kind: 'Lens', round: 12, set: { blur: 12 }, colours: {}, parts: [lens([frost('blur*u'), ['ADBE Tritone', { 1: [1, 0.95, 0.5, 1], 2: [0.95, 0.2, 0.22, 1], 3: [0.06, 0.02, 0.4, 1], 4: 0 }]]), { line: white, width: '4*u', corners: 'm*.16' }] },
    { name: 'Two colours', kind: 'Lens', round: 16, set: { strength: 100 }, colours: { colour: '#2b0a6b', second: '#ff9e5e' }, parts: [lens([['ADBE Brightness & Contrast 2', { 1: 0, 2: 25, 3: 1 }], [TINT, { 1: 'colour', 2: 'second', 3: 'strength' }]])] },
    { name: 'Old film', kind: 'Lens', round: 10, set: { strength: 85 }, colours: {}, parts: [lens([[TINT, { 1: [0.09, 0.05, 0.02, 1], 2: [1, 0.93, 0.76, 1], 3: 'strength' }], [EXPO, { 3: '.12*Math.sin(Math.floor(t*12)*7.3)', 4: 0, 5: 1, 22: 1 }], grain(13)]), corners] },
    { name: 'Glitch', kind: 'Lens', round: 0, set: { strength: 50, size: 40 }, colours: {}, parts: [lens([[1.7, .5, 137], [.61, .32, 211]].map(([w, h, p]) => ['ADBE Wave Warp', { 1: 2, 2: `strength*${h}*u*(Math.sin(Math.floor(t*9)*12.9)>.1?1:.08)`, 3: `size*${w}*u`, 4: 180, 5: 0, 6: 1, 7: `Math.floor(t*14)*${p}` }])), split(0, 'strength*.35*u'), split(2, '-strength*.35*u'), scan] },
    { name: 'Old TV', kind: 'Lens', round: 24, set: { strength: 50 }, colours: {}, parts: [lens([['ADBE Wave Warp', { 1: 1, 2: 'strength*.12*u', 3: '90*u', 4: 180, 5: 0.6, 6: 1, 7: 0 }], [VIVID, { 1: 0, 2: 35 }], frost('4*u'), grain(18, 1)]), split(0, 'strength*.16*u'), split(2, '-strength*.16*u'), scan, corners, { line: [0.06, 0.06, 0.07, 1], width: '18*u' }] },
    { name: 'Pencil sketch', kind: 'Lens', round: 0, set: { strength: 100 }, colours: { colour: '#22242b', second: '#f6f1e6' }, parts: [lens([frost('3*u'), ['ADBE Find Edges', { 1: 0, 2: 0 }], ['ADBE Brightness & Contrast 2', { 1: 10, 2: 40, 3: 1 }], [TINT, { 1: 'colour', 2: 'second', 3: 'strength' }]])] },
    { name: 'Poster colours', kind: 'Lens', round: 0, set: { size: 6 }, colours: { colour: '#111111' }, parts: [lens([frost('9*u'), [VIVID, { 1: 0, 2: 35 }], ['ADBE Posterize', { 1: 'Math.max(2,Math.round(size))' }]]), { line: 'colour', width: '8*u' }] },

    { name: 'Picture in the shape', kind: 'Picture', round: 24, set: { zoom: 100, shadow: 34, light: 40 }, colours: {}, parts: [shade, { media: true, clip: true, zoom: 'zoom' }, rim] },
    { name: 'Picture with a frame', kind: 'Picture', round: 10, set: { zoom: 100, line: 16, shadow: 40 }, colours: { colour: '#ffffff' }, parts: [shade, { media: true, clip: true, zoom: 'zoom' }, { line: 'colour', width: 'line*u' }] },
  ];
  // Slider: name in the panel and in After Effects, least, most
  const SLIDERS = { blur: ['Blur', 0, 100], bend: ['Bend', -100, 100], width: ['Edge width', 5, 100], tint: ['Tint', 0, 100], light: ['Light', 0, 100], shadow: ['Shadow', 0, 80], speed: ['Speed', 0, 100], glow: ['Glow', 0, 100], line: ['Line', 1, 40], size: ['Size', 2, 100], gap: ['Gap', 0, 80], strength: ['Strength', 0, 100], zoom: ['Zoom', 100, 400] };
  const COLOURS = { colour: 'Colour', second: 'Second colour' };
  const ARRIVE = ['None', 'Fade', 'Pop', 'Rise'];
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255).concat(1);

  // What a formula may use, in the order each needs the ones before it. S is the shape you drew.
  const WORDS = [
    ['t', 'time-S.inPoint'], ['left', 'S.outPoint-time'], ['W', 'thisComp.width'], ['H', 'thisComp.height'], ['u', 'Math.min(thisComp.width,thisComp.height)/1080'], ['box', 'S.sourceRectAtTime(time,false)'],
    ['p0', 'S.toComp([box.left,box.top])'], ['p1', 'S.toComp([box.left+box.width,box.top])'], ['p2', 'S.toComp([box.left,box.top+box.height])'], ['p3', 'S.toComp([box.left+box.width,box.top+box.height])'],
    ['w', 'Math.max(1,length(p0,p1))'], ['h', 'Math.max(1,length(p0,p2))'], ['m', 'Math.min(w,h)'], ['cx', '(p1[0]+p2[0])/2'], ['cy', '(p1[1]+p2[1])/2'],
    ...Object.keys(SLIDERS).map(k => [k, `S.effect("Look ${SLIDERS[k][0]}")(1)`]), ...Object.keys(COLOURS).map(k => [k, `S.effect("Look ${COLOURS[k]}")(1)`]),
    ['mix', 'function(a,b,k){return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,1];}'],
    ['fade', 'Math.max(0,Math.min(1,t/.4,left/.3))'], ['pop', '(function(k){return 1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2);})(Math.max(.001,Math.min(1,t/.45,left/.3)))'], ['rise', 'Math.pow(1-fade,2)*.14*H'],
    ['on', '(time<S.inPoint||time>=S.outPoint?0:S.transform.opacity/100)'],
    ['q', '[box.left+box.width*PX,box.top+box.height*PY]'],
  ];
  // The formula as a whole expression. "@" is where After Effects finds S.
  function expression(src, swap) {
    let body = src, need = []; const uses = (k, s) => new RegExp('(^|[^\\w.$])' + k + '(?![\\w$])').test(s);
    for (let i = WORDS.length - 1; i >= 0; i--) { const [k, def] = WORDS[i], d = swap ? swap(def) : def; if (uses(k, body) || need.some(n => uses(k, n[1]))) need.unshift([k, d]); }
    // After Effects already has a meaning for words like width and speed, so ours get their own names
    return need.reduce((text, [k]) => text.replace(new RegExp('"[^"]*"|(^|[^\\w.$])' + k + '(?![\\w$])', 'g'), (all, before) => before === undefined ? all : before + 'my_' + k), 'var S=@;' + need.map(([k, d]) => `var ${k}=${d};`).join('') + body);
  }
  const made = {}, solve = (v, vars) => Array.isArray(v) ? v.map(x => solve(x, vars)) : typeof v === 'string' && v[0] !== '#' ? (made[v] || (made[v] = new Function('_', `with(_){return (${v})}`)))(vars) : v;
  const plus = (v, more, op) => v === undefined ? more : `(${v})${op}${more}`;
  // The recipe with the arrival worked in
  function arrive(look, how) {
    const each = (p, inMap) => {
      const o = Object.assign({}, p);
      if (how === 'Pop' && !look.still) { o.size = [0, 1].map(i => plus(p.size && p.size[i], 'pop', '*')); o.whole = ['pop', 'pop']; }
      if (how === 'Rise' && !look.still) { o.move = [p.move ? p.move[0] : 0, plus(p.move && p.move[1], 'rise', '+')]; o.shift = [0, 'rise']; }
      if ((how === 'Fade' || how === 'Rise') && !inMap) o.opacity = plus(p.opacity === undefined ? 100 : p.opacity, 'fade', '*');
      return o;
    };
    const maps = {}; for (const k in look.maps || {}) maps[k] = Object.assign({}, look.maps[k], { parts: look.maps[k].parts.map(p => each(p, true)) });
    return Object.assign({}, look, { parts: look.parts.map(p => each(p)), maps });
  }
  // Numbers for one moment. now: { W, H, u, t, length, set, colours, box }
  function words(now) {
    const { cx, cy, w, h, turn = 0 } = now.box, r = turn * Math.PI / 180, at = (x, y) => [cx + x * w / 2 * Math.cos(r) - y * h / 2 * Math.sin(r), cy + x * w / 2 * Math.sin(r) + y * h / 2 * Math.cos(r)], left = now.length - now.t, fade = Math.max(0, Math.min(1, now.t / 0.4, left / 0.3)), k = Math.max(0.001, Math.min(1, now.t / 0.45, left / 0.3)) - 1;
    const o = { box: { left: cx - w / 2, top: cy - h / 2, width: w, height: h }, t: now.t, time: now.t, left, W: now.W, H: now.H, u: now.u, w, h, m: Math.min(w, h), cx, cy, p0: at(-1, -1), p1: at(1, -1), p2: at(-1, 1), p3: at(1, 1), fade, pop: 1 + 2.7 * k ** 3 + 1.7 * k ** 2, rise: (1 - fade) ** 2 * 0.14 * now.H, mix: (a, b, n) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * n).concat(1), Math };
    for (const n in now.set) o[n] = now.set[n]; for (const n in now.colours) o[n] = Array.isArray(now.colours[n]) ? now.colours[n] : rgb(now.colours[n]);
    return o;
  }
  const FIELDS = ['fill', 'line', 'width', 'dash', 'trim', 'corners', 'move', 'size', 'opacity', 'zoom', 'whole', 'shift'];
  const settle = (p, vars) => { const o = Object.assign({}, p); FIELDS.forEach(k => { if (p[k] !== undefined) o[k] = solve(p[k], vars); }); o.fx = (p.fx || []).map(([n, set]) => [n, Object.fromEntries(Object.entries(set).map(([k, v]) => [k, solve(v, vars)]))]); return o; };
  // Draws a look over the picture "below" with engine E. Returns { pic, cover }.
  function draw(E, look, now, shape, below, media) {
    const vars = words(now), maps = {}; let at = 0;
    for (const k in look.maps || {}) { const m = look.maps[k]; let t = E.comp(E.flat(m.base), m.parts.map(p => settle(p, vars)), shape, {}, 40).pic; for (const [n, set] of settle({ fx: m.fx }, vars).fx) t = E.effect(t, n, set); maps[k] = t; }
    return E.comp(below, look.parts.map(p => settle(p, vars)).map(p => p.media ? Object.assign(p, { media }) : p).filter(p => !(p.media === null || p.media === undefined && 'media' in p)), shape, maps, at);
  }

  // The same recipe for After Effects: every formula as [value now, expression]
  function forApp(look, now) {
    const vars = words(now), both = (v, wrap) => { const src = wrap ? wrap(v) : Array.isArray(v) && v.some(x => typeof x === 'string') ? `[${v.join(',')}]` : v; return typeof src === 'string' && src[0] !== '#' ? { v: solve(src, vars), f: expression(src) } : src; };
    const place = (p, inMap) => { // where a copy sits: its pivot, its move and its size, in the space of the shape (or of the whole frame in a map)
      if (!inMap && !p.move && !p.size) return null;
      const [ax, ay] = p.pivot || [0.5, 0.5], [mx, my] = p.move || [0, 0], [sx, sy] = p.size || [1, 1], pin = d => d.replace('PX', ax).replace('PY', ay);
      const own = 'var o=S.toComp([0,0]);var x=S.toComp([100,0]);var y=S.toComp([0,100]);', ex = s => expression(s, pin);
      return inMap ? [ex('q'), ex(`var k=S.toComp(q);[k[0]+(${mx}),k[1]+(${my})]`), ex(`${own}[length(o,x)*(${sx}),length(o,y)*(${sy})]`), ex(`${own}radiansToDegrees(Math.atan2(x[1]-o[1],x[0]-o[0]))`)]
        : [ex('q'), ex(`var k=S.toComp(q);var z=S.fromComp([k[0]+(${mx}),k[1]+(${my})]);[z[0],z[1]]`), ex(`[100*(${sx}),100*(${sy})]`)];
    };
    const flatly = v => both(`(${v})*box.width/w`); // lines are measured inside the shape, which may be scaled
    const fxOf = list => (list || []).map(([n, set]) => [n, Object.keys(set).map(k => [+k, both(set[k])])]);
    const part = (p, inMap) => ({
      kind: p.media ? 'media' : p.lens ? 'lens' : p.line ? 'line' : 'fill', colour: both(p.line || p.fill || white), width: p.width === undefined ? 0 : flatly(p.width), dash: p.dash && p.dash.map(flatly), trim: p.trim && p.trim.map(x => both(x)),
      corners: p.corners && [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const x = a < 0 ? 'box.left' : 'box.left+box.width', y = b < 0 ? 'box.top' : 'box.top+box.height', k = `(${p.corners})*box.width/w`; return expression(`createPath([[${x},${y}+(${-b})*${k}],[${x},${y}],[${x}+(${-a})*${k},${y}]],[],[],false)`); }),
      out: !!p.out, clip: !!p.clip, mode: p.mode || 'NORMAL', fx: fxOf(p.fx), place: place(p, inMap), whole: p.clip && (p.whole || p.shift) ? place({ size: p.whole, move: p.shift }, false) : null, opacity: inMap ? 100 : { v: solve(p.opacity === undefined ? 100 : p.opacity, vars), f: expression(`on*(${p.opacity === undefined ? 100 : p.opacity})`) },
      cover: p.media ? [expression(`[cx+(${(p.move || [0, 0])[0]}),cy+(${(p.move || [0, 0])[1]})]`), expression(`var k=Math.max(w/thisLayer.width,h/thisLayer.height)*(${p.zoom});[k*(${(p.size || [1, 1])[0]}),k*(${(p.size || [1, 1])[1]})]`), expression('var o=S.toComp([0,0]);var x=S.toComp([100,0]);radiansToDegrees(Math.atan2(x[1]-o[1],x[0]-o[0]))')] : null,
    });
    const maps = Object.keys(look.maps || {}).map(k => ({ name: k, base: look.maps[k].base, parts: look.maps[k].parts.map(p => part(p, true)), fx: fxOf(look.maps[k].fx) }));
    const sliders = [...(now.round ? [['Look Corners', 'ADBE Slider Control', now.round]] : []), ...Object.keys(now.set).map(k => ['Look ' + SLIDERS[k][0], 'ADBE Slider Control', now.set[k]]), ...Object.keys(now.colours).map(k => ['Look ' + COLOURS[k], 'ADBE Color Control', rgb(now.colours[k])])];
    return { round: now.round || 0, sliders, maps, parts: look.parts.map(p => part(p, false)), noText: !!look.noText };
  }

  // Shapes the panel can draw itself. o: { kind: 'rect' | 'circle' | 'text', cx, cy, w, h, round (0 to 100), text, face(size) }. For text, h is the height of a capital letter.
  function shape(o) {
    const { cx, cy, w, h } = o, x = cx - w / 2, y = cy - h / 2, r = Math.min(w, h) / 2 * (o.round || 0) / 100, a = w / 2, b = h / 2, box = { cx, cy, w, h };
    if (o.kind === 'text') { const set = g => { g.font = o.face(h * 1.38); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; }; return { box, key: o.text + o.face(9), length: w * 4, fill(g) { set(g); g.fillText(o.text, cx, cy + h / 2); }, stroke(g) { set(g); g.strokeText(o.text, cx, cy + h / 2); } }; }
    const line = g => { g.beginPath(); if (o.kind === 'circle') g.ellipse(cx, cy, a, b, 0, -Math.PI / 2, Math.PI * 1.5); else { g.moveTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.arcTo(x + w, y + h, x + w - r, y + h, r); g.arcTo(x, y + h, x, y + h - r, r); g.arcTo(x, y, x + r, y, r); } g.closePath(); };
    return { box, key: o.kind + r, length: o.kind === 'circle' ? Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))) : 2 * (w + h) - (8 - 2 * Math.PI) * r, fill(g) { line(g); g.fill(); }, stroke(g) { line(g); g.stroke(); } };
  }
  root.Shapes = { LOOKS, SLIDERS, COLOURS, ARRIVE, arrive, draw, forApp, shape, expression, words, rgb };
})(typeof window === 'undefined' ? module.exports : window);
