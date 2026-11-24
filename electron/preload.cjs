// Minimal bridge: the renderer needs no Node access (contextIsolation on).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hexgebra', {
  platform: process.platform,
  copyText: (text) => ipcRenderer.invoke('hexgebra:copyText', String(text)),
});
