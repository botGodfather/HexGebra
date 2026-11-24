// Question 8 "Finn modell fra tabell (regresjon)": x/y table -> spreadsheet cells, list liste1, fitted
// model and its graph. The model's name and the axis names come from section 1.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { askUser } from '../dialog.js';
import { safeRun, applyAxisLabels, showView, symbolBar, markMath, readNumberText } from '../ui.js';
import { getDecimals } from '../settings.js';
import { parsePastedTableDetailed, displayExpression } from '../../lib/format.js';
import { regressionCells, regressionList, fit, viewBox } from '../../lib/commands.js';
import { regressionSentence } from '../../lib/sentences.js';
import { eligibleModels, chooseModel, r2Summary } from '../../lib/models.js';
import { ownFunctionName, newFunctionName, FN_ID } from './graph.js';

const START_ROWS = 5;
const LIST_BASE = 'liste1';
const TRIAL_BASE = 'hexTrial';
const AUTO = 'auto';
const MODELS = [
  [AUTO, 'Automatisk (beste R²)'],
  ['lineær', 'Lineær (y = ax + b)'],
  ['eksponentiell', 'Eksponentiell (y = a · bˣ)'],
  ['andregrad', 'Andregrad (y = ax² + bx + c)'],
  ['potens', 'Potens (y = a · xᵇ)'],
];
export const AUTO_FAILED = 'Fant ingen modell som passer automatisk. Velg en modell i listen.';

// Auto mode: fits every model the data allows under a temporary name, reads R² from GeoGebra
// (RSquare) and deletes the trial fit again. A trial GeoGebra refuses is skipped, not a failure.
function trialFits(list, rows) {
  const a = ggb.getApplet();
  const results = [];
  for (const m of eligibleModels(rows)) {
    const trial = freeLabel(TRIAL_BASE);
    let r2 = NaN;
    if (a.evalCommand(fit(trial, list, m))) {
      r2 = ggb.value(`RSquare(${list}, ${trial})`);
    }
    if (ggb.exists(trial)) ggb.del(trial);
    results.push({ model: m, r2 });
  }
  return results;
}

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

