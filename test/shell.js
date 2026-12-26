// Runs the panel outside Adobe: npx electron test/shell.js [PPRO|AEFT] [video] [project folder] [fx.html]
const { app, BrowserWindow } = require('electron'), path = require('path');
const [host = 'PPRO', video = '', out = '', page = 'index.html'] = process.argv.slice(2);
app.setPath('userData', path.join(app.getPath('temp'), 'caption-panel-shell-' + host));
module.exports = app.whenReady().then(() => {
  const byHand = require.main === module; // driven by a script it is drawn as usual, but off the screen and without focus, where it is in nobody's way
  const w = new BrowserWindow({ width: 900, height: 800, show: byHand, ...(byHand ? {} : { x: -9000, y: 0, focusable: false }), webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false, preload: path.join(__dirname, 'shell-preload.js'), additionalArguments: ['--cp=' + encodeURIComponent(JSON.stringify({ host, video, out, page }))] } });
  if (!byHand) w.showInactive();
  return w.loadFile(path.join(__dirname, '..', page)).then(() => w);
});
