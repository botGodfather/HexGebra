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
