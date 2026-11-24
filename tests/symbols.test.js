import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, insertSymbol } from '../src/lib/symbols.js';

const sym = (label) => SYMBOLS.find((s) => s.label === label);

test('symbol buttons in the brief order, with what they insert', () => {
  assert.deepEqual(SYMBOLS.map((s) => s.label), ['π', 'x²', 'x³', '^', '√', '·', 'brøk', 'e', '≤', '≥', '%']);
  assert.equal(sym('π').before, 'π');
  assert.equal(sym('x²').before, '^2');
  assert.equal(sym('x³').before, '^3');
  assert.equal(sym('·').before, '*');
  assert.equal(sym('e').before, 'ℯ');
  assert.equal(sym('%').before, '%');
  assert.ok(!SYMBOLS.some((s) => /3,14|3\.14/.test(s.before + (s.after || ''))));
});

test('insertSymbol inserts at the cursor and replaces a selection', () => {
  assert.deepEqual(insertSymbol({ value: '', start: 0, end: 0 }, sym('π')), { value: 'π', start: 1, end: 1 });
  assert.deepEqual(insertSymbol({ value: '2x', start: 2, end: 2 }, sym('x²')), { value: '2x^2', start: 4, end: 4 });
  assert.deepEqual(insertSymbol({ value: '2*x', start: 1, end: 2 }, sym('·')), { value: '2*x', start: 2, end: 2 });
  assert.deepEqual(insertSymbol({ value: 'ab', start: 1, end: 1 }, sym('≤')), { value: 'a≤b', start: 2, end: 2 });
});

test('√ and brøk put the cursor inside the parentheses', () => {
  assert.deepEqual(insertSymbol({ value: '3+', start: 2, end: 2 }, sym('√')), { value: '3+sqrt()', start: 7, end: 7 });
  assert.deepEqual(insertSymbol({ value: '', start: 0, end: 0 }, sym('brøk')), { value: '()/()', start: 1, end: 1 });
  // A selection goes inside: √ of the selected "x+1".
  assert.deepEqual(insertSymbol({ value: 'x+1', start: 0, end: 3 }, sym('√')), { value: 'sqrt(x+1)', start: 5, end: 8 });
});

test('insertSymbol copes with a missing or out-of-range cursor', () => {
  assert.deepEqual(insertSymbol({ value: 'x', start: null, end: null }, sym('x²')), { value: 'x^2', start: 3, end: 3 });
  assert.deepEqual(insertSymbol({ value: 'x', start: 9, end: 9 }, sym('π')), { value: 'xπ', start: 2, end: 2 });
});
