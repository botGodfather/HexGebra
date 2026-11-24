// Task "Skjæringspunkt": intersection points of two functions on [a, b].
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerTask } from '../tasks.js';
import { functionCombo, numberField, contextFields, sentenceBox, errorLine, safeRun } from '../ui.js';
import { getDecimals } from '../settings.js';
import { intersect, viewBox } from '../../lib/commands.js';
import { intersectionSentence } from '../../lib/sentences.js';
import { resolveFunction } from './graph.js';

const SAMPLES = 50;

function tag(widget, key) {
  const input = widget.el.querySelector('input');
  if (input) input.dataset.field = key;
}

export function createIntersectionForm(container, formId = 'skjaering') {
  const fCombo = functionCombo(`${formId}-f`, 'Første funksjon (f)');
  const gCombo = functionCombo(`${formId}-g`, 'Andre funksjon (g), eller et tall som 100');
  const aField = numberField(`${formId}-a`, 'x fra', 0);
  const bField = numberField(`${formId}-b`, 'til', 10);
  const ctx = contextFields(formId);
  tag(fCombo, 'f'); tag(gCombo, 'g'); tag(aField, 'a'); tag(bField, 'b');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Finn skjæringspunkt';
  const err = errorLine();
  const sentences = sentenceBox();
  container.append(fCombo.el, gCombo.el, aField.el, bField.el, ctx.el, btn, err.el, sentences.el);

  const form = { lastPoints: null, run };

  async function run() {
    const a = aField.read();
    const b = bField.read();
    if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
      err.show('Sjekk at «x fra» er mindre enn «til», og at begge er tall.');
      return false;
    }
    const d = getDecimals();
    const { X, Y } = ctx.read();
    let out = null;
    const ok = await safeRun(err, () => {
      runTracker.begin(formId);
      const failures = ggb.cmdFailureCount();
      const f = resolveFunction(formId, fCombo, a, b);
      if (ggb.cmdFailureCount() !== failures) return false;
      const g = resolveFunction(`${formId}-g`, gCombo, a, b);
      if (ggb.cmdFailureCount() !== failures) return false;
      const ys = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const x = a + ((b - a) * i) / SAMPLES;
        ys.push(ggb.value(`${f}(${x})`), ggb.value(`${g}(${x})`));
      }
      const v = viewBox(a, b, ys);
      ggb.setView(v.xmin, v.xmax, v.ymin, v.ymax);

      const labels = ggb.cmdLabels(intersect(f, g, a, b));
      const points = [];
      const created = [];
      for (const l of labels) {
        const p = ggb.xy(l);
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) { points.push(p); created.push(l); } else ggb.del(l);
      }
      points.sort((p, q) => p.x - q.x);
      runTracker.record(formId, created);
      out = { points, sentence: intersectionSentence({ f, g, points, a, b, d, X, Y }) };
    });
    if (!ok) return false;
    form.lastPoints = out.points;
    sentences.show(out.sentence);
    return true;
  }

  btn.addEventListener('click', run);
  return form;
}

registerTask({
  id: 'skjaering',
  title: 'Skjæringspunkt',
  mount(container) { createIntersectionForm(container, 'skjaering'); },
});
