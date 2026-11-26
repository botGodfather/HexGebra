// Thin wrapper around the GeoGebra applet (deployggb.js is a classic script exposing GGBApplet).
// deployggb.js lives here (relative to the project root); the web3d codebase is HTML5/5.0/web3d/ below it.
import { withTimeout } from '../lib/timeout.js';

export const GGB_ROOT = 'vendor/geogebra/GeoGebra';
const CODEBASE = new URL(`../../${GGB_ROOT}/HTML5/5.0/web3d/`, import.meta.url).href;
// GeoGebra can take long to start the first time after a download (the portable exe unpacks itself
// and Windows Defender scans the new files), so HexGebra waits instead of giving up: after
// SLOW_AFTER_MS it says it is still starting; only after GIVE_UP_MS (or a real error) it shows an
// error with a button that starts the app again.
const SLOW_AFTER_MS = 15000;
const GIVE_UP_MS = 5 * 60 * 1000;

// Trimmed toolbar (spec goal 3). Mode ids checked with getToolName() in bundle 5.4.937.0:
// 0 Flytt, 1 Nytt punkt, 2 Linje (gjennom to punkt), 50 Stigning, 5 Skjæring mellom to objekt,
// 75 Ekstremalpunkt, 76 Nullpunkt, 2021 Regresjonsanalyse, 17 Tekst, 38 Avstand eller lengde. The menu
// stays complete. (Stigning is 50 in this bundle; 34 is "Sirkel definert ved sentrum og radius".)
export const TOOLBAR = '0 | 1 | 2 | 50 | 5 | 75 | 76 | 2021 | 17 | 38';

let api = null;
let container = null;
const RESIZE_DEBOUNCE_MS = 100;

export function getApplet() {
  if (!api) throw new Error('GeoGebra er ikke lastet');
  return api;
}

// "Starter GeoGebra …" over the GeoGebra area while it loads.
function showLoading(el) {
  const box = document.createElement('div');
  box.className = 'ggb-loading';
  const spinner = document.createElement('div');
  spinner.className = 'ggb-spinner';
  const text = document.createElement('div');
  text.className = 'ggb-loading-text';
  text.textContent = 'Starter GeoGebra …';
  const more = document.createElement('div');
  more.className = 'ggb-loading-more';
  box.append(spinner, text, more);
  el.append(box);
  return {
    slow() {
      text.textContent = 'GeoGebra starter fortsatt …';
      more.textContent = 'Første start etter nedlasting kan ta et par minutter, fordi Windows sjekker de nye filene. Vent, så kommer den.';
    },
    remove() { box.remove(); },
  };
}

// The error when GeoGebra really could not start: what happened and a button that starts again.
function showError(el, reason) {
  el.innerHTML = '';
  const div = document.createElement('div');
  div.className = 'ggb-error';
  const title = document.createElement('div');
  title.className = 'ggb-error-title';
  title.textContent = 'GeoGebra kunne ikke starte.';
  const why = document.createElement('div');
  why.textContent = reason;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Start HexGebra på nytt';
  btn.addEventListener('click', () => { window.hexgebra.restart?.(); });
  const tip = document.createElement('div');
  tip.className = 'ggb-error-tip';
  tip.textContent = 'Hjelper ikke det: last ned HexGebra på nytt fra rosvold.dev/hexgebra.';
  div.append(title, why, btn, tip);
  el.append(div);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('deployggb.js mangler'));
    document.head.append(s);
  });
}

let readyPromise = null;
// Resolves when the applet has loaded (rejects if loading failed). Call after loadGeoGebra().
export function whenReady() { return readyPromise || Promise.reject(new Error('GeoGebra er ikke lastet')); }
export function loadGeoGebra(el) {
  readyPromise = loadGeoGebraInner(el);
  return readyPromise;
}

