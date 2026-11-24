// The function from section 1 and questions 1-3: "Tegn grafen", "Finn y-verdien når x = …" and
// "Når er y = f(x) lik …?". Also the shared run for every question that uses the function.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import {
  h, numberField, safeRun, checkFunctionName, applyAxisLabels, showView, symbolBar, readNumberInput,
} from '../ui.js';
import { getDecimals } from '../settings.js';
import {
  normalizeExpression, nextFunctionName, echoValue, stripFunctionPrefix, echoExpression, hasVariableX, ggbNumber,
} from '../../lib/format.js';
import {
  defineFunction, horizontalLine, verticalLine, intersect, intersectAt, viewBox,
} from '../../lib/commands.js';
import {
  graphSentence, valueAtSentence, solveForSentence, solveForFunctionSentence, DEFAULT_RANGE_NOTE,
} from '../../lib/sentences.js';

// The function section owns the function under this form id (one function for all the questions that use it).
export const FN_ID = 'funksjon';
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
export function newFunctionName(err, formId, source, nameField) {
  const name = nameField.read();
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

// The first n free labels base_1, base_2, ... (P_1, P_2 for two points).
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
    for (const n of names) ys.push(ggb.value(`${n}(${x})`));
  }
  showView(viewBox(a, b, ys));
}

// How far the search for answers outside the default range goes, in steps of WIDE_STEP.
const WIDE = 1000;
const WIDE_STEP = 50;

