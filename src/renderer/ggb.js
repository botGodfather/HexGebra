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

async function loadGeoGebraInner(el) {
  container = el;
  if (typeof GGBApplet === 'undefined') {
    try {
      await loadScript(new URL(`../../${GGB_ROOT}/deployggb.js`, import.meta.url).href);
    } catch (err) { showError(el); throw err; }
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err) => { if (settled) return; settled = true; showError(el); reject(err); };
    if (typeof GGBApplet === 'undefined') return fail(new Error('deployggb.js mangler'));
    const timer = setTimeout(() => fail(new Error('GeoGebra timeout (30 s)')), LOAD_TIMEOUT_MS);
    const params = {
      appName: 'classic',
      language: 'nb',
      width: el.clientWidth,
      height: el.clientHeight,
      showMenuBar: true,
      showAlgebraInput: true,
      showToolBar: true,
      customToolBar: TOOLBAR,
      allowStyleBar: true,
      showResetIcon: false,
      enableShiftDragZoom: true,
      perspective: 'AG',
      showKeyboardOnFocus: 'false',
      appletOnLoad: (a) => { if (settled) return; settled = true; clearTimeout(timer); api = a; a.setSize(el.clientWidth, el.clientHeight); resolve(); },
    };
    const applet = new GGBApplet(params, true);
    applet.setHTML5Codebase(CODEBASE, true);
    applet.inject(el.id);
  });
}

window.addEventListener('resize', () => {
  if (api && container) api.setSize(container.clientWidth, container.clientHeight);
});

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
