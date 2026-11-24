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

// C1: a growth factor is never rounded to the decimals setting.
test('growth factor is printed exactly (p = 2,5)', () => {
  assert.equal(growthFactorSentence({ p: 2.5, dir: 'opp', factor: 1.025, d: 2 }).main,
    'En økning på 2,5 % gir vekstfaktoren 1 + 2,5/100 = 1,025.');
  assert.equal(growthFactorSentence({ p: 2.5, dir: 'ned', factor: 0.975, d: 0 }).main,
    'En nedgang på 2,5 % gir vekstfaktoren 1 - 2,5/100 = 0,975.');
});
test('valueAfter with factor 1,025 keeps the factor and rounds only the result', () => {
  assert.equal(valueAfterSentence({ start: 300, factor: 1.025, n: 5, result: 300 * 1.025 ** 5, d: 2 }).main,
    'Etter 5 perioder er verdien 300 · 1,025^5 = 339,42.');
  assert.equal(valueAfterSentence({ start: 1250.5, factor: 0.875, n: 2.5, result: 1250.5 * 0.875 ** 2.5, d: 0 }).main,
    'Etter 2,5 perioder er verdien 1250,5 · 0,875^2,5 = 896.');
});

// I7: user-entered values are echoed at full precision, only results are rounded.
test('inputs are echoed exactly', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 2.5, y: 7.25, d: 0 }).main, 'f(2,5) = 7.');
  assert.equal(graphSentence({ name: 'f', a: 0.5, b: 2.25, d: 0 }).main,
    'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0,5 til 2,25.');
  assert.equal(solveForSentence({ name: 'f', k: 80.5, xs: [6.34], d: 0 }).main,
    'Grafen til f og linjen y = 80,5 skjærer hverandre når x = 6.');
  assert.equal(solveForSentence({ name: 'f', k: 80.5, xs: [], a: 0.5, b: 24.25, d: 0 }).main,
    'Grafen til f og linjen y = 80,5 skjærer ikke hverandre for x fra 0,5 til 24,25.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [], a: 0.5, b: 2.5, d: 0 }).main,
    'Ingen skjæringspunkt mellom f og g for x fra 0,5 til 2,5.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, maxAtEnd: { x: 2.5, y: 9.4, end: 'slutt' } }, d: 0 }).main,
    'Den største verdien i intervallet er f(2,5) = 9, ved slutten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: none, a: 0.5, b: 2.5, d: 0 }).main,
    'Fant ingen topp- eller bunnpunkt for x fra 0,5 til 2,5.');
  assert.equal(percentChangeSentence({ from: 200.5, to: 250.25, diff: 49.75, percent: 24.81, d: 0 }).main,
    'Endringen fra 200,5 til 250,25 er 50. Det er en økning på 25 %.');
  assert.equal(growthFactorSentence({ p: 2.75, dir: 'opp', factor: 1.0275, d: 1 }).main,
    'En økning på 2,75 % gir vekstfaktoren 1 + 2,75/100 = 1,0275.');
});

// I12: context fields.
test('graph context sentence', () => {
  const base = 'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0 til 24.';
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, X, Y: 'temperaturen' }).main,
    `${base} Her er x ${X} og f(x) temperaturen.`);
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, X }).main, `${base} Her er x ${X}.`);
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, Y: 'temperaturen' }).main, `${base} Her er f(x) temperaturen.`);
});
test('solveFor context only for exactly one solution', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], d: 1, X, Y: 'temperaturen' }).main,
    `Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3. Det betyr at temperaturen er 80 når ${X} er 6,3.`);
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3, 17.7], d: 1, X, Y: 'temperaturen' }).main,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3 og x = 17,7.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], d: 1, X }).main,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3.');
});
test('regression context sentence', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. Den lineære modellen er f(x) = 2x + 3.';
  assert.equal(regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær', X: 'antall år etter 2020', Y: 'antall innbyggere' }).main,
    `${open} Her er x antall år etter 2020 og f(x) antall innbyggere.`);
  assert.equal(regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær', Y: 'antall innbyggere' }).main,
    `${open} Her er f(x) antall innbyggere.`);
  assert.equal(regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær' }).main, open);
});
test('growth sentences with context', () => {
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, X: 'antall år', Y: 'verdien på kontoen' }).main,
    'Når antall år er 5, er verdien på kontoen 300 · 1,04^5 = 365.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, Y: 'verdien på kontoen' }).main,
    'Etter 5 perioder er verdien på kontoen 300 · 1,04^5 = 365.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, X: 'antall år' }).main,
    'Når antall år er 5, er verdien 300 · 1,04^5 = 365.');
  assert.equal(percentChangeSentence({ from: 200, to: 250, diff: 50, percent: 25, d: 2, Y: 'antall elever' }).main,
    'Endringen i antall elever fra 200 til 250 er 50. Det er en økning på 25 %.');
});
test('regression sentence explains an automatic model choice', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ';
  assert.equal(regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær', r2: 0.99812 }).main,
    open + 'Den lineære modellen er f(x) = 2x + 3. Jeg valgte den lineære modellen fordi den passer best med tallene (R² = 0,9981).');
  assert.equal(regressionSentence({ expr: 'E', model: 'eksponentiell', r2: 0.998 }).main,
    open + 'Den eksponentielle modellen er E. Jeg valgte den eksponentielle modellen fordi den passer best med tallene (R² = 0,9980).');
  assert.equal(regressionSentence({ expr: 'E', model: 'andregrad', r2: 1 }).main,
    open + 'Andregradsmodellen er E. Jeg valgte andregradsmodellen fordi den passer best med tallene (R² = 1,0000).');
  assert.equal(regressionSentence({ expr: 'E', model: 'potens', r2: 0.9 }).main,
    open + 'Potensmodellen er E. Jeg valgte potensmodellen fordi den passer best med tallene (R² = 0,9000).');
  // The choice comes right after the model, before the context.
  assert.equal(regressionSentence({ expr: 'K(x) = 2x + 3', name: 'K', model: 'lineær', r2: 0.99812, X: 'år', Y: 'pris' }).main,
    open + 'Den lineære modellen er K(x) = 2x + 3. Jeg valgte den lineære modellen fordi den passer best med tallene (R² = 0,9981). Her er x år og K(x) pris.');
});
