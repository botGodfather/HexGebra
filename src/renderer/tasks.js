// Question registry for "2 · Hva spør oppgaven om?". Question modules call registerQuestion().
//
// A question is { id, n, title, example, section1, create(body, env) }:
// - id: its run-tracker form id (its own points, lines, ... are owned under it);
// - n: its number badge (and place in the list); title and example are the card's text;
// - section1: how much of "1 · Funksjonen fra oppgaven" it uses: 'full', 'names' (only the name and
//   axis-name fields), 'axes' (only the axis-name fields) or 'off';
// - create(body, env) puts the question's own fields in body and returns { run(), ... }. run() is
//   called by "Gjør det i GeoGebra" and resolves to true on success. env is the panel: env.fn (the
//   function section), env.err (the error line), env.show(sentence) and env.clearSentence().
const registry = new Map();

export function registerQuestion(q) {
  if (!q || !q.id || !q.n || !q.title || typeof q.create !== 'function') {
    throw new Error('registerQuestion: need {id, n, title, create}');
  }
  registry.set(q.id, { section1: 'full', example: '', ...q });
}

export function getQuestions() {
  return [...registry.values()].sort((a, b) => a.n - b.n);
}
