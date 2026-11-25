// The step-by-step wizard ("Veiviser"): popup windows that take the student through a task one step
// at a time, then a "Ferdig" window with what to put in the answer (the screenshot and the sentence,
// with the answer underlined). It shows the sidebar's own fields: they are moved into the wizard
// while it is open and put back when it closes, so both always hold the same values, and the run is
// the panel's own "Gjør det i GeoGebra".
//
// It starts with three big choices, the way a del 2 task usually starts:
// - "Funksjonen står i oppgaven": the function, a check that it was typed right ("Stemmer dette med
//   oppgaven?"), start and end, the axis names, and the graph is drawn (question 1);
// - "Regresjon": the table, the model, the names (question 10);
// - "To ukjente": the two equations (question 14);
// and a link to all 14 question types. After the graph or the model, "Neste deloppgave" asks what the
// next part of the task asks about; the function is kept, so only that part's own fields are asked.
import { h, copySentence } from './ui.js';
import { groupOf } from './tasks.js';
import * as runTracker from './runTracker.js';
import { QUESTION_ICONS, STEP_ICONS, icon } from './icons.js';
import { prettyFunction, terms } from '../lib/pretty.js';
import { functionPrefixName } from '../lib/format.js';

export const START_TITLE = 'Hva slags oppgave er det?';
export const ALL_TITLE = 'Hva spør oppgaven om?';
export const NEXT_TITLE = 'Hva spør neste deloppgave om?';
export const CHECK_TITLE = 'Stemmer dette med oppgaven?';
export const RUN_TEXT = 'Gjør det i GeoGebra';
export const FINISH_TITLE = 'Ferdig i GeoGebra. Nå inn i besvarelsen:';
const QUESTION_STEP = 'Fyll inn fra oppgaven';

const HINTS = {
  function: 'Skriv funksjonen slik den står i oppgaven. Bruk ^ for potens: x² skrives x^2. Komma og punktum går begge bra.',
  domain: 'Står det i oppgaven hvilke x-verdier funksjonen gjelder for (f.eks. «0 < x < 10» eller «for x mellom 0 og 24»), skriv inn start og slutt. Står det ikke noe, hopper du over.',
  axes: 'x-aksen er det du teller eller måler fra, oftest tiden (år, måneder, timer). y-aksen er det som endrer seg (kroner, antall, vekt). Da får grafen aksetitler, og svarsetningen forklarer hva tallene betyr. Trykk på et forslag eller skriv selv. Du kan la feltene stå tomme.',
  names: 'Se på tabellen i oppgaven: overskriften til x-verdiene (første rad eller kolonne) er x-aksen, og overskriften til y-verdiene er y-aksen. Som oftest er x tiden (år, måneder) og y det som endrer seg (kroner, antall). Navnet på funksjonen (f.eks. K) kan du hoppe over.',
  check: 'Se ledd for ledd at tallene og fortegnene er de samme som i oppgaven. Det tar ti sekunder og sparer deg for følgefeil.',
};

// The three ways a task starts (the first window), each with the question it runs.
const STARTS = [
  { key: 'function', title: 'Funksjonen står i oppgaven', example: 'V(x) = 4x³ − 100x² + 600x', icon: 'tegn' },
  { key: 'regression', title: 'Regresjon: tabell med tall', example: 'Bruk regresjon til å finne en modell', icon: 'regresjon' },
  { key: 'equations', title: 'To ukjente: pris- og antallsoppgaver', example: '2 T-skjorter og 2 bukser koster 1496 kr …', icon: 'likningssett' },
];

