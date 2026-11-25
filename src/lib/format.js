// Norwegian number and input formatting. Pure logic, no DOM or Electron.
import { GGB_COMMAND_NAMES } from './ggbCommands.js';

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

// A value the student typed (or an exact value such as a growth factor), echoed without rounding:
// up to 10 decimals, trailing zeros stripped. Never use this for computed results.
export function formatExact(n) {
  return formatNumber(n, 10);
}

// A typed number expression (e.g. "π/2", "2*pi", "1/3") as it is echoed in a sentence: trimmed,
// unicode minus and typed pi normalised, * and × shown as ·. A decimal comma stays as typed.
export function echoExpression(text) {
  return String(text)
    .trim()
    .replace(/−/g, '-')
    .replace(/\s*[*×·]\s*/g, '·')
    .replace(TYPED_PI, 'π');
}

// A value the student typed, for a sentence: a string (the echo of a typed expression) as it is, a
// number exactly (formatExact).
export function echoValue(v) {
  return typeof v === 'string' ? v : formatExact(v);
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

// A typed "pi" on its own (or right before x, as in "2pix") is π. Inside a longer name it is left alone.
const TYPED_PI = /(?<![A-Za-zÆØÅæøå_])pi(?=x(?![A-Za-zÆØÅæøå_\d])|(?![A-Za-zÆØÅæøå_\d]))/gi;

// Clean pasted or typed function input before it is sent to GeoGebra:
// unicode minus, middle dot and multiplication sign become ASCII operators,
// a decimal comma between two digits becomes a point, and a typed pi becomes π. Other commas
// (argument separators, spaced commas) are left alone; "²", π, ℯ, ≤, ≥ and % are kept as they are
// (GeoGebra 5.4 reads π and ℯ as the exact constants and % as /100).
export function normalizeExpression(s) {
  return String(s)
    .trim()
    .replace(/−/g, '-')
    .replace(/[·×]/g, '*')
    .replace(/(?<=\d),(?=\d)/g, '.')
    .replace(TYPED_PI, 'π');
}

// True if text is a plain number expression GeoGebra may evaluate for a number field: digits, operators,
// parentheses, π, ℯ, %, √ and the words sqrt and pi. No variables, comparisons or commands, so the
// result is always a number (never e.g. 3≤4 = true = 1).
export function isNumberExpression(text) {
  const t = String(text).trim();
  if (!t || !/\d|π|pi/i.test(t)) return false;
  return /^[\d.,+\-−*·×/^()πℯ%√²³\s]*$/.test(t.replace(/sqrt|pi/gi, ''));
}

// True if text uses the variable x on its own ("x", "2x", "3x^2", "sin(x)"), not only inside a name
// such as "exp" or "max". A digit or ")" right before x is a product (2x), so only letters are excluded.
export function hasVariableX(text) {
  return /(?<![A-Za-zÆØÅæøå_])x(?![A-Za-zÆØÅæøå_])/.test(String(text));
}

export const DOMAIN_ONE_EMPTY = 'Fyll ut både «fra x =» og «til x =», eller la begge stå tomme.';
export const DOMAIN_ORDER = 'Sjekk at «fra x =» er mindre enn «til x =», og at begge er tall.';
// The range used for the view and for interval questions when the task gives no start and end.
export const DEFAULT_RANGE = { lo: 0, hi: 10 };
// Without a range from the task, questions that look for answers (3, 5, 8) look this far: 0 to 10
// first, then the rest of SEARCH_RANGE (see searchOutside in tasks/shared.js).
export const SEARCH_RANGE = { lo: -1000, hi: 1000 };

// The function's domain from the "fra x =" / "til x =" texts. Both empty: no restriction (a, b
// undefined) and the default range 0 to 10 for the view and interval questions.
export function parseDomain(aText, bText, read = parseNumber) {
  const ea = String(aText).trim() === '';
  const eb = String(bText).trim() === '';
  if (ea && eb) return { a: undefined, b: undefined, lo: DEFAULT_RANGE.lo, hi: DEFAULT_RANGE.hi, isDefault: true };
  if (ea || eb) return { error: DOMAIN_ONE_EMPTY };
  const a = read(aText);
  const b = read(bText);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) return { error: DOMAIN_ORDER };
  return { a, b, lo: a, hi: b, isDefault: false };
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

// Base of a growth term (the b in a·b^x): d decimals, unless that shows exactly 1, which would hide
// the growth. Then at least 4 decimals, more if needed, until the base differs from 1.
export function formatGrowthBase(b, d) {
  let s = formatNumber(b, d);
  if (s !== '1' || b === 1) return s;
  for (let k = Math.max(d, 4); k <= 10; k++) {
    s = formatNumber(b, k);
    if (s !== '1') return s;
  }
  return s;
}

// GeoGebra's value string of a fitted model -> Norwegian display. A fitted line ("f: y = 2x + 3") is
// shown as "f(x) = 2x + 3". Literals are rounded to d decimals (the growth base keeps enough decimals
// to differ from 1), and terms that round to zero are dropped ("0x² + 2x + 1" -> "2x + 1").
// Read the value string at full precision, so the rounding here is the only rounding.
export function displayExpression(shown, d) {
  let s = String(shown).trim().replace(/^(\w+):\s*y\s*=\s*/, '$1(x) = ');
  s = s.replace(/(?<![A-Za-z_\d.])\d+(?:\.\d+)?(?=\^x)/g, (lit) => formatGrowthBase(Number(lit), d));
  // A coefficient below 1 keeps at least 3 significant digits: 0.009657 is 0,00966, not 0,01 (which
  // would be a different model). Written with a decimal comma, so formatExpression leaves it alone.
  // In a sum (a polynomial) a term that rounds to 0 is fitting noise and is dropped below instead;
  // a model of one term (a · xᵇ, a · bˣ) never loses its coefficient.
  const single = !/=.*\S\s+[+-]\s/.test(s);
  s = s.replace(/(?<![A-Za-z_\d.,])\d+\.\d+/g, (lit) => {
    const v = Number(lit);
    if (v === 0 || Math.abs(v) >= 1) return lit;
    if (!single && formatNumber(v, d) === '0') return lit;
    return formatNumber(v, Math.max(d, 2 - Math.floor(Math.log10(Math.abs(v)))));
  });
  s = formatExpression(s, d);
  // A coefficient that rounds to 1 is not written: "1x²" -> "x²", "-1x" -> "-x".
  s = s.replace(/(?<![\d,.])1(?=x)/g, '');
  // Leading zero term: "= 0x² + 2x" -> "= 2x", "= -0x² - 2x" -> "= -2x".
  s = s.replace(/(=\s*)-?0x(?:²|\^2)?\s*([+-])\s*/, (m, eq, sign) => eq + (sign === '-' ? '-' : ''));
  s = s.replace(/ [+-] 0x(?:²|\^2)?(?![\d^²,])/g, '');
  return s.replace(/ [+-] 0$/, '');
}

// Strip a typed "f(x) =" or "y =" in front of a function expression.
// The name in a typed "K(x) =" in front of a function expression ("K"), or '' (none, or "y =").
export function functionPrefixName(s) {
  const m = String(s).trim().match(/^([A-Za-z]\w*)\s*\(\s*x\s*\)\s*=/);
  return m ? m[1] : '';
}

export function stripFunctionPrefix(s) {
  return String(s).trim().replace(/^(?:[A-Za-z]\w*\s*\(\s*x\s*\)|[yY])\s*=\s*/, '');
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

// Parse a pasted table into [x, y] rows (see parsePastedTableDetailed).
export function parsePastedTable(text, read = parseNumber) {
  return parsePastedTableDetailed(text, read).rows;
}

// Parse a pasted table into { rows: [x, y][], skipped: line numbers }. Accepts one pair per line (separated by tab, semicolon or
// spaces; decimal comma allowed), or the exam-PDF form with all x values on one line and all y
// values on the next. Leading header words (e.g. "År", "x", "Antall") are skipped. In row mode,
// `skipped` lists the (1-based) lines that are not a number pair, apart from header lines before
// the first pair. `read` turns one cell into a number (NaN if it is not one).
export function parsePastedTableDetailed(text, read = parseNumber) {
  const lines = String(text)
    .split(/\r?\n/)
    .map((l, i) => Object.assign(l.trim().split(/[;\t]+|\s+/).filter((t) => t !== ''), { lineNo: i + 1 }))
    .filter((t) => t.length > 0);
  const isNum = (t) => Number.isFinite(read(t));

  if (lines.length === 2) {
    const heads = lines.map((t) => !isNum(t[0]));
    const [xs, ys] = lines.map((t, i) => (heads[i] ? t.slice(1) : t));
    const bothHeaded = heads[0] && heads[1];
    if (xs.length === ys.length && xs.length >= 1 && (bothHeaded || xs.length >= 3) && xs.every(isNum) && ys.every(isNum)) {
      return { rows: xs.map((x, i) => [read(x), read(ys[i])]), skipped: [] };
    }
  }

  const rows = [];
  const skipped = [];
  for (const t of lines) {
    if (t.length === 2 && t.every(isNum)) rows.push([read(t[0]), read(t[1])]);
    else if (rows.length > 0 || t.some(isNum)) skipped.push(t.lineNo);
  }
  return { rows, skipped };
}

// A number with exactly `decimals` places (trailing zeros kept) and a decimal comma, e.g. R² 0,9980.
export function formatFixed(n, decimals) {
  const s = formatNumber(n, decimals);
  if (decimals <= 0 || !Number.isFinite(n)) return s;
  const [int, frac = ''] = s.split(',');
  return `${int},${frac.padEnd(decimals, '0')}`;
}

export const INVALID_NAME = 'Ugyldig navn. Bruk f.eks. K eller K_1.';
const NAME_PATTERN = /^[A-Za-zÆØÅæøå][A-Za-z0-9ÆØÅæøå_]*$/;
// x, y, z are variables, e and i constants, pi is π. Built-in functions are not commands but can
// not be redefined either.
const RESERVED = new Set(['x', 'y', 'z', 'e', 'i', 'pi']);
const BUILT_IN = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'sqrt', 'cbrt', 'nroot', 'abs', 'sgn', 'sign', 'ln', 'log', 'lg',
  'ld', 'exp', 'floor', 'ceil', 'round', 'random', 'gamma', 'beta', 'erf', 'arg', 'real', 'imaginary', 'conjugate',
  'fractionalpart', 'psi', 'zeta'];
const FORBIDDEN = new Set([...GGB_COMMAND_NAMES, ...BUILT_IN, 'xAxis', 'yAxis', 'zAxis'].map((n) => n.toLowerCase()));
// A1, B2, AA10: GeoGebra reads these as spreadsheet cells.
const CELL_NAME = /^[A-Za-z]{1,3}[0-9]+$/;
// liste1, liste_1: the labels the regression question gives its list.
const LIST_NAME = /^liste_?[0-9]+$/i;

// A name the student typed for a new function. Returns null if it can be used, else the error text.
// GeoGebra command names are compared without case (GeoGebra reads commands case-insensitively).
export function validateFunctionName(name) {
  const n = String(name);
  if (!NAME_PATTERN.test(n)) return INVALID_NAME;
  if (RESERVED.has(n) || n.toLowerCase() === 'pi') return INVALID_NAME;
  if (FORBIDDEN.has(n.toLowerCase())) return INVALID_NAME;
  if (CELL_NAME.test(n) || LIST_NAME.test(n)) return INVALID_NAME;
  return null;
}

// A number as a GeoGebra literal: full precision, never in exponent notation (1e-7 is not read as a number).
export function ggbNumber(n) {
  const s = String(n);
  if (!/e/i.test(s)) return s;
  return n.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
}
