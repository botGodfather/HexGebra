// Question 13 "Vekstfaktor og prosent": three sections. "Gjør det i GeoGebra" runs every section that has
// something filled in, in order, and shows their sentences together. Section 1 fills in the growth
// factor for section 2. The question has its own axis-name and function-name fields (section 1 of the
// sidebar is not used).
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { registerQuestion } from '../tasks.js';
import { numberField, contextFields, safeRun, functionNameField, applyAxisLabels, showView } from '../ui.js';
import { getDecimals } from '../settings.js';
import { factorFromPercent, valueAfter, percentChange } from '../../lib/growth.js';
import { formatExact } from '../../lib/format.js';
import { viewBox, growthFunction } from '../../lib/commands.js';
import { growthFactorSentence, valueAfterSentence, percentChangeSentence } from '../../lib/sentences.js';
import { resolveFunction, newFunctionName } from './shared.js';

const SAMPLES = 50;
export const NOTHING_FILLED = 'Fyll ut minst én av de tre delene.';

function section(key, title) {
  const el = document.createElement('div');
  el.className = 'growth-section';
  el.dataset.section = key;
  const h = document.createElement('h3');
  h.textContent = title;
  el.append(h);
  return el;
}

// Stands in for a function combo: always a new expression, so resolveFunction defines it.
function exprSource(expr) {
  return { read: () => ({ kind: 'new', expr }) };
}

