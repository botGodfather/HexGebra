// Selftests for the startup state and the applet size.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The applet frame must cover #ggb exactly (no white strip at the bottom or side).
function checkFills(what) {
  const box = document.getElementById('ggb').getBoundingClientRect();
  const r = ggb.appletRect();
  if (!r) throw new Error('applet frame not found');
  if (Math.abs(r.width - box.width) > 1 || Math.abs(r.height - box.height) > 1) {
    throw new Error(`${what}: applet ${Math.round(r.width)}x${Math.round(r.height)}, #ggb ${Math.round(box.width)}x${Math.round(box.height)}`);
  }
}

registerCases('layout', [
  {
    name: 'Flytt is the active tool after load (item 6)',
    async run() {
      await ggb.whenReady();
      await window.__hexgebraStartup;
      if (window.__hexgebraStartupMode !== 0) throw new Error('mode after startup: ' + window.__hexgebraStartupMode);
    },
  },
  {
    name: 'applet fills #ggb and follows its size (item 5)',
    async run() {
      await ggb.whenReady();
      await sleep(300);
      checkFills('after load');
      const el = document.getElementById('ggb');
      const sidebar = document.getElementById('sidebar');
      const h = el.clientHeight;
      try {
        el.style.height = `${h - 150}px`;
        sidebar.style.flexBasis = '500px';
        await sleep(600);
        checkFills('after shrinking');
      } finally {
        el.style.height = '';
        sidebar.style.flexBasis = '';
      }
      await sleep(600);
      checkFills('after growing back');
    },
  },
  {
    name: 'no GeoGebra error box left open by HexGebra (round 3 review)',
    async run() {
      const left = [...document.querySelectorAll('.dialogComponent, .gwt-DialogBox')].map((e) => e.textContent.slice(0, 60));
      if (left.length) throw new Error('boxes: ' + left.join(' | '));
    },
  },
]);

