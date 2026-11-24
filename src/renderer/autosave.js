// Autosave of the GeoGebra construction (via main, atomic write) and restore on startup.
// The run tracker (which objects each form owns) is saved next to it, so reruns after a restore
// still replace their own objects.
import { getBase64, setBase64, getApplet, newConstruction } from './ggb.js';
import * as runTracker from './runTracker.js';
import { askUser } from './dialog.js';

const INTERVAL_MS = 30000;
let lastWritten = null;
let timer = null;
let started = false;

function currentState() {
  return { b64: getBase64(), meta: JSON.stringify(runTracker.serialize()) };
}

export async function writeNow() {
  const { b64, meta } = currentState();
  const key = b64 + '\n' + meta;
  if (key === lastWritten) return;
  await window.hexgebra.autosaveWrite(b64, meta);
  lastWritten = key;
}

// Objects the student can see (the tracker's hidden marker does not count).
function objectCount() {
  return getApplet().getAllObjectNames().filter((n) => n !== runTracker.MARKER).length;
}

function parseMeta(text) {
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

// Loads a saved construction and its tracker state. Returns true if there is something to offer.
// If GeoGebra fails or times out, the construction is emptied and false is returned, so startup
// always continues.
export async function restoreSaved(b64, metaText) {
  try {
    await setBase64(b64);
    runTracker.load(parseMeta(metaText));
    return objectCount() > 0;
  } catch (err) {
    console.error('Autosave restore failed:', err);
    try { newConstruction(); } catch (e) { console.error(e); }
    runTracker.reset();
    return false;
  }
}

// Offers to restore the last saved construction (only if it contains objects), then starts the timer.
// onRestored runs after a restore so the caller can reapply settings.
export async function startAutosave(onRestored) {
  if (await window.hexgebra.isSelftest()) return;
  try {
    const saved = await window.hexgebra.autosaveRead();
    if (saved && saved.b64) {
      if (await restoreSaved(saved.b64, saved.meta)) {
        if (await askUser({ text: 'Vil du hente tilbake det du jobbet med sist?', yes: 'Hent tilbake', no: 'Start tomt' })) {
          if (onRestored) onRestored();
        } else {
          newConstruction();
          runTracker.reset();
        }
      }
    }
  } catch (err) {
    console.error('Autosave restore failed:', err);
  }
  try { const s = currentState(); lastWritten = s.b64 + '\n' + s.meta; } catch { lastWritten = null; }
  started = true;
  timer = setInterval(() => { writeNow().catch((e) => console.error('Autosave failed:', e)); }, INTERVAL_MS);
}

// Called by main when the window closes: one last write, so the last 30 s are not lost.
export async function flushOnClose() {
  if (!started) return;
  clearInterval(timer);
  try { await writeNow(); } catch (e) { console.error('Autosave failed:', e); }
}

// Called after "Ny oppgave": store the empty construction (and the empty tracker) right away.
export async function writeEmpty() {
  if (await window.hexgebra.isSelftest()) return;
  try { lastWritten = null; await writeNow(); } catch (e) { console.error('Autosave failed:', e); }
}
