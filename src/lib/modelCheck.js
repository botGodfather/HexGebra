// Question 11 "Er modellen god? Gyldighetsområde": how far the model is from the table. Pure logic.

// rows: [{ x, y (table value), m (model value) }]. Returns the largest absolute deviation |y - m|
// (maxAbs, at x = absAt, and what it is in % of the table value there: relAtAbs, NaN if y = 0), the
// largest deviation in % of the table value (maxRel at x = relAt; rows with y = 0 are left out, NaN
// if all are), and the x range of the table (xmin, xmax).
export function deviations(rows) {
  let maxAbs = -1;
  let absAt = NaN;
  let relAtAbs = NaN;
  let maxRel = NaN;
  let relAt = NaN;
  for (const { x, y, m } of rows) {
    const abs = Math.abs(y - m);
    const rel = y !== 0 ? (100 * abs) / Math.abs(y) : NaN;
    if (abs > maxAbs) { maxAbs = abs; absAt = x; relAtAbs = rel; }
    if (Number.isFinite(rel) && !(rel <= maxRel)) { maxRel = rel; relAt = x; }
  }
  const xs = rows.map((r) => r.x);
  return { maxAbs, absAt, relAtAbs, maxRel, relAt, xmin: Math.min(...xs), xmax: Math.max(...xs) };
}

// 'god' (at most 5 %), 'ganske' (at most 15 %) or 'dårlig' for the largest deviation in %.
export function fitVerdict(maxRel) {
  if (!Number.isFinite(maxRel)) return null;
  if (maxRel <= 5) return 'god';
  if (maxRel <= 15) return 'ganske';
  return 'dårlig';
}

// zeros: [{ x, left, right }] with the model's value just left and right of each zero. Returns the
// zero where the model turns negative to the right (above: the nearest one at or after xmin) and the
// one where it is negative to the left (below: the nearest one at or before xmax), or null.
export function negativeBounds(zeros, xmin, xmax) {
  let above = null;
  let below = null;
  for (const z of zeros) {
    if (z.right < 0 && !(z.left < 0) && z.x >= xmin && (above === null || z.x < above)) above = z.x;
    if (z.left < 0 && !(z.right < 0) && z.x <= xmax && (below === null || z.x > below)) below = z.x;
  }
  return { above, below };
}
