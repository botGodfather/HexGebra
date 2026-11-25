// The sidebar below the header: "1 · Funksjonen fra oppgaven", "2 · Hva spør oppgaven om?" (one card
// per question in groups, exactly one selected) and the run area that stays at the bottom: the
// "Gjør det i GeoGebra" button, the error line and the answer sentences. Fields keep their values
// while the app runs: switching cards only shows and hides them.
import * as ggb from './ggb.js';
import { h, errorLine, sentenceBox } from './ui.js';
import { getQuestions, groupOf } from './tasks.js';
import { createFunctionSection } from './functionSection.js';
import { QUESTION_ICONS, icon } from './icons.js';

export const RUN_LABEL = 'Gjør det i GeoGebra';
export const SOMETHING_WRONG = 'Noe gikk galt. Prøv igjen.';
export const NOTHING_DONE = 'Ingenting ble endret i GeoGebra. Sjekk feltene og prøv igjen.';

// onDone: called after a run started with the button succeeds (the app shows the Ferdig window).
export function createPanel(host, { prefix = 'hx', selected, onDone = null } = {}) {
  const fn = createFunctionSection(prefix);
  const err = errorLine();
  const sentences = sentenceBox();
  const runBtn = h('button', { type: 'button', className: 'run-btn primary', textContent: RUN_LABEL });
  runBtn.dataset.action = 'run';
  // Buttons that start GeoGebra work: "Gjør det i GeoGebra" and the ones questions add (env.lock).
  // Only one such job runs at a time; all of them are disabled while it runs.
  const locked = [runBtn];

  const questions = getQuestions();
  const cards = h('div', { className: 'cards', role: 'radiogroup' });
  cards.setAttribute('aria-label', 'Hva spør oppgaven om?');
  const results = new Map(); // question id -> { s: last sentence object, names, stamp }
  const instances = new Map(); // question id -> { run, ... }
  const facts = new Map(); // question id -> what its last run found (env.record)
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
    // What question id's last run found (env.record), or undefined; read by the selftests.
    result: (id) => facts.get(id),
    // The wizard (wizard.js) shows the same fields step by step: the questions, the card body (the
    // question's own fields) and the remembered answer of a question.
    err,
    questions,
    body: (id) => cardOf.get(id)?.body,
    answer: (id) => remembered(id),
  };

  let group = '';

  for (const q of questions) {
    if (groupOf(q.n) !== group) {
      group = groupOf(q.n);
      cards.append(h('div', { className: 'card-group', textContent: group }));
    }
    // The example is shown on the selected card only; the others have it as a tooltip.
    const head = h('button', { type: 'button', className: 'card-head', role: 'radio', title: q.example },
      h('span', { className: 'badge', textContent: String(q.n) }),
      icon(QUESTION_ICONS[q.id] || '', 'icon card-icon'),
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
      // names: the functions the answer depends on. If one of them changes later (a rerun redefines
      // it, or it is renamed or deleted), the remembered answer is dropped instead of shown.
      show(s, names = []) {
        results.set(q.id, { s, names, stamp: stamp(names) });
        if (panel.selected === q.id) sentences.show(s);
      },
      clearSentence() { results.delete(q.id); if (panel.selected === q.id) sentences.clear(); },
      // What the run found (e.g. { xs, outside }), kept until the question's next run.
      record(data) { facts.set(q.id, data); },
      // Runs job like "Gjør det i GeoGebra" does (one job at a time, errors caught); btn is disabled
      // while any job runs. Returns the job's promise (false if another job was running).
      exclusive(job) { return panel.running ? Promise.resolve(false) : exclusive(job); },
      lock(btn) { locked.push(btn); btn.disabled = panel.running; },
    };
    instances.set(q.id, q.create(body, env));
    cards.append(card);
    cardOf.set(q.id, { card, head, body, q });
  }

  const qSection = h('section', { className: 'q-section' }, h('h2', { textContent: '2 · Hva spør oppgaven om?' }), cards);
  // The error line and the sentences sit in the sticky run area under the button, so they are always
  // in view: below the cards they were often scrolled out of sight, and a refused run looked like
  // nothing happened.
  const runArea = h('div', { className: 'run-area' }, runBtn, err.el, sentences.el);
  panel.el = h('div', { className: 'panel' }, fn.el, qSection, runArea);
  host.append(panel.el);

  // What the answer depended on: section 1's inputs and the GeoGebra state of the named functions.
  function stamp(names) {
    const defs = names.map((n) => {
      try {
        const a = ggb.getApplet();
        return a.exists(n) ? `${n}:${a.getObjectType(n)}:${a.getValueString(n)}:${a.getCommandString(n)}` : `${n}:-`;
      } catch { return `${n}:?`; }
    });
    return JSON.stringify([fn.signature(), defs]);
  }

  // The remembered answer of question id, or null if what it depended on has changed since.
  function remembered(id) {
    const r = results.get(id);
    if (!r) return null;
    if (r.names.length && stamp(r.names) !== r.stamp) { results.delete(id); return null; }
    return r.s;
  }

  // Typing in section 1 makes every remembered answer that uses it stale (except the one shown now).
  fn.el.addEventListener('input', () => {
    for (const id of [...results.keys()]) {
      if (id !== panel.selected && cardOf.get(id).q.section1 !== 'off') results.delete(id);
    }
  });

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
    const s = remembered(id);
    if (s) sentences.show(s); else sentences.clear();
  }

  function setBusy(on) {
    panel.running = on;
    for (const b of locked) b.disabled = on;
  }

  // Runs job() as the one job of the panel: a click while another job runs returns that job's promise.
  // A throw shows "Noe gikk galt. Prøv igjen." Resolves to job()'s result as a boolean.
  function exclusive(job) {
    if (panel.running) return panel.lastRun;
    setBusy(true);
    panel.lastRun = (async () => {
      try {
        err.clear();
        return !!(await job());
      } catch (e) {
        console.error(e);
        err.show(SOMETHING_WRONG);
        return false;
      } finally {
        setBusy(false);
      }
    })();
    return panel.lastRun;
  }

  // Runs the selected question. A second click while a run is going returns the same run.
  function run() {
    if (panel.running) return panel.lastRun;
    const id = panel.selected;
    const inst = instances.get(id);
    let mode = null;
    try { mode = ggb.getMode(); } catch { /* applet not ready */ }
    facts.delete(id);
    const job = exclusive(() => inst.run());
    panel.lastRun = (async () => {
      const ok = await job;
      // Never silent: a run that did nothing always says so.
      if (!ok && err.el.hidden) err.show(NOTHING_DONE);
      // A run that changed the tool (e.g. the perspective switch for regression) ends in Flytt.
      try { if (mode !== null && ggb.getMode() !== mode) ggb.setMode(0); } catch { /* ignore */ }
      // The algebra view shows its entries whole (not "f(x) = −0.5x² + 12x + 20,").
      if (ok) { try { await ggb.fitAlgebraWidth(); } catch (e) { console.error(e); } }
      return ok;
    })();
    return panel.lastRun;
  }

  // The sentences were rounded with the old decimals setting and would now disagree with GeoGebra.
  function clearSentences() {
    results.clear();
    sentences.clear();
  }

  runBtn.addEventListener('click', async () => { if ((await run()) && onDone) onDone(); });

  select(selected && cardOf.has(selected) ? selected : questions[0].id);
  return panel;
}
