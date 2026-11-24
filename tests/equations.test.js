import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEquation, equationLabels } from '../src/lib/equations.js';

test('parseEquation normalises decimal comma, ·, × and the unicode minus', () => {
  assert.deepEqual(parseEquation('2x + 2y = 1496', 1), { eq: '2x + 2y = 1496' });
  assert.deepEqual(parseEquation(' 0,5x − 2·y = 3,25 ', 2), { eq: '0.5x - 2*y = 3.25' });
  assert.deepEqual(parseEquation('2×x+y=4', 1), { eq: '2*x+y=4' });
  assert.deepEqual(parseEquation('(x+1)/2 = y', 1), { eq: '(x+1)/2 = y' });
});

test('parseEquation refuses empty, missing or repeated =, and other letters, in Norwegian', () => {
  assert.deepEqual(parseEquation('', 1), { error: 'Skriv inn likning 1.' });
  assert.deepEqual(parseEquation('  ', 2), { error: 'Skriv inn likning 2.' });
  assert.deepEqual(parseEquation('2x + 2y', 1), { error: 'Likning 1 må ha ett likhetstegn (=).' });
  assert.deepEqual(parseEquation('x = y = 2', 2), { error: 'Likning 2 må ha ett likhetstegn (=).' });
  const letters = { error: 'Likning 1 kan bare inneholde x, y, tall og regnetegn (+ - * / ^ og parenteser).' };
  assert.deepEqual(parseEquation('2a + y = 3', 1), letters);
  assert.deepEqual(parseEquation('x + y ≤ 3', 1).error, 'Likning 1 må ha ett likhetstegn (=).');
  assert.deepEqual(parseEquation('Intersect(x)=2', 1), letters);
  assert.deepEqual(parseEquation('= 3', 1), { error: 'Likning 1 må ha noe på begge sider av likhetstegnet.' });
  assert.deepEqual(parseEquation('2x+y =', 1), { error: 'Likning 1 må ha noe på begge sider av likhetstegnet.' });
  assert.deepEqual(parseEquation('3 = 4', 1), { error: 'Likning 1 må inneholde x eller y.' });
});

test('equationLabels picks the first two free l_n labels', () => {
  assert.deepEqual(equationLabels([]), ['l_1', 'l_2']);
  assert.deepEqual(equationLabels(['l_1']), ['l_2', 'l_3']);
  assert.deepEqual(equationLabels(['l_2', 'l_4']), ['l_1', 'l_3']);
});
