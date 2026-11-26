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
    name: 'the loading screen is gone once GeoGebra has started (tilbakemelding 13)',
    async run() {
      await ggb.whenReady();
      if (document.querySelector('#ggb .ggb-loading, #ggb .ggb-error')) throw new Error('loading or error box still shown');
    },
  },
  {
    name: 'the tab pulls the sidebar in (only «Ta skjermbilde» left, GeoGebra bigger) and out again (tilbakemelding 13)',
    async run() {
      await ggb.whenReady();
      const toggle = document.getElementById('sidebar-toggle');
      const sidebar = document.getElementById('sidebar');
      const shot = document.getElementById('screenshot');
      const wide = document.getElementById('ggb').getBoundingClientRect().width;
      const was = document.body.classList.contains('sidebar-collapsed');
      try {
        if (was) toggle.click();
        toggle.click();
        await sleep(600);
        if (!document.body.classList.contains('sidebar-collapsed')) throw new Error('not collapsed');
        if (sidebar.getBoundingClientRect().width > 160) throw new Error('sidebar width ' + sidebar.getBoundingClientRect().width);
        if (shot.offsetParent === null || shot.getBoundingClientRect().width < 100) throw new Error('screenshot button hidden');
        if (sidebar.querySelector('[data-action="run"]').offsetParent !== null) throw new Error('run button still shown');
        if (document.getElementById('ggb').getBoundingClientRect().width < wide + 200) throw new Error('GeoGebra not bigger');
        checkFills('collapsed');
        if (localStorage.getItem('hexgebra.sidebarCollapsed') !== '1') throw new Error('not remembered');
        toggle.click();
        await sleep(600);
        if (document.body.classList.contains('sidebar-collapsed') || sidebar.querySelector('[data-action="run"]').offsetParent === null) throw new Error('not out again');
        checkFills('expanded again');
      } finally {
        if (document.body.classList.contains('sidebar-collapsed') !== was) toggle.click();
        await sleep(400);
      }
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

