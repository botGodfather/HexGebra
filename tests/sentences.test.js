import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  graphSentence, valueAtSentence, solveForSentence, solveForFunctionSentence, intersectionSentence,
  extremumSentence, regressionSentence, growthFactorSentence, valueAfterSentence,
  percentChangeSentence, averageRateSentence, instantRateSentence, equationSystemSentence,
  outsideTurningNote, DEFAULT_RANGE_NOTE,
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
  assert.equal(valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2 }).main,
    'f(5) = 67,5. Punktet (5, 67,5) ligger på grafen: x = 5 gir y = 67,5.');
  // Only one axis name: no context sentence, so the point sentence is kept.
  assert.equal(valueAtSentence({ name: 'f', x: 'π/2', y: 1, d: 2, X }).main,
    'f(π/2) = 1. Punktet (π/2, 1) ligger på grafen: x = π/2 gir y = 1.');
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
  assert.equal(valueAtSentence({ name: 'f', x: 2.5, y: 7.25, d: 0 }).main, 'f(2,5) = 7. Punktet (2,5, 7) ligger på grafen: x = 2,5 gir y = 7.');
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

test('regression sentence when a simpler model was chosen within 0,01 of the best (round 2 D)', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ';
  assert.equal(regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær', r2: 0.9981, bestR2: 0.999 }).main,
    open + 'Den lineære modellen er f(x) = 2x + 3. Jeg valgte den lineære modellen fordi den er enklest og passer nesten like godt som den beste (R² = 0,9981).');
  assert.equal(regressionSentence({ expr: 'E', model: 'eksponentiell', r2: 0.995, bestR2: 0.998 }).main,
    open + 'Den eksponentielle modellen er E. Jeg valgte den eksponentielle modellen fordi den er enklest og passer nesten like godt som den beste (R² = 0,9950).');
  // The chosen model has the highest R² (also on a tie): "passer best".
  assert.equal(regressionSentence({ expr: 'E', model: 'lineær', r2: 0.999, bestR2: 0.999 }).main,
    open + 'Den lineære modellen er E. Jeg valgte den lineære modellen fordi den passer best med tallene (R² = 0,9990).');
  assert.equal(regressionSentence({ expr: 'E', model: 'potens', r2: 0.9 }).main,
    open + 'Potensmodellen er E. Jeg valgte potensmodellen fordi den passer best med tallene (R² = 0,9000).');
});

test('average rate of change (question 5)', () => {
  const ex = ['Jeg har tegnet linjen gjennom de to punktene. Stigningstallet til linjen er den gjennomsnittlige vekstfarten.'];
  let r = averageRateSentence({ x1: 1, x2: 3, v: 4, d: 2 });
  assert.equal(r.main, 'Den gjennomsnittlige vekstfarten fra x = 1 til x = 3 er 4. Det betyr at funksjonsverdien i gjennomsnitt økte med 4 per enhet på x-aksen i dette intervallet.');
  assert.deepEqual(r.examples, ex);
  r = averageRateSentence({ x1: 0, x2: 2.5, v: -12.3456, d: 2, Y: 'temperaturen' });
  assert.equal(r.main, 'Den gjennomsnittlige vekstfarten fra x = 0 til x = 2,5 er -12,35. Det betyr at temperaturen i gjennomsnitt minket med 12,35 per enhet på x-aksen i dette intervallet.');
  r = averageRateSentence({ x1: 0, x2: 1, v: 0.001, d: 2, Y: 'prisen' });
  assert.equal(r.main, 'Den gjennomsnittlige vekstfarten fra x = 0 til x = 1 er 0. Det betyr at prisen i gjennomsnitt var uendret i dette intervallet.');
  // Typed values are echoed exactly, only v is rounded.
  assert.ok(averageRateSentence({ x1: 1.125, x2: 3, v: 4.444, d: 1 }).main.startsWith('Den gjennomsnittlige vekstfarten fra x = 1,125 til x = 3 er 4,4.'));
});

