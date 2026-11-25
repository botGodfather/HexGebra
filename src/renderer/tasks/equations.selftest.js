// Selftests for question 14 "To ukjente (likningssett)" against real GeoGebra.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel } from '../selftestPanel.js';

registerCases('equations', [
  {
    name: 'two equations, solved as the intersection of two lines',
    run: () => withPanel(async (t) => {
      // 2x + 2y = 1496 and x + 3y = 1250 give x = 497, y = 251.
      const ok = await t.run('likningssett', {
        eq1: '2x + 2y = 1496', eq2: 'x + 3y = 1250', xname: 'prisen på en T-skjorte', yname: 'prisen på en bukse',
      });
      if (!ok) throw new Error('run failed: ' + t.error());
      const want = 'Løsningen er x = 497 og y = 251. Det betyr at prisen på en T-skjorte er 497 og prisen på en bukse er 251.';
      if (!t.sentence().endsWith(want)) throw new Error('sentence: ' + t.sentence());
      const a = ggb.getApplet();
      if (a.getObjectType('l_1') !== 'line' || a.getObjectType('l_2') !== 'line') throw new Error('lines: ' + ggb.allNames());
      const s = t.result('likningssett')?.solution;
      if (s.x !== 497 || s.y !== 251) throw new Error('solution: ' + JSON.stringify(s));
      // The point and the axes are in view.
      const xml = a.getXML();
      if (!/<euclidianView/.test(xml)) throw new Error('no view');
      // 499 / 249: the variant where both prices are whole numbers.
      t.fill({ eq2: 'x + 3y = 1246', xname: '', yname: '' });
      if (!(await t.click())) throw new Error('rerun failed: ' + t.error());
      if (!t.sentence().endsWith('Løsningen er x = 499 og y = 249.')) throw new Error('sentence: ' + t.sentence());
      if (ggb.exists('l_3') || ggb.exists('S_1')) throw new Error('old objects kept: ' + ggb.allNames());
    }),
  },
  {
    name: 'parallel or identical lines: no unique solution, nothing changed',
    run: () => withPanel(async (t) => {
      // A failed run is put back from a snapshot; the zip of a restored construction is not byte-equal,
      // so the objects are compared.
      if (!ggb.cmd('A=(1, 2)')) throw new Error('could not make A');
      const before = JSON.stringify(ggb.allNames());
      if (await t.run('likningssett', { eq1: 'x + y = 1', eq2: '2x + 2y = 5' })) throw new Error('parallel accepted');
      if (t.error() !== 'Likningene har ingen entydig løsning.') throw new Error('message: ' + t.error());
      if (JSON.stringify(ggb.allNames()) !== before) throw new Error('construction changed: ' + ggb.allNames());
      t.set('eq2', '2x + 2y = 2');
      if (await t.click()) throw new Error('identical accepted');
      if (t.error() !== 'Likningene har ingen entydig løsning.') throw new Error('message: ' + t.error());
    }),
  },
  {
    name: 'equations are checked in Norwegian; decimal comma and · work',
    run: () => withPanel(async (t) => {
      if (await t.run('likningssett', { eq1: '2x + 2y', eq2: 'x + y = 3' })) throw new Error('no = accepted');
      if (t.error() !== 'Likning 1 må ha ett likhetstegn (=).') throw new Error('message: ' + t.error());
      t.set('eq1', 'x^2 + y = 3');
      if (await t.click()) throw new Error('parabola accepted');
      if (!t.error().startsWith('Likning 1 er ikke en rett linje.')) throw new Error('message: ' + t.error());
      t.fill({ eq1: '0,5x + 1,5·y = 4', eq2: 'x − y = 0' });
      if (!(await t.click())) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('Løsningen er x = 2 og y = 2.')) throw new Error('sentence: ' + t.sentence());
    }),
  },
]);
