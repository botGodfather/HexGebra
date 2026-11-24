// Question 11 "Er modellen god? Gyldighetsområde": how far the model is from the table. Pure logic.

// rows: [{ x, y (table value), m (model value) }]. Returns the largest absolute deviation |y - m|
// (maxAbs, at x = absAt, and what it is in % of the table value there: relAtAbs, NaN if y = 0), the
// largest deviation in % of the table value (maxRel at x = relAt; rows with y = 0 have no percentage
// and are listed in zeroRows as { x, abs } instead, NaN if all are), the largest |y| (maxAbsY) and the
// x range of the table (xmin, xmax).
export function deviations(rows) {
  let maxAbs = -1;
  let absAt = NaN;
  let relAtAbs = NaN;
  let maxRel = NaN;
  let relAt = NaN;
  const zeroRows = [];
  for (const { x, y, m } of rows) {
    const abs = Math.abs(y - m);
    const rel = y !== 0 ? (100 * abs) / Math.abs(y) : NaN;
    if (y === 0) zeroRows.push({ x, abs });
    if (abs > maxAbs) { maxAbs = abs; absAt = x; relAtAbs = rel; }
    if (Number.isFinite(rel) && !(rel <= maxRel)) { maxRel = rel; relAt = x; }
  }
  const xs = rows.map((r) => r.x);
  return {
    maxAbs, absAt, relAtAbs, maxRel, relAt, zeroRows,
    maxAbsY: Math.max(...rows.map((r) => Math.abs(r.y))),
    xmin: Math.min(...xs),
    xmax: Math.max(...xs),
  };
}

// 'god' (at most 5 %), 'ganske' (at most 15 %) or 'dårlig' for the largest deviation in %.
export function fitVerdict(maxRel) {
  if (!Number.isFinite(maxRel)) return null;
  if (maxRel <= 5) return 'god';
  if (maxRel <= 15) return 'ganske';
  return 'dårlig';
}

// zeros: [{ x, left, right }], the model's zeros (any order) with its value just left and right of
// each. Returns where the model is negative, as [{ from, to }] in order (from null: from -∞, to null:
// to +∞). Zeros where the sign does not change (a touch) do not split a region.
export function negativeRegions(zeros) {
  const neg = (v) => v < 0;
  const flips = zeros.filter((z) => Number.isFinite(z.x) && neg(z.left) !== neg(z.right)).sort((p, q) => p.x - q.x);
  const out = [];
  let from = flips.length && neg(flips[0].left) ? null : undefined;
  for (const z of flips) {
    if (neg(z.right)) from = z.x;
    else if (from !== undefined) { out.push({ from, to: z.x }); from = undefined; }
  }
  if (from !== undefined) out.push({ from, to: null });
  return out;
}