test('instantaneous rate of change (question 6)', () => {
  let r = instantRateSentence({ x0: 3, v: 6, d: 2 });
  assert.equal(r.main, 'Den momentane vekstfarten når x = 3 er 6. Det betyr at funksjonsverdien økte med 6 per enhet på x-aksen akkurat da.');
  assert.deepEqual(r.examples, ['Jeg har tegnet tangenten i punktet. Stigningstallet til tangenten er den momentane vekstfarten.']);
  r = instantRateSentence({ x0: 22, v: -1.5, d: 2, Y: 'vannstanden' });
  assert.equal(r.main, 'Den momentane vekstfarten når x = 22 er -1,5. Det betyr at vannstanden minket med 1,5 per enhet på x-aksen akkurat da.');
  r = instantRateSentence({ x0: 12, v: 1e-12, d: 2 });
  assert.equal(r.main, 'Den momentane vekstfarten når x = 12 er 0. Det betyr at funksjonsverdien verken økte eller minket akkurat da.');
});

test('two unknowns (question 10)', () => {
  let r = equationSystemSentence({ x: 497, y: 251, d: 2 });
  assert.equal(r.main, 'Løsningen er x = 497 og y = 251.');
  assert.deepEqual(r.examples, ['Jeg har skrevet inn begge likningene i GeoGebra og funnet skjæringspunktet mellom linjene.']);
  r = equationSystemSentence({ x: 499.0000000001, y: 248.99999999, d: 2, xName: 'prisen på en T-skjorte', yName: 'prisen på en bukse' });
  assert.equal(r.main, 'Løsningen er x = 499 og y = 249. Det betyr at prisen på en T-skjorte er 499 og prisen på en bukse er 249.');
  r = equationSystemSentence({ x: 1 / 3, y: -2.5, d: 2, xName: 'prisen' });
  assert.equal(r.main, 'Løsningen er x = 0,33 og y = -2,5.');
});

