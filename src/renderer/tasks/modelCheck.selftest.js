// Selftests for question 11 "Er modellen god? Gyldighetsområde".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';
import { setDialogAnswerForTest } from '../dialog.js';
import * as runTracker from '../runTracker.js';

const ROWS = [[0, 3], [1, 5.2], [2, 7], [3, 8.7], [4, 11]];

async function withDialog(answer, fn) {
  const asked = [];
  setDialogAnswerForTest((q) => { asked.push(q); if (answer === 'never') throw new Error('dialog was asked: ' + q); return answer; });
  try { await fn(); } finally { setDialogAnswerForTest(null); }
  return asked;
}

const sheetShown = () => /<view id="2"[^>]*visible="true"/.test(ggb.getApplet().getXML()) || !!document.querySelector('#ggb .spreadsheetScrollOverlay');

registerCases('modelCheck', [
  {
    name: 'card 11: f(x) = 2x + 3 against a table: spreadsheet with formulas, deviations, validity',
    run: () => withPanel(async (t) => {
      try {
        t.pick('modell');
        if (t.host.querySelector('[data-question="modell"] .badge').textContent !== '12') throw new Error('badge');
        t.fill({ fn: '2x+3' });
        t.question('modell').setRows(ROWS);
        if (!(await t.click())) throw new Error('run failed: ' + t.error());
        const a = ggb.getApplet();
        const head = ['A1', 'B1', 'C1', 'D1'].map((c) => a.getValueString(c));
        if (JSON.stringify(head) !== '["x","Data","Modell","Avvik"]') throw new Error('headers: ' + head);
        if (!/f\(A2\)/.test(a.getDefinitionString('C2')) || !/B2\s*-\s*C2/.test(a.getDefinitionString('D2'))) throw new Error('formulas: ' + a.getDefinitionString('C2') + ' / ' + a.getDefinitionString('D2'));
        near(ggb.value('C5'), 9, 1e-9, 'C5'); near(ggb.value('D5'), -0.3, 1e-9, 'D5');
        const want = [
          'Den største forskjellen mellom modellen og tallene i tabellen er 0,3 (ved x = 3), som er 3,45 % av tabellverdien. Den største forskjellen i prosent er 3,85 % (ved x = 1).',
          'Modellen passer godt med tallene, fordi alle avvikene er små.',
          'Tallene i tabellen går fra x = 0 til x = 4, så modellen er best innenfor dette området.',
          'Modellen gir negative verdier når x er mindre enn -1,5, så den kan ikke brukes der.',
        ];
        if (JSON.stringify(t.texts().slice(0, 4)) !== JSON.stringify(want)) throw new Error('texts: ' + JSON.stringify(t.texts()));
        if (!t.sentences().includes('Langt utenfor tabellverdiene vet vi ikke om utviklingen fortsetter på samme måte.')) throw new Error('example missing');
        // The data points are drawn, the spreadsheet is shown and scrolled to A1.
        const lists = a.getAllObjectNames('list');
        if (lists.length !== 1 || !a.getDefinitionString(lists[0]).includes('(A6, B6)')) throw new Error('points: ' + lists);
        if (!sheetShown()) throw new Error('spreadsheet not shown');
        for (const p of document.querySelectorAll('.spreadsheetScrollOverlay')) if (p.scrollLeft !== 0 || p.scrollTop !== 0) throw new Error('not scrolled to A1');
        // A rerun with fewer rows removes the old ones, without asking.
        t.question('modell').setRows(ROWS.slice(0, 3));
        await withDialog('never', async () => { if (!(await t.click())) throw new Error('rerun failed: ' + t.error()); });
        if (ggb.exists('A5') || ggb.exists('D6') || !ggb.exists('D4')) throw new Error('cells: ' + ggb.allNames());
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 11: a regression model K checked against its own table stays the same model',
    run: () => withPanel(async (t) => {
      try {
        t.pick('regresjon');
        t.question('regresjon').setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        t.question('regresjon').setModel('lineær');
        t.set('name', 'K');
        if (!(await t.click())) throw new Error('regression failed: ' + t.error());
        t.pick('modell');
        t.fill({ fn: 'K', name: '' });
        t.question('modell').setRows([[0, 3], [1, 5], [2, 7], [3, 9]]);
        const asked = await withDialog(true, async () => { if (!(await t.click())) throw new Error('check failed: ' + t.error()); });
        if (asked.length !== 1 || asked[0] !== 'Regnearket har allerede tall i kolonne A–D. Vil du erstatte dem?') throw new Error('asked: ' + JSON.stringify(asked));
        near(ggb.value('K(10)'), 23, 1e-9, 'K(10) after the check');
        if (!t.texts()[0].startsWith('Den største forskjellen mellom modellen og tallene i tabellen er 0 (ved x = 0)')) throw new Error('sentence: ' + t.texts()[0]);
        // The regression asks before it takes the cells back.
        t.pick('regresjon');
        const again = await withDialog(true, async () => { if (!(await t.click())) throw new Error('regression rerun failed: ' + t.error()); });
        if (again.length !== 1) throw new Error('regression did not ask');
        near(ggb.value('K(10)'), 23, 1e-9, 'K(10) after the rerun');
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 11: cells it did not make are replaced only after asking; a short table is refused',
    run: () => withPanel(async (t) => {
      try {
        if (!ggb.cmd('C3=42')) throw new Error('could not type C3');
        t.pick('modell');
        t.fill({ fn: '2x+3' });
        t.question('modell').setRows(ROWS);
        runTracker.ensureSession(); // asking starts the session (its hidden marker) anyway
        const before = ggb.getBase64();
        await withDialog(false, async () => { if (await t.click()) throw new Error('ran although the student said no'); });
        if (t.error() !== 'Ingenting ble endret. Regnearket står som før.') throw new Error('message: ' + t.error());
        if (ggb.getBase64() !== before) throw new Error('construction changed');
        t.question('modell').setRows([[0, 3]]);
        if (await t.click()) throw new Error('one row accepted');
        if (t.error() !== 'Fyll ut minst 2 rader med x og y.') throw new Error('message: ' + t.error());
        // A model that is not defined at a table value is refused, not guessed.
        t.fill({ fn: 'sqrt(x)' });
        t.question('modell').setRows([[-1, 3], [1, 1]]);
        await withDialog(true, async () => { if (await t.click()) throw new Error('undefined model accepted'); });
        if (t.error() !== 'Funksjonen er ikke definert for x = -1.') throw new Error('message: ' + t.error());
        if (ggb.value('C3') !== 42) throw new Error('not put back');
      } finally { ggb.setPerspective('AG'); }
    }),
  },
]);
