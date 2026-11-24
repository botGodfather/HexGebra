// Selftest for the screenshot button: capture #ggb to the clipboard and inspect it from main.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';
import { captureGgb } from './screenshot.js';

registerCases('screenshot', [
  {
    name: 'screenshot to clipboard',
    async run() {
      await ggb.whenReady();
      await captureGgb();
      const img = await window.hexgebra.selftestClipboardImage();
      if (!img || img.empty) throw new Error('clipboard image is empty');
      const rect = document.getElementById('ggb').getBoundingClientRect();
      const expected = Math.round(rect.width) * window.devicePixelRatio;
      if (Math.abs(img.width - expected) > 2) throw new Error(`width ${img.width}, expected ~${expected}`);
    },
  },
]);
