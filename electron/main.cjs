const { app, BrowserWindow, protocol, session, net, clipboard, ClipboardItem, nativeImage, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const SELFTEST = process.argv.includes('--selftest');
const SELFTEST_TIMEOUT_MS = 90000;
const APP_ROOT = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
// In the packaged app the GeoGebra bundle is asarUnpack'ed next to app.asar.
const UNPACKED_ROOT = app.isPackaged ? APP_ROOT + '.unpacked' : APP_ROOT;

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
    const isVendor = file.startsWith(path.join(APP_ROOT, 'vendor') + path.sep);
    const target = isVendor ? path.join(UNPACKED_ROOT, path.relative(APP_ROOT, file)) : file;
    return net.fetch(pathToFileURL(target).toString());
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

function selftestFail(error) {
  console.log('SELFTEST_RESULT ' + JSON.stringify({ passed: 0, failed: 1, error }));
  app.exit(1);
}

async function runSelftest(win, timer) {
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
  if (SELFTEST) {
    // The watchdog starts with the window so the process can never hang.
    const timer = setTimeout(() => selftestFail('timeout after 90 s'), SELFTEST_TIMEOUT_MS);
    win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
      if (!isMainFrame || code === -3) return;
      clearTimeout(timer);
      selftestFail(`did-fail-load ${code} ${desc} ${url}`);
    });
    win.webContents.once('did-finish-load', () => runSelftest(win, timer));
  }
  return win;
}

function autosavePath() { return path.join(app.getPath('userData'), 'autosave.ggb.txt'); }

function registerIpc(getWindow) {
  ipcMain.handle('hexgebra:copyText', (e, text) => { clipboard.writeText(String(text)); });
  ipcMain.handle('hexgebra:isSelftest', () => SELFTEST);
  ipcMain.handle('hexgebra:captureRect', async (e, rect) => {
    const r = {
      x: Math.round(rect.x), y: Math.round(rect.y),
      width: Math.round(rect.width), height: Math.round(rect.height),
    };
    const image = await getWindow().webContents.capturePage(r);
    const blob = new Blob([image.toPNG()], { type: 'image/png' });
    await clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  });
  ipcMain.handle('hexgebra:autosaveWrite', async (e, b64) => {
    const file = autosavePath();
    const tmp = file + '.tmp';
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(tmp, String(b64), 'utf8');
    await fs.promises.rename(tmp, file);
  });
  ipcMain.handle('hexgebra:autosaveRead', async () => {
    try { return await fs.promises.readFile(autosavePath(), 'utf8'); } catch { return null; }
  });
  if (SELFTEST) {
    ipcMain.handle('hexgebra:selftestClipboardImage', async () => {
      const items = await clipboard.read();
      const item = items.find((i) => i.types.includes('image/png'));
      if (!item) return { empty: true, width: 0, height: 0 };
      const blob = await item.getType('image/png');
      const img = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
      const size = img.getSize();
      return { empty: img.isEmpty(), width: size.width, height: size.height };
    });
  }
}

app.whenReady().then(() => {
  let mainWin = null;
  registerIpc(() => mainWin);
  registerAppProtocol();
  blockNetwork();
  mainWin = createWindow();
});

app.on('window-all-closed', () => app.quit());
