import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linearFromPoints, exponentialFromPoints, SAME_X, EXP_POSITIVE } from '../src/lib/twoPoints.js';
import { linearPointsSentence, exponentialPointsSentence } from '../src/lib/sentences.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('linear from two points', () => {
  const r = linearFromPoints(0, 290000, 8, 340000);
  near(r.a, 6250); near(r.b, 290000);
  const s = linearFromPoints(2, 5, 4, 1);
  near(s.a, -2); near(s.b, 9);
  assert.deepEqual(linearFromPoints(3, 1, 3, 2), { error: SAME_X });
});

test('exponential from two points', () => {
  const r = exponentialFromPoints(0, 290000, 8, 340000);
  near(r.b, (340000 / 290000) ** (1 / 8)); near(r.a, 290000);
  const s = exponentialFromPoints(1, 200, 3, 50);
  near(s.b, 0.5); near(s.a, 400);
  assert.deepEqual(exponentialFromPoints(1, 2, 1, 3), { error: SAME_X });
  assert.deepEqual(exponentialFromPoints(0, -1, 2, 3), { error: EXP_POSITIVE });
  assert.deepEqual(exponentialFromPoints(0, 1, 2, 0), { error: EXP_POSITIVE });
});

test('linear sentence, with and without context, falling, flat', () => {
  const p = { name: 'f', x1: 0, y1: 290000, x2: 8, y2: 340000, a: 6250, b: 290000, d: 2 };
  assert.equal(linearPointsSentence(p).main,
    'Stigningstallet er a = (340000 − 290000)/(8 − 0) = 6250, og konstantleddet er b = 290000. Funksjonen er f(x) = 6250x + 290000. Det betyr at y øker med 6250 for hver gang x øker med 1.');
  assert.equal(linearPointsSentence({ ...p, X: 'antall måneder', Y: 'prisen' }).main,
    'Stigningstallet er a = (340000 − 290000)/(8 − 0) = 6250, og konstantleddet er b = 290000. Funksjonen er f(x) = 6250x + 290000. Det betyr at prisen øker med 6250 for hver gang antall måneder øker med 1.');
  assert.equal(linearPointsSentence({ name: 'K', x1: 2, y1: 5, x2: 4, y2: 1, a: -2, b: 9, d: 2 }).main,
    'Stigningstallet er a = (1 − 5)/(4 − 2) = -2, og konstantleddet er b = 5 − (-2) · 2 = 9. Funksjonen er K(x) = -2x + 9. Det betyr at y synker med 2 for hver gang x øker med 1.');
  assert.equal(linearPointsSentence({ name: 'f', x1: 0, y1: 3, x2: 2, y2: 3, a: 0, b: 3, d: 2 }).main,
    'Stigningstallet er a = (3 − 3)/(2 − 0) = 0, og konstantleddet er b = 3. Funksjonen er f(x) = 3. Det betyr at y er den samme for alle x.');
  assert.ok(linearPointsSentence({ name: 'f', x1: 0, y1: -4, x2: 1, y2: -3, a: 1, b: -4, d: 2 }).main.includes('Funksjonen er f(x) = x - 4.'));
  // A typed expression is echoed as typed.
  assert.ok(linearPointsSentence({ ...p, x2: '2·π', a: 1, b: 1 }).main.startsWith('Stigningstallet er a = (340000 − 290000)/(2·π − 0)'));
});

test('linear sentence: a small slope is never shown as 0, rounded numbers are written with ≈', () => {
  assert.equal(linearPointsSentence({ name: 'f', x1: 0, y1: 100, x2: 1000, y2: 104, a: 0.004, b: 100, d: 2 }).main,
    'Stigningstallet er a = (104 − 100)/(1000 − 0) = 0,004, og konstantleddet er b = 100. Funksjonen er f(x) = 0,004x + 100. Det betyr at y øker med 0,004 for hver gang x øker med 1.');
  assert.equal(linearPointsSentence({ name: 'f', x1: 2, y1: 1, x2: 5, y2: 2, a: 1 / 3, b: 1 / 3, d: 3 }).main,
    'Stigningstallet er a = (2 − 1)/(5 − 2) ≈ 0,333, og konstantleddet er b = 1 − 0,333 · 2 ≈ 0,333. Funksjonen er f(x) ≈ 0,333x + 0,333. Det betyr at y øker med ca. 0,333 for hver gang x øker med 1.');
});

test('exponential sentence', () => {
  const b = (340000 / 290000) ** (1 / 8);
  const p = { name: 'f', x1: 0, y1: 290000, x2: 8, y2: 340000, a: 290000, b, d: 2 };
  assert.equal(exponentialPointsSentence(p).main,
    'Vekstfaktoren er b = (340000/290000)^(1/8) ≈ 1,0201, altså en økning på 2,01 % per x. Funksjonen er f(x) ≈ 290000 · 1,0201ˣ.');
  assert.ok(exponentialPointsSentence({ ...p, X: 'måneder', Y: 'prisen' }).main.endsWith(
    'Funksjonen er f(x) ≈ 290000 · 1,0201ˣ. Det betyr at prisen øker med 2,01 % for hver gang måneder øker med 1.'));
  assert.equal(exponentialPointsSentence({ name: 'g', x1: 1, y1: 200, x2: 3, y2: 50, a: 400, b: 0.5, d: 2 }).main,
    'Vekstfaktoren er b = (50/200)^(1/(3 − 1)) = 0,5, altså en nedgang på 50 % per x. Startverdien er a = 200/b^1 = 400. Funksjonen er g(x) = 400 · 0,5ˣ.');
  // (1, 3) to (3, 7): a and b both rounded.
  const b2 = Math.sqrt(7 / 3);
  assert.ok(exponentialPointsSentence({ name: 'f', x1: 1, y1: 3, x2: 3, y2: 7, a: 3 / b2, b: b2, d: 2 }).main
    .endsWith('Startverdien er a = 3/b^1 ≈ 1,96. Funksjonen er f(x) ≈ 1,96 · 1,5275ˣ.'));
  assert.equal(exponentialPointsSentence({ name: 'g', x1: 0, y1: 5, x2: 2, y2: 5, a: 5, b: 1, d: 2 }).main,
    'Vekstfaktoren er b = (5/5)^(1/2) = 1, altså ingen endring per x. Funksjonen er g(x) = 5 · 1ˣ.');
});
