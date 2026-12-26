// Draws looks on the graphics card, for the Glass and Shapes and the Auto Cutout panels.
// Effects have the names and setting numbers they have in After Effects, so one recipe makes the preview, the Premiere Pro clip and the After Effects layers.
(function (root) {
  const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D A, B, C, D, E, F; uniform vec2 R, Q; uniform vec4 v[24]; uniform float time, u; out vec4 o;
vec4 at(vec2 p) { return texture(A, p / R); }
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0);
  return mix(mix(mix(hash(i), hash(i + e.xyy), f.x), mix(hash(i + e.yxy), hash(i + e.xxy), f.x), f.y), mix(mix(hash(i + e.yyx), hash(i + e.xyx), f.x), mix(hash(i + e.yxx), hash(i + e.xxx), f.x), f.y), f.z); }
float clouds(vec3 p) { return (noise(p) * 4. + noise(p * 2.03 + 7.) * 2. + noise(p * 4.01 + 13.)) / 7.; }
vec3 blend(int k, vec3 b, vec3 c) {
  if (k == 1) return min(b + c, 1.); if (k == 2) return max(b - c, 0.); if (k == 3) return b + c - b * c; if (k == 4) return b * c;
  if (k == 5) return mix(2. * b * c, 1. - 2. * (1. - b) * (1. - c), step(.5, b)); if (k == 6) return max(b, c); if (k == 7) return min(b, c);
  if (k == 8) return mix(b - (1. - 2. * c) * b * (1. - b), b + (2. * c - 1.) * (sqrt(b) - b), step(.5, c));
  return c;
}
`;
  const MODES = ['NORMAL', 'ADD', 'SUBTRACT', 'SCREEN', 'MULTIPLY', 'OVERLAY', 'LIGHTEN', 'DARKEN', 'SOFT_LIGHT'];
  // Colour effects: c is one straight colour at point p. v[n] is setting number n.
  const COLOUR = {
    'ADBE Tint': 'c = mix(c, mix(v[1].rgb, v[2].rgb, luma(c)), v[3].x / 100.);',
    'ADBE Tritone': 'float l = luma(c); vec3 k = l < .5 ? mix(v[3].rgb, v[2].rgb, l * 2.) : mix(v[2].rgb, v[1].rgb, l * 2. - 1.); c = mix(k, c, v[4].x / 100.);',
    'ADBE Invert': 'c = mix(1. - c, c, v[2].x / 100.);',
    'ADBE Exposure2': 'bool flat_ = v[22].x > .5; if (!flat_) c = pow(c, vec3(2.4)); c = pow(max(c * exp2(v[3].x) + v[4].x, 0.), vec3(1. / v[5].x)); if (!flat_) c = pow(c, vec3(1. / 2.4));',
    'ADBE Brightness & Contrast 2': 'float k = v[2].x / 100.; c = (c + v[1].x / 255. - .5) * (k > 0. ? 1. / (1. - min(k, .99)) : 1. + k) + .5;',
    'ADBE Color Balance (HLS)': `float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), l = (hi + lo) / 2., d = hi - lo, s = d < 1e-5 ? 0. : d / (1. - abs(2. * l - 1.) + 1e-5), h = 0.;
      if (d > 1e-5) h = hi == c.r ? mod((c.g - c.b) / d, 6.) : hi == c.g ? (c.b - c.r) / d + 2. : (c.r - c.g) / d + 4.;
      h = mod(h / 6. + v[1].x / 360., 1.); float ks = v[3].x / 100., kl = v[2].x / 100.; s = clamp(s * (1. + ks), 0., 1.); l = kl < 0. ? l * (1. + kl) : l + (1. - l) * kl;
      vec3 k = clamp(abs(mod(h * 6. + vec3(0, 4, 2), 6.) - 3.) - 1., 0., 1.); c = l + s * (k - .5) * (1. - abs(2. * l - 1.));`,
    'ADBE Vibrance': 'c += (c - luma(c)) * v[2].x / 100.;',
    'ADBE Solid Composite': 'float k = v[1].x / 100.; c = c * k + v[2].rgb * v[3].x / 100. * (1. - k);', // the colour lies behind the picture
    'ADBE Noise2': 'vec3 q = vec3(floor(p), floor(time * 24.)); vec3 n = v[2].x > .5 ? vec3(hash(q), hash(q + 71.), hash(q + 143.)) : vec3(hash(q)); c += (n - .5) * v[1].x / 100.;',
    'ADBE Posterize': 'c = min(floor(c * v[1].x), v[1].x - 1.) / (v[1].x - 1.);',
    'ADBE Shift Channels': 'vec3 k = c; for (int i = 0; i < 3; i++) { float w = v[i + 2].x; c[i] = w < 2.5 ? k.r : w < 3.5 ? k.g : w < 4.5 ? k.b : w < 5.5 ? luma(k) : w < 9.5 ? 1. : 0.; }',
    'ADBE Ramp': 'vec2 d = v[3].xy - v[1].xy; float k = v[5].x < 1.5 ? dot(p - v[1].xy, d) / max(dot(d, d), 1e-3) : length(p - v[1].xy) / max(length(d), 1e-3); c = mix(mix(v[2].rgb, v[4].rgb, clamp(k, 0., 1.)), c, v[7].x / 100.);',
    'ADBE 4ColorGradient': `vec4 d; for (int i = 0; i < 4; i++) { vec2 q = p - v[i * 2 + 1].xy; d[i] = dot(q, q) + 900.; } d /= min(min(d.x, d.y), min(d.z, d.w)); vec4 w = pow(d, vec4(-100. / max(v[9].x, 1.))); w /= dot(w, vec4(1));
      vec3 g = v[2].rgb * w.x + v[4].rgb * w.y + v[6].rgb * w.z + v[8].rgb * w.w; float m = v[14].x; int k = m > 7.5 ? 8 : m > 6.5 ? 5 : m > 5.5 ? 3 : m > 4.5 ? 4 : m > 3.5 ? 1 : 0; c = m < 1.5 ? g : mix(c, blend(k, c, g), v[13].x / 100.);`,
    'CC Light Sweep': 'float a = radians(v[2].x), k = clamp(1. - abs(dot(p - v[1].xy, vec2(cos(a), sin(a)))) / max(v[4].x * 2., 1.), 0., 1.); k = v[3].x < 1.5 ? k : v[3].x < 2.5 ? .5 - .5 * cos(3.14159 * k) : k * k; c += v[8].rgb * k * v[5].x / 100.;',
  };
  // Effects that move or rebuild the picture. A is the picture, B a second one.
  const SPACE = {
    'ADBE Displacement Map': 'vec4 k = texture(B, p / R); vec2 d = (vec2(v[2].x > 10.5 ? .5 : k.r, v[4].x > 10.5 ? .5 : k.g) - .5) * 2. * vec2(v[3].x, v[5].x); o = at(p + d);',
    'ADBE Turbulent Displace': 'vec2 q = p / max(v[3].x * 2., 1.); float z = v[6].x / 360. + v[10].x * 17.; vec2 d = (v[5].x < 1.5 ? vec2(noise(vec3(q, z)), noise(vec3(q + 31.7, z + 5.))) : vec2(clouds(vec3(q, z)), clouds(vec3(q + 31.7, z + 5.)))) * 2. - 1.; if (v[1].x > 9.5 && v[1].x < 10.5) d.y = 0.; if (v[1].x > 8.5 && v[1].x < 9.5) d.x = 0.; o = at(p + d * v[2].x / 100. * v[3].x);',
    'ADBE Geometry2': 'float a = radians(-v[7].x); vec2 q = p - v[2].xy; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)) * 100. / max(v[3].x, .01) + v[1].xy; o = at(q);',
    'ADBE Mosaic': 'vec2 n = max(R / vec2(v[1].x, v[2].x), 1.), q = floor(p / n) * n; vec4 s = vec4(0); for (int i = 0; i < 36; i++) s += at(q + n * (vec2(i % 6, i / 6) + .5) / 6.); o = s / 36.;',
    'ADBE Wave Warp': 'float a = radians(v[4].x); vec2 k = vec2(sin(a), -cos(a)); float w = dot(p, k) / max(v[3].x * 2., 1.) - time * v[5].x - v[7].x / 360.; o = at(p - vec2(-k.y, k.x) * v[2].x * (v[1].x < 1.5 ? sin(w * 6.28319) : fract(w) < .5 ? 1. : -1.));', // types 1 (sine) and 2 (square). Its width is half a wave

    'ADBE Find Edges': 'vec3 x = vec3(0), y = vec3(0); for (int i = -1; i < 2; i++) { float w = i == 0 ? 2. : 1., e = max(u * 1.5, 1.); x += w * (at(p + vec2(e, float(i) * e)).rgb - at(p + vec2(-e, float(i) * e)).rgb); y += w * (at(p + vec2(float(i) * e, e)).rgb - at(p + vec2(float(i) * e, -e)).rgb); } vec4 s = at(p); vec3 c = clamp(sqrt(x * x + y * y), 0., 1.); if (v[1].x < .5) c = 1. - c; o = vec4(mix(c, s.rgb, v[2].x / 100.) * s.a, s.a);',
    'ADBE Venetian Blinds': 'float a = radians(v[2].x), k = fract(dot(p - R / 2., vec2(cos(a), sin(a))) / max(v[3].x, 1.)); o = at(p) * smoothstep(0., v[4].x / max(v[3].x, 1.) + .02, k - v[1].x / 100. + .01);',
    'ADBE Tile': 'vec2 t = max(R * vec2(v[2].x, v[3].x) / 100., 1.); o = at(mod(p - v[1].xy + t / 2., t) / t * R);',
    'ADBE Roughen Edges': 'vec4 s = at(p); float n = clamp(clouds(vec3(p / (.000178 * sqrt(R.x * R.y) * max(v[5].x, 1.)), v[9].x / 360. + v[14].x)) * 1.8 - .4, 0., 1.), e = .06 / max(v[3].x, .1), a = min(s.a, smoothstep(-e, e, texture(B, p / R).a - .5 - max(.48 - e, 0.) * n * v[4].x)); o = s * (a / max(s.a, 1e-4));', // it only bites into the edge, and its grain follows the size of the whole layer
  };
  // Settings a recipe may leave out
  const USUAL = { 'ADBE Exposure2': { 5: 1 }, 'ADBE 4ColorGradient': { 9: 100, 13: 100, 14: 1 }, 'ADBE Geometry2': { 3: 100 }, 'ADBE Tint': { 3: 100 }, 'ADBE Solid Composite': { 1: 100, 3: 100 }, 'ADBE Roughen Edges': { 2: 8, 3: 1, 4: 1, 5: 100 }, 'ADBE Turbulent Displace': { 1: 1 } };
  const MAIN = 'void main() { vec2 p = gl_FragCoord.xy * R / Q; ';
  const COPY = MAIN + 'o = at(p); }';
  const LAY = MAIN + 'vec4 s = at(p) * v[1].x; vec3 b = texture(B, p / R).rgb, c = s.a > 0. ? s.rgb / s.a : vec3(0); float k = texture(C, p / R).a, a = s.a * (v[2].x > .5 ? k : 1.); int m = int(v[0].x + .5); c = clamp(c, 0., 1.); o = vec4(m == 1 ? min(b + c * a, 1.) : mix(b, blend(m, b, c), a), 1); }';
  // The least cover that gives picture A over picture B, and full cover where C says so
  const LEAST = MAIN + 'vec3 c = at(p).rgb, b = texture(B, p / R).rgb, d = c - b; vec3 k = mix(-d / max(b, 1e-3), d / max(1. - b, 1e-3), step(0., d)); float a = clamp(max(max(k.r, max(k.g, k.b)), texture(C, p / R).a), 0., 1.); a = a < .012 ? 0. : a; o = vec4(clamp(c - b * (1. - a), 0., a), a); }';

  function Engine() {
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('This panel draws with the graphics card (WebGL 2), which is not available here. Update the graphics driver, then open the panel again.');
    const deep = !!gl.getExtension('EXT_color_buffer_float'), programs = {}, pool = [], taken = [], named = {}, engine = { canvas: cv, gl, deep };
    let W = 1, H = 1, time = 0, unit = 1, turn = 0;
    // When the graphics program is restarted this canvas can never be copied from again, so the panel starts a new engine: that is what back is for
    cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => engine.back && engine.back());
    function texture(w, h, data, smooth = true) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      return t;
    }
    function take(w, h) {
      let s = pool.find(x => !x.used && x.w === w && x.h === h);
      if (!s) { s = { w, h, t: texture(w, h), fb: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0); pool.push(s); }
      s.used = true; s.seen = turn; taken.push(s); return s;
    }
    // Gives back the pictures made since mark, except these: a 4K look would not fit on the card otherwise
    const free = (mark, ...keep) => taken.splice(mark).forEach(s => { if (keep.includes(s)) taken.push(s); else s.used = false; });
    function program(body) {
      if (programs[body]) return programs[body];
      const make = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + text.slice(HEAD.length)); return s; };
      const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }')); gl.attachShader(p, make(gl.FRAGMENT_SHADER, HEAD + body)); gl.linkProgram(p);
      const at = n => gl.getUniformLocation(p, n);
      return programs[body] = { p, R: at('R'), Q: at('Q'), v: at('v'), time: at('time'), u: at('u'), tex: [...'ABCDEF'].map(at) };
    }
    // One step: body draws a picture from up to six others. set: { number: value }
    function run(body, pictures, set = {}, w = W, h = H, target) {
      const p = program(body), out = target || take(w, h), v = new Float32Array(96);
      for (const n in set) { const x = set[n]; if (Array.isArray(x)) x.slice(0, 4).forEach((y, i) => { v[n * 4 + i] = y; }); else v[n * 4] = +x; }
      gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(out.x || 0, out.y || 0, w, h);
      pictures.forEach((t, i) => { if (!t || !p.tex[i]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(p.tex[i], i); });
      gl.uniform2f(p.R, W, H); gl.uniform2f(p.Q, w, h); gl.uniform4fv(p.v, v); gl.uniform1f(p.time, time); gl.uniform1f(p.u, unit);
      gl.drawArrays(gl.TRIANGLES, 0, 3); return out;
    }
    // sx, sy: how far it spreads, in pixels. Large ones are done on a smaller copy.
    function blur(t, sx, sy = sx) {
      let k = 1, w = W, h = H;
      while (Math.max(sx, sy) / k > 6 && Math.min(w, h) > 24) { k *= 2; w = Math.max(1, Math.round(W / k)); h = Math.max(1, Math.round(H / k)); t = run(MAIN + 'vec2 e = R / Q * .25; o = (at(p + e) + at(p - e) + at(p + vec2(e.x, -e.y)) + at(p + vec2(-e.x, e.y))) / 4.; }', [t], {}, w, h); }
      const line = MAIN + 'float s = v[1].x; vec2 d = v[0].xy * R / Q; vec4 c = at(p); float n = 1.; for (int i = 1; i < 40; i++) { float x = float(i); if (x > s * 3.) break; float k = exp(-x * x / (2. * s * s)); c += (at(p + d * x) + at(p - d * x)) * k; n += 2. * k; } o = c / n; }';
      if (sx / k > 0.2) t = run(line, [t], { 0: [1, 0], 1: sx / k }, w, h);
      if (sy / k > 0.2) t = run(line, [t], { 0: [0, 1], 1: sy / k }, w, h);
      return t;
    }
    function effect(t, name, set, maps) {
      const s = Object.assign({}, USUAL[name], set);
      if (name === 'ADBE Gaussian Blur 2') { const k = s[1] * 0.275; return blur(t, s[2] === 3 ? 0 : k, s[2] === 2 ? 0 : k); }
      if (COLOUR[name]) return run(MAIN + `vec4 own = at(p); vec3 c = own.a > 0. ? own.rgb / own.a : vec3(0); ${COLOUR[name]} o = vec4(clamp(c, 0., 1.) * own.a, own.a); }`, [t], s);
      if (!SPACE[name]) throw new Error('No drawing for ' + name);
      return run(MAIN + SPACE[name] + ' }', [t, name === 'ADBE Displacement Map' ? maps[String(s[1]).replace('#', '')] : name === 'ADBE Roughen Edges' ? blur(t, s[2] * 0.25) : null], name === 'ADBE Displacement Map' ? Object.assign({}, s, { 1: 0 }) : s);
    }
    // A picture, a canvas or { data, W, H } as RGBA bytes. Kept under its name until the next one.
    function load(name, from, key) {
      const s = named[name] || (named[name] = { t: gl.createTexture() });
      if (key !== undefined && s.key === key) return s; s.key = key;
      gl.bindTexture(gl.TEXTURE_2D, s.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !from.data);
      if (from.data) gl.texImage2D(gl.TEXTURE_2D, 0, from.grey ? gl.R8 : gl.RGBA8, from.W, from.H, 0, from.grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, from.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
      if (!s.set) { s.set = true; for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x); }
      return s;
    }
    // Every drawing starts here: size, seconds, and how many pixels one step of a slider is
    function begin(w, h, seconds, u) { W = w; H = h; time = seconds; unit = u; taken.length = 0; turn++; // sizes no longer drawn go
      for (let i = pool.length; i--;) { const s = pool[i]; s.used = !!s.keep; if (!s.used && turn - s.seen > 120) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.fb); pool.splice(i, 1); } }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); }
    function show(t) {
      if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
      run('void main() { vec2 p = (gl_FragCoord.xy - v[0].xy) * R / Q; p.y = R.y - p.y; o = at(p); }', [t], { 0: [0, cv.height - H] }, W, H, { fb: null, x: 0, y: cv.height - H });
      return cv;
    }
    const paint = (g, t) => { show(t); g.drawImage(cv, 0, 0, W, H, 0, 0, W, H); };

    // ---------- drawings ----------
    const inks = [];
    // The shape of one layer on a see-through picture. shape: { box: { cx, cy, w, h }, fill(g), stroke(g), length }
    function ink(i, p, shape) {
      const { cx, cy, w, h } = shape.box, [mx, my] = p.move || [0, 0], [sx, sy] = p.size || [1, 1], [ax, ay] = p.pivot || [0.5, 0.5], key = JSON.stringify([W, H, shape.box, shape.key, p.fill, p.line, p.width, p.dash, p.trim, p.corners, p.out, p.move, p.size, p.media && p.zoom]);
      const name = 'ink' + i; if (named[name] && named[name].key === key && !p.media) return named[name];
      const c = inks[i] || (inks[i] = document.createElement('canvas')), g = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const css = k => `rgb(${k.slice(0, 3).map(x => Math.round(Math.max(0, Math.min(1, x)) * 255)).join(',')})`, x0 = cx - w / 2 + w * ax, y0 = cy - h / 2 + h * ay;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.translate(x0 + mx, y0 + my); g.scale(sx || 1e-4, sy || 1e-4); g.translate(-x0, -y0);
      if (p.media) { const m = p.media, k = Math.max(w / m.width, h / m.height) * (p.zoom || 100) / 100; g.imageSmoothingQuality = 'high'; g.drawImage(m, cx - m.width * k / 2, cy - m.height * k / 2, m.width * k, m.height * k); } else if (p.line) {
        g.strokeStyle = css(p.line); g.lineWidth = Math.max(0, p.width) || 1e-3; g.lineJoin = 'round'; g.lineCap = p.dash && !p.round ? 'butt' : 'round'; g.setLineDash([]); g.lineDashOffset = 0;
        if (p.corners) { const k = p.corners; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + a * w / 2, y = cy + b * h / 2; g.moveTo(x, y - b * k); g.lineTo(x, y); g.lineTo(x - a * k, y); } g.stroke(); } else {
          if (p.dash) { g.setLineDash(p.dash.slice(0, 2)); g.lineDashOffset = p.dash[2] || 0; }
          if (p.trim) { const [a, b, off] = p.trim, L = shape.length, k = Math.max(0, Math.min(1, (b - a) / 100)); if (k < 0.0005) { g.lineWidth = 1e-3; g.globalAlpha = 0; } g.setLineDash([L * k, L * (1 - k) + 0.01]); g.lineDashOffset = -L * (a / 100 + off / 360); }
          shape.stroke(g); g.globalAlpha = 1;
        }
      } else {
        g.fillStyle = css(p.fill || [1, 1, 1]); if (p.out) { g.fillRect(-2e4, -2e4, 5e4, 5e4); g.globalCompositeOperation = 'destination-out'; }
        shape.fill(g); g.globalCompositeOperation = 'source-over';
      }
      return load(name, c, key);
    }
    // Layers from the bottom up, each a drawing or a change of what is below it, with every value already a number.
    // Returns the finished picture and where the background is fully covered.
    function comp(base, parts, shape, maps = {}, from = 0) {
      const mark = taken.length; let pic = base, cover = run(MAIN + 'o = vec4(0); }', []);
      parts.forEach((p, i) => {
        const mine = ink(from + i * 2, p.lens ? Object.assign({}, p, { fill: [1, 1, 1], line: null }) : p, shape), clip = p.clip && ink(from + i * 2 + 1, { fill: [1, 1, 1], size: p.whole, move: p.shift }, shape);
        let t = p.lens ? pic : mine; for (const [name, set] of p.fx || []) t = effect(t, name, set, maps);
        const mode = Math.max(0, MODES.indexOf(p.mode || 'NORMAL')), k = Math.max(0, Math.min(1, (p.opacity === undefined ? 100 : p.opacity) / 100)); if (!k) return;
        pic = run(LAY, [t, pic, p.lens ? mine : clip || mine], { 0: mode, 1: k, 2: p.lens || clip ? 1 : 0 });
        if (p.lens && !mode) cover = run(MAIN + 'o = max(at(p), texture(B, p / R) * v[1].x); }', [cover, mine], { 1: k });
        free(mark, pic, cover);
      });
      return { pic, cover };
    }
    const flat = c => run(MAIN + 'o = v[1]; }', [], { 1: c });
    const over = (r, below) => run(LEAST, [r.pic, below, r.cover]); // only what changed, on a see-through picture
    return Object.assign(engine, { begin, load, run, blur, effect, comp, flat, over, show, paint, take, free, taken, pool, COPY, MAIN });
  }
  root.Looks = { Engine, MODES, KNOWS: name => name === 'ADBE Gaussian Blur 2' || !!COLOUR[name] || !!SPACE[name] };
})(typeof window === 'undefined' ? module.exports : window);
