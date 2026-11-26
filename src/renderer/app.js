import {
  loadGeoGebra, newConstruction, setRounding, setMode, getMode, setAxisLabels, setAxesAtEdge, applyDefaults,
} from './ggb.js';
import {
  getDecimals, saveDecimals, getTipHidden, saveTipHidden, getSidebarCollapsed, saveSidebarCollapsed,
} from './settings.js';
import * as runTracker from './runTracker.js';
import { captureGgb } from './screenshot.js';
import { createWizard } from './wizard.js';
import { startAutosave, writeEmpty, flushOnClose } from './autosave.js';
import { createPanel } from './panel.js';
import { askUser } from './dialog.js';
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

const AXIS_TIP = 'Tips: Hold inne Shift og dra i en akse for å endre hvor mye av aksen som vises.';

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

function button(id, text, className = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = className;
  b.textContent = text;
  return b;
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

const newBtn = button('new-task', 'Ny oppgave');
newBtn.addEventListener('click', async () => {
  if (!(await askUser({ text: 'Vil du starte en ny oppgave? Alt i GeoGebra blir slettet.', yes: 'Ja, start på nytt', no: 'Avbryt', danger: true }))) return;
  newConstruction();
  applyDefaults();
  setRounding(getDecimals());
  setAxisLabels('', '');
  setAxesAtEdge(false, false);
  setMode(0); // GeoGebra keeps the last tool across a new construction
  runTracker.reset();
  mountPanel();
  writeEmpty();
  wizard.open();
});

const shotBtn = button('screenshot', 'Ta skjermbilde', 'accent-btn');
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

// GeoGebra rescales an axis when it is dragged with Shift held (enableShiftDragZoom in ggb.js). The
// tip is shown until the student hides it with ×; the small "i" button in the header shows it again.
const axisTip = document.createElement('div');
axisTip.className = 'hint axis-tip';
const tipText = document.createElement('span');
tipText.textContent = AXIS_TIP;
const tipClose = button('hide-tip', '×', 'tip-close');
tipClose.title = 'Skjul tipset';
tipClose.setAttribute('aria-label', 'Skjul tipset');
axisTip.append(tipText, tipClose);
const tipOpen = button('show-tip', 'i', 'tip-open');
tipOpen.title = AXIS_TIP;
tipOpen.setAttribute('aria-label', 'Vis tipset om aksene');
function showTip(on) {
  axisTip.hidden = !on;
  tipOpen.hidden = on;
  saveTipHidden(!on);
}
tipClose.addEventListener('click', () => showTip(false));
tipOpen.addEventListener('click', () => showTip(true));
axisTip.hidden = getTipHidden();
tipOpen.hidden = !axisTip.hidden;

const header = document.createElement('div');
header.className = 'header';
const headerRow = document.createElement('div');
headerRow.className = 'header-row';
headerRow.append(shotBtn, labelled('Desimaler', decimalSelect), newBtn, tipOpen);
header.append(headerRow, shotMsg);

const taskHost = document.createElement('div');
taskHost.id = 'task-host';

// "Ny oppgave" empties the fields; the selected question stays.
function mountPanel() {
  const selected = panel ? panel.selected : undefined;
  taskHost.replaceChildren();
  panel = createPanel(taskHost, { prefix: 'hx', selected, onDone: () => wizard.showFinish() });
}

// The header (screenshot, decimals, new task) stays at the top while the sidebar scrolls; the tip
// below it scrolls away.
// The step-by-step wizard (wizard.js) over the same fields: it opens at startup and after
// «Ny oppgave», and from the button above section 1.
const wizard = createWizard({ host: sidebar, getPanel: () => panel, screenshot: captureGgb });
const wizardBtn = document.createElement('button');
wizardBtn.type = 'button';
wizardBtn.id = 'open-wizard';
wizardBtn.className = 'wizard-open';
wizardBtn.textContent = 'Steg for steg: åpne veiviseren';
wizardBtn.addEventListener('click', () => wizard.open());

sidebar.append(header, axisTip, wizardBtn, taskHost);

// The tab on the edge between GeoGebra and the sidebar: it pulls the sidebar in (only «Ta skjermbilde»
// is left, so GeoGebra and its screenshots get bigger) and out again. Remembered between starts.
const sideToggle = document.createElement('button');
sideToggle.type = 'button';
sideToggle.id = 'sidebar-toggle';
function setCollapsed(on) {
  document.body.classList.toggle('sidebar-collapsed', on);
  sideToggle.textContent = on ? '‹' : '›';
  sideToggle.title = on ? 'Vis sidepanelet' : 'Skjul sidepanelet (bare «Ta skjermbilde» blir igjen)';
  sideToggle.setAttribute('aria-label', sideToggle.title);
  sideToggle.setAttribute('aria-expanded', String(!on));
  saveSidebarCollapsed(on);
}
sideToggle.addEventListener('click', () => setCollapsed(!document.body.classList.contains('sidebar-collapsed')));
document.body.append(sideToggle);
setCollapsed(getSidebarCollapsed());
mountPanel();

// Startup ends with the Flytt (Move) tool active: a restored construction or GeoGebra's own default
// could leave another tool (e.g. Linje) selected.
const startup = ready
  .then(() => startAutosave(() => setRounding(getDecimals())))
  .then(() => { applyDefaults(); setMode(0); window.__hexgebraStartupMode = getMode(); })
  .catch((err) => console.error('Startup failed:', err));

// The wizard opens once GeoGebra is ready (not in a selftest, which drives the sidebar itself).
startup.then(() => window.hexgebra.isSelftest()).then((on) => { if (!on) wizard.open(); }).catch((err) => console.error(err));

// The selftests are only loaded when the app runs with --selftest; main waits for __hexgebraSelftest.
// A selftest module that fails to load is reported as a failed run instead of a 90 s timeout.
window.hexgebra.isSelftest().then(async (on) => {
  if (!on) return;
  try {
    window.__hexgebraSelftest = (await import('./selftests.js')).runAll;
  } catch (err) {
    console.error(err);
    window.__hexgebraSelftest = async () => ({ passed: 0, failed: 1, error: 'selftests failed to load: ' + String(err) });
  }
}).catch((err) => console.error(err));

// The sidebar's panel (the selftests drive it like a student would).
window.__hexgebraPanel = () => panel;
window.__hexgebraWizard = wizard;
window.__hexgebraStartup = startup;
// Main calls this when the window closes, for one last autosave.
window.__hexgebraFlush = flushOnClose;
