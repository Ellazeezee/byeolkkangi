const { app, BrowserWindow, Menu, Tray, shell, ipcMain, screen, globalShortcut, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

app.setName('별깡이의 하루');

const PET_W = 300;
const PET_H = 350;
const TOGGLE_SHORTCUT = 'Control+Alt+B';

let mainWin = null;
let petWin = null;
let tray = null;
let quitting = false;

/* ---------- 작은 JSON 저장소 (userData) ---------- */
function storePath(name) { return path.join(app.getPath('userData'), name); }
function readJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(storePath(name), 'utf8')); }
  catch { return fallback; }
}
function writeJson(name, data) {
  try {
    fs.mkdirSync(path.dirname(storePath(name)), { recursive: true });
    fs.writeFileSync(storePath(name), JSON.stringify(data));
  } catch (e) { console.warn('저장 실패', name, e); }
}
// 앱 전체 상태(시간표 등)는 메인 창이 쓰고, 펫 창이 읽어서 같은 시간표로 산다.
let appState = null;
let petSettings = { x: null, y: null, muted: false, visible: true, look: 0, autoOutfit: true };

const LOOK_NAMES = ['딸기후드','개구리우비','초코베이커','토끼잠옷','곰돌이잠옷','체리원피스','구름천사','자두꼬마악마','은하우주복','헤드폰','멜빵바지','민트니트','딸기카페','꽃집앞치마','산타복','병아리잠옷','달빛잠옷','라벤더파자마','꼬마마법사','체크코트'];
function broadcastLook() {
  const payload = { look: petSettings.look, autoOutfit: petSettings.autoOutfit };
  for (const w of [petWin, mainWin]) {
    if (w && !w.isDestroyed()) w.webContents.send('pet:look', payload);
  }
}
function setLook(look, autoOutfit) {
  if (Number.isInteger(look) && look >= 0 && look <= 20) petSettings.look = look;
  if (typeof autoOutfit === 'boolean') petSettings.autoOutfit = autoOutfit;
  writeJson('pet-settings.json', petSettings);
  broadcastLook();
  refreshTrayMenu();
}

function defaultPetPos() {
  const area = screen.getPrimaryDisplay().workArea; // 작업표시줄을 뺀 영역
  return { x: area.x + area.width - PET_W - 24, y: area.y + area.height - PET_H };
}
function clampPetPos(x, y) {
  const display = screen.getDisplayNearestPoint({ x: x + PET_W / 2, y: y + PET_H / 2 });
  const a = display.workArea;
  return {
    x: Math.min(Math.max(x, a.x - PET_W + 80), a.x + a.width - 80),
    y: Math.min(Math.max(y, a.y), a.y + a.height - 60),
  };
}

