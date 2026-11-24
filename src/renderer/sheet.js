// Spreadsheet helpers shared by the questions that write cells (10 regression, 11 model check,
// 12 systematic overview): the overwrite question, scrolling, and the x/y data table in the sidebar.
import * as ggb from './ggb.js';
import * as runTracker from './runTracker.js';
import { askUser } from './dialog.js';
import { h, symbolBar, markMath, readNumberText } from './ui.js';
import { parsePastedTableDetailed, ggbNumber } from '../lib/format.js';

// The pane lays out and scrolls asynchronously after a perspective switch.
export const settle = () => new Promise((r) => setTimeout(r, 300));

// GeoGebra leaves the spreadsheet scrolled sideways after the perspective switch (columns A-C
// off-screen), and its API has no scroll call. Reset the pane's scroll container so A1 is in view.
export function scrollSpreadsheetToA1() {
  document.querySelectorAll('.spreadsheetScrollOverlay').forEach((e) => { e.scrollLeft = 0; e.scrollTop = 0; });
}

// Scrolls the spreadsheet to column A and, if row (1-based) is below the visible part, so that it
// is in view (rowHeight: the default row height of this bundle).
export function scrollSpreadsheetToRow(row, rowHeight = 25) {
  document.querySelectorAll('.spreadsheetScrollOverlay').forEach((e) => {
    e.scrollLeft = 0;
    const top = rowHeight * row; // the header row, then rows 1 .. row - 1 above it
    e.scrollTop = top + rowHeight > e.clientHeight ? Math.max(0, top - Math.floor(e.clientHeight / 2)) : 0;
  });
}

// The questions that write a table into the spreadsheet. Each replaces the others' whole table (a
// table left half overwritten would show wrong numbers next to the new one).
export const SHEET_FORMS = ['regresjon', 'modell', 'oversikt'];
const CELL = /^([A-Z]{1,3})(\d+)$/;

// Cells of the other table questions that still exist.
export function otherSheetCells(formId) {
  return SHEET_FORMS.filter((f) => f !== formId).flatMap((f) => runTracker.labelsOf(f)).filter((l) => CELL.test(l) && ggb.exists(l));
}

// "Regnearket har allerede tall i kolonne A/B. Vil du erstatte dem?" for the columns of cells
// ("A/B" for two neighbouring columns, else "A–D").
export function overwriteQuestion(cells) {
  const cols = [...new Set(cells.map((c) => c.match(CELL)[1]))].sort((p, q) => p.length - q.length || (p < q ? -1 : 1));
  const span = cols.length === 2 ? cols.join('/') : cols.length > 2 ? `${cols[0]}–${cols[cols.length - 1]}` : cols[0];
  return `Regnearket har allerede tall i kolonne ${span}. Vil du erstatte dem?`;
}

// Cells in targets this form did not make (typed by hand, from an opened file or from another
// question), and the tables of the other table questions, are only replaced after asking. Resolves
// false if the student said no (notReplaced is shown) or GeoGebra is not ready.
export async function mayWriteCells(err, formId, targets, { notReplaced }) {
  try {
    runTracker.ensureSession();
    const mine = new Set(runTracker.labelsOf(formId));
    const foreign = [...new Set([...targets, ...otherSheetCells(formId)])].filter((c) => ggb.exists(c) && !mine.has(c));
    if (foreign.length && !(await askUser({ text: overwriteQuestion([...targets, ...foreign]), yes: 'Erstatt', no: 'Avbryt', danger: true }))) {
      err.show(notReplaced);
      return false;
    }
    return true;
  } catch (e) {
    console.error(e);
    err.show('GeoGebra er ikke klar.');
    return false;
  }
}

// Makes room for formId's table in targets: lists fitted to the cells are kept as they are
// (freezeListsOn), and all the other table questions' cells are deleted, also those formId writes
// again, so what depends on them goes too (their point lists, a marked row's colour). Call inside
// safeRun after runTracker.begin, before writing; record the written cells with runTracker.claim.
// False if a list could not be kept.
export function takeCells(formId, targets) {
  const others = otherSheetCells(formId);
  if (!freezeListsOn([...targets, ...others])) return false;
  for (const c of others) if (ggb.exists(c)) ggb.del(c);
  runTracker.release(others);
  return true;
}

// Spreadsheet cells written by command are drawn like any object: a text cell (a header) would show
// in the graphics view, and every cell in the algebra view. They are hidden there, as cells made in
// the spreadsheet itself are.
export function hideCells(cells) {
  const a = ggb.getApplet();
  for (const c of cells) {
    if (!a.exists(c)) continue;
    if (a.getObjectType(c) === 'text') a.setVisible(c, false);
    a.setAuxiliary(c, true);
  }
}

// The cell names a command list writes ('A1=3' -> 'A1').
export const cellsOf = (commands) => commands.map((c) => c.split('=')[0]);

