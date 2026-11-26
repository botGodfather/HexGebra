// Question 12 "Systematisk oversikt (regneark)": a table in the spreadsheet made of real formulas.
// Row 1 holds the headers, column A the x-values (A2 = start, A3 = A2 + step, ...), and up to three
// columns formulas of column A (B2 = the formula with x replaced by A2). The best row of one column is
// marked with a background colour. Section 1 gives only the axis names.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import {
  h, field, numberField, pair, symbolBar, markMath, safeRun, applyAxisLabels, showView,
} from '../ui.js';
import {
  mayWriteCells, cellsOf, takeCells, hideCells, scrollSpreadsheetToA1, scrollSpreadsheetToRow, settle,
} from '../sheet.js';
import { getDecimals } from '../settings.js';
import { parseNumber } from '../../lib/format.js';
import { overviewCells, bestRows, columnLetter, formulaError } from '../../lib/overview.js';
import { pointList, viewBox } from '../../lib/commands.js';
import { overviewSentence } from '../../lib/sentences.js';
import { freeLabel, FN_ID } from './shared.js';
import { SHEET_NOT_REPLACED } from './modelCheck.js';

export const ID = 'oversikt';
export const MAX_ROWS = 100;
const COLUMNS = 3;
// The soft accent colour (--accent-soft) for the best row.
export const MARK_COLOR = '#EFEAFF';
const MARKS = [['størst', 'størst'], ['minst', 'minst'], ['ingen', 'ingen']];

export const START_STEP_MISSING = 'Skriv inn start og steg som tall.';
export const STEP_ZERO = 'Steget kan ikke være 0.';
export const ROWS_BAD = `Antall rader må være et helt tall fra 1 til ${MAX_ROWS}.`;
export const NO_COLUMN = 'Fyll ut minst én kolonne med overskrift og formel.';
const noFormula = (heading) => `Skriv en formel med x for kolonnen «${heading}».`;
const noHeading = (i) => `Skriv en overskrift for kolonne ${i}.`;
const emptyMarked = (i) => `Kolonne ${i} er tom. Velg en kolonne med formel i «i kolonne», eller «ingen» i «Marker».`;
const notNumeric = (heading) => `Formelen i kolonnen «${heading}» gir ikke tall. Den kan bare bruke x som variabel.`;
const noNumbers = (heading) => `Formelen i kolonnen «${heading}» gir ingen tall i tabellen.`;

function textInput(id, key, placeholder, math = false) {
  const i = h('input', { id, type: 'text', autocomplete: 'off', spellcheck: false, placeholder });
  i.dataset.field = key;
  return math ? markMath(i) : i;
}

function select(id, key, options) {
  const s = h('select', { id });
  s.dataset.field = key;
  for (const [v, t] of options) s.add(new Option(t, v));
  return s;
}

