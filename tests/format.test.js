import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNumber,
  parseNumber,
  normalizeExpression,
  formatExpression,
  nextFunctionName,
  parsePastedTable,
  parsePastedTableDetailed,
  formatExact,
  displayExpression, functionPrefixName,
  stripFunctionPrefix,
  validateFunctionName,
  formatFixed,
  isNumberExpression, hasVariableX,
  parseDomain,
  echoExpression,
  echoValue,
  ggbNumber, formatGrowthBase,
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

test('formatExact keeps every entered digit', () => {
  assert.equal(formatExact(1.025), '1,025');
  assert.equal(formatExact(2.5), '2,5');
  assert.equal(formatExact(-0.125), '-0,125');
  assert.equal(formatExact(1 + 2.5 / 100), '1,025');
  assert.equal(formatExact(300), '300');
});

test('displayExpression', () => {
  // linear: line form and function form
  assert.equal(displayExpression('f: y = 2x + 3', 2), 'f(x) = 2x + 3');
  assert.equal(displayExpression('f(x) = 2.5312x + 3.1', 2), 'f(x) = 2,53x + 3,1');
  // negative coefficients
  assert.equal(displayExpression('n(x) = -1.8x + 5', 2), 'n(x) = -1,8x + 5');
  assert.equal(displayExpression('q(x) = -0.4999x² + 12.004x - 3.333', 2), 'q(x) = -0,5x² + 12x - 3,33');
  // a leading 0x² term is stripped, as are a middle 0x term and a trailing 0
  assert.equal(displayExpression('u(x) = 0x² + 2x + 1', 2), 'u(x) = 2x + 1');
  assert.equal(displayExpression('u(x) = 0.0000099x² + 2x + 1', 2), 'u(x) = 2x + 1');
  assert.equal(displayExpression('u(x) = -0.0000099x² - 2x + 1', 2), 'u(x) = -2x + 1');
  assert.equal(displayExpression('u(x) = 3x² + 0.0001x + 0.001', 2), 'u(x) = 3x²');
  // growth base at d decimals when that already differs from 1
  assert.equal(displayExpression('f(x) = 300.0012 * 1.0412^x', 2), 'f(x) = 300 · 1,04^x');
  assert.equal(displayExpression('f(x) = 300 * 0.85^x', 2), 'f(x) = 300 · 0,85^x');
  assert.equal(displayExpression('u3(x) = 0.5^x', 2), 'u3(x) = 0,5^x');
  // b close to 1: never "1^x"
  assert.equal(displayExpression('e(x) = 300.00237339929157 * 1.003984101613198^x', 2), 'e(x) = 300 · 1,004^x');
  assert.equal(displayExpression('e(x) = 300 * 0.9996123^x', 2), 'e(x) = 300 · 0,9996^x');
  assert.equal(displayExpression('e(x) = 300 * 1.04^x', 0), 'e(x) = 300 · 1,04^x');
  // a coefficient that rounds to 1 is not written (full-precision values like 0.9999999999x²)
  assert.equal(displayExpression('q(x) = 0.99999999999x² + 2.0000000001x + 1', 2), 'q(x) = x² + 2x + 1');
  assert.equal(displayExpression('q(x) = -1.0000000002x² + 21x + 0.1', 2), 'q(x) = -x² + 21x + 0,1');
  assert.equal(displayExpression('f(x) = 0.1x + 1', 2), 'f(x) = 0,1x + 1');
  // power model
  assert.equal(displayExpression('p(x) = 2.0000151172x^1.4999893635', 2), 'p(x) = 2x^1,5');
});

test('stripFunctionPrefix', () => {
  assert.equal(stripFunctionPrefix('f(x) = 2x + 1'), '2x + 1');
  assert.equal(stripFunctionPrefix('g(x)=x^2'), 'x^2');
  assert.equal(stripFunctionPrefix('y = 100'), '100');
  assert.equal(stripFunctionPrefix('Y=3x'), '3x');
  assert.equal(stripFunctionPrefix('2x + 1'), '2x + 1');
  assert.equal(stripFunctionPrefix('f'), 'f');
  assert.equal(stripFunctionPrefix('If(x<2, 3x)'), 'If(x<2, 3x)');
});

test('nextFunctionName skips names of any object type (lines too)', () => {
  // FitLine and hand-drawn lines are named f, g, ... like functions.
  assert.equal(nextFunctionName(['A1', 'B1', 'liste1', 'f']), 'g');
});

