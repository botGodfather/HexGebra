// Question 4 "Når er f(x) over/under …?": where on the domain (or the default range 0 to 10) f(x) is
// over, under, at least or at most a value k (or another graph g, for an expression with x). Drawn
// like question 3: the line y = k and its crossings with the graph. The parts between the range ends
// and the crossings are then checked at their midpoints (values read from GeoGebra).
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { h, readNumberInput } from '../ui.js';
import {
  normalizeExpression, nextFunctionName, stripFunctionPrefix, echoExpression, hasVariableX, echoValue, ggbNumber,
} from '../../lib/format.js';
import { defineFunction, horizontalLine, intersect } from '../../lib/commands.js';
import { OPERATORS, solveInequality } from '../../lib/inequality.js';
import { inequalitySentence } from '../../lib/sentences.js';
import {
  runFunctionQuestion, viewFunctions, freeLabel, mathNumber, sameFunction, SAME_FUNCTION, K_NOT_NUMBER,
} from './graph.js';

export const IK_LABEL = 'verdi';
export const IK_HINT = 'Et tall, f.eks. 0, eller et uttrykk med x. Selve funksjonen skriver du øverst.';
export const IK_MISSING = 'Skriv inn verdien f(x) skal sammenlignes med, f.eks. 0.';
export const notDefinedOn = (lo, hi) => `Funksjonen er ikke definert for alle x fra ${echoValue(lo)} til ${echoValue(hi)}. Skriv inn et område der den er definert, under «1 · Funksjonen fra oppgaven».`;
// Points spread over the range where the functions must be defined: a part where one is not would
// otherwise be judged by its midpoint alone.
const CHECKS = 40;

function definedOn(names, lo, hi) {
  for (let i = 0; i < CHECKS; i++) {
    const x = ggbNumber(lo + ((hi - lo) * (i + 0.5)) / CHECKS);
    if (names.some((n) => !Number.isFinite(ggb.value(`${n}(${x})`)))) return false;
  }
  return true;
}

registerQuestion({
  id: 'ulikhet',
  n: 4,
  title: 'Når er f(x) over/under …?',
  example: 'Hvor mange døgn var temperaturen over 0 °C?',
  create(body, env) {
    const opSel = h('select', { id: `${env.prefix}-op` });
    opSel.dataset.field = 'iop';
    for (const o of OPERATORS) opSel.add(new Option(o.label, o.key));
    const opField = h('div', { className: 'field' }, h('label', { htmlFor: opSel.id, textContent: 'f(x) skal være' }), opSel);
    const kField = mathNumber(`${env.prefix}-k`, IK_LABEL, 'ik');
    kField.el.append(h('div', { className: 'hint', textContent: IK_HINT }));
    body.append(opField, kField.el);

    const q = {
      lastResult: null,
      run: () => runFunctionQuestion(env, 'ulikhet', {
        interval: true,
        // Like question 3: a number (or number expression) k, or an expression with x, which becomes
        // the question's own function g.
        prepare() {
          const op = opSel.value;
          const text = stripFunctionPrefix(kField.input.value);
          if (!text) { env.err.show(IK_MISSING); return false; }
          if (/[=<>≤≥]/.test(text)) { env.err.show(K_NOT_NUMBER); return false; }
          if (hasVariableX(text)) return { op, expr: text, shown: echoExpression(text) };
          const { value: k, shown } = readNumberInput(text);
          if (!Number.isFinite(k)) { env.err.show(K_NOT_NUMBER); return false; }
          return { op, k, shown };
        },
        act({ name, fn, p, d, created }) {
          const { a, b, lo, hi } = fn.domain;
          q.lastResult = null;
          let g = runTracker.ownedFunction('ulikhet');
          let other;
          let diffAt;
          let right;
          let example;
          let names = [name];
          if (p.expr === undefined) {
            // A number now: a g from an earlier run with an expression is not needed any more.
            if (g && g !== name) ggb.del(g);
            if (!definedOn([name], lo, hi)) return { fail: notDefinedOn(lo, hi) };
            viewFunctions([name], lo, hi, { extraYs: [p.k] });
            other = freeLabel('L');
            if (!ggb.cmd(horizontalLine(other, ggbNumber(p.k)))) return false;
            created.push(other);
            diffAt = (x) => ggb.value(`${name}(${ggbNumber(x)})`) - p.k;
            right = echoValue(p.shown);
          } else {
            if (!g || g === name) g = nextFunctionName(ggb.allNames());
            if (!ggb.cmd(defineFunction(g, normalizeExpression(p.expr), a, b))) return false;
            runTracker.setOwnedFunction('ulikhet', g);
            if (ggb.getApplet().getObjectType(g) !== 'function') return false;
            if (sameFunction(name, g, lo, hi)) return { fail: SAME_FUNCTION };
            if (!definedOn([name, g], lo, hi)) return { fail: notDefinedOn(lo, hi) };
            viewFunctions([name, g], lo, hi);
            other = g;
            names = [name, g];
            diffAt = (x) => ggb.value(`${name}(${ggbNumber(x)})`) - ggb.value(`${g}(${ggbNumber(x)})`);
            right = `${g}(x)`;
            example = `Jeg har tegnet ${g}(x) = ${p.shown} og funnet skjæringspunktene med grafen til ${name} i GeoGebra. Mellom skjæringspunktene har jeg sett hvilken graf som ligger øverst.`;
          }
          const xs = [];
          // Intersect gives an undefined point when there is no crossing: drop those.
          for (const l of ggb.cmdLabels(intersect(name, other, lo, hi))) {
            const pt = ggb.xy(l);
            if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) { xs.push(pt.x); created.push(l); } else ggb.del(l);
          }
          // A touch (f(x) = k without crossing, like x^2 and y = 0) is not always found by Intersect:
          // it is an extremum of f(x) - k with the value 0. Those points are looked for and deleted again.
          const diffExpr = p.expr === undefined ? `${name}(x) - (${ggbNumber(p.k)})` : `${name}(x) - ${g}(x)`;
          const api = ggb.getApplet();
          for (const l of ggb.tryCmdLabels(`Extremum(${diffExpr}, ${ggbNumber(lo)}, ${ggbNumber(hi)})`)) {
            const x = api.getXcoord(l);
            const y = api.getYcoord(l);
            if (api.isDefined(l) && Number.isFinite(x) && Number.isFinite(y) && Math.abs(y) < 1e-7) xs.push(x);
            try { if (api.exists(l)) api.deleteObject(l); } catch { /* ignore */ }
          }
          const r = solveInequality({ lo, hi, crossings: xs, diffAt, op: p.op });
          q.lastResult = r;
          return {
            names,
            sentence: inequalitySentence({ left: `${name}(x)`, right, op: p.op, ...r, lo, hi, d, X: fn.X, Y: fn.Y, example }),
          };
        },
      }),
    };
    return q;
  },
});
