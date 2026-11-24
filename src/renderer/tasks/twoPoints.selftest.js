// Selftests for question 9 "Funksjon fra to punkter".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';

const PTS = { p1x: '0', p1y: '290000', p2x: '8', p2y: '340000' };
const LIN = 'Stigningstallet er a = (340 000 − 290 000)/(8 − 0) = 6 250, og konstantleddet er b = 290 000. Funksjonen er f(x) = 6 250x + 290 000. Det betyr at y øker med 6 250 for hver gang x øker med 1.';
const EXP = 'Vekstfaktoren er b = (340 000/290 000)^(1/8) ≈ 1,0201, altså en økning på 2,01 % per x. Funksjonen er f(x) = 290 000 · 1,0201ˣ.';

registerCases('twoPoints', [
  {
    name: 'card 9: linear function from 290 000 to 340 000 in 8 months, points and view',
    run: () => withPanel(async (t) => {
      t.pick('topunkt');
      if (t.host.querySelector('[data-question="topunkt"] .badge').textContent !== '9') throw new Error('badge');
      for (const k of ['fn', 'a', 'b']) if (!t.field(k).disabled) throw new Error(k + ' enabled');
      for (const k of ['name', 'X', 'Y']) if (t.field(k).disabled) throw new Error(k + ' disabled');
      const opts = [...t.field('tpmodel').options].map((o) => o.textContent);
      if (JSON.stringify(opts) !== '["Lineær (y = ax + b)","Eksponentiell (y = a · bˣ)","Begge"]') throw new Error('options: ' + opts);
      if (!(await t.run('topunkt', { ...PTS, tpmodel: 'lineær' }))) throw new Error('run failed: ' + t.error());
      if (t.sentence() !== LIN) throw new Error('sentence: ' + t.sentence());
      near(ggb.value('f(4)'), 315000, 1e-6, 'f(4)');
      const pts = ggb.getApplet().getAllObjectNames('point').map((p) => [ggb.xy(p).x, ggb.xy(p).y]).sort((p, q) => p[0] - q[0]);
      if (JSON.stringify(pts) !== '[[0,290000],[8,340000]]') throw new Error('points: ' + JSON.stringify(pts));
      // Both points are in the view: the graphics view shows x from below 0 to above 8.
      const a = ggb.getApplet();
      const xmin = a.getValue('x(Corner(1))');
      const xmax = a.getValue('x(Corner(3))');
      const ymin = a.getValue('y(Corner(1))');
      const ymax = a.getValue('y(Corner(3))');
      if (!(xmin < 0 && xmax > 8 && ymin < 290000 && ymax > 340000)) throw new Error(`view: ${xmin}..${xmax}, ${ymin}..${ymax}`);
    }),
  },
  {
    name: 'card 9: exponential, both models, back to one, with context and a custom name',
    run: () => withPanel(async (t) => {
      if (!(await t.run('topunkt', { ...PTS, tpmodel: 'eksponentiell' }))) throw new Error('run failed: ' + t.error());
      if (t.sentence() !== EXP) throw new Error('sentence: ' + t.sentence());
      near(ggb.value('f(8)'), 340000, 1e-6, 'f(8)');
      near(ggb.value('f(1)') / ggb.value('f(0)'), (340000 / 290000) ** (1 / 8), 1e-12, 'factor');
      if (!(await t.run('topunkt', { tpmodel: 'begge' }))) throw new Error('both failed: ' + t.error());
      const texts = t.texts();
      if (texts[0] !== LIN || texts[1] !== EXP.replace('f(x) = 290', 'g(x) = 290')) throw new Error('texts: ' + JSON.stringify(texts));
      if (JSON.stringify(ggb.functionNames().sort()) !== '["f","g"]') throw new Error('functions: ' + ggb.functionNames());
      near(ggb.value('g(8)'), 340000, 1e-6, 'g(8)');
      if (!(await t.run('topunkt', { tpmodel: 'lineær', name: 'K', X: 'antall måneder', Y: 'prisen' }))) throw new Error('rerun failed: ' + t.error());
      if (JSON.stringify(ggb.functionNames()) !== '["K"]') throw new Error('functions: ' + ggb.functionNames());
      if (!t.sentence().endsWith('Funksjonen er K(x) = 6 250x + 290 000. Det betyr at prisen øker med 6 250 for hver gang antall måneder øker med 1.')) throw new Error('sentence: ' + t.sentence());
      if (ggb.getApplet().getAllObjectNames('point').length !== 2) throw new Error('points: ' + ggb.allNames());
    }),
  },
  {
    name: 'card 9: same x, y not above 0 and empty fields are refused in Norwegian, nothing changed',
    run: () => withPanel(async (t) => {
      if (!(await t.run('topunkt', { ...PTS, tpmodel: 'lineær' }))) throw new Error('run failed: ' + t.error());
      const before = ggb.getBase64();
      const cases = [
        [{ p2x: '0' }, 'De to punktene må ha forskjellige x-verdier.'],
        [{ p2x: '8', p1y: '-1', tpmodel: 'eksponentiell' }, 'Eksponentiell modell krever at begge y-verdiene er større enn 0.'],
        [{ p1y: '', tpmodel: 'lineær' }, 'Skriv inn x og y for begge punktene som tall.'],
      ];
      for (const [values, msg] of cases) {
        if (await t.run('topunkt', values)) throw new Error('accepted: ' + JSON.stringify(values));
        if (t.error() !== msg) throw new Error('message: ' + t.error());
        if (ggb.getBase64() !== before) throw new Error('construction changed');
      }
    }),
  },
]);
