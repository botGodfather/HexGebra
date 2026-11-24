// Questions 5 "Gjennomsnittlig vekstfart" and 6 "Momentan vekstfart".
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { pair, symbolBar, numberField } from '../ui.js';
import { averageRateSentence, instantRateSentence } from '../../lib/sentences.js';
import { averageRate } from '../../lib/rates.js';
import { pointOnGraph } from '../../lib/commands.js';
import { echoValue } from '../../lib/format.js';
import {
  runFunctionQuestion, viewFunctions, freeLabel, freeIndexed, notDefinedAt,
} from './graph.js';

registerQuestion({
  id: 'snittvekst',
  n: 5,
  title: 'Gjennomsnittlig vekstfart',
  example: 'Hvor mye steg den i gjennomsnitt per uke?',
  create(body, env) {
    const x1Field = numberField(`${env.prefix}-x1`, 'fra x =', undefined, { math: true, key: 'x1' });
    const x2Field = numberField(`${env.prefix}-x2`, 'til x =', undefined, { math: true, key: 'x2' });
    body.append(pair(x1Field, x2Field), symbolBar(x1Field.input));
    const q = {
      lastRate: null,
      run: () => runFunctionQuestion(env, 'snittvekst', {
        prepare() {
          const { value: x1, shown: s1 } = x1Field.readEcho();
          const { value: x2, shown: s2 } = x2Field.readEcho();
          if (!Number.isFinite(x1) || !Number.isFinite(x2)) {
            env.err.show('Skriv inn begge x-verdiene for vekstfarten («fra x =» og «til x =») som tall.');
            return false;
          }
          if (x1 === x2) { env.err.show('«fra x =» og «til x =» må være to forskjellige tall.'); return false; }
          return { x1, x2, s1, s2 };
        },
        act({ name, fn, p: { x1, x2, s1, s2 }, d, created }) {
          const y1 = ggb.value(`${name}(${x1})`);
          const y2 = ggb.value(`${name}(${x2})`);
          const bad = [[s1, y1], [s2, y2]].find(([, y]) => !Number.isFinite(y));
          viewFunctions([name], fn.domain.lo, fn.domain.hi, { extraXs: bad ? [] : [x1, x2] });
          q.lastRate = null;
          if (bad) return { note: notDefinedAt(bad[0]) };
          const v = averageRate(x1, y1, x2, y2);
          if (!Number.isFinite(v)) return false;
          // Symbolic points (x, f(x)), so they follow f, and the line through them.
          const [p1, p2] = freeIndexed('P', 2);
          ggb.cmd(pointOnGraph(p1, name, x1));
          ggb.cmd(pointOnGraph(p2, name, x2));
          const line = freeLabel('s');
          ggb.cmd(`${line}=Line(${p1}, ${p2})`);
          created.push(p1, p2, line);
          q.lastRate = v;
          return { sentence: averageRateSentence({ x1: s1, x2: s2, v, d, Y: fn.Y }) };
        },
      }),
    };
    return q;
  },
});

const KINK_H = 1e-6;

// True if the left and right difference quotients at x0 differ (a kink such as abs(x) at 0), where
// GeoGebra's derivative still gives a number. A side where f is undefined (an end of the domain) is
// not compared.
function hasKink(name, x0, y0) {
  if (!Number.isFinite(y0)) return false;
  const yl = ggb.value(`${name}(${x0 - KINK_H})`);
  const yr = ggb.value(`${name}(${x0 + KINK_H})`);
  if (!Number.isFinite(yl) || !Number.isFinite(yr)) return false;
  const left = (y0 - yl) / KINK_H;
  const right = (yr - y0) / KINK_H;
  return Math.abs(left - right) > 1e-3 * Math.max(1, Math.abs(left), Math.abs(right));
}

registerQuestion({
  id: 'momentan',
  n: 6,
  title: 'Momentan vekstfart',
  example: 'Hvor fort steg den akkurat da x = 22?',
  create(body, env) {
    const xField = numberField(`${env.prefix}-x0`, 'x =', undefined, { math: true, key: 'x0' });
    xField.el.append(symbolBar(xField.input));
    body.append(xField.el);
    const q = {
      lastRate: null,
      lastTangent: null,
      run: () => runFunctionQuestion(env, 'momentan', {
        prepare() {
          const { value: x0, shown } = xField.readEcho();
          if (!Number.isFinite(x0)) { env.err.show('Skriv inn x-verdien som et tall.'); return false; }
          return { x0, shown };
        },
        act({ name, fn, p: { x0, shown }, d, created }) {
          q.lastRate = null;
          q.lastTangent = null;
          const y0 = ggb.value(`${name}(${x0})`);
          const v = ggb.value(`${name}'(${x0})`);
          const kink = hasKink(name, x0, y0);
          const ok = Number.isFinite(y0) && Number.isFinite(v) && !kink;
          viewFunctions([name], fn.domain.lo, fn.domain.hi, { extraXs: Number.isFinite(y0) ? [x0] : [] });
          if (!Number.isFinite(y0)) return { note: notDefinedAt(shown) };
          if (!ok) return { note: `Funksjonen har ingen bestemt momentan vekstfart i x = ${echoValue(shown)}.` };
          const point = freeLabel('T');
          ggb.cmd(pointOnGraph(point, name, x0));
          const tangent = freeLabel('t');
          ggb.cmd(`${tangent}=Tangent(${x0}, ${name})`);
          created.push(point, tangent);
          if (!ggb.exists(tangent) || !ggb.getApplet().isDefined(tangent)) return false;
          q.lastRate = v;
          q.lastTangent = tangent;
          return { sentence: instantRateSentence({ x0: shown, v, d, Y: fn.Y }) };
        },
      }),
    };
    return q;
  },
});
