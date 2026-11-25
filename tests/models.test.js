import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseModel, r2Summary, eligibleModels, MODEL_KEYS, xStart, shiftRows, turnsInside } from '../src/lib/models.js';

const res = (o) => Object.entries(o).map(([model, r2]) => ({ model, r2 }));

test('MODEL_KEYS keeps the select order', () => {
  assert.deepEqual(MODEL_KEYS, ['lineær', 'eksponentiell', 'andregrad', 'potens']);
});

test('chooseModel picks the highest R² when no simpler model is close', () => {
  assert.equal(chooseModel(res({ 'lineær': 0.90, eksponentiell: 0.999, andregrad: 0.95, potens: 0.97 })), 'eksponentiell');
  assert.equal(chooseModel(res({ 'lineær': 0.80, eksponentiell: 0.85, andregrad: 0.99, potens: 0.90 })), 'andregrad');
  assert.equal(chooseModel(res({ 'lineær': 0.80, eksponentiell: 0.85, andregrad: 0.95, potens: 0.99 })), 'potens');
});

test('chooseModel prefers a simpler model within 0,01 of the best', () => {
  assert.equal(chooseModel(res({ 'lineær': 0.9981, eksponentiell: 0.9712, andregrad: 0.9990, potens: 0.9650 })), 'lineær');
  // Exactly 0,01 below the best still counts as within.
  assert.equal(chooseModel(res({ 'lineær': 0.98, andregrad: 0.99 })), 'lineær');
  assert.equal(chooseModel(res({ 'lineær': 0.979, andregrad: 0.99 })), 'andregrad');
  // Potens is simpler than andregrad, eksponentiell simpler than potens.
  assert.equal(chooseModel(res({ 'lineær': 0.5, eksponentiell: 0.6, andregrad: 0.999, potens: 0.995 })), 'potens');
  assert.equal(chooseModel(res({ 'lineær': 0.5, eksponentiell: 0.991, andregrad: 0.999, potens: 0.995 })), 'eksponentiell');
});

test('chooseModel breaks ties by simplicity', () => {
  assert.equal(chooseModel(res({ 'lineær': 1, eksponentiell: 1, andregrad: 1, potens: 1 })), 'lineær');
  assert.equal(chooseModel(res({ andregrad: 0.97, potens: 0.97 })), 'potens');
});

test('chooseModel ignores skipped models and missing R²', () => {
  assert.equal(chooseModel(res({ 'lineær': 0.7, eksponentiell: NaN, andregrad: 0.9, potens: undefined })), 'andregrad');
  assert.equal(chooseModel([{ model: 'lineær', r2: 0.8 }, { model: 'andregrad', r2: null }]), 'lineær');
  assert.equal(chooseModel([]), null);
  assert.equal(chooseModel(res({ 'lineær': NaN })), null);
});

test('eligibleModels applies the domain rules', () => {
  const pos = [[1, 2], [2, 4], [3, 8]];
  assert.deepEqual(eligibleModels(pos), ['lineær', 'eksponentiell', 'andregrad', 'potens']);
  assert.deepEqual(eligibleModels([[1, 2], [2, 4]]), ['lineær', 'eksponentiell', 'potens']);
  assert.deepEqual(eligibleModels([[0, 2], [2, 4], [3, 8]]), ['lineær', 'eksponentiell', 'andregrad']);
  assert.deepEqual(eligibleModels([[1, -2], [2, 4], [3, 8]]), ['lineær', 'andregrad']);
  assert.deepEqual(eligibleModels([[1, 0], [2, 4]]), ['lineær']);
});

test('r2Summary lists R² with 4 decimals and the choice', () => {
  assert.equal(
    r2Summary(res({ potens: 0.965, 'lineær': 0.99812, andregrad: 0.999, eksponentiell: 0.9712 }), 'lineær'),
    'R²: lineær 0,9981 · eksponentiell 0,9712 · andregrad 0,9990 · potens 0,9650 → valgt: lineær',
  );
  assert.equal(r2Summary(res({ 'lineær': 0.5, andregrad: 1 }), 'andregrad'), 'R²: lineær 0,5000 · andregrad 1,0000 → valgt: andregrad');
});

test('xStart: years are counted from the first year, x near 0 is not', () => {
  assert.equal(xStart([[2010, 5], [2022, 12]]), 2010);
  assert.equal(xStart([[2022, 12], [2010, 5], [2014, 7]]), 2010);
  assert.equal(xStart([[1, 5], [6, 9]]), null);
  assert.equal(xStart([[10, 5], [20, 9]]), null);
  assert.equal(xStart([[0, 5], [5, 9]]), null);
  assert.equal(xStart([[2010, 5], [2010, 6]]), null);
  assert.equal(xStart([[-2022, 5], [-2010, 6]]), null);
});

test('shiftRows counts x from x0', () => {
  assert.deepEqual(shiftRows([[2010, 5], [2014, 7.5]], 2010), [[0, 5], [4, 7.5]]);
});

test('turnsInside: andregrad only for points that turn inside the table (tilbakemelding 11)', () => {
  assert.equal(turnsInside([[2, 29], [4, 64], [6, 183], [10, 298], [15, 819]]), false);
  assert.equal(turnsInside([[0, 20], [6, 74], [12, 92], [18, 74], [24, 20]]), true);
  assert.equal(turnsInside([[1, 2], [2, 4], [3, 6]]), false);
  assert.equal(turnsInside([[1, 2], [2, 4]]), false);
});
