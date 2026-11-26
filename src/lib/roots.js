// Finding where a function is 0 and where it turns, by sampling it densely and refining. Pure logic:
// fn is any function of x (the renderer passes values read from GeoGebra). GeoGebra's own
// Intersect / Extremum over an interval are numerical searches that can miss answers or return a
// wrong one (tilbakemelding 14: 0,8x³ − 59,5x² + 1200x = 5000 on 0..52 gave only x = 26,14, not
// 5,6, 23,7 and 50,1), so HexGebra finds the answers itself and only lets GeoGebra draw them.

const SAMPLES = 800;
const finite = Number.isFinite;

// x-values from lo to hi (samples + 1 of them).
function grid(lo, hi, samples) {
  const xs = [];
  for (let i = 0; i <= samples; i++) xs.push(lo + ((hi - lo) * i) / samples);
  return xs;
}

// The x in [a, b] where fn changes sign (fn(a) and fn(b) have opposite signs), to full precision.
function bisect(fn, a, b, fa) {
  let lo = a;
  let hi = b;
  let flo = fa;
  for (let i = 0; i < 200 && hi - lo > 1e-13 * Math.max(1, Math.abs(lo)); i++) {
    const m = (lo + hi) / 2;
    const fm = fn(m);
    if (!finite(fm)) break;
    if (fm === 0) return m;
    if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m;
  }
  return (lo + hi) / 2;
}

// The x in [a, b] where g is smallest (g has one minimum there): golden-section search.
function argmin(g, a, b) {
  const r = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  let c = hi - r * (hi - lo);
  let d = lo + r * (hi - lo);
  let gc = g(c);
  let gd = g(d);
  for (let i = 0; i < 200 && hi - lo > 1e-12 * Math.max(1, Math.abs(lo)); i++) {
    if (gc < gd) { hi = d; d = c; gd = gc; c = hi - r * (hi - lo); gc = g(c); } else { lo = c; c = d; gc = gd; d = lo + r * (hi - lo); gd = g(d); }
  }
  return (lo + hi) / 2;
}

// Every x in [lo, hi] where fn(x) = 0: crossings (fn changes sign) and touches (fn reaches 0 without
// changing sign, like x² at 0). Returns the x-values sorted, without duplicates.
export function findRoots(fn, lo, hi, { samples = SAMPLES } = {}) {
  if (!(hi > lo)) return [];
  const xs = grid(lo, hi, samples);
  const ys = xs.map((x) => fn(x));
  const scale = Math.max(1, ...ys.filter(finite).map(Math.abs));
  const roots = [];
  const add = (x) => { if (!roots.some((r) => Math.abs(r - x) <= 1e-9 * Math.max(1, Math.abs(x)))) roots.push(x); };
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i];
    if (!finite(y)) continue;
    if (y === 0) { add(xs[i]); continue; }
    const yn = ys[i + 1];
    if (i + 1 < xs.length && finite(yn) && yn !== 0 && (y < 0) !== (yn < 0)) add(bisect(fn, xs[i], xs[i + 1], y));
    // A touch: |fn| has a local minimum between samples, close to 0.
    const yp = ys[i - 1];
    if (i > 0 && i + 1 < xs.length && finite(yp) && finite(yn) && Math.abs(y) <= Math.abs(yp) && Math.abs(y) <= Math.abs(yn)
      && (y < 0) === (yp < 0) && (y < 0) === (yn < 0)) {
      const x = argmin((t) => Math.abs(fn(t)), xs[i - 1], xs[i + 1]);
      const v = fn(x);
      if (finite(v) && Math.abs(v) <= 1e-9 * scale) add(x);
    }
  }
  return roots.sort((p, q) => p - q);
}

// The turning points of fn strictly inside (lo, hi): { x, y, kind: 'max' | 'min' }, sorted by x.
export function findTurns(fn, lo, hi, { samples = SAMPLES } = {}) {
  if (!(hi > lo)) return [];
  const xs = grid(lo, hi, samples);
  const ys = xs.map((x) => fn(x));
  const turns = [];
  for (let i = 1; i + 1 < xs.length; i++) {
    const [yp, y, yn] = [ys[i - 1], ys[i], ys[i + 1]];
    if (!finite(yp) || !finite(y) || !finite(yn)) continue;
    let kind = null;
    if (y > yp && y >= yn) kind = 'max';
    else if (y < yp && y <= yn) kind = 'min';
    if (!kind) continue;
    const x = argmin(kind === 'max' ? (t) => -fn(t) : (t) => fn(t), xs[i - 1], xs[i + 1]);
    const v = fn(x);
    if (!finite(v) || x <= lo || x >= hi) continue;
    if (turns.some((p) => Math.abs(p.x - x) <= 1e-7 * Math.max(1, Math.abs(x)))) continue;
    turns.push({ x, y: v, kind });
  }
  return turns.sort((p, q) => p.x - q.x);
}
