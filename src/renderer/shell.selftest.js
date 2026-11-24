// Selftests for the Electron shell: reload/close shortcuts and navigation must never wipe the page.
// If the page reloads or navigates, the selftest context dies and main reports a failure.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

registerCases('shell', [
  {
    name: 'reload and close shortcuts do nothing',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      if (!ggb.cmd('hexKeep=7')) throw new Error('cmd failed');
      const mark = Math.random();
      window.__hexMark = mark;
      try {
        const r = await window.hexgebra.selftestPressShortcuts();
        await sleep(1500);
        if (window.__hexMark !== mark) throw new Error('page was reloaded');
        if (!r.menuNull) throw new Error('application menu is still set');
        if (!ggb.exists('hexKeep')) throw new Error('construction was wiped');
      } finally {
        try { ggb.del('hexKeep'); } catch { /* ignore */ }
      }
    },
  },
  {
    name: 'navigation and new windows are blocked',
    async run() {
      await ggb.whenReady();
      const mark = Math.random();
      window.__hexMark = mark;
      const w = window.open('hexgebra://app/src/index.html');
      if (w) throw new Error('window.open was allowed');
      const a = document.createElement('a');
      a.href = 'hexgebra://app/src/index.html?x=1';
      document.body.append(a);
      a.click();
      a.remove();
      await sleep(1500);
      if (window.__hexMark !== mark) throw new Error('page navigated away');
    },
  },
]);
