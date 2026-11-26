// Norwegian answer sentences. Each returns { main, answer, examples } (or { mains, examples }):
// - main: what was done in GeoGebra (tool or command), the answer and what it means in the task, so a
//   del 2 answer shows the method as well as the result;
// - answer: the answer and its meaning alone (also the first of the examples, a shorter version);
// - examples: other ways to write it, a command to type in GeoGebra and a tip for the exam answer.
// Values the student typed (x, k, a, b, p, start, factor, n, from, to) are echoed exactly with
// formatExact. Only computed results are rounded to the decimals setting `d`.
import {
  formatNumber, formatFixed, echoValue, formatExact, formatGrowthBase, SEARCH_RANGE,
} from './format.js';
import { changeWord } from './rates.js';
import { operator } from './inequality.js';
import { fitVerdict } from './modelCheck.js';

const join = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`;

const pt = (p, d) => `(${formatNumber(p.x, d)}, ${formatNumber(p.y, d)})`;

// Without a range from the task (defaultRange), the answers found in 0 to 10 and those found outside
// it are one list (key: 'xs' or 'points'), and "no answer" is said for the whole SEARCH_RANGE that
// was looked through. 0 to 10 is HexGebra's own choice, so it is never written as part of the answer.
function withoutDefaultRange(o, key, byX) {
  if (!o.defaultRange) return o;
  return {
    ...o,
    [key]: [...o[key], ...(o.outside || [])].sort(byX),
    outside: [],
    a: SEARCH_RANGE.lo,
    b: SEARCH_RANGE.hi,
    defaultRange: false,
  };
}
const byNumber = (u, v) => u - v;
const byPointX = (p, q) => p.x - q.x;

// The answer with the method in front of it: { main, answer, examples } with the answer alone as the
// first example (the shorter version, for when the method is written elsewhere).
const withMethod = (method, answer, examples) => ({
  main: `${method} ${answer}`,
  answer,
  examples: [answer, ...examples.filter(Boolean)],
});

// "Verdien" from "verdien": the first letter in upper case.
const cap = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;

// Exam tip for answers read off a graph.
const FIGURE_TIP = 'Lim inn et skjermbilde av GeoGebra under svaret (knappen «Ta skjermbilde»), og skriv navn på aksene, så sensor ser hva du har gjort.';
// Typed values: a number is echoed exactly, a string (a typed expression such as "π/2") as it is.
const ex = echoValue;

// "Her er x … og f(x) …." with whichever labels were given (empty string if none).
function hereSentence(name, X, Y) {
  if (X && Y) return ` Her er x ${X} og ${name}(x) ${Y}.`;
  if (X) return ` Her er x ${X}.`;
  if (Y) return ` Her er ${name}(x) ${Y}.`;
  return '';
}

// defaultRange: the task gave no range, so the graph is not restricted and no range is named.
export function graphSentence({ name, a, b, X, Y, defaultRange = false }) {
  if (defaultRange) {
    const answer = `Jeg har tegnet grafen til ${name} i GeoGebra.${hereSentence(name, X, Y)}`;
    return {
      main: `${answer} Jeg har skrevet funksjonsuttrykket inn i algebrafeltet og tilpasset aksene, slik at den viktigste delen av grafen vises i figuren.`,
      answer,
      examples: [
        answer,
        `Grafen til ${name} er tegnet med GeoGebra. Se figuren.`,
        'Står det et område for x i oppgaven, skriv det inn i «fra x =» og «til x =», så tegnes grafen bare der.',
        FIGURE_TIP,
      ],
    };
  }
  const answer = `Jeg har tegnet grafen til ${name} i GeoGebra for x-verdier fra ${ex(a)} til ${ex(b)}.${hereSentence(name, X, Y)}`;
  return {
    main: `${answer} Jeg har skrevet funksjonsuttrykket inn i algebrafeltet og tilpasset aksene, slik at hele grafen i dette området vises i figuren.`,
    answer,
    examples: [
      answer,
      `Grafen til ${name} er tegnet med GeoGebra for ${ex(a)} ≤ x ≤ ${ex(b)}. Se figuren.`,
      `I GeoGebra kan grafen begrenses til intervallet med kommandoen Funksjon(${name}, ${ex(a)}, ${ex(b)}).`,
      FIGURE_TIP,
    ],
  };
}

export function valueAtSentence({ name, x, y, d, X, Y }) {
  const fx = ex(x);
  const fy = formatNumber(y, d);
  let answer = `${name}(${fx}) = ${fy}.`;
  // f(x) is the y-value: said in words, unless the context sentence already says it.
  if (X && Y) answer += ` Når ${X} er ${fx}, er ${Y} ${fy}.`;
  else answer += ` Punktet (${fx}, ${fy}) ligger på grafen: x = ${fx} gir y = ${fy}.`;
  return withMethod(
    `Jeg har tegnet grafen til ${name} og den loddrette linjen x = ${fx} i GeoGebra, og funnet skjæringspunktet mellom dem med verktøyet «Skjæring mellom to objekt». Skjæringspunktet er (${fx}, ${fy}).`,
    answer,
    [
      X && Y ? `Svar: ${cap(Y)} er ${fy} når ${X} er ${fx}.` : `Svar: y = ${fy} når x = ${fx}.`,
      `Jeg leste av y-verdien i skjæringspunktet mellom grafen og linjen x = ${fx}, og fant ${name}(${fx}) = ${fy}.`,
      `I GeoGebra kan verdien også regnes ut direkte ved å skrive ${name}(${fx}) i algebrafeltet.`,
      FIGURE_TIP,
    ],
  );
}

// "For x fra 0 til 10 " in front of a result, when the task gave no start and end and the default
// range was used (there may be more results outside it).
const rangeLead = (a, b) => `For x fra ${ex(a)} til ${ex(b)} `;

// outside: solutions found outside the default range (only with defaultRange).
export function solveForSentence(args) {
  const { name, k, xs, a, b, d, X, Y, defaultRange = false, outside = [] } = withoutDefaultRange(args, 'xs', byNumber);
  const fk = ex(k);
  let main;
  if (xs.length === 0) {
    main = `Grafen til ${name} og linjen y = ${fk} skjærer ikke hverandre for x fra ${ex(a)} til ${ex(b)}.`;
  } else {
    const when = join(xs.map((x) => `x = ${formatNumber(x, d)}`));
    main = defaultRange
      ? `${rangeLead(a, b)}skjærer grafen til ${name} og linjen y = ${fk} hverandre når ${when}.`
      : `Grafen til ${name} og linjen y = ${fk} skjærer hverandre når ${when}.`;
    if (xs.length === 1 && !outside.length && X && Y) main += ` Det betyr at ${Y} er ${fk} når ${X} er ${formatNumber(xs[0], d)}.`;
    if (xs.length > 1 && !outside.length && X && Y) main += ` Det betyr at ${Y} er ${fk} ${xs.length === 2 ? 'to' : xs.length} ganger: ${join(xs.map((x) => `når ${X} er ${formatNumber(x, d)}`))}.`;
  }
  if (defaultRange && outside.length) {
    main += ` Utenfor x fra ${ex(a)} til ${ex(b)} skjærer de ${xs.length ? 'også ' : ''}hverandre når ${join(outside.map((x) => `x = ${formatNumber(x, d)}`))}.`;
  }
  const all = [...xs, ...outside];
  return withMethod(
    `Jeg har tegnet grafen til ${name} og den vannrette linjen y = ${fk} i GeoGebra, og funnet skjæringspunktene mellom dem med verktøyet «Skjæring mellom to objekt».`,
    main,
    [
      all.length ? `Likningen ${name}(x) = ${fk} har ${all.length === 1 ? 'løsningen' : 'løsningene'} ${join(all.map((x) => `x = ${formatNumber(x, d)}`))}.` : `Likningen ${name}(x) = ${fk} har ingen løsning for x fra ${ex(a)} til ${ex(b)}.`,
      `Jeg har tegnet linjen y = ${fk} og funnet skjæringspunktene med grafen i GeoGebra. x-verdiene til skjæringspunktene er løsningene.`,
      `I CAS i GeoGebra kan likningen også løses med kommandoen NLøs(${name}(x) = ${fk}).`,
      FIGURE_TIP,
    ],
  );
}

// f(x) = g(x) for an expression with x typed in question 3 (gExpr, echoed as typed): the x-values
// where the graphs of f and g meet. outside: solutions found outside the default range.
export function solveForFunctionSentence(args) {
  const { f, g, gExpr, xs, a, b, d, defaultRange = false, outside = [] } = withoutDefaultRange(args, 'xs', byNumber);
  const when = (list) => join(list.map((x) => `x = ${formatNumber(x, d)}`));
  let main;
  if (xs.length === 0) {
    main = `Grafen til ${f} og grafen til ${g} skjærer ikke hverandre for x fra ${ex(a)} til ${ex(b)}.`;
  } else {
    main = defaultRange
      ? `${rangeLead(a, b)}skjærer grafen til ${f} og grafen til ${g} hverandre når ${when(xs)}.`
      : `Grafen til ${f} og grafen til ${g} skjærer hverandre når ${when(xs)}.`;
  }
  if (defaultRange && outside.length) {
    main += ` Utenfor x fra ${ex(a)} til ${ex(b)} skjærer de ${xs.length ? 'også ' : ''}hverandre når ${when(outside)}.`;
  }
  const all = [...xs, ...outside];
  return withMethod(
    `Jeg har tegnet grafen til ${f} og grafen til ${g}(x) = ${gExpr} i GeoGebra, og funnet skjæringspunktene med verktøyet «Skjæring mellom to objekt».`,
    main,
    [
      all.length ? `Likningen ${f}(x) = ${gExpr} har ${all.length === 1 ? 'løsningen' : 'løsningene'} ${when(all)}.` : `Likningen ${f}(x) = ${gExpr} har ingen løsning for x fra ${ex(a)} til ${ex(b)}.`,
      `Jeg har tegnet ${g}(x) = ${gExpr} og funnet skjæringspunktene med grafen til ${f} i GeoGebra. x-verdiene til skjæringspunktene er løsningene.`,
      `I CAS i GeoGebra kan likningen også løses med kommandoen NLøs(${f}(x) = ${gExpr}).`,
      FIGURE_TIP,
    ],
  );
}

// outside: intersection points found outside the default range (only with defaultRange).
export function intersectionSentence(args) {
  const { f, g, points, a, b, d, X, Y, defaultRange = false, outside = [] } = withoutDefaultRange(args, 'points', byPointX);
  // The "Det betyr at ..." context is only when there is nothing outside the range.
  const ctx = defaultRange && outside.length ? {} : { X, Y };
  let answer = intersectionMain({ f, g, points, a, b, d, ...ctx, defaultRange });
  if (defaultRange && outside.length) {
    answer += ` Utenfor x fra ${ex(a)} til ${ex(b)} er det også skjæringspunkt i ${join(outside.map((p) => pt(p, d)))}.`;
  }
  const all = [...points, ...outside];
  return withMethod(
    `Jeg har tegnet grafene til ${f} og ${g} i samme koordinatsystem i GeoGebra, og funnet skjæringspunktene med verktøyet «Skjæring mellom to objekt».`,
    answer,
    [
      all.length
        ? `Grafene er like når ${join(all.map((p) => `x = ${formatNumber(p.x, d)}`))}. Da er ${f}(x) = ${g}(x).`
        : `Grafene til ${f} og ${g} møtes ikke for x fra ${ex(a)} til ${ex(b)}, så ${f}(x) og ${g}(x) er aldri like der.`,
      all.length === 1 && X && Y
        ? `Svar: Når ${X} er ${formatNumber(all[0].x, d)}, er ${Y} like stor for begge, nemlig ${formatNumber(all[0].y, d)}.`
        : '',
      `I GeoGebra kan skjæringspunktene også finnes med kommandoen Skjæring(${f}, ${g}, ${ex(a)}, ${ex(b)}).`,
      FIGURE_TIP,
    ],
  );
}

function intersectionMain({ f, g, points, a, b, d, X, Y, defaultRange }) {
  if (points.length === 0) return `Ingen skjæringspunkt mellom ${f} og ${g} for x fra ${ex(a)} til ${ex(b)}.`;
  if (points.length === 1) {
    const p = points[0];
    let main = defaultRange
      ? `${rangeLead(a, b)}er skjæringspunktet mellom ${f} og ${g} ${pt(p, d)}.`
      : `Skjæringspunktet mellom ${f} og ${g} er ${pt(p, d)}.`;
    if (X && Y) main += ` Det betyr at ${f} og ${g} har samme verdi, ${formatNumber(p.y, d)}, når ${X} er ${formatNumber(p.x, d)}.`;
    return main;
  }
  const all = join(points.map((p) => pt(p, d)));
  let main = defaultRange
    ? `${rangeLead(a, b)}er skjæringspunktene mellom ${f} og ${g} ${all}.`
    : `Skjæringspunktene mellom ${f} og ${g} er ${all}.`;
  if (X && Y) main += ` Det betyr at ${f} og ${g} har samme verdi når ${X} er ${join(points.map((p) => formatNumber(p.x, d)))}.`;
  return main;
}

// outside: turning points found outside 0 to 10 ({ x, y, kind: 'max' | 'min' }, only with defaultRange).
// Without a range from the task there are no ends: the largest and smallest values are the turning
// points found anywhere in SEARCH_RANGE.
// local: the task gave no range, so the turning points are only the highest and lowest values near
// them (the function may go on growing): the short answer names them as top and bottom points.
export function extremumSentence({ name, result, a, b, d, X, Y, defaultRange = false, outside = [], local = false }) {
  if (defaultRange) {
    const add = (list, kind) => [...list, ...outside.filter((p) => p.kind === kind)].sort(byPointX);
    return extremumSentence({
      name, d, X, Y, a: SEARCH_RANGE.lo, b: SEARCH_RANGE.hi, local: true,
      result: { tops: add(result.tops, 'max'), bottoms: add(result.bottoms, 'min'), maxAtEnd: null, minAtEnd: null },
    });
  }
  const { tops, bottoms, maxAtEnd, minAtEnd } = result;
  const parts = [];
  const ctx = X && Y;
  // With the default range the first sentence starts "For x fra 0 til 10 er toppunktet ...", and the
  // end sentences name the range instead of "i intervallet".
  const lead = (plain, inverted) => (defaultRange && !parts.length ? `${rangeLead(a, b)}er ${inverted}` : plain);
  const inRange = defaultRange ? `for x fra ${ex(a)} til ${ex(b)}` : 'i intervallet';

  if (tops.length === 1) {
    const p = tops[0];
    let s = `${lead('Toppunktet er', 'toppunktet')} ${pt(p, d)}.`;
    if (ctx) s += ` Det betyr at ${Y} var høyest når ${X} var ${formatNumber(p.x, d)}, og da var ${Y} ${formatNumber(p.y, d)}.`;
    parts.push(s);
  } else if (tops.length > 1) {
    parts.push(`${lead('Toppunktene er', 'toppunktene')} ${join(tops.map((p) => pt(p, d)))}.`);
  }

  if (bottoms.length === 1) {
    const p = bottoms[0];
    let s = `${lead('Bunnpunktet er', 'bunnpunktet')} ${pt(p, d)}.`;
    if (ctx) s += ` Det betyr at ${Y} var lavest når ${X} var ${formatNumber(p.x, d)}, og da var ${Y} ${formatNumber(p.y, d)}.`;
    parts.push(s);
  } else if (bottoms.length > 1) {
    parts.push(`${lead('Bunnpunktene er', 'bunnpunktene')} ${join(bottoms.map((p) => pt(p, d)))}.`);
  }

  // The end x is a or b, which the student typed: echoed exactly.
  const endText = (e) => (e.end === 'start' ? 'starten' : 'slutten');
  if (maxAtEnd) {
    parts.push(`Den største verdien ${inRange} er ${name}(${ex(maxAtEnd.x)}) = ${formatNumber(maxAtEnd.y, d)}, ved ${endText(maxAtEnd)} av intervallet.`);
  }
  if (minAtEnd) {
    parts.push(`Den minste verdien ${inRange} er ${name}(${ex(minAtEnd.x)}) = ${formatNumber(minAtEnd.y, d)}, ved ${endText(minAtEnd)} av intervallet.`);
  }

  const main = parts.length
    ? parts.join(' ')
    : `Fant ingen topp- eller bunnpunkt for x fra ${ex(a)} til ${ex(b)}.`;
  const ends = maxAtEnd || minAtEnd ? ', og sammenlignet med verdiene i endepunktene av intervallet' : '';
  // The largest and smallest value overall, for the short answer. An end x was typed: echoed exactly.
  const high = [...tops, ...(maxAtEnd ? [maxAtEnd] : [])].sort((p, q) => q.y - p.y)[0];
  const low = [...bottoms, ...(minAtEnd ? [minAtEnd] : [])].sort((p, q) => p.y - q.y)[0];
  const xOf = (p) => (p === maxAtEnd || p === minAtEnd ? ex(p.x) : formatNumber(p.x, d));
  const short = local
    ? [
      tops.length ? `${tops.length === 1 ? 'Toppunktet er' : 'Toppunktene er'} ${join(tops.map((p) => pt(p, d)))}.` : '',
      bottoms.length ? `${bottoms.length === 1 ? 'Bunnpunktet er' : 'Bunnpunktene er'} ${join(bottoms.map((p) => pt(p, d)))}.` : '',
    ].filter(Boolean).join(' ')
    : [
      high ? `Den største verdien er ${formatNumber(high.y, d)}, når x = ${xOf(high)}.` : '',
      low ? `Den minste verdien er ${formatNumber(low.y, d)}, når x = ${xOf(low)}.` : '',
    ].filter(Boolean).join(' ');
  return withMethod(
    `Jeg har tegnet grafen til ${name} i GeoGebra og brukt verktøyet «Ekstremalpunkt» for å finne topp- og bunnpunktene${ends}.`,
    main,
    [
      short && `Svar: ${short}`,
      ctx && high && !local ? `${cap(Y)} er størst når ${X} er ${xOf(high)}. Da er ${Y} ${formatNumber(high.y, d)}.` : '',
      local && (tops.length || bottoms.length) ? 'Oppgaven ga ikke noe område for x, så dette er topp- og bunnpunktene på grafen. Funksjonen kan bli større eller mindre lenger ut.' : '',
      `I GeoGebra kan topp- og bunnpunktene også finnes med kommandoen Ekstremalpunkt(${name}, ${ex(a)}, ${ex(b)}).`,
      FIGURE_TIP,
    ],
  );
}

const MODEL_INTRO = {
  'lineær': 'Den lineære modellen er',
  eksponentiell: 'Den eksponentielle modellen er',
  andregrad: 'Andregradsmodellen er',
  potens: 'Potensmodellen er',
};

// The model as the object of a sentence ("Jeg valgte den lineære modellen").
const MODEL_OBJECT = {
  'lineær': 'den lineære modellen',
  eksponentiell: 'den eksponentielle modellen',
  andregrad: 'andregradsmodellen',
  potens: 'potensmodellen',
};

// r2 is given when the model was chosen automatically: one sentence says why, with R² to 4 decimals.
// bestR2 is the highest R² of all models tried. If the chosen model's R² is lower, it was chosen
// because it is simpler and within 0,01 of the best, and the sentence says so.
// from: x is counted from this x-value (models.xStart), e.g. 2010: "Her er x antall år etter 2010".
function fromSentence(name, X, Y, from) {
  const x = X ? `x antall ${X} etter ${ex(from)}` : `x regnet fra ${ex(from)}, så x = 0 er ${ex(from)}`;
  return ` Her er ${x}${Y ? ` og ${name}(x) ${Y}` : ''}.`;
}

export function regressionSentence({ expr, name, model, X, Y, r2, bestR2, from = null }) {
  const intro = MODEL_INTRO[model];
  if (!intro) throw new Error(`Ukjent modell: ${model}`);
  // A model HexGebra chose (r2 given) is explained the way a student would: by the shape of the
  // points. R² is not part of the 1P exam and GeoGebra has no command that picks the model, so it is
  // only in the examples, with where to see it in GeoGebra's own regression window.
  const why = r2 !== undefined ? ` ${MODEL_WHY[model]}` : '';
  const r2Example = r2 !== undefined
    ? `R² = ${formatFixed(r2, 4)} sier hvor godt modellen passer med punktene (1 er helt nøyaktig). Du ser R² for hver modell med knappen «Vis regresjonsvinduet».`
    : '';
  const here = from !== null ? fromSentence(name, X, Y, from) : name ? hereSentence(name, X, Y) : '';
  const answer = `${intro} ${expr}.${here}`;
  return {
    main: `Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ${intro} ${expr}.${why}${here}`,
    answer,
    examples: [
      answer,
      'Modellen passer godt med tallene i tabellen, fordi punktene ligger nær grafen.',
      r2Example,
      `Jeg laget en liste med punktene fra tabellen og brukte kommandoen ${MODEL_COMMAND[model]}(liste1${model === 'andregrad' ? ', 2' : ''}) for å finne ${MODEL_OBJECT[model]}.`,
      modelMeaning({ model, expr, name, Y, from }),
      FIGURE_TIP,
    ].filter(Boolean),
  };
}

// Why this model, from the shape of the points (for a model HexGebra chose).
const MODEL_WHY = {
  'lineær': 'Jeg valgte en lineær modell fordi punktene ligger omtrent på en rett linje.',
  eksponentiell: 'Jeg valgte en eksponentiell modell fordi verdiene endrer seg med omtrent samme prosent for hvert steg.',
  andregrad: 'Jeg valgte en andregradsmodell fordi punktene ligger på en bue som stiger og synker (eller synker og stiger).',
  potens: 'Jeg valgte en potensmodell fordi punktene ligger på en kurve som starter i origo og vokser stadig raskere.',
};

// The model command in Norwegian GeoGebra.
const MODEL_COMMAND = {
  'lineær': 'RegLin',
  eksponentiell: 'RegEksp',
  andregrad: 'RegPoly',
  potens: 'RegPot',
};

// What the model's numbers mean, for the exam's "Hva forteller tallene i modellen?", with the
// numbers of this model (never a made-up example, which would not match the student's model).
// expr: the model as shown ("K(x) = 27,82 · 1,2^x"); from: x counted from this x-value, or null.
// Returns '' when the numbers cannot be read from expr.
const num = (t) => Number(String(t).replace(/\s/g, '').replace('−', '-').replace(',', '.'));
const SUP_DIGITS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

export function modelMeaning({ model, expr, name = 'f', Y, from = null }) {
  const rhs = String(expr).replace(/^.*?=\s*/, '').trim();
  const what = Y || `${name}(x)`;
  const atZero = from !== null ? `x = 0, altså i ${ex(from)}` : 'x = 0';
  if (model === 'eksponentiell') {
    const m = rhs.match(/^(-?[\d,]+)\s*·\s*([\d,]+)\s*(?:\^\s*x|ˣ)$/);
    if (!m) return '';
    const b = num(m[2]);
    const pct = formatNumber(Math.abs((b - 1) * 100), 2);
    const change = b === 1 ? `${what} er den samme for alle x` : `${what} ${b > 1 ? 'øker' : 'minker'} med ${pct} % for hver gang x øker med 1`;
    return `Startverdien er ${m[1]}: ${what} er ${m[1]} når ${atZero}. Vekstfaktoren er ${m[2]}, så ${change}.`;
  }
  if (model === 'lineær') {
    const m = rhs.match(/^(-?[\d,]*)\s*x(?:\s*([+-])\s*([\d,]+))?$/);
    if (!m) return '';
    const a = m[1] === '' ? '1' : m[1] === '-' ? '-1' : m[1];
    const b = m[3] ? `${m[2] === '-' ? '-' : ''}${m[3]}` : '0';
    const av = num(a);
    return `Stigningstallet er ${a}: ${what} ${av >= 0 ? 'øker' : 'minker'} med ${String(a).replace('-', '')} for hver gang x øker med 1. Konstantleddet er ${b}: ${what} er ${b} når ${atZero}.`;
  }
  if (model === 'andregrad') {
    const m = rhs.match(/^(-?[\d,]*)\s*x(?:²|\^2)/);
    if (!m) return '';
    const a = m[1] === '' ? '1' : m[1] === '-' ? '-1' : m[1];
    return num(a) < 0
      ? `Tallet foran x² er ${a}, som er negativt, så grafen har et toppunkt: ${what} øker først og minker så.`
      : `Tallet foran x² er ${a}, som er positivt, så grafen har et bunnpunkt: ${what} minker først og øker så.`;
  }
  if (model === 'potens') {
    const m = rhs.match(/^(-?[\d,]+)\s*·?\s*x\s*(?:\^\s*\(?(-?[\d,]+)\)?|([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+))?$/);
    if (!m) return '';
    const b = m[2] || (m[3] ? [...m[3]].map((c) => SUP_DIGITS[c]).join('') : '1');
    return `I ${name}(x) = a · xᵇ er a = ${m[1]}, som er ${what} når x = 1, og b = ${b}${num(b) > 1 ? ', så grafen blir brattere og brattere' : ''}.`;
  }
  return '';
}

const GROWTH_EXAMPLE = 'Vekstfaktoren er 1 + p/100 ved økning og 1 - p/100 ved nedgang.';

// The growth factor is never rounded: 1 + 2,5/100 is 1,025, not 1,03.
export function growthFactorSentence({ p, dir, factor }) {
  const fp = ex(p);
  const main = dir === 'ned'
    ? `En nedgang på ${fp} % gir vekstfaktoren 1 - ${fp}/100 = ${ex(factor)}.`
    : `En økning på ${fp} % gir vekstfaktoren 1 + ${fp}/100 = ${ex(factor)}.`;
  return {
    main,
    answer: main,
    examples: [
      `Vekstfaktoren for ${dir === 'ned' ? 'en nedgang' : 'en økning'} på ${fp} % er ${ex(factor)}.`,
      GROWTH_EXAMPLE,
      `Å gange med ${ex(factor)} er det samme som å ${dir === 'ned' ? 'trekke fra' : 'legge til'} ${fp} %.`,
    ],
  };
}

export function valueAfterSentence({ start, factor, n, result, d, X, Y }) {
  const fn = ex(n);
  const calc = `${ex(start)} · ${ex(factor)}^${fn} = ${formatNumber(result, d)}`;
  const what = Y || 'verdien';
  const answer = X
    ? `Når ${X} er ${fn}, er ${what} ${calc}.`
    : `Etter ${fn} perioder er ${what} ${calc}.`;
  return withMethod(
    'Verdien etter n perioder er startverdi · vekstfaktorⁿ.',
    answer,
    [
      `Svar: ${cap(what)} blir ${formatNumber(result, d)}.`,
      `Jeg har brukt formelen for eksponentiell vekst: ${ex(start)} · ${ex(factor)}^${fn} = ${formatNumber(result, d)}.`,
      GROWTH_EXAMPLE,
      'Kryss av for «Tegn graf» for å vise utviklingen i GeoGebra.',
    ],
  );
}

export function percentChangeSentence({ from, to, diff, percent, d, Y }) {
  let main = `Endringen${Y ? ` i ${Y}` : ''} fra ${ex(from)} til ${ex(to)} er ${formatNumber(diff, d)}.`;
  const shown = formatNumber(Math.abs(percent), d);
  if (percent === 0 || shown === '0') main += ' Verdien er uendret.';
  else main += ` Det er ${percent < 0 ? 'en nedgang' : 'en økning'} på ${shown} %.`;
  return withMethod(
    'Prosentvis endring er endringen delt på startverdien, ganget med 100 %.',
    main,
    [
      `Utregning: (${ex(to)} − ${par(ex(from))})/${par(ex(from))} · 100 % = ${formatNumber(percent, d)} %.`,
      shown === '0' ? '' : `${Y ? cap(Y) : 'Verdien'} ${percent < 0 ? 'gikk ned' : 'gikk opp'} med ${shown} % fra ${ex(from)} til ${ex(to)}.`,
      'Prosentvis endring = endring / startverdi · 100 %.',
      'Husk at du alltid deler på startverdien, altså verdien før endringen.',
    ],
  );
}

// What the function value did, for the rate sentences: Y if given, else "funksjonsverdien".
const whatChanges = (Y) => Y || 'funksjonsverdien';

// Question 5. v is computed (rounded to d); x1 and x2 were typed (echoed exactly).
export function averageRateSentence({ x1, x2, v, d, Y, name = 'f', y1, y2 }) {
  const who = whatChanges(Y);
  let main = `Den gjennomsnittlige vekstfarten fra x = ${ex(x1)} til x = ${ex(x2)} er ${formatNumber(v, d)}.`;
  const dir = changeWord(v, d);
  if (dir === 'null') main += ` Det betyr at ${who} i gjennomsnitt var uendret i dette intervallet.`;
  else main += ` Det betyr at ${who} i gjennomsnitt ${dir === 'opp' ? 'økte' : 'minket'} med ${formatNumber(Math.abs(v), d)} per enhet på x-aksen i dette intervallet.`;
  const calc = Number.isFinite(y1) && Number.isFinite(y2)
    ? `Utregning: (${name}(${ex(x2)}) − ${name}(${ex(x1)}))/(${par(ex(x2))} − ${par(ex(x1))}) = (${formatNumber(y2, d)} − ${par(formatNumber(y1, d))})/(${par(ex(x2))} − ${par(ex(x1))}) ≈ ${formatNumber(v, d)}.`
    : '';
  return withMethod(
    `Jeg har markert punktene på grafen til ${name} der x = ${ex(x1)} og x = ${ex(x2)} i GeoGebra, tegnet linjen gjennom dem og funnet stigningstallet til linjen med verktøyet «Stigning».`,
    main,
    [
      calc,
      'Jeg har tegnet linjen gjennom de to punktene. Stigningstallet til linjen er den gjennomsnittlige vekstfarten.',
      `Gjennomsnittlig vekstfart = (${name}(x₂) − ${name}(x₁))/(x₂ − x₁): endringen i y delt på endringen i x.`,
      FIGURE_TIP,
    ],
  );
}

// Question 6 "Stigningstall": the slope of the line through (x1, f(x1)) and (x2, f(x2)), with a
// practical interpretation. x1, x2 typed (echoed exactly); y1, y2, v computed (rounded to d).
export function slopeSentence({ name = 'f', x1, x2, y1, y2, v, d, X, Y }) {
  const a = formatNumber(v, d);
  const dir = changeWord(v, d);
  const who = Y || `${name}(x)`;
  const per = X ? `for hver gang ${X} øker med 1` : 'for hver gang x øker med 1';
  const range = `fra x = ${ex(x1)} til x = ${ex(x2)}`;
  let answer = `Stigningstallet er ${a}.`;
  if (dir === 'null') answer += ` Det betyr at ${who} i gjennomsnitt er uendret ${range}.`;
  else answer += ` Det betyr at ${who} i gjennomsnitt ${dir === 'opp' ? 'øker' : 'minker'} med ${formatNumber(Math.abs(v), d)} ${per}, ${range}.`;
  const P1 = `(${ex(x1)}, ${name}(${ex(x1)}))`;
  const P2 = `(${ex(x2)}, ${name}(${ex(x2)}))`;
  return withMethod(
    `Jeg har markert punktene ${P1} og ${P2} på grafen i GeoGebra, tegnet linjen gjennom dem med verktøyet «Linje» og funnet stigningstallet med verktøyet «Stigning».`,
    answer,
    [
      `Utregning: a = (${name}(${ex(x2)}) − ${name}(${ex(x1)}))/(${par(ex(x2))} − ${par(ex(x1))}) = (${formatNumber(y2, d)} − ${par(formatNumber(y1, d))})/(${par(ex(x2))} − ${par(ex(x1))}) ≈ ${a}.`,
      `Stigningstallet til linjen er det samme som den gjennomsnittlige vekstfarten ${range}.`,
      `I GeoGebra: Linje(A, B) tegner linjen, og Stigning(linjen) gir stigningstallet med stigningstrekanten.`,
      FIGURE_TIP,
    ],
  );
}

// Question 6. v = f'(x0), rounded to d; x0 was typed (echoed exactly).
export function instantRateSentence({ x0, v, d, Y, name = 'f' }) {
  const who = whatChanges(Y);
  let main = `Den momentane vekstfarten når x = ${ex(x0)} er ${formatNumber(v, d)}.`;
  const dir = changeWord(v, d);
  if (dir === 'null') main += ` Det betyr at ${who} verken økte eller minket akkurat da.`;
  else main += ` Det betyr at ${who} ${dir === 'opp' ? 'økte' : 'minket'} med ${formatNumber(Math.abs(v), d)} per enhet på x-aksen akkurat da.`;
  return withMethod(
    `Jeg har tegnet tangenten til grafen til ${name} i punktet der x = ${ex(x0)} med verktøyet «Tangent» i GeoGebra, og funnet stigningstallet til tangenten med verktøyet «Stigning».`,
    main,
    [
      `${name}'(${ex(x0)}) = ${formatNumber(v, d)}.`,
      'Jeg har tegnet tangenten i punktet. Stigningstallet til tangenten er den momentane vekstfarten.',
      `I GeoGebra kan den momentane vekstfarten også regnes ut ved å skrive ${name}'(${ex(x0)}) i algebrafeltet.`,
      FIGURE_TIP,
    ],
  );
}

