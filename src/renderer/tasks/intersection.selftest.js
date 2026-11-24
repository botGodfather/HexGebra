// Selftest cases for the "Skjæringspunkt" form.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createIntersectionForm } from './intersection.js';

async function setup() {
  await ggb.whenReady();
  ggb.newConstruction();
  ggb.setRounding(2);
  runTracker.reset();
  const host = document.createElement('div');
  document.body.append(host);
  const form = createIntersectionForm(host, 'skjaering');
  const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
  return { host, form, set, done: () => host.remove() };
}

function near(actual, expected, tol, what) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${what}: expected ${expected}, got ${actual}`);
}

registerCases('intersection', [
  {
    name: 'intersection two points',
    async run() {
      const t = await setup();
      try {
        t.set('f', 'x^2'); t.set('g', '2x+3'); t.set('a', '-5'); t.set('b', '5');
        if (!(await t.form.run())) throw new Error('run failed');
        const pts = t.form.lastPoints;
        if (!pts || pts.length !== 2) throw new Error('expected 2 points, got ' + JSON.stringify(pts));
        near(pts[0].x, -1, 1e-6, 'x1'); near(pts[0].y, 1, 1e-6, 'y1');
        near(pts[1].x, 3, 1e-6, 'x2'); near(pts[1].y, 9, 1e-6, 'y2');
      } finally { t.done(); }
    },
  },
  {
    name: 'intersection none',
    async run() {
      const t = await setup();
      try {
        t.set('f', 'x^2+5'); t.set('g', '1'); t.set('a', '-5'); t.set('b', '5');
        if (!(await t.form.run())) throw new Error('run failed');
        const text = t.host.querySelector('.sentences').textContent;
        if (!text.includes('Ingen skjæringspunkt mellom f og g for x fra -5 til 5.')) throw new Error('sentence: ' + text);
      } finally { t.done(); }
    },
  },
  {
    name: 'custom names for f and g, axis labels (items 1, 4)',
    async run() {
      const t = await setup();
      try {
        t.set('f', 'x^2'); t.set('g', '100'); t.set('a', '0'); t.set('b', '20');
        t.set('fname', 'K'); t.set('gname', 'B'); t.set('X', 'antall'); t.set('Y', 'kroner');
        if (!(await t.form.run())) throw new Error('run failed: ' + t.host.querySelector('.error-line').textContent);
        if (!ggb.isFunction('K') || !ggb.isFunction('B')) throw new Error('functions: ' + ggb.functionNames());
        const text = t.host.querySelector('.sentences p').textContent;
        if (!text.startsWith('Skjæringspunktet mellom K og B er (10, 100).')) throw new Error('sentence: ' + text);
        const ax = ggb.getAxisLabels();
        if (ax.x !== 'antall' || ax.y !== 'kroner') throw new Error('labels: ' + JSON.stringify(ax));
        // The same name for both is refused before anything changes.
        const before = ggb.getBase64();
        t.set('fname', 'C'); t.set('gname', 'C');
        if (await t.form.run()) throw new Error('same name twice accepted');
        if (t.host.querySelector('.error-line').textContent !== 'Navnet C er allerede i bruk.') throw new Error('message: ' + t.host.querySelector('.error-line').textContent);
        if (ggb.getBase64() !== before) throw new Error('construction changed');
      } finally { t.done(); }
    },
  },
]);
