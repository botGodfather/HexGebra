// Question registry for "2 · Hva spør oppgaven om?". Question modules call registerQuestion().
//
// A question is { id, n, title, example, section1, owners, create(body, env) }:
// - id: its run-tracker form id (its own points, lines, ... are owned under it);
// - n: its number badge (and place in the list); title and example are the card's text;
// - section1: how much of "1 · Funksjonen fra oppgaven" it uses: 'full', 'names' (only the name and
//   axis-name fields), 'axes' (only the axis-name fields) or 'off';
// - owners (optional): { formId: text } for the functions the question makes, e.g.
//   { 'skjaering-g': 'g i spørsmål 8' }. The text names the owner when another form wants that name
//   (see ownerText).
// - create(body, env) puts the question's own fields in body and returns { run(), ... }. run() is
//   called by "Gjør det i GeoGebra" and resolves to true on success. env is the panel: env.fn (the
//   function section), env.err (the error line), env.show(sentence), env.clearSentence() and
//   env.record(data) (what the run found, read by the selftests through panel.result(id)).
const registry = new Map();
const owners = new Map(); // formId -> text, e.g. 'g i spørsmål 8'

// The groups of question cards, each from its first question number to the next group's.
export const GROUPS = [
  { first: 1, title: 'Lese av grafen' },
  { first: 6, title: 'Stigningstall, vekstfart og to grafer' },
  { first: 10, title: 'Modeller og tabeller' },
  { first: 14, title: 'Prosent og likninger' },
];

export function registerQuestion(q) {
  if (!q || !q.id || !q.n || !q.title || typeof q.create !== 'function') {
    throw new Error('registerQuestion: need {id, n, title, create}');
  }
  registry.set(q.id, { section1: 'full', example: '', ...q });
  for (const [formId, text] of Object.entries(q.owners || {})) registerOwner(formId, text);
}

export function getQuestions() {
  return [...registry.values()].sort((a, b) => a.n - b.n);
}

// The title of the group question number n belongs to.
export function groupOf(n) {
  let title = '';
  for (const g of GROUPS) if (n >= g.first) title = g.title;
  return title;
}

// Names formId as the owner of the functions it makes, for checkFunctionName's message.
export function registerOwner(formId, text) { owners.set(formId, text); }

// Who owns formId's function, e.g. 'g i spørsmål 8', or undefined.
export function ownerText(formId) { return owners.get(formId); }
