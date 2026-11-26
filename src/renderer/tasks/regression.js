// Question 10 "Regresjonsanalyse (finn modell fra tabell)": x/y table -> spreadsheet cells, list liste1, fitted
// model and its graph. The model's name and the axis names come from section 1.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import {
  createDataTable, mayWriteCells as mayWrite, cellsOf, takeCells, hideCells, scrollSpreadsheetToA1, settle,
} from '../sheet.js';
import { getDecimals } from '../settings.js';
import { displayExpression, formatExact, ggbNumber } from '../../lib/format.js';
import { regressionCells, regressionList, fit, modelViewBox } from '../../lib/commands.js';
import { regressionSentence } from '../../lib/sentences.js';
import {
  eligibleModels, chooseModel, r2Summary, xStart, shiftRows, turnsInside,
} from '../../lib/models.js';
import { h, safeRun, applyAxisLabels, showView } from '../ui.js';
import { MODEL_ICONS, icon } from '../icons.js';
import { ownFunctionName, newFunctionName, freeLabel, FN_ID } from './shared.js';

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
// What each model is for, under its name in the model list.
const MODEL_HINTS = {
  [AUTO]: 'HexGebra prøver alle og velger den som passer best',
  'lineær': 'Fast økning per x, «lineær modell», rett linje',
  eksponentiell: 'Fast prosent per x, «vekstfaktor», «eksponentiell»',
  andregrad: 'Har et toppunkt eller bunnpunkt, «andregradsfunksjon»',
  potens: 'Formen a · xᵇ, «potensfunksjon»',
};
export const AUTO_FAILED = 'Fant ingen modell som passer automatisk. Velg en modell i listen.';

// Auto mode: fits every model the data allows under a temporary name, reads R² from GeoGebra
// (RSquare) and deletes the trial fit again. A trial GeoGebra refuses is skipped, not a failure.
function trialFits(list, rows) {
  const results = [];
  // Andregrad only when the points turn inside the table (see models.turnsInside).
  for (const m of eligibleModels(rows).filter((k) => k !== 'andregrad' || turnsInside(rows))) {
    const trial = freeLabel(TRIAL_BASE);
    let r2 = NaN;
    if (ggb.tryCmd(fit(trial, list, m))) {
      r2 = ggb.value(`RSquare(${list}, ${trial})`);
    }
    if (ggb.exists(trial)) ggb.del(trial);
    results.push({ model: m, r2 });
  }
  return results;
}

export const OVERWRITE_QUESTION = 'Regnearket har allerede tall i kolonne A/B. Vil du erstatte dem?';
const NOTHING_DONE = 'Ingenting ble endret i GeoGebra. Sjekk feltene og prøv igjen.';
export const NOT_REPLACED = 'Ingenting ble endret. Tallene i kolonne A/B står som før.';
export const SHOW_WINDOW_LABEL = 'Vis regresjonsvinduet';
export const tinyStart = (x0) => `Startverdien i modellen er verdien når x = 0, og den er så liten at den vises som 0. Kryss av for «Regn x fra ${formatExact(x0)}».`;
const TRIAL_LIST = 'hexTrialListe';
// The model in GeoGebra's Regression enum, and the name its "Regresjonsmodell" list shows (nb).
const GGB_REGRESSION = { 'lineær': 'LINEAR', eksponentiell: 'GROWTH', andregrad: 'POLY', potens: 'POW' };
const GGB_MODEL_TEXT = { 'lineær': 'Lineær', eksponentiell: 'Eksponentiell', andregrad: 'Polynom', potens: 'Potens' };
const tooManyRows = (n) => `Tabellen har for mange rader til å vise i regnearket. Marker A1:B${n} og velg Regresjonsanalyse selv.`;
const windowFailed = (n) => `Klarte ikke å åpne regresjonsvinduet. Marker A1:B${n} i regnearket og velg verktøyet «Regresjonsanalyse».`;

export { scrollSpreadsheetToA1 };

