// Tracks which GeoGebra objects each form created, so a rerun can clean up after itself.
import * as ggb from './ggb.js';

const labels = new Map(); // formId -> string[]
const owned = new Map();  // formId -> function name

// Delete every non-function label recorded for formId. The owned function is kept
// so that a rerun redefines it in place and dependents elsewhere keep working.
export function begin(formId) {
  const keep = owned.get(formId);
  for (const l of labels.get(formId) || []) {
    if (l === keep) continue;
    try { if (ggb.exists(l)) ggb.del(l); } catch { /* already gone */ }
  }
  labels.set(formId, []);
}

export function record(formId, list) {
  labels.set(formId, (labels.get(formId) || []).concat(list));
}

export function ownedFunction(formId) { return owned.get(formId) || null; }
export function setOwnedFunction(formId, name) { owned.set(formId, name); }

// Copy of the tracker state, so a failed run can put it back together with the GeoGebra snapshot.
export function snapshot() {
  return { labels: new Map([...labels].map(([k, v]) => [k, v.slice()])), owned: new Map(owned) };
}
export function restore(s) {
  labels.clear(); owned.clear();
  for (const [k, v] of s.labels) labels.set(k, v.slice());
  for (const [k, v] of s.owned) owned.set(k, v);
}

export function reset() { labels.clear(); owned.clear(); }
