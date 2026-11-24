// Selftest cases for the "Vekstfaktor / prosent" form.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { createGrowthForm } from './growth.js';

registerCases('growth', [
  {
    name: 'growth value after',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      ggb.setRounding(2);
      runTracker.reset();
      const host = document.createElement('div');
      document.body.append(host);
      try {
        const form = createGrowthForm(host, 'vekst');
        const set = (key, v) => { host.querySelector(`[data-field="${key}"]`).value = v; };
        set('start', '300'); set('factor', '1,04'); set('n', '5');
        if (!(await form.runValue())) throw new Error('run failed');
        const text = host.querySelector('[data-section="value"] .sentences').textContent;
        if (!text.includes('Etter 5 perioder er verdien 300 · 1,04^5 = 365.')) throw new Error('sentence: ' + text);
      } finally { host.remove(); }
    },
  },
]);
