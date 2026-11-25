// "1 · Funksjonen fra oppgaven": the function, its optional name, its domain and the axis names.
// Most questions use all of it; some only the name and axis-name fields ('names'), one only the
// axis names ('axes'), and some none of it ('off'). See tasks.js. The parts not in use are hidden.
import {
  h, functionCombo, numberField, functionNameField, contextFields, pair,
} from './ui.js';
import { parseDomain } from '../lib/format.js';

export const NOT_IN_USE = 'Ikke i bruk for dette spørsmålet';
export const NAMES_ONLY = 'Bare navn og aksenavn brukes for dette spørsmålet';
export const AXES_ONLY = 'Bare aksenavnene brukes for dette spørsmålet';
// Just f(x) = (tilbakemelding 12: the y in "y = f(x)" was clutter; students know f(x) is the y-value).
export const FN_LABEL = 'f(x) =';
export const FN_HINT = 'Skriv x^2 for x². Komma eller punktum går bra.';
export const NO_FUNCTION = 'Skriv inn funksjonen fra oppgaven øverst, under «1 · Funksjonen fra oppgaven».';
const DOMAIN_HINT = 'Står det ingen start og slutt i oppgaven? La begge stå tomme.';

export function createFunctionSection(prefix) {
  const combo = functionCombo(`${prefix}-fn`, FN_LABEL, FN_HINT);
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

  // The function and its domain ('full' only), the name field ('full' and 'names') and the axis
  // names (all but 'off').
  const fnParts = [combo.el, domain];
  const nameParts = [nameField.el];
  const axisParts = [ctx.el];

  // Parts a question does not use are hidden (and disabled, so they cannot be reached), which leaves
  // only the heading and the note for a question that uses none of section 1.
  function enable(parts, on) {
    for (const p of parts) {
      p.hidden = !on;
      p.querySelectorAll('input, button, select').forEach((i) => { i.disabled = !on; });
    }
  }

  const inputs = [...el.querySelectorAll('input')];

  return {
    el,
    combo,
    nameField,
    // mode: 'full', 'names', 'axes' or 'off' (see tasks.js).
    setMode(mode) {
      enable(fnParts, mode === 'full');
      enable(nameParts, mode === 'full' || mode === 'names');
      enable(axisParts, mode !== 'off');
      note.hidden = mode === 'full';
      note.textContent = { names: NAMES_ONLY, axes: AXES_ONLY }[mode] || NOT_IN_USE;
      el.classList.toggle('inactive-section', mode === 'off');
    },
    // Every input as typed (an answer is only valid for these). The inputs are listed once, so the
    // signature is the same while the wizard (wizard.js) has moved some of them out of the section.
    signature() { return inputs.map((i) => i.value); },
    // The axis names ({X, Y}, empty ones left out).
    names() { return ctx.read(); },
    // Everything the questions that use the function need, or { error, focus? } (focus: the field to take the student to).
    read() {
      if (combo.isEmpty()) return { error: NO_FUNCTION, focus: combo.input };
      const dom = parseDomain(aField.input.value, bField.input.value);
      if (dom.error) return { error: dom.error };
      return { combo, nameField, domain: dom, ...ctx.read() };
    },
  };
}
