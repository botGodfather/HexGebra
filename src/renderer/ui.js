// Shared sidebar widgets.
import * as ggb from './ggb.js';
import { getDecimals } from './settings.js';
import * as runTracker from './runTracker.js';
import { parseNumber, stripFunctionPrefix, validateFunctionName } from '../lib/format.js';

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...kids);
  return el;
}

function field(label, input, hint) {
  const wrap = h('div', { className: 'field' }, h('label', { htmlFor: input.id, textContent: label }), input);
  if (hint) wrap.append(h('div', { className: 'hint', textContent: hint }));
  return wrap;
}

export function functionCombo(id, label) {
  const input = h('input', { id, type: 'text', autocomplete: 'off' });
  const list = h('datalist', { id: id + '-list' });
  input.setAttribute('list', list.id);
  input.addEventListener('focus', () => {
    let names = [];
    try { names = ggb.functionNames(); } catch { /* applet not ready */ }
    list.replaceChildren(...names.map((n) => h('option', { value: n })));
  });
  const el = field(label, input, 'Skriv f.eks. -0,5x^2 + 12x + 20, eller velg en funksjon som finnes');
  el.append(list);
  return {
    el,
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

export function numberField(id, label, defaultValue) {
  const input = h('input', { id, type: 'text', inputMode: 'decimal', autocomplete: 'off' });
  if (defaultValue !== undefined && defaultValue !== null) input.value = String(defaultValue).replace('.', ',');
  return {
    el: field(label, input),
    read() { return parseNumber(input.value); },
  };
}

export function contextFields(idPrefix = 'ctx') {
  const x = h('input', { id: `${idPrefix}-ctx-x`, type: 'text', placeholder: 'f.eks. antall år etter 2020', autocomplete: 'off' });
  const y = h('input', { id: `${idPrefix}-ctx-y`, type: 'text', placeholder: 'f.eks. antall innbyggere', autocomplete: 'off' });
  x.dataset.field = 'X';
  y.dataset.field = 'Y';
  const el = h('div', { className: 'context' },
    h('div', { className: 'context-title', textContent: 'Hva betyr x og y? (valgfritt)' }),
    field('Navn på x-aksen', x), field('Navn på y-aksen', y));
  return {
    el,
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
    read() { return input.value.trim().replace(/\s*\(\s*x\s*\)\s*$/, ''); },
  };
}

// Checks a name typed for formId's new function before anything is changed. Returns null if it can
// be used (or is empty), else the message to show: an invalid name, or one an object the form does
// not own already has.
export function checkFunctionName(formId, name) {
  if (!name) return null;
  const bad = validateFunctionName(name);
  if (bad) return bad;
  runTracker.ensureSession();
  if (ggb.exists(name) && runTracker.ownedFunction(formId) !== name) return `Navnet ${name} er allerede i bruk.`;
  return null;
}

export function sentenceBox() {
  const el = h('div', { className: 'sentences' });
  function row(text) {
    const btn = h('button', { type: 'button', className: 'copy', textContent: 'Kopier' });
    let t = null;
    btn.addEventListener('click', async () => {
      let copied = true;
      try { await window.hexgebra.copyText(text); } catch (e) { console.error(e); copied = false; }
      btn.textContent = copied ? 'Kopiert!' : 'Kunne ikke kopiere';
      clearTimeout(t);
      t = setTimeout(() => { btn.textContent = 'Kopier'; }, 1500);
    });
    return h('div', { className: 'sentence' }, h('p', { textContent: text }), btn);
  }
  return {
    el,
    show({ main, examples }) {
      el.replaceChildren(row(main));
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
export function showView(v) {
  ggb.setView(v.xmin, v.xmax, v.ymin, v.ymax);
  const ax = ggb.getAxisLabels();
  ggb.setAxesAtEdge(!!ax.x && (v.ymin > 0 || v.ymax < 0), !!ax.y && (v.xmin > 0 || v.xmax < 0));
}