export function createRegressionForm(container, env, formId = 'regresjon') {
  const err = env.err;
  const model = el('select', { id: `${env.prefix}-model` });
  model.dataset.field = 'model';
  for (const [v, t] of MODELS) model.add(new Option(t, v));
  const modelField = el('div', { className: 'field' }, el('label', { htmlFor: model.id, textContent: 'Modell' }), model);

  const tbody = el('tbody');
  const table = el('table', { className: 'data-table' },
    el('thead', {}, el('tr', {}, el('th', { textContent: '#' }), el('th', { textContent: 'x' }), el('th', { textContent: 'y' }))),
    tbody);
  const addBtn = el('button', { type: 'button', textContent: '+ rad' });

  const paste = el('textarea', {
    id: `${env.prefix}-paste`,
    rows: 3,
    placeholder: 'Lim inn tabellen her (x og y fra Excel, eller x-verdiene på én linje og y-verdiene på neste)',
  });
  paste.dataset.field = 'paste';
  const pasteBtn = el('button', { type: 'button', textContent: 'Fyll tabellen' });
  markMath(paste);
  const pasteField = el('div', { className: 'field' }, el('label', { htmlFor: paste.id, textContent: 'Lim inn fra tabell' }), paste,
    symbolBar(paste), pasteBtn);
  const r2Line = el('div', { className: 'r2-line' });
  // The table's symbol bar inserts into the cell that last had focus (else the first x cell).
  const tableBar = symbolBar(() => tbody.querySelector('input'));

  function addRow(x = '', y = '') {
    const n = tbody.rows.length + 1;
    const mk = (key, v) => {
      const i = markMath(el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: String(v).replace('.', ',') }));
      i.dataset.field = `r${key}${n}`;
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
      const x = readNumberText(xs);
      const y = readNumberText(ys);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `Rad ${i + 1} er ikke fylt ut riktig.` };
      rows.push([x, y]);
    }
    // Auto needs 2 rows; models the data does not allow are skipped there instead of refused.
    const min = m === 'andregrad' ? 3 : 2;
    if (rows.length < min) return { error: `Fyll ut minst ${min} rader med x og y.` };
    if (m === 'eksponentiell' && rows.some(([, y]) => !(y > 0))) return { error: 'Eksponentiell modell krever at alle y-verdier er større enn 0.' };
    if (m === 'potens' && rows.some(([x, y]) => !(x > 0 && y > 0))) return { error: 'Potensmodell krever at alle x- og y-verdier er større enn 0.' };
    return { rows };
  }

  const form = { run, setRows, getRows, applyPaste, setModel: (v) => { model.value = v; } };

  async function run() {
    const m = model.value;
    const auto = m === AUTO;
    r2Line.textContent = '';
    const v = validate(m);
    if (v.error) {
      err.show(v.error);
      return false;
    }
    const rows = v.rows;
    const d = getDecimals();
    const { X, Y } = env.fn.names();
    const wanted = newFunctionName(err, formId, { read: () => ({ kind: 'new' }) }, env.fn.nameField);
    if (wanted === false) return false;

    // Cells A1..Bn this form did not make (typed by hand, or from an opened file) are only replaced
    // after asking.
    try {
      runTracker.ensureSession();
      const mine = new Set(runTracker.labelsOf(formId));
      const targets = regressionCells(rows).map((c) => c.split('=')[0]);
      if (targets.some((c) => ggb.exists(c) && !mine.has(c)) && !(await askUser({ text: OVERWRITE_QUESTION, yes: 'Erstatt', no: 'Avbryt', danger: true }))) return false;
    } catch (e) {
      console.error(e);
      err.show('GeoGebra er ikke klar.');
      return false;
    }

    let out = null;
    let noModel = false;
    const ok = await safeRun(err, () => {
      ggb.setPerspective('AGS');
      // The old list depends on the old cells and the fitted function depends on the list. Emptying the
      // list first lets runTracker.begin delete the cells without cascading to the list or the function.
      let list = runTracker.ownedList(formId);
      if (list) ggb.cmd(`${list}={}`);
      runTracker.begin(formId);
      applyAxisLabels(FN_ID, { X, Y });
      const failures = ggb.cmdFailureCount();

      const cells = regressionCells(rows);
      for (const c of cells) ggb.cmd(c);
      runTracker.record(formId, cells.map((c) => c.split('=')[0]));

      if (!list) list = freeLabel(LIST_BASE);
      ggb.cmd(regressionList(list, rows.length));
      runTracker.setOwnedList(formId, list); // restored with the tracker if the run fails

      if (ggb.cmdFailureCount() !== failures) return false;

      let chosen = m;
      let results = null;
      if (auto) {
        results = trialFits(list, rows);
        chosen = chooseModel(results);
        if (!chosen) { noModel = true; return false; }
      }

      // Only the chosen model is kept, under the form's own function name.
      const name = ownFunctionName(formId, wanted);
      if (ggb.cmdFailureCount() !== failures) return false;
      ggb.cmd(fit(name, list, chosen));
      if (ggb.cmdFailureCount() !== failures) return false;
      runTracker.setOwnedFunction(formId, name);

      // Read at full precision: displayExpression does the only rounding (and keeps a growth base
      // close to 1 from showing as 1).
      const shown = ggb.valueStringExact(name, d);
      if (!shown || /\?|NaN|undefined/.test(shown)) return false;
      out = {
        expr: displayExpression(shown, d),
        name,
        model: chosen,
        r2: auto ? results.find((r) => r.model === chosen).r2 : undefined,
        bestR2: auto ? Math.max(...results.map((r) => r.r2).filter(Number.isFinite)) : undefined,
        summary: auto ? r2Summary(results, chosen) : '',
      };

      const xs = rows.map((r) => r[0]);
      const box = viewBox(Math.min(...xs), Math.max(...xs), rows.map((r) => r[1]));
      showView(box);
    });
    if (!ok) {
      if (noModel) err.show(AUTO_FAILED);
      return false;
    }
    // The pane lays out and scrolls asynchronously after the perspective switch, so reset it afterwards.
    await new Promise((r) => setTimeout(r, 300));
    scrollSpreadsheetToA1();
    r2Line.textContent = out.summary;
    env.show(regressionSentence({ expr: out.expr, name: out.name, model: out.model, X, Y, r2: out.r2, bestR2: out.bestR2 }), [out.name]);
    return true;
  }

  container.append(modelField, table, tableBar, addBtn, pasteField, r2Line);
  return form;
}

registerQuestion({
  id: 'regresjon',
  n: 8,
  title: 'Finn modell fra tabell (regresjon)',
  example: 'Bruk regresjon til å finne en modell',
  section1: 'names',
  create(body, env) { return createRegressionForm(body, env, 'regresjon'); },
});
