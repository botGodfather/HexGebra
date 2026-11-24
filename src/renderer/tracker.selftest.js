// Selftests for ownership (run tracker), restore timeouts, command rejection and the toolbar.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';
import * as runTracker from './runTracker.js';
import { restoreSaved } from './autosave.js';
import { RESTORE_ERROR } from './ui.js';
import { mountPanel } from './selftestPanel.js';
import { setDialogAnswerForTest } from './dialog.js';

const F = '-0,5x^2 + 12x + 20';

// A panel whose form.run() runs "Finn verdien når x = …" when x is filled in, else "Tegn grafen".
async function setup() {
  const t = await mountPanel();
  const form = {
    run() {
      t.pick(t.field('x').value.trim() ? 'verdi' : 'tegn');
      return t.click();
    },
  };
  return { host: t.host, form, set: t.set, done: t.done, error: t.error };
}

// Makes the applet's setBase64 never call back, for one block. The expected timeout error is
// collected instead of printed, and must have been logged.
async function withHangingSetBase64(fn) {
  const a = ggb.getApplet();
  const orig = a.setBase64;
  const origError = console.error;
  const logged = [];
  a.setBase64 = () => {};
  console.error = (...args) => { logged.push(args.map(String).join(' ')); };
  ggb.setRestoreTimeoutForTest(300);
  try { await fn(); } finally {
    a.setBase64 = orig;
    console.error = origError;
    ggb.setRestoreTimeoutForTest(10000);
  }
  if (!logged.some((l) => l.includes('for lang tid'))) throw new Error('timeout was not logged: ' + JSON.stringify(logged));
}

