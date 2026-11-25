// Selftests for question 13 "Vekstfaktor og prosent". One click runs every section with input.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel } from '../selftestPanel.js';

registerCases('growth', [
  {
    name: 'growth value after',
    run: () => withPanel(async (t) => {
      if (!(await t.run('vekst', { start: '300', factor: '1,04', n: '5' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('Etter 5 perioder er verdien 300 · 1,04^5 = 365.')) throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'growth factor 2,5 % is 1,025, not 1,03, and feeds the value (C1)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('vekst', { pct: '2,5' }))) throw new Error('factor failed: ' + t.error());
      if (!t.sentence().endsWith('En økning på 2,5 % gir vekstfaktoren 1 + 2,5/100 = 1,025.')) throw new Error('sentence: ' + t.sentence());
      if (t.field('factor').value !== '1,025') throw new Error('factor field not filled exactly');
      t.fill({ start: '300', n: '5' });
      if (!(await t.click())) throw new Error('value failed: ' + t.error());
      const [r0, r1] = t.texts();
      if (r0 !== 'En økning på 2,5 % gir vekstfaktoren 1 + 2,5/100 = 1,025.' || !r1.endsWith('Etter 5 perioder er verdien 300 · 1,025^5 = 339,42.')) {
        throw new Error('rows: ' + JSON.stringify(t.texts()));
      }
      // Review 7: each section's answer has its own Kopier button.
      const rows = t.host.querySelectorAll('.panel .sentences .sentence');
      if (rows.length < 4 || t.host.querySelectorAll('.panel .sentences .sentence .copy').length !== rows.length) throw new Error('copy buttons');
      // A factor the student typed is never overwritten by section 1.
      t.set('factor', '1,1');
      if (!(await t.click())) throw new Error('third run failed: ' + t.error());
      if (t.field('factor').value !== '1,1' || !t.sentences().includes('300 · 1,1^5')) throw new Error('typed factor overwritten: ' + t.sentences());
    }),
  },
  {
    name: 'growth graph: parenthesised, factor <= 0 rejected (M5)',
    run: () => withPanel(async (t) => {
      t.pick('vekst');
      t.field('draw').checked = true;
      if (!(await t.run('vekst', { start: '-300', factor: '0,85', n: '10' }))) throw new Error('draw failed: ' + t.error());
      if (Math.abs(ggb.value('f(1)') - -255) > 1e-9) throw new Error('f(1) = ' + ggb.value('f(1)'));
      const before = ggb.getBase64();
      t.set('factor', '-1,04');
      if (await t.click()) throw new Error('negative factor accepted');
      if (t.error() !== 'Vekstfaktoren må være større enn 0.') throw new Error('message: ' + t.error());
      if (ggb.getBase64() !== before) throw new Error('construction changed');
    }),
  },
  {
    name: 'growth context, two sections in one click (I12)',
    run: () => withPanel(async (t) => {
      const ok = await t.run('vekst', { vX: 'antall år etter 2020', vY: 'verdien på kontoen', start: '300', factor: '1,04', n: '5', from: '200', to: '250' });
      if (!ok) throw new Error('run failed: ' + t.error());
      const rows = t.texts();
      if (!rows[0].endsWith('Når antall år etter 2020 er 5, er verdien på kontoen 300 · 1,04^5 = 365.')) throw new Error('rows: ' + JSON.stringify(rows));
      if (!rows[1].includes('Endringen i verdien på kontoen fra 200 til 250 er 50.')) throw new Error('rows: ' + JSON.stringify(rows));
      // More formulations follow, with the calculation and a short answer.
      if (!rows.includes('Utregning: (250 − 200)/200 · 100 % = 25 %.') || !rows.includes('Svar: Verdien på kontoen blir 365.')) throw new Error('examples: ' + JSON.stringify(rows));
    }),
  },
  {
    name: 'growth: nothing filled in is explained',
    run: () => withPanel(async (t) => {
      if (await t.run('vekst')) throw new Error('empty run accepted');
      if (t.error() !== 'Fyll ut minst én av de tre delene.') throw new Error('message: ' + t.error());
    }),
  },
  {
    name: 'growth graph with a custom name and axis labels (items 1, 4)',
    run: () => withPanel(async (t) => {
      t.pick('vekst');
      t.field('draw').checked = true;
      if (!(await t.run('vekst', { vX: 'år', vY: 'kroner', start: '300', factor: '1,04', n: '5', vname: 'V' }))) throw new Error('draw failed: ' + t.error());
      if (!ggb.isFunction('V') || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
      const ax = ggb.getAxisLabels();
      if (ax.x !== 'år' || ax.y !== 'kroner') throw new Error('labels: ' + JSON.stringify(ax));
      t.set('vname', 'sin');
      if (await t.click()) throw new Error('name sin accepted');
      if (t.error() !== 'Ugyldig navn. Bruk f.eks. K eller K_1.') throw new Error('message: ' + t.error());
    }),
  },
]);
