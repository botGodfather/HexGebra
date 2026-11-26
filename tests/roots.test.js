import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRoots, findTurns } from '../src/lib/roots.js';

const S = (x) => 0.8 * x ** 3 - 59.5 * x ** 2 + 1200 * x;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

test('all three crossings of S(x) = 5000 on 0..52 (tilbakemelding 14)', () => {
  const r = findRoots((x) => S(x) - 5000, 0, 52);
  assert.equal(r.length, 3, JSON.stringify(r));
  for (const x of r) assert.ok(Math.abs(S(x) - 5000) < 1e-6, String(x));
  assert.ok(near(r[0], 5.609, 1e-3) && near(r[1], 26.143, 1e-3) && near(r[2], 42.623, 1e-3), JSON.stringify(r));
});

test('touches are found too, and a near miss is not a root', () => {
  assert.deepEqual(findRoots((x) => x * x, -5, 5).map((x) => Math.round(x * 1e6) / 1e6), [0]);
  assert.deepEqual(findRoots((x) => (x - 2) ** 2 * (x + 1), -3, 4).map((x) => Math.round(x * 1e5) / 1e5), [-1, 2]);
  assert.deepEqual(findRoots((x) => x * x + 5e-3, -5, 5), []);
  assert.deepEqual(findRoots((x) => x - 3, 0, 3).map((x) => Math.round(x)), [3]);
});

test('undefined parts are skipped, not crossed', () => {
  assert.deepEqual(findRoots((x) => (x < 2 ? NaN : x - 4), 0, 10).map((x) => Math.round(x * 1e6) / 1e6), [4]);
  assert.deepEqual(findRoots((x) => 1 / x, -1, 1), []);
});

test('turning points of S on 0..52: top at 14,09, bottom at 35,50', () => {
  const t = findTurns(S, 0, 52);
  assert.equal(t.length, 2);
  assert.equal(t[0].kind, 'max'); assert.ok(near(t[0].x, (119 - Math.sqrt(119 ** 2 - 4 * 2.4 * 1200)) / 4.8, 1e-5), String(t[0].x));
  assert.equal(t[1].kind, 'min'); assert.ok(near(t[1].x, (119 + Math.sqrt(119 ** 2 - 4 * 2.4 * 1200)) / 4.8, 1e-5), String(t[1].x));
  assert.deepEqual(findTurns((x) => 2 * x + 1, 0, 5), []);
  assert.deepEqual(findTurns((x) => x ** 3, -2, 2), []);
});
