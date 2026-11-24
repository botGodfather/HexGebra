// GeoGebra command builders. Inputs are already normalised.

export function defineFunction(name, expr, a, b) {
  if (a === undefined || b === undefined) return `${name}(x)=${expr}`;
  return `${name}(x)=Function(${expr}, ${a}, ${b})`;
}

export function pointOnGraph(label, fname, x0) {
  return `${label}=(${x0}, ${fname}(${x0}))`;
}

// The vertical line x = a (question 2 reads the value at a as its intersection with the graph).
export function verticalLine(label, a) {
  return `${label}: x = ${a}`;
}

// The intersection of f with a line, found from the start point (start = "(x, y)"). For a vertical
// line it is exact. GeoGebra's plain Intersect(f, line) of a polynomial f blocks later redefinitions
// of what f depends on (e.g. the regression's list), the form with a start point does not.
export function intersectAt(label, f, line, start) {
  return `${label}=Intersect(${f}, ${line}, ${start})`;
}

export function horizontalLine(label, k) {
  return `${label}: y = ${k}`;
}

export function intersect(f, g, a, b) {
  return `Intersect(${f}, ${g}, ${a}, ${b})`;
}

export function extremum(f, a, b) {
  return `Extremum(${f}, ${a}, ${b})`;
}

export function zoom(xmin, xmax, ymin, ymax) {
  return `ZoomIn(${xmin}, ${ymin}, ${xmax}, ${ymax})`;
}

// View box with 10 % padding around [a, b] and the given y-values.
export function viewBox(a, b, ys) {
  const finite = ys.filter(Number.isFinite);
  let ymin = finite.length ? Math.min(...finite) : -1;
  let ymax = finite.length ? Math.max(...finite) : 1;
  if (ymin === ymax) { ymin -= 1; ymax += 1; }
  const px = (b - a) * 0.1;
  const py = (ymax - ymin) * 0.1;
  return { xmin: a - px, xmax: b + px, ymin: ymin - py, ymax: ymax + py };
}

// start · factor^x for the growth graph. Both are parenthesised, so a negative start stays one term.
export function growthFunction(start, factor) {
  return `(${start})*(${factor})^x`;
}

export function regressionCells(rows) {
  const cells = [];
  rows.forEach(([x, y], i) => {
    cells.push(`A${i + 1}=${x}`, `B${i + 1}=${y}`);
  });
  return cells;
}

// The table of question 11 "Er modellen god?": headers in row 1, then x, the data, the model's
// value (a formula of the x cell) and the deviation data - model, from row 2.
export function modelCheckCells(rows, f) {
  const cells = ['A1="x"', 'B1="Data"', 'C1="Modell"', 'D1="Avvik"'];
  rows.forEach(([x, y], i) => {
    const r = i + 2;
    cells.push(`A${r}=${x}`, `B${r}=${y}`, `C${r}=${f}(A${r})`, `D${r}=B${r}-C${r}`);
  });
  return cells;
}

// A list of points from cell pairs: [['A2', 'B2'], ...].
export function pointList(label, pairs) {
  return `${label}={${pairs.map(([x, y]) => `(${x}, ${y})`).join(', ')}}`;
}

export function regressionList(label, n) {
  const pts = [];
  for (let i = 1; i <= n; i++) pts.push(`(A${i}, B${i})`);
  return `${label}={${pts.join(', ')}}`;
}

export function fit(name, list, model) {
  const body = {
    // FitLine alone gives a line object ("f: y = 2x + 3"), which other forms cannot use as f(x).
    // Polynomial() of it is the same least-squares line, kept as a function.
    'lineær': `Polynomial(FitLine(${list}))`,
    eksponentiell: `FitGrowth(${list})`,
    andregrad: `FitPoly(${list}, 2)`,
    potens: `FitPow(${list})`,
  }[model];
  if (!body) throw new Error(`Ukjent modell: ${model}`);
  return `${name}(x)=${body}`;
}

// View box that shows the point (x, y) and the origin, so both axes are in the picture.
export function pointViewBox(x, y) {
  const span = (p) => {
    const lo = Math.min(0, p);
    const hi = Math.max(0, p);
    const pad = Math.max((hi - lo) * 0.2, 1);
    return [lo - pad, hi + pad];
  };
  const [xmin, xmax] = span(x);
  const [ymin, ymax] = span(y);
  return { xmin, xmax, ymin, ymax };
}
