// Task "Funksjon og graf": draw f on [a, b], optionally f(x0) and the x where f(x) = k.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerTask } from '../tasks.js';
import { functionCombo, numberField, contextFields, sentenceBox, errorLine, safeRun } from '../ui.js';
import { getDecimals } from '../settings.js';
import { normalizeExpression, nextFunctionName, formatExact } from '../../lib/format.js';
import { defineFunction, pointOnGraph, horizontalLine, intersect, viewBox } from '../../lib/commands.js';
import { graphSentence, valueAtSentence, solveForSentence } from '../../lib/sentences.js';

const SAMPLES = 50;

// Returns the name of the function to use. An existing function is used as is. A new expression is
// defined under the form's own function name (redefined in place on rerun, so dependents survive).
// A new name is chosen against all object names: GeoGebra also names lines f, g, h, ...
export function resolveFunction(formId, combo, a, b) {
  const r = combo.read();
  if (r.kind === 'existing') return r.name;
  let name = runTracker.ownedFunction(formId);
  if (!name) name = nextFunctionName(ggb.allNames());
  ggb.cmd(defineFunction(name, normalizeExpression(r.expr), a, b));
  runTracker.setOwnedFunction(formId, name);
  return name;
}

function freeLabel(base) {
  if (!ggb.exists(base)) return base;
  for (let i = 1; ; i++) if (!ggb.exists(`${base}_${i}`)) return `${base}_${i}`;
}

function tag(widget, key) {
  const input = widget.el.querySelector('input');
  if (input) input.dataset.field = key;
}

export function createGraphForm(container, formId = 'funksjon') {
  const combo = functionCombo(`${formId}-fn`, 'Funksjon');
  const aField = numberField(`${formId}-a`, 'x fra', 0);
  const bField = numberField(`${formId}-b`, 'til', 10);
  const xField = numberField(`${formId}-x`, 'Finn f(x) når x =');
  const kField = numberField(`${formId}-k`, 'Finn x når f(x) =');
  const ctx = contextFields(formId);
  tag(combo, 'fn'); tag(aField, 'a'); tag(bField, 'b'); tag(xField, 'x'); tag(kField, 'k');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Tegn';
  const err = errorLine();
  const sentences = sentenceBox();
  container.append(combo.el, aField.el, bField.el, xField.el, kField.el, ctx.el, btn, err.el, sentences.el);

  const form = { lastXs: null, run };

  async function run() {
    const a = aField.read();
    const b = bField.read();
    if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
      err.show('Sjekk at «x fra» er mindre enn «til», og at begge er tall.');
      return false;
    }
    const x0 = xField.read();
    const k = kField.read();
    const d = getDecimals();
    const { X, Y } = ctx.read();
    let out = null;
    const ok = await safeRun(err, () => {
      runTracker.begin(formId);
      const failures = ggb.cmdFailureCount();
      const name = resolveFunction(formId, combo, a, b);
      if (ggb.cmdFailureCount() !== failures) return false; // GeoGebra rejected the function: stop before drawing anything
      const ys = [];
      for (let i = 0; i <= SAMPLES; i++) ys.push(ggb.value(`${name}(${a + ((b - a) * i) / SAMPLES})`));
      const v = viewBox(a, b, ys);
      ggb.setView(v.xmin, v.xmax, v.ymin, v.ymax);

      const parts = [graphSentence({ name, a, b, d, X, Y })];
      const created = [];
      const notes = [];
      if (Number.isFinite(x0)) {
        const y0 = ggb.value(`${name}(${x0})`);
        if (Number.isFinite(y0)) {
          const label = freeLabel('P');
          ggb.cmd(pointOnGraph(label, name, x0));
          created.push(label);
          parts.push(valueAtSentence({ name, x: x0, y: y0, d, X, Y }));
        } else {
          notes.push(`Funksjonen er ikke definert for x = ${formatExact(x0)}.`);
        }
      }
      let xs = null;
      if (Number.isFinite(k)) {
        const line = freeLabel('L');
        ggb.cmd(horizontalLine(line, k));
        created.push(line);
        xs = [];
        // Intersect gives an undefined point when there is no solution: drop those, as intersection.js does.
        for (const l of ggb.cmdLabels(intersect(name, line, a, b))) {
          const p = ggb.xy(l);
          if (Number.isFinite(p.x) && Number.isFinite(p.y)) { xs.push(p.x); created.push(l); } else ggb.del(l);
        }
        xs.sort((p, q) => p - q);
        parts.push(solveForSentence({ name, k, xs, a, b, d, X, Y }));
      }
      runTracker.record(formId, created);
      out = { parts, xs, notes };
    });
    if (!ok) return false;
    if (out.notes.length) err.show(out.notes.join(' '));
    form.lastXs = out.xs;
    sentences.show({
      main: out.parts.map((p) => p.main).join(' '),
      examples: out.parts.flatMap((p) => p.examples),
    });
    return true;
  }

  btn.addEventListener('click', run);
  return form;
}

registerTask({
  id: 'funksjon',
  title: 'Funksjon og graf',
  mount(container) { createGraphForm(container, 'funksjon'); },
});
