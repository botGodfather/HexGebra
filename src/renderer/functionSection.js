// "1 · Funksjonen fra oppgaven": the function, its optional name, its domain and the axis names.
// Questions 1-7 use all of it, question 8 only the name and axis-name fields, 9 and 10 none of it.
import {
  h, functionCombo, numberField, functionNameField, contextFields, pair,
} from './ui.js';
import { parseDomain } from '../lib/format.js';

export const NOT_IN_USE = 'Ikke i bruk for dette spørsmålet';
export const NAMES_ONLY = 'Bare navn og aksenavn brukes for dette spørsmålet';
export const NO_FUNCTION = 'Skriv inn funksjonen fra oppgaven øverst, under «1 · Funksjonen fra oppgaven».';
const DOMAIN_HINT = 'Står det ingen start og slutt i oppgaven? La begge stå tomme.';

export function createFunctionSection(prefix) {
  const combo = functionCombo(`${prefix}-fn`, 'f(x) =');
  combo.input.dataset.field = 'fn';
  const nameField = functionNameField(`${prefix}-name`);
  const aField = numberField(`${prefix}-a`, 'fra x =', undefined, { key: 'a' });
  const bField = numberField(`${prefix}-b`, 'til x =', undefined, { key: 'b' });
  const ctx = contextFields(prefix, { side: true });
  const note = h('div', { className: 'inactive-note', textContent: NOT_IN_USE, hidden: true });

  const domain = h('div', { className: 'domain' }, pair(aField, bField), h('div', { className: 'hint', textContent: DOMAIN_HINT }));
  const el = h('section', { className: 'fn-section' },
    h('h2', { textContent: '1 · Funksjonen fra oppgaven' }),
    note, combo.el, nameField.el, domain, ctx.el);
  el.dataset.section = 'function';

  // Parts that only questions 1-7 use, and parts question 8 uses too.
  const fnParts = [combo.el, domain];
  const nameParts = [nameField.el, ctx.el];

  function enable(parts, on) {
    for (const p of parts) {
      p.classList.toggle('inactive', !on);
      p.querySelectorAll('input, button, select').forEach((i) => { i.disabled = !on; });
    }
  }

  return {
    el,
    combo,
    nameField,
    // mode: 'full', 'names' or 'off' (see tasks.js).
    setMode(mode) {
      enable(fnParts, mode === 'full');
      enable(nameParts, mode !== 'off');
      note.hidden = mode === 'full';
      note.textContent = mode === 'names' ? NAMES_ONLY : NOT_IN_USE;
      el.classList.toggle('inactive-section', mode === 'off');
    },
    // Every input as typed (an answer is only valid for these).
    signature() { return [...el.querySelectorAll('input')].map((i) => i.value); },
    // The axis names ({X, Y}, empty ones left out).
    names() { return ctx.read(); },
    // Everything questions 1-7 need, or { error, focus? } (focus: the field to take the student to).
    read() {
      if (combo.isEmpty()) return { error: NO_FUNCTION, focus: combo.input };
      const dom = parseDomain(aField.input.value, bField.input.value);
      if (dom.error) return { error: dom.error };
      return { combo, nameField, domain: dom, ...ctx.read() };
    },
  };
}