// GeoGebra writes a fixed width and height onto the element it is injected into, so it is injected
// into a child of #ggb. #ggb keeps its flex size, and the applet is sized from it.
async function loadGeoGebraInner(el) {
  container = el;
  const target = document.createElement('div');
  target.id = `${el.id}-applet`;
  el.append(target);
  if (typeof GGBApplet === 'undefined') {
    try {
      await loadScript(new URL(`../../${GGB_ROOT}/deployggb.js`, import.meta.url).href);
    } catch (err) { showError(el, 'En av GeoGebra-filene i appen mangler eller kunne ikke leses.'); throw err; }
  }
  const loading = showLoading(el);
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err, reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(slowTimer);
      showError(el, reason);
      reject(err);
    };
    const size = () => [Math.floor(el.clientWidth), Math.floor(el.clientHeight)];
    if (typeof GGBApplet === 'undefined') return fail(new Error('deployggb.js mangler'), 'GeoGebra-filene i appen er ufullstendige.');
    const slowTimer = setTimeout(() => loading.slow(), SLOW_AFTER_MS);
    const timer = setTimeout(() => fail(new Error('GeoGebra timeout (5 min)'), 'GeoGebra brukte mer enn 5 minutter på å starte.'), GIVE_UP_MS);
    const params = {
      appName: 'classic',
      language: 'nb',
      width: size()[0],
      height: size()[1],
      showMenuBar: true,
      showAlgebraInput: true,
      showToolBar: true,
      customToolBar: TOOLBAR,
      allowStyleBar: true,
      showResetIcon: false,
      enableShiftDragZoom: true,
      perspective: 'AG',
      showKeyboardOnFocus: 'false',
      // No automatic scaling of the whole applet on window resize: fitToContainer() resizes it instead.
      disableAutoScale: true,
      scale: 1,
      appletOnLoad: (a) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(slowTimer);
        loading.remove();
        api = a;
        fitToContainer();
        watchContainer(el);
        resolve();
      },
    };
    const applet = new GGBApplet(params, true);
    applet.setHTML5Codebase(CODEBASE, true);
    applet.inject(target.id);
  });
}

// Sizes the applet to #ggb (unless it already has that size).
export function fitToContainer() {
  if (!api || !container) return;
  const w = Math.floor(container.clientWidth);
  const h = Math.floor(container.clientHeight);
  if (w <= 0 || h <= 0) return;
  const r = appletRect();
  if (r && Math.round(r.width) === w && Math.round(r.height) === h) return;
  // setSize() resizes only GeoGebra's frame. The wrappers keep the size from inject time, so they are
  // set too (GeoGebra's own resize logic compares the frame with them).
  for (const sel of [`#${container.id}-applet`, '.applet_scaler']) {
    const e = container.querySelector(sel);
    if (e) { e.style.width = `${w}px`; e.style.height = `${h}px`; }
  }
  api.setSize(w, h);
}

// The rectangle GeoGebra draws in (its frame inside the injected child), or null before load.
export function appletRect() {
  const frame = container && container.querySelector('.GeoGebraFrame');
  return frame ? frame.getBoundingClientRect() : null;
}

// Every size change of #ggb (window resize, maximise, restore, first layout) resizes the applet, debounced.
function watchContainer(el) {
  let t = null;
  const later = () => { clearTimeout(t); t = setTimeout(fitToContainer, RESIZE_DEBOUNCE_MS); };
  new ResizeObserver(later).observe(el);
  window.addEventListener('resize', later);
}

let cmdFailures = 0;
// Number of cmd() calls so far that GeoGebra rejected (used by ui.safeRun).
export function cmdFailureCount() { return cmdFailures; }

// Runs fn with GeoGebra's own error boxes ("Det du satte inn ble ikke akseptert") switched off, so a
// command HexGebra sends and GeoGebra refuses leaves no modal box over the graph (HexGebra shows its
// own message instead). The setting is app-wide, so it is switched on again at once: the student's
// own typing in GeoGebra's input bar still gets GeoGebra's normal feedback.
// Re-entrant: only the outermost call switches GeoGebra's error boxes back on.
let quietDepth = 0;
export function quiet(fn) {
  const a = getApplet();
  if (quietDepth++ === 0) a.setErrorDialogsActive(false);
  try { return fn(a); } finally { if (--quietDepth === 0) a.setErrorDialogsActive(true); }
}

