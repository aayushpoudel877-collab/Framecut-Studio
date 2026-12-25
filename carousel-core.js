// 3D cards for photos and videos. TEMPLATES place the cards, view() draws them with WebGL on a see-through background.
(function (root) {
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mod = (v, n) => ((v % n) + n) % n, both = p => p * p * (3 - 2 * p);
  const rand = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  // place(u, i, m, t): u is how far card i is from the front one, m how many cards. Gives x y z, turns rx ry rz, bend (radius), a (opacity). Sizes are in card widths.
  // cam: distance, tilt down, turn, roll in degrees
  // R on a layout: it circles around an axis this far behind the front card, so a person can stand in the middle
  const ring = (r, o = {}) => Object.assign((u, i, m) => { const a = u / m * TAU, R = r * Math.max(m, 5) / TAU; return Object.assign({ x: Math.sin(a) * R, z: (Math.cos(a) - 1) * R, ry: a, bend: o.flat ? 0 : R }, o.up ? { y: o.up(u, i, m) } : {}); }, { R: m => r * Math.max(m, 5) / TAU });
  const inside = (u, i, m) => { const R = 1.12 * m / TAU, a = u / m * TAU; return { x: Math.sin(a) * R, z: R * (1 - Math.cos(a)), ry: -a, bend: -R, a: clamp((Math.cos(a) + 0.2) * 3) }; };
  const wheel = r => (u, i, m) => { const a = u / m * TAU, R = r * Math.max(m, 5) / TAU; return { y: -Math.sin(a) * R, z: (Math.cos(a) - 1) * R, rx: a }; };
  const flow = (turn, near, gap) => u => { const c = clamp(u, -1, 1); return { x: c * near + (u - c) * gap, z: -Math.abs(c) * 0.8 - Math.max(0, Math.abs(u) - 1) * 0.12, ry: -c * turn }; };
  const line = o => (u, i, m, t) => { const z = o.z ? o.z(u, t) : 0, y = o.y ? o.y(u, t) : 0; return { x: u * o.gap, y, z, ry: o.ry ? o.ry(u, t) : 0, rz: o.rz ? o.rz(u, t) : 0, rx: o.rx ? o.rx(u, t) : 0 }; };
  const spiral = (rise, r, step) => Object.assign(u => ({ x: Math.sin(u * step) * r, z: (Math.cos(u * step) - 1) * r, y: -u * rise, ry: u * step, bend: r }), { R: () => r });
  const wall = (rows, gap, o = {}) => (u, i, m, t, s) => { const cols = m / rows, row = i % rows, col = Math.floor(i / rows), d = row % 2 ? -1 : 1, q = mod(col + d * s + cols / 2, cols) - cols / 2; return { x: q * gap, y: ((rows - 1) / 2 - row) * o.high, z: o.bow ? -q * q * o.bow : 0, ry: o.bow ? -q * o.bow * -1.6 : 0, a: clamp((cols / 2 - Math.abs(q)) * 2.5) }; };
  const deck = (dir, lift) => u => u < 0 ? { x: dir ? u * 2.6 * dir : 0, y: dir ? 0 : -u * 3, rz: -u * 0.5 * (dir || 0), z: 0.3 * Math.sin(-u * Math.PI), a: clamp(1 + u * 1.3) } : { y: u * lift, z: -u * 0.42, x: 0, a: clamp(4.5 - u) };
  const T = (cat, name, min, place, cam, o) => Object.assign({ cat, name, min, place, cam, speed: 0.5 }, o);
  const TEMPLATES = [
    T('Rings', 'Classic ring', 8, ring(1.15), [6.2, 8, 0, 0]), T('Rings', 'Tight ring', 6, ring(1.02), [5, 4, 0, 0]), T('Rings', 'Wide orbit', 12, ring(1.3, { flat: true }), [8.5, 16, 0, 0]), T('Rings', 'Tilted orbit', 10, ring(1.2), [7.4, 14, 0, -16]), T('Rings', 'Saturn', 12, ring(1.12, { flat: true }), [8.6, 34, 0, 20]),
    T('Rings', 'Inside the ring', 12, inside, [3.6, 0, 0, 0]), T('Rings', 'Rolling wheel', 9, wheel(1.75), [6.6, 0, -12, 0], { tall: true }), T('Rings', 'Wavy ring', 10, ring(1.2, { up: (u, i, m) => Math.sin(u / m * TAU * 3) * 0.42 }), [7.2, 10, 0, 0]), T('Rings', 'Turning cube', 4, ring(Math.PI / 5, { flat: true }), [4.6, 12, 0, 0], { cube: true }),
    T('Slides', 'Cover flow', 9, flow(1.05, 1.02, 0.42), [4.6, 0, 0, 0], { stop: true }), T('Slides', 'Wide cover flow', 9, flow(0.7, 1.25, 0.9), [5.2, 4, 0, 0], { stop: true }), T('Slides', 'Hero in front', 7, u => { const q = Math.abs(clamp(u, -1, 1)); return { x: clamp(u, -1, 1) * 1.15 + (u - clamp(u, -1, 1)) * 0.8, z: 0.75 - q * 1.5 - Math.max(0, Math.abs(u) - 1) * 0.7 }; }, [4.9, 0, 0, 0], { stop: true }),
    T('Slides', 'Card stack', 7, deck(1, 0.16), [4.4, 6, 0, 0], { stop: true }), T('Slides', 'Stack lifts off', 7, deck(0, 0.18), [4.6, 8, 0, 0], { stop: true }), T('Slides', 'Hand of cards', 7, u => ({ x: Math.sin(u * 0.24) * 3, y: Math.cos(u * 0.24) * 3 - 3, z: -Math.abs(u) * 0.05 + (Math.abs(u) < 0.5 ? 0.3 : 0), rz: -u * 0.24 }), [5, 0, 0, 0], { stop: true }), T('Slides', 'Page turn', 6, u => u < 0 ? { ry: Math.max(-1, u) * 2.4, x: Math.max(-1, u) * 0.8, z: -Math.sin(Math.min(1, -u) * Math.PI) * -0.3, a: clamp(2 + u * 2) } : { z: -u * 0.3, a: clamp(4 - u) }, [3.8, 0, 0, 0], { stop: true }),
    T('Streams', 'Straight stream', 9, line({ gap: 1.12 }), [4.6, 0, 0, 0]), T('Streams', 'Slanted stream', 11, line({ gap: 1.1 }), [4.8, 4, 34, 4]), T('Streams', 'Ribbon', 13, line({ gap: 0.92, z: u => Math.sin(u * 0.9) * 0.9, ry: u => -Math.atan(Math.cos(u * 0.9) * 0.85) }), [5.6, 6, 0, 0]), T('Streams', 'Sea wave', 13, line({ gap: 1.06, y: (u, t) => Math.sin(u * 0.9 + t * 1.4) * 0.34, rz: (u, t) => Math.cos(u * 0.9 + t * 1.4) * 0.16 }), [5.4, 0, 0, 0]), T('Streams', 'Big arc', 13, u => ({ x: Math.sin(u * 0.19) * 5.6, z: (1 - Math.cos(u * 0.19)) * 5.6, ry: -u * 0.19, bend: -5.6 }), [5.4, 0, 0, 0]), T('Streams', 'Arc away', 13, u => ({ x: Math.sin(u * 0.2) * 5.4, z: (Math.cos(u * 0.2) - 1) * 5.4, ry: u * 0.2, bend: 5.4 }), [4.8, 0, 0, 0]), T('Streams', 'Dominoes', 15, line({ gap: 0.5, ry: () => 0.95 }), [5, 12, 0, 0]), T('Streams', 'Through the tunnel', 16, (u, i, m) => ({ x: Math.cos(i * 2.4) * 1.25, y: Math.sin(i * 2.4) * 1.5, z: -u * 0.95 - 1.5, ry: -Math.cos(i * 2.4) * 0.5, rx: Math.sin(i * 2.4) * 0.35, a: clamp((u + 5) * 1.2) * clamp((m / 2 - u) * 0.8) }), [4, 0, 0, 0], { deep: true }),
    T('Spirals', 'Spiral stairs', 15, spiral(0.42, 1.9, 0.75), [6.6, 6, 0, 0]), T('Spirals', 'Tall spiral', 19, spiral(0.75, 1.5, 0.95), [7.2, 0, 0, 0], { tall: true }), T('Spirals', 'Wide spiral', 17, spiral(0.26, 2.7, 0.52), [7.6, 10, 0, -8]), T('Spirals', 'Double spiral', 20, (u, i) => { const q = u * 0.55 + (i % 2) * Math.PI; return { x: Math.sin(q) * 1.7, z: (Math.cos(q) - 1) * 1.7, y: -u * 0.42, ry: q }; }, [7, 4, 0, 0], { tall: true }),
    T('Walls', 'Three-row wall', 21, wall(3, 1.1, { high: 1.42 }), [6.6, 0, 0, 0]), T('Walls', 'Leaning wall', 24, wall(3, 1.1, { high: 1.42 }), [6.2, 26, -22, 12]), T('Walls', 'Bowed wall', 24, wall(3, 1.12, { high: 1.44, bow: 0.12 }), [6, 0, 0, 0]), T('Walls', 'Two-row wall', 16, wall(2, 1.12, { high: 1.45 }), [5, 0, 18, 0]),
    T('Floating', 'Photo globe', 26, (u, i, m, t, s) => { const y = 1 - 2 * (i + 0.5) / m, r = Math.sqrt(1 - y * y), a = i * 2.39996 + s * 0.35, R = 2.5; return { x: Math.sin(a) * r * R, y: y * R, z: Math.cos(a) * r * R - R * 0.8, ry: a, rx: -Math.asin(y), k: 0.72 }; }, [7.4, 8, 0, 0]), T('Floating', 'Floating photos', 14, (u, i, m, t) => ({ x: (rand(i) - 0.5) * 5, y: mod(rand(i + 40) * 6 + t * 0.32 * (0.6 + rand(i + 9)), 6) - 3, z: -rand(i + 70) * 4, ry: Math.sin(t * 0.6 + i) * 0.35, rz: (rand(i + 5) - 0.5) * 0.3, a: clamp(3 - Math.abs(mod(rand(i + 40) * 6 + t * 0.32 * (0.6 + rand(i + 9)), 6) - 3)) }), [5.4, 0, 0, 0]), T('Floating', 'Falling prints', 12, (u, i, m, t) => { const q = mod(rand(i) * 6 - t * 0.7 * (0.7 + rand(i + 3) * 0.5), 6) - 3; return { x: (rand(i + 20) - 0.5) * 4.4, y: q, z: -rand(i + 50) * 3, rx: t * 0.7 + i, ry: Math.sin(t + i) * 0.7, rz: rand(i) * 2, a: clamp(3 - Math.abs(q)) }; }, [5.2, 0, 0, 0]),
  ];
  const MATERIALS = ['Photo only', 'White frame', 'Glass', 'Gold', 'Silver'];
  // Where every card is at t seconds, farthest first
  function cards(T, n, t, o) {
    let m = Math.max(T.min, n); if (T.cube) m = 4; if (/wall/i.test(T.name)) { const r = T.name === 'Two-row wall' ? 2 : 3; m = Math.ceil(m / r) * r; }
    let s = t * o.speed; if (o.stop) { const f = Math.floor(s); s = f + both(clamp((s - f) * 1.8 - 0.4)); }
    return Array.from({ length: m }, (_, i) => { const u = mod(i - s + m / 2, m) - m / 2, c = Object.assign({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, bend: 0, a: 1, k: 1 }, T.place(u, i, m, t, s)); if (T.cat === 'Streams' || T.cat === 'Slides' || T.cat === 'Spirals') c.a *= clamp((m / 2 - Math.abs(u)) * 1.6); c.photo = T.cube ? mod(i + 4 * Math.round((s - i) / 4), n) : i % n; return c; });
  }

  // ---------- 4 by 4 matrices, columns first ----------
  const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + q] * b[c * 4 + k]; r[c * 4 + q] = v; } return r; };
  const turn = (axis, a) => { const c = Math.cos(a), s = Math.sin(a); return axis === 0 ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 1 ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

  const VS = `#version 300 es
in vec2 p; uniform mat4 M, P; uniform vec2 size; uniform float bend, mirror, floorY; uniform vec4 plane; out vec2 uv; out vec3 N, W; out float side;
void main() { vec2 q = p * size * .5; vec3 v = vec3(q, 0.), n = vec3(0., 0., 1.);
  if (abs(bend) > .01) { float a = q.x / bend; v = vec3(sin(a) * bend, q.y, (cos(a) - 1.) * bend); n = vec3(sin(a), 0., cos(a)); }
  vec4 w = M * vec4(v, 1.); N = mat3(M) * n; side = dot(plane, w); if (mirror > .5) w.y = 2. * floorY - w.y; W = w.xyz; uv = p * .5 + .5; gl_Position = P * w; }`;
  const FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 N, W; in float side; out vec4 o; uniform float part; uniform sampler2D tex; uniform vec2 size, crop; uniform float radius, alpha, blur, mirror, floorY, time, shine; uniform int kind;
float box(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void main() { if (part * side < 0.) discard; vec2 q = (uv - .5) * size; vec3 n = normalize(N); bool back = gl_FrontFacing; if (mirror > .5) back = !back; if (back) n = -n;
  float aa = max(fwidth(q.x), fwidth(q.y)) + blur * .006, d = box(q, size * .5 - aa, radius), rim = kind == 0 ? 0. : kind == 2 ? .05 : .045, inner = box(q, size * .5 - rim - aa, max(radius - rim, .005));
  float cover = 1. - smoothstep(-aa, aa, d), pic = 1. - smoothstep(-aa, aa, inner);
  vec2 s = kind == 0 ? uv : (q / (size - 2. * rim)) + .5; if (back) s.x = 1. - s.x; s = (s - .5) * crop + .5; s.y = 1. - s.y;
  vec3 c = textureLod(tex, s, blur + max(0., log2(max(length(dFdx(s) * vec2(textureSize(tex, 0))), length(dFdy(s) * vec2(textureSize(tex, 0))))))).rgb;
  vec3 eye = normalize(vec3(0., 0., 6.) - W), h = normalize(eye + normalize(vec3(.35, .8, .7))); float spec = pow(max(dot(n, h), 0.), 40.), light = mix(.55, 1., clamp(dot(n, normalize(vec3(.1, .25, 1.))), 0., 1.));
  float band = sin((q.x + q.y) * 5. + n.x * 9. + time * .8) * .5 + .5; vec3 edge = vec3(1.); float ea = 1.;
  if (kind == 3) edge = mix(vec3(.52, .33, .08), vec3(1., .9, .56), band); if (kind == 4) edge = mix(vec3(.42, .45, .5), vec3(1.), band);
  if (kind == 2) { ea = .34 + .5 * band * band + .4 * smoothstep(-.012, 0., d); edge = vec3(.93, .97, 1.); }
  float glare = smoothstep(.34, 0., abs(fract((q.x - q.y * .45) * .32 + n.x * .9 - time * .05) - .5)) * (kind == 2 ? .22 : .08) * shine;
  c = c * light + spec * .35 * shine + glare; if (back) c *= .55; vec3 rgb = mix(edge * (kind == 1 ? light : 1.), c, pic); float a = cover * mix(ea, 1., pic) * alpha;
  if (mirror > .5) a *= .32 * clamp(1. - (floorY - W.y) / .9, 0., 1.);
  o = vec4(rgb * a, a); }`;

  function view(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true }); if (!gl) throw new Error('3D drawing is off in this app. Turn on GPU acceleration, or update the graphics driver.');
    const build = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, build(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, build(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    const strip = []; for (let i = 0; i <= 32; i++) strip.push(i / 16 - 1, -1, i / 16 - 1, 1); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW); const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['M', 'P', 'size', 'bend', 'mirror', 'floorY', 'crop', 'radius', 'alpha', 'blur', 'time', 'shine', 'kind', 'plane', 'part'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let tex = [];
    function photo(i, img) { // an image, canvas or decoded frame
      const t = tex[i] = tex[i] || { id: gl.createTexture() }; t.w = img.width; t.h = img.height; gl.bindTexture(gl.TEXTURE_2D, t.id); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const clear = () => { tex.forEach(t => gl.deleteTexture(t.id)); tex = []; };
    // o: { speed, stop, zoom, tilt, spin, shape (width / height), corner, kind, mirror, blur }
    // seat: a person in the middle, as { x, chin, half } in parts of the frame. part: -1 draws what is behind them, 1 what is in front, 0 everything
    function draw(T, t, o, seat, part = 0) {
      const W = canvas.width, H = canvas.height; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!tex.length) return;
      const w = Math.min(1, o.shape * 1.28), h = w / o.shape, [dist, tilt, yaw, roll] = T.cam, unit = Math.min(H, W * (T.tall ? 1.78 : 1.5)), f = 2.9 * o.zoom, near = 0.1, far = 60;
      const P = [f * unit / W, 0, 0, 0, 0, f * unit / H, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0], R = Math.PI / 180;
      let G = mul(move(0, 0, -dist), mul(turn(2, roll * R), mul(turn(0, (tilt + o.tilt) * R), turn(1, (yaw + o.spin) * R)))), plane = [0, 0, 0, 0];
      if (seat) { // turn around the person, wide enough for the body, with the front cards just under the chin
        const r = T.place.R(T.cube ? 4 : Math.max(T.min, tex.length)), D = dist + r, a = (Math.max(tilt, 13) + o.tilt) * R, wide = clamp(seat.half * 1.2, 0.24, 0.5) * 2 * D / r, lean = mul(turn(2, roll * R), turn(0, a)), up = h / 2 * Math.cos(a) - r * Math.sin(a), px = wide * o.zoom * W / H;
        P[0] = wide * o.zoom; P[5] = px; P[8] = 1 - 2 * seat.x; P[9] = 2 * (seat.chin + 0.015) - 1 + (T.cat === 'Rings' ? px * up / (D - r * Math.cos(a) - h / 2 * Math.sin(a)) : 0);
        G = mul(move(0, 0, -D), mul(lean, mul(turn(1, (yaw + o.spin) * R), move(0, 0, r)))); plane = [lean[8], lean[9], lean[10], lean[10] * D];
      }
      const list = cards(T, tex.length, t, o).filter(c => c.a > 0.004).map(c => { const M = mul(G, mul(move(c.x, c.y, c.z), mul(turn(1, c.ry), mul(turn(0, c.rx), turn(2, c.rz))))); return Object.assign(c, { M, far: M[14] }); }).filter(c => c.far < -0.35).sort((a, b) => a.far - b.far);
      const low = -h / 2 - 0.04, front = Math.max(...list.map(c => c.far));
      gl.uniformMatrix4fv(U.P, false, new Float32Array(P)); gl.uniform1f(U.time, t); gl.uniform1f(U.shine, 1); gl.uniform1i(U.kind, o.kind); gl.uniform4f(U.plane, ...plane); gl.uniform1f(U.part, part); gl.uniform1f(U.floorY, low);
      const pass = m => list.forEach(c => { const q = tex[c.photo], k = c.k, cw = w * k, ch = h * k, own = q.w / q.h, crop = own > o.shape ? [o.shape / own, 1] : [1, own / o.shape]; gl.bindTexture(gl.TEXTURE_2D, q.id); gl.uniform1f(U.mirror, m); gl.uniformMatrix4fv(U.M, false, c.M); gl.uniform2f(U.size, cw, ch); gl.uniform2f(U.crop, ...crop); gl.uniform1f(U.radius, o.corner * Math.min(cw, ch) * 0.5); gl.uniform1f(U.bend, c.bend); gl.uniform1f(U.alpha, c.a * clamp((-c.far - 0.35) * 1.6)); gl.uniform1f(U.blur, Math.min(6, o.blur * Math.max(0, Math.abs(front - c.far) - 0.35) * 1.5)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66); });
      if (o.mirror) pass(1); pass(0);
    }
    return { photo, clear, draw, get count() { return tex.length; } };
  }
  const start = T => ({ speed: T.speed, stop: !!T.stop, zoom: 1, tilt: 0, spin: 0, shape: 0.75, corner: 0.14, kind: 0, mirror: false, blur: 0 });
  // Coloured stand-ins, until photos are chosen
  function sample(i) { const c = document.createElement('canvas'), g = c.getContext('2d'), h = (i * 47 + 200) % 360; c.width = 384; c.height = 512; const f = g.createLinearGradient(0, 0, 200, 512); f.addColorStop(0, `hsl(${h},55%,62%)`); f.addColorStop(1, `hsl(${h + 40},60%,30%)`); g.fillStyle = f; g.fillRect(0, 0, 384, 512); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(270 - i * 12, 150, 46, 0, TAU); g.fill(); [0.5, 0.75].forEach((a, k) => { g.fillStyle = `hsla(${h + 20 * k},45%,${34 - k * 14}%,${a})`; g.beginPath(); g.moveTo(0, 512); g.lineTo(0, 330 + k * 60); g.lineTo(130 + i * 14, 230 + k * 90); g.lineTo(384, 400 + k * 30); g.lineTo(384, 512); g.fill(); }); return c; }
  const api = { TEMPLATES, MATERIALS, cards, view, start, sample };
  root.Carousel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? {} : window);
