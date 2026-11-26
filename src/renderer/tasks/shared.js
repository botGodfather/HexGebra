// What the questions share: the run of a question that uses the function from section 1
// (runFunctionQuestion), the function's name and definition, free labels, the view, intersection
// points and the search for answers outside the range that was looked at.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerOwner } from '../tasks.js';
import {
  numberField, safeRun, checkFunctionName, applyAxisLabels, showView, symbolBar,
} from '../ui.js';
import { getDecimals } from '../settings.js';
import {
  normalizeExpression, nextFunctionName, echoValue, functionPrefixName, ggbNumber, SEARCH_RANGE,
} from '../../lib/format.js';
import { defineFunction, viewBox } from '../../lib/commands.js';
import { findRoots, findTurns } from '../../lib/roots.js';
import { DEFAULT_RANGE_NOTE } from '../../lib/sentences.js';

// The function section owns the function under this form id (one function for all the questions that use it).
export const FN_ID = 'funksjon';
registerOwner(FN_ID, 'funksjonen i del 1');
const SAMPLES = 50;

// Returns the name of the function to use. An existing function is used as is. A new expression is
// defined under the form's own function name (redefined in place on rerun, so dependents survive).
// a, b undefined: no domain restriction.
// desiredName (optional, already checked with ui.checkFunctionName) names a new function. If the form
// already owns a function under another name, that function is renamed, so dependents follow. An
// empty desiredName keeps the current name.
export function resolveFunction(formId, combo, a, b, desiredName = '') {
  const r = combo.read();
  if (r.kind === 'existing') return r.name;
  const name = ownFunctionName(formId, desiredName);
  ggb.cmd(defineFunction(name, normalizeExpression(r.expr), a, b));
  runTracker.setOwnedFunction(formId, name);
  return name;
}

// The name for formId's own new function (the caller defines it and calls setOwnedFunction):
// - desiredName given and the form owns a function under another name: that function is renamed
//   (GeoGebra Rename), so objects that depend on it follow;
// - desiredName given otherwise: desiredName;
// - no desiredName: the name the form already owns (kept, not renamed back), else the next free
//   automatic name, chosen against all object names (GeoGebra also names lines f, g, h, ...).
// A refused rename is counted as a failed command, so safeRun restores the construction.
export function ownFunctionName(formId, desiredName = '') {
  const owned = runTracker.ownedFunction(formId);
  if (desiredName && owned && owned !== desiredName) {
    if (!ggb.rename(owned, desiredName)) return owned;
    runTracker.setOwnedFunction(formId, desiredName);
    return desiredName;
  }
  if (desiredName) return desiredName;
  return owned || nextFunctionName(ggb.allNames());
}

// The name typed in nameField for a new function, '' for automatic, or false after showing why it
// cannot be used (nothing is changed then). The field is ignored when an existing function is picked.
// A typed "K(x) = 27.8*1.2^x" names the function K when the name field is empty, so the answer says
// K(5) like the task, not f(5).
export function newFunctionName(err, formId, source, nameField) {
  const name = nameField.read() || (source.input ? functionPrefixName(source.input.value) : '');
  if (!name || source.read().kind === 'existing') return '';
  let msg;
  try { msg = checkFunctionName(formId, name); } catch (e) { console.error(e); msg = 'GeoGebra er ikke klar.'; }
  if (msg) { err.show(msg); return false; }
  return name;
}

export function freeLabel(base) {
  if (!ggb.exists(base)) return base;
  for (let i = 1; ; i++) if (!ggb.exists(`${base}_${i}`)) return `${base}_${i}`;
}

// The next free point name: A, B, C, ... Z, the way GeoGebra names new points (A_1 only after Z).
export function pointLabel() {
  return pointLabels(1)[0];
}

// The first n free point names (A and B for two points when nothing is taken).
export function pointLabels(n) {
  const out = [];
  for (let c = 65; c <= 90 && out.length < n; c++) {
    const l = String.fromCharCode(c);
    if (!ggb.exists(l)) out.push(l);
  }
  for (let i = 1; out.length < n; i++) {
    for (let c = 65; c <= 90 && out.length < n; c++) {
      const l = `${String.fromCharCode(c)}_${i}`;
      if (!ggb.exists(l)) out.push(l);
    }
  }
  return out;
}

// The first n free labels base_1, base_2, ....
export function freeIndexed(base, n) {
  const out = [];
  for (let i = 1; out.length < n; i++) if (!ggb.exists(`${base}_${i}`)) out.push(`${base}_${i}`);
  return out;
}

