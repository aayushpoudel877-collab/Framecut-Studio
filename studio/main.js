const {app,BrowserWindow,dialog,ipcMain} = require('electron')
const path = require('node:path')
const smoke = process.argv.includes('--smoke-test')
app.whenReady().then(async()=>{
  const win = new BrowserWindow({
    width:1500,height:930,minWidth:1050,minHeight:680,backgroundColor:'#111315',
    show:!smoke,autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'bridge.js'),sandbox:false,
      contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,
      additionalArguments:[app.isPackaged?'--bundled':'--dev-mode',smoke?'--verify':'--normal']}
  })
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  ipcMain.handle('open',async(_,multi,extensions)=>{
    let r=await dialog.showOpenDialog(win,{properties:multi?['openFile','multiSelections']:['openFile'],filters:[{name:'Files',extensions}]})
    return r.filePaths
  })
  ipcMain.handle('save',async(_,ext)=>(await dialog.showSaveDialog(win,{defaultPath:'Untitled.'+ext,filters:[{name:ext,extensions:[ext]}]})).filePath)
  if(smoke){
    const report=msg=>require('node:fs').appendFileSync(path.join(path.dirname(process.execPath),'debug.txt'),String(msg)+'\n')
    win.webContents.on('preload-error',(_,file,e)=>report(e.stack))
    win.webContents.on('console-message',(_,d)=>report(d.message))
    setTimeout(()=>app.exit(2),90000)
    ipcMain.once('verified',(_,error)=>{require('node:fs').writeFileSync(path.join(path.dirname(process.execPath),'smoke.txt'),error||'PASS');app.exit(error?1:0)})
    win.webContents.on('console-message',(_,details)=>console.log(details.message))
  }
  await win.loadFile(path.join(__dirname,'index.html'))
})
app.on('window-all-closed',()=>app.quit())
