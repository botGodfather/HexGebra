// Persisted sidebar settings. localStorage can throw (blocked/private), so every access is guarded.
const KEY = 'hexgebra.decimals';

export function getDecimals() {
  try {
    const raw = localStorage.getItem(KEY);
    const n = Number(raw);
    if (raw !== null && Number.isInteger(n) && n >= 0 && n <= 4) return n;
  } catch { /* ignore */ }
  return 2;
}

export function saveDecimals(n) {
  try { localStorage.setItem(KEY, String(n)); } catch { /* ignore */ }
}

// The axis tip in the header ("Tips: Hold inne Shift ..."): shown until the student hides it.
const TIP_KEY = 'hexgebra.axisTipHidden';

export function getTipHidden() {
  try { return localStorage.getItem(TIP_KEY) === '1'; } catch { return false; }
}

export function saveTipHidden(hidden) {
  try { localStorage.setItem(TIP_KEY, hidden ? '1' : '0'); } catch { /* ignore */ }
}
