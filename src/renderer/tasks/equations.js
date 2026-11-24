// Question 14 "To ukjente (likningssett)": two linear equations in x and y as lines l_1, l_2 in
// GeoGebra, and their intersection point.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { h, safeRun, markMath, symbolBar, field, showView } from '../ui.js';
import { getDecimals } from '../settings.js';
import { parseEquation, equationLabels } from '../../lib/equations.js';
import { pointViewBox } from '../../lib/commands.js';
import { equationSystemSentence } from '../../lib/sentences.js';
import { freeLabel } from './graph.js';

export const NO_UNIQUE = 'Likningene har ingen entydig løsning.';
const NOT_A_LINE = (n) => `Likning ${n} er ikke en rett linje. Bruk bare x og y uten potenser, f.eks. 2x + 2y = 1496.`;

function textInput(id, key, placeholder, math) {
  const i = h('input', { id, type: 'text', autocomplete: 'off', spellcheck: false, placeholder });
  i.dataset.field = key;
  return math ? markMath(i) : i;
}

registerQuestion({
  id: 'likningssett',
  n: 14,
  title: 'To ukjente (likningssett)',
  example: '2 T-skjorter og 2 bukser koster 1496 kr …',
  section1: 'off',
  create(body, env) {
    const p = env.prefix;
    const eq1 = textInput(`${p}-eq1`, 'eq1', 'f.eks. 2x + 2y = 1496', true);
    const eq2 = textInput(`${p}-eq2`, 'eq2', 'f.eks. x + 3y = 1250', true);
    const xName = textInput(`${p}-xname`, 'xname', 'f.eks. prisen på en T-skjorte', false);
    const yName = textInput(`${p}-yname`, 'yname', 'f.eks. prisen på en bukse', false);
    const f1 = field('Likning 1', eq1);
    const f2 = field('Likning 2', eq2);
    f2.append(symbolBar(eq1));
    body.append(f1, f2, field('Hva er x?', xName), field('Hva er y?', yName));

    const q = {
      lastSolution: null,
      async run() {
        q.lastSolution = null;
        const parsed = [parseEquation(eq1.value, 1), parseEquation(eq2.value, 2)];
        const bad = parsed.find((r) => r.error);
        if (bad) { env.err.show(bad.error); return false; }
        const d = getDecimals();
        let out = null;
        let message = null;
        const ok = await safeRun(env.err, () => {
          runTracker.begin('likningssett');
          const failures = ggb.cmdFailureCount();
          const labels = equationLabels(ggb.allNames());
          parsed.forEach((r, i) => ggb.cmd(`${labels[i]}: ${r.eq}`));
          runTracker.record('likningssett', labels.filter(ggb.exists));
          if (ggb.cmdFailureCount() !== failures) return false;
          const notLine = labels.findIndex((l) => ggb.getApplet().getObjectType(l) !== 'line');
          if (notLine >= 0) { message = NOT_A_LINE(notLine + 1); return false; }
          const point = freeLabel('S');
          const got = ggb.cmdLabels(`${point}=Intersect(${labels[0]}, ${labels[1]})`);
          if (ggb.cmdFailureCount() !== failures) return false;
          const s = ggb.xy(got[0] || point);
          // Parallel or identical lines give an undefined point.
          if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) { message = NO_UNIQUE; return false; }
          runTracker.record('likningssett', got);
          showView(pointViewBox(s.x, s.y));
          out = s;
          return true;
        });
        if (!ok) {
          // A refused or unsolvable system is put back like any failed run, with its own message.
          if (message) env.err.show(message);
          return false;
        }
        q.lastSolution = out;
        const xn = xName.value.trim();
        const yn = yName.value.trim();
        env.show(equationSystemSentence({ x: out.x, y: out.y, d, xName: xn, yName: yn }));
        return true;
      },
    };
    return q;
  },
});
