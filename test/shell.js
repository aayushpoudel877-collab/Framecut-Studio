// Runs the panel outside Adobe: npx electron test/shell.js [PPRO|AEFT] [video] [project folder] [fx.html]
const { app, BrowserWindow } = require('electron'), path = require('path');
const [host = 'PPRO', video = '', out = '', page = 'index.html'] = process.argv.slice(2);
app.setPath('userData', path.join(app.getPath('temp'), 'caption-panel-shell-' + host));
module.exports = app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 900, height: 800, webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false, preload: path.join(__dirname, 'shell-preload.js'), additionalArguments: ['--cp=' + encodeURIComponent(JSON.stringify({ host, video, out, page }))] } });
  return w.loadFile(path.join(__dirname, '..', page)).then(() => w);
});
