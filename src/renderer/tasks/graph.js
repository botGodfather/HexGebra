// Questions 1-3: "Tegn grafen", "Finn y-verdien når x = …" and "Når er f(x) lik …?". The run
// they share with the other questions that use the function from section 1 is in shared.js.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { h, readNumberInput } from '../ui.js';
import {
  normalizeExpression, nextFunctionName, stripFunctionPrefix, echoExpression, hasVariableX, ggbNumber,
} from '../../lib/format.js';
import {
  defineFunction, horizontalLine, verticalLine, intersect, intersectAt,
} from '../../lib/commands.js';
import {
  graphSentence, valueAtSentence, solveForSentence, solveForFunctionSentence,
} from '../../lib/sentences.js';
import {
  runFunctionQuestion, viewFunctions, answerRange, freeLabel, pointLabel, keepOutside, intersectPoints, mathNumber, notDefinedAt,
  sameFunction, SAME_FUNCTION, K_NOT_NUMBER,
} from './shared.js';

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
          return { sentence: graphSentence({ name, a: lo, b: hi, X: fn.X, Y: fn.Y, defaultRange: fn.domain.isDefault }) };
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
          const got = ggb.cmdLabels(intersectAt(pointLabel(), name, line, `(${ggbNumber(x0)}, 0)`));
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

export const K_LABEL = 'f(x) skal være lik';
export const K_HINT = 'Skriv tallet f(x) skal være lik, f.eks. 80. Selve funksjonen skriver du øverst.';
export const K_MISSING = 'Skriv inn tallet f(x) skal være lik, f.eks. 80.';

registerQuestion({
  id: 'losning',
  n: 3,
  title: 'Når er f(x) lik …?',
  example: 'Når var temperaturen 80 grader?',
  owners: { losning: 'g i spørsmål 3' },
  create(body, env) {
    const kField = mathNumber(`${env.prefix}-k`, K_LABEL, 'k');
    kField.el.append(h('div', { className: 'hint', textContent: K_HINT }));
    body.append(kField.el);

    function solveForNumber({ name, fn, p: { k, shown }, d, created }) {
      const { lo, hi, isDefault } = fn.domain;
      const line = freeLabel('L');
      ggb.cmd(horizontalLine(line, k));
      created.push(line);
      const xs = intersectPoints(intersect(name, line, lo, hi), created).map((pt) => pt.x);
      // Without a range from the task, solutions outside 0..10 are looked for too, drawn and named.
      const outside = isDefault ? keepOutside((u, v) => intersect(name, line, u, v), lo, hi, created).map((pt) => pt.x) : [];
      const view = isDefault ? answerRange([...xs, ...outside], lo, hi) : { lo, hi };
      viewFunctions([name], view.lo, view.hi, { extraYs: [k] });
      env.record({ xs, outside });
      return { sentence: solveForSentence({ name, k: shown, xs, outside, a: lo, b: hi, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }) };
    }

    return {
      run: () => runFunctionQuestion(env, 'losning', {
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
          const xs = intersectPoints(intersect(name, g, lo, hi), created).map((pt) => pt.x);
          const outside = isDefault ? keepOutside((u, v) => intersect(name, g, u, v), lo, hi, created).map((pt) => pt.x) : [];
          const view = isDefault ? answerRange([...xs, ...outside], lo, hi) : { lo, hi };
          viewFunctions([name, g], view.lo, view.hi);
          env.record({ xs, outside, g });
          return {
            names: [name, g],
            sentence: solveForFunctionSentence({ f: name, g, gExpr: p.shown, xs, outside, a: lo, b: hi, d, defaultRange: isDefault }),
          };
        },
      }),
    };
  },
});