/* ---------- 메인 창 ---------- */
function createMainWindow() {
  if (mainWin && !mainWin.isDestroyed()) { mainWin.show(); mainWin.focus(); return mainWin; }
  mainWin = new BrowserWindow({
    width: 1120,
    height: 820,
    minWidth: 860,
    minHeight: 620,
    backgroundColor: '#fff7f0',
    title: '♡ 별깡이의 하루 ♡',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  Menu.setApplicationMenu(null);
  mainWin.loadFile(path.join(__dirname, 'index.html'));
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWin.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
  // 메인 창을 닫아도 바탕화면 별깡이는 남아 있게 숨기기만 한다. 완전 종료는 트레이/펫 메뉴에서.
  mainWin.on('close', (event) => {
    if (!quitting) { event.preventDefault(); mainWin.hide(); }
  });
  mainWin.on('closed', () => { mainWin = null; });
  return mainWin;
}

/* ---------- 바탕화면 펫 창 ---------- */
function createPetWindow() {
  if (petWin && !petWin.isDestroyed()) return petWin;
  const saved = (petSettings.x != null && petSettings.y != null)
    ? clampPetPos(petSettings.x, petSettings.y) : defaultPetPos();
  petWin = new BrowserWindow({
    width: PET_W,
    height: PET_H,
    x: saved.x,
    y: saved.y,
    transparent: true,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    title: '별깡이',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  petWin.setAlwaysOnTop(true, 'screen-saver');
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // 투명한 빈 영역은 클릭이 아래 앱으로 통과하게. 캐릭터/버튼 위에 있을 때만 렌더러가 풀어준다.
  petWin.setIgnoreMouseEvents(true, { forward: true });
  petWin.loadFile(path.join(__dirname, 'pet.html'));
  petWin.on('closed', () => { petWin = null; });
  if (!petSettings.visible) petWin.hide();
  return petWin;
}

function petVisible() { return !!(petWin && !petWin.isDestroyed() && petWin.isVisible()); }
function setPetVisible(show) {
  createPetWindow();
  if (show) { petWin.showInactive(); } else { petWin.hide(); }
  petSettings.visible = show;
  writeJson('pet-settings.json', petSettings);
  refreshTrayMenu();
}
function togglePet() { setPetVisible(!petVisible()); }
function resetPetPos() {
  createPetWindow();
  const p = defaultPetPos();
  petWin.setPosition(p.x, p.y);
  petSettings.x = p.x; petSettings.y = p.y;
  writeJson('pet-settings.json', petSettings);
  if (!petVisible()) setPetVisible(true);
}
function setMuted(muted) {
  petSettings.muted = muted;
  writeJson('pet-settings.json', petSettings);
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send('pet:muted', muted);
  refreshTrayMenu();
}
function quitApp() {
  quitting = true;
  globalShortcut.unregisterAll();
  app.quit();
}

function petMenuTemplate() {
  const lookItem = (n, label) => ({
    label, type: 'radio', checked: petSettings.look === n,
    click: () => setLook(n, petSettings.autoOutfit),
  });
  return [
    { label: petVisible() ? '별깡이 숨기기' : '별깡이 보이기', click: togglePet },
    { label: '메인 창 열기', click: () => createMainWindow() },
    {
      label: '옷 갈아입기 👗',
      submenu: [
        lookItem(0, '기본 (아무것도 안 입기)'),
        ...LOOK_NAMES.map((name, i) => lookItem(i + 1, name)),
        { type: 'separator' },
        {
          label: '상황별 자동 환복', type: 'checkbox', checked: petSettings.autoOutfit,
          click: (item) => setLook(petSettings.look, item.checked),
        },
      ],
    },
    { label: petSettings.muted ? '말풍선 켜기' : '말풍선 끄기 (조용히)', click: () => setMuted(!petSettings.muted) },
    { label: '위치 초기화 (오른쪽 아래로)', click: resetPetPos },
    { type: 'separator' },
    { label: '종료', click: quitApp },
  ];
}

/* ---------- 트레이 ---------- */
function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
  tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 32, height: 32 }));
  tray.setToolTip('별깡이의 하루 — 클릭하면 별깡이 보이기/숨기기');
  tray.on('click', togglePet);
  refreshTrayMenu();
}
function refreshTrayMenu() {
  if (tray) tray.setContextMenu(Menu.buildFromTemplate(petMenuTemplate()));
}

