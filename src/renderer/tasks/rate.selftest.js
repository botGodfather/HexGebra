// Selftests for questions 6 and 7 (gjennomsnittlig og momentan vekstfart) against real GeoGebra.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';

registerCases('rate', [
  {
    name: 'average rate of x^2 from 1 to 3 is 4 (question 6)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('snittvekst', { fn: 'x^2', x1: '1', x2: '3' }))) throw new Error('run failed: ' + t.error());
      near(t.result('snittvekst')?.rate, 4, 1e-9, 'v');
      const want = 'Den gjennomsnittlige vekstfarten fra x = 1 til x = 3 er 4. Det betyr at funksjonsverdien i gjennomsnitt økte med 4 per enhet på x-aksen i dette intervallet.';
      if (!t.sentence().endsWith(want)) throw new Error('sentence: ' + t.sentence());
      const a = ggb.getApplet();
      if (a.getDefinitionString('A').replace(/\s/g, '') !== '(1,f(1))' || a.getDefinitionString('B').replace(/\s/g, '') !== '(3,f(3))') throw new Error('A, B not symbolic: ' + a.getDefinitionString('A'));
      if (a.getObjectType('s') !== 'line') throw new Error('no line s');
      near(ggb.value('Slope(s)'), 4, 1e-9, 'slope of the line');
      // Rerun replaces the question's own objects.
      t.set('x2', '5');
      if (!(await t.click())) throw new Error('rerun failed');
      if (ggb.exists('C') || ggb.exists('s_1')) throw new Error('old objects kept: ' + ggb.allNames());
      near(t.result('snittvekst')?.rate, 6, 1e-9, 'v after rerun');
    }),
  },
  {
    name: 'average rate: validation and an undefined end (question 6)',
    run: () => withPanel(async (t) => {
      if (await t.run('snittvekst', { fn: 'x^2', x1: '2', x2: '2' })) throw new Error('x1 = x2 accepted');
      if (t.error() !== '«fra x =» og «til x =» må være to forskjellige tall.') throw new Error('message: ' + t.error());
      if (!(await t.run('snittvekst', { fn: 'x^2', a: '0', b: '5', x1: '1', x2: '8', Y: 'prisen' }))) throw new Error('run failed');
      if (t.error() !== 'Funksjonen er ikke definert for x = 8.') throw new Error('note: ' + t.error());
      if (ggb.getApplet().getAllObjectNames('point').length) throw new Error('point drawn');
      t.set('x2', '0');
      if (!(await t.click())) throw new Error('run failed');
      if (!t.sentence().includes('Det betyr at prisen i gjennomsnitt økte med 1 per enhet')) throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'instantaneous rate of x^2 at 3 is 6, with a tangent (question 7)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('momentan', { fn: 'x^2', x0: '3', Y: 'arealet' }))) throw new Error('run failed: ' + t.error());
      const r = t.result('momentan') || {};
      near(r.rate, 6, 1e-9, 'v');
      if (!r.tangent || ggb.getApplet().getObjectType(r.tangent) !== 'line') throw new Error('no tangent');
      near(ggb.value(`Slope(${r.tangent})`), 6, 1e-9, 'tangent slope');
      if (!t.sentence().endsWith('Den momentane vekstfarten når x = 3 er 6. Det betyr at arealet økte med 6 per enhet på x-aksen akkurat da.')) throw new Error('sentence: ' + t.sentence());
      t.set('x0', '0');
      if (!(await t.click())) throw new Error('rerun failed');
      if (!t.sentence().endsWith('verken økte eller minket akkurat da.')) throw new Error('sentence: ' + t.sentence());
      if (ggb.getApplet().getAllObjectNames('line').length !== 1) throw new Error('old tangent kept');
    }),
  },
  {
    name: 'no instantaneous rate at a kink: abs(x) at 0 (review 5)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('momentan', { fn: 'abs(x)', a: '-5', b: '5', x0: '0' }))) throw new Error('run failed: ' + t.error());
      if (t.error() !== 'Funksjonen har ingen bestemt momentan vekstfart i x = 0.') throw new Error('note: ' + t.error());
      if (t.sentence() !== '') throw new Error('sentence: ' + t.sentence());
      if (ggb.getApplet().getAllObjectNames('line').length !== 0) throw new Error('tangent drawn');
      t.set('x0', '2');
      if (!(await t.click())) throw new Error('run at 2 failed');
      if (!t.sentence().includes('Den momentane vekstfarten når x = 2 er 1.')) throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'symbol x-values are echoed as typed (review 1)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('snittvekst', { fn: 'x^2', x1: '0', x2: 'π' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().includes('Den gjennomsnittlige vekstfarten fra x = 0 til x = π er 3,14.')) throw new Error('sentence: ' + t.sentence());
      if (!(await t.run('momentan', { x0: 'sqrt(2)' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().includes('Den momentane vekstfarten når x = sqrt(2) er 2,83.')) throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'instantaneous rate outside the domain is refused (question 7)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('momentan', { fn: 'x^2', a: '0', b: '5', x0: '7' }))) throw new Error('run failed');
      if (t.error() !== 'Funksjonen er ikke definert for x = 7.') throw new Error('note: ' + t.error());
      if (/NaN/.test(t.sentences())) throw new Error('NaN shown');
      if (ggb.getApplet().getAllObjectNames('line').length !== 0) throw new Error('tangent drawn');
    }),
  },
]);

registerCases('slope', [
  {
    name: 'Stigningstall: the line through (0, S(0)) and (12, S(12)), its slope triangle and a practical answer (tilbakemelding 14)',
    run: () => withPanel(async (t) => {
      const ok = await t.run('stigning', { fn: 'S(x)=0.8x^3-59.5x^2+1200x', a: '0', b: '52', sx1: '0', sx2: '12', X: 'antall uker', Y: 'antall par ski' });
      if (!ok) throw new Error('run failed: ' + t.error());
      // S(12) = 0,8·1728 − 59,5·144 + 14400 = 7214,4, so a = 7214,4 / 12 = 601,2.
      near(t.result('stigning')?.slope, 601.2, 1e-9, 'slope');
      const a = ggb.getApplet();
      const line = t.result('stigning').line;
      if (a.getObjectType(line) !== 'line') throw new Error('no line');
      const slopes = Array.from(a.getAllObjectNames()).filter((n) => /^(Slope|Stigning)\(/.test(a.getCommandString(n)));
      if (slopes.length !== 1 || Math.abs(ggb.value(slopes[0]) - 601.2) > 1e-9) throw new Error('slope object: ' + slopes);
      const s = t.sentence();
      if (!s.startsWith('Jeg har markert punktene (0, S(0)) og (12, S(12)) på grafen i GeoGebra')) throw new Error('method: ' + s);
      if (!s.endsWith('Stigningstallet er 601,2. Det betyr at antall par ski i gjennomsnitt øker med 601,2 for hver gang antall uker øker med 1, fra x = 0 til x = 12.')) throw new Error('answer: ' + s);
      // The same two x-values twice is refused.
      if (await t.run('stigning', { sx2: '0' })) throw new Error('same x accepted');
      if (t.error() !== 'De to punktene må ha forskjellige x-verdier.') throw new Error('message: ' + t.error());
    }),
  },
]);
