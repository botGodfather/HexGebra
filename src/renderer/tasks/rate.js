// Questions 5 "Gjennomsnittlig vekstfart" and 6 "Momentan vekstfart".
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { pair, symbolBar, numberField } from '../ui.js';
import { averageRateSentence, instantRateSentence } from '../../lib/sentences.js';
import { averageRate } from '../../lib/rates.js';
import { pointOnGraph } from '../../lib/commands.js';
import { formatExact } from '../../lib/format.js';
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
          const x1 = x1Field.read();
          const x2 = x2Field.read();
          if (!Number.isFinite(x1) || !Number.isFinite(x2)) {
            env.err.show('Skriv inn begge x-verdiene for vekstfarten («fra x =» og «til x =») som tall.');
            return false;
          }
          if (x1 === x2) { env.err.show('«fra x =» og «til x =» må være to forskjellige tall.'); return false; }
          return { x1, x2 };
        },
        act({ name, fn, p: { x1, x2 }, d, created }) {
          const y1 = ggb.value(`${name}(${x1})`);
          const y2 = ggb.value(`${name}(${x2})`);
          const bad = [[x1, y1], [x2, y2]].find(([, y]) => !Number.isFinite(y));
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
          return { sentence: averageRateSentence({ x1, x2, v, d, Y: fn.Y }) };
        },
      }),
    };
    return q;
  },
});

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
          const x0 = xField.read();
          if (!Number.isFinite(x0)) { env.err.show('Skriv inn x-verdien som et tall.'); return false; }
          return { x0 };
        },
        act({ name, fn, p: { x0 }, d, created }) {
          q.lastRate = null;
          q.lastTangent = null;
          const y0 = ggb.value(`${name}(${x0})`);
          const v = ggb.value(`${name}'(${x0})`);
          const ok = Number.isFinite(y0) && Number.isFinite(v);
          viewFunctions([name], fn.domain.lo, fn.domain.hi, { extraXs: ok ? [x0] : [] });
          if (!Number.isFinite(y0)) return { note: notDefinedAt(x0) };
          if (!Number.isFinite(v)) return { note: `Funksjonen har ingen bestemt vekstfart når x = ${formatExact(x0)}.` };
          const point = freeLabel('T');
          ggb.cmd(pointOnGraph(point, name, x0));
          const tangent = freeLabel('t');
          ggb.cmd(`${tangent}=Tangent(${x0}, ${name})`);
          created.push(point, tangent);
          if (!ggb.exists(tangent) || !ggb.getApplet().isDefined(tangent)) return false;
          q.lastRate = v;
          q.lastTangent = tangent;
          return { sentence: instantRateSentence({ x0, v, d, Y: fn.Y }) };
        },
      }),
    };
    return q;
  },
});