// Question 10. x and y are rounded to d (a whole number shows as one).
export function equationSystemSentence({ x, y, d, xName, yName }) {
  const fx = formatNumber(x, d);
  const fy = formatNumber(y, d);
  let main = `Løsningen er x = ${fx} og y = ${fy}.`;
  if (xName && yName) main += ` Det betyr at ${xName} er ${fx} og ${yName} er ${fy}.`;
  return withMethod(
    'Jeg har skrevet inn begge likningene i algebrafeltet i GeoGebra. Hver likning blir en rett linje, og jeg har funnet skjæringspunktet mellom linjene med verktøyet «Skjæring mellom to objekt».',
    main,
    [
      `Skjæringspunktet er (${fx}, ${fy}), så x = ${fx} og y = ${fy} passer i begge likningene.`,
      xName && yName ? `Svar: ${cap(xName)} er ${fx}, og ${yName} er ${fy}.` : '',
      'Sjekk gjerne svaret ved å sette x og y inn i begge likningene.',
      FIGURE_TIP,
    ],
  );
}

// The note shown whenever the default range 0 to 10 was used for an interval question.
export const DEFAULT_RANGE_NOTE = 'Du har ikke skrevet inn «fra x» og «til x», så HexGebra har valgt å se på x fra 0 til 10. Står det et område i oppgaven, skriv det inn under «1 · Funksjonen fra oppgaven».';

