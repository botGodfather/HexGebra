// Intentionally minimal: the renderer needs no Node access (contextIsolation on).
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('hexgebra', { platform: process.platform });
