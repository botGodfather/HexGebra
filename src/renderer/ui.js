// Shared sidebar widgets.
import * as ggb from './ggb.js';
import { getDecimals } from './settings.js';
import * as runTracker from './runTracker.js';
import { ownerText } from './tasks.js';
import {
  parseNumber, stripFunctionPrefix, validateFunctionName, isNumberExpression, normalizeExpression, echoExpression,
} from '../lib/format.js';
import { SYMBOLS, insertSymbol } from '../lib/symbols.js';
import { answerClip } from '../lib/clipboard.js';

// Copies a sentence; the answer part (if text ends with it) is underlined when pasted into Word.
export async function copySentence(text, answer = '') {
  const clip = answerClip(text, answer);
  if (window.hexgebra.copyRich) await window.hexgebra.copyRich(clip.text, clip.html);
  else await window.hexgebra.copyText(clip.text);
}

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...kids);
  return el;
}

export function field(label, input, hint) {
  const wrap = h('div', { className: 'field' }, h('label', { htmlFor: input.id, textContent: label }), input);
  if (hint) wrap.append(h('div', { className: 'hint', textContent: hint }));
  return wrap;
}

export const FUNCTION_HINT = 'Skriv x^2 for x². Komma eller punktum går bra.';

// The math field that last had focus: the symbol buttons insert there.
let lastMath = null;

// Marks input as a math field (the symbol buttons may insert into it).
export function markMath(input) {
  input.classList.add('math');
  input.addEventListener('focus', () => { lastMath = input; });
  return input;
}

const usable = (el) => !!el && el.isConnected && !el.disabled && el.offsetParent !== null;

// A row of symbol buttons (π, x², √, ...). A button inserts at the cursor of the math field that last
// had focus, or of fallback (an input, or a function returning one) if that field is hidden or
// disabled. mousedown is cancelled, so the field keeps its focus and cursor.
export function symbolBar(fallback) {
  const bar = h('div', { className: 'symbol-bar' });
  for (const sym of SYMBOLS) {
    const btn = h('button', { type: 'button', className: 'sym', textContent: sym.label, title: sym.title });
    btn.dataset.symbol = sym.label;
    btn.tabIndex = -1;
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      // The focused math field first (it keeps focus, as mousedown is cancelled; this also works when
      // the window itself has no focus and no focus event fired), then the one that had focus last.
      const active = document.activeElement;
      const focused = active && active.classList && active.classList.contains('math') ? active : null;
      const target = [focused, lastMath].find(usable) || (typeof fallback === 'function' ? fallback() : fallback);
      if (!usable(target)) return;
      const r = insertSymbol({ value: target.value, start: target.selectionStart, end: target.selectionEnd }, sym);
      target.value = r.value;
      target.focus();
      target.setSelectionRange(r.start, r.end);
      lastMath = target;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    });
    bar.append(btn);
  }
  return bar;
}

// A number typed in a field: a plain number ("1,5"), or a number expression with symbols ("π/2",
// "sqrt(2)", "5%") worked out by GeoGebra. NaN if it is neither (or GeoGebra is not ready).
export function readNumberText(text) {
  return readNumberInput(text).value;
}

// { value, shown }: the full-precision value for GeoGebra, and what a sentence echoes: the number
// itself for a plain number, the typed expression (echoExpression) otherwise.
export function readNumberInput(text) {
  const n = parseNumber(text);
  if (Number.isFinite(n) || !isNumberExpression(text)) return { value: n, shown: n };
  let value = NaN;
  try { value = ggb.evalNumber(normalizeExpression(text)); } catch { value = NaN; }
  return { value, shown: echoExpression(text) };
}

export function functionCombo(id, label, hint = FUNCTION_HINT) {
  const input = markMath(h('input', { id, type: 'text', autocomplete: 'off', spellcheck: false }));
  const list = h('datalist', { id: id + '-list' });
  input.setAttribute('list', list.id);
  input.addEventListener('focus', () => {
    let names = [];
    try { names = ggb.functionNames(); } catch { /* applet not ready */ }
    list.replaceChildren(...names.map((n) => h('option', { value: n })));
  });
  const el = field(label, input);
  el.append(list, symbolBar(input));
  if (hint) el.append(h('div', { className: 'hint', textContent: hint }));
  return {
    el,
    input,
    isEmpty() { return input.value.trim() === ''; },
    // An existing function is picked by its name ("f", or "f(x)"). Anything else is a new expression;
    // a typed "g(x) =" or "y =" in front of it is dropped.
    read() {
      const text = input.value.trim();
      let names = [];
      try { names = ggb.functionNames(); } catch { /* ignore */ }
      const bare = text.replace(/^(\w+)\s*\(\s*x\s*\)$/, '$1');
      if (names.includes(bare)) return { kind: 'existing', name: bare };
      return { kind: 'new', expr: stripFunctionPrefix(text) };
    },
  };
}

