// Task "Topp-/bunnpunkt": turning points and the largest/smallest value of f on [a, b].
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerTask } from '../tasks.js';
import {
  functionCombo, numberField, contextFields, sentenceBox, errorLine, safeRun, functionNameField, applyAxisLabels, showView,
} from '../ui.js';
import { getDecimals } from '../settings.js';
import { extremum, viewBox, pointOnGraph } from '../../lib/commands.js';
import { extremumSentence } from '../../lib/sentences.js';
import { classifyExtremes, turningKind } from '../../lib/extremes.js';
import { resolveFunction, newFunctionName } from './graph.js';

const SAMPLES = 50;
const H = 1e-4;

function freeLabel(base) {
  if (!ggb.exists(base)) return base;
  for (let i = 1; ; i++) if (!ggb.exists(`${base}_${i}`)) return `${base}_${i}`;
}

function tag(widget, key) {
  const input = widget.el.querySelector('input');
  if (input) input.dataset.field = key;
}

export function createExtremumForm(container, formId = 'ekstrem') {
  const combo = functionCombo(`${formId}-fn`, 'Funksjon');
  const aField = numberField(`${formId}-a`, 'x fra', 0);
  const bField = numberField(`${formId}-b`, 'til', 10);
  const nameField = functionNameField(`${formId}-name`);
  const ctx = contextFields(formId);
  tag(combo, 'f'); tag(aField, 'a'); tag(bField, 'b');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Finn topp- og bunnpunkt';
  const err = errorLine();
  const sentences = sentenceBox();
  container.append(combo.el, nameField.el, aField.el, bField.el, ctx.el, btn, err.el, sentences.el);

  const form = { lastResult: null, run };

  async function run() {
    const a = aField.read();
    const b = bField.read();
    if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
      err.show('Sjekk at «x fra» er mindre enn «til», og at begge er tall.');
      return false;
    }
    const d = getDecimals();
    const { X, Y } = ctx.read();
    const wanted = newFunctionName(err, formId, combo, nameField);
    if (wanted === false) return false;
    let out = null;
    const ok = await safeRun(err, () => {
      runTracker.begin(formId);
      applyAxisLabels(formId, { X, Y });
      const failures = ggb.cmdFailureCount();
      const name = resolveFunction(formId, combo, a, b, wanted);
      if (ggb.cmdFailureCount() !== failures) return false;
      const ys = [];
      for (let i = 0; i <= SAMPLES; i++) ys.push(ggb.value(`${name}(${a + ((b - a) * i) / SAMPLES})`));
      const v = viewBox(a, b, ys);
      showView(v);

      const created = [];
      const turning = [];
      for (const l of ggb.cmdLabels(extremum(name, a, b))) {
        const p = ggb.xy(l);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { ggb.del(l); continue; }
        const left = ggb.value(`${name}(${p.x - H})`);
        const right = ggb.value(`${name}(${p.x + H})`);
        // A neighbour outside [a, b] is undefined: not an interior turning point, the endpoint logic covers it.
        if (!Number.isFinite(left) || !Number.isFinite(right)) { ggb.del(l); continue; }
        // Flat or inflection points are neither: drop them rather than guess.
        const kind = turningKind(left, p.y, right);
        if (!kind) { ggb.del(l); continue; }
        created.push(l);
        turning.push({ x: p.x, y: p.y, kind });
      }
      turning.sort((p, q) => p.x - q.x);
      // f(a) or f(b) is undefined when an existing function is narrower than [a, b]: classifyExtremes then reports no end.
      const fa = ggb.value(`${name}(${a})`);
      const fb = ggb.value(`${name}(${b})`);
      const result = classifyExtremes({ turning, a, fa, b, fb });
      for (const e of [result.maxAtEnd, result.minAtEnd]) {
        if (!e) continue;
        const label = freeLabel('E');
        ggb.cmd(pointOnGraph(label, name, e.x)); // symbolic (a, f(a)), so it follows f
        created.push(label);
      }
      runTracker.record(formId, created);
      const note = Number.isFinite(fa) && Number.isFinite(fb)
        ? null
        : 'Funksjonen er ikke definert i hele intervallet, så endepunktene er ikke tatt med.';
      out = { result, note, sentence: extremumSentence({ name, result, a, b, d, X, Y }) };
    });
    if (!ok) return false;
    if (out.note) err.show(out.note);
    form.lastResult = out.result;
    sentences.show(out.sentence);
    return true;
  }

  btn.addEventListener('click', run);
  return form;
}

registerTask({
  id: 'ekstrem',
  title: 'Topp-/bunnpunkt',
  mount(container) { createExtremumForm(container, 'ekstrem'); },
});
