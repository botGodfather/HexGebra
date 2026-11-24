// The sidebar below the header: "1 · Funksjonen fra oppgaven", "2 · Hva spør oppgaven om?" (one card
// per question, exactly one selected), the "Gjør det i GeoGebra" button, the error line and the answer
// sentences. Fields keep their values while the app runs: switching cards only shows and hides them.
import * as ggb from './ggb.js';
import { h, errorLine, sentenceBox } from './ui.js';
import { getQuestions } from './tasks.js';
import { createFunctionSection } from './functionSection.js';

export const RUN_LABEL = 'Gjør det i GeoGebra';

export function createPanel(host, { prefix = 'hx', selected } = {}) {
  const fn = createFunctionSection(prefix);
  const err = errorLine();
  const sentences = sentenceBox();
  const runBtn = h('button', { type: 'button', className: 'run-btn primary', textContent: RUN_LABEL });
  runBtn.dataset.action = 'run';

  const questions = getQuestions();
  const cards = h('div', { className: 'cards', role: 'radiogroup' });
  cards.setAttribute('aria-label', 'Hva spør oppgaven om?');
  const results = new Map(); // question id -> last sentence object
  const instances = new Map(); // question id -> { run, ... }
  const cardOf = new Map();

  const panel = {
    el: null,
    fn,
    selected: null,
    lastRun: Promise.resolve(false),
    running: false,
    select,
    run,
    clearSentences,
    question: (id) => instances.get(id),
  };

  for (const q of questions) {
    const head = h('button', { type: 'button', className: 'card-head', role: 'radio' },
      h('span', { className: 'badge', textContent: String(q.n) }),
      h('span', { className: 'card-text' },
        h('span', { className: 'card-title', textContent: q.title }),
        h('span', { className: 'card-example', textContent: `«${q.example}»` })));
    const body = h('div', { className: 'card-body', hidden: true });
    const card = h('div', { className: 'card' }, head, body);
    card.dataset.question = q.id;
    card.dataset.n = String(q.n);
    head.addEventListener('click', () => select(q.id));
    const env = {
      fn,
      err,
      prefix: `${prefix}-${q.id}`,
      show(s) { results.set(q.id, s); if (panel.selected === q.id) sentences.show(s); },
      clearSentence() { results.delete(q.id); if (panel.selected === q.id) sentences.clear(); },
    };
    instances.set(q.id, q.create(body, env));
    cards.append(card);
    cardOf.set(q.id, { card, head, body, q });
  }

  const qSection = h('section', { className: 'q-section' }, h('h2', { textContent: '2 · Hva spør oppgaven om?' }), cards);
  const runArea = h('div', { className: 'run-area' }, runBtn);
  panel.el = h('div', { className: 'panel' }, fn.el, qSection, runArea, err.el, sentences.el);
  host.append(panel.el);

  function select(id) {
    if (!cardOf.has(id)) return;
    panel.selected = id;
    for (const [qid, c] of cardOf) {
      const on = qid === id;
      c.card.classList.toggle('selected', on);
      c.head.setAttribute('aria-checked', String(on));
      c.body.hidden = !on || c.body.childElementCount === 0;
    }
    fn.setMode(cardOf.get(id).q.section1);
    err.clear();
    const s = results.get(id);
    if (s) sentences.show(s); else sentences.clear();
  }

  // Runs the selected question. A second click while a run is going returns the same run.
  function run() {
    if (panel.running) return panel.lastRun;
    const id = panel.selected;
    const inst = instances.get(id);
    panel.running = true;
    runBtn.disabled = true;
    panel.lastRun = (async () => {
      let ok = false;
      let mode = null;
      try { mode = ggb.getMode(); } catch { /* applet not ready */ }
      try {
        err.clear();
        ok = !!(await inst.run());
      } catch (e) {
        console.error(e);
        err.show('Noe gikk galt. Prøv igjen.');
        ok = false;
      } finally {
        panel.running = false;
        runBtn.disabled = false;
      }
      // A run that changed the tool (e.g. the perspective switch for regression) ends in Flytt.
      try { if (mode !== null && ggb.getMode() !== mode) ggb.setMode(0); } catch { /* ignore */ }
      if (ok) sentences.el.scrollIntoView?.({ block: 'nearest' });
      return ok;
    })();
    return panel.lastRun;
  }

  // The sentences were rounded with the old decimals setting and would now disagree with GeoGebra.
  function clearSentences() {
    results.clear();
    sentences.clear();
  }

  runBtn.addEventListener('click', () => { run(); });

  select(selected && cardOf.has(selected) ? selected : questions[0].id);
  return panel;
}
