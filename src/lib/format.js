// Norwegian number and input formatting. Pure logic, no DOM or Electron.

const FUNCTION_BASE_NAMES = ['f', 'g', 'h', 'p', 'q', 'r', 's', 't'];

// Format a number with a decimal comma, rounded half away from zero to
// `decimals` places, trailing zeros stripped, no thousands separator, and
// never "-0". The toPrecision(15) step removes binary-float noise so that
// e.g. 1.005 * 100 (= 100.49999999999999) rounds as a human would expect.
export function formatNumber(n, decimals) {
  if (!Number.isFinite(n)) return String(n);
  const d = Math.max(0, Math.floor(decimals));
  const scale = 10 ** d;
  const k = Math.round(Number((Math.abs(n) * scale).toPrecision(15)));
  if (k === 0) return '0';
  const intPart = Math.floor(k / scale);
  const frac = d > 0 ? String(k % scale).padStart(d, '0').replace(/0+$/, '') : '';
  const sign = n < 0 ? '-' : '';
  return sign + String(intPart) + (frac ? ',' + frac : '');
}

// Parse user input in Norwegian or English notation. Returns NaN if invalid.
export function parseNumber(s) {
  const cleaned = String(s)
    .replace(/−/g, '-')
    .replace(/\s+/g, '');
  if (cleaned === '') return NaN;
  if ((cleaned.match(/,/g) || []).length > 1) return NaN;
  const withDot = cleaned.replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(withDot)) return NaN;
  return Number(withDot);
}

// Clean pasted or typed function input before it is sent to GeoGebra:
// unicode minus, middle dot and multiplication sign become ASCII operators,
// and a decimal comma between two digits becomes a point. Other commas
// (argument separators, spaced commas) are left alone; "²" is kept as is.
export function normalizeExpression(s) {
  return String(s)
    .trim()
    .replace(/−/g, '-')
    .replace(/[·×]/g, '*')
    .replace(/(?<=\d),(?=\d)/g, '.');
}

// Convert a GeoGebra value string to Norwegian display: each decimal literal
// is re-rounded to `decimals` places with a decimal comma, and `*` becomes " · ".
// Digits inside names (e.g. f_1) are untouched because only literals that are
// not preceded by a letter, underscore, digit or dot are matched.
export function formatExpression(s, decimals) {
  return String(s)
    .replace(/(?<![A-Za-z_\d.])\d+\.\d+/g, (lit) => formatNumber(Number(lit), decimals))
    .replace(/\s*\*\s*/g, ' · ');
}

// Next unused default function name: f, g, h, p, q, r, s, t, then f_1, g_1, ...
export function nextFunctionName(existing) {
  const taken = new Set(existing);
  for (let n = 0; ; n++) {
    for (const base of FUNCTION_BASE_NAMES) {
      const name = n === 0 ? base : `${base}_${n}`;
      if (!taken.has(name)) return name;
    }
  }
}
