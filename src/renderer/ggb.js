// Thin wrapper around the GeoGebra applet (deployggb.js is a classic script exposing GGBApplet).
// deployggb.js lives here (relative to the project root); the web3d codebase is HTML5/5.0/web3d/ below it.
import { withTimeout } from '../lib/timeout.js';

export const GGB_ROOT = 'vendor/geogebra/GeoGebra';
const CODEBASE = new URL(`../../${GGB_ROOT}/HTML5/5.0/web3d/`, import.meta.url).href;
const LOAD_TIMEOUT_MS = 30000;

// Trimmed toolbar (spec goal 3). Mode ids checked with getToolName() in bundle 5.4.937.0:
// 0 Flytt, 1 Nytt punkt, 2 Linje (gjennom to punkt), 5 Skjæring mellom to objekt, 75 Ekstremalpunkt,
// 76 Nullpunkt, 2021 Regresjonsanalyse, 17 Tekst, 38 Avstand eller lengde. The menu stays complete.
export const TOOLBAR = '0 | 1 | 2 | 5 | 75 | 76 | 2021 | 17 | 38';

let api = null;
let container = null;
const RESIZE_DEBOUNCE_MS = 100;

export function getApplet() {
  if (!api) throw new Error('GeoGebra er ikke lastet');
  return api;
}

function showError(el) {
  el.innerHTML = '';
  const div = document.createElement('div');
  div.className = 'ggb-error';
  div.append('GeoGebra kunne ikke starte. Kjør ');
  const code = document.createElement('code');
  code.textContent = 'npm run fetch:ggb';
  div.append(code, ' på nytt.');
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
    } catch (err) { showError(el); throw err; }
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err) => { if (settled) return; settled = true; showError(el); reject(err); };
    const size = () => [Math.floor(el.clientWidth), Math.floor(el.clientHeight)];
    if (typeof GGBApplet === 'undefined') return fail(new Error('deployggb.js mangler'));
    const timer = setTimeout(() => fail(new Error('GeoGebra timeout (30 s)')), LOAD_TIMEOUT_MS);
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
export function cmd(command) {
  const ok = !!getApplet().evalCommand(command);
  if (!ok) cmdFailures++;
  return ok;
}
// Labels created by command. GeoGebra returns null when it rejects the command (counted as a
// failure, like cmd()), and a label of an undefined point when e.g. Intersect finds nothing.
export function cmdLabels(command) {
  const r = getApplet().evalCommandGetLabels(command);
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
    if (!a.evalCommand(`${NUM_TMP}=${expr}`)) return NaN;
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
export function newConstruction() { getApplet().newConstruction(); }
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

function sheetDrag(overlay, from, to) {
  const send = ([x, y], type, buttons) => {
    // The topmost element of the spreadsheet at the point (a GeoGebra message box left open may lie
    // above it; the student closes that one, it does not stop the selection).
    const target = document.elementsFromPoint(x, y).find((e) => overlay.contains(e));
    if (!target) throw new Error(`spreadsheet cell not reachable at ${Math.round(x)}, ${Math.round(y)}`);
    const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    target.dispatchEvent(new PointerEvent(`pointer${type}`, o));
    target.dispatchEvent(new MouseEvent(`mouse${type}`, o));
  };
  send(from, 'down', 1);
  send(to, 'move', 1);
  send(to, 'up', 0);
}

// Opens the regression window on A1:An (x) and B1:Bn (y). The spreadsheet must be showing (perspective
// with S). Resolves true if GeoGebra shows exactly those ranges.
export async function openTwoVarAnalysis(n) {
  const a = getApplet();
  const overlay = container && container.querySelector('.spreadsheetScrollOverlay');
  if (!overlay) return false;
  overlay.scrollLeft = 0;
  overlay.scrollTop = 0;
  await sleep(150);
  const r = overlay.getBoundingClientRect();
  const cell = (col, row) => [r.x + SHEET.rowHeader + SHEET.col * col + SHEET.col / 2, r.y + SHEET.head + SHEET.row * (row - 1) + SHEET.row / 2];
  try { sheetDrag(overlay, cell(0, 1), cell(1, n)); } catch (e) { console.error(e); return false; }
  await sleep(50);
  a.setMode(MODE_TWO_VAR);
  // The view is built in the next frames.
  for (let i = 0; i < 20; i++) {
    await sleep(100);
    const s = dataAnalysisState();
    if (s.open && s.ranges.length) return s.ranges.join(',') === `A1:A${n},B1:B${n}`;
  }
  return false;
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
  try { ok = !!getApplet().renameObject(oldName, newName); } catch { ok = false; }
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
  if (changed) a.setXML(xml.slice(0, start) + view + xml.slice(end));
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
