const { contextBridge, ipcRenderer } = require('electron');

// 렌더러에는 필요한 것만 좁게 열어준다. (nodeIntegration 없음)
contextBridge.exposeInMainWorld('byeolBridge', {
  openMusic:()=>ipcRenderer.send('bk:music'),onSong:cb=>ipcRenderer.on('bk:sync',(_,v)=>cb(v)),loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state) => ipcRenderer.send('state:save', state),
  onStateUpdated: (cb) => ipcRenderer.on('state:updated', (_e, state) => cb(state)),
  petSettings: () => ipcRenderer.invoke('pet:settings'),
  onMuted: (cb) => ipcRenderer.on('pet:muted', (_e, muted) => cb(muted)),
  setLook: (look, autoOutfit) => ipcRenderer.send('pet:set-look', { look, autoOutfit }),
  onLook: (cb) => ipcRenderer.on('pet:look', (_e, p) => cb(p)),
  workArea: () => ipcRenderer.invoke('pet:work-area'),
  setIgnoreMouse: (ignore) => ipcRenderer.send('pet:ignore-mouse', ignore),
  movePetBy: (dx, dy) => ipcRenderer.send('pet:move-by', { dx, dy }),
  savePetPos: () => ipcRenderer.send('pet:save-pos'),
  hidePet: () => ipcRenderer.send('pet:hide'),
  togglePet: () => ipcRenderer.send('pet:toggle'),
  openMain: () => ipcRenderer.send('pet:open-main'),
  setMuted: (muted) => ipcRenderer.send('pet:set-muted', muted),
  quit: () => ipcRenderer.send('pet:quit'),
  contextMenu: () => ipcRenderer.send('pet:context-menu'),
});
