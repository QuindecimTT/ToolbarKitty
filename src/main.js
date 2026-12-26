const { app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut, shell, nativeImage } = require('electron');
const fs = require('fs'), path = require('path');
const { defaults, clean } = require('./schema');
const { fullscreenOn } = require('./fullscreen');
const updates = require('./updates');

const REPO = 'https://github.com/QuindecimTT/ToolbarKitty';
const STRIP = 480, BELOW = 48; // window height above the taskbar's top edge, and overlap with it
let overlay, settingsWin, tray, hiddenByUser = false, hiddenByGame = false, quitting = false, stats = null, last = null, holding = false, firstRun = false;

if (process.env.TOOLBAR_KITTY_DATA) app.setPath('userData', process.env.TOOLBAR_KITTY_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('com.quindecimtt.toolbarkitty');

/* ---------- settings file ---------- */
const file = () => path.join(app.getPath('userData'), 'settings.json');
let settings = defaults();
function load() { try { settings = { ...settings, ...clean(JSON.parse(fs.readFileSync(file(), 'utf8'))) }; } catch (e) { firstRun = e.code === 'ENOENT'; } }
let writeTimer;
function store() { clearTimeout(writeTimer); writeTimer = setTimeout(flush, 300); }
function flush() { clearTimeout(writeTimer); try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file() + '.tmp', JSON.stringify(settings, null, 2)); fs.renameSync(file() + '.tmp', file()); } catch (e) { console.error('Could not save settings', e); } }
function apply(patch) {
  const before = settings; settings = { ...settings, ...clean(patch) };
  if (before.startup !== settings.startup) setStartup();
  if (before.hotkey !== settings.hotkey && !setHotkey()) { settings.hotkey = before.hotkey; setHotkey(); send(settingsWin, 'notice', 'Another app already uses that shortcut, so the old one was kept.'); }
  if (before.monitor !== settings.monitor || before.lift !== settings.lift) fit();
  if (!settings.fullscreen) { hiddenByGame = false; } showOrHide();
  store(); send(overlay, 'settings', settings); send(settingsWin, 'settings', settings); buildTray();
}
const send = (w, ch, data) => { if (w && !w.isDestroyed()) w.webContents.send(ch, data); };
function setStartup() { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.startup, args: ['--startup'] }); }
function setHotkey() { globalShortcut.unregisterAll(); if (!settings.hotkey) return true; try { return globalShortcut.register(settings.hotkey, toggle); } catch { return false; } }

/* ---------- the see-through layer he lives on ---------- */
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false };
function lockDown(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); }
function display() { const all = screen.getAllDisplays(); return all.find((d) => String(d.id) === settings.monitor) || screen.getPrimaryDisplay(); }
function fit() {
  if (!overlay || overlay.isDestroyed()) return;
  const a = display().workArea, top = holding ? a.y : a.y + a.height - STRIP, b = { x: a.x, y: top, width: a.width, height: a.y + a.height + BELOW - top }, now = overlay.getBounds();
  if (['x', 'y', 'width', 'height'].some((k) => now[k] !== b[k])) overlay.setBounds(b);
  overlay.setAlwaysOnTop(true, 'screen-saver');
  send(overlay, 'place', { w: a.width, floor: STRIP - settings.lift });
}
function createOverlay() {
  overlay = new BrowserWindow({ width: 800, height: STRIP + BELOW, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    hasShadow: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, show: false, title: 'Toolbar Kitty', webPreferences: { ...web, backgroundThrottling: false } });
  overlay.setIgnoreMouseEvents(true); lockDown(overlay);
  overlay.loadFile(path.join(__dirname, 'overlay.html'));
  overlay.webContents.on('render-process-gone', () => { if (!quitting) setTimeout(() => overlay.reload(), 1000); });
  overlay.on('closed', () => { overlay = null; });
}
function showOrHide() {
  if (!overlay || overlay.isDestroyed()) return; const hide = hiddenByUser || hiddenByGame;
  if (hide && overlay.isVisible()) { overlay.hide(); send(overlay, 'awake', false); } else if (!hide && !overlay.isVisible()) { overlay.showInactive(); fit(); send(overlay, 'awake', true); }
}
function toggle() { hiddenByUser = !hiddenByUser; showOrHide(); buildTray(); }
function trackCursor() { // tell him where the cursor is; slower when it is far away
  let wait = 100;
  if (overlay && !overlay.isDestroyed() && overlay.isVisible()) {
    const p = screen.getCursorScreenPoint(), a = display().workArea, x = p.x - a.x, y = p.y - (a.y + a.height - STRIP);
    if (!last || last.x !== x || last.y !== y) { last = { x, y }; send(overlay, 'cursor', last); }
    wait = holding ? 8 : y > -250 ? 25 : 100;
  } else wait = 400;
  setTimeout(trackCursor, wait);
}