// Shows the functions over [lo, hi], widened to include extraXs, with room for extraYs.
export function viewFunctions(names, lo, hi, { extraXs = [], extraYs = [] } = {}) {
  const xs = extraXs.filter(Number.isFinite);
  const a = Math.min(lo, ...xs);
  const b = Math.max(hi, ...xs);
  const ys = [...extraYs];
  for (let i = 0; i <= SAMPLES; i++) {
    const x = a + ((b - a) * i) / SAMPLES;
    // ggbNumber: a tiny x such as 1.4e-14 would be read by GeoGebra as 1.4·e − 14.
    for (const n of names) ys.push(ggb.value(`${n}(${ggbNumber(x)})`));
  }
  showView(viewBox(a, b, ys));
}

// --- Finding the answers ---
// GeoGebra's Intersect / Extremum / Roots over an interval are numerical searches that can miss
// answers or return a wrong one (tilbakemelding 14: 0,8x³ − 59,5x² + 1200x = 5000 on 0..52 gave only
// x = 26,14 of 5,61, 26,14 and 42,62). HexGebra finds the answers itself (lib/roots.js, from values
// read from GeoGebra) and lets GeoGebra draw each one with a start point right at it, so the
// algebra view still shows Skjæring(…) / Ekstremalpunkt(…).

// f as a function of x, read from GeoGebra (NaN where f is not defined).
export const valueOf = (f) => (x) => ggb.value(`${f}(${ggbNumber(x)})`);

// Samples for a search outside the range that was looked at: about two per unit, at most 4000.
const outsideSamples = (u, v) => Math.min(4000, Math.max(200, Math.ceil((v - u) * 2)));

// Where f = other (a function name, or a number k: the line y = k) on [lo, hi], and with outside
// also on the rest of SEARCH_RANGE. Returns { inside: x[], outside: x[] }, sorted.
export function crossingsOf(f, other, lo, hi, { outside = false } = {}) {
  const fv = valueOf(f);
  const gv = typeof other === 'number' ? () => other : valueOf(other);
  const diff = (x) => fv(x) - gv(x);
  const inside = findRoots(diff, lo, hi);
  const out = !outside ? [] : [
    ...findRoots(diff, SEARCH_RANGE.lo, lo, { samples: outsideSamples(SEARCH_RANGE.lo, lo) }),
    ...findRoots(diff, hi, SEARCH_RANGE.hi, { samples: outsideSamples(hi, SEARCH_RANGE.hi) }),
  ].filter((x) => x < lo - 1e-9 || x > hi + 1e-9);
  return { inside, outside: out };
}

// The zeros of f on all of SEARCH_RANGE (question 11's validity range).
export function zerosOf(f) {
  return findRoots(valueOf(f), SEARCH_RANGE.lo, SEARCH_RANGE.hi, { samples: 4000 });
}

// The turning points of f on (lo, hi), and with outside also on the rest of SEARCH_RANGE:
// { inside: [{ x, y, kind }], outside: [...] }.
export function turnsOf(f, lo, hi, { outside = false } = {}) {
  const fv = valueOf(f);
  const inside = findTurns(fv, lo, hi);
  const out = !outside ? [] : [
    ...findTurns(fv, SEARCH_RANGE.lo, lo, { samples: outsideSamples(SEARCH_RANGE.lo, lo) }),
    ...findTurns(fv, hi, SEARCH_RANGE.hi, { samples: outsideSamples(hi, SEARCH_RANGE.hi) }),
  ].filter((p) => p.x < lo - 1e-9 || p.x > hi + 1e-9);
  return { inside, outside: out };
}

const closeTo = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

// Draws a found point as the next letter: command(label) first (a GeoGebra command started right at
// x, so the algebra view shows the method); if GeoGebra does not land on x, the point (x, f(x)).
// The label is pushed to created. Returns { x, y }.
function drawAt(f, x, command, created) {
  const label = pointLabel();
  const got = ggb.tryCmdLabels(command(label));
  if (!(ggb.exists(label) && closeTo(ggb.xy(label).x, x))) {
    for (const l of [...got, label]) { try { if (ggb.exists(l)) ggb.del(l); } catch { /* ignore */ } }
    ggb.tryCmd(`${label}=(${ggbNumber(x)}, ${f}(${ggbNumber(x)}))`);
  }
  if (!ggb.exists(label)) return { x, y: ggb.value(`${f}(${ggbNumber(x)})`) };
  created.push(label);
  return { x, y: ggb.xy(label).y };
}

// The crossing of f with otherLabel (a line or a function) at x: Skjæring(f, other, (x, y)).
export function drawCrossing(f, otherLabel, x, created) {
  const y = ggb.value(`${f}(${ggbNumber(x)})`);
  return drawAt(f, x, (l) => `${l}=Intersect(${f}, ${otherLabel}, (${ggbNumber(x)}, ${ggbNumber(y)}))`, created);
}