export function createGrowthForm(container, env, formId = 'vekst') {
  const p = env.prefix;
  // Context for sections 2 and 3 (x = what the periods count, y = what the value is). It also names the axes.
  const ctx = contextFields(p, { keys: ['vX', 'vY'] });

  // (1) percent -> factor
  const s1 = section('factor', '1. Prosent til vekstfaktor');
  const pField = numberField(`${p}-p`, 'Prosent', undefined, { key: 'pct' });
  const dirWrap = document.createElement('div');
  dirWrap.className = 'field';
  const dirLabel = document.createElement('label');
  dirLabel.htmlFor = `${p}-dir`;
  dirLabel.textContent = 'Retning';
  const dir = document.createElement('select');
  dir.id = `${p}-dir`;
  dir.dataset.field = 'dir';
  dir.add(new Option('Økning', 'opp'));
  dir.add(new Option('Nedgang', 'ned'));
  dirWrap.append(dirLabel, dir);
  s1.append(pField.el, dirWrap);

  // (2) value after n periods
  const s2 = section('value', '2. Verdi etter n perioder');
  const startField = numberField(`${p}-start`, 'Startverdi', undefined, { key: 'start' });
  const factorField = numberField(`${p}-factor`, 'Vekstfaktor', undefined, { key: 'factor' });
  const nField = numberField(`${p}-n`, 'Antall perioder (n)', undefined, { key: 'n' });
  const drawWrap = document.createElement('label');
  drawWrap.className = 'row';
  drawWrap.style.justifyContent = 'flex-start';
  const draw = document.createElement('input');
  draw.type = 'checkbox';
  draw.id = `${p}-draw`;
  draw.dataset.field = 'draw';
  drawWrap.append(draw, document.createTextNode(' Tegn graf'));
  const nameField = functionNameField(`${p}-name`, 'Navn på funksjonen', 'vname');
  s2.append(startField.el, factorField.el, nField.el, drawWrap, nameField.el);

  // (3) percent change
  const s3 = section('change', '3. Prosentvis endring');
  const fromField = numberField(`${p}-from`, 'Fra', undefined, { key: 'from' });
  const toField = numberField(`${p}-to`, 'Til', undefined, { key: 'to' });
  s3.append(fromField.el, toField.el);

  // The wizard (wizard.js) shows each part as its own step.
  ctx.el.dataset.wizardStep = 'Hva betyr x og y?';
  ctx.el.dataset.wizardHint = 'Valgfritt: hva perioden (x) og verdien (y) står for, f.eks. «år» og «kroner». Fyll ut bare de delene oppgaven spør om; tomme deler hoppes over.';
  s1.dataset.wizardStep = 'Prosent til vekstfaktor';
  s1.dataset.wizardHint = 'F.eks. «prisen øker med 4 %»: skriv 4 og velg Økning. La feltet stå tomt hvis oppgaven ikke spør om dette.';
  s2.dataset.wizardStep = 'Verdi etter n perioder';
  s2.dataset.wizardHint = 'F.eks. «300 kr settes inn med vekstfaktor 1,04 i 5 år»: startverdi 300, vekstfaktor 1,04 og 5 perioder. Kryss av for «Tegn graf» for å få grafen i GeoGebra.';
  s3.dataset.wizardStep = 'Prosentvis endring';
  s3.dataset.wizardHint = 'F.eks. «prisen gikk fra 200 til 250 kr»: skriv 200 i «Fra» og 250 i «Til».';
  container.append(ctx.el, s1, s2, s3);

  // The factor section 1 last wrote into the factor field. Section 1 only overwrites the field while
  // it still holds that value (or is empty), never a factor the student typed there.
  let filledFactor = null;

  // Sections without a graph still name the axes (they are part of the same question). GeoGebra not
  // being ready must not stop the sentence.
  function labelAxes() {
    try {
      runTracker.ensureSession();
      applyAxisLabels(formId, ctx.read());
    } catch (e) { console.error(e); }
  }

  // Each section returns { sentence } or { error }.
  function runFactor() {
    const pct = pField.read();
    if (!Number.isFinite(pct)) return { error: 'Skriv inn prosenten som et tall.' };
    const factor = factorFromPercent(pct, dir.value);
    const shown = formatExact(factor);
    if (factorField.isEmpty() || factorField.input.value === filledFactor) {
      factorField.input.value = shown;
      filledFactor = shown;
    }
    labelAxes();
    return { sentence: growthFactorSentence({ p: pct, dir: dir.value, factor }) };
  }

  async function runValue() {
    const start = startField.read();
    const factor = factorField.read();
    const n = nField.read();
    if (!Number.isFinite(start) || !Number.isFinite(factor) || !Number.isFinite(n)) {
      return { error: 'Skriv inn startverdi, vekstfaktor og antall perioder som tall.' };
    }
    if (factor <= 0) return { error: 'Vekstfaktoren må være større enn 0.' };
    const result = valueAfter(start, factor, n);
    if (!Number.isFinite(result)) return { error: 'Svaret ble for stort til å regne ut. Sjekk tallene.' };
    const { X, Y } = ctx.read();
    if (draw.checked) {
      if (n <= 0) return { error: 'Antall perioder må være større enn 0 for å tegne grafen.' };
      const source = exprSource(growthFunction(start, factor));
      const wanted = newFunctionName(env.err, formId, source, nameField);
      if (wanted === false) return { error: env.err.el.textContent };
      const ok = await safeRun(env.err, () => {
        runTracker.begin(formId);
        applyAxisLabels(formId, { X, Y });
        const failures = ggb.cmdFailureCount();
        const name = resolveFunction(formId, source, 0, n, wanted);
        if (ggb.cmdFailureCount() !== failures) return false;
        const ys = [];
        for (let i = 0; i <= SAMPLES; i++) ys.push(ggb.value(`${name}(${(n * i) / SAMPLES})`));
        showView(viewBox(0, n, ys));
        runTracker.record(formId, []);
        return true;
      });
      if (!ok) return { error: env.err.el.textContent };
    } else {
      labelAxes();
    }
    return { sentence: valueAfterSentence({ start, factor, n, result, d: getDecimals(), X, Y }) };
  }

  function runChange() {
    const from = fromField.read();
    const to = toField.read();
    if (!Number.isFinite(from) || !Number.isFinite(to)) return { error: 'Skriv inn begge verdiene som tall.' };
    if (from === 0) return { error: 'Startverdien kan ikke være 0.' };
    const { diff, percent } = percentChange(from, to);
    const { Y } = ctx.read();
    labelAxes();
    return { sentence: percentChangeSentence({ from, to, diff, percent, d: getDecimals(), Y }) };
  }

  async function run() {
    const todo = [];
    if (!pField.isEmpty()) todo.push(runFactor);
    if (!startField.isEmpty() || !nField.isEmpty()) todo.push(runValue);
    if (!fromField.isEmpty() || !toField.isEmpty()) todo.push(runChange);
    if (!todo.length) { env.err.show(NOTHING_FILLED); return false; }
    const sentences = [];
    const errors = [];
    for (const step of todo) {
      env.err.clear();
      const r = await step();
      if (r.error) errors.push(r.error); else sentences.push(r.sentence);
    }
    if (sentences.length) {
      // Each section's answer in its own row, so each can be copied on its own.
      env.show({
        mains: sentences.map((s) => s.main),
        examples: [...new Set(sentences.flatMap((s) => s.examples))],
      });
    } else {
      env.clearSentence();
    }
    if (errors.length) { env.err.show(errors.join(' ')); return false; }
    env.err.clear();
    return true;
  }

  return { run };
}

registerQuestion({
  id: 'vekst',
  n: 14,
  title: 'Vekstfaktor og prosent',
  example: 'Vekstfaktor, verdi etter n år, prosentvis endring',
  section1: 'off',
  owners: { vekst: 'grafen i spørsmål 14' },
  create(body, env) { return createGrowthForm(body, env, 'vekst'); },
});
