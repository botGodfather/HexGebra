import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  substituteX, overviewCells, bestRows, textCell, columnLetter, formulaError, ONLY_X,
} from '../src/lib/overview.js';
import { overviewSentence } from '../src/lib/sentences.js';

test('substituteX replaces only the variable x, with explicit products', () => {
  assert.equal(substituteX('x*(20-2x)^2', 'A2'), 'A2*(20-2*A2)^2');
  assert.equal(substituteX('x(20-2x)^2', 'A2'), 'A2*(20-2*A2)^2');
  assert.equal(substituteX('exp(x) + sqrt(x) + max(x, 1)', 'A3'), 'exp(A3) + sqrt(A3) + max(A3, 1)');
  assert.equal(substituteX('2,5x^2 - x', 'A2'), '2.5*A2^2 - A2');
  assert.equal(substituteX('πx + xx', 'A2'), 'π*A2 + xx');
  assert.equal(substituteX('3 · x', 'A2'), '3 * A2');
  assert.equal(substituteX('100', 'A2'), '100');
  assert.equal(substituteX('x2', 'A2'), 'A2*2');
  assert.equal(substituteX('(x+1)x', 'A2'), '(A2+1)*A2');
  assert.equal(substituteX('x²', 'A2'), 'A2²');
});

test('formulaError: only x as a variable; function names with x are fine', () => {
  for (const ok of ['x*(20-2x)^2', 'exp(x) + max(x, 2)', '2x²', 'sqrt(x)/x2', 'pi*x + e^x', '3']) assert.equal(formulaError(ok), null, ok);
  for (const bad of ['xx', '2xy + 1', 'X^2', 'x + xs', 'x*y', 'a*x']) assert.equal(formulaError(bad), ONLY_X, bad);
});

test('columnLetter', () => {
  assert.deepEqual([0, 1, 3].map(columnLetter), ['A', 'B', 'D']);
});

test('textCell keeps the text and never breaks the quotes', () => {
  assert.equal(textCell('A1', 'Side x'), 'A1="Side x"');
  assert.equal(textCell('B1', 'Volum "cm³"'), "B1=\"Volum 'cm³'\"");
});

test('overviewCells: headers, x as formulas, columns as formulas of column A', () => {
  const cols = [{ heading: 'Volum', formula: 'x*(20-2x)^2' }, { heading: 'Areal', formula: 'x^2' }];
  assert.deepEqual(overviewCells({ xName: 'Side x', start: 0, step: 0.5, n: 3, columns: cols }), [
    'A1="Side x"', 'B1="Volum"', 'C1="Areal"',
    'A2=0', 'B2=A2*(20-2*A2)^2', 'C2=A2^2',
    'A3=A2+0.5', 'B3=A3*(20-2*A3)^2', 'C3=A3^2',
    'A4=A3+0.5', 'B4=A4*(20-2*A4)^2', 'C4=A4^2',
  ]);
  assert.deepEqual(overviewCells({ xName: '', start: 10, step: -2, n: 2, columns: [{ heading: 'y', formula: 'x' }] }), [
    'A1="x"', 'B1="y"', 'A2=10', 'B2=A2', 'A3=A2+(-2)', 'B3=A3',
  ]);
});

test('bestRows: largest or smallest, ties kept, undefined skipped', () => {
  assert.deepEqual(bestRows([1, 5, 3], 'størst'), [1]);
  assert.deepEqual(bestRows([1, 5, 3], 'minst'), [0]);
  assert.deepEqual(bestRows([2, NaN, 4, 4], 'størst'), [2, 3]);
  assert.deepEqual(bestRows([NaN, null], 'størst'), []);
});

test('overview sentences', () => {
  const s = overviewSentence({ heading: 'Volum', xName: 'Side x', mode: 'størst', xs: [3.5], value: 591.5, d: 2, step: 0.5 });
  assert.equal(s.answer, 'Fra tabellen ser vi at Volum er størst når Side x er 3,5, og da er Volum 591,5.');
  assert.ok(s.main.startsWith('Jeg har laget en systematisk oversikt i regnearket i GeoGebra med Side x i kolonne A (steg 0,5)'));
  assert.ok(s.examples.includes('Tabellen viser verdier med steg 0,5, så det nøyaktige svaret kan ligge mellom to rader. Bruk «Høyeste / laveste verdi» for et nøyaktig svar.'));
  assert.equal(overviewSentence({ heading: 'K', xName: 'x', mode: 'minst', xs: [3, 4], value: 2, d: 2, step: 1 }).answer,
    'Fra tabellen ser vi at K er minst når x er 3 eller 4, og da er K 2.');
  assert.equal(overviewSentence({ heading: 'K', xName: 'x', mode: 'ingen', start: 0, end: 10, step: 1, d: 2 }).main,
    'Jeg har laget en systematisk oversikt i regnearket i GeoGebra med x fra 0 til 10 og steg 1.');
});
