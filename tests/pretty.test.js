import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terms, prettyFunction } from '../src/lib/pretty.js';

test('a typed function is written the way the task writes it', () => {
  assert.equal(prettyFunction('4x^3-100x^2+600x'), '4x³ − 100x² + 600x');
  assert.equal(prettyFunction('-0.5x^2 + 12x + 20'), '−0,5x² + 12x + 20');
  assert.equal(prettyFunction('-0,5x^2+12x+20'), '−0,5x² + 12x + 20');
  assert.equal(prettyFunction('300*1.04^x'), '300 · 1,04ˣ');
  assert.equal(prettyFunction('2^(-x) + 1'), '2⁻ˣ + 1');
});

test('terms are split on the top level only', () => {
  assert.deepEqual(terms('4x^3-100x^2+600x').map((t) => t.sign + t.text), ['+4x³', '−100x²', '+600x']);
  assert.deepEqual(terms('(x+1)*(x-2) - 3').map((t) => t.sign + t.text), ['+(x+1) · (x-2)', '−3']);
  assert.deepEqual(terms('-x^2').map((t) => t.sign + t.text), ['−x²']);
  assert.deepEqual(terms('5*e^-x').map((t) => t.sign + t.text), ['+5 · e⁻ˣ']);
});
