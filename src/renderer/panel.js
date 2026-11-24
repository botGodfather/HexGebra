// The sidebar below the header: "1 · Funksjonen fra oppgaven", "2 · Hva spør oppgaven om?" (one card
// per question, exactly one selected), the "Gjør det i GeoGebra" button, the error line and the answer
// sentences. Fields keep their values while the app runs: switching cards only shows and hides them.
import * as ggb from './ggb.js';
import { h, errorLine, sentenceBox } from './ui.js';
import { getQuestions } from './tasks.js';
import { createFunctionSection } from './functionSection.js';

export const RUN_LABEL = 'Gjør det i GeoGebra';
export const SOMETHING_WRONG = 'Noe gikk galt. Prøv igjen.';
export const NOTHING_DONE = 'Ingenting ble endret i GeoGebra. Sjekk feltene og prøv igjen.';

export function createPanel(host, { prefix = 'hx', selected } = {}) {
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
      // names: the functions the answer depends on. If one of them changes later (a rerun redefines
      // it, or it is renamed or deleted), the remembered answer is dropped instead of shown.
      show(s, names = []) {
        results.set(q.id, { s, names, stamp: stamp(names) });
        if (panel.selected === q.id) sentences.show(s);
      },
      clearSentence() { results.delete(q.id); if (panel.selected === q.id) sentences.clear(); },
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
  // The error line sits in the sticky run area under the button, so it is always in view: below the
  // cards it was often scrolled out of sight, and a refused run looked like nothing happened.
  const runArea = h('div', { className: 'run-area' }, runBtn, err.el);
  panel.el = h('div', { className: 'panel' }, fn.el, qSection, runArea, sentences.el);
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
    const job = exclusive(() => inst.run());
    panel.lastRun = (async () => {
      const ok = await job;
      // Never silent: a run that did nothing always says so.
      if (!ok && err.el.hidden) err.show(NOTHING_DONE);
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
