// Selftests for the app itself: GeoGebra is loaded, and the decimals setting reaches GeoGebra.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';

registerCases('core', [
  {
    name: 'GGB_READY',
    async run() {
      await ggb.whenReady();
      const v = ggb.getApplet().getVersion();
      if (typeof v !== 'string' || !v) throw new Error('getVersion() is not a string');
    },
  },
  {
    name: 'decimals sync',
    async run() {
      await ggb.whenReady();
      const decimalSelect = document.getElementById('decimals');
      const taskHost = document.getElementById('task-host');
      const old = decimalSelect.value;
      try {
        decimalSelect.value = '3';
        decimalSelect.dispatchEvent(new Event('change'));
        await ggb.whenReady();
        if (!ggb.cmd('hexDecTest=1/3')) throw new Error('cmd failed');
        const s = ggb.valueString('hexDecTest');
        if (!s.endsWith('0.333')) throw new Error('expected 0.333 at end, got: ' + s);
        // M2: the sentences already shown were rounded with the old setting, so they are cleared.
        const box = taskHost.querySelector('.sentences');
        if (!box) throw new Error('no sentence box in the task host');
        box.append(document.createElement('div'));
        decimalSelect.value = '1';
        decimalSelect.dispatchEvent(new Event('change'));
        if (box.childElementCount !== 0) throw new Error('old sentences still shown after changing decimals');
      } finally {
        try { ggb.del('hexDecTest'); } catch { /* ignore */ }
        decimalSelect.value = old;
        decimalSelect.dispatchEvent(new Event('change'));
      }
    },
  },
]);