// A number field. With math: true it is a math field (symbol buttons may insert into it) and reads
// number expressions such as π/2 through GeoGebra; otherwise only plain numbers are read.
export function numberField(id, label, defaultValue, { math = false, key } = {}) {
  const input = h('input', { id, type: 'text', inputMode: 'decimal', autocomplete: 'off', spellcheck: false });
  if (key) input.dataset.field = key;
  if (math) markMath(input);
  if (defaultValue !== undefined && defaultValue !== null) input.value = String(defaultValue).replace('.', ',');
  return {
    el: field(label, input),
    input,
    isEmpty() { return input.value.trim() === ''; },
    read() { return math ? readNumberText(input.value) : parseNumber(input.value); },
    // { value, shown } (see readNumberInput); shown is what a sentence echoes.
    readEcho() { return math ? readNumberInput(input.value) : { value: parseNumber(input.value), shown: parseNumber(input.value) }; },
  };
}

// Two fields side by side.
export function pair(...fields) {
  return h('div', { className: 'pair' }, ...fields.map((f) => f.el || f));
}

// "Navn på x-aksen" / "Navn på y-aksen". keys are the data-field names; side: true puts them side by
// side without the title (the function section).
export function contextFields(idPrefix = 'ctx', { keys = ['X', 'Y'], side = false } = {}) {
  const x = h('input', { id: `${idPrefix}-ctx-x`, type: 'text', placeholder: side ? 'f.eks. år' : 'f.eks. antall år etter 2020', autocomplete: 'off' });
  const y = h('input', { id: `${idPrefix}-ctx-y`, type: 'text', placeholder: side ? 'f.eks. kroner' : 'f.eks. antall innbyggere', autocomplete: 'off' });
  x.dataset.field = keys[0];
  y.dataset.field = keys[1];
  const el = side
    ? h('div', { className: 'context' }, pair(field('Navn på x-aksen', x), field('Navn på y-aksen', y)))
    : h('div', { className: 'context' },
      h('div', { className: 'context-title', textContent: 'Hva betyr x og y? (valgfritt)' }),
      field('Navn på x-aksen', x), field('Navn på y-aksen', y));
  return {
    el,
    inputs: [x, y],
    read() {
      const out = {};
      if (x.value.trim()) out.X = x.value.trim();
      if (y.value.trim()) out.Y = y.value.trim();
      return out;
    },
  };
}

// Names the graph's axes after the context fields ("Navn på x-aksen" / "Navn på y-aksen"). An empty
// field leaves that axis label alone, unless this form set it earlier: then it is cleared. Call it
// inside safeRun after runTracker.begin(), so a failed run puts the labels back with the snapshot.
export function applyAxisLabels(formId, { X, Y }) {
  const cur = ggb.getAxisLabels();
  const mine = runTracker.axisLabelsOf(formId);
  const next = { ...cur };
  const set = { x: '', y: '' };
  for (const [axis, text] of [['x', X], ['y', Y]]) {
    if (text) { next[axis] = text; set[axis] = text; } else if (mine[axis] && cur[axis] === mine[axis]) next[axis] = '';
  }
  if (next.x !== cur.x || next.y !== cur.y) ggb.setAxisLabels(next.x, next.y);
  runTracker.setAxisLabelsOf(formId, set);
}

// Optional name for a new function ("K"). Empty means automatic. A typed "K(x)" is read as "K".
export function functionNameField(id, label = 'Navn på funksjonen', key = 'name') {
  const input = h('input', { id, type: 'text', placeholder: 'f.eks. K', autocomplete: 'off' });
  input.dataset.field = key;
  return {
    el: field(label, input),
    input,
    read() { return input.value.trim().replace(/\s*\(\s*x\s*\)\s*$/, ''); },
  };
}

