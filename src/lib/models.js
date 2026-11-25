// Regression models: which ones fit the data's domain, and the automatic choice. Pure logic.
import { formatFixed } from './format.js';

// The order of the model select (and of the R² summary line).
export const MODEL_KEYS = ['lineær', 'eksponentiell', 'andregrad', 'potens'];

// Simplest first. Andregrad is last: with one extra parameter it almost always fits a little better.
export const SIMPLICITY = ['lineær', 'eksponentiell', 'potens', 'andregrad'];

// A simpler model within this much of the best R² is preferred.
export const R2_MARGIN = 0.01;

// Models that can be fitted to rows ([x, y][]): exponential needs all y > 0, power all x, y > 0,
// andregrad at least 3 points.
export function eligibleModels(rows) {
  return MODEL_KEYS.filter((m) => {
    if (m === 'eksponentiell') return rows.every(([, y]) => y > 0);
    if (m === 'potens') return rows.every(([x, y]) => x > 0 && y > 0);
    if (m === 'andregrad') return rows.length >= 3;
    return true;
  });
}

// True if the least-squares parabola through rows turns (has its top or bottom point) between the
// smallest and largest x. Only then is andregrad a candidate for the automatic choice: for points
// that only rise (or only fall) a parabola fits better just because it has three numbers to adjust,
// and it would turn outside the table (tilbakemelding 11: 29, 64, 183, 298, 819 is not andregrad).
export function turnsInside(rows) {
  if (rows.length < 3) return false;
  const xs = rows.map((r) => r[0]);
  // Normal equations for y = a·x² + b·x + c.
  const S = (k) => xs.reduce((s, x) => s + x ** k, 0);
  const T = (k) => rows.reduce((s, [x, y]) => s + y * x ** k, 0);
  const M = [[S(4), S(3), S(2)], [S(3), S(2), S(1)], [S(2), S(1), rows.length]];
  const v = [T(2), T(1), T(0)];
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
    + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  if (!Number.isFinite(D) || Math.abs(D) < 1e-12) return false;
  const col = (i) => M.map((row, r) => row.map((x, c) => (c === i ? v[r] : x)));
  const a = det(col(0)) / D;
  const b = det(col(1)) / D;
  if (!Number.isFinite(a) || a === 0) return false;
  const top = -b / (2 * a);
  return top > Math.min(...xs) && top < Math.max(...xs);
}

// results: [{model, r2}]. Models without a finite R² are skipped. Returns the simplest model whose R²
// is within R2_MARGIN of the best, or null if none has an R².
export function chooseModel(results) {
  const valid = results.filter((r) => typeof r.r2 === 'number' && Number.isFinite(r.r2) && SIMPLICITY.includes(r.model));
  if (valid.length === 0) return null;
  const best = Math.max(...valid.map((r) => r.r2));
  const r2Of = new Map(valid.map((r) => [r.model, r.r2]));
  // The tiny tolerance keeps "exactly 0,01 below" inside despite binary floats.
  return SIMPLICITY.find((m) => r2Of.has(m) && r2Of.get(m) >= best - R2_MARGIN - 1e-12);
}

// Where x is counted from when the x-values lie far from 0, like the years 2010..2022: the first x
// (x = 0 there, as in the exam's "x er antall år etter 2010"), else null. Fitted to the years
// themselves, a growth model's start value is the value in year 0, so tiny it shows as 0.
export function xStart(rows) {
  const xs = rows.map((r) => r[0]);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  return hi > lo && lo > 0 && lo >= 10 * (hi - lo) ? lo : null;
}

// rows with x counted from x0 (x - x0).
export function shiftRows(rows, x0) {
  return rows.map(([x, y]) => [x - x0, y]);
}

// "R²: lineær 0,9981 · eksponentiell 0,9712 · … → valgt: lineær" (models in select order, skipped ones left out).
export function r2Summary(results, chosen) {
  const r2Of = new Map(results.filter((r) => Number.isFinite(r.r2)).map((r) => [r.model, r.r2]));
  const parts = MODEL_KEYS.filter((m) => r2Of.has(m)).map((m) => `${m} ${formatFixed(r2Of.get(m), 4)}`);
  return `R²: ${parts.join(' · ')} → valgt: ${chosen}`;
}