// evalCommand without GeoGebra's error box and without counting a refusal (for trial commands).
export function tryCmd(command) {
  try { return quiet((a) => !!a.evalCommand(command)); } catch { return false; }
}
// evalCommandGetLabels without GeoGebra's error box and without counting a refusal: [] if refused.
export function tryCmdLabels(command) {
  let r = null;
  try { r = quiet((a) => a.evalCommandGetLabels(command)); } catch { r = null; }
  return r === null || r === undefined ? [] : String(r).split(',').map((s) => s.trim()).filter(Boolean);
}

export function cmd(command) {
  const ok = !!quiet((a) => a.evalCommand(command));
  if (!ok) cmdFailures++;
  return ok;
}
// Labels created by command. GeoGebra returns null when it rejects the command (counted as a
// failure, like cmd()), and a label of an undefined point when e.g. Intersect finds nothing.
export function cmdLabels(command) {
  const r = quiet((a) => a.evalCommandGetLabels(command));
  if (r === null || r === undefined) { cmdFailures++; return []; }
  return String(r).split(',').map((s) => s.trim()).filter(Boolean);
}
export function value(exprOrName) { return getApplet().getValue(exprOrName); }

const NUM_TMP = 'hexgebraTall';
// The value of a number expression such as "π/2" or "sqrt(2)", or NaN. getValue() returns 0 for an
// expression it cannot read, so the expression is defined as a temporary object instead, checked to
// be a defined number, read and deleted. A refusal here is not counted as a failed command.
export function evalNumber(expr) {
  const a = getApplet();
  try {
    if (!tryCmd(`${NUM_TMP}=${expr}`)) return NaN;
    if (a.getObjectType(NUM_TMP) !== 'numeric' || !a.isDefined(NUM_TMP)) return NaN;
    const v = a.getValue(NUM_TMP);
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  } catch {
    return NaN;
  } finally {
    try { if (a.exists(NUM_TMP)) a.deleteObject(NUM_TMP); } catch { /* ignore */ }
  }
}
export function xy(label) { const a = getApplet(); return { x: a.getXcoord(label), y: a.getYcoord(label) }; }
export function valueString(name) { return getApplet().getValueString(name); }
export function exists(name) { return !!getApplet().exists(name); }
export function del(name) { getApplet().deleteObject(name); }
export function functionNames() { return Array.from(getApplet().getAllObjectNames('function')); }
// Names of all objects of any type. New names are chosen against this: GeoGebra names lines f, g, ...
export function allNames() { return Array.from(getApplet().getAllObjectNames()); }
export function isFunction(name) { return exists(name) && getApplet().getObjectType(name) === 'function'; }
// Value string at full precision (the global rounding is restored afterwards).
export function valueStringExact(name, decimals) {
  const a = getApplet();
  a.setRounding('15');
  try { return a.getValueString(name); } finally { a.setRounding(String(decimals)); }
}
export function setRounding(decimals) { getApplet().setRounding(String(decimals)); }
export function setPerspective(p) { getApplet().setPerspective(p); }

// The table questions (10, 11, 12) show the algebra view above the spreadsheet on the left and the
// graphics view on the right, so a screenshot is mostly graph:
// - the spreadsheet only as tall as the rows that are filled in (rows) and wide enough for cols;
// - the left column wide enough for the algebra view's entries ("hele boksen"), at most 45 % of the
//   applet, at least 280 px.
// GeoGebra's perspective code "A/SG" makes the layout; its sizes can only be set through the file
// (setFileJSON reloads the construction with the new dividers, keeping everything in it).
const SHEET_HEADER = 26;
const SHEET_ROW = 25;
const SHEET_SCROLLBAR = 20;
const SHEET_COLUMN = 72;
const SHEET_ROW_HEADER = 50;
const AV_EXTRA = 56; // the algebra item's style bar button and margins

const nextFrame = (ms = 0) => new Promise((r) => setTimeout(() => requestAnimationFrame(() => r()), ms));

