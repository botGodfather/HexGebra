// Question 8 "Når er to grafer like?": intersection points of f (section 1) and g on the domain (or
// the default range 0 to 10).
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { functionCombo, functionNameField } from '../ui.js';
import { intersectionSentence } from '../../lib/sentences.js';
import {
  runFunctionQuestion, resolveFunction, newFunctionName, viewFunctions, answerRange, crossingsOf, drawCrossing,
} from './shared.js';

export const G_ID = 'skjaering-g';

registerQuestion({
  id: 'skjaering',
  n: 9,
  title: 'Når er to grafer like?',
  example: 'Når koster de to abonnementene like mye?',
  owners: { [G_ID]: 'g i spørsmål 9' },
  create(body, env) {
    const gCombo = functionCombo(`${env.prefix}-g`, 'g(x) =', 'Skriv den andre funksjonen, eller et tall som 100.');
    gCombo.input.dataset.field = 'g';
    const gName = functionNameField(`${env.prefix}-gname`, 'Navn på funksjonen', 'gname');
    body.append(gCombo.el, gName.el);
    return {
      run: () => runFunctionQuestion(env, 'skjaering', {
        prepare(fn, fWanted) {
          if (gCombo.isEmpty()) { env.err.show('Skriv inn den andre funksjonen i «g(x) =».'); return false; }
          const gWanted = newFunctionName(env.err, G_ID, gCombo, gName);
          if (gWanted === false) return false;
          if (fWanted && fWanted === gWanted) { env.err.show(`Navnet ${gWanted} er allerede i bruk.`); return false; }
          return { gWanted };
        },
        act({ name: f, fn, p: { gWanted }, d, created, failures }) {
          const { a, b, lo, hi, isDefault } = fn.domain;
          const g = resolveFunction(G_ID, gCombo, a, b, gWanted);
          if (ggb.cmdFailureCount() !== failures) return false;
          // HexGebra finds the intersections (shared.crossingsOf), GeoGebra draws them with Skjæring.
          // Without a range from the task, intersections outside 0..10 are looked for too.
          const found = crossingsOf(f, g, lo, hi, { outside: isDefault });
          const points = found.inside.map((x) => drawCrossing(f, g, x, created));
          const outside = found.outside.map((x) => drawCrossing(f, g, x, created));
          const view = isDefault ? answerRange([...points, ...outside].map((p) => p.x), lo, hi) : { lo, hi };
          viewFunctions([f, g], view.lo, view.hi);
          env.record({ points, outside });
          return {
            names: [f, g],
            sentence: intersectionSentence({ f, g, points, outside, a: lo, b: hi, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }),
          };
        },
      }),
    };
  },
});
