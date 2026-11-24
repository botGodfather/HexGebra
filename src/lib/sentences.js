// Norwegian answer sentences. Each returns { main, examples }.
// Values the student typed (x, k, a, b, p, start, factor, n, from, to) are echoed exactly with
// formatExact. Only computed results are rounded to the decimals setting `d`.
import {
  formatNumber, formatFixed, echoValue, formatExact, formatGrowthBase,
} from './format.js';
import { changeWord } from './rates.js';
import { operator } from './inequality.js';
import { fitVerdict } from './modelCheck.js';

const join = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`;

const pt = (p, d) => `(${formatNumber(p.x, d)}, ${formatNumber(p.y, d)})`;
// Typed values: a number is echoed exactly, a string (a typed expression such as "π/2") as it is.
const ex = echoValue;

// "Her er x … og f(x) …." with whichever labels were given (empty string if none).
function hereSentence(name, X, Y) {
  if (X && Y) return ` Her er x ${X} og ${name}(x) ${Y}.`;
  if (X) return ` Her er x ${X}.`;
  if (Y) return ` Her er ${name}(x) ${Y}.`;
  return '';
}

export function graphSentence({ name, a, b, X, Y }) {
  return {
    main: `Jeg har tegnet grafen til ${name} i GeoGebra for x-verdier fra ${ex(a)} til ${ex(b)}.${hereSentence(name, X, Y)}`,
    examples: ['Jeg har brukt GeoGebra til å tegne grafen.'],
  };
}

export function valueAtSentence({ name, x, y, d, X, Y }) {
  const fx = ex(x);
  const fy = formatNumber(y, d);
  let main = `${name}(${fx}) = ${fy}.`;
  // f(x) is the y-value: said in words, unless the context sentence already says it.
  if (X && Y) main += ` Når ${X} er ${fx}, er ${Y} ${fy}.`;
  else main += ` Punktet (${fx}, ${fy}) ligger på grafen: x = ${fx} gir y = ${fy}.`;
  return { main, examples: ['Jeg har satt inn x-verdien i funksjonen i GeoGebra.'] };
}

// "For x fra 0 til 10 " in front of a result, when the task gave no start and end and the default
// range was used (there may be more results outside it).
const rangeLead = (a, b) => `For x fra ${ex(a)} til ${ex(b)} `;

// outside: solutions found outside the default range (only with defaultRange).
export function solveForSentence({ name, k, xs, a, b, d, X, Y, defaultRange = false, outside = [] }) {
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
  }
  if (defaultRange && outside.length) {
    main += ` Utenfor x fra ${ex(a)} til ${ex(b)} skjærer de ${xs.length ? 'også ' : ''}hverandre når ${join(outside.map((x) => `x = ${formatNumber(x, d)}`))}.`;
  }
  return {
    main,
    examples: ['Jeg har tegnet linjen y = ' + fk + ' og funnet skjæringspunktene med grafen i GeoGebra.'],
  };
}

// f(x) = g(x) for an expression with x typed in question 3 (gExpr, echoed as typed): the x-values
// where the graphs of f and g meet. outside: solutions found outside the default range.
export function solveForFunctionSentence({ f, g, gExpr, xs, a, b, d, defaultRange = false, outside = [] }) {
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
  return {
    main,
    examples: [`Jeg har tegnet ${g}(x) = ${gExpr} og funnet skjæringspunktene med grafen til ${f} i GeoGebra.`],
  };
}

// outside: intersection points found outside the default range (only with defaultRange).
export function intersectionSentence({ f, g, points, a, b, d, X, Y, defaultRange = false, outside = [] }) {
  // The "Det betyr at ..." context is only for a single answer.
  const ctx = defaultRange && outside.length ? {} : { X, Y };
  const r = intersectionMain({ f, g, points, a, b, d, ...ctx, defaultRange });
  if (defaultRange && outside.length) {
    r.main += ` Utenfor x fra ${ex(a)} til ${ex(b)} er det også skjæringspunkt i ${join(outside.map((p) => pt(p, d)))}.`;
  }
  return r;
}

function intersectionMain({ f, g, points, a, b, d, X, Y, defaultRange }) {
  const examples = ['Jeg har brukt verktøyet «Skjæring mellom to objekt» i GeoGebra.'];
  if (points.length === 0) {
    return { main: `Ingen skjæringspunkt mellom ${f} og ${g} for x fra ${ex(a)} til ${ex(b)}.`, examples };
  }
  if (points.length === 1) {
    const p = points[0];
    let main = defaultRange
      ? `${rangeLead(a, b)}er skjæringspunktet mellom ${f} og ${g} ${pt(p, d)}.`
      : `Skjæringspunktet mellom ${f} og ${g} er ${pt(p, d)}.`;
    if (X && Y) main += ` Det betyr at ${f} og ${g} har samme verdi, ${formatNumber(p.y, d)}, når ${X} er ${formatNumber(p.x, d)}.`;
    return { main, examples };
  }
  const all = join(points.map((p) => pt(p, d)));
  return {
    main: defaultRange
      ? `${rangeLead(a, b)}er skjæringspunktene mellom ${f} og ${g} ${all}.`
      : `Skjæringspunktene mellom ${f} og ${g} er ${all}.`,
    examples,
  };
}

export function extremumSentence({ name, result, a, b, d, X, Y, defaultRange = false }) {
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
  return { main, examples: ['Jeg har brukt verktøyet «Ekstremalpunkt» i GeoGebra.'] };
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
export function regressionSentence({ expr, name, model, X, Y, r2, bestR2 }) {
  const intro = MODEL_INTRO[model];
  if (!intro) throw new Error(`Ukjent modell: ${model}`);
  let why = '';
  if (r2 !== undefined) {
    const simpler = bestR2 !== undefined && r2 < bestR2;
    why = simpler
      ? ` Jeg valgte ${MODEL_OBJECT[model]} fordi den er enklest og passer nesten like godt som den beste (R² = ${formatFixed(r2, 4)}).`
      : ` Jeg valgte ${MODEL_OBJECT[model]} fordi den passer best med tallene (R² = ${formatFixed(r2, 4)}).`;
  }
  return {
    main: `Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ${intro} ${expr}.${why}${name ? hereSentence(name, X, Y) : ''}`,
    examples: ['Modellen passer godt med tallene i tabellen, fordi punktene ligger nær grafen.'],
  };
}

const GROWTH_EXAMPLE = 'Vekstfaktoren er 1 + p/100 ved økning og 1 - p/100 ved nedgang.';

// The growth factor is never rounded: 1 + 2,5/100 is 1,025, not 1,03.
export function growthFactorSentence({ p, dir, factor }) {
  const fp = ex(p);
  const main = dir === 'ned'
    ? `En nedgang på ${fp} % gir vekstfaktoren 1 - ${fp}/100 = ${ex(factor)}.`
    : `En økning på ${fp} % gir vekstfaktoren 1 + ${fp}/100 = ${ex(factor)}.`;
  return { main, examples: [GROWTH_EXAMPLE] };
}

export function valueAfterSentence({ start, factor, n, result, d, X, Y }) {
  const fn = ex(n);
  const calc = `${ex(start)} · ${ex(factor)}^${fn} = ${formatNumber(result, d)}`;
  const what = Y || 'verdien';
  const main = X
    ? `Når ${X} er ${fn}, er ${what} ${calc}.`
    : `Etter ${fn} perioder er ${what} ${calc}.`;
  return { main, examples: [GROWTH_EXAMPLE] };
}

export function percentChangeSentence({ from, to, diff, percent, d, Y }) {
  let main = `Endringen${Y ? ` i ${Y}` : ''} fra ${ex(from)} til ${ex(to)} er ${formatNumber(diff, d)}.`;
  const shown = formatNumber(Math.abs(percent), d);
  if (percent === 0 || shown === '0') main += ' Verdien er uendret.';
  else main += ` Det er ${percent < 0 ? 'en nedgang' : 'en økning'} på ${shown} %.`;
  return { main, examples: ['Prosentvis endring = endring / startverdi · 100 %.'] };
}

// What the function value did, for the rate sentences: Y if given, else "funksjonsverdien".
const whatChanges = (Y) => Y || 'funksjonsverdien';

// Question 5. v is computed (rounded to d); x1 and x2 were typed (echoed exactly).
export function averageRateSentence({ x1, x2, v, d, Y }) {
  const who = whatChanges(Y);
  let main = `Den gjennomsnittlige vekstfarten fra x = ${ex(x1)} til x = ${ex(x2)} er ${formatNumber(v, d)}.`;
  const dir = changeWord(v, d);
  if (dir === 'null') main += ` Det betyr at ${who} i gjennomsnitt var uendret i dette intervallet.`;
  else main += ` Det betyr at ${who} i gjennomsnitt ${dir === 'opp' ? 'økte' : 'minket'} med ${formatNumber(Math.abs(v), d)} per enhet på x-aksen i dette intervallet.`;
  return {
    main,
    examples: ['Jeg har tegnet linjen gjennom de to punktene. Stigningstallet til linjen er den gjennomsnittlige vekstfarten.'],
  };
}

// Question 6. v = f'(x0), rounded to d; x0 was typed (echoed exactly).
export function instantRateSentence({ x0, v, d, Y }) {
  const who = whatChanges(Y);
  let main = `Den momentane vekstfarten når x = ${ex(x0)} er ${formatNumber(v, d)}.`;
  const dir = changeWord(v, d);
  if (dir === 'null') main += ` Det betyr at ${who} verken økte eller minket akkurat da.`;
  else main += ` Det betyr at ${who} ${dir === 'opp' ? 'økte' : 'minket'} med ${formatNumber(Math.abs(v), d)} per enhet på x-aksen akkurat da.`;
  return {
    main,
    examples: ['Jeg har tegnet tangenten i punktet. Stigningstallet til tangenten er den momentane vekstfarten.'],
  };
}

// Question 10. x and y are rounded to d (a whole number shows as one).
export function equationSystemSentence({ x, y, d, xName, yName }) {
  const fx = formatNumber(x, d);
  const fy = formatNumber(y, d);
  let main = `Løsningen er x = ${fx} og y = ${fy}.`;
  if (xName && yName) main += ` Det betyr at ${xName} er ${fx} og ${yName} er ${fy}.`;
  return {
    main,
    examples: ['Jeg har skrevet inn begge likningene i GeoGebra og funnet skjæringspunktet mellom linjene.'],
  };
}

// The note shown whenever the default range 0 to 10 was used for an interval question.
export const DEFAULT_RANGE_NOTE = 'Oppgaven ga ingen start og slutt, så jeg har bare sett på x fra 0 til 10. Det kan finnes flere svar utenfor.';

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
  const side = op === 'gt' || op === 'ge' ? 'over' : 'under';
  return {
    main,
    examples: [example || `Jeg har tegnet linjen y = ${right} og funnet skjæringspunktene med grafen i GeoGebra. Mellom skjæringspunktene har jeg sett om grafen ligger ${side} linjen.`],
  };
}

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
  return { main, examples: ['Jeg har brukt formelen a = (y₂ − y₁)/(x₂ − x₁) for stigningstallet.'] };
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
  return { main, examples: ['Jeg har brukt formelen b = (y₂/y₁)^(1/(x₂ − x₁)) for vekstfaktoren.'] };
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
  return { mains, examples: ['Langt utenfor tabellverdiene vet vi ikke om utviklingen fortsetter på samme måte.'] };
}

// --- Question 12 "Systematisk oversikt (regneark)" ---
// mode 'størst' / 'minst': xs are the x-values of the best rows (exact, echoed), value the best value
// (rounded to d). mode 'ingen': only what the table shows (start, end, step).
export function overviewSentence({ heading, xName, mode, xs, value, d, step, start, end }) {
  const xn = xName || 'x';
  if (mode === 'ingen') {
    return {
      main: `Jeg har laget en systematisk oversikt i regnearket i GeoGebra med ${xn} fra ${ex(start)} til ${ex(end)} og steg ${ex(step)}.`,
      examples: ['Jeg har brukt formler i regnearket, så hver rad regnes ut fra x-verdien i kolonne A.'],
    };
  }
  return {
    main: `Fra tabellen ser vi at ${heading} er ${mode} når ${xn} er ${joinOr(xs.map((x) => formatExact(x)))}, og da er ${heading} ${formatNumber(value, d)}.`,
    examples: [`Tabellen viser verdier med steg ${ex(step)}, så det nøyaktige svaret kan ligge mellom to rader. Bruk «Høyeste / laveste verdi» for et nøyaktig svar.`],
  };
}
