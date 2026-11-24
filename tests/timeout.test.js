import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withTimeout } from '../src/lib/timeout.js';

test('withTimeout resolves with the value when in time', async () => {
  assert.equal(await withTimeout(Promise.resolve(7), 50, 'x'), 7);
});
test('withTimeout rejects a promise that never settles (I10)', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 20, 'treg'), /treg/);
});
