import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageRate, changeWord } from '../src/lib/rates.js';

test('averageRate is the slope between the two points', () => {
  assert.equal(averageRate(1, 1, 3, 9), 4);
  assert.equal(averageRate(3, 9, 1, 1), 4);
  assert.equal(averageRate(0, 10, 5, 0), -2);
});

test('changeWord follows the rounded value', () => {
  assert.equal(changeWord(4, 2), 'opp');
  assert.equal(changeWord(-0.5, 2), 'ned');
  assert.equal(changeWord(0, 2), 'null');
  assert.equal(changeWord(0.004, 2), 'null');
  assert.equal(changeWord(-0.004, 2), 'null');
  assert.equal(changeWord(0.004, 3), 'opp');
});