/* ---------- settings window and tray ---------- */
function openSettings(tab) {
  if (settingsWin) { if (settingsWin.isMinimized()) settingsWin.restore(); settingsWin.show(); settingsWin.focus(); if (tab) send(settingsWin, 'tab', tab); return; }
  settingsWin = new BrowserWindow({ width: 780, height: 640, minWidth: 620, minHeight: 460, show: false, title: 'Toolbar Kitty settings', icon: path.join(__dirname, 'icon.png'), backgroundColor: '#7cc8f2', autoHideMenuBar: true, webPreferences: web });
  settingsWin.removeMenu(); lockDown(settingsWin);
  settingsWin.loadFile(path.join(__dirname, 'settings.html'), tab ? { hash: tab } : {});
  settingsWin.once('ready-to-show', () => settingsWin.show()); settingsWin.on('closed', () => { settingsWin = null; });
}
function buildTray() {
  if (!tray) { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'tray.png'))); tray.on('double-click', () => openSettings()); }
  const act = (a) => () => send(overlay, 'do', a), on = !(hiddenByUser || hiddenByGame), up = updates.status();
  tray.setToolTip(settings.name);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: hiddenByUser ? `Bring ${settings.name} back` : `Hide ${settings.name}`, click: toggle },
    { label: 'Fill bowl', enabled: on, click: act('feed') }, { label: 'Toss yarn', enabled: on, click: act('toss') }, { label: 'Nap / wake up', enabled: on, click: act('nap') },
    { type: 'separator' }, { label: 'Settings', click: () => openSettings() },
    { label: ['available', 'ready'].includes(up.state) ? `Update to ${up.version}` : 'Check for updates', click: () => { openSettings('app'); if (!['available', 'ready', 'downloading'].includes(updates.status().state)) updates.check(); } },
    { type: 'separator' }, { label: 'Quit', click: () => app.quit() } ]));
}

/* ---------- messages from the windows ---------- */
ipcMain.handle('hello', () => ({ settings, version: app.getVersion(), update: updates.status(), stats }));
ipcMain.handle('monitors', () => screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: `${d.label || 'Monitor ' + (i + 1)} (${d.size.width} x ${d.size.height})` })));
ipcMain.on('set', (_e, patch) => apply(patch));
ipcMain.on('reset', () => { const { name } = settings; apply({ ...defaults(), name }); });
ipcMain.on('do', (_e, a) => { if (a === 'hide') { if (!hiddenByUser) toggle(); } else if (a === 'settings') openSettings(); else if (['feed', 'toss', 'nap', 'refresh'].includes(a)) send(overlay, 'do', a); });
ipcMain.on('capture', (e, on) => { if (overlay && e.sender === overlay.webContents) overlay.setIgnoreMouseEvents(!(on && !settings.ghost)); });
// while he is being carried, the window covers the whole monitor so he can go anywhere on it
ipcMain.on('hold', (e, on) => { if (overlay && e.sender === overlay.webContents && holding !== !!on) { holding = !!on; fit(); } });
ipcMain.on('ready', (e) => { if (overlay && e.sender === overlay.webContents) { last = null; fit(); showOrHide(); send(overlay, 'awake', overlay.isVisible()); } });
ipcMain.on('stats', (_e, s) => { stats = s; send(settingsWin, 'stats', s); });
ipcMain.on('update', (_e, a) => { if (a === 'check') updates.check(); if (a === 'download') updates.download(); if (a === 'install') { quitting = true; flush(); updates.install(); } });
ipcMain.on('repo', () => shell.openExternal(REPO));

app.on('second-instance', () => openSettings());
app.on('window-all-closed', () => {}); // he keeps living in the tray
app.on('before-quit', () => { quitting = true; flush(); });
app.on('will-quit', () => globalShortcut.unregisterAll());

app.whenReady().then(() => {
  load(); updates.start((s) => { send(settingsWin, 'update', s); buildTray(); });
  createOverlay(); buildTray(); setHotkey(); setStartup(); trackCursor(); if (firstRun) { store(); openSettings(); }
  for (const e of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(e, () => setTimeout(fit, 300));
  setInterval(fit, 5000);
  setInterval(() => { if (!settings.fullscreen) return; const f = fullscreenOn(display(), screen); if (f !== hiddenByGame) { hiddenByGame = f; showOrHide(); buildTray(); } }, 1500);
  const auto = () => { if (settings.autoCheck) updates.check(true); }; setTimeout(auto, 8000); setInterval(auto, 864e5);
});
