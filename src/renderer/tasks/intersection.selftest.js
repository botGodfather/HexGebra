// Selftests for question 8 "Når er to grafer like?".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';

registerCases('intersection', [
  {
    name: 'intersection two points',
    run: () => withPanel(async (t) => {
      if (!(await t.run('skjaering', { fn: 'x^2', g: '2x+3', a: '-5', b: '5' }))) throw new Error('run failed: ' + t.error());
      const pts = t.question('skjaering').lastPoints;
      if (!pts || pts.length !== 2) throw new Error('expected 2 points, got ' + JSON.stringify(pts));
      near(pts[0].x, -1, 1e-6, 'x1'); near(pts[0].y, 1, 1e-6, 'y1');
      near(pts[1].x, 3, 1e-6, 'x2'); near(pts[1].y, 9, 1e-6, 'y2');
    }),
  },
  {
    name: 'intersection none',
    run: () => withPanel(async (t) => {
      if (!(await t.run('skjaering', { fn: 'x^2+5', g: '1', a: '-5', b: '5' }))) throw new Error('run failed');
      if (!t.sentences().includes('Ingen skjæringspunkt mellom f og g for x fra -5 til 5.')) throw new Error('sentence: ' + t.sentences());
    }),
  },
  {
    name: 'default range and the f from another question',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { fn: 'x^2', x: '2' }))) throw new Error('value run failed');
      if (!(await t.run('skjaering', { g: '4' }))) throw new Error('run failed: ' + t.error());
      if (t.sentence() !== 'For x fra 0 til 10 er skjæringspunktet mellom f og g (2, 4). Utenfor x fra 0 til 10 er det også skjæringspunkt i (-2, 4).') throw new Error('sentence: ' + t.sentence());
      if (t.error() !== 'Oppgaven ga ingen start og slutt, så jeg har bare sett på x fra 0 til 10. Det kan finnes flere svar utenfor.') throw new Error('note: ' + t.error());
      if (!ggb.exists('A')) throw new Error('the value question lost its point');
      if (JSON.stringify(ggb.functionNames().sort()) !== '["f","g"]') throw new Error('functions: ' + ggb.functionNames());
    }),
  },
  {
    name: 'custom names for f and g, axis labels (items 1, 4)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('skjaering', { fn: 'x^2', g: '100', a: '0', b: '20', name: 'K', gname: 'B', X: 'antall', Y: 'kroner' }))) throw new Error('run failed: ' + t.error());
      if (!ggb.isFunction('K') || !ggb.isFunction('B')) throw new Error('functions: ' + ggb.functionNames());
      if (!t.sentence().startsWith('Skjæringspunktet mellom K og B er (10, 100).')) throw new Error('sentence: ' + t.sentence());
      const ax = ggb.getAxisLabels();
      if (ax.x !== 'antall' || ax.y !== 'kroner') throw new Error('labels: ' + JSON.stringify(ax));
      const before = ggb.getBase64();
      t.fill({ name: 'C', gname: 'C' });
      if (await t.click()) throw new Error('same name twice accepted');
      if (t.error() !== 'Navnet C er allerede i bruk.') throw new Error('message: ' + t.error());
      if (ggb.getBase64() !== before) throw new Error('construction changed');
    }),
  },
]);
