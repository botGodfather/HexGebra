import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  graphSentence, valueAtSentence, solveForSentence, solveForFunctionSentence, intersectionSentence,
  extremumSentence, regressionSentence, growthFactorSentence, valueAfterSentence,
  percentChangeSentence, averageRateSentence, instantRateSentence, equationSystemSentence,
  outsideTurningNote, DEFAULT_RANGE_NOTE, modelMeaning,
} from '../src/lib/sentences.js';

const X = 'antall timer etter kl. 06';
const none = { tops: [], bottoms: [], maxAtEnd: null, minAtEnd: null };

test('graph', () => {
  const r = graphSentence({ name: 'f', a: 0, b: 24, d: 2 });
  assert.equal(r.answer, 'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0 til 24.');
  assert.ok(r.main.startsWith(r.answer + ' Jeg har skrevet funksjonsuttrykket inn i algebrafeltet'));
  assert.equal(r.examples[0], r.answer);
  assert.ok(r.examples.includes('I GeoGebra kan grafen begrenses til intervallet med kommandoen Funksjon(f, 0, 24).'));
});
test('valueAt with and without context', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2, X, Y: 'temperaturen' }).answer,
    'f(5) = 67,5. Når antall timer etter kl. 06 er 5, er temperaturen 67,5.');
  assert.equal(valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2 }).answer,
    'f(5) = 67,5. Punktet (5, 67,5) ligger på grafen: x = 5 gir y = 67,5.');
  // Only one axis name: no context sentence, so the point sentence is kept.
  assert.equal(valueAtSentence({ name: 'f', x: 'π/2', y: 1, d: 2, X }).answer,
    'f(π/2) = 1. Punktet (π/2, 1) ligger på grafen: x = π/2 gir y = 1.');
});
test('solveFor', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3, 17.7], d: 1 }).answer,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3 og x = 17,7.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [1, 2, 3], d: 1 }).answer,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 1, x = 2 og x = 3.');
});
test('solveFor with no solutions', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [], a: 0, b: 24, d: 1 }).answer,
    'Grafen til f og linjen y = 80 skjærer ikke hverandre for x fra 0 til 24.');
});
test('intersection', () => {
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [], a: 0, b: 24, d: 2 }).answer,
    'Ingen skjæringspunkt mellom f og g for x fra 0 til 24.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5.25 }], d: 2 }).answer,
    'Skjæringspunktet mellom f og g er (2, 5,25).');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5.25 }], d: 2, X, Y: 'temperaturen' }).answer,
    `Skjæringspunktet mellom f og g er (2, 5,25). Det betyr at f og g har samme verdi, 5,25, når ${X} er 2.`);
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: -1, y: 1 }, { x: 3, y: 9 }], d: 2, X, Y: 'y' }).answer,
    `Skjæringspunktene mellom f og g er (-1, 1) og (3, 9). Det betyr at f og g har samme verdi når ${X} er -1 og 3.`);
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: -1, y: 1 }, { x: 3, y: 9 }], d: 2 }).answer,
    'Skjæringspunktene mellom f og g er (-1, 1) og (3, 9).');
});
test('extremum top and end', () => {
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 12, y: 92 }] }, d: 2, X, Y: 'temperaturen' }).answer,
    'Toppunktet er (12, 92). Det betyr at temperaturen var høyest når antall timer etter kl. 06 var 12, og da var temperaturen 92.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, maxAtEnd: { x: 5, y: 9, end: 'slutt' } }, d: 2 }).answer,
    'Den største verdien i intervallet er f(5) = 9, ved slutten av intervallet.');
});
test('extremum bottom, min at start, several, joined, empty', () => {
  assert.equal(extremumSentence({ name: 'f', result: { ...none, bottoms: [{ x: 2, y: -3 }] }, d: 2, X, Y: 'verdien' }).answer,
    `Bunnpunktet er (2, -3). Det betyr at verdien var lavest når ${X} var 2, og da var verdien -3.`);
  assert.equal(extremumSentence({ name: 'f', result: { ...none, minAtEnd: { x: 0, y: 20, end: 'start' } }, d: 2 }).answer,
    'Den minste verdien i intervallet er f(0) = 20, ved starten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }, d: 2 }).answer,
    'Toppunktene er (1, 2) og (3, 4).');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 12, y: 92 }], minAtEnd: { x: 0, y: 20, end: 'start' } }, d: 2 }).answer,
    'Toppunktet er (12, 92). Den minste verdien i intervallet er f(0) = 20, ved starten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: none, a: 0, b: 24, d: 2 }).answer,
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
  assert.equal(growthFactorSentence({ p: 4, dir: 'opp', factor: 1.04, d: 2 }).answer,
    'En økning på 4 % gir vekstfaktoren 1 + 4/100 = 1,04.');
  assert.equal(growthFactorSentence({ p: 15, dir: 'ned', factor: 0.85, d: 2 }).answer,
    'En nedgang på 15 % gir vekstfaktoren 1 - 15/100 = 0,85.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2 }).answer,
    'Etter 5 perioder er verdien 300 · 1,04^5 = 365.');
});
test('percent change', () => {
  assert.equal(percentChangeSentence({ from: 250, to: 200, diff: -50, percent: -20, d: 2 }).answer,
    'Endringen fra 250 til 200 er -50. Det er en nedgang på 20 %.');
  assert.equal(percentChangeSentence({ from: 200, to: 250, diff: 50, percent: 25, d: 2 }).answer,
    'Endringen fra 200 til 250 er 50. Det er en økning på 25 %.');
  assert.equal(percentChangeSentence({ from: 200, to: 200, diff: 0, percent: 0, d: 2 }).answer,
    'Endringen fra 200 til 200 er 0. Verdien er uendret.');
});