// Checks a name typed for formId's new function before anything is changed. Returns null if it can
// be used (or is empty), else the message to show: an invalid name, or one an object the form does
// not own already has (naming its owner, see tasks.registerOwner: the function section and the
// regression share one "Navn på funksjonen" field, so this conflict has to be explained).
export function checkFunctionName(formId, name) {
  if (!name) return null;
  const bad = validateFunctionName(name);
  if (bad) return bad;
  runTracker.ensureSession();
  if (ggb.exists(name) && runTracker.ownedFunction(formId) !== name) {
    const owner = runTracker.ownerOfFunction(name);
    const text = owner && ownerText(owner);
    if (text) return `${name} er allerede brukt av ${text}.`;
    return `Navnet ${name} er allerede i bruk.`;
  }
  return null;
}

export function sentenceBox() {
  const el = h('div', { className: 'sentences' });
  function row(text, answer = '') {
    const btn = h('button', { type: 'button', className: 'copy', textContent: 'Kopier' });
    let t = null;
    btn.addEventListener('click', async () => {
      let copied = true;
      try { await copySentence(text, answer); } catch (e) { console.error(e); copied = false; }
      btn.textContent = copied ? 'Kopiert!' : 'Kunne ikke kopiere';
      clearTimeout(t);
      t = setTimeout(() => { btn.textContent = 'Kopier'; }, 1500);
    });
    return h('div', { className: 'sentence' }, h('p', { textContent: text }), btn);
  }
  return {
    el,
    clear() { el.replaceChildren(); },
    // mains: several answers, each in its own row with its own Kopier button (instead of main).
    // answer: the part of main that is underlined when it is pasted into Word.
    show({ main, mains, examples, answer }) {
      el.replaceChildren(...(mains ? mains.map((m) => row(m)) : [row(main, answer)]));
      if (examples && examples.length) {
        el.append(h('div', { className: 'examples-title', textContent: 'Flere formuleringer' }));
        for (const ex of examples) el.append(row(ex));
      }
    },
  };
}

export function errorLine() {
  const el = h('div', { className: 'error-line', role: 'alert', hidden: true });
  return {
    el,
    show(msg) { el.textContent = msg; el.hidden = false; },
    clear() { el.textContent = ''; el.hidden = true; },
  };
}

export const GGB_ERROR = 'GeoGebra forsto ikke uttrykket. Sjekk at det er skrevet riktig.';
export const RESTORE_ERROR = 'GeoGebra forsto ikke uttrykket, og konstruksjonen kunne ikke hentes tilbake. GeoGebra er tømt.';

// Runs fn (sync or async). A throw, a rejected promise, a GeoGebra cmd() that
// returned false, or fn returning false counts as failure: the construction is
// restored from a snapshot and the error line shows GGB_ERROR. Resolves to true on success.
export async function safeRun(errLine, fn) {
  errLine.clear();
  let snapshot = null;
  try { snapshot = ggb.getBase64(); } catch { /* applet not ready: fn will fail below */ }
  const tracked = runTracker.snapshot();
  const before = ggb.cmdFailureCount();
  let ok = true;
  try {
    // GeoGebra's regression window (question 10, "Vis regresjonsvinduet") covers the graphics view.
    // A run draws there, so the window is closed (the spreadsheet stays). safeRun is only called once
    // the run's input has been checked, so a refused input leaves the window open.
    if (ggb.dataAnalysisState().open) ggb.setPerspective('AGS');
    const r = await fn();
    if (r === false || ggb.cmdFailureCount() !== before) ok = false;
  } catch (err) {
    console.error(err);
    ok = false;
  }
  if (!ok) {
    let msg = GGB_ERROR;
    if (snapshot) {
      try {
        await ggb.setBase64(snapshot);
        runTracker.restore(tracked);
      } catch (err) {
        // Restore failed or timed out: last resort is an empty construction, so the app stays usable.
        console.error(err);
        msg = RESTORE_ERROR;
        try { ggb.newConstruction(); } catch (e) { console.error(e); }
        runTracker.reset();
      }
      try { ggb.setRounding(getDecimals()); } catch (err) { console.error(err); }
    } else {
      runTracker.restore(tracked);
    }
    errLine.show(msg);
  }
  return ok;
}

// Shows the view box {xmin, xmax, ymin, ymax} (via setCoordSystem, never ZoomIn). A labelled axis that
// falls outside the box is drawn at the edge, so its label is in the picture; otherwise it stays at 0.
// edges: true draws every axis outside the box at the edge, labelled or not (the regression model).
export function showView(v, { edges = false } = {}) {
  ggb.setView(v.xmin, v.xmax, v.ymin, v.ymax);
  const ax = ggb.getAxisLabels();
  ggb.setAxesAtEdge((edges || !!ax.x) && (v.ymin > 0 || v.ymax < 0), (edges || !!ax.y) && (v.xmin > 0 || v.xmax < 0));
}
