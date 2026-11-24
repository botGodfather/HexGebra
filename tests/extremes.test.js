import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyExtremes } from '../src/lib/extremes.js';

test('top with min at start (tie reports start)', () => {
  const r = classifyExtremes({ turning: [{ x: 12, y: 92, kind: 'max' }], a: 0, fa: 20, b: 24, fb: 20 });
  assert.equal(r.tops.length, 1);
  assert.equal(r.maxAtEnd, null);
  assert.deepEqual(r.minAtEnd, { x: 0, y: 20, end: 'start' });
});
test('strictly increasing, no turning points', () => {
  const s = classifyExtremes({ turning: [], a: 0, fa: 1, b: 5, fb: 9 });
  assert.deepEqual(s.maxAtEnd, { x: 5, y: 9, end: 'slutt' });
  assert.deepEqual(s.minAtEnd, { x: 0, y: 1, end: 'start' });
});
test('bottoms are separated from tops', () => {
  const r = classifyExtremes({ turning: [{ x: 2, y: -3, kind: 'min' }], a: 0, fa: 1, b: 4, fb: 5 });
  assert.equal(r.bottoms.length, 1);
  assert.equal(r.tops.length, 0);
  assert.deepEqual(r.maxAtEnd, { x: 4, y: 5, end: 'slutt' });
  assert.equal(r.minAtEnd, null);
});
