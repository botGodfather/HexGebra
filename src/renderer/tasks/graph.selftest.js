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
    name: 'failed rerun keeps tracker in sync',
    async run() {
      const t = await setup('funksjon');
      try {
        const fill = (fn) => { t.set('fn', fn); t.set('a', '0'); t.set('b', '24'); t.set('x', '5'); t.set('k', '80'); };
        fill(F);
        if (!(await t.form.run())) throw new Error('first run failed');
        fill('2x^');
        if (await t.form.run()) throw new Error('bad input was accepted');
        fill(F);
        if (!(await t.form.run())) throw new Error('third run failed');
        if (ggb.exists('P_1') || ggb.exists('L_1')) throw new Error('duplicate P_1/L_1 created');
        if (!ggb.exists('P') || !ggb.exists('L')) throw new Error('P or L missing');
        const lines = ggb.getApplet().getAllObjectNames('line');
        if (lines.length !== 1) throw new Error('expected one line, got ' + lines.length);
        const pts = ggb.getApplet().getAllObjectNames('point');
        if (pts.length !== 3) throw new Error('expected P plus 2 intersections, got ' + pts.length);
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
  {
    name: 'x outside the range gives a Norwegian message, not NaN (I4)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '10'); t.set('x', '12');
        if (!(await t.form.run())) throw new Error('run failed');
        const text = t.host.querySelector('.sentences').textContent;
        if (/NaN|null|undefined/.test(text)) throw new Error('sentence: ' + text);
        const err = t.host.querySelector('.error-line');
        if (err.hidden || err.textContent !== 'Funksjonen er ikke definert for x = 12.') throw new Error('error line: ' + err.textContent);
        if (ggb.exists('P')) throw new Error('undefined point P created');
      } finally { t.done(); }
    },
  },
  {
    name: 'solve for with no solution in range (I5)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('k', '200');
        if (!(await t.form.run())) throw new Error('run failed');
        const text = t.host.querySelector('.sentences').textContent;
        if (/NaN|null|undefined/.test(text)) throw new Error('sentence: ' + text);
        if (!text.includes('Grafen til f og linjen y = 200 skjærer ikke hverandre for x fra 0 til 24.')) throw new Error('sentence: ' + text);
        if (JSON.stringify(t.form.lastXs) !== '[]') throw new Error('xs: ' + JSON.stringify(t.form.lastXs));
        if (ggb.getApplet().getAllObjectNames('point').length !== 0) throw new Error('undefined intersection point kept');
      } finally { t.done(); }
    },
  },
  {
    name: 'typed f(x)= and y= prefixes are stripped (M3)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', 'g(x) = x^2'); t.set('a', '0'); t.set('b', '5');
        if (!(await t.form.run())) throw new Error('run failed: ' + t.host.querySelector('.error-line').textContent);
        if (ggb.value('f(3)') !== 9) throw new Error('f(3) = ' + ggb.value('f(3)'));
        t.set('fn', 'y = 2x');
        if (!(await t.form.run())) throw new Error('rerun failed');
        if (ggb.value('f(3)') !== 6) throw new Error('f(3) = ' + ggb.value('f(3)'));
      } finally { t.done(); }
    },
  },
  {
    name: 'context sentences in graph form (I12)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5'); t.set('k', '80');
        t.set('X', 'timer etter kl. 06'); t.set('Y', 'temperaturen');
        if (!(await t.form.run())) throw new Error('run failed');
        let text = t.host.querySelector('.sentences p').textContent;
        for (const w of ['Her er x timer etter kl. 06 og f(x) temperaturen.', 'Når timer etter kl. 06 er 5, er temperaturen 67,5.']) {
          if (!text.includes(w)) throw new Error(`missing "${w}" in: ${text}`);
        }
        if (text.includes('Det betyr at')) throw new Error('context for two solutions: ' + text);
        t.set('fn', '2x+1'); t.set('x', ''); t.set('k', '11');
        if (!(await t.form.run())) throw new Error('second run failed');
        text = t.host.querySelector('.sentences p').textContent;
        if (!text.includes('Det betyr at temperaturen er 11 når timer etter kl. 06 er 5.')) throw new Error('one-point context: ' + text);
      } finally { t.done(); }
    },
  },
]);
