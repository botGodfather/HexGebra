const { app, BrowserWindow, protocol, session, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const SELFTEST = process.argv.includes('--selftest');
const SELFTEST_TIMEOUT_MS = 90000;
const APP_ROOT = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');

protocol.registerSchemesAsPrivileged([
  { scheme: 'hexgebra', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function registerAppProtocol() {
  protocol.handle('hexgebra', (request) => {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = path.resolve(APP_ROOT, rel);
    if (file !== APP_ROOT && !file.startsWith(APP_ROOT + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

function blockNetwork() {
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (details, callback) => {
      console.log('BLOCKED_REQUEST', details.url);
      callback({ cancel: true });
    },
  );
}

async function runSelftest(win) {
  const timer = setTimeout(() => {
    console.log('SELFTEST_RESULT ' + JSON.stringify({ passed: 0, failed: 1, error: 'timeout after 90 s' }));
    app.exit(1);
  }, SELFTEST_TIMEOUT_MS);
  try {
    // Wait for the renderer to expose the selftest entry point.
    for (;;) {
      const ready = await win.webContents.executeJavaScript('typeof window.__hexgebraSelftest === "function"');
      if (ready) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const result = await win.webContents.executeJavaScript('window.__hexgebraSelftest()');
    console.log('SELFTEST_RESULT ' + JSON.stringify(result));
    clearTimeout(timer);
    app.exit(result && result.failed === 0 ? 0 : 1);
  } catch (err) {
    console.log('SELFTEST_RESULT ' + JSON.stringify({ passed: 0, failed: 1, error: String(err) }));
    clearTimeout(timer);
    app.exit(1);
  }
}

function createWindow() {
  const iconPath = path.join(APP_ROOT, 'assets', 'icon.png');
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'HexGebra',
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  win.on('page-title-updated', (e) => {
    e.preventDefault();
    win.setTitle('HexGebra');
  });
  win.webContents.on('console-message', (event) => {
    if (SELFTEST) console.log('[renderer]', event.message);
  });
  win.loadURL('hexgebra://app/src/index.html');
  if (SELFTEST) win.webContents.once('did-finish-load', () => runSelftest(win));
  return win;
}

app.whenReady().then(() => {
  registerAppProtocol();
  blockNetwork();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