/* ---------- IPC ---------- */
ipcMain.handle('state:load', () => appState);
ipcMain.on('state:save', (_e, state) => {
  appState = state;
  writeJson('app-state.json', state);
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send('state:updated', state);
});
ipcMain.handle('pet:settings', () => ({
  muted: petSettings.muted, look: petSettings.look, autoOutfit: petSettings.autoOutfit,
}));
ipcMain.on('pet:set-look', (_e, p) => setLook(p && p.look, p && p.autoOutfit));
ipcMain.handle('pet:work-area', () => {
  if (!petWin || petWin.isDestroyed()) return null;
  const [x, y] = petWin.getPosition();
  const display = screen.getDisplayNearestPoint({ x: x + PET_W / 2, y: y + PET_H / 2 });
  return { area: display.workArea, x, y, w: PET_W, h: PET_H };
});
ipcMain.on('pet:ignore-mouse', (_e, ignore) => {
  if (petWin && !petWin.isDestroyed()) petWin.setIgnoreMouseEvents(!!ignore, { forward: true });
});
ipcMain.on('pet:move-by', (_e, d) => {
  if (!petWin || petWin.isDestroyed()) return;
  const [x, y] = petWin.getPosition();
  const p = clampPetPos(x + Math.round(d.dx), y + Math.round(d.dy));
  petWin.setPosition(p.x, p.y);
});
ipcMain.on('pet:save-pos', () => {
  if (!petWin || petWin.isDestroyed()) return;
  const [x, y] = petWin.getPosition();
  petSettings.x = x; petSettings.y = y;
  writeJson('pet-settings.json', petSettings);
});
ipcMain.on('pet:hide', () => setPetVisible(false));
ipcMain.on('pet:toggle', () => togglePet());
ipcMain.on('pet:open-main', () => createMainWindow());
ipcMain.on('pet:set-muted', (_e, muted) => setMuted(!!muted));
ipcMain.on('pet:quit', () => quitApp());
ipcMain.on('pet:context-menu', () => {
  if (petWin && !petWin.isDestroyed()) Menu.buildFromTemplate(petMenuTemplate()).popup({ window: petWin });
});

app.whenReady().then(() => {
  appState = readJson('app-state.json', null);
  petSettings = Object.assign(petSettings, readJson('pet-settings.json', {}));
  createMainWindow();
  createPetWindow();
  try { createTray(); } catch (e) { console.warn('트레이 생성 실패', e); }
  // Ctrl+Alt+B 로 별깡이 보이기/숨기기. 다른 프로그램이 이미 쓰고 있으면 트레이로 대신할 수 있다.
  try { globalShortcut.register(TOGGLE_SHORTCUT, togglePet); } catch (e) { console.warn('단축키 등록 실패', e); }
  app.on('activate', () => createMainWindow());
});

app.on('window-all-closed', () => {
  // 펫/트레이가 살아 있는 동안은 종료하지 않는다.
  if (quitting) app.quit();
});
app.on('will-quit', () => globalShortcut.unregisterAll());

let bkWin=null,bkServer=null
function relaySong(msg){if(petWin&&!petWin.isDestroyed())petWin.webContents.send('bk:sync',msg)}
ipcMain.on('bk:beat',(ev,v)=>{
 if(!bkWin||bkWin.isDestroyed()||ev.sender!==bkWin.webContents||ev.senderFrame!==ev.sender.mainFrame)return
 if(!v||!v.active)return relaySong(null)
 if(typeof v.text!=='string'||!Number.isFinite(v.phase)||!Number.isFinite(v.bpm))return
 relaySong({text:v.text.slice(0,180),phase:v.phase,bpm:Math.max(48,Math.min(200,v.bpm)),style:[0,1,2].includes(v.style)?v.style:0})
})
ipcMain.on('bk:music',ev=>{
 if(!mainWin||mainWin.isDestroyed()||ev.sender!==mainWin.webContents)return
 if(bkWin){bkWin.show();bkWin.focus();return}
 if(bkServer)return
 const page=fs.readFileSync(path.join(__dirname,'concert.html'))
 let origin
 const server=require('http').createServer((req,res)=>{
  if(!origin||req.method!=='GET'||req.url!=='/'||'http://'+req.headers.host!==origin){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com; connect-src 'self' https://lrclib.net https://www.youtube.com; media-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'"})
  res.end(page)
 })
 bkServer=server
 server.on('error',()=>{bkServer=null;require('electron').dialog.showErrorBox('별깡이 음악방','로컬 음악 창을 열 수 없어요.')})
 server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port
  let w=bkWin=new BrowserWindow({width:580,height:940,minWidth:410,minHeight:580,title:'별깡이 음악방',autoHideMenuBar:true,webPreferences:{partition:'bk-concert',sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false,preload:path.join(__dirname,'concert-preload.js')}})
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault())
  w.webContents.session.setPermissionRequestHandler((_w,_p,cb)=>cb(false))
  w.on('closed',()=>{relaySong(null);bkWin=null;server.close();bkServer=null})
  w.loadURL(origin+'/#music')
 })
})

