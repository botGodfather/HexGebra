// Selftest helper: a fresh construction and a fresh sidebar panel in a detached host, driven like a
// student would: pick a card, fill in fields, click "Gjør det i GeoGebra".
import * as ggb from './ggb.js';
import * as runTracker from './runTracker.js';
import { createPanel } from './panel.js';

let count = 0;

export async function mountPanel({ fresh = true } = {}) {
  await ggb.whenReady();
  if (fresh) {
    ggb.newConstruction();
    ggb.applyDefaults();
    ggb.setRounding(2);
    runTracker.reset();
  }
  const host = document.createElement('div');
  host.className = 'selftest-host';
  // Out of sight and as wide as the sidebar, so it never takes width from GeoGebra (as a flex item
  // of the body it would).
  host.style.cssText = 'position: absolute; left: -2000px; top: 0; width: 380px;';
  document.body.append(host);
  const panel = createPanel(host, { prefix: `st${++count}` });
  const q = (key) => {
    const el = host.querySelector(`[data-field="${key}"]`);
    if (!el) throw new Error(`no field ${key}`);
    return el;
  };
  const t = {
    host,
    panel,
    field: q,
    set(key, v) { t.fill({ [key]: v }); },
    // Fills several fields: t.fill({ fn: 'x^2', a: '0' }). A checkbox takes true or false.
    fill(values) {
      for (const [k, v] of Object.entries(values)) {
        const el = q(k);
        if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
      }
    },
    pick(id) {
      const head = host.querySelector(`[data-question="${id}"] .card-head`);
      if (!head) throw new Error(`no card ${id}`);
      head.click();
      if (panel.selected !== id) throw new Error(`card ${id} not selected`);
    },
    // Clicks the button and waits for the run.
    async click() {
      host.querySelector('[data-action="run"]').click();
      return panel.lastRun;
    },
    // pick + fill + click
    async run(id, values = {}) {
      t.pick(id);
      t.fill(values);
      return t.click();
    },
    question: (id) => panel.question(id),
    // What question id's last run found (env.record).
    result: (id) => panel.result(id),
    sentence: () => host.querySelector('.panel .sentences p')?.textContent || '',
    sentences: () => host.querySelector('.panel .sentences').textContent,
    texts: () => [...host.querySelectorAll('.panel .sentences .sentence p')].map((p) => p.textContent),
    error: () => host.querySelector('.panel .error-line').textContent,
    errorShown: () => !host.querySelector('.panel .error-line').hidden,
    // Focusing a field in the detached host may scroll the page itself: put it back.
    done: () => { host.remove(); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; },
  };
  return t;
}

// The graphics view's box, read from GeoGebra's XML (coordSystem and size of the first view).
export function viewBoxNow() {
  const doc = new DOMParser().parseFromString(ggb.getApplet().getXML(), 'text/xml');
  const view = doc.querySelector('euclidianView');
  const cs = view.querySelector('coordSystem');
  const size = view.querySelector('size');
  const n = (el, k) => Number(el.getAttribute(k));
  return {
    xmin: -n(cs, 'xZero') / n(cs, 'scale'),
    xmax: (n(size, 'width') - n(cs, 'xZero')) / n(cs, 'scale'),
    ymin: -(n(size, 'height') - n(cs, 'yZero')) / n(cs, 'yscale'),
    ymax: n(cs, 'yZero') / n(cs, 'yscale'),
  };
}

export function near(actual, expected, tol, what) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${what}: expected ${expected}, got ${actual}`);
}

// Runs fn with a panel and always removes it.
export async function withPanel(fn, opts) {
  const t = await mountPanel(opts);
  try { await fn(t); } finally { t.done(); }
}
