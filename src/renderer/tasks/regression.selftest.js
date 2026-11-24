// Selftest cases for the "Regresjon (tabell)" form. They drive the real form in a detached container.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createRegressionForm } from './regression.js';

async function setup(formId = 'regresjon') {
  await ggb.whenReady();
  ggb.newConstruction();
  ggb.setRounding(2);
  runTracker.reset();
  const host = document.createElement('div');
  document.body.append(host);
  const form = createRegressionForm(host, formId);
  return { host, form, done: () => host.remove() };
}

function near(actual, expected, tol, what) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${what}: expected ${expected}, got ${actual}`);
}

registerCases('regression', [
  {
    name: 'linear fit',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        t.form.setModel('lineær');
        if (!(await t.form.run())) throw new Error('run failed: ' + t.host.querySelector('.error-line').textContent);
        near(ggb.value('f(10)'), 23, 1e-6, 'f(10)');
        if (!ggb.exists('B4')) throw new Error('B4 missing');
        const text = t.host.querySelector('.sentences').textContent;
        if (!text.includes('Den lineære modellen er f(x) = 2x + 3')) throw new Error('sentence: ' + text);
      } finally { t.done(); }
    },
  },
  {
    name: 'growth fit',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 300], [1, 312], [2, 324.48], [3, 337.46]]);
        t.form.setModel('eksponentiell');
        if (!(await t.form.run())) throw new Error('run failed: ' + t.host.querySelector('.error-line').textContent);
        near(ggb.value('f(1)') / ggb.value('f(0)'), 1.04, 1e-3, 'growth factor');
        const text = t.host.querySelector('.sentences').textContent;
        if (!text.includes('Den eksponentielle modellen er f(x) = 300 · 1,04^x')) throw new Error('sentence: ' + text);
      } finally { t.done(); }
    },
  },
  {
    name: 'paste parsing',
    async run() {
      const t = await setup();
      try {
        t.host.querySelector('[data-field="paste"]').value = '0\t1\t2\n3\t5\t7';
        t.form.applyPaste();
        const rows = t.form.getRows();
        if (rows.length !== 3) throw new Error('expected 3 rows, got ' + rows.length);
        if (rows[2][0] !== 2 || rows[2][1] !== 7) throw new Error('row 3: ' + JSON.stringify(rows[2]));
      } finally { t.done(); }
    },
  },
  {
    name: 'rerun shrinks table',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        if (!(await t.form.run())) throw new Error('first run failed');
        if (!ggb.exists('A4')) throw new Error('A4 missing after first run');
        t.form.setRows([[0, 3], [1, 5]]);
        if (!(await t.form.run())) throw new Error('second run failed: ' + t.host.querySelector('.error-line').textContent);
        if (ggb.exists('A3') || ggb.exists('B4')) throw new Error('old cells still exist');
        if (!ggb.exists('A2')) throw new Error('A2 missing');
        near(ggb.value('f(10)'), 23, 1e-6, 'f(10)');
      } finally { t.done(); }
    },
  },
  {
    name: 'incomplete row is rejected',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5]]);
        if (!(await t.form.run())) throw new Error('first run failed');
        t.form.setRows([[0, 3], [1, 5], [2, '']]);
        if (await t.form.run()) throw new Error('incomplete row accepted');
        const msg = t.host.querySelector('.error-line').textContent;
        if (msg !== 'Rad 3 er ikke fylt ut riktig.') throw new Error('message: ' + msg);
        if (ggb.exists('A3')) throw new Error('construction changed');
      } finally { t.done(); }
    },
  },
  {
    name: 'spreadsheet scrolled to A1',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 300], [1, 312], [2, 324.48], [3, 337.46], [4, 350.9]]);
        if (!(await t.form.run())) throw new Error('run failed');
        await new Promise((r) => setTimeout(r, 700));
        const panes = document.querySelectorAll('.spreadsheetScrollOverlay');
        if (panes.length === 0) throw new Error('spreadsheet pane not found');
        for (const p of panes) if (p.scrollLeft !== 0 || p.scrollTop !== 0) throw new Error(`spreadsheet scrolled to ${p.scrollLeft},${p.scrollTop}`);
      } finally { t.done(); }
    },
  },
]);