test('the default range 0 to 10 is said in the sentence', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], a: 0, b: 10, d: 1, defaultRange: true }).main,
    'For x fra 0 til 10 skjærer grafen til f og linjen y = 80 hverandre når x = 6,3.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], a: 0, b: 10, d: 1, defaultRange: true, X: 'tid', Y: 'temperaturen' }).main,
    'For x fra 0 til 10 skjærer grafen til f og linjen y = 80 hverandre når x = 6,3. Det betyr at temperaturen er 80 når tid er 6,3.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [], a: 0, b: 10, d: 1, defaultRange: true }).main,
    'Grafen til f og linjen y = 80 skjærer ikke hverandre for x fra 0 til 10.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5 }], a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 er skjæringspunktet mellom f og g (2, 5).');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5 }, { x: 3, y: 6 }], a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 er skjæringspunktene mellom f og g (2, 5) og (3, 6).');
  const top = { tops: [{ x: 5, y: 9 }], bottoms: [], maxAtEnd: null, minAtEnd: { x: 0, y: 1, end: 'start' } };
  assert.equal(extremumSentence({ name: 'f', result: top, a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 er toppunktet (5, 9). Den minste verdien for x fra 0 til 10 er f(0) = 1, ved starten av intervallet.');
  const ends = { tops: [], bottoms: [{ x: 5, y: 1 }], maxAtEnd: { x: 10, y: 26, end: 'slutt' }, minAtEnd: null };
  assert.equal(extremumSentence({ name: 'f', result: ends, a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 er bunnpunktet (5, 1). Den største verdien for x fra 0 til 10 er f(10) = 26, ved slutten av intervallet.');
  const many = { tops: [{ x: 1, y: 2 }, { x: 3, y: 4 }], bottoms: [], maxAtEnd: null, minAtEnd: null };
  assert.equal(extremumSentence({ name: 'f', result: many, a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 er toppunktene (1, 2) og (3, 4).');
});

test('typed expressions are echoed as typed (round 2 review 1)', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 'π/2', y: 1, d: 2 }).main, 'f(π/2) = 1. Punktet (π/2, 1) ligger på grafen: x = π/2 gir y = 1.');
  assert.equal(solveForSentence({ name: 'f', k: '1/3', xs: [0.5774], d: 2 }).main,
    'Grafen til f og linjen y = 1/3 skjærer hverandre når x = 0,58.');
  assert.ok(averageRateSentence({ x1: '2·π', x2: 'π', v: 1, d: 2 }).main.startsWith('Den gjennomsnittlige vekstfarten fra x = 2·π til x = π er 1.'));
  assert.ok(instantRateSentence({ x0: 'sqrt(2)', v: 1, d: 2 }).main.startsWith('Den momentane vekstfarten når x = sqrt(2) er 1.'));
});

test('solutions outside the default range are included (round 2 review 3)', () => {
  assert.equal(solveForSentence({ name: 'f', k: 4, xs: [2], outside: [-2], a: 0, b: 10, d: 2, defaultRange: true, X: 'tid', Y: 'pris' }).main,
    'For x fra 0 til 10 skjærer grafen til f og linjen y = 4 hverandre når x = 2. Utenfor x fra 0 til 10 skjærer de også hverandre når x = -2.');
  assert.equal(solveForSentence({ name: 'f', k: 4, xs: [], outside: [-2, 12], a: 0, b: 10, d: 2, defaultRange: true }).main,
    'Grafen til f og linjen y = 4 skjærer ikke hverandre for x fra 0 til 10. Utenfor x fra 0 til 10 skjærer de hverandre når x = -2 og x = 12.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 4 }], outside: [{ x: -2, y: 4 }], a: 0, b: 10, d: 2, defaultRange: true, X: 'tid', Y: 'pris' }).main,
    'For x fra 0 til 10 er skjæringspunktet mellom f og g (2, 4). Utenfor x fra 0 til 10 er det også skjæringspunkt i (-2, 4).');
  assert.equal(outsideTurningNote([{ x: -1, y: 2, kind: 'max' }, { x: 12, y: -3, kind: 'min' }], 2),
    'Det finnes også et toppunkt utenfor 0–10: (-1, 2). Det finnes også et bunnpunkt utenfor 0–10: (12, -3).');
  assert.equal(DEFAULT_RANGE_NOTE, 'Oppgaven ga ingen start og slutt, så jeg har bare sett på x fra 0 til 10. Det kan finnes flere svar utenfor.');
});

test('question 3 with an expression in x: f(x) = g(x) (tilbakemelding 3)', () => {
  assert.equal(solveForFunctionSentence({ f: 'f', g: 'g', gExpr: 'x', xs: [3], a: 1, b: 5, d: 2 }).main,
    'Grafen til f og grafen til g skjærer hverandre når x = 3.');
  const r = solveForFunctionSentence({ f: 'f', g: 'g', gExpr: '2·x', xs: [], outside: [-1], a: 0, b: 10, d: 2, defaultRange: true });
  assert.equal(r.main, 'Grafen til f og grafen til g skjærer ikke hverandre for x fra 0 til 10. Utenfor x fra 0 til 10 skjærer de hverandre når x = -1.');
  assert.deepEqual(r.examples, ['Jeg har tegnet g(x) = 2·x og funnet skjæringspunktene med grafen til f i GeoGebra.']);
  assert.equal(solveForFunctionSentence({ f: 'K', g: 'g', gExpr: 'x', xs: [1, 2], outside: [-4], a: 0, b: 10, d: 2, defaultRange: true }).main,
    'For x fra 0 til 10 skjærer grafen til K og grafen til g hverandre når x = 1 og x = 2. Utenfor x fra 0 til 10 skjærer de også hverandre når x = -4.');
});
