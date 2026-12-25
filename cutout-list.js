// Auto Cutout: looks for a person, pet or product found in the footage. Each is a few lines for the graphics card.
// In a look: p pixel, m how much of it is the person, d steps to the person's edge (below 0 inside), me the person's own colour, head and foot places, time and len seconds.
// lay(colour, cover) puts something behind the person, lit(light) shines behind them, top(colour, cover) goes over everything. bg(p) is the picture without the person, man(p) only the person.
// The clip that comes out is see-through wherever the footage should be seen, so the person keeps their full quality.
(function (root) {
  const HELP = `
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
vec4 man(vec2 q) { vec2 k = q / R; if (k.x < 0. || k.y < 0. || k.x > 1. || k.y > 1.) return vec4(0); float a = texture(B, k).a; return vec4(texture(C, k).rgb * a, a); }
float dist(vec2 q) { return texture(D, q / R).r - v[22].z; }
vec3 bg(vec2 q) { return texture(F, q / R).rgb; }
vec2 turn(vec2 q, float a) { return vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0, 4, 2), 6.) - 3.) - 1., 0., 1.); }
float cov(float x) { return clamp(.5 - x * u, 0., 1.); }
float ease(float x) { x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
float back(float x) { x = clamp(x, 0., 1.) - 1.; return 1. + x * x * (2.7 * x + 1.7); }
float line(vec2 q) { float a = 0., b = 0., e = 1.5 * u; for (int i = -1; i < 2; i++) { float w = i == 0 ? 2. : 1., k = float(i) * e; a += w * (luma(at(q + vec2(e, k)).rgb) - luma(at(q + vec2(-e, k)).rgb)); b += w * (luma(at(q + vec2(k, e)).rgb) - luma(at(q + vec2(k, -e)).rgb)); } return length(vec2(a, b)); }
#define lay(c, a) L = over(vec4(c, 1) * (a), L)
#define top(c, a) T = over(vec4(c, 1) * (a), T)
#define lit(c) { vec3 q_ = clamp(c, 0., 1.); L = over(vec4(q_, max(q_.r, max(q_.g, q_.b))), L); }
`;
  const START = 'void main() { vec2 p = gl_FragCoord.xy * R / Q; float m = texture(B, p / R).a, d = dist(p), len = v[22].y; vec4 L = vec4(0), T = vec4(0); vec3 me = texture(C, p / R).rgb; vec2 head = vec2(v[23].x, mix(v[23].w, v[23].y, .55)), foot = vec2(v[23].x, R.y);\n';
  // Soft edges are mixed anew from the person's own colour, so nothing of the old background is left in the hair
  const END = '\no = over(T, vec4(mix(L.rgb, me * L.a, m), L.a) * (1. - smoothstep(.9, 1., m))) * v[22].x; }';

  const SLIDERS = { blur: ['Blur', 0, 100], amount: ['Strength', 0, 100], dark: ['Darkness', 0, 100], light: ['Light', 0, 100], contrast: ['Contrast', -50, 100], size: ['Size', 4, 200], big: ['Size', 60, 900], count: ['How many', 1, 30], lines: ['Lines', 20, 240], speed: ['Speed', 0, 100], width: ['Width', 1, 60], gap: ['Gap', 0, 80], glow: ['Glow', 0, 100], shadow: ['Shadow', 0, 100], rough: ['Roughness', 0, 100], wiggle: ['Wiggle', 0, 1], across: ['Across', -300, 300], down: ['Down', -300, 300], soft: ['Softness', 1, 120], bend: ['Bend', 0, 100], split: ['Colour split', 0, 40], margin: ['Margin', 0, 80], zoom: ['Zoom', 0, 60] };
  const COLOURS = { colour: 'Colour', second: 'Second colour' };
  const soft = k => (E, t, n, s) => ({ F: E.blur(t.F, s.blur * n.u * k) });
  const SHOW = 'L = texture(E, p / R);', CLOUD = 'clouds(vec3(p / (70. * u), 3.))';
  const LOOKS = [
    ['Remove background', 'Background', {}, {}, 'T = man(p);', { hide: true }],
    ['Blur background', 'Background', { blur: 40 }, {}, 'lay(bg(p), 1.);', { pre: soft(0.6) }],
    ['Lens blur', 'Background', { blur: 45, light: 55 }, {}, 'vec3 s = vec3(0); float n = 0.; for (int i = 0; i < 96; i++) { float r = sqrt((float(i) + .5) / 96.) * $blur * .9 * u, a = float(i) * 2.39996; vec3 c = bg(p + vec2(cos(a), sin(a)) * r); float w = 1. + pow(luma(c), 5.) * $light * .3; s += c * w; n += w; } lay(s / n, 1.);', { pre: soft(0.05) }],
    ['Black and white', 'Background', { amount: 100, contrast: 10 }, {}, 'lay(clamp(vec3((luma(bg(p)) - .5) * (1. + $contrast / 100.) + .5), 0., 1.), $amount / 100.);'],
    ['Dark background', 'Background', { dark: 70 }, {}, 'lay(vec3(0), $dark / 100. * (.8 + .2 * smoothstep(.15, .7, length(p - head) / R.y)));'],
    ['Spotlight', 'Background', { dark: 88, light: 60 }, { colour: '#ffe9c4' }, 'vec2 q = (p - vec2(v[23].x, -.25 * R.y)) / R.y; float k = (1. - smoothstep(.16, .42, abs(q.x) / max(q.y, .01))) * (1. - smoothstep(.5, 1.5, q.y) * .6); lay(vec3(.01, .012, .03), $dark / 100.); lit($colour * k * $light / 100. * .55);'],
    ['Plain colour', 'Background', { light: 30, shadow: 25 }, { colour: '#f2b632' }, 'lay($colour * (1. + $light / 100. * (.25 - length(p - head) / R.y * .9)), 1.); lay(vec3(0), $shadow / 100. * (1. - smoothstep(-10., 70., dist(p - vec2(14, 24) * u))));'],
    ['Green screen', 'Background', {}, { colour: '#00b140' }, 'lay($colour, 1.);'],
    ['Your background', 'Background', { blur: 0, light: 30 }, {}, 'vec3 c = texture(E, p / R).rgb; lay(c, 1.); top(c, smoothstep(-22., 0., d) * m * $light / 100. * luma(c));', { media: true }],
    ['Moving gradient', 'Background', { speed: 40 }, { colour: '#6a3df0', second: '#ff6fa5' }, 'vec2 q = p / R.y; float z = time * $speed * .006, a = clouds(vec3(q * 1.7 + z, z)), b = clouds(vec3(q * 1.3 - z + 5., z + 3.)); lay(mix(mix($colour, $second, smoothstep(.3, .7, a)), vec3(1), smoothstep(.55, .85, b) * .4), 1.);'],
    ['Two colours', 'Background', {}, { colour: '#ff5a3c', second: '#1f2a5a' }, 'vec2 q = p - R * .5; lay($colour, 1.); lay($second, cov((q.x + q.y * .28) / -u + (1. - ease(time / .6)) * R.x / u));'],
    ['Duotone', 'Background', { contrast: 20 }, { colour: '#ffd23f', second: '#2b1a6b' }, 'lay(mix($second, $colour, clamp((luma(bg(p)) - .5) * (1. + $contrast / 60.) + .5, 0., 1.)), 1.);'],
    ['Big circle', 'Background', { big: 380 }, { colour: '#ffcf33', second: '#20242e' }, 'float r = length(p - head - vec2(0, 50) * u) / u; lay($second, 1.); lay($colour, cov(r - $big * back(time / .5))); lay(mix($colour, vec3(1), .5), cov(abs(r - $big * 1.12 * back((time - .12) / .5)) - 2.5) * step(.12, time));'],
    ['Sun rays', 'Background', { count: 16, speed: 30 }, { colour: '#ffb703', second: '#fb8500' }, 'vec2 q = p - head; float n = floor($count), x = atan(q.y, q.x) / 6.28319 * n + time * $speed * .01; lay(mix($colour, $second, clamp((abs(fract(x) - .5) - .25) * 6.28319 * length(q) / n + .5, 0., 1.)), 1.); lay(vec3(1), .35 * exp(-length(q) / (300. * u)));'],
    ['Speed lines', 'Background', { lines: 110, amount: 100 }, { colour: '#111111', second: '#ffffff' }, 'vec2 q = p - head; float n = floor($lines), a = atan(q.y, q.x) / 6.28319 * n, i = floor(a), f = floor(time * 12.), w = clamp((length(q) / length(R) - .14 - hash(vec3(i, f, 4)) * .26) * 1.5, 0., .48) * (.3 + .7 * hash(vec3(i, f, 9))); lay($second, $amount / 100.); lay($colour, clamp((w - abs(fract(a) - .5)) * 6.28319 * length(q) / n + .5, 0., 1.) * step(.001, w));'],
    ['Zoom blur', 'Background', { amount: 45 }, {}, 'vec3 s = vec3(0); float j = hash(vec3(p, time)); for (int i = 0; i < 48; i++) s += bg(head + (p - head) * (1. - (float(i) + j) / 48. * $amount / 150.)); lay(s / 48., 1.);'],
    ['Halftone', 'Background', { size: 16 }, { colour: '#14213d', second: '#fca311' }, 'float n = max($size * u, 2.); vec2 q = turn(p, .4) / n, c = floor(q) + .5; float r = sqrt(1. - luma(bg(turn(c * n, -.4)))) * .74; lay(mix($second, $colour, clamp((r - length(q - c)) * n + .5, 0., 1.)), 1.);'],
    ['Pixel background', 'Background', { size: 40 }, {}, 'float n = $size * u; lay(bg((floor(p / n) + .5) * n), 1.);', { pre: (E, t, n, s) => ({ F: E.blur(t.F, s.size * n.u * 0.35) }) }],
    ['Ribbed glass', 'Background', { size: 46, bend: 50 }, {}, 'float x = fract(p.x / ($size * u)) - .5; lay(clamp(bg(p + vec2(x * $bend * 3. * u, 0)) * (1.08 - abs(x) * .4) + pow(abs(x) * 2., 8.) * .12, 0., 1.), 1.);', { pre: (E, t, n) => ({ F: E.blur(t.F, 4 * n.u) }) }],
    ['Glitch background', 'Background', { amount: 50, split: 12 }, {}, 'float f = floor(time * 12.), r = floor(p.y / (u * mix(16., 90., hash(vec3(f, 1, 1))))), x = (hash(vec3(r, f, 3)) - .5) * step(.62, hash(vec3(r, f, 2))) * $amount * 6. * u; vec2 s = vec2($split * u, 0), q = p + vec2(x, 0); lay(vec3(bg(q + s).r, bg(q).g, bg(q - s).b), 1.);'],
    ['TV static', 'Background', { size: 4, amount: 100 }, {}, 'float n = hash(vec3(floor(p / ($size * .5 * u)), floor(time * 24.))); lay(vec3(n * (.6 + .4 * sin(p.y / R.y * 9. - time * 5.))), $amount / 100.);'],
    ['Checkers', 'Background', { size: 90, speed: 40 }, { colour: '#111111', second: '#f5f1e6' }, 'vec2 q = p / (u * $size) + time * $speed * .012, k = clamp((abs(fract(q * .5) - .5) - .25) * 2. * $size * u, -.5, .5); lay(mix($colour, $second, .5 - 2. * k.x * k.y), 1.);'],
    ['Groovy waves', 'Background', { size: 190, speed: 30 }, { colour: '#e4572e', second: '#2e86ab' }, 'float x = (p.y + sin(p.x / R.x * 6.28319 + time * .9) * 60. * u + sin(p.x / R.x * 3. - time * .5) * 40. * u) / (u * $size * 1.6) + time * $speed * .01, f = fract(x) * 4., i = floor(f); vec3 k[4] = vec3[4]($colour, $second, mix($colour, vec3(1), .65), mix($second, vec3(0), .45)); lay(mix(k[int(mod(i + 3., 4.))], k[int(i)], clamp((f - i) * $size * .4 * u, 0., 1.)), 1.);'],
    ['Paper', 'Background', { shadow: 45 }, { colour: '#ead9b8' }, 'float n = clouds(vec3(p / (70. * u), 1)) * .5 + noise(vec3(p / (2. * u), 2)) * .22 + clouds(vec3(p.x / (7. * u), p.y / (90. * u), 4)) * .28; lay(min($colour * (.8 + .36 * n), 1.), 1.); lay(vec3(0), $shadow / 100. * (1. - smoothstep(-6., 46., dist(p - vec2(10, 20) * u))));'],
    ['Retro sun', 'Background', { big: 330, speed: 40 }, { colour: '#ff2e97', second: '#5b2be0' }, 'float y = p.y / R.y, z = .66; vec2 q = (p - vec2(R.x * .5, z * R.y - $big * .42 * u)) / u; vec3 c = mix($second * .22, $colour * .8, smoothstep(0., z, y)); c = mix(c, mix(vec3(1, .86, .3), $colour, clamp(q.y / $big * .8 + .45, 0., 1.)), cov(length(q) - $big) * (1. - smoothstep(.0, .1, fract(q.y / 44.) - .8 + q.y / $big * .4) * step(0., q.y))); if (y > z) { float k = .17 / (y - z + .003); vec2 g = vec2((p.x - R.x * .5) / R.y * k * 9., k * 2.2 + time * $speed * .03), w = fwidth(g), l = 1. - smoothstep(w * .6, w * 2., abs(fract(g) - .5)); c = $second * .1 + $colour * max(l.x, l.y) * (1. - exp((z - y) * 16.)); } lay(c, 1.);'],
    ['Smoke', 'Background', { amount: 85, speed: 40 }, { colour: '#ff4d6d', second: '#5e60ce' }, 'vec2 q = p / (420. * u); float z = time * $speed * .012; vec2 w = vec2(clouds(vec3(q * 1.2 + vec2(0, z), z)), clouds(vec3(q * 1.2 + vec2(7, z), z + 4.))); w = vec2(clouds(vec3(q * 2.1 + w * 2.6 + vec2(0, z * 1.8), z + 9.)), clouds(vec3(q * 2.1 + w * 2.6 + vec2(3, z * 1.8), z + 13.))); float n = clouds(vec3(q * 3. + w * 3.4 + vec2(0, z * 2.6), z)) * .65 + clouds(vec3(q * 9. + w * 5. + vec2(0, z * 4.), z)) * .35, k = smoothstep(.3, .72, n + .24 * exp(-max(d, 0.) / 190.) - .12); lay(mix($colour, $second, smoothstep(.34, .66, w.x)) * (.55 + .75 * n), min(k * 1.15, 1.) * $amount / 100. * exp(-max(d - 200., 0.) / 420.));'],

    ['White sticker', 'Outline', { width: 15, shadow: 45 }, { colour: '#ffffff' }, 'lay(vec3(0), $shadow / 100. * (1. - smoothstep($width - 6., $width + 34., dist(p - vec2(7, 15) * u)))); lay($colour, cov(d - $width));'],
    ['Double line', 'Outline', { width: 10 }, { colour: '#ffffff', second: '#ff3d68' }, 'lay($second, cov(d - $width * 2.1)); lay($colour, cov(d - $width));'],
    ['Colour layers', 'Outline', { width: 14 }, { colour: '#ffd23f', second: '#d1105a' }, 'for (int i = 5; i > 0; i--) { float k = float(i); lay(mix($colour, $second, (k - 1.) / 4.), cov(dist(p - vec2(sin(time * 1.6 + k), cos(time * 1.3 + k)) * k * 1.6 * u) - $width * k)); }'],
    ['Neon outline', 'Outline', { width: 5, gap: 12, glow: 80 }, { colour: '#00e5ff' }, 'float x = abs(d - $gap), f = time < .5 ? step(.45, hash(vec3(floor(time * 22.), 1, 2))) : 1.; lit($colour * f * $glow / 100. * (exp(-x / 9.) * .6 + exp(-x / 46.) * .5)); lay(mix(vec3(1), $colour, smoothstep(0., $width, x) * .55), (1. - smoothstep($width * .5 - .6, $width * .5 + .9, x)) * f);'],
    ['Rainbow outline', 'Outline', { width: 12, speed: 40, glow: 60 }, {}, 'vec2 q = p - head; vec3 c = hue(atan(q.y, q.x) / 6.28319 + time * $speed * .008); lit(c * exp(-max(d - $width, 0.) / 34.) * $glow / 100.); lay(c, cov(d - $width));'],
    ['Soft glow', 'Outline', { big: 150, glow: 90, speed: 40 }, { colour: '#8f6bff', second: '#ff7ac8' }, 'float n = clouds(vec3(p / (130. * u) + vec2(0, time * $speed * .02), time * .3)); vec3 c = mix($colour, $second, smoothstep(.34, .66, n)); float k = exp(-max(d, 0.) / ($big * .55)) * (.5 + n) * $glow / 100.; lay(c, min(k * .75, 1.)); lit(c * k * .7);'],
    ['Fire', 'Outline', { size: 110, glow: 70 }, { colour: '#ff5a00', second: '#ffe27a' }, 'float n = clouds(vec3(p.x / (34. * u), p.y / (62. * u) + time * 3., time * .8)), w = noise(vec3(p / (90. * u) + vec2(0, time * 1.4), 2)), x = dist(p + vec2((n - .5) * 60., n * w * $size * 2.2) * u), k = (1. - smoothstep(-16., 26., x)) * smoothstep(.12, .5, n); lit($colour * exp(-max(d, 0.) / 60.) * $glow / 100. * .6); lit(mix($colour * vec3(1, .7, .6), $second, k * k) * k * 1.25);'],
    ['Electric', 'Outline', { size: 40, gap: 14, glow: 85 }, { colour: '#6fb7ff' }, 'float f = floor(time * 15.); for (int i = 0; i < 3; i++) { vec3 z = vec3(p / u, f * 1.7 + float(i) * 9.); float n = d - $gap - ((clouds(z / vec3(64, 64, 1)) - .5) * 2.2 + (noise(z / vec3(17, 17, 1)) - .5) * .45) * $size * (1. + float(i) * .4), x = abs(n) / max(length(vec2(dFdx(n), dFdy(n))) * u, .3) * (i == 0 ? 1. : 1.7); lit($colour * $glow / 100. * (exp(-x / 5.) * .8 + exp(-x / 24.) * .4)); lay(vec3(1), (1. - smoothstep(1., 2.8, x)) * .95); }'],
    ['Ring waves', 'Outline', { gap: 44, count: 5, speed: 45 }, { colour: '#ffffff' }, 'float x = d / max($gap, 4.) - time * $speed * .03; lay($colour, (1. - smoothstep(3.6, 5., abs(fract(x) - .5) * max($gap, 4.))) * clamp(1. - d / (max($gap, 4.) * floor($count)), 0., 1.) * step(1., d));'],
    ['Colour ghosts', 'Outline', { size: 26 }, { colour: '#ff2d55', second: '#00e5ff' }, 'float f = floor(time * 10.), j = $size * (.55 + .6 * hash(vec3(f, 1, 2))), y = (hash(vec3(f, 5, 1)) - .5) * 10.; lay($colour, .85 * cov(dist(p + vec2(j, y) * u))); lay($second, .85 * cov(dist(p - vec2(j, y) * u)));'],
    ['Torn paper', 'Outline', { width: 24, rough: 40, shadow: 50, wiggle: 1 }, { colour: '#ffffff' }, 'float f = floor(time * 6.) * step(.5, $wiggle), n = clouds(vec3(p / (34. * u), f * 3.)) * .7 + noise(vec3(p / (6. * u), f)) * .3, x = d - $width - (n - .5) * $rough; lay(vec3(0), $shadow / 100. * (1. - smoothstep(-6., 42., dist(p - vec2(8, 17) * u) - $width))); lay($colour * mix(.78, 1., smoothstep(-1., -9., x)) * (.93 + .07 * noise(vec3(p / (2. * u), 7))), cov(x));'],
    ['Moving dashes', 'Outline', { width: 7, size: 34, speed: 40, gap: 14 }, { colour: '#ffffff' }, SHOW, { lines: 'dash' }],
    ['Scribble', 'Outline', { width: 4, rough: 45, count: 3, gap: 10 }, { colour: '#ffffff' }, SHOW, { lines: 'scribble' }],
    ['Draw on', 'Outline', { width: 7, gap: 8, speed: 50 }, { colour: '#ffe14d' }, SHOW, { lines: 'draw' }],
    ['Running light', 'Outline', { width: 6, gap: 6, speed: 45, glow: 80 }, { colour: '#7cf5ff' }, SHOW, { lines: 'run' }],
    ['Doodle lines', 'Outline', { width: 11, size: 90, gap: 30, count: 24 }, { colour: '#ffffff' }, SHOW, { lines: 'burst' }],
    ['Sparkles', 'Outline', { amount: 60, big: 230 }, { colour: '#fff2b0' }, 'float s = 0.; vec2 i = floor(p / (84. * u)); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = i + vec2(x, y); float g = time * .8 + hash(vec3(c, 1)), h = hash(vec3(c, floor(g) + 3.)); vec2 k = (c + vec2(h, hash(vec3(c, floor(g) + 8.)))) * 84. * u, w = abs(p - k) / u; float q = dist(k), r = 60. * fract(h * 7.) + 26.; if (fract(h * 13.) > $amount / 100. || q < 4. || q > $big) continue; s += sin(fract(g) * 3.14159) * (exp(-w.x * w.y / (r * .24) - max(w.x, w.y) / (r * .4)) * 1.2 + exp(-dot(w, w) / (r * 1.1))); } lit(mix($colour, vec3(1), min(s, 1.) * .6) * s);'],
    ['Shadow copy', 'Outline', { across: 46, down: 0 }, { colour: '#ff3b30' }, 'lay($colour, cov(dist(p - vec2($across, $down) * u * ease(time / .4))));'],
    ['Long shadow', 'Outline', { big: 800, amount: 80 }, { colour: '#0b1020' }, 'float k = 0., n = 1e4, j = 0., x; for (int i = 0; i < 90 && k < $big; i++) { x = dist(p - vec2(.78, .62) * k * u); if (x < n) { n = x; j = k; } if (x < -1.) break; k += max(x * .8, 1.6); } lay($colour, cov(n) * $amount / 100. * (1. - j / $big));'],
    ['Wall shadow', 'Outline', { across: 60, down: 20, soft: 26, dark: 55 }, {}, 'lay(vec3(0), $dark / 100. * (1. - smoothstep(-$soft, $soft, dist(head + (p - vec2($across, $down) * u - head) / 1.03))));'],

    ['Echo trail', 'Person', { count: 4, zoom: 7, amount: 70 }, { colour: '#7a5cff' }, SHOW, { echo: true }],
    ['Side clones', 'Person', { count: 2, size: 110 }, {}, 'float z = back(time / .6); for (int i = 1; i <= int($count); i++) for (int s = -1; s < 2; s += 2) { float f = float(i); vec4 g = man(foot + (p - foot - vec2(float(s) * f * $size * 1.6 * u * z, 0)) / (1. - min(f * .07, .5))); g.rgb *= 1. - min(f * .17, .8); L = over(L, g); }'],
    ['Pop out of frame', 'Person', { amount: 60, width: 10, zoom: 0 }, { colour: '#5b4bff' }, 'float z = back(time / .5); vec2 a = vec2(R.x * .07, mix(v[23].w, v[23].y, $amount / 100.)), b = R * vec2(.93, .94), c = (a + b) * .5, h = (b - a) * .5 * mix(.85, 1., z), q = abs(p - c) - h + 44. * u; float x = (length(max(q, 0.)) + min(max(q.x, q.y), 0.)) / u - 44., k = cov(x); vec2 y = head + (p - head) / (1. + $zoom / 100.); vec4 g = man(y); vec3 e = $colour * (1.12 - length(p - c) / R.y * .5); e = mix(e, e * .45, (1. - smoothstep(-20., 60., x - 10.)) * .8); e = mix(e, vec3(1), cov(x - $width)); e = mix(e, bg(y), k); T = vec4(mix(e, g.rgb / max(g.a, 1e-3), g.a * max(k, step(p.y, c.y) * cov((abs(p.x - c.x) - h.x) / u))), 1);'],
    ['3D zoom', 'Person', { zoom: 18, blur: 30 }, {}, 'float k = clamp(time / len, 0., 1.), z = k * k * (3. - 2. * k) * $zoom / 100.; vec2 q = head + (p - head) / (1. + z * .25); T = over(man(foot + (p - foot) / (1. + z)), vec4(mix(bg(q), texture(E, q / R).rgb, smoothstep(0., .35, k)), 1));', { pre: (E, t, n, s) => ({ E: E.blur(t.F, s.blur * n.u * 0.4) }) }],
    ['Freeze frame', 'Person', { width: 14, zoom: 8 }, { colour: '#ffcc00', second: '#1b1b2f' }, 'float z = 1. + $zoom / 100. * ease(time / len * 1.4); vec2 q = foot + (p - foot) / z; float x = dist(q); T = vec4(mix($second, $colour, clamp(luma(bg(p)) * 1.15 - .05, 0., 1.)), 1); top(vec3(0), .35 * (1. - smoothstep(0., 40., dist(q - vec2(10, 16) * u) - $width))); top(vec3(1), cov(x - $width)); T = over(man(q), T); T = over(texture(E, p / R), T); T.rgb = mix(T.rgb, vec3(1), exp(-time * 11.));', { hold: () => 0, words: 'YOUR NAME\nWhat you do' }],
    ['Paper cutout', 'Person', { width: 16, shadow: 55, speed: 40 }, { colour: '#ffffff' }, 'float f = floor(time * 8.), r = (hash(vec3(f, 1, 2)) - .5) * .02; vec2 s = (vec2(hash(vec3(f, 3, 1)), hash(vec3(f, 4, 1))) - .5) * 9. * u, q = foot + turn(p - foot - s, r); float k = 0.; for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, b = sqrt(float(i) / 16.) * 20.; k += texture(E, (q - (vec2(9, 17) + vec2(cos(a), sin(a)) * b) * u) / R).a / 16.; } T = vec4(bg(p), 1); top(vec3(0), k * $shadow / 100.); vec4 e = texture(E, q / R); T = over(e * vec4(vec3(.94 + .06 * noise(vec3(q / (3. * u), 2))), 1), T); T = over(man(q), T);', { lines: 'paper', hold: t => Math.floor(t * 8) / 8 }],
    ['Silhouette', 'Person', { amount: 0 }, { colour: '#0a0a12', second: '#ffffff' }, 'lay($second, $amount / 100.); top($colour, m);'],
    ['Hologram', 'Person', { glow: 60, amount: 60 }, { colour: '#39e6ff' }, 'float f = floor(time * 14.), r = floor(p.y / (26. * u)), j = step(1. - $amount / 400., hash(vec3(r, f, 2))) * (hash(vec3(f, 3, r)) - .5) * 60. * u; vec4 a = man(p + vec2(j, 0)); vec3 c = $colour * (luma(a.rgb) * 1.5 + .14 * a.a) * (.72 + .28 * sin(p.y / (1.6 * u) - time * 6.)) * (.88 + .12 * hash(vec3(f))); float k = max(m, a.a); T = vec4(min(bg(p) * (1. - .8 * a.a) + c, 1.) * k, k); lit($colour * exp(-max(d, 0.) / 26.) * $glow / 100. * .6);'],
    ['Invisible', 'Person', { size: 46, bend: 60, light: 50 }, {}, 'vec3 g = texture(D, p / R).rgb; float e = exp(min(d, 0.) / $size), k = smoothstep(-22., 0., d); vec2 w = vec2(clouds(vec3(p / (90. * u), time * .5)), clouds(vec3(p / (90. * u) + 9., time * .5))) - .5; top(clamp(bg(p + (g.yz * e * (1. - k * .6) * $bend * 1.5 + w * $bend) * u) * (1.02 - .1 * e) + vec3(.6, .8, 1) * k * k * (.45 + .55 * dot(g.yz, vec2(-.6, -.8))) * $light / 130., 0., 1.), m);'],
    ['Ghost', 'Person', { amount: 60 }, { colour: '#bfe4ff' }, 'top(mix(me, bg(p), $amount / 100.) + $colour * .1 * luma(me), m); lit($colour * exp(-max(d, 0.) / 22.) * .3);'],
    ['Gold statue', 'Person', { contrast: 30, light: 60 }, { colour: '#e0a030' }, 'float l = clamp((pow(luma(me), .85) - .47) * (1.15 + $contrast / 50.) + .5, 0., 1.); vec3 c = mix(mix($colour * vec3(.24, .17, .1), $colour, smoothstep(.05, .6, l)), mix($colour, vec3(1, .97, .85), .8), smoothstep(.6, 1., l)); vec2 q = p - head; c += vec3(1, .9, .6) * pow(clamp(1. - abs(fract((q.x + q.y * .5) / R.y * .7 - time * .35) - .5) * 9., 0., 1.), 2.) * $light / 160.; top(min(c, 1.), m);'],
    ['Negative', 'Person', {}, {}, 'top(1. - me, m);'],
    ['Comic', 'Person', { amount: 60, width: 8 }, { colour: '#111111' }, 'vec3 c = clamp(mix(vec3(luma(me)), me, 1.5), 0., 1.); c = floor(c * 5. + .5) / 5.; vec2 q = turn(p, .5) / (8. * u); c *= 1. - .3 * step(length(fract(q) - .5), .62 * (1. - luma(me)) - .08) * $amount / 100.; c = mix(c, $colour, smoothstep(.22, .5, line(p))); top(c, m); lay($colour, cov(d - $width));'],
    ['Pencil sketch', 'Person', { amount: 100 }, { colour: '#2b2b33', second: '#f7f3ea' }, 'float n = noise(vec3(p / (2.2 * u), floor(time * 6.))), l = luma(me), h = smoothstep(.2, .9, sin((p.x + p.y) / (2.6 * u)) * .5 + .5) * smoothstep(.62, .1, l), k = clamp(smoothstep(.05, .34, line(p)) * .95 + h * .55 - n * .18, 0., 1.); lay($second * (.95 + .05 * n), $amount / 100.); top(mix($second, $colour, k), m);'],
    ['Halftone person', 'Person', { size: 11 }, { colour: '#101010', second: '#ff4d8d' }, 'float n = max($size * u, 2.); vec2 q = turn(p, .8) / n, c = floor(q) + .5; vec4 g = man(turn(c * n, -.8)); top(mix($second, $colour, clamp((sqrt(1. - pow(luma(g.rgb / max(g.a, .01)), .5)) * .86 - length(q - c)) * n + .5, 0., 1.)), m);'],
    ['Blur the person', 'Person', { blur: 60, margin: 10 }, {}, 'top(texture(E, p / R).rgb, 1. - smoothstep($margin, $margin + 8., d));', { safe: true, pre: (E, t, n, s) => ({ E: E.blur(t.A, (8 + s.blur) * n.u) }) }],
    ['Pixelate the person', 'Person', { size: 46, margin: 6 }, {}, 'float n = $size * u; vec2 q = (floor(p / n) + .5) * n; top(texture(E, q / R).rgb, step(dist(q), $margin + $size * .72));', { safe: true, pre: (E, t, n, s) => ({ E: E.blur(t.A, s.size * n.u * 0.35) }) }],
    ['Burn in', 'Person', { glow: 80 }, { colour: '#ff6a00' }, `float x = ${CLOUD} + (p.y / R.y - .5) * -.25 - (time / min(len, 1.5) * 1.5 - .25); top(bg(p), m * smoothstep(0., .012, x)); top(mix($colour, vec3(1, .93, .7), exp(-abs(x) * 70.)), m * exp(-abs(x) * 26.) * $glow / 100. * step(time, 1.5));`, { safe: true }],
    ['Burn away', 'Person', { glow: 80 }, { colour: '#ff6a00' }, `float s = min(len, 1.5), x = ${CLOUD} + (p.y / R.y - .5) * -.25 - ((time - len + s) / s * 1.5 - .25); top(bg(p), m * smoothstep(0., .012, -x)); top(mix($colour, vec3(1, .93, .7), exp(-abs(x) * 70.)), m * exp(-abs(x) * 26.) * $glow / 100. * step(len - s, time));`, { safe: true }],
    ['Scan in', 'Person', { glow: 80 }, { colour: '#4dffb8' }, 'float k = ease(time / min(len, 1.3)), y = mix(R.y + 40. * u, v[23].w - 60. * u, k), x = (p.y - y) / u; top(bg(p), m * cov(x)); top($colour, m * exp(-max(x, 0.) / 60.) * step(0., x) * .55 * (1. - step(1., k)) * (.6 + .4 * sin(p.y / (2. * u)))); top(mix($colour, vec3(1), .6), exp(-abs(x) / 3.) * (1. - smoothstep(30., 90., d)) * (1. - step(1., k)) * $glow / 100.);', { safe: true }],

    ['Slides up', 'Next clip', { width: 12, dark: 35 }, { colour: '#ffffff' }, 'float e = ease(time / len * 1.05), g = 1. - smoothstep(.8, 1., time / len); vec2 q = p - vec2(0, (1. - e) * R.y * .95); T = over(man(q), over(vec4($colour, 1) * cov(dist(q) - $width * g) * step(.02, g), vec4(0, 0, 0, $dark / 100. * e * g)));', { next: true }],
    ['Pops in', 'Next clip', { width: 12, dark: 35 }, { colour: '#ffffff' }, 'float e = back(time / len * 1.1), g = 1. - smoothstep(.8, 1., time / len); vec2 q = foot + (p - foot) / max(e, .01); T = over(man(q), over(vec4($colour, 1) * cov((dist(q) - $width * g) * e) * step(.02, g), vec4(0, 0, 0, $dark / 100. * min(e, 1.) * g)));', { next: true }],
    ['Zooms in', 'Next clip', { width: 12, dark: 35 }, { colour: '#ffffff' }, 'float e = ease(time / len * 1.05), g = 1. - smoothstep(.8, 1., time / len), z = mix(2.4, 1., e); vec2 q = head + (p - head) / z; T = over(man(q), over(vec4($colour, 1) * cov((dist(q) - $width * g) * z) * step(.02, g), vec4(0, 0, 0, $dark / 100. * g))) * smoothstep(0., .25, time / len);', { next: true }],
    ['Swings in', 'Next clip', { width: 12, dark: 35 }, { colour: '#ffffff' }, 'float e = back(time / len * 1.1), g = 1. - smoothstep(.8, 1., time / len); vec2 q = foot + turn(p - foot - vec2((e - 1.) * R.x, 0), (1. - e) * .5); T = over(man(q), over(vec4($colour, 1) * cov(dist(q) - $width * g) * step(.02, g), vec4(0, 0, 0, $dark / 100. * min(e, 1.) * g)));', { next: true }],
  ].map(([name, kind, set, colours, code, more]) => Object.assign({ name, kind, set, colours, code }, more));

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // The whole program of a look: $name becomes the number of that setting
  function program(l) {
    if (l.body) return l.body; const names = [...Object.keys(l.set), ...Object.keys(l.colours)];
    return l.body = HELP + START + l.code.replace(/\$(\w+)/g, (_, n) => { const i = names.indexOf(n); if (i < 0) throw new Error(`${l.name} has no ${n}`); return `v[${i}].${l.colours[n] ? 'rgb' : 'x'}`; }) + END;
  }

  // ---------- the person's edge as lines ----------
  // cut: a canvas that is solid where the person is. gap: how far outside, in pixels. Gives lines that run clockwise, without the parts along the frame.
  let small = null;
  function edges(cut, W, H, gap) {
    const k = 200 / Math.max(W, H), pad = Math.ceil(gap * k * 3) + 3, iw = Math.round(W * k), ih = Math.round(H * k), w = iw + pad * 2, h = ih + pad * 2;
    small = small || document.createElement('canvas'); if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
    const g = small.getContext('2d', { willReadFrequently: true }), S = cut.width, V = cut.height; g.filter = 'none'; g.clearRect(0, 0, w, h); g.filter = `blur(${Math.max(0.7, gap * k)}px)`;
    // a person cut off by the frame goes on outside it, or the line would bend in there
    const wide = document.createElement('canvas'), f = (wide.width = w, wide.height = h, wide.getContext('2d')); f.drawImage(cut, pad, pad, iw, ih); f.drawImage(cut, 0, V - 1, S, 1, pad, pad + ih, iw, pad); f.drawImage(cut, 0, 0, 1, V, 0, pad, pad, ih); f.drawImage(cut, S - 1, 0, 1, V, pad + iw, pad, pad, ih); f.drawImage(cut, 0, 0, S, 1, pad, 0, iw, pad);
    g.drawImage(wide, 0, 0); const a = g.getImageData(0, 0, w, h).data, at = (x, y) => a[(y * w + x) * 4 + 3], iso = gap ? 41 : 127, next = new Map(), into = new Set(), spot = new Map();
    const CASES = [[], ['lb'], ['br'], ['lr'], ['rt'], ['rt', 'lb'], ['bt'], ['lt'], ['tl'], ['tb'], ['tl', 'br'], ['tr'], ['rl'], ['rb'], ['bl'], []];
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], id = (v[0] > iso ? 8 : 0) | (v[1] > iso ? 4 : 0) | (v[2] > iso ? 2 : 0) | (v[3] > iso ? 1 : 0); if (!id || id === 15) continue;
      const mid = (p, q) => (iso + 0.5 - p) / (q - p), n = (y * w + x) * 2, side = { t: [n, () => [x + mid(v[0], v[1]), y]], b: [n + w * 2, () => [x + mid(v[3], v[2]), y + 1]], l: [n + 1, () => [x, y + mid(v[0], v[3])]], r: [n + 3, () => [x + 1, y + mid(v[1], v[2])]] };
      for (const [from, to] of CASES[id]) { const p = side[from], q = side[to]; next.set(p[0], q[0]); into.add(q[0]); if (!spot.has(p[0])) spot.set(p[0], p[1]()); if (!spot.has(q[0])) spot.set(q[0], q[1]()); }
    }
    const lines = [], follow = s => { const l = []; for (let i = s; i !== undefined; ) { l.push(spot.get(i)); const n = next.get(i); next.delete(i); i = n; if (i === s) { l.closed = true; break; } } lines.push(l); };
    for (const s of [...next.keys()]) if (next.has(s) && !into.has(s)) follow(s); for (const s of [...next.keys()]) if (next.has(s)) follow(s);
    const most = Math.max(0, ...lines.map(l => l.length)), out = [];
    for (let l of lines) {
      if (l.length < 12 || l.length < most * 0.1) continue; const n = l.length, round = l.closed, get = i => round ? l[(i + n) % n] : l[Math.max(0, Math.min(n - 1, i))];
      for (let r = 0; r < 4; r++) l = l.map((q, i) => { const p = get(i - 1), z = get(i + 1); return [(p[0] + 2 * q[0] + z[0]) / 4, (p[1] + 2 * q[1] + z[1]) / 4]; });
      l = l.map(q => [(q[0] + 0.5 - pad) / k, (q[1] + 0.5 - pad) / k]);
      const inside = q => q[0] > -1 && q[0] < W + 1 && q[1] > -1 && q[1] < H + 1;
      if (round) { let s = l.findIndex((q, i) => inside(q) && !inside(l[(i + n - 1) % n])); if (s < 0) { s = l.reduce((b, q, i) => q[1] > l[b][1] ? i : b, 0); if (l.every(inside)) { const c = [...l.slice(s), ...l.slice(0, s), l[s]]; c.closed = true; out.push(c); continue; } } l = [...l.slice(s), ...l.slice(0, s)]; }
      let part = []; for (const q of [...l, [-9, -9]]) if (inside(q)) part.push(q); else { if (part.length > 5) out.push(part); part = []; }
    }
    return out.sort((x, y) => y.length - x.length);
  }
  const rand = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const trace = (g, l) => { g.beginPath(); g.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length - 1; i++) g.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); g.lineTo(l[l.length - 1][0], l[l.length - 1][1]); };
  const long = l => l.reduce((a, q, i) => i ? a + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0, 0);
  // Drawing along the edge. s: settings, u: pixels in a step
  const LINES = {
    dash(g, list, s, t, u) { g.setLineDash([s.size * u, s.size * 0.75 * u]); g.lineDashOffset = -t * s.speed * 5 * u; list.forEach(l => { trace(g, l); g.stroke(); }); },
    draw(g, list, s, t, u) { const e = 1 - (1 - Math.min(1, t * (0.3 + s.speed / 60))) ** 3; list.forEach(l => { const n = long(l); g.setLineDash([n * e, n * 2]); trace(g, l); if (e > 0) g.stroke(); }); },
    scribble(g, list, s, t, u) { const f = Math.floor(t * 8); for (let j = 0; j < s.count; j++) list.forEach((l, n) => { const a = rand(f, j) * 9, b = rand(f, j + 50) * 9, k = s.rough * 0.16 * u; trace(g, l.map((q, i) => [q[0] + (Math.sin(i * 0.23 + a) + Math.sin(i * 0.61 + b)) * k, q[1] + (Math.cos(i * 0.19 + b) + Math.sin(i * 0.53 + a)) * k])); g.stroke(); }); },
    run(g, list, s, t, u) { list.forEach(l => { const n = long(l), piece = n * 0.012; for (let c = 0; c < 2; c++) for (let j = 0; j < 24; j++) { const at = (((t * s.speed * 0.006 + c / 2) % 1 + 1) % 1) * n - j * piece; g.globalAlpha = (1 - j / 24) ** 1.6; g.setLineDash([piece * 1.2, n * 2]); g.lineDashOffset = -at; trace(g, l); g.stroke(); } }); g.globalAlpha = 1; },
    burst(g, list, s, t, u) { const l = list[0], n = long(l), f = Math.floor(t * 5); let run = 0, next = 0; for (let i = 1; i < l.length - 1; i++) { run += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (run < next) continue; next += n / s.count; const dx = l[Math.min(l.length - 1, i + 3)][0] - l[Math.max(0, i - 3)][0], dy = l[Math.min(l.length - 1, i + 3)][1] - l[Math.max(0, i - 3)][1], m = Math.hypot(dx, dy) || 1, nx = dy / m, ny = -dx / m; if (ny > 0.35) continue; const a = (rand(i, f) - 0.5) * 0.3, r = s.size * u * (0.55 + rand(i, f + 7) * 0.7), x = nx * Math.cos(a) - ny * Math.sin(a), y = nx * Math.sin(a) + ny * Math.cos(a), z = rand(i, f + 3) * 8 * u; g.beginPath(); g.moveTo(l[i][0] + x * z, l[i][1] + y * z); g.quadraticCurveTo(l[i][0] + x * r * 0.5 + y * 3 * u, l[i][1] + y * r * 0.5 - x * 3 * u, l[i][0] + x * (r + z), l[i][1] + y * (r + z)); g.stroke(); } },
    paper(g, list, s, t, u) { const f = Math.floor(t * 8); list.forEach(l => { const step = Math.max(3, Math.round(l.length / Math.max(12, long(l) / (95 * u)))), c = l.filter((q, i) => i % step === 0 || i === l.length - 1); g.beginPath(); c.forEach((q, i) => g.lineTo(q[0] + (rand(i, f) - 0.5) * 12 * u, q[1] + (rand(i, f + 9) - 0.5) * 12 * u)); g.closePath(); g.fill(); g.lineWidth = s.width * 1.2 * u; g.lineJoin = 'miter'; g.stroke(); }); },
  };
  // Two lines of words for the freeze frame: a name and what they do
  function title(g, W, H, n) {
    const [name = '', role = ''] = n.words.split('\n'), u = n.u, e = 1 - (1 - Math.min(1, Math.max(0, (n.t - 0.12) / 0.35))) ** 3, x = W * 0.07 - (1 - e) * W; let size = 170 * u;
    g.textBaseline = 'alphabetic'; g.font = n.face(size, name); const w = g.measureText(name).width; if (w > W * 0.8) { size *= W * 0.8 / w; g.font = n.face(size, name); }
    const y = H * 0.84; g.lineJoin = 'round'; g.lineWidth = size * 0.16; g.strokeStyle = '#000'; g.strokeText(name, x, y); g.fillStyle = '#fff'; g.fillText(name, x, y);
    if (role) { const s = Math.min(58 * u, size * 0.5); g.font = n.face(s, role); const r = Math.min(g.measureText(role).width, W * 0.8), z = W * 0.07 - (1 - Math.min(1, e * 1.0)) * W * 1.3; g.fillStyle = n.colours.colour; g.fillRect(z, y + s * 0.55, r + s * 1.1, s * 1.55); g.fillStyle = '#111'; g.fillText(role, z + s * 0.55, y + s * 1.62, W * 0.8); }
  }

  // ---------- what every look is drawn from ----------
  const kept = {};
  // fr: { slot, key, pic, mask }: the picture, and a canvas that is solid where the person is. Kept until the next key in that slot.
  function prep(E, fr, W, H, u, edge) {
    const key = [fr.key, W, H, u, edge].join(), had = kept[fr.slot]; if (had && had.key === key && had.E === E) return had;
    if (had) had.all.forEach(t => { t.keep = false; });
    const A = E.load(fr.slot + ' picture', fr.pic, fr.key), raw = E.load(fr.slot + ' person', fr.mask, fr.key), mark = E.taken.length, M = E.MAIN, k = Math.min(1, 960 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
    // the cutout is smaller than the picture: its edge is moved onto the edge in the picture
    const sharp = E.run(M + 'vec3 c = texture(B, p / R).rgb; vec2 e = R / v[1].xy; float s = 0., n = 0.; for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) { vec2 q = p + vec2(x, y) * e; vec3 g = texture(B, q / R).rgb - c; float w = exp(-float(x * x + y * y) * .3 - dot(g, g) * 40.); s += at(q).a * w; n += w; } o = vec4(0, 0, 0, smoothstep(.06, .94, mix(at(p).a, s / n, .6))); }', [raw, A], { 1: [fr.mask.width, fr.mask.height] });
    // how far every point is from the edge, by jump flooding: each step looks half as far for a nearer edge
    let f = E.run(M + 'vec2 e = R / Q; float a = at(p).a - .5, l = at(p - vec2(e.x, 0)).a - .5, r = at(p + vec2(e.x, 0)).a - .5, t = at(p - vec2(0, e.y)).a - .5, b = at(p + vec2(0, e.y)).a - .5; vec2 g = vec2(r - l, b - t) * .5; float n = dot(g, g); vec2 s = n > 1e-5 ? clamp(-a * g / n, -1., 1.) : vec2(0); o = a * l <= 0. || a * r <= 0. || a * t <= 0. || a * b <= 0. ? vec4(s * e, 1, 1) : vec4(0, 0, 0, 1); }', [sharp], {}, w, h);
    const least = E.taken.length; for (let s = 512; s; s >>= 1) if (s < Math.max(w, h)) { f = E.run(M + 'ivec2 z = textureSize(A, 0), i = ivec2(gl_FragCoord.xy); vec2 e = R / Q; vec4 b = vec4(0, 0, 0, 1); float n = 1e9; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { ivec2 j = ivec2(x, y) * int(v[1].x), q = i + j; if (q.x < 0 || q.y < 0 || q.x >= z.x || q.y >= z.y) continue; vec4 k = texelFetch(A, q, 0); vec2 c = vec2(j) * e + k.xy; float l = dot(c, c); if (k.z > .5 && l < n) { n = l; b = vec4(c, 1, 1); } } o = b; }', [f], { 1: s }, w, h); if (E.taken.length > least + 1) E.free(least, f); }
    const D = E.run(M + 'vec4 k = texelFetch(A, ivec2(gl_FragCoord.xy), 0); float s = texture(B, p / R).a > .5 ? -1. : 1., l = length(k.xy); o = vec4(k.z > .5 ? s * l / u : s * 9999., k.xy * -s / max(l, 1e-3), 1); }', [f, sharp], {}, w, h);
    const B = edge ? E.run(M + 'float a = at(p).a, x = texture(B, p / R).r, e = v[1].x, k = 1. - smoothstep(e - 2., e + 2., x); o = vec4(0, 0, 0, e < 0. ? a * k : max(a, k)); }', [sharp, D], { 1: edge }) : sharp;
    // colours of the person alone, and of the background alone, spread into the places where they are missing. A thin black border, which many clips have, is filled too
    const spread = (what, a, b, c) => { const t = E.run(M + `vec3 c = at(p).rgb; float m = texture(B, p / R).a, d = texture(C, p / R).r, w = ${what}; o = vec4(c * w, w); }`, [A, B, D]); return E.run(M + 'vec4 t = at(p), x = texture(B, p / R), y = texture(C, p / R), z = texture(D, p / R); vec3 c = z.rgb / max(z.a, 1e-4); c = mix(c, y.rgb / max(y.a, 1e-4), smoothstep(.01, .15, y.a)); c = mix(c, x.rgb / max(x.a, 1e-4), smoothstep(.04, .35, x.a)); o = vec4(t.rgb + c * (1. - t.a), 1); }', [t, E.blur(t, a * u), E.blur(t, b * u), E.blur(t, c * u)]); };
    const C = spread('smoothstep(.86, 1., m)', 4, 20, 90); E.free(mark, sharp, B, D, C); const F = spread('smoothstep(5., 15., d) * (1. - smoothstep(0., .1, m)) * (min(min(p.x, p.y), min(R.x - p.x, R.y - p.y)) < 7. * u && luma(c) < .6 * luma(at(clamp(p, vec2(14. * u), R - 14. * u)).rgb) ? 0. : 1.)', 16, 70, 260);
    E.free(mark, B, C, D, F); const all = [B, C, D, F]; all.forEach(t => { t.keep = true; });
    return kept[fr.slot] = { key, E, all, A, B, C, D, F };
  }
  // After a clip: its large pictures are no longer needed
  function done(slot) { [...(kept[slot] ? kept[slot].all : []), ...(trail[slot] || [])].forEach(t => { t.keep = false; }); delete kept[slot]; delete trail[slot]; }

  // Draws a look and gives a see-through picture to lie over the footage.
  // n: { W, H, u, t, len, set, colours, edge, fade, who: { x, chin, half, top } in parts of the frame, media, words, face(size, text) }
  const sheets = {};
  function draw(E, look, n, fr) {
    const { W, H, u } = n; E.begin(W, H, n.t, u); const t = prep(E, fr, W, H, u, look.safe ? 0 : n.edge || 0), s = Object.assign({}, n.set), pics = { A: t.A, B: t.B, C: t.C, D: t.D, F: t.F };
    const sheet = paint => { const c = sheets[fr.slot] || (sheets[fr.slot] = document.createElement('canvas')), g = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.save(); paint(g); g.restore(); return E.load(fr.slot + ' sheet', c); };
    if (look.lines) {
      const list = edges(fr.mask, W, H, (look.lines === 'paper' ? s.width : s.gap) * u);
      pics.E = sheet(g => { g.strokeStyle = g.fillStyle = n.colours.colour; g.lineWidth = s.width * u; g.lineCap = 'round'; g.lineJoin = 'round'; if (list.length) LINES[look.lines](g, list, s, n.t, u); });
      if (s.glow) pics.E = E.run(E.MAIN + 'vec4 a = at(p), b = texture(B, p / R) * v[1].x, c = texture(C, p / R) * v[1].x; o = min(a + (b + c) * (1. - a), 1.); }', [pics.E, E.blur(pics.E, 7 * u), E.blur(pics.E, 26 * u)], { 1: s.glow / 45 });
    }
    if (look.words) pics.E = sheet(g => title(g, W, H, n));
    if (look.media && n.media) { pics.E = E.run(E.MAIN + 'vec2 s = vec2(textureSize(A, 0)); float k = max(R.x / s.x, R.y / s.y); o = vec4(texture(A, (p - R * .5) / (s * k) + .5).rgb, 1); }', [E.load(fr.slot + ' media', n.media, n.mediaKey)]); if (s.blur) pics.E = E.blur(pics.E, s.blur * u * 0.6); }
    if (look.echo) pics.E = echo(E, t, n, s, fr);
    if (look.pre) Object.assign(pics, look.pre(E, pics, n, s));
    const set = {}; [...Object.keys(look.set), ...Object.keys(look.colours)].forEach((k, i) => { set[i] = look.colours[k] ? rgb(n.colours[k]) : s[k]; });
    const near = Math.min(1, n.t / 0.3, (n.len - n.t) / 0.3), w = n.who; set[22] = [n.fade && !look.safe && !look.next ? Math.max(0, near) : 1, n.len, look.safe ? 0 : n.edge || 0, 0]; set[23] = [w.x * W, w.chin * H, w.half * W, w.top * H];
    return E.run(program(look), [pics.A, pics.B, pics.C, pics.D, pics.E, pics.F], set);
  }
  // Copies of where the person was a moment ago. For a picture that does not move they only get larger.
  const trail = {};
  function echo(E, t, n, s, fr) {
    const list = trail[fr.slot] = trail[fr.slot] && trail[fr.slot].W === n.W && trail[fr.slot].E === E && n.t > trail[fr.slot].t && n.t - trail[fr.slot].t < 0.3 ? trail[fr.slot] : Object.assign([], { W: n.W, E }), w = Math.round(n.W / 2), h = Math.round(n.H / 2), gap = 0.12; list.t = n.t;
    const now = E.run(E.MAIN + 'float a = at(p).a; o = vec4(texture(B, p / R).rgb * a, a); }', [t.B, t.C], {}, w, h); now.keep = true; now.at = n.t; list.push(now);
    while (list.length && n.t - list[0].at > gap * (s.count + 1)) list.shift().keep = false;
    let out = E.run(E.MAIN + 'o = vec4(0); }', []);
    for (let i = Math.round(s.count); i > 0; i--) { const was = list.filter(x => x.at <= n.t - i * gap + 0.001).pop() || list[0]; out = E.run(E.MAIN + 'vec2 q = v[1].xy + (p - v[1].xy) / v[2].x; vec4 g = q.x < 0. || q.x > R.x || q.y < 0. ? vec4(0) : at(q); g.rgb = mix(g.rgb, v[3].rgb * (luma(g.rgb) * .8 + .35 * g.a), .65); g *= v[4].x; o = g + texture(B, p / R) * (1. - g.a); }', [was, out], { 1: [n.who.x * n.W, n.H], 2: 1 + i * s.zoom / 100, 3: rgb(n.colours.colour), 4: s.amount / 100 * (1 - (i - 1) / s.count * 0.75) }); }
    return out;
  }
  (typeof window === 'undefined' ? module.exports : window).Cutout = { LOOKS, SLIDERS, COLOURS, draw, done, edges, program };
})(this);