// C1: a growth factor is never rounded to the decimals setting.
test('growth factor is printed exactly (p = 2,5)', () => {
  assert.equal(growthFactorSentence({ p: 2.5, dir: 'opp', factor: 1.025, d: 2 }).answer,
    'En økning på 2,5 % gir vekstfaktoren 1 + 2,5/100 = 1,025.');
  assert.equal(growthFactorSentence({ p: 2.5, dir: 'ned', factor: 0.975, d: 0 }).answer,
    'En nedgang på 2,5 % gir vekstfaktoren 1 - 2,5/100 = 0,975.');
});
test('valueAfter with factor 1,025 keeps the factor and rounds only the result', () => {
  assert.equal(valueAfterSentence({ start: 300, factor: 1.025, n: 5, result: 300 * 1.025 ** 5, d: 2 }).answer,
    'Etter 5 perioder er verdien 300 · 1,025^5 = 339,42.');
  assert.equal(valueAfterSentence({ start: 1250.5, factor: 0.875, n: 2.5, result: 1250.5 * 0.875 ** 2.5, d: 0 }).answer,
    'Etter 2,5 perioder er verdien 1250,5 · 0,875^2,5 = 896.');
});

// I7: user-entered values are echoed at full precision, only results are rounded.
test('inputs are echoed exactly', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 2.5, y: 7.25, d: 0 }).answer, 'f(2,5) = 7. Punktet (2,5, 7) ligger på grafen: x = 2,5 gir y = 7.');
  assert.equal(graphSentence({ name: 'f', a: 0.5, b: 2.25, d: 0 }).answer,
    'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0,5 til 2,25.');
  assert.equal(solveForSentence({ name: 'f', k: 80.5, xs: [6.34], d: 0 }).answer,
    'Grafen til f og linjen y = 80,5 skjærer hverandre når x = 6.');
  assert.equal(solveForSentence({ name: 'f', k: 80.5, xs: [], a: 0.5, b: 24.25, d: 0 }).answer,
    'Grafen til f og linjen y = 80,5 skjærer ikke hverandre for x fra 0,5 til 24,25.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [], a: 0.5, b: 2.5, d: 0 }).answer,
    'Ingen skjæringspunkt mellom f og g for x fra 0,5 til 2,5.');
  assert.equal(extremumSentence({ name: 'f', result: { ...none, maxAtEnd: { x: 2.5, y: 9.4, end: 'slutt' } }, d: 0 }).answer,
    'Den største verdien i intervallet er f(2,5) = 9, ved slutten av intervallet.');
  assert.equal(extremumSentence({ name: 'f', result: none, a: 0.5, b: 2.5, d: 0 }).answer,
    'Fant ingen topp- eller bunnpunkt for x fra 0,5 til 2,5.');
  assert.equal(percentChangeSentence({ from: 200.5, to: 250.25, diff: 49.75, percent: 24.81, d: 0 }).answer,
    'Endringen fra 200,5 til 250,25 er 50. Det er en økning på 25 %.');
  assert.equal(growthFactorSentence({ p: 2.75, dir: 'opp', factor: 1.0275, d: 1 }).answer,
    'En økning på 2,75 % gir vekstfaktoren 1 + 2,75/100 = 1,0275.');
});

