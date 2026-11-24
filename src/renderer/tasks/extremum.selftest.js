// Selftests for question 5 "Høyeste / laveste verdi".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel } from '../selftestPanel.js';

registerCases('extremum', [
  {
    name: 'top point',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '-0,5x^2 + 12x + 20', a: '0', b: '24' }))) throw new Error('run failed');
      if (!t.texts()[0].startsWith('Toppunktet er (12, 92).')) throw new Error('sentence: ' + t.texts()[0]);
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
    name: 'endpoint max, end point E is symbolic (T-b)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '2x+1', a: '0', b: '5' }))) throw new Error('run failed');
      if (!t.texts().some((s) => s.includes('Den største verdien i intervallet er f(5) = 11, ved slutten av intervallet.'))) throw new Error('sentences: ' + JSON.stringify(t.texts()));
      const defs = ['E', 'E_1'].filter(ggb.exists).map((l) => ggb.getApplet().getDefinitionString(l));
      if (defs.length !== 2 || !defs.every((s) => /f\((0|5)\)/.test(s))) throw new Error('definitions: ' + JSON.stringify(defs));
    }),
  },
  {
    name: 'default range 0 to 10 when the domain is empty',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: '(x-5)^2 + 1' }))) throw new Error('run failed: ' + t.error());
      const s = t.sentence();
      if (!s.startsWith('For x fra 0 til 10 er bunnpunktet (5, 1).') || !s.includes('Den største verdien for x fra 0 til 10 er')) throw new Error('sentence: ' + s);
    }),
  },
  {
    name: 'default range: a turning point outside 0 to 10 is named in the note (review 3)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ekstrem', { fn: 'x^3 - 3x' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().startsWith('For x fra 0 til 10 er bunnpunktet (1, -2).')) throw new Error('sentence: ' + t.sentence());
      const want = 'Oppgaven ga ingen start og slutt, så jeg har bare sett på x fra 0 til 10. Det kan finnes flere svar utenfor. Det finnes også et toppunkt utenfor 0–10: (-1, 2).';
      if (t.error() !== want) throw new Error('note: ' + t.error());
      if (ggb.getApplet().getAllObjectNames('point').some((n) => Math.abs(ggb.xy(n).x + 1) < 1e-6)) throw new Error('search point left');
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
