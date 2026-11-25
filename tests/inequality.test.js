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

test('crossings at interval ends are not named; a midpoint on a missed touch does not decide', () => {
  const r = solveInequality({ lo: -5, hi: 5, crossings: [-2, 2], diffAt: sq(4), op: 'lt' });
  assert.deepEqual(r.excluded, []);
  // The touch at 0 is not among the crossings; the midpoint of -5..5 is exactly there.
  const t = solveInequality({ lo: -5, hi: 5, crossings: [], diffAt: (x) => x * x, op: 'le' });
  assert.equal(t.none, true);
});

test('a near miss is not a solution: x^2 + 5e-8 is never at most 0', () => {
  const diffAt = (x) => x * x + 5e-8;
  const r = solveInequality({ lo: -5, hi: 5, crossings: [0], diffAt, op: 'le' });
  assert.equal(r.none, true);
  assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'le', ...r, lo: -5, hi: 5, d: 2 }).answer,
    'f(x) er aldri høyst 0 for x fra -5 til 5.');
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

test('a tangent touch in the middle: x^2 >= 0 is all, x^2 > 0 is all except x = 0', () => {
  const wide = solveInequality({ lo: -5, hi: 5, crossings: [0], diffAt: (x) => x * x, op: 'ge' });
  assert.deepEqual(wide.intervals, [[-5, 5]]);
  assert.equal(wide.all, true);
  assert.deepEqual(wide.points, []);
  const strict = solveInequality({ lo: -5, hi: 5, crossings: [0], diffAt: (x) => x * x, op: 'gt' });
  assert.deepEqual(strict.intervals, [[-5, 5]]);
  assert.deepEqual(strict.excluded, [0]);
  assert.equal(strict.all, false);
  assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'gt', ...strict, lo: -5, hi: 5, d: 2 }).answer,
    'f(x) er over 0 når x er mellom -5 og 5 (men ikke x = 0). Det er et intervall på 10.');
});

test('single points: x^2 <= 0 only at x = 0, -x >= 0 only at the range start', () => {
  const r = solveInequality({ lo: -5, hi: 5, crossings: [0], diffAt: (x) => x * x, op: 'le' });
  assert.deepEqual(r.intervals, []);
  assert.deepEqual(r.points, [0]);
  assert.equal(r.none, false);
  assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'le', ...r, lo: -5, hi: 5, d: 2 }).answer,
    'f(x) er høyst 0 bare når x = 0.');
  // GeoGebra may or may not report the crossing at the end: the value there decides.
  for (const crossings of [[0], []]) {
    const s = solveInequality({ lo: 0, hi: 10, crossings, diffAt: (x) => -x, op: 'ge' });
    assert.deepEqual(s.points, [0]);
    assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'ge', ...s, lo: 0, hi: 10, d: 2 }).answer,
      'f(x) er minst 0 bare når x = 0.');
  }
  // An interval and a single point.
  const t = solveInequality({ lo: -5, hi: 5, crossings: [-1, 1, 3], diffAt: (x) => (x * x - 1) * (x - 3) ** 2, op: 'le' });
  assert.deepEqual(t.intervals, [[-1, 1]]);
  assert.deepEqual(t.points, [3]);
  assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'le', ...t, lo: -5, hi: 5, d: 2 }).answer,
    'f(x) er høyst 0 når x er mellom -1 og 1 og når x = 3. Det er et intervall på 2.');
});

test('x > 0 on 0..10 is not "for alle x": it fails at x = 0', () => {
  for (const crossings of [[0], []]) {
    const r = solveInequality({ lo: 0, hi: 10, crossings, diffAt: (x) => x, op: 'gt' });
    assert.equal(r.all, false);
    assert.deepEqual(r.excluded, [0]);
    assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'gt', ...r, lo: 0, hi: 10, d: 2 }).answer,
      'f(x) er over 0 når x er mellom 0 og 10 (men ikke x = 0). Det er et intervall på 10.');
  }
});

test('the length is "ca." when the shown ends do not add up to it', () => {
  // Shown ends 1,33 and 2,67 differ by 1,34; the length is 1,33.
  assert.equal(inequalitySentence({ left: 'f(x)', right: '0', op: 'gt', intervals: [[4 / 3, 8 / 3]], total: 4 / 3, lo: 0, hi: 10, d: 2 }).answer,
    'f(x) er over 0 når x er mellom 1,33 og 2,67. Det er et intervall på ca. 1,33.');
});

test('crossings outside the range, duplicates and NaN are ignored; undefined samples do not count', () => {
  const r = solveInequality({ lo: 0, hi: 10, crossings: [-3, 4, 4 + 1e-12, NaN, 12], diffAt: (x) => x - 4, op: 'gt' });
  assert.deepEqual(r.intervals, [[4, 10]]);
  const u = solveInequality({ lo: 0, hi: 10, crossings: [], diffAt: () => NaN, op: 'ge' });
  assert.equal(u.none, true);
});

test('sentences: one interval, several, all, none, context', () => {
  const base = { left: 'f(x)', right: '0', lo: 0, hi: 100, d: 1 };
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3 }).answer,
    'f(x) er over 0 når x er mellom 12,3 og 45,6. Det er et intervall på 33,3.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 2], [5, 10]], total: 7 }).answer,
    'f(x) er over 0 når x er mellom 0 og 2 og mellom 5 og 10. Det er intervaller på til sammen 7.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 1], [2, 3], [4, 5]], total: 3 }).answer,
    'f(x) er over 0 når x er mellom 0 og 1, mellom 2 og 3 og mellom 4 og 5. Det er intervaller på til sammen 3.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [[0, 10]], total: 10, all: true }).answer,
    'f(x) er over 0 for alle x fra 0 til 10.');
  assert.equal(inequalitySentence({ ...base, hi: 10, op: 'gt', intervals: [], total: 0, none: true }).answer,
    'f(x) er aldri over 0 for x fra 0 til 10.');
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3, X: 'døgn', Y: 'temperaturen' }).answer,
    'f(x) er over 0 når x er mellom 12,3 og 45,6. Det er et intervall på 33,3. Det betyr at temperaturen er over 0 når døgn er mellom 12,3 og 45,6.');
  assert.equal(inequalitySentence({ left: 'f(x)', right: '4', lo: -5, hi: 5, d: 2, op: 'le', intervals: [[-2, 2]], total: 4 }).answer,
    'f(x) er høyst 4 når x er mellom -2 og 2. Det er et intervall på 4.');
  assert.equal(inequalitySentence({ ...base, op: 'gt', intervals: [[12.3, 45.6]], total: 33.3 }).examples[1], 'f(x) > 0 for 12,3 < x < 45,6.');
});
