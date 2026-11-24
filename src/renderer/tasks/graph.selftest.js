// Selftests for the function section and questions 1-3, driven through the sidebar panel.
import { registerCases } from '../selftest.js';
import * as ggb from '../ggb.js';
import * as runTracker from '../runTracker.js';
import { restoreSaved } from '../autosave.js';
import { withPanel, near } from '../selftestPanel.js';

const F = '-0,5x^2 + 12x + 20';
const RANGE = { fn: F, a: '0', b: '24' };

registerCases('graph', [
  {
    name: 'value at x (question 2)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { ...RANGE, x: '5' }))) throw new Error('run failed: ' + t.error());
      near(ggb.value('f(5)'), 67.5, 1e-9, 'f(5)');
      if (!t.sentences().includes('f(5) = 67,5')) throw new Error('sentence missing f(5) = 67,5: ' + t.sentences());
      // Tilbakemelding 4 C: the vertical line x = 5 and its intersection with the graph, not (5, f(5)).
      const a = ggb.getApplet();
      if (a.getObjectType('l_x') !== 'line' || !/x\s*=\s*5/.test(a.getValueString('l_x'))) throw new Error('line: ' + a.getValueString('l_x'));
      if (!/^(Intersect|Skjæring)\(f, l_x/.test(a.getCommandString('A'))) throw new Error('A: ' + a.getCommandString('A'));
      near(ggb.xy('A').x, 5, 1e-12, 'x of A'); near(ggb.xy('A').y, 67.5, 1e-9, 'y of A');
      if (t.sentence() !== 'f(5) = 67,5. Punktet (5, 67,5) ligger på grafen: x = 5 gir y = 67,5.') throw new Error('sentence: ' + t.sentence());
      // A rerun replaces its own line and point.
      if (!(await t.run('verdi', { x: '2' }))) throw new Error('rerun failed: ' + t.error());
      near(ggb.xy('A').y, 42, 1e-9, 'y of A after the rerun');
      if (ggb.exists('A_1') || ggb.exists('l_x_1')) throw new Error('rerun: ' + ggb.allNames());
      // Names already in use are not taken: a hand-made A and l_x stay as they are.
      ggb.newConstruction();
      if (!ggb.cmd('A=(1, 1)') || !ggb.cmd('l_x: y = 1')) throw new Error('could not make A and l_x');
      if (!(await t.run('verdi', { x: '2' }))) throw new Error('third run failed: ' + t.error());
      if (ggb.xy('A').x !== 1 || a.getObjectType('A_1') !== 'point' || !/y\s*=\s*1/.test(a.getValueString('l_x'))) throw new Error('hand-made objects: ' + ggb.allNames());
      if (!/^(Intersect|Skjæring)\(f, l_x_1/.test(a.getCommandString('A_1'))) throw new Error('A_1: ' + a.getCommandString('A_1'));
      const card = t.host.querySelector('[data-question="verdi"]');
      if (card.querySelector('.card-title').textContent !== 'Finn y-verdien når x = …') throw new Error('title');
    }),
  },
  {
    name: 'draw the graph (question 1)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', RANGE))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().startsWith('Jeg har tegnet grafen til f i GeoGebra for x-verdier fra 0 til 24.')) throw new Error('sentence: ' + t.sentence());
      if (Number.isFinite(ggb.value('f(30)')) || ggb.value('f(5)') !== 67.5) throw new Error('f is not restricted to 0..24');
    }),
  },
  {
    name: 'solve for (question 3)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('losning', { ...RANGE, k: '80' }))) throw new Error('run failed: ' + t.error());
      const text = t.sentences();
      if (!text.includes('7,1') || !text.includes('16,9')) throw new Error('sentence: ' + text);
      const xs = t.question('losning').lastXs;
      if (!xs || xs.length !== 2) throw new Error('expected 2 intersections, got ' + JSON.stringify(xs));
      near(xs[0], 12 - Math.sqrt(24), 0.05, 'x1'); near(xs[1], 12 + Math.sqrt(24), 0.05, 'x2');
    }),
  },
  {
    name: 'empty domain: no restriction, range 0 to 10 in the view and the sentence',
    run: () => withPanel(async (t) => {
      if (!(await t.run('losning', { fn: 'x^2', k: '4' }))) throw new Error('run failed: ' + t.error());
      if (ggb.value('f(-20)') !== 400) throw new Error('f not defined outside 0..10');
      // Review 3: the solution outside 0..10 is found and named, and the note says what was looked at.
      const want = 'For x fra 0 til 10 skjærer grafen til f og linjen y = 4 hverandre når x = 2. Utenfor x fra 0 til 10 skjærer de også hverandre når x = -2.';
      if (t.sentence() !== want) throw new Error('sentence: ' + t.sentence());
      if (!t.errorShown() || t.error() !== 'Oppgaven ga ingen start og slutt, så jeg har bare sett på x fra 0 til 10. Det kan finnes flere svar utenfor.') throw new Error('note: ' + t.error());
      if (ggb.getApplet().getAllObjectNames('point').length !== 1) throw new Error('search points left: ' + ggb.allNames());
      // With a start and end there is no note and no search outside.
      t.fill({ a: '0', b: '10' });
      if (!(await t.click())) throw new Error('run with a domain failed');
      if (t.errorShown()) throw new Error('note with a domain: ' + t.error());
      if (t.sentence().includes('-2')) throw new Error('searched outside the domain: ' + t.sentence());
      t.fill({ a: '', b: '' });
      // Only one end filled in is refused before anything changes.
      const before = ggb.getBase64();
      t.set('a', '0');
      if (await t.click()) throw new Error('one end accepted');
      if (t.error() !== 'Fyll ut både «fra x =» og «til x =», eller la begge stå tomme.') throw new Error('message: ' + t.error());
      if (ggb.getBase64() !== before) throw new Error('construction changed');
      t.fill({ a: '5', b: '1' });
      if (await t.click()) throw new Error('wrong order accepted');
      if (t.error() !== 'Sjekk at «fra x =» er mindre enn «til x =», og at begge er tall.') throw new Error('message: ' + t.error());
      t.fill({ a: '', b: '', fn: '' });
      if (await t.click()) throw new Error('empty function accepted');
      if (!t.error().startsWith('Skriv inn funksjonen')) throw new Error('message: ' + t.error());
    }),
  },
  {
    name: 'rerun redefines in place',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', RANGE))) throw new Error('first run failed');
      if (!ggb.cmd('P=(2, f(2))')) throw new Error('could not create P');
      t.set('fn', 'x^2');
      if (!(await t.click())) throw new Error('rerun failed');
      if (!ggb.exists('P')) throw new Error('P was deleted');
      if (ggb.value('f(3)') !== 9) throw new Error('f(3) = ' + ggb.value('f(3)'));
    }),
  },
  {
    name: 'each question keeps its own objects; a failed rerun keeps the tracker in sync',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { ...RANGE, x: '5' }))) throw new Error('value run failed');
      if (!(await t.run('losning', { k: '80' }))) throw new Error('solve run failed');
      // Switching question and running did not delete the other question's point.
      if (!ggb.exists('A') || !ggb.exists('L')) throw new Error('A or L missing');
      t.set('fn', '2x^');
      if (await t.click()) throw new Error('bad input was accepted');
      t.set('fn', F);
      if (!(await t.run('losning'))) throw new Error('solve rerun failed');
      if (!(await t.run('verdi'))) throw new Error('value rerun failed');
      if (ggb.exists('A_1') || ggb.exists('L_1') || ggb.exists('l_x_1')) throw new Error('duplicate A_1/L_1/l_x_1 created');
      if (ggb.getApplet().getAllObjectNames('line').length !== 2) throw new Error('expected the lines x = 5 and y = 80');
      if (ggb.getApplet().getAllObjectNames('point').length !== 3) throw new Error('expected A plus 2 intersections');
    }),
  },
  {
    name: 'switching cards keeps the function fields',
    run: () => withPanel(async (t) => {
      t.fill({ ...RANGE, name: 'K', X: 'år', Y: 'kr' });
      for (const id of ['regresjon', 'vekst', 'likningssett', 'ekstrem']) t.pick(id);
      for (const [k, v] of Object.entries({ ...RANGE, name: 'K', X: 'år', Y: 'kr' })) {
        if (t.field(k).value !== v) throw new Error(`${k} lost: ${t.field(k).value}`);
      }
    }),
  },
  {
    name: 'bad input leaves construction unchanged',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', RANGE))) throw new Error('first run failed');
      const before = ggb.functionNames();
      t.set('fn', '2x^');
      if (await t.click()) throw new Error('bad input was accepted');
      if (!t.errorShown() || !t.error()) throw new Error('error line not visible');
      if (JSON.stringify(before) !== JSON.stringify(ggb.functionNames())) throw new Error('functions changed');
      if (ggb.value('f(5)') !== 67.5) throw new Error('f was changed');
    }),
  },
  {
    name: 'x outside the range gives a Norwegian message, not NaN (I4)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { fn: F, a: '0', b: '10', x: '12' }))) throw new Error('run failed');
      if (/NaN|null|undefined/.test(t.sentences())) throw new Error('sentence: ' + t.sentences());
      if (!t.errorShown() || t.error() !== 'Funksjonen er ikke definert for x = 12.') throw new Error('error line: ' + t.error());
      if (ggb.exists('A') || ggb.exists('l_x')) throw new Error('undefined point A or its line kept: ' + ggb.allNames());
    }),
  },
  {
    name: 'solve for with no solution in range (I5)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('losning', { ...RANGE, k: '200' }))) throw new Error('run failed');
      if (!t.sentences().includes('Grafen til f og linjen y = 200 skjærer ikke hverandre for x fra 0 til 24.')) throw new Error('sentence: ' + t.sentences());
      if (JSON.stringify(t.question('losning').lastXs) !== '[]') throw new Error('xs');
      if (ggb.getApplet().getAllObjectNames('point').length !== 0) throw new Error('undefined intersection point kept');
    }),
  },
  {
    name: 'typed f(x)= and y= prefixes are stripped (M3)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', { fn: 'g(x) = x^2', a: '0', b: '5' }))) throw new Error('run failed: ' + t.error());
      if (ggb.value('f(3)') !== 9) throw new Error('f(3) = ' + ggb.value('f(3)'));
      t.set('fn', 'y = 2x');
      if (!(await t.click())) throw new Error('rerun failed');
      if (ggb.value('f(3)') !== 6) throw new Error('f(3) = ' + ggb.value('f(3)'));
    }),
  },
  {
    name: 'context sentences (I12)',
    run: () => withPanel(async (t) => {
      t.fill({ ...RANGE, X: 'timer etter kl. 06', Y: 'temperaturen' });
      if (!(await t.run('tegn'))) throw new Error('graph run failed');
      if (!t.sentence().includes('Her er x timer etter kl. 06 og f(x) temperaturen.')) throw new Error('graph: ' + t.sentence());
      if (!(await t.run('verdi', { x: '5' }))) throw new Error('value run failed');
      if (!t.sentence().includes('Når timer etter kl. 06 er 5, er temperaturen 67,5.')) throw new Error('value: ' + t.sentence());
      if (!(await t.run('losning', { k: '80' }))) throw new Error('solve run failed');
      if (t.sentence().includes('Det betyr at')) throw new Error('context for two solutions: ' + t.sentence());
      t.set('fn', '2x+1'); t.set('k', '11');
      if (!(await t.click())) throw new Error('second solve failed');
      if (!t.sentence().includes('Det betyr at temperaturen er 11 når timer etter kl. 06 er 5.')) throw new Error('one-point context: ' + t.sentence());
    }),
  },
  {
    name: 'custom function name K, renamed to M on rerun (item 4)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { ...RANGE, x: '5', name: 'K' }))) throw new Error('run failed: ' + t.error());
      if (!ggb.isFunction('K') || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
      if (!t.sentence().includes('K(5) = 67,5')) throw new Error('sentence: ' + t.sentence());
      if (!ggb.cmd('Q=(2, K(2))')) throw new Error('could not make a dependent');
      t.set('name', 'M');
      if (!(await t.click())) throw new Error('rerun failed: ' + t.error());
      if (ggb.exists('K') || !ggb.isFunction('M')) throw new Error('functions: ' + ggb.functionNames());
      if (!ggb.getApplet().getDefinitionString('Q').includes('M(2)')) throw new Error('dependent Q lost');
      if (runTracker.ownedFunction('funksjon') !== 'M') throw new Error('owned: ' + runTracker.ownedFunction('funksjon'));
      if (!t.sentence().includes('M(5) = 67,5')) throw new Error('sentence: ' + t.sentence());
      t.set('name', ''); t.set('fn', 'x^2');
      if (!(await t.click())) throw new Error('third run failed: ' + t.error());
      if (!ggb.isFunction('M') || ggb.value('M(3)') !== 9 || ggb.exists('f')) throw new Error('functions: ' + ggb.functionNames());
    }),
  },
  {
    name: 'invalid or taken function name changes nothing (item 4, round 2 D)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', RANGE))) throw new Error('first run failed');
      if (!ggb.cmd('K=(1, 1)')) throw new Error('could not make K');
      const before = ggb.getBase64();
      for (const bad of ['x', 'A1', 'xAxis', 'liste1']) {
        t.set('name', bad); t.set('fn', 'x^2');
        if (await t.click()) throw new Error(`name ${bad} accepted`);
        if (t.error() !== 'Ugyldig navn. Bruk f.eks. K eller K_1.') throw new Error('message: ' + t.error());
        if (ggb.getBase64() !== before) throw new Error(`construction changed after ${bad}`);
      }
      t.set('name', 'K');
      if (await t.click()) throw new Error('taken name accepted');
      if (t.error() !== 'Navnet K er allerede i bruk.') throw new Error('message: ' + t.error());
      if (ggb.getBase64() !== before) throw new Error('construction changed after taken name');
      t.set('fn', 'f'); t.set('name', 'x');
      if (!(await t.click())) throw new Error('picking f failed: ' + t.error());
    }),
  },
  {
    name: 'axis labels from the axis-name fields (item 1)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('tegn', { ...RANGE, X: 'timer etter kl. 06', Y: 'temperatur i °C' }))) throw new Error('run failed');
      let ax = ggb.getAxisLabels();
      if (ax.x !== 'timer etter kl. 06' || ax.y !== 'temperatur i °C') throw new Error('labels: ' + JSON.stringify(ax));
      if (JSON.stringify(ggb.axesAtEdge()) !== '{"x":true,"y":false}') throw new Error('edges: ' + JSON.stringify(ggb.axesAtEdge()));
      const b64 = ggb.getBase64();
      const meta = JSON.stringify(runTracker.serialize());
      ggb.newConstruction();
      runTracker.reset();
      if (!(await restoreSaved(b64, meta))) throw new Error('restore offered nothing');
      ax = ggb.getAxisLabels();
      if (ax.x !== 'timer etter kl. 06' || ax.y !== 'temperatur i °C') throw new Error('after restore: ' + JSON.stringify(ax));
      t.set('X', '');
      if (!(await t.click())) throw new Error('second run failed');
      ax = ggb.getAxisLabels();
      if (ax.x !== '' || ax.y !== 'temperatur i °C') throw new Error('after emptying X: ' + JSON.stringify(ax));
      ggb.setAxisLabels('egen', 'temperatur i °C');
      if (!(await t.click())) throw new Error('third run failed');
      if (ggb.getAxisLabels().x !== 'egen') throw new Error('hand label cleared');
      t.fill({ fn: 'x^2 - 5', a: '-5', b: '5' });
      if (!(await t.click())) throw new Error('fourth run failed');
      if (JSON.stringify(ggb.axesAtEdge()) !== '{"x":false,"y":false}') throw new Error('edges: ' + JSON.stringify(ggb.axesAtEdge()));
    }),
  },
  {
    name: 'typed expressions are echoed as typed: f(π/2), y = 1/3 (review 1)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { fn: 'sin(x)', x: 'π/2' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().startsWith('f(π/2) = 1.')) throw new Error('sentence: ' + t.sentence());
      near(ggb.xy('A').x, Math.PI / 2, 1e-12, 'x of A');
      if (!(await t.run('losning', { fn: 'x', a: '0', b: '1', k: '1/3' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().includes('linjen y = 1/3') || !t.sentence().includes('x = 0,33')) throw new Error('sentence: ' + t.sentence());
      if (!(await t.run('verdi', { a: '', b: '', x: '2*pi' }))) throw new Error('run failed: ' + t.error());
      if (!t.sentence().startsWith('f(2·π) =')) throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'question 3, tilbakemelding 3 (a, c): empty function field: message and focus, nothing changed',
    run: () => withPanel(async (t) => {
      for (const k of ['x', 'f(x)=x']) {
        if (await t.run('losning', { fn: '', k })) throw new Error(`run with k = ${k} accepted`);
        if (t.error() !== 'Skriv inn funksjonen fra oppgaven øverst, under «1 · Funksjonen fra oppgaven».') throw new Error('message: ' + t.error());
        if (document.activeElement !== t.field('fn')) throw new Error('focus not moved to the function field');
        if (ggb.allNames().length) throw new Error('construction changed: ' + ggb.allNames());
        t.field('k').focus();
      }
    }),
  },
  {
    name: 'question 3, tilbakemelding 3 (b): f(x) = x and 80, answer outside 0 to 10',
    run: () => withPanel(async (t) => {
      if (!(await t.run('losning', { fn: 'x', k: '80' }))) throw new Error('run failed: ' + t.error());
      const want = 'Grafen til f og linjen y = 80 skjærer ikke hverandre for x fra 0 til 10. Utenfor x fra 0 til 10 skjærer de hverandre når x = 80.';
      if (t.sentence() !== want) throw new Error('sentence: ' + t.sentence());
      if (!ggb.exists('L') || JSON.stringify(t.question('losning').lastOutside.map(Math.round)) !== '[80]') throw new Error('outside: ' + t.question('losning').lastOutside);
      // A typed "f(x) =" in the function field works too.
      if (!(await t.run('losning', { fn: 'f(x)=x', k: '3' }))) throw new Error('prefixed run failed: ' + t.error());
      if (t.sentence() !== 'For x fra 0 til 10 skjærer grafen til f og linjen y = 3 hverandre når x = 3.') throw new Error('sentence: ' + t.sentence());
    }),
  },
  {
    name: 'question 3, tilbakemelding 3 (d): an expression with x is solved as f(x) = g(x)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('losning', { fn: '2x+1', k: 'x' }))) throw new Error('run failed: ' + t.error());
      if (!ggb.isFunction('g') || ggb.value('g(3)') !== 3) throw new Error('g: ' + ggb.allNames());
      const want = 'Grafen til f og grafen til g skjærer ikke hverandre for x fra 0 til 10. Utenfor x fra 0 til 10 skjærer de hverandre når x = -1.';
      if (t.sentence() !== want) throw new Error('sentence: ' + t.sentence());
      if (!t.sentences().includes('Jeg har tegnet g(x) = x og funnet skjæringspunktene med grafen til f i GeoGebra.')) throw new Error('example: ' + t.sentences());
      // With a domain, prefixes stripped: y = x^2 against x + 2 on -5..5 meets at -1 and 2.
      if (!(await t.run('losning', { fn: 'x+2', a: '-5', b: '5', k: 'y = x^2' }))) throw new Error('second run failed: ' + t.error());
      if (t.sentence() !== 'Grafen til f og grafen til g skjærer hverandre når x = -1 og x = 2.') throw new Error('sentence: ' + t.sentence());
      if (ggb.functionNames().length !== 2 || ggb.value('g(3)') !== 9) throw new Error('g not redefined in place: ' + ggb.functionNames());
      if (ggb.getApplet().getAllObjectNames('point').length !== 2) throw new Error('points: ' + ggb.allNames());
      // Back to a number: g is not needed any more.
      if (!(await t.run('losning', { k: '6' }))) throw new Error('number run failed: ' + t.error());
      if (ggb.exists('g') || t.sentence() !== 'Grafen til f og linjen y = 6 skjærer hverandre når x = 4.') throw new Error('after number: ' + ggb.allNames() + ' ' + t.sentence());
      // Something that is neither a number nor an expression in x says so.
      if (await t.run('losning', { k: 'abc' })) throw new Error('abc accepted');
      if (t.error() !== 'Skriv inn verdien for f(x) som et tall, eller et uttrykk med x.') throw new Error('message: ' + t.error());
      if (await t.run('losning', { k: '' })) throw new Error('empty accepted');
      if (t.error() !== 'Skriv inn tallet f(x) skal være lik, f.eks. 80.') throw new Error('message: ' + t.error());
      const label = t.host.querySelector('label[for$="-losning-k"]');
      if (!label || label.textContent !== 'y = f(x) skal være lik') throw new Error('label: ' + (label && label.textContent));
      if (!label.parentElement.textContent.includes('Skriv tallet y skal være lik, f.eks. 80. Selve funksjonen skriver du øverst.')) throw new Error('hint missing');
    }),
  },
  {
    name: 'the error line is in view in the real sidebar (tilbakemelding 3)',
    async run() {
      await window.__hexgebraStartup;
      const p = window.__hexgebraPanel();
      const side = document.getElementById('sidebar');
      const fnInput = side.querySelector('[data-field="fn"]');
      const k = side.querySelector('[data-field="k"]');
      const before = p.selected;
      const old = [fnInput.value, k.value];
      try {
        p.select('losning');
        fnInput.value = '';
        k.value = 'x';
        side.scrollTop = 0;
        side.querySelector('[data-action="run"]').click();
        if (await p.lastRun) throw new Error('run accepted');
        const e = side.querySelector('.panel .error-line');
        const r = e.getBoundingClientRect();
        const s = side.getBoundingClientRect();
        if (e.hidden || !e.textContent) throw new Error('no message');
        if (r.top < s.top || r.bottom > s.bottom + 1) throw new Error(`message out of view: ${r.top}-${r.bottom} in ${s.top}-${s.bottom}`);
      } finally {
        [fnInput.value, k.value] = old;
        p.select(before);
      }
    },
  },
  {
    name: 'refused commands leave no GeoGebra error box; same function and equations are explained (round 3 review)',
    run: () => withPanel(async (t) => {
      const boxes = () => document.querySelectorAll('.dialogComponent, .gwt-DialogBox').length;
      const before = boxes();
      if (await t.run('losning', { fn: 'x^2', k: 'x+' })) throw new Error('x+ accepted');
      if (t.error() !== 'GeoGebra forsto ikke uttrykket. Sjekk at det er skrevet riktig.') throw new Error('message: ' + t.error());
      if (boxes() !== before) throw new Error('GeoGebra error box left open');
      // The student's own typing still gets GeoGebra's feedback: the setting is on again.
      for (const k of ['f(x)', 'x^2', 'y = x*x']) {
        if (await t.run('losning', { k })) throw new Error(`${k} accepted`);
        if (t.error() !== 'Begge sider er den samme funksjonen.') throw new Error(`${k}: ` + t.error());
        if (ggb.exists('g')) throw new Error('g left: ' + ggb.allNames());
      }
      const failures = ggb.cmdFailureCount();
      if (await t.run('losning', { k: 'x=3' })) throw new Error('x=3 accepted');
      if (t.error() !== 'Skriv inn verdien for f(x) som et tall, eller et uttrykk med x.') throw new Error('message: ' + t.error());
      if (ggb.cmdFailureCount() !== failures) throw new Error('GeoGebra was asked');
    }),
  },
  {
    name: 'the regression window is closed only by a run that passed its checks (round 3 review)',
    run: () => withPanel(async (t) => {
      t.pick('regresjon');
      t.question('regresjon').setRows([[0, 1], [1, 3], [2, 5]]);
      if (!(await t.question('regresjon').showWindow())) throw new Error('window failed: ' + t.error());
      if (await t.run('losning', { fn: 'x', k: '' })) throw new Error('empty k accepted');
      if (!ggb.dataAnalysisState().open) throw new Error('window closed by a refused run');
      if (!(await t.run('losning', { k: '2' }))) throw new Error('run failed: ' + t.error());
      if (ggb.dataAnalysisState().open) throw new Error('window still open over the graph');
      ggb.setPerspective('AG');
    }),
  },
]);

