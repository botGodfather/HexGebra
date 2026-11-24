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

// "R²: lineær 0,9981 · eksponentiell 0,9712 · … → valgt: lineær" (models in select order, skipped ones left out).
export function r2Summary(results, chosen) {
  const r2Of = new Map(results.filter((r) => Number.isFinite(r.r2)).map((r) => [r.model, r.r2]));
  const parts = MODEL_KEYS.filter((m) => r2Of.has(m)).map((m) => `${m} ${formatFixed(r2Of.get(m), 4)}`);
  return `R²: ${parts.join(' · ')} → valgt: ${chosen}`;
}
