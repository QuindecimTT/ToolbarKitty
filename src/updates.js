// Looks for a newer release on GitHub. Nothing downloads or installs until you press the button.
const { app } = require('electron');
let up = null, now = { state: 'idle' }, tell = () => {}, quiet = false;
const set = (s) => { now = s; tell(s); };
function start(fn) {
  tell = fn; if (!app.isPackaged) return;
  up = require('electron-updater').autoUpdater; up.autoDownload = false; up.autoInstallOnAppQuit = false;
  up.on('update-available', (i) => set({ state: 'available', version: i.version }));
  up.on('update-not-available', () => set({ state: 'latest', at: Date.now() }));
  up.on('download-progress', (p) => set({ state: 'downloading', version: now.version, percent: Math.round(p.percent) }));
  up.on('update-downloaded', (i) => set({ state: 'ready', version: i.version }));
  up.on('error', (e) => { console.error(e); set(quiet ? { state: 'idle' } : { state: 'error', message: /net::|ENOTFOUND|ETIMEDOUT|ECONN/.test(String(e)) ? 'Could not reach GitHub. Check your connection and try again.' : 'The update did not work. You can download the latest version from GitHub.' }); });
}
function check(silent = false) {
  if (['checking', 'downloading', 'ready'].includes(now.state)) return;
  if (!up) return set({ state: 'error', message: 'Updates work once the app is installed.' });
  quiet = silent; set({ state: 'checking' }); up.checkForUpdates().catch(() => {});
}
function download() { if (!up || now.state !== 'available') return; quiet = false; set({ state: 'downloading', version: now.version, percent: 0 }); up.downloadUpdate().catch(() => {}); }
function install() { if (up && now.state === 'ready') up.quitAndInstall(true, true); }
module.exports = { start, check, download, install, status: () => now };
