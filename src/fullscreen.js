// Is the window in front covering the whole of his monitor? Uses the Windows API directly.
let api = null;
if (process.platform === 'win32') {
  try {
    const koffi = require('koffi'), u = koffi.load('user32.dll');
    koffi.struct('TK_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    api = { front: u.func('intptr_t __stdcall GetForegroundWindow()'), rect: u.func('bool __stdcall GetWindowRect(intptr_t h, _Out_ TK_RECT *r)'),
      style: u.func('long __stdcall GetWindowLongW(intptr_t h, int i)'), cls: u.func('int __stdcall GetClassNameW(intptr_t h, _Out_ uint16_t *s, int n)') };
  } catch (e) { console.error('Fullscreen detection is off:', e.message); }
}
const DESKTOP = ['Progman', 'WorkerW', 'Shell_TrayWnd', 'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow', 'ForegroundStaging', 'MultitaskingViewFrame'];
function fullscreenOn(display, screen) {
  if (!api) return false;
  try {
    const h = api.front(); if (!h) return false;
    if ((api.style(h, -16) & 0x00C00000) === 0x00C00000) return false; // has a title bar: only maximized
    const s = new Uint16Array(128), n = api.cls(h, s, 128); if (DESKTOP.includes(String.fromCharCode(...s.slice(0, n)))) return false;
    const r = {}; if (!api.rect(h, r)) return false;
    const m = screen.dipToScreenRect(null, display.bounds);
    return r.left <= m.x + 1 && r.top <= m.y + 1 && r.right >= m.x + m.width - 1 && r.bottom >= m.y + m.height - 1;
  } catch { return false; }
}
module.exports = { fullscreenOn, supported: () => !!api };