// Points GeoGebra finds with cmdFor(u, v) (e.g. an Intersect over [u, v]) on [-1000, lo] and
// [hi, 1000], in steps of 50, i.e. answers outside the range [lo, hi] that was looked at. The points
// are deleted again; a command GeoGebra refuses is skipped (not counted as a failure).
// Returns [{ x, y }] sorted by x, without duplicates.
export function searchOutside(cmdFor, lo, hi) {
  const a = ggb.getApplet();
  const ranges = [];
  for (let u = -WIDE; u < lo; u += WIDE_STEP) ranges.push([u, Math.min(u + WIDE_STEP, lo)]);
  for (let u = hi; u < WIDE; u += WIDE_STEP) ranges.push([u, Math.min(u + WIDE_STEP, WIDE)]);
  const found = [];
  for (const [u, v] of ranges) {
    for (const l of ggb.tryCmdLabels(cmdFor(u, v))) {
      const x = a.getXcoord(l);
      const y = a.getYcoord(l);
      const outside = x < lo - 1e-9 || x > hi + 1e-9;
      if (a.isDefined(l) && Number.isFinite(x) && Number.isFinite(y) && outside && !found.some((p) => Math.abs(p.x - x) < 1e-6)) {
        found.push({ x, y });
      }
      try { if (a.exists(l)) a.deleteObject(l); } catch { /* ignore */ }
    }
  }
  return found.sort((p, q) => p.x - q.x);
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

registerQuestion({
  id: 'tegn',
  n: 1,
  title: 'Tegn grafen',
  example: 'Tegn grafen til f for x mellom 0 og 24',
  create(body, env) {
    return {
      run: () => runFunctionQuestion(env, 'tegn', {
        act({ name, fn }) {
          const { lo, hi } = fn.domain;
          viewFunctions([name], lo, hi);
          return { sentence: graphSentence({ name, a: lo, b: hi, X: fn.X, Y: fn.Y }) };
        },
      }),
    };
  },
});

// Question 2 reads the value the way it is done by hand in GeoGebra: the vertical line x = a and its
// intersection with the graph (not a point defined as (a, f(a))). y is read from that point.
registerQuestion({
  id: 'verdi',
  n: 2,
  title: 'Finn y-verdien når x = …',
  example: 'Hvor mye er det etter 7 år?',
  create(body, env) {
    const xField = mathNumber(`${env.prefix}-x`, 'x =', 'x');
    body.append(xField.el);
    return {
      run: () => runFunctionQuestion(env, 'verdi', {
        prepare() {
          const { value: x0, shown } = xField.readEcho();
          if (!Number.isFinite(x0)) { env.err.show('Skriv inn x-verdien som et tall.'); return false; }
          return { x0, shown };
        },
        act({ name, fn, p: { x0, shown }, d, created }) {
          const line = freeLabel('l_x');
          if (!ggb.cmd(verticalLine(line, ggbNumber(x0)))) return false;
          const got = ggb.cmdLabels(intersectAt(freeLabel('A'), name, line, `(${ggbNumber(x0)}, 0)`));
          const point = got[0];
          const pt = point ? ggb.xy(point) : { x: NaN, y: NaN };
          // The point must agree with f(x0) itself; anything else would be a wrong number.
          const fy = ggb.value(`${name}(${ggbNumber(x0)})`);
          const defined = Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(fy)
            && Math.abs(pt.y - fy) <= 1e-9 * Math.max(1, Math.abs(fy));
          if (!defined) {
            // f is not defined at x0: nothing is left drawn, and the message says why.
            for (const l of [...got, line]) if (ggb.exists(l)) ggb.del(l);
            viewFunctions([name], fn.domain.lo, fn.domain.hi);
            return { note: notDefinedAt(shown) };
          }
          created.push(line, point);
          // The intersection with a vertical line is exact; anything else would be a wrong number.
          if (Math.abs(pt.x - x0) > 1e-9 * Math.max(1, Math.abs(x0))) return false;
          viewFunctions([name], fn.domain.lo, fn.domain.hi, { extraXs: [x0], extraYs: [pt.y] });
          return { sentence: valueAtSentence({ name, x: shown, y: pt.y, d, X: fn.X, Y: fn.Y }) };
        },
      }),
    };
  },
});

export const K_LABEL = 'y = f(x) skal være lik';
export const K_HINT = 'Skriv tallet y skal være lik, f.eks. 80. Selve funksjonen skriver du øverst.';
export const K_MISSING = 'Skriv inn tallet f(x) skal være lik, f.eks. 80.';
export const SAME_FUNCTION = 'Begge sider er den samme funksjonen.';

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
export const K_NOT_NUMBER = 'Skriv inn verdien for f(x) som et tall, eller et uttrykk med x.';

registerQuestion({
  id: 'losning',
  n: 3,
  title: 'Når er y = f(x) lik …?',
  example: 'Når var temperaturen 80 grader?',
  create(body, env) {
    const kField = mathNumber(`${env.prefix}-k`, K_LABEL, 'k');
    kField.el.append(h('div', { className: 'hint', textContent: K_HINT }));
    body.append(kField.el);
    const q = {
      lastXs: null,
      lastOutside: null,
      lastG: null,
      run: () => runFunctionQuestion(env, 'losning', {
        interval: true,
        // A number (or number expression) k: f(x) = k, solved with the line y = k. An expression with
        // x (a typed "f(x) =" or "y =" in front is dropped): f(x) = g(x), solved like question 8 with
        // g as the question's own function.
        prepare() {
          const text = stripFunctionPrefix(kField.input.value);
          if (!text) { env.err.show(K_MISSING); return false; }
          // An equation or comparison left after the prefix (e.g. "x=3") is neither a value nor an
          // expression; GeoGebra is not asked.
          if (/[=<>≤≥]/.test(text)) { env.err.show(K_NOT_NUMBER); return false; }
          if (hasVariableX(text)) return { expr: text, shown: echoExpression(text) };
          const { value: k, shown } = readNumberInput(text);
          if (!Number.isFinite(k)) { env.err.show(K_NOT_NUMBER); return false; }
          return { k, shown };
        },
        act({ name, fn, p, d, created }) {
          const { a, b, lo, hi, isDefault } = fn.domain;
          let g = runTracker.ownedFunction('losning');
          q.lastG = null;
          if (p.expr === undefined) {
            // A number now: a g from an earlier run with an expression is not needed any more.
            if (g && g !== name) ggb.del(g);
            return solveForNumber({ name, fn, p, d, created });
          }
          if (!g || g === name) g = nextFunctionName(ggb.allNames());
          if (!ggb.cmd(defineFunction(g, normalizeExpression(p.expr), a, b))) return false;
          runTracker.setOwnedFunction('losning', g);
          if (ggb.getApplet().getObjectType(g) !== 'function') return false;
          if (sameFunction(name, g, lo, hi)) return { fail: SAME_FUNCTION };
          viewFunctions([name, g], lo, hi);
          const xs = [];
          for (const l of ggb.cmdLabels(intersect(name, g, lo, hi))) {
            const pt = ggb.xy(l);
            if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) { xs.push(pt.x); created.push(l); } else ggb.del(l);
          }
          xs.sort((u, v) => u - v);
          const outside = isDefault ? searchOutside((u, v) => intersect(name, g, u, v), lo, hi).map((pt) => pt.x) : [];
          q.lastXs = xs;
          q.lastOutside = outside;
          q.lastG = g;
          return {
            names: [name, g],
            sentence: solveForFunctionSentence({ f: name, g, gExpr: p.shown, xs, outside, a: lo, b: hi, d, defaultRange: isDefault }),
          };
        },
      }),
    };

    function solveForNumber({ name, fn, p: { k, shown }, d, created }) {
      const { lo, hi, isDefault } = fn.domain;
      viewFunctions([name], lo, hi, { extraYs: [k] });
      const line = freeLabel('L');
      ggb.cmd(horizontalLine(line, k));
      created.push(line);
      const xs = [];
      // Intersect gives an undefined point when there is no solution: drop those.
      for (const l of ggb.cmdLabels(intersect(name, line, lo, hi))) {
        const pt = ggb.xy(l);
        if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) { xs.push(pt.x); created.push(l); } else ggb.del(l);
      }
      xs.sort((u, v) => u - v);
      // With the default range, solutions outside 0..10 are looked for too and named in the sentence.
      const outside = isDefault ? searchOutside((u, v) => intersect(name, line, u, v), lo, hi).map((pt) => pt.x) : [];
      q.lastXs = xs;
      q.lastOutside = outside;
      return { sentence: solveForSentence({ name, k: shown, xs, outside, a: lo, b: hi, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }) };
    }
    return q;
  },
});
