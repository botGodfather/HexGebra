const { app, BrowserWindow, Menu, protocol, session, net, clipboard, ClipboardItem, nativeImage, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const SELFTEST = process.argv.includes('--selftest');
// The watchdog only stops a selftest that hangs; the whole run takes about 90 s now.
const SELFTEST_TIMEOUT_MS = 240000;
// A selftest gets its own empty profile, so the student's saved settings (e.g. decimals) and
// autosave can neither change the results nor be touched by the tests.
if (SELFTEST) {
  const dir = path.join(require('node:os').tmpdir(), 'hexgebra-selftest-profile');
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* reused as is */ }
  app.setPath('userData', dir);
}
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

// Keys that would reload or close the page. Without an application menu Electron binds none of them,
// so this is a second guard. Plain Ctrl+R still reaches GeoGebra (it has its own use for it).
function isReloadOrClose(input) {
  if (input.type !== 'keyDown') return false;
  const key = String(input.key || '').toLowerCase();
  const ctrl = input.control || input.meta;
  return key === 'f5' || (ctrl && key === 'w') || (ctrl && key === 'f4') || (ctrl && input.shift && key === 'r');
}

const CLOSE_FLUSH_TIMEOUT_MS = 3000;

function hardenWindow(win) {
  const wc = win.webContents;
  wc.on('before-input-event', (event, input) => { if (isReloadOrClose(input)) event.preventDefault(); });
  // The app is one page: never navigate away from it (that would drop the construction).
  wc.on('will-navigate', (event) => event.preventDefault());
  wc.on('will-redirect', (event) => event.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  // One last autosave when the window closes (the timer only saves every 30 s).
  let flushed = false;
  win.on('close', (event) => {
    if (SELFTEST || flushed) return;
    event.preventDefault();
    flushed = true;
    const flush = wc.executeJavaScript('window.__hexgebraFlush ? window.__hexgebraFlush() : null');
    const timeout = new Promise((r) => setTimeout(r, CLOSE_FLUSH_TIMEOUT_MS));
    Promise.race([flush, timeout]).catch((err) => console.error('Autosave on close failed:', err)).finally(() => win.destroy());
  });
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
  hardenWindow(win);
  win.on('page-title-updated', (e) => {
    e.preventDefault();
    win.setTitle('HexGebra');
  });
  win.webContents.on('console-message', (event) => {
    if (SELFTEST) console.log('[renderer]', event.message);
  });
  // Why a selftest window went away, if it does (a crash, the OOM killer, a reload).
  if (SELFTEST) {
    win.webContents.on('render-process-gone', (e, details) => console.log('RENDER_GONE ' + JSON.stringify(details)));
    win.webContents.on('did-start-navigation', (e) => { if (e.isMainFrame) console.log('NAVIGATION ' + e.url); });
    win.on('unresponsive', () => console.log('UNRESPONSIVE'));
  }
  win.loadURL('hexgebra://app/src/index.html');
  if (SELFTEST) {
    // The watchdog starts with the window so the process can never hang.
    const timer = setTimeout(() => selftestFail(`timeout after ${SELFTEST_TIMEOUT_MS / 1000} s`), SELFTEST_TIMEOUT_MS);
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
function autosaveMetaPath() { return path.join(app.getPath('userData'), 'autosave.tracker.json'); }

async function atomicWrite(file, text) {
  const tmp = file + '.tmp';
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(tmp, text, 'utf8');
  await fs.promises.rename(tmp, file);
}

function registerIpc(getWindow) {
  ipcMain.handle('hexgebra:copyText', async (e, text) => { await clipboard.writeText(String(text)); });
  // Plain text and HTML in one clipboard item (this Electron's clipboard takes ClipboardItems, like
  // the screenshot): Word pastes the HTML, other programs the text.
  ipcMain.handle('hexgebra:copyRich', async (e, text, html) => {
    await clipboard.write([new ClipboardItem({
      'text/plain': new Blob([String(text)], { type: 'text/plain' }),
      'text/html': new Blob([String(html)], { type: 'text/html' }),
    })]);
  });
  ipcMain.handle('hexgebra:isSelftest', () => SELFTEST);
  // The portable exe unpacks itself to a temporary folder that goes away: it is started again from
  // the downloaded file (PORTABLE_EXECUTABLE_FILE), the unpacked app from itself.
  ipcMain.handle('hexgebra:restart', () => {
    const portable = process.env.PORTABLE_EXECUTABLE_FILE;
    app.relaunch(portable ? { execPath: portable, args: [] } : undefined);
    app.exit(0);
  });
  ipcMain.handle('hexgebra:captureRect', async (e, rect) => {
    const r = {
      x: Math.round(rect.x), y: Math.round(rect.y),
      width: Math.round(rect.width), height: Math.round(rect.height),
    };
    const image = await getWindow().webContents.capturePage(r);
    const blob = new Blob([image.toPNG()], { type: 'image/png' });
    await clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  });
  // The construction and the run tracker state (which objects each form owns) are two files, each
  // written atomically. A mismatched pair is caught in the renderer by the tracker's marker token.
  ipcMain.handle('hexgebra:autosaveWrite', async (e, b64, meta) => {
    await atomicWrite(autosavePath(), String(b64));
    await atomicWrite(autosaveMetaPath(), String(meta || ''));
  });
  ipcMain.handle('hexgebra:autosaveRead', async () => {
    let b64 = null;
    let meta = null;
    try { b64 = await fs.promises.readFile(autosavePath(), 'utf8'); } catch { return null; }
    try { meta = await fs.promises.readFile(autosaveMetaPath(), 'utf8'); } catch { /* older autosave: no tracker state */ }
    return { b64, meta };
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
    // The text and HTML on the clipboard (the selftests check what "Kopier" put there).
    ipcMain.handle('hexgebra:selftestClipboardTexts', async () => {
      const out = { text: '', html: '' };
      for (const item of await clipboard.read()) {
        if (item.types.includes('text/plain')) out.text = await (await item.getType('text/plain')).text();
        if (item.types.includes('text/html')) out.html = await (await item.getType('text/html')).text();
      }
      return out;
    });
    // Presses the reload/close shortcuts as real key events and reports whether a menu exists.
    ipcMain.handle('hexgebra:selftestPressShortcuts', async () => {
      const wc = getWindow().webContents;
      const press = (keyCode, modifiers = []) => {
        wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
        wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
      };
      press('R', ['control']);
      press('R', ['control', 'shift']);
      press('F5');
      press('W', ['control']);
      return { menuNull: Menu.getApplicationMenu() === null };
    });
  }
}

app.whenReady().then(() => {
  // No menu: the default one binds Ctrl+R / F5 to reload and Ctrl+W to close, which would wipe the construction.
  Menu.setApplicationMenu(null);
  let mainWin = null;
  registerIpc(() => mainWin);
  registerAppProtocol();
  blockNetwork();
  mainWin = createWindow();
});

app.on('window-all-closed', () => {
  // A selftest must never end without a result line (e.g. if a shortcut closed the window).
  if (SELFTEST) selftestFail('window closed during selftest');
  else app.quit();
});