test('parsePastedTableDetailed reports skipped lines in row mode', () => {
  assert.deepEqual(parsePastedTableDetailed('År\tAntall\n0\t3\n1 5 7\n2\t7\nhei'),
    { rows: [[0, 3], [2, 7]], skipped: [3, 5] });
  assert.deepEqual(parsePastedTableDetailed('0\t1\t2\n3\t5\t7'), { rows: [[0, 3], [1, 5], [2, 7]], skipped: [] });
  assert.deepEqual(parsePastedTableDetailed('0;3\n\n1;5'), { rows: [[0, 3], [1, 5]], skipped: [] });
});

test('validateFunctionName accepts letters, digits and _ after a letter', () => {
  for (const n of ['K', 'M', 'K_1', 'kost', 'Inntekt2', 'Å', 'pris_ø', 'f_1', 'T']) {
    assert.equal(validateFunctionName(n), null, n);
  }
});

test('validateFunctionName rejects bad names, reserved names and GeoGebra commands', () => {
  const msg = 'Ugyldig navn. Bruk f.eks. K eller K_1.';
  for (const n of ['', ' ', '1K', '_K', 'K-1', 'K 1', 'K(x)', 'x', 'y', 'z', 'e', 'i', 'pi', 'Pi',
    'Intersect', 'intersect', 'Sum', 'FitGrowth', 'Funksjon', 'Linje', 'RegEksp', 'sin', 'sqrt', 'ln', 'abs', 'høyde']) {
    assert.equal(validateFunctionName(n), msg, JSON.stringify(n));
  }
});

test('formatFixed keeps exactly d decimals with a decimal comma', () => {
  assert.equal(formatFixed(0.99812, 4), '0,9981');
  assert.equal(formatFixed(0.998, 4), '0,9980');
  assert.equal(formatFixed(1, 4), '1,0000');
  assert.equal(formatFixed(0.99995, 4), '1,0000');
  assert.equal(formatFixed(-0.25, 2), '-0,25');
  assert.equal(formatFixed(3, 0), '3');
});

test('validateFunctionName rejects spreadsheet cells, axis names and regression list labels (round 2 D)', () => {
  const msg = 'Ugyldig navn. Bruk f.eks. K eller K_1.';
  for (const n of ['A1', 'B2', 'AA10', 'abc12', 'Z99', 'xAxis', 'yAxis', 'zAxis', 'xaxis', 'liste1', 'liste_1', 'liste12', 'Liste3']) {
    assert.equal(validateFunctionName(n), msg, n);
  }
  // Still fine: a cell-like name with a letter after the digits, four letters before them, or a list-like word.
  for (const n of ['A1b', 'Kost1', 'K_1', 'liste', 'listeA', 'Axis']) assert.equal(validateFunctionName(n), null, n);
});

test('normalizeExpression keeps π, ℯ, ≤, ≥ and % and maps a typed pi to π', () => {
  assert.equal(normalizeExpression('π*x^2'), 'π*x^2');
  assert.equal(normalizeExpression('ℯ^x'), 'ℯ^x');
  assert.equal(normalizeExpression('If(x ≤ 2, x, 2)'), 'If(x ≤ 2, x, 2)');
  assert.equal(normalizeExpression('If(x≥2,5, x, 2)'), 'If(x≥2.5, x, 2)');
  assert.equal(normalizeExpression('5% * x'), '5% * x');
  assert.equal(normalizeExpression('2,5%·x'), '2.5%*x');
  assert.equal(normalizeExpression('pi*x^2'), 'π*x^2');
  assert.equal(normalizeExpression('2pi x'), '2π x');
  assert.equal(normalizeExpression('2pix'), '2πx');
  assert.equal(normalizeExpression('Pi/2'), 'π/2');
  assert.equal(normalizeExpression('sin(pi)'), 'sin(π)');
  // pi inside a longer name is left alone.
  assert.equal(normalizeExpression('spin(x) + pi_1 + pix2 + kpi'), 'spin(x) + pi_1 + pix2 + kpi');
});

test('parseNumber leaves symbols to GeoGebra (NaN, never a wrong number)', () => {
  for (const s of ['π', '2π', 'ℯ', '5%', '5 %', '≤3', '3≥', 'sqrt(2)']) assert.ok(Number.isNaN(parseNumber(s)), s);
});

test('isNumberExpression accepts only number expressions GeoGebra may evaluate', () => {
  for (const s of ['π', '2π', 'π/2', 'ℯ^2', '5%', 'sqrt(2)', '√(2)', '(1)/(3)', '2*π', '3^2', '1,5*2', 'pi/4', '2 + 3']) {
    assert.equal(isNumberExpression(s), true, s);
  }
  for (const s of ['', 'x', '2x', 'k', '3≤4', '3≥4', '3<4', 'a=1', 'f(2)', 'Intersect(f, g)', 'e', '1;2']) {
    assert.equal(isNumberExpression(s), false, s);
  }
});