// I12: context fields.
test('graph context sentence', () => {
  const base = 'Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0 til 24.';
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, X, Y: 'temperaturen' }).answer,
    `${base} Her er x ${X} og f(x) temperaturen.`);
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, X }).answer, `${base} Her er x ${X}.`);
  assert.equal(graphSentence({ name: 'f', a: 0, b: 24, d: 2, Y: 'temperaturen' }).answer, `${base} Her er f(x) temperaturen.`);
});
test('solveFor context for one or more solutions, with both axis names', () => {
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], d: 1, X, Y: 'temperaturen' }).answer,
    `Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3. Det betyr at temperaturen er 80 når ${X} er 6,3.`);
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3, 17.7], d: 1, X, Y: 'temperaturen' }).answer,
    `Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3 og x = 17,7. Det betyr at temperaturen er 80 to ganger: når ${X} er 6,3 og når ${X} er 17,7.`);
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], d: 1, X }).answer,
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
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, X: 'antall år', Y: 'verdien på kontoen' }).answer,
    'Når antall år er 5, er verdien på kontoen 300 · 1,04^5 = 365.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, Y: 'verdien på kontoen' }).answer,
    'Etter 5 perioder er verdien på kontoen 300 · 1,04^5 = 365.');
  assert.equal(valueAfterSentence({ start: 300, factor: 1.04, n: 5, result: 364.996, d: 2, X: 'antall år' }).answer,
    'Når antall år er 5, er verdien 300 · 1,04^5 = 365.');
  assert.equal(percentChangeSentence({ from: 200, to: 250, diff: 50, percent: 25, d: 2, Y: 'antall elever' }).answer,
    'Endringen i antall elever fra 200 til 250 er 50. Det er en økning på 25 %.');
});
test('an automatic model choice is explained by the shape of the points; R² only in the examples (tilbakemelding 9)', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ';
  const r = regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær', r2: 0.98612 });
  assert.equal(r.main, open + 'Den lineære modellen er f(x) = 2x + 3. Jeg valgte en lineær modell fordi punktene ligger omtrent på en rett linje.');
  assert.ok(!r.main.includes('R²'));
  assert.ok(r.examples.includes('R² = 0,9861 sier hvor godt modellen passer med punktene (1 er helt nøyaktig). Du ser R² for hver modell med knappen «Vis regresjonsvinduet».'));
  assert.ok(regressionSentence({ expr: 'E', model: 'eksponentiell', r2: 0.998 }).main.endsWith('Jeg valgte en eksponentiell modell fordi verdiene endrer seg med omtrent samme prosent for hvert steg.'));
  assert.ok(regressionSentence({ expr: 'E', model: 'andregrad', r2: 1 }).main.endsWith('Jeg valgte en andregradsmodell fordi punktene ligger på en bue som stiger og synker (eller synker og stiger).'));
  assert.ok(regressionSentence({ expr: 'E', model: 'potens', r2: 0.9 }).main.endsWith('Jeg valgte en potensmodell fordi punktene ligger på en kurve som starter i origo og vokser stadig raskere.'));
  // The reason comes right after the model, before the context.
  assert.equal(regressionSentence({ expr: 'K(x) = 2x + 3', name: 'K', model: 'lineær', r2: 0.99812, X: 'år', Y: 'pris' }).main,
    open + 'Den lineære modellen er K(x) = 2x + 3. Jeg valgte en lineær modell fordi punktene ligger omtrent på en rett linje. Her er x år og K(x) pris.');
});

test('a model the student picked gets no reason and no R² (the task named it)', () => {
  const r = regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'lineær' });
  assert.ok(!r.main.includes('Jeg valgte') && !r.examples.some((t) => t.includes('R²')));
  assert.ok(r.examples.every((t) => typeof t === 'string' && t.length > 0));
});

