// Selftest cases for the "Funksjon og graf" form. They drive the real form in a detached container.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createGraphForm } from './graph.js';
import { restoreSaved } from '../autosave.js';

const sentence = (host) => host.querySelector('.sentences p')?.textContent || '';
const errorText = (host) => host.querySelector('.error-line').textContent;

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
  {
    name: 'custom function name K, renamed to M on rerun (item 4)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5'); t.set('name', 'K');
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!ggb.isFunction('K') || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
        if (!sentence(t.host).includes('K(5) = 67,5')) throw new Error('sentence: ' + sentence(t.host));
        if (!ggb.cmd('Q=(2, K(2))')) throw new Error('could not make a dependent');
        t.set('name', 'M');
        if (!(await t.form.run())) throw new Error('rerun failed: ' + errorText(t.host));
        if (ggb.exists('K') || !ggb.isFunction('M')) throw new Error('functions: ' + ggb.functionNames());
        if (!ggb.exists('Q') || !ggb.getApplet().getDefinitionString('Q').includes('M(2)')) throw new Error('dependent Q lost: ' + ggb.getApplet().getDefinitionString('Q'));
        if (runTracker.ownedFunction('funksjon') !== 'M') throw new Error('owned: ' + runTracker.ownedFunction('funksjon'));
        if (!sentence(t.host).includes('M(5) = 67,5')) throw new Error('sentence: ' + sentence(t.host));
        // Emptying the field keeps the current name.
        t.set('name', ''); t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('third run failed: ' + errorText(t.host));
        if (!ggb.isFunction('M') || ggb.value('M(3)') !== 9 || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
      } finally { t.done(); }
    },
  },
  {
    name: 'invalid or taken function name changes nothing (item 4)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        if (!(await t.form.run())) throw new Error('first run failed');
        if (!ggb.cmd('K=(1, 1)')) throw new Error('could not make K');
        const before = ggb.getBase64();
        t.set('name', 'x'); t.set('fn', 'x^2');
        if (await t.form.run()) throw new Error('name x accepted');
        if (errorText(t.host) !== 'Ugyldig navn. Bruk f.eks. K eller K_1.') throw new Error('message: ' + errorText(t.host));
        if (ggb.getBase64() !== before) throw new Error('construction changed after invalid name');
        t.set('name', 'K');
        if (await t.form.run()) throw new Error('taken name accepted');
        if (errorText(t.host) !== 'Navnet K er allerede i bruk.') throw new Error('message: ' + errorText(t.host));
        if (ggb.getBase64() !== before) throw new Error('construction changed after taken name');
        if (ggb.getApplet().getObjectType('K') !== 'point') throw new Error('K was replaced');
        // Picking an existing function by name ignores the name field.
        t.set('fn', 'f'); t.set('name', 'x');
        if (!(await t.form.run())) throw new Error('picking f failed: ' + errorText(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: 'axis labels from the context fields (item 1)',
    async run() {
      const t = await setup('funksjon');
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        t.set('X', 'timer etter kl. 06'); t.set('Y', 'temperatur i °C');
        if (!(await t.form.run())) throw new Error('run failed');
        let ax = ggb.getAxisLabels();
        if (ax.x !== 'timer etter kl. 06' || ax.y !== 'temperatur i °C') throw new Error('labels: ' + JSON.stringify(ax));
        // All y are above 0, so the x-axis (and its label) is drawn at the bottom edge of the view.
        if (JSON.stringify(ggb.axesAtEdge()) !== '{"x":true,"y":false}') throw new Error('edges: ' + JSON.stringify(ggb.axesAtEdge()));
        if (!ggb.isFunction('f') || !runTracker.ownedFunction('funksjon')) throw new Error('construction lost by the view change');
        // Autosave round trip: the labels are part of the construction.
        const b64 = ggb.getBase64();
        const meta = JSON.stringify(runTracker.serialize());
        ggb.newConstruction();
        runTracker.reset();
        if (!(await restoreSaved(b64, meta))) throw new Error('restore offered nothing');
        ax = ggb.getAxisLabels();
        if (ax.x !== 'timer etter kl. 06' || ax.y !== 'temperatur i °C') throw new Error('after restore: ' + JSON.stringify(ax));
        // An emptied field clears the label this form set.
        t.set('X', '');
        if (!(await t.form.run())) throw new Error('second run failed');
        ax = ggb.getAxisLabels();
        if (ax.x !== '' || ax.y !== 'temperatur i °C') throw new Error('after emptying X: ' + JSON.stringify(ax));
        // A label set some other way is left alone by an empty field.
        ggb.setAxisLabels('egen', 'temperatur i °C');
        if (!(await t.form.run())) throw new Error('third run failed');
        ax = ggb.getAxisLabels();
        if (ax.x !== 'egen') throw new Error('hand label cleared: ' + JSON.stringify(ax));
        // With 0 inside the view both axes stay where they belong.
        t.set('fn', 'x^2 - 5'); t.set('a', '-5'); t.set('b', '5');
        if (!(await t.form.run())) throw new Error('fourth run failed');
        if (JSON.stringify(ggb.axesAtEdge()) !== '{"x":false,"y":false}') throw new Error('edges: ' + JSON.stringify(ggb.axesAtEdge()));
      } finally { t.done(); }
    },
  },
]);