test('parseDomain: both empty is the default 0 to 10, one empty or a wrong order is refused', () => {
  assert.deepEqual(parseDomain('', ''), { a: undefined, b: undefined, lo: 0, hi: 10, isDefault: true });
  assert.deepEqual(parseDomain(' ', '  '), { a: undefined, b: undefined, lo: 0, hi: 10, isDefault: true });
  assert.deepEqual(parseDomain('0', '24'), { a: 0, b: 24, lo: 0, hi: 24, isDefault: false });
  assert.deepEqual(parseDomain('-1,5', '2'), { a: -1.5, b: 2, lo: -1.5, hi: 2, isDefault: false });
  assert.deepEqual(parseDomain('0', ''), { error: 'Fyll ut både «fra x =» og «til x =», eller la begge stå tomme.' });
  assert.deepEqual(parseDomain('', '5'), { error: 'Fyll ut både «fra x =» og «til x =», eller la begge stå tomme.' });
  const order = { error: 'Sjekk at «fra x =» er mindre enn «til x =», og at begge er tall.' };
  assert.deepEqual(parseDomain('5', '5'), order);
  assert.deepEqual(parseDomain('6', '5'), order);
  assert.deepEqual(parseDomain('a', '5'), order);
});

test('parsePastedTableDetailed takes a number reader for symbol input', () => {
  const read = (t) => (t === 'π' ? Math.PI : parseNumber(t));
  assert.deepEqual(parsePastedTableDetailed('π\t2\n1\t3', read), { rows: [[Math.PI, 2], [1, 3]], skipped: [] });
  assert.deepEqual(parsePastedTableDetailed('π\t2\n1\t3').rows, [[1, 3]]);
});

test('echoExpression shows a typed expression for a sentence; echoValue picks text or exact number', () => {
  assert.equal(echoExpression(' π/2 '), 'π/2');
  assert.equal(echoExpression('2*pi'), '2·π');
  assert.equal(echoExpression('2 * π'), '2·π');
  assert.equal(echoExpression('1,5×sqrt(2)'), '1,5·sqrt(2)');
  assert.equal(echoExpression('−1/3'), '-1/3');
  assert.equal(echoValue('π/2'), 'π/2');
  assert.equal(echoValue(1.025), '1,025');
});

test('hasVariableX finds x on its own, not inside a name', () => {
  for (const t of ['x', '2x', 'x^2+1', '3·x', 'sin(x)', '(x+1)/2', 'exp(x)']) assert.equal(hasVariableX(t), true, t);
  for (const t of ['80', 'π/2', 'exp(2)', 'max(1, 2)', 'xy', '']) assert.equal(hasVariableX(t), false, t);
});

test('ggbNumber never uses exponent notation', () => {
  assert.equal(ggbNumber(0.5), '0.5');
  assert.equal(ggbNumber(-2), '-2');
  assert.equal(ggbNumber(1e-7), '0.0000001');
  assert.equal(ggbNumber(1.5e21), '1500000000000000000000');
  assert.equal(Number(ggbNumber(1.0201112233445566)), 1.0201112233445566);
});

test('formatGrowthBase keeps a growth factor apart from 1', () => {
  assert.equal(formatGrowthBase(1.0201, 4), '1,0201');
  assert.equal(formatGrowthBase(1.00001, 2), '1,00001');
  assert.equal(formatGrowthBase(1.5, 2), '1,5');
});

test('displayExpression keeps 3 significant digits of a coefficient below 1 (tilbakemelding 7)', () => {
  assert.equal(displayExpression('f(x) = 0.009657 x³', 2), 'f(x) = 0,00966 x³');
  assert.equal(displayExpression('f(x) = 0.123456x + 2.5', 2), 'f(x) = 0,123x + 2,5');
  assert.equal(displayExpression('f(x) = 2.53x + 3.1', 2), 'f(x) = 2,53x + 3,1');
});

test('a one-term model never loses its coefficient, even with 0 decimals', () => {
  assert.equal(displayExpression('f(x) = 0.009657 x³', 0), 'f(x) = 0,00966 x³');
});

test('functionPrefixName reads the name of a typed "K(x) =" (tilbakemelding 10)', () => {
  assert.equal(functionPrefixName('K(x)=27.8*1.2^x'), 'K');
  assert.equal(functionPrefixName('  V ( x ) = 4x^3'), 'V');
  assert.equal(functionPrefixName('y = 2x'), '');
  assert.equal(functionPrefixName('27.8*1.2^x'), '');
});
