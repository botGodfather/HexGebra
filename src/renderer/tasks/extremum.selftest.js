// Selftest cases for the "Topp-/bunnpunkt" form.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createExtremumForm } from './extremum.js';

async function setup() {
  await ggb.whenReady();
  ggb.newConstruction();
  ggb.setRounding(2);
  runTracker.reset();
  const host = document.createElement('div');
  document.body.append(host);
  const form = createExtremumForm(host, 'ekstrem');
  const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
  return { host, form, set, done: () => host.remove() };
}

const texts = (host) => [...host.querySelectorAll('.sentence p')].map((p) => p.textContent);

registerCases('extremum', [
  {
    name: 'top point',
    async run() {
      const t = await setup();
      try {
        t.set('f', '-0,5x^2 + 12x + 20'); t.set('a', '0'); t.set('b', '24');
        if (!(await t.form.run())) throw new Error('run failed');
        const main = texts(t.host)[0] || '';
        if (!main.startsWith('Toppunktet er (12, 92).')) throw new Error('sentence: ' + main);
      } finally { t.done(); }
    },
  },
  {
    name: 'vertex at interval start is a max, not a min',
    async run() {
      const t = await setup();
      try {
        t.set('f', '-x^2'); t.set('a', '0'); t.set('b', '10');
        if (!(await t.form.run())) throw new Error('run failed');
        const all = texts(t.host);
        if (all.some((s) => s.includes('Bunnpunktet'))) throw new Error('bogus Bunnpunktet: ' + JSON.stringify(all));
        const want = 'Den største verdien i intervallet er f(0) = 0, ved starten av intervallet.';
        if (!all.some((s) => s.includes(want))) throw new Error('sentences: ' + JSON.stringify(all));
      } finally { t.done(); }
    },
  },
  {
    name: 'endpoint max',
    async run() {
      const t = await setup();
      try {
        t.set('f', '2x+1'); t.set('a', '0'); t.set('b', '5');
        if (!(await t.form.run())) throw new Error('run failed');
        const all = texts(t.host);
        const want = 'Den største verdien i intervallet er f(5) = 11, ved slutten av intervallet.';
        if (!all.some((s) => s.includes(want))) throw new Error('sentences: ' + JSON.stringify(all));
      } finally { t.done(); }
    },
  },
]);