export function createRegressionForm(container, env, formId = 'regresjon') {
  const err = env.err;
  const model = h('select', { id: `${env.prefix}-model` });
  model.dataset.field = 'model';
  for (const [v, t] of MODELS) model.add(new Option(t, v));
  // The models as a list with a small curve each; the select (hidden) holds the choice.
  model.hidden = true;
  const options = MODELS.map(([v, t]) => {
    const [name, formula] = t.split(/ \((.*)\)$/);
    const btn = h('button', { type: 'button', className: 'model-option', role: 'radio' },
      h('span', { className: 'model-text' },
        h('span', { className: 'model-name', textContent: formula ? `${name} (${formula})` : name }),
        h('span', { className: 'model-hint', textContent: MODEL_HINTS[v] })),
      icon(MODEL_ICONS[v === AUTO ? 'auto' : v], 'icon model-icon'));
    btn.dataset.model = v;
    btn.addEventListener('click', () => { model.value = v; syncModel(); });
    return btn;
  });
  function syncModel() {
    for (const b of options) {
      const on = b.dataset.model === model.value;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-checked', String(on));
    }
  }
  const picker = h('div', { className: 'model-list', role: 'radiogroup' }, ...options);
  picker.setAttribute('aria-label', 'Modell');
  const modelField = h('div', { className: 'field' }, h('label', { textContent: 'Modell' }), picker, model);
  syncModel();

  const r2Line = h('div', { className: 'r2-line' });
  const data = createDataTable({ prefix: env.prefix, err });
  const { setRows, getRows, applyPaste } = data;

  // x-values far from 0 (years): "Regn x fra 2010" counts x from the first x-value, the way the exam
  // does it. It is only shown for such tables, ticked at first; unticked, the x-values go into
  // GeoGebra as they are, as in GeoGebra itself.
  const shift = h('input', { type: 'checkbox', id: `${env.prefix}-shift`, checked: true });
  shift.dataset.field = 'shift';
  const shiftText = h('span');
  const shiftRow = h('label', { className: 'check-row', htmlFor: shift.id, hidden: true }, shift, shiftText);
  const shiftHint = h('div', { className: 'hint', hidden: true });
  function refreshShift() {
    const v = data.validate(2);
    const x0 = v.error ? null : xStart(v.rows);
    shiftRow.hidden = x0 === null;
    shiftHint.hidden = x0 === null;
    if (x0 === null) return;
    shiftText.textContent = `Regn x fra ${formatExact(x0)}`;
    shiftHint.textContent = `x = 0 blir ${formatExact(x0)}, så x er antall år (eller perioder) etter ${formatExact(x0)}, slik oppgavene ofte sier. Uten krysset brukes tallene i tabellen som de er.`;
  }

  // Returns {rows, from} or {error}: rows as they go into the spreadsheet (x counted from `from` when
  // "Regn x fra" is ticked, else from is null). Rows where both cells are empty are ignored.
  function validate(m) {
    // Auto needs 2 rows; models the data does not allow are skipped there instead of refused.
    const v = data.validate(m === 'andregrad' ? 3 : 2);
    if (v.error) return v;
    refreshShift();
    const start = xStart(v.rows);
    const from = start !== null && shift.checked ? start : null;
    const rows = from === null ? v.rows : shiftRows(v.rows, from);
    if (m === 'eksponentiell' && rows.some(([, y]) => !(y > 0))) return { error: 'Eksponentiell modell krever at alle y-verdier er større enn 0.' };
    if (m === 'potens' && rows.some(([x, y]) => !(x > 0 && y > 0))) {
      return { error: from === null ? 'Potensmodell krever at alle x- og y-verdier er større enn 0.' : `Potensmodell krever at alle x-verdier er større enn 0. Fjern krysset for «Regn x fra ${formatExact(from)}».` };
    }
    return { rows, from, start };
  }

  const showBtn = h('button', { type: 'button', className: 'secondary-btn', textContent: SHOW_WINDOW_LABEL });
  showBtn.dataset.action = 'regression-window';
  data.table.addEventListener('input', refreshShift);
  // A paste fills the table without input events.
  data.pasteField.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') refreshShift(); });
  const form = {
    run,
    showWindow,
    setRows: (rows) => { setRows(rows); refreshShift(); },
    getRows,
    applyPaste: () => { const ok = applyPaste(); refreshShift(); return ok; },
    setShift: (on) => { shift.checked = on; },
    setModel: (v) => { model.value = v; syncModel(); }, lastWindow: null, lastShow: Promise.resolve(false) };

  // Cells A1..Bn this form did not make (typed by hand, from an opened file or from another question)
  // and the other table questions' tables are only replaced after asking (OVERWRITE_QUESTION for
  // A/B). Resolves false if the student said no (the message is shown).
  function mayWriteCells(rows) {
    return mayWrite(err, formId, cellsOf(regressionCells(rows)), { notReplaced: NOT_REPLACED });
  }

  // Writes the rows to A1..Bn as the form's own cells (another table question's table is removed).
  // Call inside safeRun after runTracker.begin. False if that table could not be removed.
  function writeCells(rows) {
    const cells = regressionCells(rows);
    if (!takeCells(formId, cellsOf(cells))) return false;
    for (const c of cells) ggb.cmd(c);
    runTracker.claim(formId, cellsOf(cells));
    // The cells are in the spreadsheet; the algebra view shows only the list and the model.
    hideCells(cellsOf(cells));
    return true;
  }

  // "Vis regresjonsvinduet": the table into A/B (like "Gjør det i GeoGebra") and GeoGebra's own
  // two-variable regression window on A1:An / B1:Bn with the model picked. No model function is made.
  // It runs as the panel's one job, like "Gjør det i GeoGebra" (both buttons are disabled meanwhile).
  env.lock(showBtn);
  function showWindow() {
    return env.exclusive(async () => {
      const ok = await showWindowInner();
      if (!ok && err.el.hidden) err.show(NOTHING_DONE);
      return ok;
    });
  }

  // The table and model of the last run's answer (see showWindowInner).
  let lastRun = null;

  async function showWindowInner() {
    const m = model.value;
    const auto = m === AUTO;
    form.lastWindow = null;
    err.clear();
    r2Line.textContent = '';
    const v = validate(m);
    if (v.error) { err.show(v.error); return false; }
    const rows = v.rows;
    if (!(await mayWriteCells(rows))) return false;

    let chosen = m;
    let summary = '';
    let noModel = false;
    const ok = await safeRun(err, () => {
      ggb.setPerspective('AGS');
      // The form's list (from "Gjør det i GeoGebra") is emptied first, so runTracker.begin can delete
      // the old cells without cascading, and then filled from the new cells, so its model follows.
      const list = runTracker.ownedList(formId);
      if (list) ggb.cmd(`${list}={}`);
      runTracker.begin(formId);
      const failures = ggb.cmdFailureCount();
      if (!writeCells(rows)) return false;
      if (list) ggb.cmd(regressionList(list, rows.length));
      if (ggb.cmdFailureCount() !== failures) return false;
      if (auto) {
        // The same choice as the automatic model of "Gjør det i GeoGebra", on a temporary list.
        const tmp = freeLabel(TRIAL_LIST);
        ggb.cmd(regressionList(tmp, rows.length));
        if (ggb.cmdFailureCount() !== failures) return false;
        const results = trialFits(tmp, rows);
        ggb.del(tmp);
        chosen = chooseModel(results);
        if (!chosen) { noModel = true; return false; }
        summary = r2Summary(results, chosen);
      }
      return true;
    });
    if (!ok) {
      if (noModel) err.show(AUTO_FAILED);
      return false;
    }
    // The cells (and the form's list) were rewritten: the remembered answer of question 10 is stale,
    // unless they hold the same table with the same model as that answer (the window is then only
    // opened to show the method, e.g. for a screenshot).
    if (JSON.stringify([rows, m]) !== lastRun) env.clearSentence();
    const opened = await ggb.openTwoVarAnalysis(rows.length);
    if (!opened.ok) {
      // A window left open on other cells would mislead: it is closed (the spreadsheet stays).
      try { ggb.setMode(0); ggb.setPerspective('AGS'); } catch { /* ignore */ }
      err.show(opened.reason === 'rows' ? tooManyRows(rows.length) : windowFailed(rows.length));
      return false;
    }
    const regression = GGB_REGRESSION[chosen];
    const picked = await ggb.selectRegression(regression, 2);
    try { ggb.setMode(0); } catch { /* ignore */ }
    const shownName = ggb.regressionOptionText(regression) || GGB_MODEL_TEXT[chosen];
    r2Line.textContent = [summary, picked ? '' : `Velg «${shownName}» i Regresjonsmodell.`].filter(Boolean).join(' ');
    form.lastWindow = { model: chosen, regression, picked };
    return true;
  }
  // lastShow: the promise of the last click (the selftests wait for it).
  showBtn.addEventListener('click', () => { form.lastShow = showWindow(); });

  async function run() {
    const m = model.value;
    const auto = m === AUTO;
    r2Line.textContent = '';
    const v = validate(m);
    if (v.error) {
      err.show(v.error);
      return false;
    }
    const { rows, from, start } = v;
    const d = getDecimals();
    const { X, Y } = env.fn.names();
    const wanted = newFunctionName(err, formId, { read: () => ({ kind: 'new' }) }, env.fn.nameField);
    if (wanted === false) return false;

    if (!(await mayWriteCells(rows))) return false;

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

      if (!writeCells(rows)) return false;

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

      // The data, the model across the whole picture and the axes where 0 is near the data.
      showView(modelViewBox(rows, (x) => ggb.value(`${name}(${ggbNumber(x)})`)), { edges: true });
    });
    if (!ok) {
      if (noModel) err.show(AUTO_FAILED);
      return false;
    }
    // The pane lays out and scrolls asynchronously after the perspective switch, so reset it afterwards.
    await settle();
    // A compact spreadsheet (just the rows of the table) under the algebra view, the graph large.
    try { await ggb.compactTableLayout(rows.length, 2); } catch (e) { console.error(e); }
    scrollSpreadsheetToA1();
    r2Line.textContent = out.summary;
    env.show(regressionSentence({ expr: out.expr, name: out.name, model: out.model, X, Y, r2: out.r2, bestR2: out.bestR2, from }), [out.name]);
    lastRun = JSON.stringify([rows, m]);
    // Unticked, a growth model fitted to years has a start value (the value in year 0) too small to show.
    if (from === null && start !== null && /=\s*-?0 ·/.test(out.expr)) err.show(tinyStart(start));
    return true;
  }

  // The wizard (wizard.js) shows these in two steps: the table, then the model.
  const tableStep = [data.table, data.tableBar, data.addBtn, data.pasteField, shiftRow, shiftHint];
  for (const el of tableStep) el.dataset.wizardStep = 'Skriv inn tabellen';
  data.table.dataset.wizardHint = 'Skriv x-verdiene i venstre kolonne og y-verdiene i høyre, slik tabellen i oppgaven er. Du kan også lime inn hele tabellen i feltet «Lim inn fra tabell».';
  for (const el of [modelField, showBtn, r2Line]) el.dataset.wizardStep = 'Hvilken modell?';
  modelField.dataset.wizardHint = 'Står det i oppgaven hvilken modell du skal bruke (f.eks. «på formen a · xᵇ»), velg den. Ellers velger HexGebra modellen som passer best.';
  container.append(...tableStep, modelField, showBtn, r2Line);
  return form;
}

registerQuestion({
  id: 'regresjon',
  n: 11,
  title: 'Regresjonsanalyse (finn modell fra tabell)',
  example: 'Bruk regresjon til å finne en modell',
  section1: 'names',
  owners: { regresjon: 'modellen fra regresjonen (spørsmål 11)' },
  create(body, env) { return createRegressionForm(body, env, 'regresjon'); },
});
