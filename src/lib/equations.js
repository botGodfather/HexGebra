// Equations for "To ukjente (likningssett)". Pure logic.
import { normalizeExpression } from './format.js';

const ALLOWED = /^[\dxy.+\-*/^()πℯ%\s]*$/;

// Checks equation number n as typed and returns { eq } (normalised: decimal comma, ·, ×, unicode
// minus) or { error } in Norwegian. It must have one "=", something on both sides, and only x, y,
// numbers, operators and parentheses (π, ℯ, % and sqrt are numbers too).
export function parseEquation(text, n) {
  const t = String(text).trim();
  if (!t) return { error: `Skriv inn likning ${n}.` };
  const eq = normalizeExpression(t);
  const sides = eq.split('=');
  if (sides.length !== 2) return { error: `Likning ${n} må ha ett likhetstegn (=).` };
  if (!sides[0].trim() || !sides[1].trim()) return { error: `Likning ${n} må ha noe på begge sider av likhetstegnet.` };
  if (!ALLOWED.test(eq.replace(/=/, '').replace(/sqrt/g, ''))) {
    return { error: `Likning ${n} kan bare inneholde x, y, tall og regnetegn (+ - * / ^ og parenteser).` };
  }
  if (!/[xy]/.test(eq)) return { error: `Likning ${n} må inneholde x eller y.` };
  return { eq };
}

// The first two free labels l_1, l_2, l_3, ... for the two equations.
export function equationLabels(taken) {
  const used = new Set(taken);
  const out = [];
  for (let i = 1; out.length < 2; i++) if (!used.has(`l_${i}`)) out.push(`l_${i}`);
  return out;
}
