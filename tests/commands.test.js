import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defineFunction, pointOnGraph, horizontalLine, intersect, extremum, zoom,
  viewBox, modelViewBox, regressionCells, regressionList, fit, growthFunction, pointViewBox, verticalLine, intersectAt,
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

test('modelViewBox brings both axes in when the data is near 0', () => {
  const rows = [[1, 200], [3, 240], [6, 300]];
  const v = modelViewBox(rows, (x) => 180 + 20 * x);
  assert.ok(v.xmin < 0 && v.xmax > 6, `x: ${v.xmin}..${v.xmax}`);
  assert.ok(v.ymin < 0 && v.ymax > 300, `y: ${v.ymin}..${v.ymax}`);
  assert.equal(v.edgeX, false);
  assert.equal(v.edgeY, false);
});

test('modelViewBox keeps years as a close-up with the y-axis at the edge', () => {
  const rows = [[2010, 5], [2015, 8], [2020, 12]];
  const v = modelViewBox(rows, (x) => 0.7 * (x - 2010) + 5);
  assert.ok(v.xmin > 2000 && v.xmin < 2010 && v.xmax > 2020 && v.xmax < 2030);
  assert.ok(v.ymin < 0, 'y starts at 0');
  assert.equal(v.edgeY, true);
  assert.equal(v.edgeX, false);
});

test('modelViewBox: far-away y values stay a close-up with the x-axis at the edge', () => {
  const v = modelViewBox([[0, 1000], [5, 1050]], (x) => 1000 + 10 * x);
  assert.ok(v.ymin > 900 && v.ymax < 1100, `y: ${v.ymin}..${v.ymax}`);
  assert.equal(v.edgeX, true);
});

test('modelViewBox: a model shooting off near 0 does not stretch the view', () => {
  const rows = [[1, 10], [2, 5], [4, 2.5]];
  const v = modelViewBox(rows, (x) => 10 / x);
  assert.ok(v.ymax < 20, `ymax ${v.ymax}`);
  assert.ok(v.xmin < 0, 'x starts at 0');
});

test('modelViewBox includes the model where it stays near the data', () => {
  // The line goes below 0 at x = 0: the view follows it down.
  const v = modelViewBox([[2, 10], [4, 30], [6, 50]], (x) => 10 * x - 10);
  assert.ok(v.ymin <= -10, `ymin ${v.ymin}`);
});
