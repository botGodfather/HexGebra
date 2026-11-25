import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviations, fitVerdict, negativeRegions } from '../src/lib/modelCheck.js';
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
  assert.deepEqual(z.zeroRows, [{ x: 0, abs: 1 }, { x: 1, abs: 0 }]);
  assert.equal(r.maxAbsY, 11); assert.deepEqual(r.zeroRows, []);
});

test('fitVerdict thresholds', () => {
  assert.equal(fitVerdict(0), 'god');
  assert.equal(fitVerdict(5), 'god');
  assert.equal(fitVerdict(5.01), 'ganske');
  assert.equal(fitVerdict(15), 'ganske');
  assert.equal(fitVerdict(15.01), 'dårlig');
  assert.equal(fitVerdict(NaN), null);
});

test('negativeRegions: where the model is below 0, also a dip that comes back', () => {
  const zeros = [{ x: 25.56, left: 1, right: -1 }, { x: -1.56, left: -1, right: 1 }, { x: 10, left: 1, right: 1 }];
  assert.deepEqual(negativeRegions(zeros), [{ from: null, to: -1.56 }, { from: 25.56, to: null }]);
  assert.deepEqual(negativeRegions([{ x: 3, left: 1, right: -1 }, { x: 7, left: -1, right: 1 }]), [{ from: 3, to: 7 }]);
  assert.deepEqual(negativeRegions([]), []);
});

test('model check sentences', () => {
  const dev = { maxAbs: 0.5, absAt: 1, relAtAbs: 10, maxRel: 10, relAt: 1, xmin: 0, xmax: 4 };
  const s = modelCheckSentences({ dev, d: 2, negative: [] });
  assert.deepEqual(s.mains, [
    'Den største forskjellen mellom modellen og tallene i tabellen er 0,5 (ved x = 1), som er 10 % av tabellverdien.',
    'Modellen passer ganske godt, men noen avvik er merkbare.',
    'Tallene i tabellen går fra x = 0 til x = 4, så modellen er best innenfor dette området.',
  ]);
  assert.ok(s.examples.includes('Langt utenfor tabellverdiene vet vi ikke om utviklingen fortsetter på samme måte.'));
  assert.ok(s.examples.length >= 3);
  const good = modelCheckSentences({ dev: { ...dev, maxAbs: 0, relAtAbs: 0, maxRel: 0 }, d: 2, negative: [{ from: null, to: -1.555 }, { from: 25.555, to: null }] });
  assert.equal(good.mains[1], 'Modellen passer godt med tallene, fordi alle avvikene er små.');
  assert.equal(good.mains[3], 'Modellen gir negative verdier når x er mindre enn -1,56 og når x er større enn 25,56, så den kan ikke brukes der.');
  assert.equal(modelCheckSentences({ dev, d: 2, negative: [{ from: 3, to: 7 }] }).mains[3],
    'Modellen gir negative verdier når x er mellom 3 og 7, så den kan ikke brukes der.');
  const bad = modelCheckSentences({ dev: { ...dev, maxAbs: 3, relAtAbs: 12, maxRel: 30, relAt: 2 }, d: 1 });
  assert.equal(bad.mains[0], 'Den største forskjellen mellom modellen og tallene i tabellen er 3 (ved x = 1), som er 12 % av tabellverdien. Den største forskjellen i prosent er 30 % (ved x = 2).');
  assert.equal(bad.mains[1], 'Modellen passer dårlig med noen av tallene.');
  // The verdict follows the shown (rounded) percentage: 5,004 % shows as 5 %, which is "godt".
  const edge = modelCheckSentences({ dev: { ...dev, relAtAbs: 5.004, maxRel: 5.004 }, d: 2 });
  assert.equal(edge.mains[1], 'Modellen passer godt med tallene, fordi alle avvikene er små.');
});

test('model check: a row with y = 0 is named, and counts in the verdict against the largest |y|', () => {
  const dev = deviations([{ x: 0, y: 0, m: 2 }, { x: 1, y: 10, m: 10.1 }, { x: 2, y: 20, m: 20 }]);
  const s = modelCheckSentences({ dev, d: 2 });
  assert.ok(s.mains[0].endsWith(' Raden med y = 0 er ikke med i prosentsammenligningen.'), s.mains[0]);
  // 1 % by percentage, but 2 is 10 % of the largest table value 20: not "alle avvikene er små".
  assert.equal(s.mains[1], 'Modellen passer ganske godt, men noen avvik er merkbare.');
  const small = modelCheckSentences({ dev: deviations([{ x: 0, y: 0, m: 0.5 }, { x: 1, y: 20, m: 20 }]), d: 2 });
  assert.equal(small.mains[1], 'Modellen passer godt med tallene, fordi alle avvikene er små.');
});

test('modelCheckCells: headers, data, model formulas and deviations', () => {
  assert.deepEqual(modelCheckCells([[0, 3], [1.5, 6]], 'K'), [
    'A1="x"', 'B1="Data"', 'C1="Modell"', 'D1="Avvik"',
    'A2=0', 'B2=3', 'C2=K(A2)', 'D2=B2-C2',
    'A3=1.5', 'B3=6', 'C3=K(A3)', 'D3=B3-C3',
  ]);
  assert.equal(pointList('data', [['A2', 'B2'], ['A3', 'B3']]), 'data={(A2, B2), (A3, B3)}');
});
