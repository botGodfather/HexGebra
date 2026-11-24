// Norwegian answer sentences. Each returns { main, examples }.
// Values the student typed (x, k, a, b, p, start, factor, n, from, to) are echoed exactly with
// formatExact. Only computed results are rounded to the decimals setting `d`.
import { formatNumber, formatExact, formatFixed } from './format.js';

const join = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`;

const pt = (p, d) => `(${formatNumber(p.x, d)}, ${formatNumber(p.y, d)})`;
const ex = formatExact;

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
  if (X && Y) main += ` Når ${X} er ${fx}, er ${Y} ${fy}.`;
  return { main, examples: ['Jeg har satt inn x-verdien i funksjonen i GeoGebra.'] };
}

export function solveForSentence({ name, k, xs, a, b, d, X, Y }) {
  const fk = ex(k);
  let main;
  if (xs.length === 0) {
    main = `Grafen til ${name} og linjen y = ${fk} skjærer ikke hverandre for x fra ${ex(a)} til ${ex(b)}.`;
  } else {
    main = `Grafen til ${name} og linjen y = ${fk} skjærer hverandre når ${join(xs.map((x) => `x = ${formatNumber(x, d)}`))}.`;
    if (xs.length === 1 && X && Y) main += ` Det betyr at ${Y} er ${fk} når ${X} er ${formatNumber(xs[0], d)}.`;
  }
  return {
    main,
    examples: ['Jeg har tegnet linjen y = ' + fk + ' og funnet skjæringspunktene med grafen i GeoGebra.'],
  };
}

export function intersectionSentence({ f, g, points, a, b, d, X, Y }) {
  const examples = ['Jeg har brukt verktøyet «Skjæring mellom to objekt» i GeoGebra.'];
  if (points.length === 0) {
    return { main: `Ingen skjæringspunkt mellom ${f} og ${g} for x fra ${ex(a)} til ${ex(b)}.`, examples };
  }
  if (points.length === 1) {
    const p = points[0];
    let main = `Skjæringspunktet mellom ${f} og ${g} er ${pt(p, d)}.`;
    if (X && Y) main += ` Det betyr at ${f} og ${g} har samme verdi, ${formatNumber(p.y, d)}, når ${X} er ${formatNumber(p.x, d)}.`;
    return { main, examples };
  }
  return { main: `Skjæringspunktene mellom ${f} og ${g} er ${join(points.map((p) => pt(p, d)))}.`, examples };
}

export function extremumSentence({ name, result, a, b, d, X, Y }) {
  const { tops, bottoms, maxAtEnd, minAtEnd } = result;
  const parts = [];
  const ctx = X && Y;

  if (tops.length === 1) {
    const p = tops[0];
    let s = `Toppunktet er ${pt(p, d)}.`;
    if (ctx) s += ` Det betyr at ${Y} var høyest når ${X} var ${formatNumber(p.x, d)}, og da var ${Y} ${formatNumber(p.y, d)}.`;
    parts.push(s);
  } else if (tops.length > 1) {
    parts.push(`Toppunktene er ${join(tops.map((p) => pt(p, d)))}.`);
  }

  if (bottoms.length === 1) {
    const p = bottoms[0];
    let s = `Bunnpunktet er ${pt(p, d)}.`;
    if (ctx) s += ` Det betyr at ${Y} var lavest når ${X} var ${formatNumber(p.x, d)}, og da var ${Y} ${formatNumber(p.y, d)}.`;
    parts.push(s);
  } else if (bottoms.length > 1) {
    parts.push(`Bunnpunktene er ${join(bottoms.map((p) => pt(p, d)))}.`);
  }

  // The end x is a or b, which the student typed: echoed exactly.
  const endText = (e) => (e.end === 'start' ? 'starten' : 'slutten');
  if (maxAtEnd) {
    parts.push(`Den største verdien i intervallet er ${name}(${ex(maxAtEnd.x)}) = ${formatNumber(maxAtEnd.y, d)}, ved ${endText(maxAtEnd)} av intervallet.`);
  }
  if (minAtEnd) {
    parts.push(`Den minste verdien i intervallet er ${name}(${ex(minAtEnd.x)}) = ${formatNumber(minAtEnd.y, d)}, ved ${endText(minAtEnd)} av intervallet.`);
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
export function regressionSentence({ expr, name, model, X, Y, r2 }) {
  const intro = MODEL_INTRO[model];
  if (!intro) throw new Error(`Ukjent modell: ${model}`);
  const why = r2 === undefined ? ''
    : ` Jeg valgte ${MODEL_OBJECT[model]} fordi den passer best med tallene (R² = ${formatFixed(r2, 4)}).`;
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
