// Classify extreme values of a function on [a, b] from its turning points
// plus the endpoint values fa = f(a), fb = f(b).

const EPS = 1e-9;

// Kind of a candidate turning point from the values just left and right of it: 'max' when both
// neighbours are lower, 'min' when both are higher, null (flat or inflection) otherwise.
export function turningKind(left, y, right) {
  if (left < y && right < y) return 'max';
  if (left > y && right > y) return 'min';
  return null;
}

// If f is undefined at an end (e.g. an existing function narrower than [a, b]), the largest or
// smallest value is not known to lie at an end, so no end is reported (never a NaN value).
export function classifyExtremes({ turning, a, fa, b, fb }) {
  const tops = turning.filter((t) => t.kind === 'max');
  const bottoms = turning.filter((t) => t.kind === 'min');
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return { tops, bottoms, maxAtEnd: null, minAtEnd: null };

  // Ties report the start end.
  const maxEnd = fa >= fb ? { x: a, y: fa, end: 'start' } : { x: b, y: fb, end: 'slutt' };
  const minEnd = fa <= fb ? { x: a, y: fa, end: 'start' } : { x: b, y: fb, end: 'slutt' };

  const maxAtEnd = turning.every((t) => maxEnd.y > t.y + EPS) ? maxEnd : null;
  const minAtEnd = turning.every((t) => minEnd.y < t.y - EPS) ? minEnd : null;

  return { tops, bottoms, maxAtEnd, minAtEnd };
}
