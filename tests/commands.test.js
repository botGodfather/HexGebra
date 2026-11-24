import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defineFunction, pointOnGraph, horizontalLine, intersect, extremum, zoom,
  viewBox, regressionCells, regressionList, fit, growthFunction, pointViewBox, verticalLine, intersectAt,
} from '../src/lib/commands.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test('defineFunction', () => {
  assert.equal(defineFunction('f', '-0.5x^2+12x+20', 0, 24), 'f(x)=Function(-0.5x^2+12x+20, 0, 24)');
  assert.equal(defineFunction('f', '2x+1'), 'f(x)=2x+1');
});
test('simple builders', () => {
  assert.equal(pointOnGraph('A', 'f', 5), 'A=(5, f(5))');
  assert.equal(horizontalLine('h', 80), 'h: y = 80');
  assert.equal(intersect('f', 'g', 0, 24), 'Intersect(f, g, 0, 24)');
  assert.equal(extremum('f', 0, 24), 'Extremum(f, 0, 24)');
  assert.equal(zoom(-1, 11, -10, 110), 'ZoomIn(-1, -10, 11, 110)');
});
test('viewBox adds 10 % padding', () => {
  const v = viewBox(0, 10, [0, 100]);
  near(v.xmin, -1); near(v.xmax, 11); near(v.ymin, -10); near(v.ymax, 110);
});
test('viewBox pads a flat graph by 1 each way', () => {
  const v = viewBox(0, 10, [5, 5, 5]);
  near(v.ymin, 5 - 1.2); near(v.ymax, 5 + 1.2);
});
test('viewBox ignores non-finite ys', () => {
  const v = viewBox(0, 10, [NaN, 0, Infinity, 100]);
  near(v.ymin, -10); near(v.ymax, 110);
  const none = viewBox(0, 10, [NaN, NaN]);
  near(none.ymin, -1.2); near(none.ymax, 1.2);
});
test('regression', () => {
  assert.deepEqual(regressionCells([[0, 12], [1, 15.5]]), ['A1=0', 'B1=12', 'A2=1', 'B2=15.5']);
  assert.equal(regressionList('liste1', 2), 'liste1={(A1, B1), (A2, B2)}');
});
test('fit', () => {
  assert.equal(fit('f', 'liste1', 'eksponentiell'), 'f(x)=FitGrowth(liste1)');
  assert.equal(fit('f', 'liste1', 'andregrad'), 'f(x)=FitPoly(liste1, 2)');
  assert.equal(fit('f', 'liste1', 'potens'), 'f(x)=FitPow(liste1)');
});

test('linear fit is a function, not a line (C2)', () => {
  assert.equal(fit('f', 'liste1', 'lineær'), 'f(x)=Polynomial(FitLine(liste1))');
});
test('growthFunction parenthesises start and factor (M5)', () => {
  assert.equal(growthFunction(-300, 1.04), '(-300)*(1.04)^x');
  assert.equal(growthFunction(300, 0.85), '(300)*(0.85)^x');
});

test('pointViewBox shows the point and both axes', () => {
  const v = pointViewBox(497, 251);
  assert.ok(v.xmin < 0 && v.xmax > 497 && v.ymin < 0 && v.ymax > 251, JSON.stringify(v));
  const w = pointViewBox(-4, 0);
  assert.ok(w.xmin < -4 && w.xmax > 0 && w.ymin < 0 && w.ymax > 0, JSON.stringify(w));
  const o = pointViewBox(0, 0);
  assert.ok(o.xmin < 0 && o.xmax > 0 && o.ymin < 0 && o.ymax > 0, JSON.stringify(o));
});

test('vertical line and the intersection point of question 2', () => {
  assert.equal(verticalLine('l_x', 29), 'l_x: x = 29');
  assert.equal(intersectAt('A', 'K', 'l_x', '(29, 0)'), 'A=Intersect(K, l_x, (29, 0))');
});
