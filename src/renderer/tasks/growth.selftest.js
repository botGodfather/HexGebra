// Selftest cases for the "Vekstfaktor / prosent" form.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createGrowthForm } from './growth.js';

async function setup() {
  await ggb.whenReady();
  ggb.newConstruction();
  ggb.setRounding(2);
  runTracker.reset();
  const host = document.createElement('div');
  document.body.append(host);
  const form = createGrowthForm(host, 'vekst');
  const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
  const text = (section) => host.querySelector(`[data-section="${section}"] .sentences`).textContent;
  const error = (section) => host.querySelector(`[data-section="${section}"] .error-line`).textContent;
  return { host, form, set, text, error, done: () => host.remove() };
}

registerCases('growth', [
  {
    name: 'growth value after',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      ggb.setRounding(2);
      runTracker.reset();
      const host = document.createElement('div');
      document.body.append(host);
      try {
        const form = createGrowthForm(host, 'vekst');
        const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
        set('start', '300'); set('factor', '1,04'); set('n', '5');
        if (!(await form.runValue())) throw new Error('run failed');
        const text = host.querySelector('[data-section="value"] .sentences').textContent;
        if (!text.includes('Etter 5 perioder er verdien 300 · 1,04^5 = 365.')) throw new Error('sentence: ' + text);
      } finally { host.remove(); }
    },
  },
  {
    name: 'growth factor 2,5 % is 1,025, not 1,03 (C1)',
    async run() {
      const t = await setup();
      try {
        t.set('pct', '2,5');
        if (!(await t.form.runFactor())) throw new Error('factor failed');
        if (!t.text('factor').includes('En økning på 2,5 % gir vekstfaktoren 1 + 2,5/100 = 1,025.')) throw new Error('sentence: ' + t.text('factor'));
        if (t.host.querySelector('[data-field="factor"]').value !== '1,025') throw new Error('factor field not filled exactly');
        t.set('start', '300'); t.set('n', '5');
        if (!(await t.form.runValue())) throw new Error('value failed');
        if (!t.text('value').includes('Etter 5 perioder er verdien 300 · 1,025^5 = 339,42.')) throw new Error('sentence: ' + t.text('value'));
      } finally { t.done(); }
    },
  },
  {
    name: 'growth graph: parenthesised, factor <= 0 rejected (M5)',
    async run() {
      const t = await setup();
      try {
        t.set('start', '-300'); t.set('factor', '0,85'); t.set('n', '10');
        t.host.querySelector('[data-field="draw"]').checked = true;
        if (!(await t.form.runValue())) throw new Error('draw failed: ' + t.error('value'));
        if (Math.abs(ggb.value('f(1)') - -255) > 1e-9) throw new Error('f(1) = ' + ggb.value('f(1)'));
        const before = ggb.getBase64();
        t.set('factor', '-1,04');
        if (await t.form.runValue()) throw new Error('negative factor accepted');
        if (t.error('value') !== 'Vekstfaktoren må være større enn 0.') throw new Error('message: ' + t.error('value'));
        if (ggb.getBase64() !== before) throw new Error('construction changed');
      } finally { t.done(); }
    },
  },
  {
    name: 'growth context (I12)',
    async run() {
      const t = await setup();
      try {
        t.set('X', 'antall år etter 2020'); t.set('Y', 'verdien på kontoen');
        t.set('start', '300'); t.set('factor', '1,04'); t.set('n', '5');
        if (!(await t.form.runValue())) throw new Error('value failed');
        if (!t.text('value').includes('Når antall år etter 2020 er 5, er verdien på kontoen 300 · 1,04^5 = 365.')) throw new Error('sentence: ' + t.text('value'));
        t.set('from', '200'); t.set('to', '250');
        if (!(await t.form.runChange())) throw new Error('change failed');
        if (!t.text('change').includes('Endringen i verdien på kontoen fra 200 til 250 er 50.')) throw new Error('sentence: ' + t.text('change'));
      } finally { t.done(); }
    },
  },
  {
    name: 'growth graph with a custom name and axis labels (items 1, 4)',
    async run() {
      const t = await setup();
      try {
        t.set('X', 'år'); t.set('Y', 'kroner');
        t.set('start', '300'); t.set('factor', '1,04'); t.set('n', '5'); t.set('name', 'V');
        t.host.querySelector('[data-field="draw"]').checked = true;
        if (!(await t.form.runValue())) throw new Error('draw failed: ' + t.error('value'));
        if (!ggb.isFunction('V') || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
        const ax = ggb.getAxisLabels();
        if (ax.x !== 'år' || ax.y !== 'kroner') throw new Error('labels: ' + JSON.stringify(ax));
        t.set('name', 'sin');
        if (await t.form.runValue()) throw new Error('name sin accepted');
        if (t.error('value') !== 'Ugyldig navn. Bruk f.eks. K eller K_1.') throw new Error('message: ' + t.error('value'));
      } finally { t.done(); }
    },
  },
]);
