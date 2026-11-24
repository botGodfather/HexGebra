import { loadGeoGebra, getApplet } from './ggb.js';
import { registerCases, runAll } from './selftest.js';

// deployggb.js lives here (relative to the project root); the web3d codebase is HTML5/5.0/web3d/ below it.
export const GGB_ROOT = 'vendor/geogebra/GeoGebra';

const ready = loadGeoGebra(document.getElementById('ggb'));
ready.catch((err) => console.error('GeoGebra load failed:', err));

registerCases('core', [
  {
    name: 'GGB_READY',
    async run() {
      await ready;
      const v = getApplet().getVersion();
      if (typeof v !== 'string' || !v) throw new Error('getVersion() is not a string');
    },
  },
]);

window.__hexgebraSelftest = runAll;
