// Question 11 "Er modellen god? Gyldighetsområde": the function from section 1 (often a regression
// model picked by name) against a table. The table goes into the spreadsheet with headers in row 1:
// A x, B the data, C the model as a formula of the x cell (C2 = f(A2)), D the deviation B - C. The
// data points are drawn with the graph. The sentences give the largest deviation, a verdict and the
// validity range (where the model turns negative, looked for in -1000..1000).
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { h } from '../ui.js';
import {
  createDataTable, mayWriteCells, cellsOf, takeCells, hideCells, scrollSpreadsheetToA1, settle,
} from '../sheet.js';
import { ggbNumber } from '../../lib/format.js';
import { modelCheckCells, pointList } from '../../lib/commands.js';
import { deviations, negativeRegions } from '../../lib/modelCheck.js';
import { modelCheckSentences } from '../../lib/sentences.js';
import {
  runFunctionQuestion, viewFunctions, freeLabel, searchOutside, notDefinedAt,
} from './shared.js';

export const ID = 'modell';
export const SHEET_NOT_REPLACED = 'Ingenting ble endret. Regnearket står som før.';
const usesCells = (f) => `${f} bruker tallene i regnearket, så tabellen kan ikke skrives der. Skriv modellen inn som et uttrykk i «f(x) =».`;

// Zeros of f on [lo, hi] and outside it in -1000..1000, each with f just left and right of it.
function zerosAround(f, lo, hi) {
  const a = ggb.getApplet();
  const found = searchOutside((u, v) => `Roots(${f}, ${ggbNumber(u)}, ${ggbNumber(v)})`, lo, hi);
  for (const l of ggb.tryCmdLabels(`Roots(${f}, ${ggbNumber(lo)}, ${ggbNumber(hi)})`)) {
    if (a.isDefined(l)) found.push({ x: a.getXcoord(l), y: a.getYcoord(l) });
    try { if (a.exists(l)) a.deleteObject(l); } catch { /* ignore */ }
  }
  return found.filter((p) => Number.isFinite(p.x)).map(({ x }) => {
    const e = 1e-6 * Math.max(1, Math.abs(x));
    return { x, left: ggb.value(`${f}(${ggbNumber(x - e)})`), right: ggb.value(`${f}(${ggbNumber(x + e)})`) };
  });
}

registerQuestion({
  id: ID,
  n: 11,
  title: 'Er modellen god? Gyldighetsområde',
  example: 'Vis at K er en god modell. Vurder gyldighetsområdet.',
  create(body, env) {
    const data = createDataTable({ prefix: env.prefix, err: env.err, keyPrefix: 'm' });
    body.append(
      h('div', { className: 'hint', textContent: 'Modellen er funksjonen øverst (skriv f.eks. K for en modell du har laget). Skriv tabellen fra oppgaven her.' }),
      data.table, data.tableBar, data.addBtn, data.pasteField,
    );
    return {
      setRows: data.setRows,
      getRows: data.getRows,
      applyPaste: data.applyPaste,
      async run() {
        let tableRows = 0;
        const ok = await runFunctionQuestion(env, ID, {
          async prepare() {
            const v = data.validate(2);
            if (v.error) { env.err.show(v.error); return false; }
            const targets = cellsOf(modelCheckCells(v.rows, 'f'));
            if (!(await mayWriteCells(env.err, ID, targets, { notReplaced: SHEET_NOT_REPLACED }))) return false;
            tableRows = v.rows.length;
            return { rows: v.rows, targets };
          },
          act({ name, p: { rows, targets }, d, created }) {
            ggb.setPerspective('AGS');
            // A model fitted to cells (the regression's) must not change when they are overwritten.
            if (!takeCells(ID, targets)) return { fail: usesCells(name) };
            const sample = () => rows.map(([x]) => ggb.value(`${name}(${ggbNumber(x)})`));
            const before = sample();
            const cmds = modelCheckCells(rows.map(([x, y]) => [ggbNumber(x), ggbNumber(y)]), name);
            for (const c of cmds) ggb.cmd(c);
            runTracker.claim(ID, cellsOf(cmds));
            hideCells(cellsOf(cmds));
            const after = sample();
            const same = (u, w) => (Number.isFinite(u) ? Math.abs(u - w) <= 1e-12 * Math.max(1, Math.abs(u)) : !Number.isFinite(w));
            if (before.some((u, i) => !same(u, after[i]))) return { fail: usesCells(name) };
            const read = rows.map(([x], i) => ({ x, y: ggb.value(`B${i + 2}`), m: ggb.value(`C${i + 2}`) }));
            const bad = read.find((r) => !Number.isFinite(r.m) || !Number.isFinite(r.y));
            if (bad) return { fail: notDefinedAt(bad.x) };
            const dev = deviations(read);
            const list = freeLabel('punkter');
            ggb.cmd(pointList(list, rows.map((_, i) => [`A${i + 2}`, `B${i + 2}`])));
            created.push(list);
            const negative = negativeRegions(zerosAround(name, dev.xmin, dev.xmax));
            viewFunctions([name], dev.xmin, dev.xmax, { extraYs: rows.map((r) => r[1]) });
            env.record({ dev });
            return { sentence: modelCheckSentences({ dev, d, negative }) };
          },
        });
        if (ok) {
          // The pane lays out and scrolls asynchronously after the perspective switch.
          await settle();
          // The table (headers and rows) under the algebra view, the graph large.
          try { await ggb.compactTableLayout(tableRows + 1, 4); } catch (e) { console.error(e); }
          scrollSpreadsheetToA1();
        }
        return ok;
      },
    };
  },
});
