import { loadGeoGebra, getApplet, cmd, valueString, del, newConstruction, setRounding, setMode, getMode, setAxisLabels, setAxesAtEdge } from './ggb.js';
import { registerCases, runAll } from './selftest.js';
import { getDecimals as readDecimals, saveDecimals } from './settings.js';
import { getTasks } from './tasks.js';
import * as runTracker from './runTracker.js';
import { captureGgb } from './screenshot.js';
import { startAutosave, writeEmpty, flushOnClose } from './autosave.js';
import './tasks/graph.js';
import './tasks/graph.selftest.js';
import './tasks/intersection.js';
import './tasks/intersection.selftest.js';
import './tasks/extremum.js';
import './tasks/extremum.selftest.js';
import './tasks/growth.js';
import './tasks/growth.selftest.js';
import './tasks/regression.js';
import './tasks/regression.selftest.js';
import './screenshot.selftest.js';
import './tracker.selftest.js';
import './shell.selftest.js';
import './layout.selftest.js';

export function getDecimals() { return readDecimals(); }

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
  document.querySelectorAll('#task-host .sentences').forEach((el) => el.replaceChildren());
}

decimalSelect.addEventListener('change', () => {
  saveDecimals(Number(decimalSelect.value));
  clearShownSentences();
  ready.then(() => setRounding(getDecimals())).catch(() => {});
});
ready.then(() => setRounding(getDecimals())).catch(() => {});

const taskSelect = document.createElement('select');
taskSelect.id = 'task-picker';
const tasks = getTasks();
for (const t of tasks) taskSelect.add(new Option(t.title, t.id));

const newBtn = document.createElement('button');
newBtn.type = 'button';
newBtn.id = 'new-task';
newBtn.textContent = 'Ny oppgave';
newBtn.addEventListener('click', () => {
  if (!confirm('Vil du starte en ny oppgave? Alt i GeoGebra blir slettet.')) return;
  newConstruction();
  setRounding(getDecimals());
  setAxisLabels('', '');
  setAxesAtEdge(false, false);
  setMode(0); // GeoGebra keeps the last tool across a new construction
  runTracker.reset();
  mountTask();
  writeEmpty();
});

const shotBtn = document.createElement('button');
shotBtn.type = 'button';
shotBtn.id = 'screenshot';
shotBtn.textContent = '📷 Ta skjermbilde';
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
header.append(shotBtn, shotMsg, labelled('Oppgave', taskSelect), labelled('Desimaler', decimalSelect), newBtn);

const taskHost = document.createElement('div');
taskHost.id = 'task-host';

function mountTask() {
  taskHost.replaceChildren();
  const task = getTasks().find((t) => t.id === taskSelect.value);
  if (task) task.mount(taskHost);
}
taskSelect.addEventListener('change', mountTask);

sidebar.append(header, taskHost);
mountTask();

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
window.__hexgebraStartup = startup;
// Main calls this when the window closes, for one last autosave.
window.__hexgebraFlush = flushOnClose;
