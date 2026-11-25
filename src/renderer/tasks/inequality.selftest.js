// Selftests for question 4 "Når er f(x) over/under …?".
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import { withPanel, near } from '../selftestPanel.js';

const NOTE = 'Du har ikke skrevet inn «fra x» og «til x», så HexGebra har valgt å se på x fra 0 til 10. Står det et område i oppgaven, skriv det inn under «1 · Funksjonen fra oppgaven».';

registerCases('inequality', [
  {
    name: 'card 4: x^2 under 4 on -5..5 is between -2 and 2, length 4; line and crossings drawn',
    run: () => withPanel(async (t) => {
      t.pick('ulikhet');
      const card = t.host.querySelector('[data-question="ulikhet"]');
      if (card.querySelector('.badge').textContent !== '4') throw new Error('badge');
      const opts = [...t.field('iop').options].map((o) => o.textContent);
      if (JSON.stringify(opts) !== '["over (>)","under (<)","minst (≥)","høyst (≤)"]') throw new Error('options: ' + opts);
      if (!(await t.run('ulikhet', { fn: 'x^2', a: '-5', b: '5', iop: 'lt', ik: '4' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er under 4 når x er mellom -2 og 2. Det er et intervall på 4.')) throw new Error('sentence: ' + t.sentence());
      const r = t.result('ulikhet')?.result;
      if (r.intervals.length !== 1) throw new Error('intervals: ' + JSON.stringify(r.intervals));
      near(r.intervals[0][0], -2, 1e-9, 'start'); near(r.intervals[0][1], 2, 1e-9, 'end'); near(r.total, 4, 1e-9, 'length');
      const a = ggb.getApplet();
      if (a.getAllObjectNames('line').length !== 1 || a.getAllObjectNames('point').length !== 2) throw new Error('objects: ' + ggb.allNames());
      if (t.errorShown()) throw new Error('note with a range: ' + t.error());
      // Rerun with another operator replaces its own line and points.
      if (!(await t.run('ulikhet', { iop: 'gt' }))) throw new Error('rerun failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er over 4 når x er mellom -5 og -2 og mellom 2 og 5. Det er intervaller på til sammen 6.')) throw new Error('sentence: ' + t.sentence());
      if (a.getAllObjectNames('line').length !== 1 || a.getAllObjectNames('point').length !== 2) throw new Error('objects after rerun: ' + ggb.allNames());
    }),
  },
  {
    name: 'card 4: single points are not lost: x^2 ≤ 0 only at 0, x > 0 not at x = 0 (round 4 review)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ulikhet', { fn: 'x^2', a: '-5', b: '5', iop: 'le', ik: '0' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er høyst 0 bare når x = 0.')) throw new Error('x^2 ≤ 0: ' + t.sentence());
      if (!(await t.run('ulikhet', { fn: 'x^2+5*10^(-8)' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er aldri høyst 0 for x fra -5 til 5.')) throw new Error('near miss: ' + t.sentence());
      t.set('fn', 'x^2');
      if (!(await t.run('ulikhet', { iop: 'gt' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er over 0 når x er mellom -5 og 5 (men ikke x = 0). Det er et intervall på 10.')) throw new Error('x^2 > 0: ' + t.sentence());
      if (!(await t.run('ulikhet', { iop: 'ge' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er minst 0 for alle x fra -5 til 5.')) throw new Error('x^2 ≥ 0: ' + t.sentence());
      if (!(await t.run('ulikhet', { fn: 'x', a: '0', b: '10', iop: 'gt' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er over 0 når x er mellom 0 og 10 (men ikke x = 0). Det er et intervall på 10.')) throw new Error('x > 0: ' + t.sentence());
      if (!(await t.run('ulikhet', { fn: '-x', iop: 'ge' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er minst 0 bare når x = 0.')) throw new Error('-x ≥ 0: ' + t.sentence());
    }),
  },
  {
    name: 'card 4: always and never; the default range with its note and the context sentence',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ulikhet', { fn: 'x^2+1', a: '-5', b: '5', iop: 'gt', ik: '0' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er over 0 for alle x fra -5 til 5.')) throw new Error('always: ' + t.sentence());
      if (!(await t.run('ulikhet', { iop: 'lt' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er aldri under 0 for x fra -5 til 5.')) throw new Error('never: ' + t.sentence());
      if (!(await t.run('ulikhet', { fn: 'x-3', a: '', b: '', iop: 'ge', ik: '0', X: 'døgn', Y: 'temperaturen' }))) throw new Error('run failed: ' + t.error());
      // Question 4 keeps 0 to 10, and the sentence says it was HexGebra's choice (tilbakemelding 6).
      if (!t.sentence().endsWith('f(x) er minst 0 når x er mellom 3 og 10. Det er et intervall på 7. Det betyr at temperaturen er minst 0 når døgn er mellom 3 og 10. Oppgaven ga ikke noe område for x, så jeg har sett på x fra 0 til 10.')) throw new Error('default: ' + t.sentence());
      if (t.error() !== NOTE) throw new Error('note: ' + t.error());
    }),
  },
  {
    name: 'card 4: an expression with x is compared as a second graph; refused input changes nothing',
    run: () => withPanel(async (t) => {
      if (!(await t.run('ulikhet', { fn: 'x^2', a: '-5', b: '5', iop: 'gt', ik: 'x+2' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().endsWith('f(x) er over g(x) når x er mellom -5 og -1 og mellom 2 og 5. Det er intervaller på til sammen 7.')) throw new Error('sentence: ' + t.sentence());
      if (!ggb.isFunction('g') || ggb.value('g(1)') !== 3) throw new Error('g: ' + ggb.allNames());
      // Back to a number: g is not needed any more.
      if (!(await t.run('ulikhet', { ik: '1' }))) throw new Error('number run failed: ' + t.error());
      if (ggb.exists('g')) throw new Error('g left: ' + ggb.allNames());
      const before = ggb.getBase64();
      for (const [k, msg] of [['', 'Skriv inn verdien f(x) skal sammenlignes med, f.eks. 0.'], ['abc', 'Skriv inn verdien for f(x) som et tall, eller et uttrykk med x.']]) {
        if (await t.run('ulikhet', { ik: k })) throw new Error(`${k} accepted`);
        if (t.error() !== msg) throw new Error('message: ' + t.error());
      }
      if (ggb.getBase64() !== before) throw new Error('construction changed');
      // A function that is not defined on the whole range is not guessed about.
      if (await t.run('ulikhet', { fn: 'sqrt(x)', ik: '1' })) throw new Error('sqrt on -5..5 accepted');
      if (t.error() !== 'Funksjonen er ikke definert for alle x fra -5 til 5. Skriv inn et område der den er definert, under «1 · Funksjonen fra oppgaven».') throw new Error('message: ' + t.error());
      if (ggb.value('f(4)') !== 16) throw new Error('construction not put back');
    }),
  },
]);
