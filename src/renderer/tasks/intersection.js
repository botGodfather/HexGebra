// Question 7 "Når er to grafer like?": intersection points of f (section 1) and g on the domain (or
// the default range 0 to 10).
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { functionCombo, functionNameField } from '../ui.js';
import { intersect } from '../../lib/commands.js';
import { intersectionSentence } from '../../lib/sentences.js';
import { runFunctionQuestion, resolveFunction, newFunctionName, viewFunctions, searchOutside } from './graph.js';

export const G_ID = 'skjaering-g';

registerQuestion({
  id: 'skjaering',
  n: 7,
  title: 'Når er to grafer like?',
  example: 'Når koster de to abonnementene like mye?',
  create(body, env) {
    const gCombo = functionCombo(`${env.prefix}-g`, 'g(x) =', 'Skriv den andre funksjonen, eller et tall som 100.');
    gCombo.input.dataset.field = 'g';
    const gName = functionNameField(`${env.prefix}-gname`, 'Navn på funksjonen', 'gname');
    body.append(gCombo.el, gName.el);
    const q = {
      lastPoints: null,
      lastOutside: null,
      run: () => runFunctionQuestion(env, 'skjaering', {
        interval: true,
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
          viewFunctions([f, g], lo, hi);
          const points = [];
          for (const l of ggb.cmdLabels(intersect(f, g, lo, hi))) {
            const p = ggb.xy(l);
            if (Number.isFinite(p.x) && Number.isFinite(p.y)) { points.push(p); created.push(l); } else ggb.del(l);
          }
          points.sort((p, r) => p.x - r.x);
          q.lastPoints = points;
          const outside = isDefault ? searchOutside((u, v) => intersect(f, g, u, v), lo, hi) : [];
          q.lastOutside = outside;
          return {
            names: [f, g],
            sentence: intersectionSentence({ f, g, points, outside, a: lo, b: hi, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }),
          };
        },
      }),
    };
    return q;
  },
});