export async function compactTableLayout(rows, cols) {
  const a = getApplet();
  a.setPerspective('A/SG');
  await nextFrame(350);
  const root = container;
  const box = (sel) => root.querySelector(sel)?.getBoundingClientRect();
  const av = box('.algebraPanel');
  const sheet = box('.spreadsheetPanel');
  if (!av || !sheet) return false;
  const paneH = sheet.bottom - av.top;
  const totalW = root.clientWidth;
  const need = algebraNeed(av);
  const sheetW = SHEET_ROW_HEADER + cols * SHEET_COLUMN + 16;
  const leftW = Math.min(Math.max(need, sheetW, 280), totalW * 0.45);
  const sheetH = SHEET_HEADER + rows * SHEET_ROW + SHEET_SCROLLBAR;
  const rootDivider = leftW / totalW;
  // The divider is a fraction of the whole applet's height; the toolbar is above the panes and the
  // splitter between them is about 8 px.
  const appletH = root.clientHeight;
  const leftDivider = Math.min(0.92, Math.max(0.3, (paneH - 8 - sheetH) / appletH));
  return applyDividers(rootDivider, leftDivider);
}

// The width the algebra view needs for its widest entry (each formula is a canvas), in px.
function algebraNeed(av) {
  let need = 0;
  for (const c of container.querySelectorAll('.algebraPanel canvas')) {
    const r = c.getBoundingClientRect();
    if (r.width > 0) need = Math.max(need, r.right - av.left + AV_EXTRA);
  }
  return need;
}

// After a run without the spreadsheet: the algebra view is made wider when an entry does not fit
// (e.g. "f(x) = −0.5x² + 12x + 20, 0 ≤ x ≤ 24"), at most 40 % of the applet. It is never made
// narrower, so a student's own wider setting stays.
export async function fitAlgebraWidth() {
  const av = container.querySelector('.algebraPanel')?.getBoundingClientRect();
  const sheet = container.querySelector('.spreadsheetPanel')?.getBoundingClientRect();
  if (!av || av.width === 0 || (sheet && sheet.width > 0)) return false;
  const target = Math.min(algebraNeed(av), container.clientWidth * 0.4);
  if (target <= av.width + 4) return false;
  return applyDividers(target / container.clientWidth, null);
}