registerQuestion({
  id: ID,
  n: 13,
  title: 'Systematisk oversikt (regneark)',
  example: 'Lag en systematisk oversikt … for at volumet blir størst',
  section1: 'axes',
  create(body, env) {
    const p = env.prefix;
    const xName = textInput(`${p}-xname`, 'oxname', 'f.eks. Side x');
    const startField = numberField(`${p}-start`, 'Start', undefined, { math: true, key: 'ostart' });
    const stepField = numberField(`${p}-step`, 'Steg', undefined, { math: true, key: 'ostep' });
    const rowsField = numberField(`${p}-rows`, `Antall rader (høyst ${MAX_ROWS})`, undefined, { key: 'orows' });
    body.append(field('Navn på x-kolonnen', xName), pair(startField, stepField), rowsField.el);

    const cols = [];
    for (let i = 1; i <= COLUMNS; i++) {
      const heading = textInput(`${p}-h${i}`, `oh${i}`, i === 1 ? 'f.eks. Volum' : '');
      const formula = textInput(`${p}-f${i}`, `of${i}`, i === 1 ? 'f.eks. x*(20-2x)^2' : '', true);
      const fField = field('Formel med x', formula);
      fField.append(symbolBar(formula));
      body.append(h('div', { className: 'extra-col' }, h('div', { className: 'sub-title', textContent: `Kolonne ${i}` }),
        field('Overskrift', heading), fField));
      cols.push({ heading, formula });
    }

    const mark = select(`${p}-mark`, 'omark', MARKS);
    const markCol = select(`${p}-markcol`, 'ocol', cols.map((_, i) => [String(i + 1), `Kolonne ${i + 1}`]));
    // The "i kolonne" options show the headings as they are typed.
    const relabel = () => cols.forEach((c, i) => { markCol.options[i].text = c.heading.value.trim() || `Kolonne ${i + 1}`; });
    cols.forEach((c) => c.heading.addEventListener('input', relabel));
    const draw = h('input', { type: 'checkbox', id: `${p}-draw` });
    draw.dataset.field = 'odraw';
    body.append(
      pair(field('Marker', mark), field('i kolonne', markCol)),
      h('label', { className: 'check-row', htmlFor: draw.id }, draw, document.createTextNode('Tegn punktene')),
    );

    // { start, step, n, columns, marked (index in columns, or -1), mode } or { error }.
    function read() {
      const start = startField.readEcho();
      const step = stepField.readEcho();
      if (!Number.isFinite(start.value) || !Number.isFinite(step.value)) return { error: START_STEP_MISSING };
      if (step.value === 0) return { error: STEP_ZERO };
      const n = parseNumber(rowsField.input.value);
      if (!Number.isInteger(n) || n < 1 || n > MAX_ROWS) return { error: ROWS_BAD };
      relabel();
      const columns = [];
      const indexOf = [];
      for (let i = 0; i < COLUMNS; i++) {
        const heading = cols[i].heading.value.trim();
        const formula = cols[i].formula.value.trim();
        if (!heading && !formula) continue;
        if (!formula) return { error: noFormula(heading) };
        if (!heading) return { error: noHeading(i + 1) };
        const bad = formulaError(formula);
        if (bad) return { error: bad };
        indexOf[i] = columns.length;
        columns.push({ heading, formula });
      }
      if (!columns.length) return { error: NO_COLUMN };
      const mode = mark.value;
      const chosen = Number(markCol.value) - 1;
      const marked = indexOf[chosen] === undefined ? -1 : indexOf[chosen];
      if (mode !== 'ingen' && marked < 0) return { error: emptyMarked(chosen + 1) };
      return { start, step, n, columns, marked: marked < 0 ? 0 : marked, mode };
    }

    return {
      async run() {
        const err = env.err;
        const r = read();
        if (r.error) { err.show(r.error); return false; }
        const xn = xName.value.trim();
        const cmds = overviewCells({ xName: xn, start: r.start.value, step: r.step.value, n: r.n, columns: r.columns });
        const targets = cellsOf(cmds);
        if (!(await mayWriteCells(err, ID, targets, { notReplaced: SHEET_NOT_REPLACED }))) return false;
        const { X, Y } = env.fn.names();
        const d = getDecimals();
        const col = columnLetter(r.marked + 1);
        const rows = Array.from({ length: r.n }, (_, i) => i + 2);
        let out = null;
        let message = null;
        const ok = await safeRun(err, () => {
          ggb.setPerspective('AGS');
          runTracker.begin(ID);
          applyAxisLabels(FN_ID, { X, Y });
          const failures = ggb.cmdFailureCount();
          if (!takeCells(ID, targets)) return false;
          for (const c of cmds) ggb.cmd(c);
          runTracker.claim(ID, targets);
          hideCells(targets);
          if (ggb.cmdFailureCount() !== failures) return false;
          // Every formula cell must be a number (a formula with another variable would not be).
          for (let c = 1; c <= r.columns.length; c++) {
            if (rows.some((row) => ggb.getApplet().getObjectType(`${columnLetter(c)}${row}`) !== 'numeric')) {
              message = notNumeric(r.columns[c - 1].heading);
              return false;
            }
          }
          const xs = rows.map((row) => ggb.value(`A${row}`));
          const values = rows.map((row) => ggb.value(`${col}${row}`));
          if (!values.some(Number.isFinite)) { message = noNumbers(r.columns[r.marked].heading); return false; }
          const best = r.mode === 'ingen' ? [] : bestRows(values, r.mode);
          // SetBackgroundColor colours the cell but makes evalCommand report false (it creates no
          // object), so it is not counted as a failed command.
          for (const i of best) {
            for (let c = 0; c <= r.columns.length; c++) ggb.tryCmd(`SetBackgroundColor(${columnLetter(c)}${rows[i]}, "${MARK_COLOR}")`);
          }
          if (draw.checked) {
            const list = freeLabel('punkter');
            ggb.cmd(pointList(list, rows.map((row) => [`A${row}`, `${col}${row}`])));
            runTracker.record(ID, [list]);
            if (ggb.cmdFailureCount() !== failures) return false;
            const fx = xs.filter(Number.isFinite);
            showView(viewBox(Math.min(...fx), Math.max(...fx), values));
          }
          out = { xs, values, best };
          return true;
        });
        if (!ok) {
          if (message) err.show(message);
          return false;
        }
        await settle();
        // The table (headers and rows) under the algebra view, the graph large.
        try { await ggb.compactTableLayout(r.n + 1, r.columns.length + 1); } catch (e) { console.error(e); }
        if (out.best.length) scrollSpreadsheetToRow(rows[out.best[out.best.length - 1]]); else scrollSpreadsheetToA1();
        env.record({ best: out.best.map((i) => ({ row: rows[i], x: out.xs[i], value: out.values[i] })) });
        const heading = r.columns[r.marked].heading;
        env.show(r.mode === 'ingen'
          ? overviewSentence({ heading, xName: xn, mode: 'ingen', start: r.start.shown, end: out.xs[out.xs.length - 1], step: r.step.shown, d })
          : overviewSentence({ heading, xName: xn, mode: r.mode, xs: out.best.map((i) => out.xs[i]), value: out.values[out.best[0]], d, step: r.step.shown }));
        return true;
      },
    };
  },
});
