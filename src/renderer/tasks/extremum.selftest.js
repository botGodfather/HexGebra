// Selftests for question 5 "Høyeste / laveste verdi".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, viewBoxNow } from '../selftestPanel.js';

registerCases('extremum', [
  {
    name: 'top point',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '-0,5x^2 + 12x + 20', a: '0', b: '24' }))) throw new Error('run failed');
      if (!t.texts()[0].includes('Toppunktet er (12, 92).')) throw new Error('sentence: ' + t.texts()[0]);
    }),
  },
  {
    name: 'vertex at interval start is a max, not a min',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '-x^2', a: '0', b: '10' }))) throw new Error('run failed');
      const all = t.texts();
      if (all.some((s) => s.includes('Bunnpunktet'))) throw new Error('bogus Bunnpunktet: ' + JSON.stringify(all));
      if (!all.some((s) => s.includes('Den største verdien i intervallet er f(0) = 0, ved starten av intervallet.'))) throw new Error('sentences: ' + JSON.stringify(all));
    }),
  },
  {
    name: 'endpoint max, the end points A and B are symbolic (T-b)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '2x+1', a: '0', b: '5' }))) throw new Error('run failed');
      if (!t.texts().some((s) => s.includes('Den største verdien i intervallet er f(5) = 11, ved slutten av intervallet.'))) throw new Error('sentences: ' + JSON.stringify(t.texts()));
      const points = Array.from(ggb.getApplet().getAllObjectNames('point'));
      if (JSON.stringify(points.sort()) !== '["A","B"]') throw new Error('points: ' + points);
      const defs = points.map((l) => ggb.getApplet().getDefinitionString(l));
      if (defs.length !== 2 || !defs.every((s) => /f\((0|5)\)/.test(s))) throw new Error('definitions: ' + JSON.stringify(defs));
    }),
  },
  {
    name: 'no range from the task: only the turning points, no end values and no 0 to 10 (tilbakemelding 6)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '(x-5)^2 + 1' }))) throw new Error('run failed: ' + t.error());
      const s = t.sentence();
      if (!s.includes('«Ekstremalpunkt»') || !s.endsWith('Bunnpunktet er (5, 1).') || /0 til 10|største verdien/.test(s)) throw new Error('sentence: ' + s);
      if (t.errorShown()) throw new Error('note: ' + t.error());
      // Only the turning point is drawn, no end points at 0 and 10.
      if (ggb.getApplet().getAllObjectNames('point').length !== 1) throw new Error('points: ' + ggb.allNames());
    }),
  },
  {
    name: 'no range from the task: a turning point outside 0 to 10 is in the answer and drawn (tilbakemelding 6)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: 'x^3 - 3x' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('Toppunktet er (-1, 2). Bunnpunktet er (1, -2).')) throw new Error('sentence: ' + t.sentence());
      if (t.errorShown()) throw new Error('note: ' + t.error());
      const xs = Array.from(ggb.getApplet().getAllObjectNames('point')).map((n) => Math.round(ggb.xy(n).x)).sort((u, v) => u - v);
      if (xs.join() !== '-1,1') throw new Error('points drawn: ' + xs);
      // The picture follows the answers, not 0 to 10 (f(10) = 970 would squash both points flat).
      const v = viewBoxNow();
      if (!(v.xmin < -1 && v.xmin > -5 && v.xmax > 1 && v.xmax < 5 && v.ymax < 20)) throw new Error('view: ' + JSON.stringify(v));
    }),
  },
  {
    name: 'existing function narrower than the range: no NaN (I4)',
    run: () => withPanel(async (t) => {
      if (!ggb.cmd('k(x)=Function(x^2, 0, 10)')) throw new Error('could not define k');
      if (!(await t.run('ekstrem', { fn: 'k', a: '0', b: '20' }))) throw new Error('run failed: ' + t.error());
      if (/NaN|null|undefined/.test(t.texts().join(' '))) throw new Error('sentence: ' + t.texts());
      for (const l of ggb.getApplet().getAllObjectNames('point')) {
        const p = ggb.xy(l);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('undefined point ' + l);
      }
      if (!t.errorShown() || !t.error().includes('ikke definert i hele intervallet')) throw new Error('note: ' + t.error());
    }),
  },
  {
    name: 'custom function name and axis labels (items 1, 4)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '-0,5x^2 + 12x + 20', a: '0', b: '20', name: 'T', X: 'timer', Y: 'grader' }))) throw new Error('run failed: ' + t.error());
      if (!ggb.isFunction('T') || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
      const ax = ggb.getAxisLabels();
      if (ax.x !== 'timer' || ax.y !== 'grader') throw new Error('labels: ' + JSON.stringify(ax));
      if (!t.texts()[0].includes('Den minste verdien i intervallet er T(0) = 20')) throw new Error('sentence: ' + t.texts()[0]);
    }),
  },
]);
