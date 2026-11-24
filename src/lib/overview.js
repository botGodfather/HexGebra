// Question 12 "Systematisk oversikt (regneark)": the spreadsheet table and its best row. Pure logic.
import { normalizeExpression, ggbNumber } from './format.js';

const LETTER = /[A-Za-zÆØÅæøå_]/;
// The variable x on its own: not inside a name such as exp, max or xx.
const X_VAR = /(?<![A-Za-zÆØÅæøå_\d])x(?![A-Za-zÆØÅæøå_])|(?<=[\d)π])x(?![A-Za-zÆØÅæøå_])/g;

// The formula with every x replaced by the cell ref (e.g. "x*(20-2x)^2" -> "A2*(20-2*A2)^2").
// A product written without a sign ("2x", "x(", "πx", ")x", "x2") gets an explicit *, so the cell
// name never runs into a number or a parenthesis. Decimal commas, · and × are normalised first.
export function substituteX(formula, ref) {
  const s = normalizeExpression(formula);
  return s.replace(X_VAR, (m, offset) => {
    const before = s[offset - 1];
    const after = s[offset + 1];
    const pre = before !== undefined && /[\dπℯ)]/.test(before) ? '*' : '';
    const post = after !== undefined && (/[\d(πℯ]/.test(after) || LETTER.test(after)) ? '*' : '';
    return pre + ref + post;
  });
}

export const ONLY_X = 'Formelen kan bare bruke x som variabel.';

// ONLY_X if the formula has a name other than x, pi and e that is not a function call ("xx", "2xy",
// "a·x": GeoGebra would make a slider a), else null. "exp(x)" and "sqrt(x)" are fine.
export function formulaError(formula) {
  const s = normalizeExpression(formula);
  for (const m of s.matchAll(/[A-Za-zÆØÅæøå_]+/g)) {
    const word = m[0];
    if (word === 'x' || word === 'pi' || word === 'e') continue;
    if (/^\s*\(/.test(s.slice(m.index + word.length))) continue;
    return ONLY_X;
  }
  return null;
}

export function columnLetter(i) {
  return String.fromCharCode(65 + i);
}

// A text cell. A double quote would end GeoGebra's text early, so it becomes a single quote.
export function textCell(cell, text) {
  return `${cell}="${String(text).replace(/"/g, "'")}"`;
}

// Commands for the table: row 1 the headers (text), column A the x values as formulas (A2 = start,
// A3 = A2 + step, ...), the other columns the formulas with x replaced by the row's A cell.
// columns: [{ heading, formula }]. An empty xName is "x".
export function overviewCells({ xName, start, step, n, columns }) {
  const cells = [textCell('A1', xName || 'x')];
  columns.forEach((c, i) => cells.push(textCell(`${columnLetter(i + 1)}1`, c.heading)));
  const s = ggbNumber(step);
  for (let r = 2; r < n + 2; r++) {
    cells.push(r === 2 ? `A2=${ggbNumber(start)}` : `A${r}=A${r - 1}+${step < 0 ? `(${s})` : s}`);
    columns.forEach((c, i) => cells.push(`${columnLetter(i + 1)}${r}=${substituteX(c.formula, `A${r}`)}`));
  }
  return cells;
}

// Indices of the largest ('størst') or smallest ('minst') values; ties (equal up to rounding noise)
// are all returned. Values that are not numbers are skipped.
export function bestRows(values, mode) {
  const sign = mode === 'minst' ? -1 : 1;
  let best = -Infinity;
  for (const v of values) if (Number.isFinite(v) && sign * v > best) best = sign * v;
  if (best === -Infinity) return [];
  const tol = 1e-9 * Math.max(1, Math.abs(best));
  const out = [];
  values.forEach((v, i) => { if (Number.isFinite(v) && Math.abs(sign * v - best) <= tol) out.push(i); });
  return out;
}
