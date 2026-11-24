import { loadGeoGebra, getApplet, cmd, valueString, del, newConstruction, setRounding, setMode, getMode, setAxisLabels, setAxesAtEdge } from './ggb.js';
import { registerCases, runAll } from './selftest.js';
import { getDecimals as readDecimals, saveDecimals } from './settings.js';
import * as runTracker from './runTracker.js';
import { captureGgb } from './screenshot.js';
import { startAutosave, writeEmpty, flushOnClose } from './autosave.js';
import { createPanel } from './panel.js';
import { askUser } from './dialog.js';
import './dialog.selftest.js';
// Questions 1-14 (each registers itself with its number).
import './tasks/graph.js';
import './tasks/inequality.js';
import './tasks/extremum.js';
import './tasks/rate.js';
import './tasks/intersection.js';
import './tasks/twoPoints.js';
import './tasks/regression.js';
import './tasks/modelCheck.js';
import './tasks/overview.js';
import './tasks/growth.js';
import './tasks/equations.js';
import './tasks/graph.selftest.js';
import './tasks/inequality.selftest.js';
import './tasks/twoPoints.selftest.js';
import './tasks/modelCheck.selftest.js';
import './tasks/overview.selftest.js';
import './tasks/extremum.selftest.js';
import './tasks/rate.selftest.js';
import './tasks/intersection.selftest.js';
import './tasks/regression.selftest.js';
import './tasks/growth.selftest.js';
import './tasks/equations.selftest.js';
import './panel.selftest.js';
import './screenshot.selftest.js';
import './tracker.selftest.js';
import './shell.selftest.js';
import './layout.selftest.js';

export function getDecimals() { return readDecimals(); }

export const AXIS_TIP = 'Tips: Hold inne Shift og dra i en akse for å endre hvor mye av aksen som vises.';

const ready = loadGeoGebra(document.getElementById('ggb'));
ready.catch((err) => console.error('GeoGebra load failed:', err));

function labelled(text, control) {
  const wrap = document.createElement('label');
  wrap.className = 'row';
  const span = document.createElement('span');
  span.textContent = text;
  wrap.append(span, control);
  return wrap;
}

const sidebar = document.getElementById('sidebar');

const decimalSelect = document.createElement('select');
decimalSelect.id = 'decimals';
for (let n = 0; n <= 4; n++) decimalSelect.add(new Option(String(n), String(n)));
decimalSelect.value = String(getDecimals());
// Sentences already shown were rounded with the old setting and would disagree with GeoGebra.
function clearShownSentences() {
  if (panel) panel.clearSentences();
  document.querySelectorAll('#task-host .sentences').forEach((el) => el.replaceChildren());
}

decimalSelect.addEventListener('change', () => {
  saveDecimals(Number(decimalSelect.value));
  clearShownSentences();
  ready.then(() => setRounding(getDecimals())).catch(() => {});
});
ready.then(() => setRounding(getDecimals())).catch(() => {});

let panel = null;

const newBtn = document.createElement('button');
newBtn.type = 'button';
newBtn.id = 'new-task';
newBtn.textContent = 'Ny oppgave';
newBtn.addEventListener('click', async () => {
  if (!(await askUser({ text: 'Vil du starte en ny oppgave? Alt i GeoGebra blir slettet.', yes: 'Ja, start på nytt', no: 'Avbryt', danger: true }))) return;
  newConstruction();
  setRounding(getDecimals());
  setAxisLabels('', '');
  setAxesAtEdge(false, false);
  setMode(0); // GeoGebra keeps the last tool across a new construction
  runTracker.reset();
  mountPanel();
  writeEmpty();
});

const shotBtn = document.createElement('button');
shotBtn.type = 'button';
shotBtn.id = 'screenshot';
shotBtn.className = 'accent-btn';
shotBtn.textContent = 'Ta skjermbilde';
const shotMsg = document.createElement('div');
shotMsg.className = 'shot-msg';
let shotTimer = null;
shotBtn.addEventListener('click', async () => {
  clearTimeout(shotTimer);
  try {
    await captureGgb();
    shotMsg.textContent = 'Kopiert! Lim inn i Word med Ctrl+V';
    shotMsg.classList.remove('error-line');
  } catch (err) {
    console.error(err);
    shotMsg.textContent = 'Kunne ikke ta skjermbilde.';
    shotMsg.classList.add('error-line');
  }
  shotTimer = setTimeout(() => { shotMsg.textContent = ''; }, 4000);
});

const header = document.createElement('div');
header.className = 'header';
const headerRow = document.createElement('div');
headerRow.className = 'header-row';
headerRow.append(shotBtn, labelled('Desimaler', decimalSelect), newBtn);
// GeoGebra rescales an axis when it is dragged with Shift held (enableShiftDragZoom in ggb.js).
const axisTip = document.createElement('div');
axisTip.className = 'hint axis-tip';
axisTip.textContent = AXIS_TIP;
header.append(headerRow, axisTip, shotMsg);

const taskHost = document.createElement('div');
taskHost.id = 'task-host';

// "Ny oppgave" empties the fields; the selected question stays.
function mountPanel() {
  const selected = panel ? panel.selected : undefined;
  taskHost.replaceChildren();
  panel = createPanel(taskHost, { prefix: 'hx', selected });
}

sidebar.append(header, taskHost);
mountPanel();

// Startup ends with the Flytt (Move) tool active: a restored construction or GeoGebra's own default
// could leave another tool (e.g. Linje) selected.
const startup = ready
  .then(() => startAutosave(() => setRounding(getDecimals())))
  .then(() => { setMode(0); window.__hexgebraStartupMode = getMode(); })
  .catch((err) => console.error('Startup failed:', err));

registerCases('core', [
  {
    name: 'GGB_READY',
    async run() {
      await ready;
      const v = getApplet().getVersion();
      if (typeof v !== 'string' || !v) throw new Error('getVersion() is not a string');
    },
  },
  {
    name: 'decimals sync',
    async run() {
      await ready;
      const old = decimalSelect.value;
      try {
        decimalSelect.value = '3';
        decimalSelect.dispatchEvent(new Event('change'));
        await ready;
        if (!cmd('hexDecTest=1/3')) throw new Error('cmd failed');
        const s = valueString('hexDecTest');
        if (!s.endsWith('0.333')) throw new Error('expected 0.333 at end, got: ' + s);
        // M2: the sentences already shown were rounded with the old setting, so they are cleared.
        const box = taskHost.querySelector('.sentences');
        if (!box) throw new Error('no sentence box in the task host');
        box.append(document.createElement('div'));
        decimalSelect.value = '1';
        decimalSelect.dispatchEvent(new Event('change'));
        if (box.childElementCount !== 0) throw new Error('old sentences still shown after changing decimals');
      } finally {
        try { del('hexDecTest'); } catch { /* ignore */ }
        decimalSelect.value = old;
        decimalSelect.dispatchEvent(new Event('change'));
      }
    },
  },
]);

window.__hexgebraSelftest = runAll;
// The sidebar's panel (the selftests drive it like a student would).
window.__hexgebraPanel = () => panel;
window.__hexgebraStartup = startup;
// Main calls this when the window closes, for one last autosave.
window.__hexgebraFlush = flushOnClose;
