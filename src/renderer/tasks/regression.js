// Task "Regresjon (tabell)": x/y table -> spreadsheet cells, list liste1, fitted model and its graph.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerTask } from '../tasks.js';
import { contextFields, sentenceBox, errorLine, safeRun } from '../ui.js';
import { getDecimals } from '../settings.js';
import { parseNumber, parsePastedTableDetailed, displayExpression, nextFunctionName } from '../../lib/format.js';
import { regressionCells, regressionList, fit, viewBox } from '../../lib/commands.js';
import { regressionSentence } from '../../lib/sentences.js';

const START_ROWS = 5;
const LIST_BASE = 'liste1';
const MODELS = [
  ['lineær', 'Lineær'],
  ['eksponentiell', 'Eksponentiell'],
  ['andregrad', 'Andregrad'],
  ['potens', 'Potens'],
];

function freeLabel(base) {
  if (!ggb.exists(base)) return base;
  for (let i = 1; ; i++) if (!ggb.exists(`${base}_${i}`)) return `${base}_${i}`;
}

export const OVERWRITE_QUESTION = 'Regnearket har allerede tall i kolonne A/B. Vil du erstatte dem?';

const joinNo = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`);

// GeoGebra leaves the spreadsheet scrolled sideways after the perspective switch (columns A-C
// off-screen), and its API has no scroll call. Reset the pane's scroll container so A1 is in view.
export function scrollSpreadsheetToA1() {
  document.querySelectorAll('.spreadsheetScrollOverlay').forEach((e) => { e.scrollLeft = 0; e.scrollTop = 0; });
}

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
}

export function createRegressionForm(container, formId = 'regresjon') {
  const model = el('select', { id: `${formId}-model` });
  model.dataset.field = 'model';
  for (const [v, t] of MODELS) model.add(new Option(t, v));
  const modelField = el('div', { className: 'field' }, el('label', { htmlFor: model.id, textContent: 'Modell' }), model);

  const tbody = el('tbody');
  const table = el('table', { className: 'data-table' },
    el('thead', {}, el('tr', {}, el('th', { textContent: '#' }), el('th', { textContent: 'x' }), el('th', { textContent: 'y' }))),
    tbody);
  const addBtn = el('button', { type: 'button', textContent: '+ rad' });

  const paste = el('textarea', {
    id: `${formId}-paste`,
    rows: 3,
    placeholder: 'Lim inn tabellen her (x og y fra Excel, eller x-verdiene på én linje og y-verdiene på neste)',
  });
  paste.dataset.field = 'paste';
  const pasteBtn = el('button', { type: 'button', textContent: 'Fyll tabellen' });
  const pasteField = el('div', { className: 'field' }, el('label', { htmlFor: paste.id, textContent: 'Lim inn fra tabell' }), paste, pasteBtn);

  const ctx = contextFields(formId);
  const btn = el('button', { type: 'button', textContent: 'Lag modell' });
  const err = errorLine();
  const sentences = sentenceBox();

  function addRow(x = '', y = '') {
    const n = tbody.rows.length + 1;
    const mk = (key, v) => {
      const i = el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: String(v).replace('.', ',') });
      i.dataset.field = `${key}${n}`;
      i.setAttribute('aria-label', `${key} rad ${n}`);
      return i;
    };
    tbody.append(el('tr', {}, el('td', { textContent: String(n) }), el('td', {}, mk('x', x)), el('td', {}, mk('y', y))));
  }
  function setRows(rows) {
    tbody.replaceChildren();
    for (const [x, y] of rows) addRow(x, y);
  }
  function getRows() {
    return [...tbody.rows].map((tr) => {
      const [x, y] = [...tr.querySelectorAll('input')];
      return [parseNumber(x.value), parseNumber(y.value)];
    });
  }
  function rawRows() {
    return [...tbody.rows].map((tr) => [...tr.querySelectorAll('input')].map((i) => i.value.trim()));
  }
  function applyPaste() {
    const { rows, skipped } = parsePastedTableDetailed(paste.value);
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

  for (let i = 0; i < START_ROWS; i++) addRow();
  addBtn.addEventListener('click', () => addRow());
  pasteBtn.addEventListener('click', applyPaste);

  // Returns {rows} or {error}. Rows where both cells are empty are ignored.
  function validate(m) {
    const rows = [];
    const raw = rawRows();
    for (let i = 0; i < raw.length; i++) {
      const [xs, ys] = raw[i];
      if (xs === '' && ys === '') continue;
      const x = parseNumber(xs);
      const y = parseNumber(ys);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `Rad ${i + 1} er ikke fylt ut riktig.` };
      rows.push([x, y]);
    }
    const min = m === 'andregrad' ? 3 : 2;
    if (rows.length < min) return { error: `Fyll ut minst ${min} rader med x og y.` };
    if (m === 'eksponentiell' && rows.some(([, y]) => !(y > 0))) return { error: 'Eksponentiell modell krever at alle y-verdier er større enn 0.' };
    if (m === 'potens' && rows.some(([x, y]) => !(x > 0 && y > 0))) return { error: 'Potensmodell krever at alle x- og y-verdier er større enn 0.' };
    return { rows };
  }

  const form = { run, setRows, getRows, applyPaste, setModel: (v) => { model.value = v; } };

  async function run() {
    const m = model.value;
    const v = validate(m);
    if (v.error) {
      err.show(v.error);
      return false;
    }
    const rows = v.rows;
    const d = getDecimals();
    const { X, Y } = ctx.read();

    // Cells A1..Bn this form did not make (typed by hand, or from an opened file) are only replaced
    // after asking.
    try {
      runTracker.ensureSession();
      const mine = new Set(runTracker.labelsOf(formId));
      const targets = regressionCells(rows).map((c) => c.split('=')[0]);
      if (targets.some((c) => ggb.exists(c) && !mine.has(c)) && !confirm(OVERWRITE_QUESTION)) return false;
    } catch (e) {
      console.error(e);
      err.show('GeoGebra er ikke klar.');
      return false;
    }

    let out = null;
    const ok = await safeRun(err, () => {
      ggb.setPerspective('AGS');
      // The old list depends on the old cells and the fitted function depends on the list. Emptying the
      // list first lets runTracker.begin delete the cells without cascading to the list or the function.
      let list = runTracker.ownedList(formId);
      if (list) ggb.cmd(`${list}={}`);
      runTracker.begin(formId);
      const failures = ggb.cmdFailureCount();

      const cells = regressionCells(rows);
      for (const c of cells) ggb.cmd(c);
      runTracker.record(formId, cells.map((c) => c.split('=')[0]));

      if (!list) list = freeLabel(LIST_BASE);
      ggb.cmd(regressionList(list, rows.length));
      runTracker.setOwnedList(formId, list); // restored with the tracker if the run fails

      // A new name is chosen against all objects (lines are named f, g, ... too).
      let name = runTracker.ownedFunction(formId);
      if (!name) name = nextFunctionName(ggb.allNames());
      ggb.cmd(fit(name, list, m));
      if (ggb.cmdFailureCount() !== failures) return false;
      runTracker.setOwnedFunction(formId, name);

      // Read at full precision: displayExpression does the only rounding (and keeps a growth base
      // close to 1 from showing as 1).
      const shown = ggb.valueStringExact(name, d);
      if (!shown || /\?|NaN|undefined/.test(shown)) return false;
      out = { expr: displayExpression(shown, d), name };

      const xs = rows.map((r) => r[0]);
      const box = viewBox(Math.min(...xs), Math.max(...xs), rows.map((r) => r[1]));
      ggb.setView(box.xmin, box.xmax, box.ymin, box.ymax);
    });
    if (!ok) return false;
    // The pane lays out and scrolls asynchronously after the perspective switch, so reset it afterwards.
    await new Promise((r) => setTimeout(r, 300));
    scrollSpreadsheetToA1();
    sentences.show(regressionSentence({ expr: out.expr, name: out.name, model: m, X, Y }));
    return true;
  }

  btn.addEventListener('click', run);
  container.append(modelField, table, addBtn, pasteField, ctx.el, btn, err.el, sentences.el);
  return form;
}

registerTask({
  id: 'regresjon',
  title: 'Regresjon (tabell)',
  mount(container) { createRegressionForm(container, 'regresjon'); },
});
