// Shared sidebar widgets.
import * as ggb from './ggb.js';
import { getDecimals } from './settings.js';
import * as runTracker from './runTracker.js';
import { parseNumber } from '../lib/format.js';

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
    read() {
      const text = input.value.trim();
      let names = [];
      try { names = ggb.functionNames(); } catch { /* ignore */ }
      if (names.includes(text)) return { kind: 'existing', name: text };
      return { kind: 'new', expr: text };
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

export function contextFields() {
  const x = h('input', { id: 'ctx-x', type: 'text', placeholder: 'f.eks. antall år etter 2020', autocomplete: 'off' });
  const y = h('input', { id: 'ctx-y', type: 'text', placeholder: 'f.eks. antall innbyggere', autocomplete: 'off' });
  const el = h('div', { className: 'context' },
    h('div', { className: 'context-title', textContent: 'Hva betyr x og y? (valgfritt)' }),
    field('x er', x), field('y er', y));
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
    runTracker.restore(tracked);
    if (snapshot) {
      try {
        await ggb.setBase64(snapshot);
        ggb.setRounding(getDecimals());
      } catch (err) { console.error(err); }
    }
    errLine.show(GGB_ERROR);
  }
  return ok;
}
