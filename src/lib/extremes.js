// Classify extreme values of a function on [a, b] from its turning points
// plus the endpoint values fa = f(a), fb = f(b).

const EPS = 1e-9;

export function classifyExtremes({ turning, a, fa, b, fb }) {
  const tops = turning.filter((t) => t.kind === 'max');
  const bottoms = turning.filter((t) => t.kind === 'min');

  // Ties report the start end.
  const maxEnd = fa >= fb ? { x: a, y: fa, end: 'start' } : { x: b, y: fb, end: 'slutt' };
  const minEnd = fa <= fb ? { x: a, y: fa, end: 'start' } : { x: b, y: fb, end: 'slutt' };

  const maxAtEnd = turning.every((t) => maxEnd.y > t.y + EPS) ? maxEnd : null;
  const minAtEnd = turning.every((t) => minEnd.y < t.y - EPS) ? minEnd : null;

  return { tops, bottoms, maxAtEnd, minAtEnd };
}
