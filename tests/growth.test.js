import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factorFromPercent, valueAfter, percentChange } from '../src/lib/growth.js';

const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);

test('factorFromPercent', () => {
  near(factorFromPercent(4, 'opp'), 1.04);
  near(factorFromPercent(15, 'ned'), 0.85);
});
test('valueAfter', () => {
  near(valueAfter(300, 1.04, 5), 364.99587072, 1e-6);
});
test('percentChange', () => {
  const up = percentChange(200, 250);
  near(up.diff, 50); near(up.percent, 25);
  const down = percentChange(250, 200);
  near(down.diff, -50); near(down.percent, -20);
});
