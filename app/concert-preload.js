
const {contextBridge,ipcRenderer}=require('electron')
if(process.isMainFrame)contextBridge.exposeInMainWorld('musicPet',{send:v=>ipcRenderer.send('bk:beat',v)})
