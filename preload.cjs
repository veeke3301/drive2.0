const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('driveDesktop',{exit:()=>ipcRenderer.send('quit'),vsync:flag=>ipcRenderer.send('vsync',!!flag)})
