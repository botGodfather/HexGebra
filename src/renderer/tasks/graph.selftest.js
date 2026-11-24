// Selftest cases for the "Funksjon og graf" form. They drive the real form in a detached container.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createGraphForm } from './graph.js';

const F = '-0,5x^2 + 12x + 20';

async function setup(formId) {
  await ggb.whenReady();
  ggb.newConstruction();
  ggb.setRounding(2);
  runTracker.reset();
  return mountForm(formId);
}

function mountForm(formId) {
  const host = document.createElement('div');
  document.body.append(host);
  const form = createGraphForm(host, formId);
  const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
  return { host, form, set, done: () => host.remove() };
}

function near(actual, expected, tol, what) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${what}: expected ${expected}, got ${actual}`);
}

registerCases('graph', [
  {
    name: 'graph basic',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5');
        const ok = await t.form.run();
        if (!ok) throw new Error('run failed');
        near(ggb.value('f(5)'), 67.5, 1e-9, 'f(5)');
        const text = t.host.querySelector('.sentences').textContent;
        if (!text.includes('f(5) = 67,5')) throw new Error('sentence missing f(5) = 67,5: ' + text);
      } finally { t.done(); }
    },
  },
  {
    name: 'solve for',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('k', '80');
        if (!(await t.form.run())) throw new Error('run failed');
        const text = t.host.querySelector('.sentences').textContent;
        if (!text.includes('7,1') || !text.includes('16,9')) throw new Error('sentence: ' + text);
        const xs = t.form.lastXs;
        if (!xs || xs.length !== 2) throw new Error('expected 2 intersections, got ' + JSON.stringify(xs));
        near(xs[0], 12 - Math.sqrt(24), 0.05, 'x1'); near(xs[1], 12 + Math.sqrt(24), 0.05, 'x2');
      } finally { t.done(); }
    },
  },
  {
    name: 'rerun redefines in place',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        if (!(await t.form.run())) throw new Error('first run failed');
        if (!ggb.cmd('P=(2, f(2))')) throw new Error('could not create P');
        t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('rerun failed');
        if (!ggb.exists('P')) throw new Error('P was deleted');
        if (ggb.value('f(3)') !== 9) throw new Error('f(3) = ' + ggb.value('f(3)'));
      } finally { t.done(); }
    },
  },
  {
    name: 'bad input leaves construction unchanged',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        if (!(await t.form.run())) throw new Error('first run failed');
        const before = ggb.functionNames();
        t.set('fn', '2x^');
        const ok = await t.form.run();
        if (ok) throw new Error('bad input was accepted');
        const err = t.host.querySelector('.error-line');
        if (err.hidden || !err.textContent) throw new Error('error line not visible');
        const after = ggb.functionNames();
        if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error(`functions changed: ${before} -> ${after}`);
        if (ggb.value('f(5)') !== 67.5) throw new Error('f was changed');
      } finally { t.done(); }
    },
  },
]);