registerCases('tracker', [
  {
    name: 'rejected Intersect/Extremum counts as a failure, an empty result does not (I6)',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      if (!ggb.cmd('q(x)=x^2')) throw new Error('cmd failed');
      let before = ggb.cmdFailureCount();
      const empty = ggb.cmdLabels('Intersect(q, 1000, 0, 1)');
      if (ggb.cmdFailureCount() !== before) throw new Error('empty result counted as failure');
      if (empty.length !== 1) throw new Error('expected one undefined point, got ' + JSON.stringify(empty));
      before = ggb.cmdFailureCount();
      const rejected = ggb.cmdLabels('Extremum(x^, 0, 1)');
      if (rejected.length !== 0 || ggb.cmdFailureCount() !== before + 1) throw new Error('rejected Extremum not counted');
      if (ggb.cmdLabels('Intersect(q, 2x^, 0, 1)').length !== 0 || ggb.cmdFailureCount() !== before + 2) throw new Error('rejected Intersect not counted');
    },
  },
  {
    name: 'GeoGebra File -> New drops stale ownership (I8)',
    async run() {
      const t = await setup();
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5');
        if (!(await t.form.run())) throw new Error('first run failed');
        // Like GeoGebra's own File -> New: the construction is replaced, the tracker is not told.
        ggb.newConstruction();
        if (!ggb.cmd('P=(5, 5)') || !ggb.cmd('f(x)=x+100')) throw new Error('hand objects failed');
        t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('second run failed');
        if (!ggb.exists('P') || ggb.xy('P').x !== 5 || ggb.xy('P').y !== 5) throw new Error('hand-made P was touched');
        if (ggb.value('f(1)') !== 101) throw new Error('hand-made f was redefined');
        if (ggb.value('g(3)') !== 9) throw new Error('form did not make a new function g');
      } finally { t.done(); }
    },
  },
  {
    name: 'GeoGebra File -> Open drops stale regression ownership (I8)',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      runTracker.reset();
      const other = (() => {
        ggb.cmd('A1=100'); ggb.cmd('B1=200'); ggb.cmd('liste1={(A1, B1)}');
        const b64 = ggb.getBase64();
        ggb.newConstruction();
        return b64;
      })();
      const t = await mountPanel({ fresh: false });
      try {
        t.pick('regresjon');
        const form = { setRows: t.question('regresjon').setRows, run: () => t.click() };
        form.setRows([[0, 3], [1, 5], [2, 7]]);
        if (!(await form.run())) throw new Error('first run failed');
        await ggb.setBase64(other); // a different file, opened through GeoGebra
        let asked = 0;
        setDialogAnswerForTest(() => { asked++; return false; });
        try { await form.run(); } finally { setDialogAnswerForTest(null); }
        if (asked !== 1) throw new Error('did not ask before replacing the opened file\'s cells');
        if (ggb.value('A1') !== 100 || ggb.getApplet().getDefinitionString('liste1').includes('A3')) throw new Error('opened file was changed');
      } finally { t.done(); }
    },
  },
  {
    name: 'ownership survives an autosave restore (I9)',
    async run() {
      const t = await setup();
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5');
        if (!(await t.form.run())) throw new Error('first run failed');
        const b64 = ggb.getBase64();
        const meta = JSON.stringify(runTracker.serialize());
        // App restart: empty construction and tracker, then restore.
        ggb.newConstruction();
        runTracker.reset();
        if (!(await restoreSaved(b64, meta))) throw new Error('restore reported nothing to offer');
        t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('run after restore failed');
        if (JSON.stringify(ggb.functionNames()) !== '["f"]') throw new Error('functions: ' + ggb.functionNames());
        if (ggb.value('f(3)') !== 9) throw new Error('f not redefined in place');
        if (ggb.exists('A_1') || ggb.exists('l_x_1')) throw new Error('old A or l_x was not replaced');
      } finally { t.done(); }
    },
  },
  {
    name: 'restore without tracker state is safe (I9)',
    async run() {
      const t = await setup();
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24'); t.set('x', '5');
        if (!(await t.form.run())) throw new Error('first run failed');
        const b64 = ggb.getBase64();
        ggb.newConstruction();
        runTracker.reset();
        await restoreSaved(b64, '{broken');
        t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('run after restore failed');
        if (Math.abs(ggb.value('f(5)') - 67.5) > 1e-9) throw new Error('restored f was taken over');
        if (!ggb.exists('A')) throw new Error('restored A was deleted');
      } finally { t.done(); }
    },
  },
  {
    name: 'autosave restore that never finishes does not hang (I10, T-f)',
    async run() {
      await ggb.whenReady();
      ggb.newConstruction();
      ggb.cmd('a=1');
      const b64 = ggb.getBase64();
      ggb.cmd('b=2');
      let r;
      await withHangingSetBase64(async () => { r = await restoreSaved(b64, null); });
      if (r !== false) throw new Error('restore reported success');
      if (ggb.getApplet().getAllObjectNames().length !== 0) throw new Error('construction not emptied');
    },
  },
  {
    name: 'safeRun restore that never finishes empties GeoGebra and says so (I10)',
    async run() {
      const t = await setup();
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        if (!(await t.form.run())) throw new Error('first run failed');
        t.set('fn', '2x^');
        let ok;
        await withHangingSetBase64(async () => { ok = await t.form.run(); });
        if (ok) throw new Error('bad input accepted');
        const err = t.error();
        if (err !== RESTORE_ERROR) throw new Error('message: ' + err);
        if (ggb.getApplet().getAllObjectNames().length !== 0) throw new Error('construction not emptied');
        t.set('fn', 'x^2');
        if (!(await t.form.run())) throw new Error('form unusable afterwards');
      } finally { t.done(); }
    },
  },
  {
    name: 'Ny oppgave clears the tracker (I9)',
    async run() {
      const t = await setup();
      try {
        t.set('fn', F); t.set('a', '0'); t.set('b', '24');
        t.set('X', 'tid'); t.set('Y', 'pris');
        if (!(await t.form.run())) throw new Error('run failed');
        ggb.setMode(2);
        setDialogAnswerForTest(() => true);
        try {
          document.getElementById('new-task').click();
          await new Promise((r) => setTimeout(r, 100)); // the click handler is async
        } finally { setDialogAnswerForTest(null); }
        const s = runTracker.serialize();
        if (s.token || Object.keys(s.owned).length || Object.keys(s.labels).length || Object.keys(s.lists).length || Object.keys(s.axes || {}).length) {
          throw new Error('tracker not cleared: ' + JSON.stringify(s));
        }
        // Items 1 and 6: no axis labels, and the Flytt tool is active.
        const ax = ggb.getAxisLabels();
        if (ax.x !== '' || ax.y !== '') throw new Error('axis labels not cleared: ' + JSON.stringify(ax));
        if (ggb.axesAtEdge().x || ggb.axesAtEdge().y) throw new Error('axes still at the edge');
        if (ggb.getMode() !== 0) throw new Error('mode after Ny oppgave: ' + ggb.getMode());
      } finally { t.done(); }
    },
  },
  {
    name: 'trimmed toolbar (I11)',
    async run() {
      await ggb.whenReady();
      // The toolbar follows the focused view; after a regression run the spreadsheet's own toolbar
      // shows. Back in the startup perspective the graphics toolbar must be the trimmed one.
      ggb.newConstruction();
      ggb.setPerspective('AG');
      await new Promise((r) => setTimeout(r, 300));
      const items = document.querySelectorAll('#ggb .toolbar_button');
      if (items.length !== 10) throw new Error('toolbar has ' + items.length + ' tools, expected 10');
      const names = ggb.TOOLBAR.split('|').map((m) => ggb.getApplet().getToolName(Number(m.trim())));
      const want = ['Flytt', 'Nytt punkt', 'Linje', 'Stigning', 'Skjæring mellom to objekt', 'Ekstremalpunkt', 'Nullpunkt', 'Regresjonsanalyse', 'Tekst', 'Avstand eller lengde'];
      if (JSON.stringify(names) !== JSON.stringify(want)) throw new Error('tools: ' + JSON.stringify(names));
    },
  },
]);
