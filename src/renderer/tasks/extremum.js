// Question 5 "Høyeste / laveste verdi": turning points and the largest/smallest value of f on the
// domain (or the default range 0 to 10).
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { pointOnGraph } from '../../lib/commands.js';
import { ggbNumber } from '../../lib/format.js';
import { extremumSentence } from '../../lib/sentences.js';
import { classifyExtremes } from '../../lib/extremes.js';
import {
  runFunctionQuestion, viewFunctions, answerRange, pointLabel, turnsOf, drawTurn,
} from './shared.js';

registerQuestion({
  id: 'ekstrem',
  n: 5,
  title: 'Høyeste / laveste verdi',
  example: 'Toppunkt, bunnpunkt, størst mulig volum',
  create(body, env) {
    return {
      run: () => runFunctionQuestion(env, 'ekstrem', {
        act({ name, fn, d, created }) {
          const { lo: a, hi: b, isDefault } = fn.domain;
          // The turning points, found by HexGebra (shared.turnsOf) and drawn by GeoGebra with
          // Ekstremalpunkt. Without a range from the task, also those outside 0..10.
          const found = turnsOf(name, a, b, { outside: isDefault });
          const turning = found.inside.map((p) => ({ ...drawTurn(name, p.x, created), kind: p.kind }));
          // f(a) or f(b) is undefined when an existing function is narrower than [a, b]: classifyExtremes then reports no end.
          const fa = ggb.value(`${name}(${ggbNumber(a)})`);
          const fb = ggb.value(`${name}(${ggbNumber(b)})`);
          const result = classifyExtremes({ turning, a, fa, b, fb });
          // Without a range from the task, 0 and 10 are not ends of anything: no end values, and the
          // turning points outside 0..10 are looked for too, drawn and named (flat points deleted).
          if (!isDefault) {
            for (const e of [result.maxAtEnd, result.minAtEnd]) {
              if (!e) continue;
              const label = pointLabel();
              ggb.cmd(pointOnGraph(label, name, ggbNumber(e.x))); // symbolic (a, f(a)), so it follows f
              created.push(label);
            }
          }
          const outside = found.outside.map((p) => ({ ...drawTurn(name, p.x, created), kind: p.kind }));
          const view = isDefault ? answerRange([...turning, ...outside].map((p) => p.x), a, b) : { lo: a, hi: b };
          viewFunctions([name], view.lo, view.hi);
          env.record({ result, outside });
          const note = !isDefault && !(Number.isFinite(fa) && Number.isFinite(fb))
            ? 'Funksjonen er ikke definert i hele intervallet, så endepunktene er ikke tatt med.' : '';
          return { note, sentence: extremumSentence({ name, result, a, b, d, X: fn.X, Y: fn.Y, defaultRange: isDefault, outside }) };
        },
      }),
    };
  },
});