const PAIR = /\(\s*\$?([A-Z]{1,3})\$?(\d+)\s*,\s*\$?([A-Z]{1,3})\$?(\d+)\s*\)/g;

// A question's list of cell points (the regression's liste1) would change if its cells were
// overwritten, and the model fitted to it with it. Before cells in targets are overwritten, every such
// list is set to the values it has now (the regression's own rerun links it to its cells again).
// Call inside safeRun. Returns false if a list could not be kept.
export function freezeListsOn(targets) {
  const set = new Set(targets);
  for (const l of runTracker.ownedLists()) {
    const def = ggb.getApplet().getDefinitionString(l) || '';
    const pairs = [...def.matchAll(PAIR)].map((m) => [`${m[1]}${m[2]}`, `${m[3]}${m[4]}`]);
    if (!pairs.some(([x, y]) => set.has(x) || set.has(y))) continue;
    const values = pairs.map(([x, y]) => [ggb.value(x), ggb.value(y)]);
    if (values.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) return false;
    if (!ggb.cmd(`${l}={${values.map(([x, y]) => `(${ggbNumber(x)}, ${ggbNumber(y)})`).join(', ')}}`)) return false;
  }
  return true;
}

const joinNo = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`);

// The x/y table with its symbol bar, "+ rad" and the paste box. keyPrefix keeps the data-field names
// of two tables apart ('' for the regression: rx1, ry1, paste; 'm' for question 11: mrx1, ...).
export function createDataTable({ prefix, err, keyPrefix = '', startRows = 5 }) {
  const tbody = h('tbody');
  const table = h('table', { className: 'data-table' },
    h('thead', {}, h('tr', {}, h('th', { textContent: '#' }), h('th', { textContent: 'x' }), h('th', { textContent: 'y' }))),
    tbody);
  const addBtn = h('button', { type: 'button', textContent: '+ rad' });
  const paste = h('textarea', {
    id: `${prefix}-paste`,
    rows: 3,
    placeholder: 'Lim inn tabellen her (x og y fra Excel, eller x-verdiene på én linje og y-verdiene på neste)',
  });
  paste.dataset.field = `${keyPrefix}paste`;
  const pasteBtn = h('button', { type: 'button', textContent: 'Fyll tabellen' });
  markMath(paste);
  const pasteField = h('div', { className: 'field' }, h('label', { htmlFor: paste.id, textContent: 'Lim inn fra tabell' }), paste,
    symbolBar(paste), pasteBtn);
  // The table's symbol bar inserts into the cell that last had focus (else the first x cell).
  const tableBar = symbolBar(() => tbody.querySelector('input'));

  function addRow(x = '', y = '') {
    const n = tbody.rows.length + 1;
    const mk = (key, v) => {
      const i = markMath(h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: String(v).replace('.', ',') }));
      i.dataset.field = `${keyPrefix}r${key}${n}`;
      i.setAttribute('aria-label', `${key} rad ${n}`);
      return i;
    };
    tbody.append(h('tr', {}, h('td', { textContent: String(n) }), h('td', {}, mk('x', x)), h('td', {}, mk('y', y))));
  }
  function setRows(rows) {
    tbody.replaceChildren();
    for (const [x, y] of rows) addRow(x, y);
  }
  function getRows() {
    return [...tbody.rows].map((tr) => {
      const [x, y] = [...tr.querySelectorAll('input')];
      return [readNumberText(x.value), readNumberText(y.value)];
    });
  }
  function rawRows() {
    return [...tbody.rows].map((tr) => [...tr.querySelectorAll('input')].map((i) => i.value.trim()));
  }
  function applyPaste() {
    const { rows, skipped } = parsePastedTableDetailed(paste.value, readNumberText);
    if (rows.length === 0) {
      err.show('Fant ingen tallpar i teksten du limte inn.');
      return false;
    }
    err.clear();
    setRows(rows);
    if (skipped.length) {
      err.show(`Hoppet over linje ${joinNo(skipped.map(String))} fordi ${skipped.length === 1 ? 'den ikke er' : 'de ikke er'} et tallpar. Sjekk tabellen.`);
    }
    return true;
  }
  // { rows } or { error }: rows where both cells are empty are ignored; at least min rows.
  function validate(min = 2) {
    const rows = [];
    const raw = rawRows();
    for (let i = 0; i < raw.length; i++) {
      const [xs, ys] = raw[i];
      if (xs === '' && ys === '') continue;
      const x = readNumberText(xs);
      const y = readNumberText(ys);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `Rad ${i + 1} er ikke fylt ut riktig.` };
      rows.push([x, y]);
    }
    if (rows.length < min) return { error: `Fyll ut minst ${min} rader med x og y.` };
    return { rows };
  }

  for (let i = 0; i < startRows; i++) addRow();
  addBtn.addEventListener('click', () => addRow());
  pasteBtn.addEventListener('click', applyPaste);
  return { table, tableBar, addBtn, pasteField, setRows, getRows, applyPaste, validate };
}
