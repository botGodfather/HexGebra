import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveInequality, OPERATORS } from '../src/lib/inequality.js';
import { inequalitySentence } from '../src/lib/sentences.js';

const sq = (k) => (x) => x * x - k;

test('operators: words and select texts', () => {
  assert.deepEqual(OPERATORS.map((o) => [o.key, o.word, o.label]), [
    ['gt', 'over', 'over (>)'], ['lt', 'under', 'under (<)'], ['ge', 'minst', 'minst (≥)'], ['le', 'høyst', 'høyst (≤)'],
  ]);
});

test('x^2 under 4 on -5..5 is between -2 and 2, length 4', () => {
  const r = solveInequality({ lo: -5, hi: 5, crossings: [2, -2], diffAt: sq(4), op: 'lt' });
  assert.deepEqual(r.intervals, [[-2, 2]]);
  assert.equal(r.total, 4);
  assert.equal(r.all, false);
  assert.equal(r.none, false);
});

test('x^2 over 4 on -5..5 gives two intervals, total 6', () => {
  const r = solveInequality({ lo: -5, hi: 5, crossings: [-2, 2], diffAt: sq(4), op: 'gt' });
  assert.deepEqual(r.intervals, [[-5, -2], [2, 5]]);
  assert.equal(r.total, 6);
});

test('always and never', () => {
  const all = solveInequality({ lo: 0, hi: 10, crossings: [], diffAt: (x) => x + 1, op: 'gt' });
  assert.deepEqual(all.intervals, [[0, 10]]);
  assert.equal(all.all, true);
  const none = solveInequality({ lo: 0, hi: 10, crossings: [], diffAt: (x) => x + 1, op: 'lt' });
  assert.deepEqual(none.intervals, []);
  assert.equal(none.none, true);
  assert.equal(none.total, 0);
});

test('a touching point: strict keeps two parts, non-strict merges them', () => {
  const strict = solveInequality({ lo: -1, hi: 1, crossings: [0], diffAt: (x) => x * x, op: 'gt' });
  assert.deepEqual(strict.intervals, [[-1, 0], [0, 1]]);
  assert.equal(strict.all, false);
  const wide = solveInequality({ lo: -1, hi: 1, crossings: [0], diffAt: (x) => x * x, op: 'ge' });
  assert.deepEqual(wide.intervals, [[-1, 1]]);
  assert.equal(wide.all, true);
});

test('crossings outside the range, duplicates and NaN are ignored; undefined samples do not count', () => {
  const r = solveInequality({ lo: 0, hi: 10, crossings: [-3, 4, 4 + 1e-12, NaN, 12], diffAt: (x) => x - 4, op: 'gt' });
  assert.deepEqual(r.intervals, [[4, 10]]);
  const u = solveInequality({ lo: 0, hi: 10, crossings: [], diffAt: () => NaN, op: 'ge' });
  assert.equal(u.none, true);
});

test('sentences: one interval, several, all, none, context', () => {
  const base = { left: 'f(x)', right: '0', lo: 0, hi: 100, d: 1 };
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3 }).main,
    'f(x) er over 0 når x er mellom 12,3 og 45,6. Det er et intervall på 33,3.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 2], [5, 10]], total: 7 }).main,
    'f(x) er over 0 når x er mellom 0 og 2 og mellom 5 og 10. Det er intervaller på til sammen 7.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 1], [2, 3], [4, 5]], total: 3 }).main,
    'f(x) er over 0 når x er mellom 0 og 1, mellom 2 og 3 og mellom 4 og 5. Det er intervaller på til sammen 3.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 10]], total: 10, all: true }).main,
    'f(x) er over 0 for alle x fra 0 til 10.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [], total: 0, none: true }).main,
    'f(x) er aldri over 0 for x fra 0 til 10.');
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3, X: 'døgn', Y: 'temperaturen' }).main,
    'f(x) er over 0 når x er mellom 12,3 og 45,6. Det er et intervall på 33,3. Det betyr at temperaturen er over 0 når døgn er mellom 12,3 og 45,6.');
  assert.equal(inequalitySentence({ left: 'f(x)', right: '4', lo: -5, hi: 5, d: 2, op: 'le', intervals: [[-2, 2]], total: 4 }).main,
    'f(x) er høyst 4 når x er mellom -2 og 2. Det er et intervall på 4.');
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3 }).examples.length, 1);
});
