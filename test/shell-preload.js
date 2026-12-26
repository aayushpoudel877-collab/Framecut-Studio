const fake = require('./fake-host.js'), path = require('path'), { execFileSync } = require('child_process');
const { host, video, out, page } = JSON.parse(decodeURIComponent(process.argv.find(a => a.startsWith('--cp=')).slice(5)));
const probe = video ? execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,duration', '-of', 'csv=p=0', video]).toString().trim().split(',').map(Number) : [1080, 1920, 10];
const media = video ? [{ file: video, start: 0, end: probe[2] / 2 }, { file: video, start: probe[2] / 2, end: probe[2], from: probe[2] / 2 }] : [], size = { w: probe[0], h: probe[1], seconds: probe[2], real: true };
const ae = require('./fake-ae.js'), strict = () => { const a = ae.open(size); a.comp.time = size.seconds / 2 + 0.4; media.forEach(m => ae.clip(a.comp, Object.assign({}, m, size))); a.lib = ae; return a; }; // the strict stand-in for the panels that build layers
const h = host === 'PPRO' ? fake.premiere(media, size) : page === 'shapes.html' || page === 'cutout.html' || process.env.STRICT ? strict() : fake.afterEffects(media, size);
if (out) { h.app.project.path = path.join(out, 'test.prproj'); h.app.project.file = { fsName: path.join(out, 'test.aep') }; }
window.fakeHost = h;
window.__adobe_cep__ = { evalScript: (code, done) => setTimeout(() => { let r; try { r = h.run(code); } catch (e) { r = 'EvalScript error. ' + e; } done(r); }, 5), getHostEnvironment: () => JSON.stringify({ appName: host }), requestOpenExtension: id => { h.log.push(['open', id]); } };
