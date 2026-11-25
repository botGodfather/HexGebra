// Selftests for question 12 "Systematisk oversikt (regneark)".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';
import { setDialogAnswerForTest } from '../dialog.js';

const BOX = { oxname: 'Side x', ostart: '0', ostep: '0,5', orows: '21', oh1: 'Volum', of1: 'x*(20-2x)^2', omark: 'størst', ocol: '1' };

// The background colour of a cell from the construction XML ('r,g,b'), or '' if it has none.
function bg(cell) {
  const m = (ggb.getApplet().getXML(cell) || '').match(/<bgColor r="(\d+)" g="(\d+)" b="(\d+)"/);
  return m ? `${m[1]},${m[2]},${m[3]}` : '';
}

registerCases('overview', [
  {
    name: 'card 12: the box volume x*(20-2x)^2 from 0 to 10 in steps of 0,5: best row x = 3,5, marked',
    run: () => withPanel(async (t) => {
      try {
        t.pick('oversikt');
        if (t.host.querySelector('[data-question="oversikt"] .badge').textContent !== '12') throw new Error('badge');
        for (const k of ['fn', 'name', 'a', 'b']) if (!t.field(k).disabled) throw new Error(k + ' enabled');
        for (const k of ['X', 'Y']) if (t.field(k).disabled) throw new Error(k + ' disabled');
        if (!(await t.run('oversikt', BOX))) throw new Error('run failed: ' + t.error());
        const a = ggb.getApplet();
        if (a.getValueString('A1') !== 'Side x' || a.getValueString('B1') !== 'Volum') throw new Error('headers');
        if (a.getDefinitionString('A3').replace(/\s/g, '') !== 'A2+0.5') throw new Error('A3: ' + a.getDefinitionString('A3'));
        if (!a.getDefinitionString('B9').includes('A9')) throw new Error('B9: ' + a.getDefinitionString('B9'));
        near(ggb.value('A22'), 10, 1e-9, 'last x'); if (ggb.exists('A23')) throw new Error('too many rows');
        // The table step gives 3,5 (the exact maximum is at 10/3).
        if (!t.sentence().endsWith('Fra tabellen ser vi at Volum er størst når Side x er 3,5, og da er Volum 591,5.')) throw new Error('sentence: ' + t.sentence());
        if (!t.sentences().includes('Tabellen viser verdier med steg 0,5, så det nøyaktige svaret kan ligge mellom to rader. Bruk «Høyeste / laveste verdi» for et nøyaktig svar.')) throw new Error('example: ' + t.sentences());
        near(ggb.value('A9'), 3.5, 1e-12, 'x of the best row');
        if (bg('A9') !== '239,234,255' || bg('B9') !== '239,234,255') throw new Error('best row not marked: ' + bg('A9') + ' / ' + bg('B9'));
        if (bg('A8') || bg('B10')) throw new Error('other rows marked');
        if (a.getAllObjectNames('list').length) throw new Error('points drawn without the checkbox');
        for (const p of document.querySelectorAll('.spreadsheetScrollOverlay')) if (p.scrollLeft !== 0) throw new Error('scrolled sideways');
        // Smallest, with the points drawn and fewer rows: old rows go, the mark moves.
        await setDialogNever(async () => {
          if (!(await t.run('oversikt', { orows: '5', omark: 'minst', odraw: true }))) throw new Error('rerun failed: ' + t.error());
        });
        if (ggb.exists('A7') || !ggb.exists('B6')) throw new Error('cells: ' + ggb.allNames());
        if (!t.sentence().endsWith('Fra tabellen ser vi at Volum er minst når Side x er 0, og da er Volum 0.')) throw new Error('sentence: ' + t.sentence());
        if (bg('A2') !== '239,234,255' || bg('A6')) throw new Error('marks: ' + bg('A2') + ' / ' + bg('A6'));
        const lists = a.getAllObjectNames('list');
        if (lists.length !== 1 || !a.getDefinitionString(lists[0]).includes('(A6, B6)')) throw new Error('points: ' + lists);
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 12: two columns, no mark; refused input changes nothing',
    run: () => withPanel(async (t) => {
      try {
        if (!(await t.run('oversikt', { ...BOX, orows: '3', ostep: '1', oh2: 'Areal', of2: 'x^2', omark: 'ingen' }))) throw new Error('run failed: ' + t.error());
        if (ggb.getApplet().getValueString('C1') !== 'Areal' || ggb.value('C4') !== 4) throw new Error('second column');
        if (!t.sentence().endsWith('Jeg har laget en systematisk oversikt i regnearket i GeoGebra med Side x fra 0 til 2 og steg 1.')) throw new Error('sentence: ' + t.sentence());
        if (bg('A2') || bg('A3') || bg('A4')) throw new Error('marked without a mark');
        const before = ggb.getBase64();
        const cases = [
          [{ orows: '101' }, 'Antall rader må være et helt tall fra 1 til 100.'],
          [{ orows: '3', ostep: '0' }, 'Steget kan ikke være 0.'],
          [{ ostep: '1', ostart: '' }, 'Skriv inn start og steg som tall.'],
          [{ ostart: '0', oh1: '', of1: '', oh2: '', of2: '' }, 'Fyll ut minst én kolonne med overskrift og formel.'],
          [{ oh1: 'Volum', of1: '' }, 'Skriv en formel med x for kolonnen «Volum».'],
        ];
        for (const [values, msg] of cases) {
          if (await t.run('oversikt', values)) throw new Error('accepted: ' + JSON.stringify(values));
          if (t.error() !== msg) throw new Error('message: ' + t.error());
          if (ggb.getBase64() !== before) throw new Error('construction changed');
        }
        if (await t.run('oversikt', { of1: 'x*(' })) throw new Error('bad formula accepted');
        if (t.error() !== 'GeoGebra forsto ikke uttrykket. Sjekk at det er skrevet riktig.') throw new Error('message: ' + t.error());
        if (ggb.getApplet().getValueString('C1') !== 'Areal') throw new Error('not put back');
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 12 replaces the table of card 11 after asking; header cells are not drawn in the graphics view',
    run: () => withPanel(async (t) => {
      try {
        t.pick('modell');
        t.fill({ fn: '2x+3' });
        t.question('modell').setRows([[0, 3], [1, 5], [2, 7]]);
        if (!(await t.click())) throw new Error('card 11 failed: ' + t.error());
        const a = ggb.getApplet();
        for (const c of ['A1', 'D1']) if (a.getVisible(c)) throw new Error(c + ' drawn in the graphics view');
        const asked = [];
        setDialogAnswerForTest((q) => { asked.push(q); return true; });
        try {
          if (!(await t.run('oversikt', { ...BOX, orows: '3' }))) throw new Error('card 12 failed: ' + t.error());
        } finally { setDialogAnswerForTest(null); }
        if (JSON.stringify(asked) !== '["Regnearket har allerede tall i kolonne A–D. Vil du erstatte dem?"]') throw new Error('asked: ' + JSON.stringify(asked));
        // Nothing of card 11's table is left next to the new one.
        if (['C1', 'C2', 'D1', 'D4'].some(ggb.exists)) throw new Error('old cells left: ' + ggb.allNames());
        if (a.getValueString('A1') !== 'Side x' || a.getVisible('A1') || a.getVisible('B1')) throw new Error('headers');
        // And back: card 11 asks before it replaces card 12's table.
        setDialogAnswerForTest((q) => { asked.push(q); return true; });
        try {
          t.pick('modell');
          if (!(await t.click())) throw new Error('card 11 again failed: ' + t.error());
        } finally { setDialogAnswerForTest(null); }
        if (asked[1] !== 'Regnearket har allerede tall i kolonne A–D. Vil du erstatte dem?') throw new Error('asked: ' + JSON.stringify(asked));
        if (ggb.exists('A5') || ggb.value('D4') !== 0) throw new Error('cells: ' + ggb.allNames());
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'replacing another card\'s table leaves none of its objects: no mark, no stray points (round 4 review)',
    run: () => withPanel(async (t) => {
      try {
        const a = ggb.getApplet();
        const yes = (fn) => { setDialogAnswerForTest(() => true); return fn().finally(() => setDialogAnswerForTest(null)); };
        // Card 12 with a marked row and its points, then card 11 over it.
        if (!(await t.run('oversikt', { ...BOX, orows: '5', ostep: '1', odraw: true }))) throw new Error('card 12 failed: ' + t.error());
        if (bg('A5') !== '239,234,255') throw new Error('row not marked');
        t.pick('modell');
        t.fill({ fn: '2x+3' });
        t.question('modell').setRows([[0, 3], [1, 5], [2, 7], [3, 9], [4, 11]]);
        await yes(async () => { if (!(await t.click())) throw new Error('card 11 failed: ' + t.error()); });
        for (const c of ['A2', 'A5', 'B5', 'C5', 'D5']) if (bg(c)) throw new Error(`${c} still coloured`);
        let lists = a.getAllObjectNames('list');
        if (lists.length !== 1 || !a.getDefinitionString(lists[0]).includes('(A6, B6)')) throw new Error('lists after card 11: ' + lists.map((l) => a.getDefinitionString(l)));
        // Card 11, then card 12 with «Tegn punktene»: only card 12's points are left.
        await yes(async () => { if (!(await t.run('oversikt', { orows: '3' }))) throw new Error('card 12 again failed: ' + t.error()); });
        lists = a.getAllObjectNames('list');
        if (lists.length !== 1 || a.getDefinitionString(lists[0]).includes('A5')) throw new Error('lists after card 12: ' + lists.map((l) => a.getDefinitionString(l)));
        if (['C2', 'D4', 'A5'].some(ggb.exists)) throw new Error('old cells: ' + ggb.allNames());
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 12: a formula may only use x as its variable (round 4 review)',
    run: () => withPanel(async (t) => {
      try {
        for (const [f, msg] of [['xx', 'Formelen kan bare bruke x som variabel.'], ['a*x', 'Formelen kan bare bruke x som variabel.'], ['x>2', 'Formelen i kolonnen «Volum» gir ikke tall. Den kan bare bruke x som variabel.']]) {
          if (await t.run('oversikt', { ...BOX, orows: '3', of1: f })) throw new Error(`${f} accepted`);
          if (t.error() !== msg) throw new Error(`${f}: ` + t.error());
          if (ggb.exists('B2')) throw new Error('cells left');
        }
      } finally { ggb.setPerspective('AG'); }
    }),
  },
  {
    name: 'card 12: a marked row below the visible part is scrolled into view',
    run: () => withPanel(async (t) => {
      try {
        if (!(await t.run('oversikt', { oxname: 'x', ostart: '0', ostep: '1', orows: '60', oh1: 'y', of1: 'x', omark: 'størst', ocol: '1' }))) throw new Error('run failed: ' + t.error());
        if (!t.sentence().endsWith('Fra tabellen ser vi at y er størst når x er 59, og da er y 59.')) throw new Error('sentence: ' + t.sentence());
        if (bg('B61') !== '239,234,255') throw new Error('row 61 not marked');
        const panes = [...document.querySelectorAll('.spreadsheetScrollOverlay')];
        if (!panes.length) throw new Error('no spreadsheet');
        for (const p of panes) {
          // Row 61 lies from 25 + 60 * 25 to 25 + 61 * 25 px (header row first).
          if (p.scrollLeft !== 0 || p.scrollTop > 25 + 60 * 25 || p.scrollTop + p.clientHeight < 25 + 61 * 25) throw new Error(`row 61 not in view: ${p.scrollTop} + ${p.clientHeight}`);
        }
      } finally { ggb.setPerspective('AG'); }
    }),
  },
]);

async function setDialogNever(fn) {
  setDialogAnswerForTest((q) => { throw new Error('dialog was asked: ' + q); });
  try { await fn(); } finally { setDialogAnswerForTest(null); }
}
