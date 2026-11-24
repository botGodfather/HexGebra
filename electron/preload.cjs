// Minimal bridge: the renderer needs no Node access (contextIsolation on).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hexgebra', {
  platform: process.platform,
  copyText: (text) => ipcRenderer.invoke('hexgebra:copyText', String(text)),
  isSelftest: () => ipcRenderer.invoke('hexgebra:isSelftest'),
  captureRect: (rect) => ipcRenderer.invoke('hexgebra:captureRect', {
    x: rect.x, y: rect.y, width: rect.width, height: rect.height,
  }),
  autosaveWrite: (b64, meta) => ipcRenderer.invoke('hexgebra:autosaveWrite', String(b64), String(meta || '')),
  autosaveRead: () => ipcRenderer.invoke('hexgebra:autosaveRead'),
  // Only answered when the app runs with --selftest.
  selftestClipboardImage: () => ipcRenderer.invoke('hexgebra:selftestClipboardImage'),
  selftestPressShortcuts: () => ipcRenderer.invoke('hexgebra:selftestPressShortcuts'),
});
