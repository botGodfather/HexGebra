// Question 9 "Funksjon fra to punkter": the linear function y = ax + b and/or the exponential function
// y = a · b^x through two points, with the points drawn. Section 1 gives only the function name and
// the axis names. "Begge" makes two functions; the second gets the next free name.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import {
  h, numberField, pair, symbolBar, safeRun, applyAxisLabels,
} from '../ui.js';
import { getDecimals } from '../settings.js';
import { nextFunctionName, ggbNumber } from '../../lib/format.js';
import { defineFunction, growthFunction } from '../../lib/commands.js';
import { linearFromPoints, exponentialFromPoints } from '../../lib/twoPoints.js';
import { linearPointsSentence, exponentialPointsSentence } from '../../lib/sentences.js';
import {
  ownFunctionName, newFunctionName, viewFunctions, pointLabels, FN_ID,
} from './shared.js';

export const ID = 'topunkt';
// The second function of "Begge" is owned under its own id.
export const ID_2 = 'topunkt-2';
export const POINTS_MISSING = 'Skriv inn x og y for begge punktene som tall.';
const MODELS = [['lineær', 'Lineær (y = ax + b)'], ['eksponentiell', 'Eksponentiell (y = a · bˣ)'], ['begge', 'Begge']];

registerQuestion({
  id: ID,
  n: 10,
  title: 'Funksjon fra to punkter',
  example: 'Fra 290 000 til 340 000 på 8 måneder',
  section1: 'names',
  owners: { [ID]: 'funksjonen fra to punkter (spørsmål 10)', [ID_2]: 'funksjonen fra to punkter (spørsmål 10)' },
  create(body, env) {
    const p = env.prefix;
    const fields = [
      numberField(`${p}-x1`, 'Punkt 1: x =', undefined, { math: true, key: 'p1x' }),
      numberField(`${p}-y1`, 'y =', undefined, { math: true, key: 'p1y' }),
      numberField(`${p}-x2`, 'Punkt 2: x =', undefined, { math: true, key: 'p2x' }),
      numberField(`${p}-y2`, 'y =', undefined, { math: true, key: 'p2y' }),
    ];
    const model = h('select', { id: `${p}-model` });
    model.dataset.field = 'tpmodel';
    for (const [v, t] of MODELS) model.add(new Option(t, v));
    body.append(pair(fields[0], fields[1]), pair(fields[2], fields[3]), symbolBar(fields[0].input),
      h('div', { className: 'field' }, h('label', { htmlFor: model.id, textContent: 'Modell' }), model));

    return {
      async run() {
        const err = env.err;
        const vals = fields.map((f) => f.readEcho());
        if (vals.some((v) => !Number.isFinite(v.value))) { err.show(POINTS_MISSING); return false; }
        const [x1, y1, x2, y2] = vals.map((v) => v.value);
        const shown = vals.map((v) => v.shown);
        const kinds = model.value === 'begge' ? ['lineær', 'eksponentiell'] : [model.value];
        const made = {};
        for (const k of kinds) {
          const r = k === 'lineær' ? linearFromPoints(x1, y1, x2, y2) : exponentialFromPoints(x1, y1, x2, y2);
          if (r.error) { err.show(r.error); return false; }
          made[k] = r;
        }
        const { X, Y } = env.fn.names();
        const wanted = newFunctionName(err, ID, { read: () => ({ kind: 'new' }) }, env.fn.nameField);
        if (wanted === false) return false;
        const d = getDecimals();
        const expr = (k) => (k === 'lineær'
          ? `${ggbNumber(made[k].a)}*x+(${ggbNumber(made[k].b)})`
          : growthFunction(ggbNumber(made[k].a), ggbNumber(made[k].b)));

        let names = null;
        const ok = await safeRun(err, () => {
          runTracker.begin(ID);
          applyAxisLabels(FN_ID, { X, Y });
          const failures = ggb.cmdFailureCount();
          const first = ownFunctionName(ID, wanted);
          if (ggb.cmdFailureCount() !== failures) return false;
          ggb.cmd(defineFunction(first, expr(kinds[0])));
          runTracker.setOwnedFunction(ID, first);
          const out = [first];
          let second = runTracker.ownedFunction(ID_2);
          if (kinds.length === 2) {
            if (!second || second === first) second = nextFunctionName(ggb.allNames());
            ggb.cmd(defineFunction(second, expr(kinds[1])));
            runTracker.setOwnedFunction(ID_2, second);
            out.push(second);
          } else if (second && second !== first) {
            // One model now: the second function of an earlier "Begge" is not needed any more.
            ggb.del(second);
          }
          if (ggb.cmdFailureCount() !== failures || out.some((n) => !ggb.isFunction(n))) return false;
          const pts = pointLabels(2);
          ggb.cmd(`${pts[0]}=(${ggbNumber(x1)}, ${ggbNumber(y1)})`);
          ggb.cmd(`${pts[1]}=(${ggbNumber(x2)}, ${ggbNumber(y2)})`);
          runTracker.record(ID, pts.filter(ggb.exists));
          if (ggb.cmdFailureCount() !== failures) return false;
          viewFunctions(out, Math.min(x1, x2), Math.max(x1, x2), { extraYs: [y1, y2] });
          names = out;
          return true;
        });
        if (!ok) return false;
        env.record({ functions: names });
        const pts = { x1: shown[0], y1: shown[1], x2: shown[2], y2: shown[3], d, X, Y };
        const sentences = kinds.map((k, i) => (k === 'lineær'
          ? linearPointsSentence({ ...pts, ...made[k], name: names[i] })
          : exponentialPointsSentence({ ...pts, ...made[k], name: names[i] })));
        env.show(sentences.length === 1 ? sentences[0] : {
          mains: sentences.map((s) => s.main),
          examples: sentences.flatMap((s) => s.examples),
        }, names);
        return true;
      },
    };
  },
});
