// Task "Vekstfaktor / prosent": three small sections, each with its own button.
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerTask } from '../tasks.js';
import { numberField, contextFields, sentenceBox, errorLine, safeRun, functionNameField, applyAxisLabels, showView } from '../ui.js';
import { getDecimals } from '../settings.js';
import { factorFromPercent, valueAfter, percentChange } from '../../lib/growth.js';
import { formatExact } from '../../lib/format.js';
import { viewBox, growthFunction } from '../../lib/commands.js';
import { growthFactorSentence, valueAfterSentence, percentChangeSentence } from '../../lib/sentences.js';
import { resolveFunction, newFunctionName } from './graph.js';

const SAMPLES = 50;

function tag(widget, key) {
  const input = widget.el.querySelector('input');
  if (input) input.dataset.field = key;
}

function section(key, title) {
  const el = document.createElement('div');
  el.className = 'growth-section';
  el.dataset.section = key;
  const h = document.createElement('h3');
  h.textContent = title;
  el.append(h);
  return el;
}

function button(text) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = text;
  return btn;
}

// Stands in for a function combo: always a new expression, so resolveFunction defines it.
function exprSource(expr) {
  return { read: () => ({ kind: 'new', expr }) };
}

export function createGrowthForm(container, formId = 'vekst') {
  // Context for sections 2 and 3 (x = what the periods count, y = what the value is). It also names the axes.
  const ctx = contextFields(formId);

  // (1) percent -> factor
  const s1 = section('factor', '1. Prosent til vekstfaktor');
  const pField = numberField(`${formId}-p`, 'Prosent');
  tag(pField, 'pct');
  const dirWrap = document.createElement('div');
  dirWrap.className = 'field';
  const dirLabel = document.createElement('label');
  dirLabel.htmlFor = `${formId}-dir`;
  dirLabel.textContent = 'Retning';
  const dir = document.createElement('select');
  dir.id = `${formId}-dir`;
  dir.dataset.field = 'dir';
  dir.add(new Option('Økning', 'opp'));
  dir.add(new Option('Nedgang', 'ned'));
  dirWrap.append(dirLabel, dir);
  const btn1 = button('Finn vekstfaktor');
  const err1 = errorLine();
  const out1 = sentenceBox();
  s1.append(pField.el, dirWrap, btn1, err1.el, out1.el);

  // (2) value after n periods
  const s2 = section('value', '2. Verdi etter n perioder');
  const startField = numberField(`${formId}-start`, 'Startverdi');
  const factorField = numberField(`${formId}-factor`, 'Vekstfaktor');
  const nField = numberField(`${formId}-n`, 'Antall perioder (n)');
  tag(startField, 'start'); tag(factorField, 'factor'); tag(nField, 'n');
  const drawWrap = document.createElement('label');
  drawWrap.className = 'row';
  drawWrap.style.justifyContent = 'flex-start';
  const draw = document.createElement('input');
  draw.type = 'checkbox';
  draw.id = `${formId}-draw`;
  draw.dataset.field = 'draw';
  drawWrap.append(draw, document.createTextNode(' Tegn graf'));
  const nameField = functionNameField(`${formId}-name`);
  const btn2 = button('Finn verdi');
  const err2 = errorLine();
  const out2 = sentenceBox();
  s2.append(startField.el, factorField.el, nField.el, drawWrap, nameField.el, btn2, err2.el, out2.el);

  // (3) percent change
  const s3 = section('change', '3. Prosentvis endring');
  const fromField = numberField(`${formId}-from`, 'Fra');
  const toField = numberField(`${formId}-to`, 'Til');
  tag(fromField, 'from'); tag(toField, 'to');
  const btn3 = button('Finn endring');
  const err3 = errorLine();
  const out3 = sentenceBox();
  s3.append(fromField.el, toField.el, btn3, err3.el, out3.el);

  container.append(ctx.el, s1, s2, s3);

  const form = { runFactor, runValue, runChange };

  // Sections without a graph still name the axes (they are part of the same form). GeoGebra not being
  // ready must not stop the sentence.
  function labelAxes() {
    try {
      runTracker.ensureSession();
      applyAxisLabels(formId, ctx.read());
    } catch (e) { console.error(e); }
  }

  async function runFactor() {
    err1.clear();
    const p = pField.read();
    if (!Number.isFinite(p)) { err1.show('Skriv inn prosenten som et tall.'); return false; }
    const factor = factorFromPercent(p, dir.value);
    out1.show(growthFactorSentence({ p, dir: dir.value, factor, d: getDecimals() }));
    factorField.el.querySelector('input').value = formatExact(factor);
    labelAxes();
    return true;
  }

  async function runValue() {
    err2.clear();
    const start = startField.read();
    const factor = factorField.read();
    const n = nField.read();
    if (!Number.isFinite(start) || !Number.isFinite(factor) || !Number.isFinite(n)) {
      err2.show('Skriv inn startverdi, vekstfaktor og antall perioder som tall.');
      return false;
    }
    if (factor <= 0) { err2.show('Vekstfaktoren må være større enn 0.'); return false; }
    const result = valueAfter(start, factor, n);
    if (!Number.isFinite(result)) { err2.show('Svaret ble for stort til å regne ut. Sjekk tallene.'); return false; }
    const { X, Y } = ctx.read();
    if (draw.checked) {
      if (n <= 0) { err2.show('Antall perioder må være større enn 0 for å tegne grafen.'); return false; }
      const source = exprSource(growthFunction(start, factor));
      const wanted = newFunctionName(err2, formId, source, nameField);
      if (wanted === false) return false;
      const ok = await safeRun(err2, () => {
        runTracker.begin(formId);
        applyAxisLabels(formId, { X, Y });
        const failures = ggb.cmdFailureCount();
        const name = resolveFunction(formId, source, 0, n, wanted);
        if (ggb.cmdFailureCount() !== failures) return false;
        const ys = [];
        for (let i = 0; i <= SAMPLES; i++) ys.push(ggb.value(`${name}(${(n * i) / SAMPLES})`));
        const v = viewBox(0, n, ys);
        showView(v);
        runTracker.record(formId, []);
      });
      if (!ok) return false;
    } else {
      labelAxes();
    }
    out2.show(valueAfterSentence({ start, factor, n, result, d: getDecimals(), X, Y }));
    return true;
  }

  async function runChange() {
    err3.clear();
    const from = fromField.read();
    const to = toField.read();
    if (!Number.isFinite(from) || !Number.isFinite(to)) { err3.show('Skriv inn begge verdiene som tall.'); return false; }
    if (from === 0) { err3.show('Startverdien kan ikke være 0.'); return false; }
    const { diff, percent } = percentChange(from, to);
    const { Y } = ctx.read();
    labelAxes();
    out3.show(percentChangeSentence({ from, to, diff, percent, d: getDecimals(), Y }));
    return true;
  }

  btn1.addEventListener('click', runFactor);
  btn2.addEventListener('click', runValue);
  btn3.addEventListener('click', runChange);
  return form;
}

registerTask({
  id: 'vekst',
  title: 'Vekstfaktor / prosent',
  mount(container) { createGrowthForm(container, 'vekst'); },
});
