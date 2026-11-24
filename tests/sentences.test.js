import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  graphSentence, valueAtSentence, solveForSentence, intersectionSentence,
  extremumSentence, regressionSentence, growthFactorSentence, valueAfterSentence,
  percentChangeSentence,
} from '../src/lib/sentences.js';

const X = 'antall timer etter kl. 06';
const none = { tops: [], bottoms: [], maxAtEnd: null, minAtEnd: null };

test('graph', () => {
  const r = graphSentence({ name: 'f', a: 0, b: 24, d: 2 });
  assert.equal(r.main, 'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0 til 24.');
  assert.deepEqual(r.examples, ['Jeg har brukt GeoGebra til å tegne grafen.']);
});
test('valueAt with and without context', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2, X, Y: 'temperaturen' }).main,
    'f(5) = 67,5. Når antall timer etter kl. 06 er 5, er temperaturen 67,5.');
  assert.equal(valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2 }).main, 'f(5) = 67,5.');
});
test('solveFor', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3, 17.7], d: 1 }).main,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3 og x = 17,7.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [1, 2, 3], d: 1 }).main,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 1, x = 2 og x = 3.');
});
test('solveFor with no solutions', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [], a: 0, b: 24, d: 1 }).main,
    'Grafen til f og linjen y = 80 skjærer ikke hverandre for x fra 0 til 24.');
});
test('intersection', () => {
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [], a: 0, b: 24, d: 2 }).main,
    'Ingen skjæringspunkt mellom f og g for x fra 0 til 24.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5.25 }], d: 2 }).main,
    'Skjæringspunktet mellom f og g er (2, 5,25).');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5.25 }], d: 2, X, Y: 'temperaturen' }).main,
    `Skjæringspunktet mellom f og g er (2, 5,25). Det betyr at f og g har samme verdi, 5,25, når ${X} er 2.`);
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: -1, y: 1 }, { x: 3, y: 9 }], d: 2, X, Y: 'y' }).main,
    'Skjæringspunktene mellom f og g er (-1, 1) og (3, 9).');
});
test('extremum top and end', () => {
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 12, y: 92 }] }, d: 2, X, Y: 'temperaturen' }).main,
    'Toppunktet er (12, 92). Det betyr at temperaturen var høyest når antall timer etter kl. 06 var 12, og da var temperaturen 92.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, maxAtEnd: { x: 5, y: 9, end: 'slutt' } }, d: 2 }).main,
    'Den største verdien i intervallet er f(5) = 9, ved slutten av intervallet.');
});
test('extremum bottom, min at start, several, joined, empty', () => {
  assert.equal(extremumSentence({ name: 'f', result: { ...none, bottoms: [{ x: 2, y: -3 }] }, d: 2, X, Y: 'verdien' }).main,
    `Bunnpunktet er (2, -3). Det betyr at verdien var lavest når ${X} var 2, og da var verdien -3.`);
  assert.equal(extremumSentence({ name: 'f', result: { ...none, minAtEnd: { x: 0, y: 20, end: 'start' } }, d: 2 }).main,
    'Den minste verdien i intervallet er f(0) = 20, ved starten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }, d: 2 }).main,
    'Toppunktene er (1, 2) og (3, 4).');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 12, y: 92 }], minAtEnd: { x: 0, y: 20, end: 'start' } }, d: 2 }).main,
    'Toppunktet er (12, 92). Den minste verdien i intervallet er f(0) = 20, ved starten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: none, a: 0, b: 24, d: 2 }).main,
    'Fant ingen topp- eller bunnpunkt for x fra 0 til 24.');
});
test('regression', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ';
  assert.equal(regressionSentence({ expr: 'f(x) = 2,53x + 3,1', model: 'lineær' }).main,
    open + 'Den lineære modellen er f(x) = 2,53x + 3,1.');
  assert.equal(regressionSentence({ expr: 'E', model: 'eksponentiell' }).main, open + 'Den eksponentielle modellen er E.');
  assert.equal(regressionSentence({ expr: 'E', model: 'andregrad' }).main, open + 'Andregradsmodellen er E.');
  assert.equal(regressionSentence({ expr: 'E', model: 'potens' }).main, open + 'Potensmodellen er E.');
});
test('growth sentences', () => {
  assert.equal(growthFactorSentence({ p: 4, dir: 'opp', factor: 1.04, d: 2 }).main,
    'En økning på 4 % gir vekstfaktoren 1 + 4/100 = 1,04.');
  assert.equal(growthFactorSentence({ p: 15, dir: 'ned', factor: 0.85, d: 2 }).main,
    'En nedgang på 15 % gir vekstfaktoren 1 - 15/100 = 0,85.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2 }).main,
    'Etter 5 perioder er verdien 300 · 1,04^5 = 365.');
});
test('percent change', () => {
  assert.equal(percentChangeSentence({ from: 250, to: 200, diff: -50, percent: -20, d: 2 }).main,
    'Endringen fra 250 til 200 er -50. Det er en nedgang på 20 %.');
  assert.equal(percentChangeSentence({ from: 200, to: 250, diff: 50, percent: 25, d: 2 }).main,
    'Endringen fra 200 til 250 er 50. Det er en økning på 25 %.');
  assert.equal(percentChangeSentence({ from: 200, to: 200, diff: 0, percent: 0, d: 2 }).main,
    'Endringen fra 200 til 200 er 0. Verdien er uendret.');
});
