import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNumber,
  parseNumber,
  normalizeExpression,
  formatExpression,
  nextFunctionName,
  parsePastedTable,
} from '../src/lib/format.js';

test('formatNumber', () => {
  assert.equal(formatNumber(12.3456, 2), '12,35');
  assert.equal(formatNumber(12.3, 2), '12,3');
  assert.equal(formatNumber(92, 2), '92');
  assert.equal(formatNumber(-0.5, 2), '-0,5');
  assert.equal(formatNumber(-0.001, 2), '0');
  assert.equal(formatNumber(12345.678, 1), '12345,7');
  assert.equal(formatNumber(2.5, 0), '3');
  assert.equal(formatNumber(1.005, 2), '1,01');
});

test('parseNumber', () => {
  assert.equal(parseNumber('1,5'), 1.5);
  assert.equal(parseNumber(' 1.5 '), 1.5);
  assert.equal(parseNumber('1 000'), 1000);
  assert.equal(parseNumber('-2,25'), -2.25);
  assert.equal(parseNumber('−3'), -3);
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('abc')));
  assert.ok(Number.isNaN(parseNumber('1,2,3')));
});

test('normalizeExpression', () => {
  assert.equal(normalizeExpression('1,05^x'), '1.05^x');
  assert.equal(normalizeExpression('2,5x + 3'), '2.5x + 3');
  assert.equal(normalizeExpression('If(x<2, 3x)'), 'If(x<2, 3x)');
  assert.equal(normalizeExpression('−0,5x² + 12x'), '-0.5x² + 12x');
  assert.equal(normalizeExpression('300 · 1,04^x'), '300 * 1.04^x');
  assert.equal(normalizeExpression('2 × x'), '2 * x');
});

test('formatExpression', () => {
  assert.equal(formatExpression('f(x) = 2.53x + 3.1', 2), 'f(x) = 2,53x + 3,1');
  assert.equal(formatExpression('f(x) = 300 * 1.0412^x', 2), 'f(x) = 300 · 1,04^x');
  assert.equal(formatExpression('f_1(x) = 2x', 2), 'f_1(x) = 2x');
});

test('nextFunctionName', () => {
  assert.equal(nextFunctionName([]), 'f');
  assert.equal(nextFunctionName(['f']), 'g');
  assert.equal(nextFunctionName(['f','g','h','p','q','r','s','t']), 'f_1');
});

test('parsePastedTable: tab, semicolon, newline separated pairs', () => {
  assert.deepEqual(parsePastedTable('0\t3\n1\t5\n2\t7'), [[0, 3], [1, 5], [2, 7]]);
  assert.deepEqual(parsePastedTable('0;3\r\n1;5'), [[0, 3], [1, 5]]);
  assert.deepEqual(parsePastedTable('0 3\n1 5\n\n2 7\n'), [[0, 3], [1, 5], [2, 7]]);
});

test('parsePastedTable: decimal comma and unicode minus', () => {
  assert.deepEqual(parsePastedTable('1,5;2,5'), [[1.5, 2.5]]);
  assert.deepEqual(parsePastedTable('−1,5\t2'), [[-1.5, 2]]);
});

test('parsePastedTable: two lines (x values, y values) as copied from a PDF', () => {
  assert.deepEqual(parsePastedTable('0\t1\t2\n3\t5\t7'), [[0, 3], [1, 5], [2, 7]]);
  assert.deepEqual(parsePastedTable('0 1 2\n3 5 7'), [[0, 3], [1, 5], [2, 7]]);
  assert.deepEqual(parsePastedTable('x\t0\t1\t2\ny\t3\t5\t7'), [[0, 3], [1, 5], [2, 7]]);
  assert.deepEqual(parsePastedTable('År 0 1 2\nAntall 3,5 5 7'), [[0, 3.5], [1, 5], [2, 7]]);
});

test('parsePastedTable: header rows are skipped, junk gives no rows', () => {
  assert.deepEqual(parsePastedTable('År\tAntall\n0\t3\n1\t5'), [[0, 3], [1, 5]]);
  assert.deepEqual(parsePastedTable(''), []);
  assert.deepEqual(parsePastedTable('hei'), []);
});