// Turning points outside the default range: "Det finnes også et toppunkt utenfor 0–10: (-1, 2)."
export function outsideTurningNote(points, d, lo = 0, hi = 10) {
  return points.map((p) => `Det finnes også et ${p.kind === 'max' ? 'toppunkt' : 'bunnpunkt'} utenfor ${ex(lo)}–${ex(hi)}: ${pt(p, d)}.`).join(' ');
}

const joinOr = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} eller ${items[items.length - 1]}`;

// Question 4. left: "f(x)"; right: what it is compared with as shown ("0", "1/3" or "g(x)").
// The result of solveInequality (lib/inequality.js): intervals, points (≥/≤: single x where f(x) = k),
// excluded (>/<: x in an interval where f(x) = k), total, all, none. An x that is lo or hi (typed, or
// the default range) is echoed, a crossing is rounded to d. The length is the sum of the intervals;
// if the shown (rounded) ends do not add up to it, it is written as "ca.".
export function inequalitySentence({
  left, right, op, intervals, points = [], excluded = [], total, all = false, none = false, lo, hi, d, X, Y, example,
  defaultRange = false,
}) {
  const word = operator(op).word;
  const end = (v) => (v === lo || v === hi ? ex(v) : formatNumber(v, d));
  const num = (s) => Number(String(s).replace(',', '.'));
  const xIs = (list) => list.map((x) => `x = ${end(x)}`);
  let main;
  if (none) main = `${left} er aldri ${word} ${right} for x fra ${ex(lo)} til ${ex(hi)}.`;
  else if (all) main = `${left} er ${word} ${right} for alle x fra ${ex(lo)} til ${ex(hi)}.`;
  else if (!intervals.length) main = `${left} er ${word} ${right} bare når ${joinOr(xIs(points))}.`;
  else {
    const between = join(intervals.map(([u, v]) => `mellom ${end(u)} og ${end(v)}`));
    let where = between;
    if (points.length) where += ` og når ${joinOr(xIs(points))}`;
    if (excluded.length) where += ` (men ikke ${joinOr(xIs(excluded))})`;
    main = `${left} er ${word} ${right} når x er ${where}.`;
    const shownTotal = intervals.reduce((s, [u, v]) => s + num(end(v)) - num(end(u)), 0);
    const T = formatNumber(total, d);
    const len = formatNumber(shownTotal, d) === T ? T : `ca. ${T}`;
    main += intervals.length === 1 ? ` Det er et intervall på ${len}.` : ` Det er intervaller på til sammen ${len}.`;
    if (X && Y && !points.length && !excluded.length) main += ` Det betyr at ${Y} er ${word} ${right} når ${X} er ${between}.`;
  }
  if (defaultRange) main += ` Oppgaven ga ikke noe område for x, så jeg har sett på x fra ${ex(lo)} til ${ex(hi)}.`;
  const side = op === 'gt' || op === 'ge' ? 'over' : 'under';
  const method = example || `Jeg har tegnet linjen y = ${right} og funnet skjæringspunktene med grafen i GeoGebra. Mellom skjæringspunktene har jeg sett om grafen ligger ${side} linjen.`;
  // The intervals in inequality notation: "2,1 < x < 7,9" (≤ at the range ends and for ≥ / ≤).
  const strict = op === 'gt' || op === 'lt';
  const rel = (v) => (v === lo || v === hi || !strict ? '≤' : '<');
  const notation = intervals.map(([u, v]) => `${end(u)} ${rel(u)} x ${rel(v)} ${end(v)}`);
  return withMethod(
    method,
    main,
    [
      notation.length ? `${left} ${OP_SYMBOL[op]} ${right} for ${join(notation)}.` : '',
      `Der grafen ligger ${side} linjen y = ${right}, er ${left} ${word} ${right}.`,
      FIGURE_TIP,
    ],
  );
}

const OP_SYMBOL = { gt: '>', lt: '<', ge: '≥', le: '≤' };

// --- Question 9 "Funksjon fra to punkter" ---
// Numbers are not grouped (290000, as in GeoGebra), so a copied expression can be typed into GeoGebra.
// A negative value inside a calculation is put in parentheses: 5 − (-2).
const par = (s) => (String(s).startsWith('-') ? `(${s})` : String(s));

// A computed value as shown: d decimals, but never 0 when it is not (then more decimals, up to 10).
// exact: false when the shown value is rounded (the sentence then writes ≈ or "ca.").
function shownValue(v, d) {
  let s = formatNumber(v, d);
  for (let k = d + 1; s === '0' && v !== 0 && k <= 10; k++) s = formatNumber(v, k);
  return { s, exact: s === formatExact(v) };
}

// "Det betyr at y øker med 6250 for hver gang x øker med 1." (or Y and X from the axis names).
const perStep = (Y, X, change) => `Det betyr at ${Y || 'y'} ${change} for hver gang ${X || 'x'} øker med 1.`;

// x1, y1, x2, y2: typed (numbers, or echoed expressions); a, b computed.
export function linearPointsSentence({ name, x1, y1, x2, y2, a, b, d, X, Y }) {
  const A = shownValue(a, d);
  const B = shownValue(b, d);
  let main = `Stigningstallet er a = (${par(ex(y2))} − ${par(ex(y1))})/(${par(ex(x2))} − ${par(ex(x1))}) ${A.exact ? '=' : '≈'} ${A.s}, og konstantleddet er b = `;
  main += x1 === 0 ? `${ex(y1)}.` : `${par(ex(y1))} − ${par(A.s)} · ${par(ex(x1))} ${A.exact && B.exact ? '=' : '≈'} ${B.s}.`;
  const term = a === 0 ? '' : `${A.s === '1' ? '' : A.s === '-1' ? '-' : A.s}x`;
  let expr = term;
  if (!term) expr = B.s;
  else if (B.s !== '0') expr += B.s.startsWith('-') ? ` - ${B.s.slice(1)}` : ` + ${B.s}`;
  main += ` Funksjonen er ${name}(x) ${A.exact && B.exact ? '=' : '≈'} ${expr}.`;
  if (a === 0) main += ` Det betyr at ${Y || 'y'} er den samme for alle ${X || 'x'}.`;
  else main += ` ${perStep(Y, X, `${a > 0 ? 'øker' : 'synker'} med ${A.exact ? '' : 'ca. '}${shownValue(Math.abs(a), d).s}`)}`;
  return {
    main,
    answer: main,
    examples: [
      'Jeg har brukt formelen a = (y₂ − y₁)/(x₂ − x₁) for stigningstallet.',
      'Konstantleddet b er verdien når x = 0, der grafen skjærer y-aksen.',
      `Jeg kan kontrollere svaret ved å tegne ${name} i GeoGebra og se at grafen går gjennom begge punktene. Kommandoen RegLin({(${ex(x1)}, ${ex(y1)}), (${ex(x2)}, ${ex(y2)})}) gir den samme linjen.`,
    ],
  };
}

export function exponentialPointsSentence({ name, x1, y1, x2, y2, a, b, d, X, Y }) {
  const dx = x1 === 0 ? ex(x2) : `(${par(ex(x2))} − ${par(ex(x1))})`;
  // At least 4 decimals, so a factor such as 1,0201 is not shown as 1,02 (or as 1).
  const B = formatGrowthBase(b, Math.max(d, 4));
  const eq = B === formatExact(b) ? '=' : '≈';
  const pct = (b - 1) * 100;
  const P = formatNumber(Math.abs(pct), d);
  const change = P === '0' ? null : `${pct > 0 ? 'en økning' : 'en nedgang'} på ${P} %`;
  let main = `Vekstfaktoren er b = (${ex(y2)}/${ex(y1)})^(1/${dx}) ${eq} ${B}, altså ${change || 'ingen endring'} per x.`;
  const A = x1 === 0 ? { s: ex(y1), exact: true } : shownValue(a, d);
  if (x1 !== 0) main += ` Startverdien er a = ${ex(y1)}/b^${par(ex(x1))} ${A.exact ? '=' : '≈'} ${A.s}.`;
  main += ` Funksjonen er ${name}(x) ${A.exact && eq === '=' ? '=' : '≈'} ${A.s} · ${B}ˣ.`;
  if (change && (X || Y)) main += ` ${perStep(Y, X, `${pct > 0 ? 'øker' : 'synker'} med ${P} %`)}`;
  return {
    main,
    answer: main,
    examples: [
      'Jeg har brukt formelen b = (y₂/y₁)^(1/(x₂ − x₁)) for vekstfaktoren.',
      `Vekstfaktoren b = ${B} betyr at verdien ganges med ${B} for hver gang x øker med 1.`,
      `Jeg kan kontrollere svaret ved å tegne ${name} i GeoGebra og se at grafen går gjennom begge punktene. Kommandoen RegEksp({(${ex(x1)}, ${ex(y1)}), (${ex(x2)}, ${ex(y2)})}) gir den samme modellen.`,
    ],
  };
}

// --- Question 11 "Er modellen god? Gyldighetsområde" ---
const VERDICT = {
  god: 'Modellen passer godt med tallene, fordi alle avvikene er små.',
  ganske: 'Modellen passer ganske godt, men noen avvik er merkbare.',
  'dårlig': 'Modellen passer dårlig med noen av tallene.',
};

// dev: from deviations() (lib/modelCheck.js). negative: from negativeRegions(), where the model is
// below 0. One sentence per row. The verdict follows the percentage as it is shown (rounded to d); a
// row with y = 0 has no percentage, so it is named, and counts in the verdict as its deviation in % of
// the largest |y| in the table.
export function modelCheckSentences({ dev, d, negative = [] }) {
  const mains = [];
  let first = `Den største forskjellen mellom modellen og tallene i tabellen er ${formatNumber(dev.maxAbs, d)} (ved x = ${ex(dev.absAt)})`;
  first += Number.isFinite(dev.relAtAbs) ? `, som er ${formatNumber(dev.relAtAbs, d)} % av tabellverdien.` : '.';
  if (Number.isFinite(dev.maxRel) && dev.relAt !== dev.absAt) {
    first += ` Den største forskjellen i prosent er ${formatNumber(dev.maxRel, d)} % (ved x = ${ex(dev.relAt)}).`;
  }
  const zeros = dev.zeroRows || [];
  if (zeros.length) first += ` ${zeros.length === 1 ? 'Raden' : 'Radene'} med y = 0 er ikke med i prosentsammenligningen.`;
  mains.push(first);
  const shown = Number.isFinite(dev.maxRel) ? Number(formatNumber(dev.maxRel, d).replace(',', '.')) : NaN;
  let worst = shown;
  if (zeros.length && dev.maxAbsY > 0) {
    // Not "small" unless also within 5 % of the largest table value.
    const zeroPct = (100 * Math.max(...zeros.map((z) => z.abs))) / dev.maxAbsY;
    worst = Number.isFinite(shown) ? Math.max(shown, zeroPct) : zeroPct;
  }
  const verdict = fitVerdict(worst);
  if (verdict) mains.push(VERDICT[verdict]);
  mains.push(`Tallene i tabellen går fra x = ${ex(dev.xmin)} til x = ${ex(dev.xmax)}, så modellen er best innenfor dette området.`);
  if (negative.length) {
    const where = negative.map(({ from, to }) => {
      if (from === null) return `når x er mindre enn ${formatNumber(to, d)}`;
      if (to === null) return `når x er større enn ${formatNumber(from, d)}`;
      return `når x er mellom ${formatNumber(from, d)} og ${formatNumber(to, d)}`;
    });
    mains.push(`Modellen gir negative verdier ${join(where)}, så den kan ikke brukes der.`);
  }
  return {
    mains,
    examples: [
      'Jeg har lagt tabellen inn i regnearket i GeoGebra med en kolonne for modellens verdier og en kolonne for avviket (tabellverdi minus modellverdi).',
      'Langt utenfor tabellverdiene vet vi ikke om utviklingen fortsetter på samme måte.',
      'En modell bør bare brukes litt utenfor det området vi har målinger fra. Jo lenger ut, desto mer usikkert blir svaret.',
      'Lim inn et skjermbilde av regnearket og grafen under svaret, så sensor ser avvikene.',
    ],
  };
}

// --- Question 12 "Systematisk oversikt (regneark)" ---
// mode 'størst' / 'minst': xs are the x-values of the best rows (exact, echoed), value the best value
// (rounded to d). mode 'ingen': only what the table shows (start, end, step).
export function overviewSentence({ heading, xName, mode, xs, value, d, step, start, end }) {
  const xn = xName || 'x';
  if (mode === 'ingen') {
    return {
      main: `Jeg har laget en systematisk oversikt i regnearket i GeoGebra med ${xn} fra ${ex(start)} til ${ex(end)} og steg ${ex(step)}.`,
      examples: [
        'Jeg har brukt formler i regnearket, så hver rad regnes ut fra x-verdien i kolonne A.',
        `Kolonne A starter på ${ex(start)}, og hver ny rad er raden over pluss ${ex(step)}.`,
        'Lim inn et skjermbilde av regnearket under svaret.',
      ],
    };
  }
  const answer = `Fra tabellen ser vi at ${heading} er ${mode} når ${xn} er ${joinOr(xs.map((x) => formatExact(x)))}, og da er ${heading} ${formatNumber(value, d)}.`;
  return withMethod(
    `Jeg har laget en systematisk oversikt i regnearket i GeoGebra med ${xn} i kolonne A (steg ${ex(step)}) og formler for ${heading} i neste kolonne, og markert raden der ${heading} er ${mode}.`,
    answer,
    [
      `Tabellen viser verdier med steg ${ex(step)}, så det nøyaktige svaret kan ligge mellom to rader. Bruk «Høyeste / laveste verdi» for et nøyaktig svar.`,
      'Jeg har brukt formler i regnearket, så hver rad regnes ut fra x-verdien i kolonne A.',
      'Lim inn et skjermbilde av regnearket under svaret, med den markerte raden synlig.',
    ],
  );
}