// The turning point of f at x: Ekstremalpunkt(f, x − δ, x + δ).
export function drawTurn(f, x, created) {
  const d = Math.max(0.05, 0.01 * Math.abs(x));
  return drawAt(f, x, (l) => `${l}=Extremum(${f}, ${ggbNumber(x - d)}, ${ggbNumber(x + d)})`, created);
}

// The x-range to show without a range from the task: the answers found (xs) and x = 0, at least 4
// wide; 0 to 10 when nothing was found. 0 to 10 is only HexGebra's own choice, so the picture follows
// the answers instead (a turning point at x = 1 is not squashed by f(10)).
export function answerRange(xs, lo, hi) {
  const found = xs.filter(Number.isFinite);
  if (!found.length) return { lo, hi };
  let a = Math.min(0, ...found);
  let b = Math.max(0, ...found);
  if (b - a < 4) { const m = (a + b) / 2; a = m - 2; b = m + 2; }
  return { lo: a, hi: b };
}


// Runs a question that uses the function from section 1:
// 1. reads section 1 (an error there stops the run) and the question's own fields (prepare(fn) returns
//    its values, or false after showing why not; it may be async, e.g. to ask before overwriting cells);
// 2. checks the function name;
// 3. inside safeRun: deletes the question's own objects from the last run (runTracker.begin), names the
//    axes, defines or redefines the function (or uses the existing one picked) and calls
//    act({ name, fn, p, d, created }). act returns { sentence?, note? } or false (the run then fails and
//    everything is put back), or { fail: message } (put back too, and message is shown). Labels pushed to `created` are owned by the question. act may return
//    `names` (the functions the answer depends on, default the function); the panel drops the
//    remembered answer when one of them changes.
// interval: true for questions that look for answers in an interval: with the default range 0 to 10
// they always show DEFAULT_RANGE_NOTE.
export async function runFunctionQuestion(env, qid, { prepare, act, interval = false }) {
  const fn = env.fn.read();
  if (fn.error) {
    env.err.show(fn.error);
    // An empty function field: the student is taken to it.
    if (fn.focus) { try { fn.focus.focus(); } catch { /* ignore */ } }
    return false;
  }
  const wanted = newFunctionName(env.err, FN_ID, fn.combo, fn.nameField);
  if (wanted === false) return false;
  const p = prepare ? await prepare(fn, wanted) : {};
  if (p === false) return false;
  const d = getDecimals();
  let out = null;
  let failMsg = null;
  const ok = await safeRun(env.err, () => {
    runTracker.begin(qid);
    applyAxisLabels(FN_ID, { X: fn.X, Y: fn.Y });
    const failures = ggb.cmdFailureCount();
    const name = resolveFunction(FN_ID, fn.combo, fn.domain.a, fn.domain.b, wanted);
    if (ggb.cmdFailureCount() !== failures) return false; // GeoGebra rejected the function: stop before drawing anything
    const created = [];
    const r = act({ name, fn, p, d, created, failures });
    runTracker.record(qid, created);
    if (r && r.fail) { failMsg = r.fail; return false; }
    if (r === false || ggb.cmdFailureCount() !== failures) return false;
    out = { name, ...r };
    return true;
  });
  if (!ok) {
    // A run act() refused with its own message is put back like any failed run, with that message.
    if (failMsg) env.err.show(failMsg);
    return false;
  }
  const notes = [interval && fn.domain.isDefault ? DEFAULT_RANGE_NOTE : '', out.note || ''].filter(Boolean);
  if (notes.length) env.err.show(notes.join(' '));
  if (out.sentence) env.show(out.sentence, out.names || [out.name]); else env.clearSentence();
  return true;
}

// A math number field with its own symbol bar.
export function mathNumber(id, label, key) {
  const f = numberField(id, label, undefined, { math: true, key });
  f.el.append(symbolBar(f.input));
  return f;
}

// x: a number, or the typed expression (see ui.readNumberInput).
export const notDefinedAt = (x) => `Funksjonen er ikke definert for x = ${echoValue(x)}.`;

// Questions 3 and 4 compare f with a value or with another function g.
export const SAME_FUNCTION = 'Begge sider er den samme funksjonen.';
export const K_NOT_NUMBER = 'Skriv inn verdien for f(x) som et tall, eller et uttrykk med x.';

// True if functions f and g have the same values (where both are defined) at 23 points spread over
// [lo, hi] and beyond it, i.e. f(x) = g(x) holds for every x and there is nothing to solve.
export function sameFunction(f, g, lo, hi) {
  let defined = 0;
  const span = hi - lo || 1;
  for (let i = -5; i <= 17; i++) {
    const x = (lo + (span * i) / 12 + 1e-3).toFixed(6);
    const u = ggb.value(`${f}(${x})`);
    const v = ggb.value(`${g}(${x})`);
    if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
    if (Math.abs(u - v) > 1e-9 * Math.max(1, Math.abs(u))) return false;
    defined++;
  }
  return defined >= 3;
}