// host: where the wizard's window is put (the sidebar, so the fields keep their styles);
// getPanel(): the sidebar's current panel; screenshot(): copies the GeoGebra picture.
export function createWizard({ host, getPanel, screenshot }) {
  let root = null;
  let panel = null;
  let moved = []; // { el, parent, next }: where each moved element came from
  let steps = [];
  let index = 0;
  let afterRun = null; // what "Neste deloppgave" in the Ferdig window does
  let rangeListener = null; // the start/end preview's input listener (one at a time)
  // Going back: the screens shown before this one (each made again by its opener, so the fields are
  // moved in again), and whether the Ferdig window is showing (Tilbake then goes to the last step).
  let current = null; // { opener } of the screen shown
  let history = []; // { opener, index }
  let finished = false;

  const title = h('h2', { className: 'wizard-title' });
  const stepLine = h('div', { className: 'wizard-step-line' });
  const hint = h('div', { className: 'wizard-hint' });
  const content = h('div', { className: 'wizard-content' });
  const error = h('div', { className: 'wizard-error', role: 'alert', hidden: true });
  const back = h('button', { type: 'button', className: 'wizard-back' });
  const dots = h('div', { className: 'wizard-dots' });
  const next = h('button', { type: 'button', className: 'wizard-next primary' });
  const footer = h('div', { className: 'wizard-footer' }, back, dots, next);
  const skip = h('button', { type: 'button', className: 'wizard-link', textContent: 'Hopp over – jeg bruker sidepanelet og GeoGebra selv' });
  const box = h('div', { className: 'wizard', role: 'dialog' }, title, stepLine, hint, content, error, footer, skip);
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'wizard-title');
  title.id = 'wizard-title';

  back.addEventListener('click', () => goBack());
  next.addEventListener('click', () => {
    const s = steps[index];
    const problem = s.validate ? s.validate() : '';
    if (problem) { showError(problem); return; }
    if (index < steps.length - 1) go(index + 1); else run();
  });
  skip.addEventListener('click', () => close());

  function onKey(e) {
    // The app's own dialog (dialog.js) answers Escape itself while it is open.
    if (e.key === 'Escape' && !document.querySelector('.dialog-backdrop')) { e.preventDefault(); close(); }
  }

  function showError(msg) { error.textContent = msg; error.hidden = false; }

  // Moves el into container, remembering where it was.
  function take(el, container) {
    if (!el) return;
    moved.push({ el, parent: el.parentNode, next: el.nextSibling });
    container.append(el);
  }

  // Puts every moved element back where it was (last moved first, so the order comes back).
  function putBack() {
    for (const { el, parent, next: sib } of moved.reverse()) {
      if (parent) parent.insertBefore(el, sib && sib.parentNode === parent ? sib : null);
    }
    moved = [];
  }

  function setHint(text) {
    hint.textContent = text || '';
    hint.hidden = !text;
  }

  const fieldsOf = () => {
    const section = panel.fn.el;
    return { fn: panel.fn, domain: section.querySelector('.domain'), axes: section.querySelector('.context') };
  };
  const question = (id) => panel.questions.find((q) => q.id === id);

  // A step holding some of the sidebar's fields.
  function fieldStep(stepTitle, stepHint, els, extra = {}) {
    const el = h('div', { className: 'wizard-fields' });
    if (extra.before) el.append(extra.before);
    for (const e of els) take(e, el);
    if (extra.after) el.append(extra.after);
    return { title: stepTitle, hint: stepHint, el, ...extra };
  }

  // Suggestions for the axis names under the fields: a click fills the field (it can be edited).
  const X_EXAMPLES = ['år', 'antall år etter 2010', 'måneder', 'uker', 'timer', 'lengde (cm)'];
  const Y_EXAMPLES = ['kroner', 'antall', 'innbyggere', 'vekt (gram)', 'temperatur (°C)', 'volum (cm³)'];
  // axes: the axis-name fields (wherever they are, also while moved into the wizard).
  function axisExamples(axes) {
    const row = (label, key, list) => h('div', { className: 'axis-examples' },
      h('span', { className: 'axis-examples-label', textContent: label }),
      ...list.map((t) => {
        const chip = h('button', { type: 'button', className: 'chip', textContent: t });
        chip.dataset.axis = key;
        chip.addEventListener('click', () => {
          const input = axes.querySelector(`[data-field="${key}"]`);
          input.value = t;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        return chip;
      }));
    return h('div', { className: 'axis-suggestions' },
      row('x-aksen, det du teller fra:', 'X', X_EXAMPLES),
      row('y-aksen, det som endrer seg:', 'Y', Y_EXAMPLES));
  }

  // A list of big buttons (icon, title, example), each calling pick(item).
  function choiceList(items, pick) {
    const list = h('div', { className: 'wizard-choices' });
    for (const it of items) {
      if (it.group) { list.append(h('div', { className: 'card-group', textContent: it.group })); continue; }
      const btn = h('button', { type: 'button', className: 'wizard-choice' },
        icon(QUESTION_ICONS[it.icon] || '', 'icon choice-icon'),
        h('span', { className: 'choice-text' },
          h('span', { className: 'choice-title', textContent: it.title }),
          h('span', { className: 'choice-example', textContent: `«${it.example}»` })));
      btn.dataset.choice = it.key;
      btn.addEventListener('click', () => pick(it));
      list.append(btn);
    }
    return list;
  }

  // --- The first windows ---

  function startStep() {
    const list = choiceList(STARTS, (it) => screen({ function: functionFlow, regression: regressionFlow, equations: equationsFlow }[it.key]));
    const more = h('button', { type: 'button', className: 'wizard-link', textContent: 'Andre oppgavetyper: vekstfaktor, to punkter, systematisk oversikt …' });
    more.dataset.action = 'wizard-all';
    more.addEventListener('click', () => screen(() => begin([allStep()])));
    return { title: START_TITLE, hint: 'Velg det som passer med oppgaven. Står det en funksjon i oppgaven, velger du den første.', el: h('div', {}, list, more), choose: true };
  }

  function allStep() {
    const items = [];
    let group = '';
    for (const q of panel.questions) {
      if (groupOf(q.n) !== group) { group = groupOf(q.n); items.push({ group }); }
      items.push({ key: q.id, title: `${q.n}. ${q.title}`, example: q.example, icon: q.id });
    }
    return { title: ALL_TITLE, hint: 'Velg det som passer best med oppgaven. Eksemplene viser typiske formuleringer.', el: choiceList(items, (it) => screen(() => questionFlow(it.key))), choose: true };
  }

  // After the graph or the model: the questions that use the function, without the function steps.
  function nextStep() {
    const items = panel.questions
      .filter((q) => q.section1 === 'full' && q.id !== 'tegn')
      .map((q) => ({ key: q.id, title: q.title, example: q.example, icon: q.id }));
    const other = h('button', { type: 'button', className: 'wizard-link', textContent: 'Noe annet – vis alle oppgavetypene' });
    other.addEventListener('click', () => screen(() => begin([allStep()])));
    return { title: NEXT_TITLE, hint: `${functionText()} er allerede i GeoGebra. Velg hva deloppgaven spør om.`, el: h('div', {}, choiceList(items, (it) => screen(() => questionFlow(it.key, { followUp: true }))), other), choose: true };
  }

  // "Funksjonen V(x) = 4x³ − 100x² + 600x", or "Funksjonen f" for a function picked by its name (the
  // regression's model).
  function functionText() {
    const typed = panel.fn.combo.input.value.trim().replace(/^(?:[A-Za-z]\w*\s*\(\s*x\s*\)|[yY])\s*=\s*/, '');
    if (!typed) return 'Funksjonen';
    if (/^[A-Za-z]\w*$/.test(typed) && typed !== 'x') return `Funksjonen ${typed}`;
    return `Funksjonen ${panel.fn.nameField.read() || functionPrefixName(panel.fn.combo.input.value) || 'f'}(x) = ${prettyFunction(typed)}`;
  }

  // --- The flows ---

  // "Funksjonen står i oppgaven": the function, the check, start and end, the axes; draws the graph.
  function functionFlow() {
    putBack();
    panel.select('tegn');
    const { fn, domain, axes } = fieldsOf();
    const example = h('div', { className: 'wizard-example' },
      h('div', { textContent: 'I oppgaven står det for eksempel:' }),
      h('div', { className: 'wizard-math', textContent: 'f(x) = −0,5x² + 12x + 20' }),
      h('div', { textContent: 'Da skriver du: -0,5x^2 + 12x + 20' }));
    const preview = h('div', { className: 'wizard-preview' });
    const range = h('div', { className: 'wizard-range' });
    const updateRange = () => {
      const a = domain.querySelector('[data-field="a"]').value.trim();
      const b = domain.querySelector('[data-field="b"]').value.trim();
      range.textContent = a && b ? `${a} ≤ x ≤ ${b}` : 'Ingen start og slutt: hele grafen';
    };
    if (rangeListener) rangeListener.el.removeEventListener('input', rangeListener.fn);
    domain.addEventListener('input', updateRange);
    rangeListener = { el: domain, fn: updateRange };
    const noRange = h('button', { type: 'button', className: 'wizard-link', textContent: 'Oppgaven har ingen start og slutt' });
    noRange.addEventListener('click', () => {
      for (const k of ['a', 'b']) domain.querySelector(`[data-field="${k}"]`).value = '';
      updateRange();
      go(index + 1);
    });
    begin([
      fieldStep('1. Skriv inn funksjonen', HINTS.function, [fn.combo.el, fn.nameField.el], {
        before: example,
        validate: () => (fn.combo.isEmpty() ? 'Skriv inn funksjonen fra oppgaven først.' : ''),
      }),
      {
        title: CHECK_TITLE,
        hint: HINTS.check,
        el: preview,
        nextText: 'Ja, det stemmer',
        backText: 'Nei, jeg retter',
        onEnter: () => renderCheck(preview, fn),
      },
      fieldStep('2. Start og slutt', HINTS.domain, [domain], { before: range, after: noRange, onEnter: updateRange }),
      fieldStep('3. Skriv på aksetitler', HINTS.axes, [axes], { nextText: 'Tegn grafen', after: axisExamples(axes) }),
    ], () => screen(() => begin([nextStep()])));
  }

  // After the regression: the model is the function of the next parts of the task (e.g. «Hvor lang
  // er en fisk som veier …»).
  function afterRegression() {
    const name = runTracker.ownedFunction('regresjon');
    if (name) panel.fn.combo.input.value = name;
    screen(() => begin([nextStep()]));
  }

  function regressionFlow() { questionFlow('regresjon', { after: afterRegression }); }

  function equationsFlow() { questionFlow('likningssett', { after: () => screen(() => begin([startStep()])) }); }

  // Question id's own steps: the function (unless it is a follow-up and there is one), its own fields
  // (in the steps the card asks for with data-wizard-step), the axes.
  function questionFlow(id, { followUp = false, after = null } = {}) {
    putBack();
    panel.select(id);
    const q = question(id);
    const { fn, domain, axes } = fieldsOf();
    const withFunction = q.section1 === 'full' && !(followUp && !fn.combo.isEmpty());
    const built = [];
    if (withFunction) {
      built.push(fieldStep('Funksjonen fra oppgaven', `${HINTS.function} ${HINTS.domain}`, [fn.combo.el, domain, fn.nameField.el], {
        validate: () => (fn.combo.isEmpty() ? 'Skriv inn funksjonen fra oppgaven først.' : ''),
      }));
    }
    const groups = new Map();
    for (const el of [...panel.body(id).children]) {
      const t = el.dataset.wizardStep || QUESTION_STEP;
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t).push(el);
    }
    for (const [t, els] of groups) {
      const own = els.find((e) => e.dataset.wizardHint);
      built.push(fieldStep(t, own ? own.dataset.wizardHint : `Typisk oppgavetekst: «${q.example}»`, els));
    }
    if (withFunction || q.section1 === 'axes') built.push(fieldStep('Aksetitler', HINTS.axes, [axes], { after: axisExamples(axes) }));
    if (q.section1 === 'names') {
      // The axis names with their suggestions right under them, then the optional function name.
      const step = fieldStep('Aksetitler og navn', HINTS.names, [axes], { after: axisExamples(axes) });
      take(fn.nameField.el, step.el);
      built.push(step);
    }
    // A question with nothing to fill in (e.g. Høyeste / laveste verdi after the graph) is one click.
    if (!built.length) built.push({ title: q.title, hint: `Funksjonen er klar. Trykk «${RUN_TEXT}».`, el: h('div') });
    begin(built, after || (() => screen(() => begin([q.section1 === 'full' ? nextStep() : startStep()]))));
  }

  // "Stemmer dette med oppgaven?": the function written the way the task writes it, term by term.
  function renderCheck(el, fn) {
    const typed = fn.combo.input.value.trim().replace(/^(?:[A-Za-z]\w*\s*\(\s*x\s*\)|[yY])\s*=\s*/, '');
    const name = fn.nameField.read() || functionPrefixName(fn.combo.input.value) || 'f';
    const list = h('ul', { className: 'wizard-terms' },
      ...terms(typed).map((t) => h('li', {},
        h('span', { className: t.sign === '−' ? 'term-sign minus' : 'term-sign plus', textContent: t.sign }),
        h('span', { className: 'wizard-math', textContent: t.text }))));
    el.replaceChildren(
      h('div', { className: 'wizard-math big', textContent: `${name}(x) = ${prettyFunction(typed)}` }),
      list,
      h('div', { className: 'wizard-small', textContent: 'Det kan stå x i stedet for · og ^ for potens i feltet. Det er det samme.' }));
  }

  // --- Running the steps ---

  // Shows another screen: opener() builds it (with begin). The one shown now is remembered, so
  // Tilbake can come back to it (at the step it was at).
  function screen(opener, { push = true } = {}) {
    if (push && current) history.push({ opener: current.opener, index });
    current = { opener };
    opener();
  }

  // Tilbake: from the Ferdig window to the last step (the fields are still in the wizard), else one
  // step back, else back to the screen before.
  function goBack() {
    if (finished) { go(steps.length - 1); return; }
    if (index > 0) { go(index - 1); return; }
    const prev = history.pop();
    if (!prev) return;
    current = { opener: prev.opener };
    prev.opener();
    go(prev.index);
  }

  // Shows a new list of steps from the first; afterRunFn is what "Neste deloppgave" does later.
  function begin(list, afterRunFn) {
    steps = list;
    if (afterRunFn) afterRun = afterRunFn;
    go(0);
  }

  function go(i) {
    index = Math.max(0, Math.min(i, steps.length - 1));
    const s = steps[index];
    title.textContent = s.title;
    const runSteps = steps.length;
    stepLine.textContent = s.choose || runSteps < 2 ? '' : `Steg ${index + 1} av ${runSteps}`;
    setHint(s.hint);
    if (s.onEnter) s.onEnter();
    content.replaceChildren(s.el);
    error.hidden = true;
    finished = false;
    const canBack = index > 0 || history.length > 0;
    back.textContent = s.backText || 'Tilbake';
    back.hidden = !canBack && !s.backText;
    next.hidden = !!s.choose;
    next.textContent = s.nextText || (index === steps.length - 1 ? RUN_TEXT : 'Neste');
    footer.hidden = !!s.choose && !canBack;
    skip.hidden = !s.choose;
    dots.replaceChildren(...(s.choose || runSteps < 2 ? [] : steps.map((_, k) => h('span', { className: k === index ? 'dot on' : 'dot' }))));
    const first = s.el.querySelector('input:not([disabled]):not([type="checkbox"]), textarea');
    if (first && !s.choose) { try { first.focus(); } catch { /* ignore */ } }
  }

  async function run() {
    next.disabled = true;
    try {
      const ok = await panel.run();
      const msg = panel.err.el.hidden ? '' : panel.err.el.textContent;
      if (!ok) { showError(msg || 'Noe mangler. Sjekk feltene.'); return false; }
      finish(msg);
      return true;
    } finally {
      next.disabled = false;
    }
  }

  // The "Ferdig" window: what to do in the answer, the sentence, and the two buttons.
  function finish(note) {
    const s = panel.answer(panel.selected);
    const text = s ? (s.mains ? s.mains.join('\n\n') : s.main) : '';
    title.textContent = FINISH_TITLE;
    stepLine.textContent = '';
    setHint(note);
    const item = (svg, t) => h('li', {}, icon(svg, 'icon step-icon'), h('span', { textContent: t }));
    const list = h('ol', { className: 'wizard-finish-steps' },
      item(STEP_ICONS.screenshot, 'Ta skjermbilde av GeoGebra og lim det inn i Word (Ctrl+V).'),
      item(STEP_ICONS.copy, 'Kopier teksten under og lim den inn under skjermbildet.'),
      item(STEP_ICONS.underline, s && s.answer ? 'Svaret er allerede understreket når du limer inn teksten.' : 'Sett strek under svaret i Word.'));
    const answer = h('div', { className: 'wizard-answer', textContent: text || 'Ingen svarsetning for denne kjøringen.' });
    const feedback = h('div', { className: 'wizard-feedback' });
    const copyBtn = h('button', { type: 'button', className: 'primary', textContent: 'Kopier teksten', disabled: !text });
    copyBtn.dataset.action = 'wizard-copy';
    const shotBtn = h('button', { type: 'button', className: 'wizard-shot', textContent: 'Ta skjermbilde' });
    shotBtn.dataset.action = 'wizard-screenshot';
    copyBtn.addEventListener('click', async () => {
      try {
        await copySentence(text, s && !s.mains ? s.answer : '');
        feedback.textContent = 'Teksten er kopiert. Lim den inn i Word med Ctrl+V.';
      } catch (e) { console.error(e); feedback.textContent = 'Kunne ikke kopiere teksten.'; }
    });
    shotBtn.addEventListener('click', async () => {
      // The window would be in the picture: it is hidden while GeoGebra is copied.
      root.style.visibility = 'hidden';
      try {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await screenshot();
        feedback.textContent = 'Skjermbildet er kopiert. Lim det inn i Word med Ctrl+V.';
      } catch (e) { console.error(e); feedback.textContent = 'Kunne ikke ta skjermbilde.'; } finally {
        root.style.visibility = '';
      }
    });
    // After a regression: GeoGebra's own regression window, to show the method in a screenshot.
    let windowBtn = null;
    if (panel.selected === 'regresjon' && panel.question('regresjon')?.showWindow) {
      windowBtn = h('button', { type: 'button', className: 'wizard-window', textContent: 'Vis regresjonsvinduet (skjermbilde av fremgangsmåten)' });
      windowBtn.dataset.action = 'wizard-regression-window';
      windowBtn.addEventListener('click', async () => {
        close();
        await panel.question('regresjon').showWindow();
      });
    }
    const more = h('div', { className: 'wizard-more', textContent: windowBtn
      ? 'Regresjonsvinduet viser tabellen, modellen og R². Ta skjermbilde av det med «Ta skjermbilde» øverst til høyre. Flere formuleringer står i sidepanelet.'
      : 'Flere formuleringer og forklaringer står under «Gjør det i GeoGebra» i sidepanelet.' });
    const again = h('button', { type: 'button', className: 'wizard-link', textContent: 'Neste deloppgave' });
    again.dataset.action = 'wizard-next-part';
    again.addEventListener('click', () => (afterRun ? afterRun() : screen(() => begin([startStep()]))));
    const done = h('button', { type: 'button', className: 'wizard-link', textContent: 'Lukk og fortsett' });
    done.dataset.action = 'wizard-close';
    done.addEventListener('click', () => close());
    content.replaceChildren(h('div', { className: 'wizard-finish' }, list, answer,
      h('div', { className: 'wizard-buttons' }, copyBtn, shotBtn), ...(windowBtn ? [windowBtn] : []), feedback, more,
      h('div', { className: 'wizard-links' }, again, done)));
    error.hidden = true;
    // Tilbake goes to the last step to look over or correct what was typed (and run again).
    finished = true;
    footer.hidden = !steps.length;
    back.hidden = !steps.length;
    back.textContent = 'Tilbake';
    next.hidden = true;
    skip.hidden = true;
    dots.replaceChildren();
  }

  function mount() {
    panel = getPanel();
    root = h('div', { className: 'wizard-backdrop' }, box);
    host.append(root);
    document.addEventListener('keydown', onKey);
  }

  function open() {
    if (root) close();
    mount();
    afterRun = null;
    history = [];
    current = null;
    screen(() => begin([startStep()]));
  }

  // The Ferdig window after a run from the sidebar: "Neste deloppgave" goes on with the function.
  function showFinish() {
    if (root) close();
    mount();
    const q = question(panel.selected);
    history = [];
    current = null;
    steps = [];
    afterRun = q && q.id === 'regresjon' ? afterRegression
      : () => screen(() => begin([q && q.section1 === 'full' ? nextStep() : startStep()]));
    finish(panel.err.el.hidden ? '' : panel.err.el.textContent);
  }

  function close() {
    if (!root) return;
    putBack();
    root.remove();
    root = null;
    document.removeEventListener('keydown', onKey);
    // The fields are back in the sidebar: the selected card shows them again.
    if (panel && panel.selected) panel.select(panel.selected);
  }

  return { open, close, showFinish, isOpen: () => !!root, el: box };
}
