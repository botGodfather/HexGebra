// Every selftest, loaded by app.js only when the app runs with --selftest (npm run selftest). The
// groups run in this order; 'core' last.
import './dialog.selftest.js';
import './tasks/graph.selftest.js';
import './tasks/inequality.selftest.js';
import './tasks/twoPoints.selftest.js';
import './tasks/modelCheck.selftest.js';
import './tasks/overview.selftest.js';
import './tasks/extremum.selftest.js';
import './tasks/rate.selftest.js';
import './tasks/intersection.selftest.js';
import './tasks/regression.selftest.js';
import './tasks/growth.selftest.js';
import './tasks/equations.selftest.js';
import './panel.selftest.js';
import './screenshot.selftest.js';
import './tracker.selftest.js';
import './shell.selftest.js';
import './layout.selftest.js';
import './wizard.selftest.js';
import './core.selftest.js';

export { runAll } from './selftest.js';