test('average rate of change (question 5)', () => {
  const ex = ['Jeg har tegnet linjen gjennom de to punktene. Stigningstallet til linjen er den gjennomsnittlige vekstfarten.'];
  let r = averageRateSentence({ x1: 1, x2: 3, v: 4, d: 2 });
  assert.equal(r.answer, 'Den gjennomsnittlige vekstfarten fra x = 1 til x = 3 er 4. Det betyr at funksjonsverdien i gjennomsnitt økte med 4 per enhet på x-aksen i dette intervallet.');
  assert.ok(r.examples.includes(ex[0]));
  assert.ok(r.main.startsWith('Jeg har markert punktene på grafen til f der x = 1 og x = 3 i GeoGebra'));
  assert.ok(r.main.endsWith(r.answer));
  r = averageRateSentence({ x1: 0, x2: 2.5, v: -12.3456, d: 2, Y: 'temperaturen' });
  assert.equal(r.answer, 'Den gjennomsnittlige vekstfarten fra x = 0 til x = 2,5 er -12,35. Det betyr at temperaturen i gjennomsnitt minket med 12,35 per enhet på x-aksen i dette intervallet.');
  r = averageRateSentence({ x1: 0, x2: 1, v: 0.001, d: 2, Y: 'prisen' });
  assert.equal(r.answer, 'Den gjennomsnittlige vekstfarten fra x = 0 til x = 1 er 0. Det betyr at prisen i gjennomsnitt var uendret i dette intervallet.');
  // Typed values are echoed exactly, only v is rounded.
  assert.ok(averageRateSentence({ x1: 1.125, x2: 3, v: 4.444, d: 1 }).answer.startsWith('Den gjennomsnittlige vekstfarten fra x = 1,125 til x = 3 er 4,4.'));
});

test('instantaneous rate of change (question 6)', () => {
  let r = instantRateSentence({ x0: 3, v: 6, d: 2 });
  assert.equal(r.answer, 'Den momentane vekstfarten når x = 3 er 6. Det betyr at funksjonsverdien økte med 6 per enhet på x-aksen akkurat da.');
  assert.ok(r.examples.includes('Jeg har tegnet tangenten i punktet. Stigningstallet til tangenten er den momentane vekstfarten.'));
  assert.ok(r.examples.includes("f'(3) = 6."));
  assert.ok(r.main.startsWith('Jeg har tegnet tangenten til grafen til f i punktet der x = 3 med verktøyet «Tangent»'));
  r = instantRateSentence({ x0: 22, v: -1.5, d: 2, Y: 'vannstanden' });
  assert.equal(r.answer, 'Den momentane vekstfarten når x = 22 er -1,5. Det betyr at vannstanden minket med 1,5 per enhet på x-aksen akkurat da.');
  r = instantRateSentence({ x0: 12, v: 1e-12, d: 2 });
  assert.equal(r.answer, 'Den momentane vekstfarten når x = 12 er 0. Det betyr at funksjonsverdien verken økte eller minket akkurat da.');
});

test('two unknowns (question 10)', () => {
  let r = equationSystemSentence({ x: 497, y: 251, d: 2 });
  assert.equal(r.answer, 'Løsningen er x = 497 og y = 251.');
  assert.ok(r.main.startsWith('Jeg har skrevet inn begge likningene i algebrafeltet i GeoGebra.'));
  assert.ok(r.examples.includes('Skjæringspunktet er (497, 251), så x = 497 og y = 251 passer i begge likningene.'));
  r = equationSystemSentence({ x: 499.0000000001, y: 248.99999999, d: 2, xName: 'prisen på en T-skjorte', yName: 'prisen på en bukse' });
  assert.equal(r.answer, 'Løsningen er x = 499 og y = 249. Det betyr at prisen på en T-skjorte er 499 og prisen på en bukse er 249.');
  r = equationSystemSentence({ x: 1 / 3, y: -2.5, d: 2, xName: 'prisen' });
  assert.equal(r.answer, 'Løsningen er x = 0,33 og y = -2,5.');
});

