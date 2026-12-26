const { contextBridge, ipcRenderer } = require('electron');
const OUT = ['set', 'reset', 'do', 'capture', 'hold', 'ready', 'stats', 'update', 'repo'], IN = ['settings', 'place', 'cursor', 'awake', 'do', 'stats', 'update', 'notice', 'tab'];
contextBridge.exposeInMainWorld('kitty', {
  hello: () => ipcRenderer.invoke('hello'), monitors: () => ipcRenderer.invoke('monitors'),
  send: (ch, data) => { if (OUT.includes(ch)) ipcRenderer.send(ch, data); },
  on: (ch, fn) => { if (IN.includes(ch)) ipcRenderer.on(ch, (_e, data) => fn(data)); },
});
