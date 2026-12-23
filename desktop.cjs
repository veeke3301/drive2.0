const {app,BrowserWindow,shell,ipcMain}=require('electron')
const path=require('node:path')
const fs=require('node:fs')
const syncPath=path.join(app.getPath('userData'),'sync-on')
if(!fs.existsSync(syncPath)){
  app.commandLine.appendSwitch('disable-gpu-vsync')
  app.commandLine.appendSwitch('disable-frame-rate-limit')
}
app.whenReady().then(()=>{
 const win=new BrowserWindow({width:1600,height:900,minWidth:800,minHeight:480,autoHideMenuBar:true,backgroundColor:'#101416',
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 win.webContents.setWindowOpenHandler(({url})=>{
   if(url==='https://t.me/+EKJbblEFO5RkODE6')shell.openExternal(url)
   return {action:'deny'}
 })
 win.webContents.on('will-navigate',e=>e.preventDefault())
 ipcMain.on('quit',()=>app.quit())
 ipcMain.on('vsync',(_,flag)=>{if(flag)fs.writeFileSync(syncPath,'1');else fs.rmSync(syncPath,{force:true})})
 win.loadFile('Drive2.html')
})
app.on('window-all-closed',()=>app.quit())