test('without a range from the task, 0 to 10 is never part of the answer (tilbakemelding 6)', () => {
  // Question 1: no range is named.
  const g = graphSentence({ name: 'f', a: 0, b: 10, d: 2, defaultRange: true, X: 'tid', Y: 'pris' });
  assert.equal(g.answer, 'Jeg har tegnet grafen til f i GeoGebra. Her er x tid og f(x) pris.');
  assert.ok(!/0 til 10|0 ≤ x/.test(g.main + g.examples.join(' ')));
  // Questions 3 and 8: one list of answers, "no answer" for the whole search range.
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], a: 0, b: 10, d: 1, defaultRange: true }).answer,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [6.3], a: 0, b: 10, d: 1, defaultRange: true, X: 'tid', Y: 'temperaturen' }).answer,
    'Grafen til f og linjen y = 80 skjærer hverandre når x = 6,3. Det betyr at temperaturen er 80 når tid er 6,3.');
  assert.equal(solveForSentence({ name: 'f', k: 80, xs: [], a: 0, b: 10, d: 1, defaultRange: true }).answer,
    'Grafen til f og linjen y = 80 skjærer ikke hverandre for x fra -1000 til 1000.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5 }], a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Skjæringspunktet mellom f og g er (2, 5).');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 5 }, { x: 3, y: 6 }], a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Skjæringspunktene mellom f og g er (2, 5) og (3, 6).');
  // Question 5: no end values, only the turning points.
  const top = { tops: [{ x: 5, y: 9 }], bottoms: [], maxAtEnd: null, minAtEnd: { x: 0, y: 1, end: 'start' } };
  assert.equal(extremumSentence({ name: 'f', result: top, a: 0, b: 10, d: 2, defaultRange: true }).answer, 'Toppunktet er (5, 9).');
  const ends = { tops: [], bottoms: [{ x: 5, y: 1 }], maxAtEnd: { x: 10, y: 26, end: 'slutt' }, minAtEnd: null };
  assert.equal(extremumSentence({ name: 'f', result: ends, a: 0, b: 10, d: 2, defaultRange: true }).answer, 'Bunnpunktet er (5, 1).');
  const none = { tops: [], bottoms: [], maxAtEnd: { x: 10, y: 26, end: 'slutt' }, minAtEnd: null };
  assert.equal(extremumSentence({ name: 'f', result: none, a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Fant ingen topp- eller bunnpunkt for x fra -1000 til 1000.');
  // Question 4 keeps 0 to 10, and says it was HexGebra's choice.
  assert.ok(DEFAULT_RANGE_NOTE.includes('HexGebra har valgt å se på x fra 0 til 10'));
});

test('typed expressions are echoed as typed (round 2 review 1)', () => {
  assert.equal(valueAtSentence({ name: 'f', x: 'π/2', y: 1, d: 2 }).answer, 'f(π/2) = 1. Punktet (π/2, 1) ligger på grafen: x = π/2 gir y = 1.');
  assert.equal(solveForSentence({ name: 'f', k: '1/3', xs: [0.5774], d: 2 }).answer,
    'Grafen til f og linjen y = 1/3 skjærer hverandre når x = 0,58.');
  assert.ok(averageRateSentence({ x1: '2·π', x2: 'π', v: 1, d: 2 }).answer.startsWith('Den gjennomsnittlige vekstfarten fra x = 2·π til x = π er 1.'));
  assert.ok(instantRateSentence({ x0: 'sqrt(2)', v: 1, d: 2 }).answer.startsWith('Den momentane vekstfarten når x = sqrt(2) er 1.'));
});

test('answers outside 0 to 10 are in the same list as the ones inside (tilbakemelding 6)', () => {
  assert.equal(solveForSentence({ name: 'f', k: 4, xs: [2], outside: [-2], a: 0, b: 10, d: 2, defaultRange: true, X: 'tid', Y: 'pris' }).answer,
    'Grafen til f og linjen y = 4 skjærer hverandre når x = -2 og x = 2. Det betyr at pris er 4 to ganger: når tid er -2 og når tid er 2.');
  assert.equal(solveForSentence({ name: 'f', k: 4, xs: [], outside: [-2, 12], a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Grafen til f og linjen y = 4 skjærer hverandre når x = -2 og x = 12.');
  assert.equal(intersectionSentence({ f: 'f', g: 'g', points: [{ x: 2, y: 4 }], outside: [{ x: -2, y: 4 }], a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Skjæringspunktene mellom f og g er (-2, 4) og (2, 4).');
  const turn = { tops: [{ x: 5, y: 9 }], bottoms: [], maxAtEnd: null, minAtEnd: null };
  const ext = extremumSentence({ name: 'f', result: turn, outside: [{ x: -1, y: 2, kind: 'min' }, { x: 12, y: 30, kind: 'max' }], a: 0, b: 10, d: 2, defaultRange: true });
  assert.equal(ext.answer, 'Toppunktene er (5, 9) og (12, 30). Bunnpunktet er (-1, 2).');
  // No "største verdi" without a range: the turning points are local.
  assert.ok(ext.examples.includes('Svar: Toppunktene er (5, 9) og (12, 30). Bunnpunktet er (-1, 2).'));
  assert.ok(!ext.examples.some((t) => /største|minste/.test(t)));
  // With a range from the task the outside answers are still named after it.
  assert.equal(outsideTurningNote([{ x: -1, y: 2, kind: 'max' }, { x: 12, y: -3, kind: 'min' }], 2),
    'Det finnes også et toppunkt utenfor 0–10: (-1, 2). Det finnes også et bunnpunkt utenfor 0–10: (12, -3).');
});

test('question 3 with an expression in x: f(x) = g(x) (tilbakemelding 3)', () => {
  assert.equal(solveForFunctionSentence({ f: 'f', g: 'g', gExpr: 'x', xs: [3], a: 1, b: 5, d: 2 }).answer,
    'Grafen til f og grafen til g skjærer hverandre når x = 3.');
  const r = solveForFunctionSentence({ f: 'f', g: 'g', gExpr: '2·x', xs: [], outside: [-1], a: 0, b: 10, d: 2, defaultRange: true });
  assert.equal(r.answer, 'Grafen til f og grafen til g skjærer hverandre når x = -1.');
  assert.ok(r.examples.includes('Jeg har tegnet g(x) = 2·x og funnet skjæringspunktene med grafen til f i GeoGebra. x-verdiene til skjæringspunktene er løsningene.'));
  assert.ok(r.examples.includes('Likningen f(x) = 2·x har løsningen x = -1.'));
  assert.equal(solveForFunctionSentence({ f: 'K', g: 'g', gExpr: 'x', xs: [1, 2], outside: [-4], a: 0, b: 10, d: 2, defaultRange: true }).answer,
    'Grafen til K og grafen til g skjærer hverandre når x = -4, x = 1 og x = 2.');
});

test('regressionSentence with x counted from a year', () => {
  const open = 'Jeg har lagt inn tallene i regnearket i GeoGebra og brukt regresjonsanalyse. ';
  assert.equal(regressionSentence({ expr: 'f(x) = 5 · 1,08^x', name: 'f', model: 'eksponentiell', X: 'år', Y: 'millioner', from: 2010 }).main,
    open + 'Den eksponentielle modellen er f(x) = 5 · 1,08^x. Her er x antall år etter 2010 og f(x) millioner.');
  assert.equal(regressionSentence({ expr: 'E', name: 'f', model: 'eksponentiell', from: 2010 }).main,
    open + 'Den eksponentielle modellen er E. Her er x regnet fra 2010, så x = 0 er 2010.');
});

test('every answer comes with the method first and more formulations (tilbakemelding 5)', () => {
  const v = valueAtSentence({ name: 'f', x: 5, y: 67.5, d: 2, X: 'tid', Y: 'temperaturen' });
  assert.equal(v.main, 'Jeg har tegnet grafen til f og den loddrette linjen x = 5 i GeoGebra, og funnet skjæringspunktet mellom dem med verktøyet «Skjæring mellom to objekt». Skjæringspunktet er (5, 67,5). f(5) = 67,5. Når tid er 5, er temperaturen 67,5.');
  assert.ok(v.examples.includes('Svar: Temperaturen er 67,5 når tid er 5.'));
  const s = solveForSentence({ name: 'f', k: 80, xs: [6.3, 17.7], d: 1 });
  assert.ok(s.main.startsWith('Jeg har tegnet grafen til f og den vannrette linjen y = 80 i GeoGebra'));
  assert.ok(s.examples.includes('Likningen f(x) = 80 har løsningene x = 6,3 og x = 17,7.'));
  assert.ok(s.examples.includes('I CAS i GeoGebra kan likningen også løses med kommandoen NLøs(f(x) = 80).'));
  const e = extremumSentence({ name: 'f', result: { ...none, tops: [{ x: 12, y: 92 }], minAtEnd: { x: 0, y: 20, end: 'start' } }, a: 0, b: 24, d: 2 });
  assert.ok(e.main.startsWith('Jeg har tegnet grafen til f i GeoGebra og brukt verktøyet «Ekstremalpunkt» for å finne topp- og bunnpunktene, og sammenlignet med verdiene i endepunktene av intervallet.'));
  assert.ok(e.examples.includes('Svar: Den største verdien er 92, når x = 12. Den minste verdien er 20, når x = 0.'));
  const reg = regressionSentence({ expr: 'f(x) = 2x + 3', name: 'f', model: 'andregrad' });
  assert.ok(reg.examples.includes('Jeg laget en liste med punktene fra tabellen og brukte kommandoen RegPoly(liste1, 2) for å finne andregradsmodellen.'));
  const a = averageRateSentence({ x1: 1, x2: 3, v: 4, d: 2, y1: 1, y2: 9 });
  assert.ok(a.examples.includes('Utregning: (f(3) − f(1))/(3 − 1) = (9 − 1)/(3 − 1) ≈ 4.'));
  const pc = percentChangeSentence({ from: 250, to: 200, diff: -50, percent: -20, d: 2, Y: 'prisen' });
  assert.ok(pc.examples.includes('Utregning: (200 − 250)/250 · 100 % = -20 %.'));
  assert.ok(pc.examples.includes('Prisen gikk ned med 20 % fra 250 til 200.'));
  // Each list of formulations starts with the shorter version and has no empty entries.
  for (const r of [v, s, e, a, pc]) {
    assert.equal(r.examples[0], r.answer);
    assert.ok(r.examples.every((t) => typeof t === 'string' && t.length > 0));
  }
});

test('the model explained with its own numbers, never a made-up example (tilbakemelding 11)', () => {
  assert.equal(modelMeaning({ model: 'eksponentiell', expr: 'K(x) = 27,82 · 1,2^x', name: 'K', Y: 'kroner' }),
    'Startverdien er 27,82: kroner er 27,82 når x = 0. Vekstfaktoren er 1,2, så kroner øker med 20 % for hver gang x øker med 1.');
  assert.equal(modelMeaning({ model: 'eksponentiell', expr: 'f(x) = 5,27 · 1,08^x', name: 'f', from: 2010 }),
    'Startverdien er 5,27: f(x) er 5,27 når x = 0, altså i 2010. Vekstfaktoren er 1,08, så f(x) øker med 8 % for hver gang x øker med 1.');
  assert.equal(modelMeaning({ model: 'eksponentiell', expr: 'f(x) = 300 · 0,85^x', name: 'f' }),
    'Startverdien er 300: f(x) er 300 når x = 0. Vekstfaktoren er 0,85, så f(x) minker med 15 % for hver gang x øker med 1.');
  assert.equal(modelMeaning({ model: 'lineær', expr: 'f(x) = 2,53x + 3,1', name: 'f', Y: 'prisen' }),
    'Stigningstallet er 2,53: prisen øker med 2,53 for hver gang x øker med 1. Konstantleddet er 3,1: prisen er 3,1 når x = 0.');
  assert.equal(modelMeaning({ model: 'lineær', expr: 'f(x) = -4x - 2', name: 'f' }),
    'Stigningstallet er -4: f(x) minker med 4 for hver gang x øker med 1. Konstantleddet er -2: f(x) er -2 når x = 0.');
  assert.ok(modelMeaning({ model: 'andregrad', expr: 'f(x) = -0,5x² + 12x + 20', name: 'f' }).includes('toppunkt'));
  assert.equal(modelMeaning({ model: 'potens', expr: 'f(x) = 0,00966x^3', name: 'f', Y: 'vekten' }),
    'I f(x) = a · xᵇ er a = 0,00966, som er vekten når x = 1, og b = 3, så grafen blir brattere og brattere.');
  // Unreadable: nothing rather than a wrong number.
  assert.equal(modelMeaning({ model: 'eksponentiell', expr: 'E', name: 'f' }), '');
  // In the regression's examples, with the model's own numbers.
  const r = regressionSentence({ expr: 'K(x) = 27,82 · 1,2^x', name: 'K', model: 'eksponentiell', Y: 'kroner' });
  assert.ok(r.examples.includes('Startverdien er 27,82: kroner er 27,82 når x = 0. Vekstfaktoren er 1,2, så kroner øker med 20 % for hver gang x øker med 1.'));
  assert.ok(!r.examples.join(' ').includes('1,05'));
});
