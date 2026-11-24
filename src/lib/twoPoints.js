// Question 9 "Funksjon fra to punkter": the linear and the exponential function through two points.
// Pure logic.

export const SAME_X = 'De to punktene må ha forskjellige x-verdier.';
export const EXP_POSITIVE = 'Eksponentiell modell krever at begge y-verdiene er større enn 0.';

// y = ax + b through (x1, y1) and (x2, y2): { a, b }, or { error } in Norwegian.
export function linearFromPoints(x1, y1, x2, y2) {
  if (x1 === x2) return { error: SAME_X };
  const a = (y2 - y1) / (x2 - x1);
  return { a, b: y1 - a * x1 };
}

// y = a · b^x through (x1, y1) and (x2, y2) (both y > 0): { a, b }, or { error } in Norwegian.
export function exponentialFromPoints(x1, y1, x2, y2) {
  if (x1 === x2) return { error: SAME_X };
  if (!(y1 > 0 && y2 > 0)) return { error: EXP_POSITIVE };
  const b = (y2 / y1) ** (1 / (x2 - x1));
  return { a: y1 / b ** x1, b };
}
