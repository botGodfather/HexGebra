// The function from section 1 and questions 1-3: "Tegn grafen", "Finn verdien når x = …" and
// "Når er f(x) lik …?". Also the shared run for every question that uses the function (1-7).
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import {
  numberField, safeRun, checkFunctionName, applyAxisLabels, showView, symbolBar,
} from '../ui.js';
import { getDecimals } from '../settings.js';
import { normalizeExpression, nextFunctionName, formatExact } from '../../lib/format.js';
import { defineFunction, pointOnGraph, horizontalLine, intersect, viewBox } from '../../lib/commands.js';
import { graphSentence, valueAtSentence, solveForSentence } from '../../lib/sentences.js';

// The function section owns the function under this form id (one function for questions 1-7).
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

// Runs a question that uses the function from section 1 (questions 1-7):
// 1. reads section 1 (an error there stops the run) and the question's own fields (prepare(fn) returns
//    its values, or false after showing why not);
// 2. checks the function name;
// 3. inside safeRun: deletes the question's own objects from the last run (runTracker.begin), names the
//    axes, defines or redefines the function (or uses the existing one picked) and calls
//    act({ name, fn, p, d, created }). act returns { sentence?, note? } or false (the run then fails and
//    everything is put back). Labels pushed to `created` are owned by the question.
export async function runFunctionQuestion(env, qid, { prepare, act }) {
  const fn = env.fn.read();
  if (fn.error) { env.err.show(fn.error); return false; }
  const wanted = newFunctionName(env.err, FN_ID, fn.combo, fn.nameField);
  if (wanted === false) return false;
  const p = prepare ? prepare(fn, wanted) : {};
  if (p === false) return false;
  const d = getDecimals();
  let out = null;
  const ok = await safeRun(env.err, () => {
    runTracker.begin(qid);
    applyAxisLabels(FN_ID, { X: fn.X, Y: fn.Y });
    const failures = ggb.cmdFailureCount();
    const name = resolveFunction(FN_ID, fn.combo, fn.domain.a, fn.domain.b, wanted);
    if (ggb.cmdFailureCount() !== failures) return false; // GeoGebra rejected the function: stop before drawing anything
    const created = [];
    const r = act({ name, fn, p, d, created, failures });
    runTracker.record(qid, created);
    if (r === false || ggb.cmdFailureCount() !== failures) return false;
    out = r;
    return true;
  });
  if (!ok) return false;
  if (out.note) env.err.show(out.note);
  if (out.sentence) env.show(out.sentence); else env.clearSentence();
  return true;
}

// A math number field with its own symbol bar.
export function mathNumber(id, label, key) {
  const f = numberField(id, label, undefined, { math: true, key });
  f.el.append(symbolBar(f.input));
  return f;
}

export const notDefinedAt = (x) => `Funksjonen er ikke definert for x = ${formatExact(x)}.`;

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

registerQuestion({
  id: 'verdi',
  n: 2,
  title: 'Finn verdien når x = …',
  example: 'Hvor mye er det etter 7 år?',
  create(body, env) {
    const xField = mathNumber(`${env.prefix}-x`, 'x =', 'x');
    body.append(xField.el);
    return {
      run: () => runFunctionQuestion(env, 'verdi', {
        prepare() {
          const x0 = xField.read();
          if (!Number.isFinite(x0)) { env.err.show('Skriv inn x-verdien som et tall.'); return false; }
          return { x0 };
        },
        act({ name, fn, p: { x0 }, d, created }) {
          const y0 = ggb.value(`${name}(${x0})`);
          const defined = Number.isFinite(y0);
          viewFunctions([name], fn.domain.lo, fn.domain.hi, { extraXs: defined ? [x0] : [], extraYs: defined ? [y0] : [] });
          if (!defined) return { note: notDefinedAt(x0) };
          const label = freeLabel('P');
          ggb.cmd(pointOnGraph(label, name, x0));
          created.push(label);
          return { sentence: valueAtSentence({ name, x: x0, y: y0, d, X: fn.X, Y: fn.Y }) };
        },
      }),
    };
  },
});

registerQuestion({
  id: 'losning',
  n: 3,
  title: 'Når er f(x) lik …?',
  example: 'Når var temperaturen 80 grader?',
  create(body, env) {
    const kField = mathNumber(`${env.prefix}-k`, 'f(x) =', 'k');
    body.append(kField.el);
    const q = {
      lastXs: null,
      run: () => runFunctionQuestion(env, 'losning', {
        prepare() {
          const k = kField.read();
          if (!Number.isFinite(k)) { env.err.show('Skriv inn verdien for f(x) som et tall.'); return false; }
          return { k };
        },
        act({ name, fn, p: { k }, d, created }) {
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
          q.lastXs = xs;
          return { sentence: solveForSentence({ name, k, xs, a: lo, b: hi, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }) };
        },
      }),
    };
    return q;
  },
});
