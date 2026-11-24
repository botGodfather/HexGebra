// Selftests for question 10 "Finn modell fra tabell (regresjon)", driven through the sidebar panel.
// form.run() clicks "Gjør det i GeoGebra" with the regression card selected.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { mountPanel } from '../selftestPanel.js';
import { setDialogAnswerForTest } from '../dialog.js';

async function setup() {
  const t = await mountPanel();
  t.pick('regresjon');
  const q = t.question('regresjon');
  const form = { ...q, run: () => { t.pick('regresjon'); return t.click(); } };
  return { host: t.host, form, t, done: t.done };
}

const sentence = (host) => host.querySelector('.panel > .sentences p')?.textContent || '';
const errorText = (host) => host.querySelector('.panel .error-line').textContent;

// The graph questions in the same panel as the regression.
function graphIn(r) {
  return { host: r.host, run: (id, values) => r.t.run(id, values) };
}

// Replaces the dialog for one block; answer 'never' means the form must not ask.
async function withConfirm(answer, fn) {
  const asked = [];
  setDialogAnswerForTest((q) => { asked.push(q); if (answer === 'never') throw new Error('dialog was asked: ' + q); return answer; });
  try { await fn(); } finally { setDialogAnswerForTest(null); }
  return asked;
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
  {
    name: 'linear model is a function other forms can use (C2, T-a)',
    async run() {
      const t = await setup();
      const g = graphIn(t);
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        t.form.setModel('lineær');
        if (!(await t.form.run())) throw new Error('regression failed');
        if (ggb.getApplet().getObjectType('f') !== 'function') throw new Error('model f is a ' + ggb.getApplet().getObjectType('f'));
        if (!ggb.functionNames().includes('f')) throw new Error('model missing from the function picker');
        const def = ggb.getApplet().getDefinitionString('f');
        // A new expression in another question gets a fresh name and leaves the model alone.
        if (!(await g.run('tegn', { fn: 'x^2', a: '0', b: '5' }))) throw new Error('graph question failed: ' + errorText(g.host));
        if (ggb.value('g(3)') !== 9) throw new Error('new function is not g');
        near(ggb.value('f(10)'), 23, 1e-6, 'model f(10)');
        if (ggb.getApplet().getDefinitionString('f') !== def) throw new Error('model redefined');
        // Picking the model by name uses it as is: not redefined, not taken over.
        if (!(await g.run('verdi', { fn: 'f', x: '10' }))) throw new Error('graph question with existing f failed: ' + errorText(g.host));
        if (!sentence(g.host).includes('f(10) = 23')) throw new Error('sentence: ' + sentence(g.host));
        if (ggb.getApplet().getDefinitionString('f') !== def) throw new Error('model redefined by picking it');
        if (runTracker.ownedFunction('funksjon') !== 'g') throw new Error('graph form owns ' + runTracker.ownedFunction('funksjon'));
        // Rerunning the regression still redefines its own model in place.
        t.form.setRows([[0, 1], [1, 2], [2, 3]]);
        if (!(await t.form.run())) throw new Error('regression rerun failed');
        near(ggb.value('f(10)'), 11, 1e-6, 'rerun f(10)');
        if (ggb.value('g(3)') !== 9) throw new Error('g changed');
      } finally { t.done(); }
    },
  },
  {
    name: 'hand-drawn line named f is not overwritten (C2)',
    async run() {
      const t = await setup();
      const g = graphIn(t);
      try {
        if (!ggb.cmd('f: y = 2x + 1')) throw new Error('could not draw line');
        if (!(await g.run('tegn', { fn: 'x^2', a: '0', b: '5' }))) throw new Error('graph question failed: ' + errorText(g.host));
        if (ggb.getApplet().getObjectType('f') !== 'line') throw new Error('line f was replaced');
        if (ggb.value('g(3)') !== 9) throw new Error('new function is not g');
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        if (!(await t.form.run())) throw new Error('regression failed: ' + errorText(t.host));
        if (ggb.getApplet().getObjectType('f') !== 'line') throw new Error('line f was replaced by the model');
        if (!sentence(t.host).includes('h(x) = 2x + 3')) throw new Error('sentence: ' + sentence(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: 'quadratic and power sentences (T-e)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 1], [1, 4], [2, 9], [3, 16]]);
        t.form.setModel('andregrad');
        if (!(await t.form.run())) throw new Error('quadratic failed: ' + errorText(t.host));
        if (!sentence(t.host).includes('Andregradsmodellen er f(x) = x² + 2x + 1.')) throw new Error('sentence: ' + sentence(t.host));
        t.form.setRows([[1, 2], [2, 5.657], [3, 10.392], [4, 16]]);
        t.form.setModel('potens');
        if (!(await t.form.run())) throw new Error('power failed: ' + errorText(t.host));
        if (!sentence(t.host).includes('Potensmodellen er f(x) = 2x^1,5.')) throw new Error('sentence: ' + sentence(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: 'quadratic with a zero x² term drops it',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 1], [1, 3], [2, 5], [3, 7.0001]]);
        t.form.setModel('andregrad');
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!sentence(t.host).includes('Andregradsmodellen er f(x) = 2x + 1.')) throw new Error('sentence: ' + sentence(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: 'growth factor close to 1 is not shown as 1 (T-d)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 300], [1, 301.2], [2, 302.4], [3, 303.6]]);
        t.form.setModel('eksponentiell');
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!sentence(t.host).includes('Den eksponentielle modellen er f(x) = 300 · 1,004^x.')) throw new Error('sentence: ' + sentence(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: 'context sentence (I12)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        t.form.setModel('lineær');
        t.host.querySelector('[data-field="X"]').value = 'antall år etter 2020';
        t.host.querySelector('[data-field="Y"]').value = 'antall innbyggere';
        if (!(await t.form.run())) throw new Error('run failed');
        if (!sentence(t.host).endsWith('Den lineære modellen er f(x) = 2x + 3. Her er x antall år etter 2020 og f(x) antall innbyggere.')) {
          throw new Error('sentence: ' + sentence(t.host));
        }
      } finally { t.done(); }
    },
  },
  {
    name: 'cells the form did not make are replaced only after asking (I13)',
    async run() {
      const t = await setup();
      try {
        if (!ggb.cmd('A1=42')) throw new Error('could not type A1');
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        let asked = await withConfirm(false, async () => {
          if (await t.form.run()) throw new Error('ran although the student said no');
        });
        if (asked.length !== 1) throw new Error('asked ' + asked.length + ' times');
        if (ggb.value('A1') !== 42 || ggb.exists('B1') || ggb.exists('liste1')) throw new Error('construction changed after cancel');
        asked = await withConfirm(true, async () => {
          if (!(await t.form.run())) throw new Error('run failed after yes: ' + errorText(t.host));
        });
        if (asked.length !== 1 || ggb.value('A1') !== 0) throw new Error('A1 not replaced');
        // Its own cells are replaced without asking.
        await withConfirm('never', async () => {
          if (!(await t.form.run())) throw new Error('rerun failed: ' + errorText(t.host));
        });
      } finally { t.done(); }
    },
  },
  {
    name: 'pasted lines that are not number pairs are reported (M4)',
    async run() {
      const t = await setup();
      try {
        t.host.querySelector('[data-field="paste"]').value = ['År\tAntall', '0\t3', '1 5 9', '2\t7'].join('\n');
        if (!t.form.applyPaste()) throw new Error('paste failed');
        if (t.form.getRows().length !== 2) throw new Error('rows: ' + JSON.stringify(t.form.getRows()));
        const msg = errorText(t.host);
        if (msg !== 'Hoppet over linje 3 fordi den ikke er et tallpar. Sjekk tabellen.') throw new Error('message: ' + msg);
      } finally { t.done(); }
    },
  },
  {
    name: 'model select: automatic first and default, general forms shown (items 2, 3)',
    async run() {
      const t = await setup();
      try {
        const sel = t.host.querySelector('[data-field="model"]');
        const opts = [...sel.options].map((o) => [o.value, o.textContent]);
        const want = [
          ['auto', 'Automatisk (beste R²)'],
          ['lineær', 'Lineær (y = ax + b)'],
          ['eksponentiell', 'Eksponentiell (y = a · bˣ)'],
          ['andregrad', 'Andregrad (y = ax² + bx + c)'],
          ['potens', 'Potens (y = a · xᵇ)'],
        ];
        if (JSON.stringify(opts) !== JSON.stringify(want)) throw new Error('options: ' + JSON.stringify(opts));
        if (sel.value !== 'auto') throw new Error('default: ' + sel.value);
      } finally { t.done(); }
    },
  },
  {
    name: 'automatic model: exponential data picks eksponentiell (item 2)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 100], [1, 150], [2, 225], [3, 337.5], [4, 506.25], [5, 759.375], [6, 1139.0625]]);
        t.form.setModel('auto');
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        const r2 = t.host.querySelector('.r2-line').textContent;
        if (!/^R²: lineær 0,\d{4} · eksponentiell 1,0000 · andregrad 0,\d{4} → valgt: eksponentiell$/.test(r2)) throw new Error('R² line: ' + r2);
        if (r2.includes('potens')) throw new Error('potens fitted although x = 0: ' + r2);
        if (JSON.stringify(ggb.functionNames()) !== '["f"]') throw new Error('functions: ' + ggb.functionNames());
        near(ggb.value('f(1)') / ggb.value('f(0)'), 1.5, 1e-6, 'growth factor');
        if (!sentence(t.host).includes('Den eksponentielle modellen er f(x) = 100 · 1,5^x. Jeg valgte den eksponentielle modellen fordi den passer best med tallene (R² = 1,0000).')) {
          throw new Error('sentence: ' + sentence(t.host));
        }
      } finally { t.done(); }
    },
  },
  {
    name: 'automatic model: linear data picks lineær, not andregrad (item 2)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[1, 5.1], [2, 6.9], [3, 9.2], [4, 10.8], [5, 13.1], [6, 14.9]]);
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        const r2 = t.host.querySelector('.r2-line').textContent;
        if (!r2.endsWith('→ valgt: lineær') || !r2.includes('andregrad 0,99') || !r2.includes('potens 0,')) throw new Error('R² line: ' + r2);
        if (JSON.stringify(ggb.functionNames()) !== '["f"]') throw new Error('functions: ' + ggb.functionNames());
        if (!sentence(t.host).includes('Jeg valgte den lineære modellen fordi den passer best med tallene (R² = 0,99')) throw new Error('sentence: ' + sentence(t.host));
        if (ggb.getApplet().getAllObjectNames().some((n) => /^hexTrial/.test(n))) throw new Error('trial fits left: ' + ggb.getApplet().getAllObjectNames());
        // A chosen model is not explained, and the R² line goes away.
        t.form.setModel('andregrad');
        if (!(await t.form.run())) throw new Error('rerun failed: ' + errorText(t.host));
        if (sentence(t.host).includes('Jeg valgte')) throw new Error('sentence: ' + sentence(t.host));
        if (t.host.querySelector('.r2-line').textContent !== '') throw new Error('R² line still shown');
      } finally { t.done(); }
    },
  },
  {
    name: 'regression with a custom function name (item 4)',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        t.form.setModel('lineær');
        t.host.querySelector('[data-field="name"]').value = 'P';
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!ggb.isFunction('P') || !sentence(t.host).includes('P(x) = 2x + 3')) throw new Error('sentence: ' + sentence(t.host));
        t.host.querySelector('[data-field="name"]').value = 'Pris';
        if (!(await t.form.run())) throw new Error('rerun failed: ' + errorText(t.host));
        if (ggb.exists('P') || !ggb.isFunction('Pris')) throw new Error('functions: ' + ggb.functionNames());
      } finally { t.done(); }
    },
  },
  {
    name: 'section 1 is greyed for the regression, except the name and axis-name fields',
    async run() {
      const t = await setup();
      try {
        const fs = t.host.querySelector('[data-section="function"]');
        for (const k of ['fn', 'a', 'b']) if (!t.t.field(k).disabled) throw new Error(k + ' enabled');
        for (const k of ['name', 'X', 'Y']) if (t.t.field(k).disabled) throw new Error(k + ' disabled');
        const note = fs.querySelector('.inactive-note');
        if (note.hidden || note.textContent !== 'Bare navn og aksenavn brukes for dette spørsmålet') throw new Error('note: ' + note.textContent);
        t.t.pick('vekst');
        if (note.hidden || note.textContent !== 'Ikke i bruk for dette spørsmålet') throw new Error('note for vekst: ' + note.textContent);
        for (const k of ['fn', 'name', 'X']) if (!t.t.field(k).disabled) throw new Error(k + ' enabled for vekst');
        t.t.pick('tegn');
        for (const k of ['fn', 'name', 'a', 'X']) if (t.t.field(k).disabled) throw new Error(k + ' disabled for tegn');
        if (!note.hidden) throw new Error('note shown for tegn');
      } finally { t.done(); }
    },
  },
  {
    name: 'automatic model: a simpler model within 0,01 is explained as the simplest (round 2 D)',
    async run() {
      const t = await setup();
      try {
        // Slightly curved data: andregrad fits best, lineær is within 0,01 and is chosen.
        t.form.setRows([[1, 2.0], [2, 4.1], [3, 5.9], [4, 8.2], [5, 9.9], [6, 12.3]]);
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        const r2 = t.host.querySelector('.r2-line').textContent;
        if (!r2.endsWith('→ valgt: lineær')) throw new Error('R² line: ' + r2);
        const s = sentence(t.host);
        if (!s.includes('Jeg valgte den lineære modellen fordi den er enklest og passer nesten like godt som den beste (R² = 0,99')) throw new Error('sentence: ' + s);
      } finally { t.done(); }
    },
  },
  {
    name: 'a table cell with a symbol is worked out by GeoGebra',
    async run() {
      const t = await setup();
      try {
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        t.host.querySelector('[data-field="ry3"]').value = '2*π';
        t.form.setModel('lineær');
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (Math.abs(ggb.value('B3') - 2 * Math.PI) > 1e-9) throw new Error('B3 = ' + ggb.value('B3'));
      } finally { t.done(); }
    },
  },
  {
    name: 'a name used by the function in section 1 is explained (review 4)',
    async run() {
      const t = await setup();
      try {
        if (!(await t.t.run('verdi', { fn: 'x^2', x: '2', name: 'K' }))) throw new Error('value run failed: ' + errorText(t.host));
        t.form.setRows([[0, 3], [1, 5], [2, 7]]);
        if (await t.form.run()) throw new Error('regression took K');
        if (errorText(t.host) !== 'K er allerede brukt av funksjonen i del 1.') throw new Error('message: ' + errorText(t.host));
        t.t.set('name', 'M');
        if (!(await t.form.run())) throw new Error('regression with M failed: ' + errorText(t.host));
        t.t.set('fn', 'x^3');
        if (await t.t.run('verdi')) throw new Error('function took M');
        if (errorText(t.host) !== 'M er allerede brukt av modellen fra regresjonen (spørsmål 10).') throw new Error('message: ' + errorText(t.host));
      } finally { t.done(); }
    },
  },
  {
    name: '"Vis regresjonsvinduet" opens the GeoGebra regression window on A/B with the model picked (tilbakemelding 3)',
    async run() {
      const t = await setup();
      const q = t.t.question('regresjon');
      const click = async () => { t.host.querySelector('[data-action="regression-window"]').click(); return q.lastShow; };
      try {
        const btn = t.host.querySelector('[data-action="regression-window"]');
        if (!btn || btn.textContent !== 'Vis regresjonsvinduet') throw new Error('no button');
        // Validated like "Gjør det i GeoGebra".
        t.form.setRows([[0, 3]]);
        if (await click()) throw new Error('one row accepted');
        if (errorText(t.host) !== 'Fyll ut minst 2 rader med x og y.') throw new Error('message: ' + errorText(t.host));
        // Linear data, automatic model: lineær, picked in GeoGebra's window.
        t.form.setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        if (!(await click())) throw new Error('window failed: ' + errorText(t.host));
        let s = ggb.dataAnalysisState();
        if (!s.open || s.ranges.join(',') !== 'A1:A4,B1:B4') throw new Error('window: ' + JSON.stringify(s));
        if (s.regression !== 'LINEAR' || !q.lastWindow.picked) throw new Error('model: ' + JSON.stringify(s));
        if (ggb.value('A4') !== 3 || ggb.value('B4') !== 9) throw new Error('cells');
        const sel = [...document.querySelectorAll('#ggb select')].find((e) => e.options.length === 9);
        if (!sel || sel.options[sel.selectedIndex].text !== 'Lineær') throw new Error('select: ' + (sel && sel.value));
        if (!t.host.querySelector('.r2-line').textContent.endsWith('→ valgt: lineær')) throw new Error('R² line: ' + t.host.querySelector('.r2-line').textContent);
        // No model function, no trial objects left; only the cells (and the session marker).
        const names = ggb.allNames().filter((n) => n !== runTracker.MARKER);
        if (ggb.functionNames().length || names.some((n) => !/^[AB][1-4]$/.test(n))) throw new Error('objects: ' + names);
        if (sentence(t.host)) throw new Error('sentence shown: ' + sentence(t.host));
        // A chosen model, with more rows: the window follows.
        t.form.setModel('eksponentiell');
        t.form.setRows([[0, 300], [1, 312], [2, 324.5], [3, 337.5], [4, 351]]);
        if (!(await click())) throw new Error('second window failed: ' + errorText(t.host));
        s = ggb.dataAnalysisState();
        if (s.ranges.join(',') !== 'A1:A5,B1:B5' || s.regression !== 'GROWTH') throw new Error('second window: ' + JSON.stringify(s));
        if (ggb.functionNames().length) throw new Error('function made: ' + ggb.functionNames());
        // Another question draws in the graphics view, so the window is closed for it.
        if (!(await t.t.run('tegn', { fn: 'x', a: '0', b: '4' }))) throw new Error('graph run failed: ' + errorText(t.host));
        if (ggb.dataAnalysisState().open) throw new Error('regression window still covers the graphics view');
        t.t.pick('regresjon');
        // "Gjør det i GeoGebra" still makes the model in the graphics view.
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!ggb.isFunction('g') || !sentence(t.host).includes('1,04^x')) throw new Error('run: ' + sentence(t.host));
      } finally {
        try { ggb.setPerspective('AG'); } catch { /* ignore */ }
        t.done();
      }
    },
  },
  {
    name: 'regression window: 15 and 40 rows, one job at a time, stale answer dropped (round 3 review)',
    async run() {
      const t = await setup();
      const q = t.t.question('regresjon');
      const winBtn = t.host.querySelector('[data-action="regression-window"]');
      const runBtn = t.host.querySelector('[data-action="run"]');
      const rows = (n) => Array.from({ length: n }, (_, i) => [i + 1, 2 * (i + 1) + 1 + (i % 3) * 0.1]);
      try {
        t.form.setModel('lineær');
        t.form.setRows(rows(15));
        if (!(await t.form.run())) throw new Error('run failed: ' + errorText(t.host));
        if (!sentence(t.host)) throw new Error('no sentence');
        // While the window job runs, both buttons are disabled and "Gjør det i GeoGebra" waits.
        winBtn.click();
        const job = q.lastShow;
        if (!winBtn.disabled || !runBtn.disabled) throw new Error('buttons not disabled during the job');
        runBtn.click();
        if (!(await job)) throw new Error('15 rows failed: ' + errorText(t.host));
        if (winBtn.disabled || runBtn.disabled) throw new Error('buttons still disabled');
        let s = ggb.dataAnalysisState();
        if (s.ranges.join(',') !== 'A1:A15,B1:B15' || s.regression !== 'LINEAR') throw new Error('15 rows: ' + JSON.stringify(s));
        // The cells were rewritten: the answer from "Gjør det i GeoGebra" is not shown again.
        if (sentence(t.host)) throw new Error('stale sentence shown: ' + sentence(t.host));
        t.t.pick('tegn');
        t.t.pick('regresjon');
        if (sentence(t.host)) throw new Error('stale sentence remembered: ' + sentence(t.host));
        // More rows than the spreadsheet shows: scrolled into view while dragging.
        t.form.setRows(rows(40));
        if (!(await t.form.showWindow())) throw new Error('40 rows failed: ' + errorText(t.host));
        s = ggb.dataAnalysisState();
        if (s.ranges.join(',') !== 'A1:A40,B1:B40') throw new Error('40 rows: ' + JSON.stringify(s));
        // The grid is measured on the spreadsheet canvas (it is visible again after the next run).
        ggb.setPerspective('AGS');
        await new Promise((r) => setTimeout(r, 200));
        const g = ggb.measureSheet(document.querySelector('#ggb canvas.spreadsheetWidget'));
        if (!g || g.col < 20 || g.row < 10) throw new Error('grid not measured: ' + JSON.stringify(g));
      } finally {
        try { ggb.setPerspective('AG'); } catch { /* ignore */ }
        t.done();
      }
    },
  },
]);

