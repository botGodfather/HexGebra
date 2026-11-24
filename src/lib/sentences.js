// Norwegian answer sentences. Each returns { main, examples }.
import { formatNumber } from './format.js';

const join = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`;

const pt = (p, d) => `(${formatNumber(p.x, d)}, ${formatNumber(p.y, d)})`;

export function graphSentence({ name, a, b, d }) {
  return {
    main: `Jeg har tegnet grafen til ${name} i GeoGebra for x-verdier fra ${formatNumber(a, d)} til ${formatNumber(b, d)}.`,
    examples: ['Jeg har brukt GeoGebra til å tegne grafen.'],
  };
}

export function valueAtSentence({ name, x, y, d, X, Y }) {
  const fx = formatNumber(x, d);
  const fy = formatNumber(y, d);
  let main = `${name}(${fx}) = ${fy}.`;
  if (X && Y) main += ` Når ${X} er ${fx}, er ${Y} ${fy}.`;
  return { main, examples: ['Jeg har satt inn x-verdien i funksjonen i GeoGebra.'] };
}

export function solveForSentence({ name, k, xs, a, b, d }) {
  const fk = formatNumber(k, d);
  const main = xs.length === 0
    ? `Grafen til ${name} og linjen y = ${fk} skjærer ikke hverandre for x fra ${formatNumber(a, d)} til ${formatNumber(b, d)}.`
    : `Grafen til ${name} og linjen y = ${fk} skjærer hverandre når ${join(xs.map((x) => `x = ${formatNumber(x, d)}`))}.`;
  return {
    main,
    examples: ['Jeg har tegnet linjen y = ' + fk + ' og funnet skjæringspunktene med grafen i GeoGebra.'],
  };
}

export function intersectionSentence({ f, g, points, a, b, d, X, Y }) {
  const examples = ['Jeg har brukt verktøyet «Skjæring mellom to objekt» i GeoGebra.'];
  if (points.length === 0) {
    return { main: `Ingen skjæringspunkt mellom ${f} og ${g} for x fra ${formatNumber(a, d)} til ${formatNumber(b, d)}.`, examples };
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

  const endText = (e) => (e.end === 'start' ? 'starten' : 'slutten');
  if (maxAtEnd) {
    parts.push(`Den største verdien i intervallet er ${name}(${formatNumber(maxAtEnd.x, d)}) = ${formatNumber(maxAtEnd.y, d)}, ved ${endText(maxAtEnd)} av intervallet.`);
  }
  if (minAtEnd) {
    parts.push(`Den minste verdien i intervallet er ${name}(${formatNumber(minAtEnd.x, d)}) = ${formatNumber(minAtEnd.y, d)}, ved ${endText(minAtEnd)} av intervallet.`);
  }

  const main = parts.length
    ? parts.join(' ')
    : `Fant ingen topp- eller bunnpunkt for x fra ${formatNumber(a, d)} til ${formatNumber(b, d)}.`;
  return { main, examples: ['Jeg har brukt verktøyet «Ekstremalpunkt» i GeoGebra.'] };
}

const MODEL_INTRO = {
  'lineær': 'Den lineære modellen er',
  eksponentiell: 'Den eksponentielle modellen er',
  andregrad: 'Andregradsmodellen er',
  potens: 'Potensmodellen er',
};

export function regressionSentence({ expr, model }) {
  const intro = MODEL_INTRO[model];
  if (!intro) throw new Error(`Ukjent modell: ${model}`);
  return {
    main: `Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ${intro} ${expr}.`,
    examples: ['Modellen passer godt med tallene i tabellen, fordi punktene ligger nær grafen.'],
  };
}

const GROWTH_EXAMPLE = 'Vekstfaktoren er 1 + p/100 ved økning og 1 - p/100 ved nedgang.';

export function growthFactorSentence({ p, dir, factor, d }) {
  const fp = formatNumber(p, d);
  const main = dir === 'ned'
    ? `En nedgang på ${fp} % gir vekstfaktoren 1 - ${fp}/100 = ${formatNumber(factor, d)}.`
    : `En økning på ${fp} % gir vekstfaktoren 1 + ${fp}/100 = ${formatNumber(factor, d)}.`;
  return { main, examples: [GROWTH_EXAMPLE] };
}

export function valueAfterSentence({ start, factor, n, result, d }) {
  const fn = formatNumber(n, d);
  return {
    main: `Etter ${fn} perioder er verdien ${formatNumber(start, d)} · ${formatNumber(factor, d)}^${fn} = ${formatNumber(result, d)}.`,
    examples: [GROWTH_EXAMPLE],
  };
}

export function percentChangeSentence({ from, to, diff, percent, d }) {
  let main = `Endringen fra ${formatNumber(from, d)} til ${formatNumber(to, d)} er ${formatNumber(diff, d)}.`;
  const shown = formatNumber(Math.abs(percent), d);
  if (percent === 0 || shown === '0') main += ' Verdien er uendret.';
  else main += ` Det er ${percent < 0 ? 'en nedgang' : 'en økning'} på ${shown} %.`;
  return { main, examples: ['Prosentvis endring = endring / startverdi · 100 %.'] };
}
