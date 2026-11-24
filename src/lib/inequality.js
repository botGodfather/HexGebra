// Question 4 "Når er f(x) over/under …?": which parts of [lo, hi] satisfy f(x) > k (or <, ≥, ≤).
// Pure logic: the crossings (where f(x) = k) and the samples come from GeoGebra.

export const OPERATORS = [
  { key: 'gt', word: 'over', label: 'over (>)', strict: true, ok: (d) => d > 0 },
  { key: 'lt', word: 'under', label: 'under (<)', strict: true, ok: (d) => d < 0 },
  { key: 'ge', word: 'minst', label: 'minst (≥)', strict: false, ok: (d) => d >= 0 },
  { key: 'le', word: 'høyst', label: 'høyst (≤)', strict: false, ok: (d) => d <= 0 },
];

export function operator(key) {
  const op = OPERATORS.find((o) => o.key === key);
  if (!op) throw new Error(`Ukjent sammenligning: ${key}`);
  return op;
}

// lo, hi: the range looked at. crossings: x-values where f(x) = k (any order; outside (lo, hi),
// duplicates and non-numbers are ignored). diffAt(x): f(x) - k (NaN where f is undefined, which never
// satisfies the condition). op: 'gt', 'lt', 'ge' or 'le'.
// The range is cut at the crossings; each part satisfies the condition or not, decided at its
// midpoint. Neighbouring parts that both satisfy it are joined for ≥ and ≤ (the crossing itself
// satisfies them too), but not for > and < (f(x) = k there).
// Returns { intervals: [[u, v], ...], total (summed length), all, none }.
export function solveInequality({ lo, hi, crossings, diffAt, op }) {
  const o = operator(op);
  const tol = 1e-9 * Math.max(1, hi - lo);
  const cuts = [];
  for (const x of [...crossings].filter(Number.isFinite).sort((p, q) => p - q)) {
    if (x <= lo + tol || x >= hi - tol) continue;
    if (cuts.length && x - cuts[cuts.length - 1] <= tol) continue;
    cuts.push(x);
  }
  const ends = [lo, ...cuts, hi];
  const intervals = [];
  for (let i = 0; i + 1 < ends.length; i++) {
    const u = ends[i];
    const v = ends[i + 1];
    const dv = diffAt((u + v) / 2);
    // A sample that is equal to k up to rounding noise counts as equal.
    const d = Number.isFinite(dv) && Math.abs(dv) < 1e-12 ? 0 : dv;
    if (!Number.isFinite(d) || !o.ok(d)) continue;
    const last = intervals[intervals.length - 1];
    if (!o.strict && last && last[1] === u) last[1] = v;
    else intervals.push([u, v]);
  }
  const total = intervals.reduce((s, [u, v]) => s + (v - u), 0);
  return {
    intervals,
    total,
    all: intervals.length === 1 && intervals[0][0] === lo && intervals[0][1] === hi,
    none: intervals.length === 0,
  };
}
