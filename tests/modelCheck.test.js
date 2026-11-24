import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviations, fitVerdict, negativeBounds } from '../src/lib/modelCheck.js';
import { modelCheckSentences } from '../src/lib/sentences.js';
import { modelCheckCells, pointList } from '../src/lib/commands.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('deviations: largest absolute and relative, and the x range', () => {
  const r = deviations([{ x: 0, y: 3, m: 3 }, { x: 1, y: 5.5, m: 5 }, { x: 2, y: 2, m: 2.4 }, { x: 4, y: 11, m: 11 }]);
  near(r.maxAbs, 0.5); assert.equal(r.absAt, 1); near(r.relAtAbs, (100 * 0.5) / 5.5);
  near(r.maxRel, 20); assert.equal(r.relAt, 2);
  assert.equal(r.xmin, 0); assert.equal(r.xmax, 4);
  const z = deviations([{ x: 0, y: 0, m: 1 }, { x: 1, y: 0, m: 0 }]);
  near(z.maxAbs, 1); assert.ok(Number.isNaN(z.relAtAbs)); assert.ok(Number.isNaN(z.maxRel));
});

test('fitVerdict thresholds', () => {
  assert.equal(fitVerdict(0), 'god');
  assert.equal(fitVerdict(5), 'god');
  assert.equal(fitVerdict(5.01), 'ganske');
  assert.equal(fitVerdict(15), 'ganske');
  assert.equal(fitVerdict(15.01), 'dårlig');
  assert.equal(fitVerdict(NaN), null);
});

test('negativeBounds: nearest zero where the model turns negative on each side', () => {
  const zeros = [{ x: -1.56, left: -1, right: 1 }, { x: 25.56, left: 1, right: -1 }, { x: 40, left: -1, right: 1 }, { x: 3, left: 1, right: 1 }];
  assert.deepEqual(negativeBounds(zeros, 0, 10), { above: 25.56, below: -1.56 });
  assert.deepEqual(negativeBounds([], 0, 10), { above: null, below: null });
});

test('model check sentences', () => {
  const dev = { maxAbs: 0.5, absAt: 1, relAtAbs: 10, maxRel: 10, relAt: 1, xmin: 0, xmax: 4 };
  const s = modelCheckSentences({ dev, d: 2, above: null, below: null });
  assert.deepEqual(s.mains, [
    'Den største forskjellen mellom modellen og tallene i tabellen er 0,5 (ved x = 1), som er 10 % av tabellverdien.',
    'Modellen passer ganske godt, men noen avvik er merkbare.',
    'Tallene i tabellen går fra x = 0 til x = 4, så modellen er best innenfor dette området.',
  ]);
  assert.deepEqual(s.examples, ['Langt utenfor tabellverdiene vet vi ikke om utviklingen fortsetter på samme måte.']);
  const good = modelCheckSentences({ dev: { ...dev, maxAbs: 0, relAtAbs: 0, maxRel: 0 }, d: 2, above: 25.555, below: -1.555 });
  assert.equal(good.mains[1], 'Modellen passer godt med tallene, fordi alle avvikene er små.');
  assert.equal(good.mains[3], 'Modellen gir negative verdier når x er større enn 25,56, så den kan ikke brukes der.');
  assert.equal(good.mains[4], 'Modellen gir negative verdier når x er mindre enn -1,56, så den kan ikke brukes der.');
  const bad = modelCheckSentences({ dev: { ...dev, maxAbs: 3, relAtAbs: 12, maxRel: 30, relAt: 2 }, d: 1, above: null, below: null });
  assert.equal(bad.mains[0], 'Den største forskjellen mellom modellen og tallene i tabellen er 3 (ved x = 1), som er 12 % av tabellverdien. Den største forskjellen i prosent er 30 % (ved x = 2).');
  assert.equal(bad.mains[1], 'Modellen passer dårlig med noen av tallene.');
  // The verdict follows the shown (rounded) percentage: 5,004 % shows as 5 %, which is "godt".
  const edge = modelCheckSentences({ dev: { ...dev, relAtAbs: 5.004, maxRel: 5.004 }, d: 2, above: null, below: null });
  assert.equal(edge.mains[1], 'Modellen passer godt med tallene, fordi alle avvikene er små.');
});

test('modelCheckCells: headers, data, model formulas and deviations', () => {
  assert.deepEqual(modelCheckCells([[0, 3], [1.5, 6]], 'K'), [
    'A1="x"', 'B1="Data"', 'C1="Modell"', 'D1="Avvik"',
    'A2=0', 'B2=3', 'C2=K(A2)', 'D2=B2-C2',
    'A3=1.5', 'B3=6', 'C3=K(A3)', 'D3=B3-C3',
  ]);
  assert.equal(pointList('data', [['A2', 'B2'], ['A3', 'B3']]), 'data={(A2, B2), (A3, B3)}');
});