// Sets the split of the views: root (the left column's share of the width) and left (the algebra
// view's share of the height, with the spreadsheet under it; null leaves it). GeoGebra takes the
// sizes only from the file, so it is reloaded (setFileJSON keeps the whole construction).
async function applyDividers(rootDivider, leftDivider) {
  const a = getApplet();
  // The part of the plane shown: the reload keeps the scale, not the region, so it is set again.
  const view = currentView();
  const json = a.getFileJSON();
  const file = json.archive.find((f) => f.fileName === 'geogebra.xml');
  if (!file) return false;
  const before = file.fileContent;
  let xml = before.replace(/(<pane location="" divider=")[\d.E-]+/, `$1${rootDivider}`);
  if (leftDivider !== null) xml = xml.replace(/(<pane location="0" divider=")[\d.E-]+/, `$1${leftDivider}`);
  if (xml === before) return false;
  file.fileContent = xml;
  quiet(() => a.setFileJSON(json));
  // Wait until GeoGebra has laid out the new sizes (at most 3 s).
  for (let i = 0; i < 30; i++) {
    await nextFrame(100);
    const m = a.getPerspectiveXML().match(/<pane location="" divider="([\d.E-]+)"/);
    if (m && Math.abs(Number(m[1]) - rootDivider) < 0.01) break;
  }
  await nextFrame(100);
  // GeoGebra lays the views out again a moment after the reload and may move the region: it is set
  // until it stays.
  if (view) {
    const same = (v) => v && ['xmin', 'xmax', 'ymin', 'ymax'].every((k) => Math.abs(v[k] - view[k]) <= 1e-6 * Math.max(1, Math.abs(view[k]), view.xmax - view.xmin, view.ymax - view.ymin));
    for (let i = 0; i < 5; i++) {
      setView(view.xmin, view.xmax, view.ymin, view.ymax);
      await nextFrame(150);
      if (same(currentView())) break;
    }
  }
  return true;
}

// The part of the plane the graphics view shows ({ xmin, xmax, ymin, ymax }), read from its XML.
function currentView() {
  const xml = getApplet().getXML();
  const ev = xml.match(/<euclidianView>[\s\S]*?<\/euclidianView>/);
  if (!ev) return null;
  const num = (re) => { const m = ev[0].match(re); return m ? Number(m[1]) : NaN; };
  const w = num(/<size width="([\d.]+)"/);
  const hgt = num(/<size [^>]*height="([\d.]+)"/);
  const x0 = num(/xZero="([-\d.E]+)"/);
  const y0 = num(/yZero="([-\d.E]+)"/);
  const sx = num(/ scale="([\d.E-]+)"/);
  const sy = num(/yscale="([\d.E-]+)"/);
  if (![w, hgt, x0, y0, sx, sy].every(Number.isFinite) || sx <= 0 || sy <= 0) return null;
  return { xmin: -x0 / sx, xmax: (w - x0) / sx, ymin: -(hgt - y0) / sy, ymax: y0 / sy };
}
export function newConstruction() { getApplet().newConstruction(); }

// HexGebra's defaults for a construction, as a student would set them in GeoGebra:
// - every new point shows its name and value ("A = (2, 5)", GeoGebra's "Navn og verdi"), also the
//   ones the student makes with a tool;
// - the algebra view is sorted by object type ("Sorter etter Objekttype": Funksjon, Linje, Punkt).
// The add listener survives newConstruction, setXML and setBase64 (checked in bundle 5.4.937.0), but
// not always a long session, so it is registered again here on every run (runTracker.begin), and the
// points HexGebra makes are also set directly (runTracker.record). The sort order is part of the
// construction's XML (algebraView mode: 0 dependency, 1 object type, 2 layer, 3 construction order);
// a new construction starts at 3, and the API's setAlgebraOptions only gives 0, so the XML is set.
export const ALGEBRA_SORT_TYPE = '1';
export function showNameAndValue(name) {
  try {
    const a = getApplet();
    if (a.getObjectType(name) === 'point') a.setLabelStyle(name, 1);
  } catch { /* the object went away again */ }
}
export function applyDefaults() {
  const a = getApplet();
  window.__hexgebraOnAdd = showNameAndValue;
  try { a.unregisterAddListener('__hexgebraOnAdd'); } catch { /* not registered yet */ }
  a.registerAddListener('__hexgebraOnAdd');
  const xml = a.getXML();
  const sort = xml.match(/<algebraView>\s*<mode val="(\d+)"/);
  if (sort && sort[1] !== ALGEBRA_SORT_TYPE) {
    quiet(() => a.setXML(xml.replace(/(<algebraView>\s*<mode val=")\d+/, `$1${ALGEBRA_SORT_TYPE}`)));
  }
}
// The algebra view's sort order (see applyDefaults).
export function algebraSort() {
  const m = getApplet().getXML().match(/<algebraView>\s*<mode val="(\d+)"/);
  return m ? m[1] : null;
}
export function getBase64() { return getApplet().getBase64(); }
let restoreTimeoutMs = 10000;
// Selftests shorten the timeout; the app always uses 10 s.
export function setRestoreTimeoutForTest(ms) { restoreTimeoutMs = ms; }
// Loads a construction. Rejects if GeoGebra has not called back within 10 s, so callers never hang.
export function setBase64(b64) {
  const done = new Promise((resolve) => { getApplet().setBase64(b64, () => resolve()); });
  return withTimeout(done, restoreTimeoutMs, 'GeoGebra brukte for lang tid på å laste konstruksjonen');
}
// Sets the visible graphics area. Used instead of the ZoomIn command, which creates no object
// and so makes evalCommand report false.
export function setView(xmin, xmax, ymin, ymax) { getApplet().setCoordSystem(xmin, xmax, ymin, ymax); }

// Tool mode. 0 is "Flytt" (Move).
export function setMode(mode) { getApplet().setMode(mode); }
export function getMode() { return getApplet().getMode(); }

// --- GeoGebra's own two-variable regression window (the Data Analysis view, view id 70) ---
// Bundle 5.4.937.0 has no API call for it: setPerspective() strings have no letter for view 70, and
// setXML() neither shows the view nor loads its data source. GeoGebra's own route does work: select
// the cells in the spreadsheet, then pick the tool "Regresjonsanalyse" (mode 2021), and the view opens
// on the selected ranges, exactly as when the student does it by hand. The spreadsheet is drawn on a
// canvas, so the cells are selected with a pointer drag from A1 to Bn on it. The result is checked
// in the construction XML (<dataAnalysis> lists the ranges the view shows).
export const MODE_TWO_VAR = 2021;
// Default spreadsheet geometry in this bundle (px): row header width, column width, header and row height.
const SHEET = { rowHeader: 52, col: 70, head: 25, row: 25 };
// The "Regresjonsmodell" select lists GeoGebra's Regression enum in this order.
const REGRESSION_ORDER = ['NONE', 'LINEAR', 'LOG', 'POLY', 'POW', 'EXP', 'GROWTH', 'SIN', 'LOGISTIC'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// { open, ranges: ['A1:A5', 'B1:B5'], regression: 'LINEAR' } from the construction XML.
export function dataAnalysisState() {
  const xml = getApplet().getXML();
  const view = xml.match(/<view id="70"[^>]*>/);
  const da = xml.match(/<dataAnalysis([^>]*)>([\s\S]*?)<\/dataAnalysis>/);
  return {
    open: !!view && /visible="true"/.test(view[0]),
    ranges: da ? [...da[2].matchAll(/ranges="([^"]*)"/g)].map((m) => m[1]) : [],
    regression: da ? ((da[1].match(/regression="([^"]*)"/) || [])[1] || '') : '',
  };
}

// The spreadsheet's grid measured on its canvas: { rowHeader, col, head, row } in CSS px, or null.
// Grid lines are 1 px features (differing from both neighbours) at the same place in at least 70 % of
// samples taken across the other direction; cell text never lines up like that.
export function measureSheet(canvas) {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const w = canvas.width;
  const hgt = canvas.height;
  const scale = w / canvas.getBoundingClientRect().width;
  if (!Number.isFinite(scale) || scale <= 0) return null;
  let data;
  try {
    // Read once from a copy, so GeoGebra's own canvas context is never read back.
    const copy = document.createElement('canvas');
    copy.width = w;
    copy.height = hgt;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0);
    data = ctx.getImageData(0, 0, w, hgt).data;
  } catch { return null; }
  const at = (x, y) => { const i = 4 * (y * w + x); return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]; };
  // Samples across [from, to) of the other direction.
  function lines(len, from, to, pick) {
    const samples = [];
    for (let k = 1; k <= 40; k++) samples.push(from + Math.floor(((to - from) * k) / 41));
    const out = [];
    for (let p = 1; p < len - 1; p++) {
      let n = 0;
      for (const q of samples) {
        const c = pick(p, q);
        if (c !== pick(p - 1, q) && c !== pick(p + 1, q)) n++;
      }
      if (n >= samples.length * 0.7) out.push(p);
    }
    return out;
  }
  // Column lines first; the row lines are then looked for in the cells only (the row header has
  // other lines and would be a large share of the samples in a narrow spreadsheet).
  const xs = lines(w, 0, hgt, (x, y) => at(x, y));
  if (xs.length < 3) return null;
  const ys = lines(hgt, xs[0] + 2, w, (y, x) => at(x, y));
  if (ys.length < 3) return null;
  const even = (v) => v[2] - v[1] === v[1] - v[0];
  // A selected cell range is drawn over the grid and can hide the first lines, so the header sizes are
  // taken as the first line found, less whole rows or columns (a header is at most one row high and
  // at most one column wide).
  const row = ys[1] - ys[0];
  const col = xs[1] - xs[0];
  const head = ys[0] - row * Math.floor((ys[0] - 1) / row);
  const rowHeader = xs[0] - col * Math.floor((xs[0] - 1) / col);
  const g = { rowHeader: rowHeader / scale, col: col / scale, head: head / scale, row: row / scale };
  return even(xs) && even(ys) && g.col >= 20 && g.row >= 10 ? g : null;
}

function sheetEvent(overlay, [x, y], type, buttons) {
  // The topmost element of the spreadsheet at the point (a GeoGebra message box left open may lie
  // above it; the student closes that one, it does not stop the selection).
  const target = document.elementsFromPoint(x, y).find((e) => overlay.contains(e));
  if (!target) return false;
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  target.dispatchEvent(new PointerEvent(`pointer${type}`, o));
  target.dispatchEvent(new MouseEvent(`mouse${type}`, o));
  return true;
}

// Why the regression window could not be opened ({ ok: false, reason }):
// 'sheet' the spreadsheet is not showing or B1 is out of reach, 'rows' row n could not be scrolled
// into view, 'ranges' GeoGebra opened the window on other cells (or not at all).
// Opens the regression window on A1:An (x) and B1:Bn (y). The spreadsheet must be showing (a
// perspective with S). Rows below the visible part are scrolled into view while dragging, as a
// student would. Resolves { ok: true } if GeoGebra shows exactly those ranges.
export async function openTwoVarAnalysis(n) {
  const a = getApplet();
  const overlay = container && container.querySelector('.spreadsheetScrollOverlay');
  const canvas = container && container.querySelector('canvas.spreadsheetWidget');
  if (!overlay) return { ok: false, reason: 'sheet' };
  // The page itself never scrolls in the app; a scroll left by anything else is put back, so the
  // spreadsheet is on screen where it is drawn.
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  overlay.scrollLeft = 0;
  overlay.scrollTop = 0;
  // Right after a perspective switch the spreadsheet may not be laid out yet.
  for (let i = 0; i < 20 && !(overlay.clientWidth && overlay.clientHeight); i++) await sleep(100);
  await sleep(150);
  let g = measureSheet(canvas);
  // The measured grid must fit the scroll area (header plus whole rows); otherwise the defaults.
  const content = overlay.firstElementChild;
  if (!g || (content && Math.abs(((content.scrollHeight - g.head) / g.row) % 1) > 0.01)) g = SHEET;
  const r = overlay.getBoundingClientRect();
  // The part of the overlay cells are drawn in (without its scroll bars).
  const bottom = r.y + overlay.clientHeight;
  const right = r.x + overlay.clientWidth;
  const cell = (col, row, top) => [r.x + g.rowHeader + g.col * col + g.col / 2, r.y + g.head + g.row * (row - 1) + g.row / 2 - top];
  if (cell(1, 1, 0)[0] > right - 2 || cell(0, 1, 0)[1] > bottom - 2) return { ok: false, reason: 'sheet' };
  if (!sheetEvent(overlay, cell(0, 1, 0), 'down', 1)) return { ok: false, reason: 'sheet' };
  let end = cell(1, n, 0);
  if (end[1] > bottom - g.row / 2) {
    // Scroll so row n is in view, then drag on to it (GeoGebra extends the selection).
    overlay.scrollTop = Math.max(0, end[1] - (bottom - g.row * 2));
    overlay.dispatchEvent(new Event('scroll'));
    await sleep(150);
    end = cell(1, n, overlay.scrollTop);
    if (end[1] > bottom - g.row / 2 || end[1] < r.y + g.head) {
      sheetEvent(overlay, end, 'up', 0);
      return { ok: false, reason: 'rows' };
    }
  }
  sheetEvent(overlay, end, 'move', 1);
  sheetEvent(overlay, end, 'up', 0);
  await sleep(50);
  a.setMode(MODE_TWO_VAR);
  // The view is built in the next frames.
  for (let i = 0; i < 20; i++) {
    await sleep(100);
    const s = dataAnalysisState();
    if (s.open && s.ranges.length) return s.ranges.join(',') === `A1:A${n},B1:B${n}` ? { ok: true } : { ok: false, reason: 'ranges' };
  }
  return { ok: false, reason: 'ranges' };
}

// The "Regresjonsmodell" select of the open regression window (and the polynomial degree select).
function regressionSelects() {
  const all = container ? [...container.querySelectorAll('select')] : [];
  return { model: all.find((s) => s.options.length === REGRESSION_ORDER.length), degree: all.find((s) => s.options.length === 8 && s.options[0].value === '2') };
}

// The option text GeoGebra shows for a regression (e.g. "Eksponentiell"), or '' if the window is not open.
export function regressionOptionText(regression) {
  const { model } = regressionSelects();
  const i = REGRESSION_ORDER.indexOf(regression);
  return model && i >= 0 && model.options[i] ? model.options[i].text : '';
}

// Picks regression (e.g. 'LINEAR', 'GROWTH', 'POLY' with degree) in the open window's select, as a
// student would. Resolves true if GeoGebra reports that regression afterwards.
export async function selectRegression(regression, degree = 2) {
  const { model, degree: deg } = regressionSelects();
  const i = REGRESSION_ORDER.indexOf(regression);
  if (!model || i < 0) return false;
  const change = (s) => s.dispatchEvent(new Event('change', { bubbles: true }));
  model.selectedIndex = i;
  change(model);
  if (regression === 'POLY' && deg && deg.value !== String(degree)) { deg.value = String(degree); change(deg); }
  await sleep(100);
  return dataAnalysisState().regression === regression;
}

// Axis labels of graphics view 1, read from the construction XML (they are saved with it).
export function getAxisLabels() {
  const doc = new DOMParser().parseFromString(getApplet().getXML(), 'text/xml');
  const view = doc.querySelector('euclidianView');
  const out = { x: '', y: '' };
  if (!view) return out;
  for (const ax of view.querySelectorAll('axis')) {
    if (ax.getAttribute('id') === '0') out.x = ax.getAttribute('label') || '';
    if (ax.getAttribute('id') === '1') out.y = ax.getAttribute('label') || '';
  }
  return out;
}
export function setAxisLabels(x, y) { getApplet().setAxisLabels(1, x, y); }

// Renames an object; its dependents follow. GeoGebra returns false for a name it will not take and
// throws when the name is in use: both count as a failed command (see cmd()).
export function rename(oldName, newName) {
  let ok = false;
  try { ok = !!quiet((a) => a.renameObject(oldName, newName)); } catch { ok = false; }
  if (!ok) cmdFailures++;
  return ok;
}

// GeoGebra draws an axis label only where the axis is. An axis outside the view (e.g. the x-axis when
// all y are between 20 and 90) would hide its label in the screenshot, so such an axis is drawn at
// the edge of the view instead (GeoGebra's "Lås til kant", XML axisCrossEdge). The API has no call
// for it, so the view settings in the XML are changed, only when the setting really changes.
export function setAxesAtEdge(xEdge, yEdge) {
  const a = getApplet();
  const xml = a.getXML();
  const open = xml.match(/<euclidianView[^>]*>/);
  if (!open) return;
  const start = open.index;
  const end = xml.indexOf('</euclidianView>', start);
  if (end < 0) return;
  const want = { 0: !!xEdge, 1: !!yEdge };
  let changed = false;
  const view = xml.slice(start, end).replace(/<axis id="([01])"([^>]*?)\s*\/>/g, (m, id, attrs) => {
    if (/axisCrossEdge="true"/.test(attrs) === want[id]) return m;
    changed = true;
    const rest = attrs.replace(/\s*axisCrossEdge="[^"]*"/, '');
    return `<axis id="${id}"${rest}${want[id] ? ' axisCrossEdge="true"' : ''}/>`;
  });
  if (changed) quiet(() => a.setXML(xml.slice(0, start) + view + xml.slice(end)));
}

// Which axes are drawn at the edge (see setAxesAtEdge).
export function axesAtEdge() {
  const doc = new DOMParser().parseFromString(getApplet().getXML(), 'text/xml');
  const out = { x: false, y: false };
  const view = doc.querySelector('euclidianView');
  for (const ax of view ? view.querySelectorAll('axis') : []) {
    if (ax.getAttribute('id') === '0') out.x = ax.getAttribute('axisCrossEdge') === 'true';
    if (ax.getAttribute('id') === '1') out.y = ax.getAttribute('axisCrossEdge') === 'true';
  }
  return out;
}
