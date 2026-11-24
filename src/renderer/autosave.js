// Autosave of the GeoGebra construction (via main, atomic write) and restore on startup.
import { getBase64, setBase64, getApplet, newConstruction } from './ggb.js';

const INTERVAL_MS = 30000;
let lastWritten = null;
let timer = null;

export async function writeNow() {
  const b64 = getBase64();
  if (b64 === lastWritten) return;
  await window.hexgebra.autosaveWrite(b64);
  lastWritten = b64;
}

function objectCount() { return getApplet().getAllObjectNames().length; }

// Offers to restore the last saved construction (only if it contains objects), then starts the timer.
// onRestored runs after a restore so the caller can reapply settings.
export async function startAutosave(onRestored) {
  if (await window.hexgebra.isSelftest()) return;
  try {
    const saved = await window.hexgebra.autosaveRead();
    if (saved) {
      await setBase64(saved);
      if (objectCount() > 0) {
        if (confirm('Vil du hente tilbake det du jobbet med sist?')) {
          if (onRestored) onRestored();
        } else {
          newConstruction();
        }
      }
    }
  } catch (err) {
    console.error('Autosave restore failed:', err);
  }
  lastWritten = getBase64();
  timer = setInterval(() => { writeNow().catch((e) => console.error('Autosave failed:', e)); }, INTERVAL_MS);
}

// Called after "Ny oppgave": store the empty construction right away.
export async function writeEmpty() {
  if (await window.hexgebra.isSelftest()) return;
  try { lastWritten = null; await writeNow(); } catch (e) { console.error('Autosave failed:', e); }
}
