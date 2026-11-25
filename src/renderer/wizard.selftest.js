// Selftests for the step-by-step wizard (wizard.js), driven on a selftest panel.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';
import { withPanel } from './selftestPanel.js';
import {
  createWizard, START_TITLE, ALL_TITLE, NEXT_TITLE, CHECK_TITLE, FINISH_TITLE, RUN_TEXT,
} from './wizard.js';

function wizardOn(t) {
  let shots = 0;
  const w = createWizard({ host: t.host, getPanel: () => t.panel, screenshot: async () => { shots++; } });
  const q = (sel) => w.el.querySelector(sel);
  return {
    w,
    shots: () => shots,
    title: () => q('.wizard-title').textContent,
    next: () => q('.wizard-next').click(),
    nextText: () => q('.wizard-next').textContent,
    choose: (key) => {
      const b = q(`.wizard-choice[data-choice="${key}"]`);
      if (!b) throw new Error('no choice ' + key + ' in ' + q('.wizard-title').textContent);
      b.click();
    },
    answer: () => q('.wizard-answer')?.textContent || '',
  };
}

const waitFor = async (fn, what) => {
  for (let i = 0; i < 100; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 50)); }
  throw new Error('timed out: ' + what);
};

registerCases('wizard', [
  {
    name: 'the function flow: type it, check it term by term, start and end, axes, graph; then a part with one field (tilbakemelding 8)',
    run: () => withPanel(async (t) => {
      const z = wizardOn(t);
      z.w.open();
      try {
        if (z.title() !== START_TITLE) throw new Error('first window: ' + z.title());
        const starts = [...z.w.el.querySelectorAll('.wizard-choice')];
        if (starts.length !== 3 || !starts.every((c) => c.querySelector('svg'))) throw new Error('start choices: ' + starts.length);
        z.choose('function');
        if (z.title() !== '1. Skriv inn funksjonen' || !z.w.el.contains(t.field('fn'))) throw new Error('step 1: ' + z.title());
        // Nothing typed: the wizard says so and stays.
        z.next();
        if (z.w.el.querySelector('.wizard-error').hidden || z.title() !== '1. Skriv inn funksjonen') throw new Error('empty function accepted');
        t.fill({ fn: '4x^3-100x^2+600x', name: 'V' });
        z.next();
        if (z.title() !== CHECK_TITLE || z.nextText() !== 'Ja, det stemmer') throw new Error('check: ' + z.title());
        const big = z.w.el.querySelector('.wizard-math.big').textContent;
        if (big !== 'V(x) = 4x³ − 100x² + 600x') throw new Error('shown: ' + big);
        if (z.w.el.querySelectorAll('.wizard-terms li').length !== 3 || z.w.el.querySelectorAll('.term-sign.minus').length !== 1) throw new Error('terms');
        z.next();
        if (z.title() !== '2. Start og slutt' || z.w.el.querySelector('.wizard-range').textContent !== 'Ingen start og slutt: hele grafen') throw new Error('range step');
        t.fill({ a: '0', b: '10' });
        t.field('a').dispatchEvent(new Event('input', { bubbles: true }));
        if (z.w.el.querySelector('.wizard-range').textContent !== '0 ≤ x ≤ 10') throw new Error('range: ' + z.w.el.querySelector('.wizard-range').textContent);
        z.next();
        if (z.title() !== '3. Skriv på aksetitler' || z.nextText() !== 'Tegn grafen') throw new Error('axes: ' + z.title() + ' ' + z.nextText());
        t.fill({ X: 'høyden i cm', Y: 'volumet i cm³' });
        z.next();
        await waitFor(() => z.title() === FINISH_TITLE, 'finish after the graph');
        if (!z.answer().includes('Jeg har tegnet grafen til V i GeoGebra for x-verdier fra 0 til 10.')) throw new Error('graph answer: ' + z.answer());
        if (!ggb.isFunction('V')) throw new Error('V not drawn');
        z.w.el.querySelector('[data-action="wizard-screenshot"]').click();
        await waitFor(() => z.shots() === 1, 'screenshot');
        // Next part: only the questions that use the function, and only the x is asked for.
        z.w.el.querySelector('[data-action="wizard-next-part"]').click();
        if (z.title() !== NEXT_TITLE || z.w.el.querySelectorAll('.wizard-choice').length !== 8) throw new Error('next parts: ' + z.title());
        if (!z.w.el.querySelector('.wizard-hint').textContent.startsWith('Funksjonen V(x) = 4x³ − 100x² + 600x er allerede i GeoGebra.')) throw new Error('hint: ' + z.w.el.querySelector('.wizard-hint').textContent);
        z.choose('verdi');
        if (z.title() !== 'Fyll inn fra oppgaven' || z.nextText() !== RUN_TEXT || z.w.el.contains(t.field('fn'))) throw new Error('part step: ' + z.title());
        t.fill({ x: '5' });
        z.next();
        await waitFor(() => z.title() === FINISH_TITLE, 'finish after the part');
        if (!z.answer().endsWith('V(5) = 1000. Når høyden i cm er 5, er volumet i cm³ 1000.')) throw new Error('part answer: ' + z.answer());
        // «Kopier teksten» really puts the text on the clipboard, with the answer underlined for Word.
        z.w.el.querySelector('[data-action="wizard-copy"]').click();
        await waitFor(() => z.w.el.querySelector('.wizard-feedback').textContent !== '', 'copy feedback');
        const clip = await window.hexgebra.selftestClipboardTexts();
        if (clip.text !== z.answer()) throw new Error('clipboard text: ' + clip.text);
        if (!clip.html.includes('<u>V(5) = 1000. Når høyden i cm er 5, er volumet i cm³ 1000.</u>')) throw new Error('clipboard html: ' + clip.html);
        // A part with nothing to fill in is one click.
        z.w.el.querySelector('[data-action="wizard-next-part"]').click();
        z.choose('ekstrem');
        if (z.nextText() !== RUN_TEXT) throw new Error('extremum step: ' + z.nextText());
        z.next();
        await waitFor(() => z.title() === FINISH_TITLE, 'finish after the extremum');
        if (!z.answer().includes('Toppunktet er')) throw new Error('extremum answer: ' + z.answer());
        z.w.el.querySelector('[data-action="wizard-close"]').click();
        if (z.w.isOpen() || !t.host.querySelector('[data-section="function"]').contains(t.field('fn'))) throw new Error('fn not back');
        if (t.field('fn').value !== '4x^3-100x^2+600x' || t.field('a').value !== '0') throw new Error('values lost');
      } finally { z.w.close(); }
    }),
  },
  {
    name: 'regression flow: table, model with curve icons, names; the model is the function of the next part',
    run: () => withPanel(async (t) => {
      const z = wizardOn(t);
      z.w.open();
      try {
        z.choose('regression');
        if (z.title() !== 'Skriv inn tabellen' || !z.w.el.querySelector('.data-table')) throw new Error('table step: ' + z.title());
        t.question('regresjon').setRows([[50, 1190], [70, 3320], [80, 5070], [100, 9610], [120, 16080], [130, 21590]]);
        z.next();
        if (z.title() !== 'Hvilken modell?') throw new Error('model step: ' + z.title());
        const models = [...z.w.el.querySelectorAll('.model-option')];
        if (models.length !== 5 || !models.every((m) => m.querySelector('svg'))) throw new Error('models: ' + models.length);
        models.find((m) => m.dataset.model === 'potens').click();
        z.next();
        if (z.title() !== 'Aksetitler og navn' || z.nextText() !== RUN_TEXT) throw new Error('last step: ' + z.title());
        z.next();
        await waitFor(() => z.title() === FINISH_TITLE, 'finish');
        if (!z.answer().includes('Potensmodellen er f(x) = 0,00966x^3')) throw new Error('answer: ' + z.answer());
        // The explanation of the numbers uses this model's numbers (tilbakemelding 11).
        if (!t.sentences().includes('I f(x) = a · xᵇ er a = 0,00966') || t.sentences().includes('1,05')) throw new Error('meaning: ' + t.sentences());
        // GeoGebra's own regression window can be opened from the Ferdig window, for a screenshot of
        // the method; the answer stays (tilbakemelding 11).
        const winBtn = z.w.el.querySelector('[data-action="wizard-regression-window"]');
        if (!winBtn) throw new Error('no regression window button');
        winBtn.click();
        await waitFor(() => ggb.dataAnalysisState().open, 'regression window');
        if (z.w.isOpen() || !t.sentence().includes('Potensmodellen er f(x)')) throw new Error('after the window: ' + t.sentence());
        ggb.setPerspective('AGS');
        z.w.showFinish();
        z.w.el.querySelector('[data-action="wizard-next-part"]').click();
        if (z.title() !== NEXT_TITLE || t.field('fn').value !== 'f') throw new Error('next part: ' + z.title() + ' fn=' + t.field('fn').value);
        if (!z.w.el.querySelector('.wizard-hint').textContent.startsWith('Funksjonen f er allerede i GeoGebra.')) throw new Error('hint: ' + z.w.el.querySelector('.wizard-hint').textContent);
      } finally { z.w.close(); }
    }),
  },
  {
    name: 'Tilbake everywhere: from the Ferdig window to the steps, from a step to the screen before; axis suggestions fill the fields (tilbakemelding 9)',
    run: () => withPanel(async (t) => {
      const z = wizardOn(t);
      const back = () => z.w.el.querySelector('.wizard-back');
      z.w.open();
      try {
        z.choose('function');
        // The first step goes back to the start window.
        if (back().hidden) throw new Error('no Tilbake on the first step');
        back().click();
        if (z.title() !== START_TITLE) throw new Error('back to start: ' + z.title());
        z.choose('function');
        t.fill({ fn: 'x^2' });
        z.next(); z.next(); z.next();
        if (z.title() !== '3. Skriv på aksetitler') throw new Error('axes: ' + z.title());
        const chips = [...z.w.el.querySelectorAll('.chip')];
        if (chips.length < 10) throw new Error('chips: ' + chips.length);
        chips.find((c) => c.dataset.axis === 'X' && c.textContent === 'måneder').click();
        chips.find((c) => c.dataset.axis === 'Y' && c.textContent === 'kroner').click();
        if (t.field('X').value !== 'måneder' || t.field('Y').value !== 'kroner') throw new Error('chips did not fill: ' + t.field('X').value);
        z.next();
        await waitFor(() => z.title() === FINISH_TITLE, 'finish');
        // From the Ferdig window back to the last step, with what was typed; then correct and run again.
        if (back().hidden) throw new Error('no Tilbake in the Ferdig window');
        back().click();
        if (z.title() !== '3. Skriv på aksetitler' || !z.w.el.contains(t.field('X')) || t.field('X').value !== 'måneder') throw new Error('back from finish: ' + z.title());
        back().click(); back().click();
        if (z.title() !== CHECK_TITLE) throw new Error('back to the check: ' + z.title());
        back().click();
        t.fill({ fn: 'x^3' });
        z.next(); z.next(); z.next(); z.next();
        await waitFor(() => z.title() === FINISH_TITLE && z.answer().includes('Her er x måneder'), 'finish again');
        if (ggb.value('f(2)') !== 8) throw new Error('the corrected function was not used: ' + ggb.value('f(2)'));
        // Next part, then back: to the steps of the graph.
        z.w.el.querySelector('[data-action="wizard-next-part"]').click();
        if (z.title() !== NEXT_TITLE || back().hidden) throw new Error('next part: ' + z.title());
        back().click();
        if (z.title() !== '3. Skriv på aksetitler') throw new Error('back from next part: ' + z.title());
      } finally { z.w.close(); }
      if (!t.host.querySelector('[data-section="function"]').contains(t.field('X'))) throw new Error('axes not back');
    }),
  },
  {
    name: 'all question types behind the link; a refused run stays open; the Ferdig window after a sidebar run',
    run: () => withPanel(async (t) => {
      const z = wizardOn(t);
      z.w.open();
      try {
        z.w.el.querySelector('[data-action="wizard-all"]').click();
        if (z.title() !== ALL_TITLE || z.w.el.querySelectorAll('.wizard-choice').length !== 14) throw new Error('all: ' + z.title());
        z.choose('likningssett');
        if (z.nextText() !== RUN_TEXT) throw new Error('equations step');
        z.next();
        await waitFor(() => !z.w.el.querySelector('.wizard-error').hidden, 'error');
        if (z.title() === FINISH_TITLE) throw new Error('empty equations accepted');
      } finally { z.w.close(); }
      if (!t.host.querySelector('[data-question="likningssett"] .card-body').contains(t.field('eq1'))) throw new Error('equations not back');
      // A run from the sidebar: the Ferdig window shows its answer.
      if (!(await t.run('verdi', { fn: 'x^2', x: '3' }))) throw new Error('sidebar run failed: ' + t.error());
      z.w.showFinish();
      try {
        if (z.title() !== FINISH_TITLE || !z.answer().endsWith('f(3) = 9. Punktet (3, 9) ligger på grafen: x = 3 gir y = 9.')) throw new Error('finish: ' + z.answer());
      } finally { z.w.close(); }
      if (t.host.querySelector('.wizard-backdrop')) throw new Error('wizard left open');
    }),
  },
]);
