// Tracks which GeoGebra objects each form created, so a rerun can clean up after itself.
//
// The tracker belongs to one construction. GeoGebra's own File -> New / Open replaces the
// construction without telling us (in bundle 5.4.937.0 newConstruction() drops every JS listener
// and never fires the clear listener), so the tracker stamps the construction with a hidden marker
// text holding a random token. ensureSession() (called by begin()) compares the two; if the marker
// is missing or different, the construction is not ours any more and the tracker starts over.
import * as ggb from './ggb.js';

export const MARKER = 'hexgebraOkt';

const labels = new Map(); // formId -> string[]
const owned = new Map();  // formId -> function name
const lists = new Map();  // formId -> list label (regression; never deleted by begin)
const axes = new Map();   // formId -> { x, y }: axis labels this form set (only those are cleared again)
let token = null;

function newToken() { return Math.random().toString(36).slice(2, 12); }

function markerToken() {
  try { return ggb.exists(MARKER) ? ggb.getApplet().getValueString(MARKER) : null; } catch { return null; }
}

function writeMarker(t) {
  ggb.cmd(`${MARKER}="${t}"`);
  const a = ggb.getApplet();
  a.setVisible(MARKER, false);
  a.setAuxiliary(MARKER, true);
  a.setFixed(MARKER, true, false);
}

// Resets the tracker unless the construction carries this tracker's marker.
export function ensureSession() {
  if (token && markerToken() === token) return;
  reset();
  token = newToken();
  writeMarker(token);
}

// Delete every non-function label recorded for formId. The owned function is kept
// so that a rerun redefines it in place and dependents elsewhere keep working.
export function begin(formId) {
  ensureSession();
  try { ggb.applyDefaults(); } catch (e) { console.error(e); }
  const keep = owned.get(formId);
  for (const l of labels.get(formId) || []) {
    if (l === keep) continue;
    try { if (ggb.exists(l)) ggb.del(l); } catch { /* already gone */ }
  }
  labels.set(formId, []);
}

export function record(formId, list) {
  labels.set(formId, (labels.get(formId) || []).concat(list));
  // The form's points show their name and value (see ggb.applyDefaults).
  for (const l of list) ggb.showNameAndValue(l);
}

// Records list as formId's own and takes them away from every other form (spreadsheet cells that
// one question overwrites belong to it from then on, so another question's rerun does not delete them).
export function claim(formId, list) {
  const taken = new Set(list);
  for (const [k, v] of labels) if (k !== formId) labels.set(k, v.filter((l) => !taken.has(l)));
  record(formId, list);
}

// Forgets list for every form (the objects were deleted by another form).
export function release(list) {
  const gone = new Set(list);
  for (const [k, v] of labels) labels.set(k, v.filter((l) => !gone.has(l)));
}

export function labelsOf(formId) { return (labels.get(formId) || []).slice(); }

// The form's function, if it still exists and is still a function (else null).
export function ownedFunction(formId) {
  const n = owned.get(formId);
  return n && ggb.isFunction(n) ? n : null;
}
export function setOwnedFunction(formId, name) { owned.set(formId, name); }
// The form id that owns function name (and it still exists as a function), or null.
export function ownerOfFunction(name) {
  for (const [formId, n] of owned) if (n === name && ggb.isFunction(n)) return formId;
  return null;
}

export function ownedList(formId) {
  const l = lists.get(formId);
  return l && ggb.exists(l) ? l : null;
}
export function setOwnedList(formId, label) { lists.set(formId, label); }
// Every form's list that still exists.
export function ownedLists() { return [...lists.values()].filter((l) => ggb.exists(l)); }

export function axisLabelsOf(formId) { return { x: '', y: '', ...(axes.get(formId) || {}) }; }
export function setAxisLabelsOf(formId, labels) { axes.set(formId, { x: labels.x || '', y: labels.y || '' }); }

const copyAxes = (m) => new Map([...m].map(([k, v]) => [k, { ...v }]));
const copyMap = (m) => new Map([...m].map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]));

// Copy of the tracker state, so a failed run can put it back together with the GeoGebra snapshot.
export function snapshot() {
  return { labels: copyMap(labels), owned: new Map(owned), lists: new Map(lists), axes: copyAxes(axes), token };
}
export function restore(s) {
  labels.clear(); owned.clear(); lists.clear(); axes.clear();
  for (const [k, v] of s.labels) labels.set(k, v.slice());
  for (const [k, v] of s.owned) owned.set(k, v);
  for (const [k, v] of s.lists || []) lists.set(k, v);
  for (const [k, v] of s.axes || []) axes.set(k, { ...v });
  token = s.token || null;
}

export function reset() { labels.clear(); owned.clear(); lists.clear(); axes.clear(); token = null; }

// Plain JSON form, saved next to the autosave.
export function serialize() {
  return {
    token,
    labels: Object.fromEntries(labels),
    owned: Object.fromEntries(owned),
    lists: Object.fromEntries(lists),
    axes: Object.fromEntries(axes),
  };
}

// Loads serialize() output. Anything malformed leaves an empty tracker.
export function load(data) {
  reset();
  if (!data || typeof data !== 'object' || typeof data.token !== 'string') return;
  const strMap = (o) => Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => typeof v === 'string');
  for (const [k, v] of Object.entries(data.labels && typeof data.labels === 'object' ? data.labels : {})) {
    if (Array.isArray(v)) labels.set(k, v.filter((x) => typeof x === 'string'));
  }
  for (const [k, v] of strMap(data.owned)) owned.set(k, v);
  for (const [k, v] of strMap(data.lists)) lists.set(k, v);
  for (const [k, v] of Object.entries(data.axes && typeof data.axes === 'object' ? data.axes : {})) {
    if (v && typeof v === 'object') axes.set(k, { x: typeof v.x === 'string' ? v.x : '', y: typeof v.y === 'string' ? v.y : '' });
  }
  token = data.token;
}
