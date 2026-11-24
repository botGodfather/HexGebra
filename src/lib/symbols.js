// Symbol buttons under the math fields: what each inserts, and the insertion itself. Pure logic.
// `before` goes in front of the cursor, `after` (if any) behind it, so the cursor ends up between
// them (inside sqrt( ) and the first ( ) of a fraction). A selection is wrapped, or replaced.
export const SYMBOLS = [
  { label: 'π', before: 'π', title: 'pi (π)' },
  { label: 'x²', before: '^2', title: 'i andre' },
  { label: 'x³', before: '^3', title: 'i tredje' },
  { label: '^', before: '^', title: 'opphøyd i' },
  { label: '√', before: 'sqrt(', after: ')', title: 'kvadratrot' },
  { label: '·', before: '*', title: 'gange' },
  { label: 'brøk', before: '(', after: ')/()', title: 'brøk' },
  // GeoGebra 5.4 reads ℯ (U+212F) as Euler's number, in expressions and in commands.
  { label: 'e', before: 'ℯ', title: 'eulertallet e' },
  { label: '≤', before: '≤', title: 'mindre enn eller lik' },
  { label: '≥', before: '≥', title: 'større enn eller lik' },
  // GeoGebra 5.4 reads 5% as 5/100.
  { label: '%', before: '%', title: 'prosent (delt på 100)' },
];

// Inserts symbol into { value, start, end } (the field's text and selection) and returns the new
// text and selection. A wrapping symbol (with `after`) keeps the selected text inside it, selected.
export function insertSymbol({ value, start, end }, symbol) {
  const v = String(value);
  const clamp = (n, d) => (Number.isInteger(n) ? Math.min(Math.max(n, 0), v.length) : d);
  const s = clamp(start, v.length);
  const e = Math.max(s, clamp(end, s));
  const selected = v.slice(s, e);
  if (symbol.after !== undefined) {
    const out = v.slice(0, s) + symbol.before + selected + symbol.after + v.slice(e);
    const at = s + symbol.before.length;
    return { value: out, start: at, end: at + selected.length };
  }
  const out = v.slice(0, s) + symbol.before + v.slice(e);
  const at = s + symbol.before.length;
  return { value: out, start: at, end: at };
}
