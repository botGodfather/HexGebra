// A typed function made readable, for the wizard's "Stemmer dette med oppgaven?": 4x^3-100x^2+600x
// becomes 4x³ − 100x² + 600x, with its terms one by one. Pure logic; display only (GeoGebra still
// gets what was typed).

const SUPER = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', x: 'ˣ' };

// One term (no sign in front) made readable: powers as superscripts, * as ·, decimal comma.
function prettyTerm(t) {
  return t
    .replace(/\s+/g, '')
    .replace(/\*\*/g, '^')
    .replace(/\^\(?(-?(?:\d+|x))\)?/g, (m, e) => [...e].map((c) => SUPER[c]).join(''))
    .replace(/\*/g, ' · ')
    .replace(/(\d)\.(\d)/g, '$1,$2')
    .replace(/sqrt/g, '√');
}

// Splits text at + and − on the top level (not inside parentheses, not the sign of an exponent such
// as e^-x or 2.5E-3). Returns [{ sign: '+' | '−', text }], the first with the sign it was written
// with ('+' if none).
export function terms(text) {
  const s = String(text).trim().replace(/−/g, '-');
  const out = [];
  let depth = 0;
  let cur = '';
  let sign = '+';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    if (c === ')') depth--;
    const prev = s.slice(0, i).replace(/\s+$/, '').slice(-1);
    const isSign = (c === '+' || c === '-') && depth === 0 && !/[\^*/(eE]/.test(prev);
    if (isSign) {
      if (cur.trim()) out.push({ sign, text: cur.trim() });
      else if (out.length === 0 && c === '-') { sign = sign === '-' ? '+' : '-'; continue; }
      sign = c === '-' ? '-' : '+';
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) out.push({ sign, text: cur.trim() });
  return out.map((t) => ({ sign: t.sign === '-' ? '−' : '+', text: prettyTerm(t.text) }));
}

// The whole function as it would be written in the task: "4x³ − 100x² + 600x".
export function prettyFunction(text) {
  return terms(text).map((t, i) => (i === 0 ? (t.sign === '−' ? `−${t.text}` : t.text) : `${t.sign} ${t.text}`)).join(' ');
}
