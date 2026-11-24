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

// A difference f(x) - k this close to 0 is f(x) = k (rounding noise).
const ZERO = 1e-9;

// lo, hi: the range looked at. crossings: x-values where f(x) = k (any order; outside [lo, hi],
// duplicates and non-numbers are ignored). diffAt(x): f(x) - k (NaN where f is undefined, which never
// satisfies the condition). op: 'gt', 'lt', 'ge' or 'le'.
// The range is cut at the crossings inside it; each part satisfies the condition or not, decided at
// its midpoint. Neighbouring parts that both satisfy it are joined.
// Returns {
//   intervals: [[u, v], ...] where the condition holds (for > and <: except at the `excluded` points),
//   points: for ≥ and ≤, single x-values where f(x) = k that lie in no interval (also a range end),
//   excluded: for > and <, x-values in an interval where f(x) = k, so the condition does not hold there,
//   total (summed length), all (the whole range, no exception), none (no x at all) }.
export function solveInequality({ lo, hi, crossings, diffAt, op }) {
  const o = operator(op);
  const tol = 1e-9 * Math.max(1, hi - lo);
  // Every x in [lo, hi] where f(x) = k: the crossings, and a range end where f is k.
  const zeros = [];
  const addZero = (x) => { if (!zeros.some((z) => Math.abs(z - x) <= tol)) zeros.push(x); };
  // A reported crossing or touch counts only if f(x) = k there (a near miss, e.g. the minimum of
  // x^2 + 5e-8 against 0, is not a solution).
  const isZero = (x) => { const dv = diffAt(x); return Number.isFinite(dv) && Math.abs(dv) < ZERO; };
  for (const x of [...crossings].filter(Number.isFinite)) {
    if (x < lo - tol || x > hi + tol || !isZero(x)) continue;
    addZero(Math.abs(x - lo) <= tol ? lo : Math.abs(x - hi) <= tol ? hi : x);
  }
  for (const x of [lo, hi]) if (isZero(x)) addZero(x);
  zeros.sort((p, q) => p - q);

  const cuts = zeros.filter((x) => x > lo && x < hi);
  const ends = [lo, ...cuts, hi];
  const intervals = [];
  for (let i = 0; i + 1 < ends.length; i++) {
    const u = ends[i];
    const v = ends[i + 1];
    // Decided at the midpoint; if f(x) = k exactly there (a touch GeoGebra did not report), at
    // other points of the part.
    let d = 0;
    for (const t of [0.5, 0.3, 0.7]) {
      const dv = diffAt(u + (v - u) * t);
      if (!Number.isFinite(dv)) { d = NaN; break; }
      if (Math.abs(dv) >= ZERO) { d = dv; break; }
    }
    if (!Number.isFinite(d) || !o.ok(d)) continue;
    const last = intervals[intervals.length - 1];
    if (last && last[1] === u) last[1] = v; else intervals.push([u, v]);
  }
  const inInterval = (x) => intervals.some(([u, v]) => x >= u && x <= v);
  const points = o.strict ? [] : zeros.filter((x) => !inInterval(x));
  // An interval "mellom u og v" leaves out u and v, except a range end: a zero there, or inside, is named.
  const excluded = o.strict ? zeros.filter((x) => intervals.some(([u, v]) => (x > u && x < v) || (x === u && u === lo) || (x === v && v === hi))) : [];
  const total = intervals.reduce((s, [u, v]) => s + (v - u), 0);
  return {
    intervals,
    points,
    excluded,
    total,
    all: intervals.length === 1 && intervals[0][0] === lo && intervals[0][1] === hi && excluded.length === 0,
    none: intervals.length === 0 && points.length === 0,
  };
}
