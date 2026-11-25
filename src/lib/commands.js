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

// How far from 0 data may start and still have the axis pulled into the view, in data spans: x 1..6
// starts at 0, the years 2010..2020 do not. y reaches further (y 200..300 starts at 0), so the
// model is seen growing from the x-axis; y 1000..1050 stays a close-up.
const X_REACH = 1.5;
const Y_REACH = 2;
const MODEL_SAMPLES = 60;

// [lo, hi] widened to 0 when 0 is within reach spans of it.
function towardZero(lo, hi, reach) {
  const span = hi - lo;
  if (lo > 0 && lo <= reach * span) return [0, hi];
  if (hi < 0 && -hi <= reach * span) return [lo, 0];
  return [lo, hi];
}

// The view for a regression model: every data point with room around it, the axes in the picture
// where 0 is near the data (otherwise the axis is drawn at the edge, see edgeX/edgeY), and the model
// drawn across the whole view. modelAt(x) gives the model's value; values far outside the data
// (more than half a data span beyond it, e.g. a power model at x = 0) do not stretch the view.
// Returns { xmin, xmax, ymin, ymax, edgeX, edgeY } (edgeX: the x-axis is outside the view).
export function modelViewBox(rows, modelAt) {
  const xs = rows.map((r) => r[0]);
  const ys = rows.map((r) => r[1]);
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  if (x0 === x1) { x0 -= 1; x1 += 1; }
  [x0, x1] = towardZero(x0, x1, X_REACH);
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const band = (y1 - y0) / 2;
  const lowest = y0 - band;
  const highest = y1 + band;
  const all = [...ys];
  for (let i = 0; i <= MODEL_SAMPLES; i++) {
    const y = modelAt(x0 + ((x1 - x0) * i) / MODEL_SAMPLES);
    if (Number.isFinite(y) && y >= lowest && y <= highest) all.push(y);
  }
  [y0, y1] = towardZero(Math.min(...all), Math.max(...all), Y_REACH);
  const v = viewBox(x0, x1, [y0, y1]);
  return { ...v, edgeX: v.ymin > 0 || v.ymax < 0, edgeY: v.xmin > 0 || v.xmax < 0 };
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
