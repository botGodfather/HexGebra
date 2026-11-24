// Selftests for the sidebar panel itself: the cards and the symbol buttons.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';
import { withPanel, near } from './selftestPanel.js';

const TITLES = [
  'Tegn grafen', 'Finn y-verdien når x = …', 'Når er y = f(x) lik …?', 'Når er f(x) over/under …?',
  'Høyeste / laveste verdi', 'Gjennomsnittlig vekstfart', 'Momentan vekstfart', 'Når er to grafer like?',
  'Funksjon fra to punkter', 'Finn modell fra tabell (regresjon)', 'Er modellen god? Gyldighetsområde',
  'Systematisk oversikt (regneark)', 'Vekstfaktor og prosent', 'To ukjente (likningssett)',
];
const IDS = ['tegn', 'verdi', 'losning', 'ulikhet', 'ekstrem', 'snittvekst', 'momentan', 'skjaering', 'topunkt',
  'regresjon', 'modell', 'oversikt', 'vekst', 'likningssett'];
const EXAMPLES = {
  verdi: 'Hvor mye er det etter 7 år?',
  ulikhet: 'Hvor mange døgn var temperaturen over 0 °C?',
  topunkt: 'Fra 290 000 til 340 000 på 8 måneder',
  modell: 'Vis at K er en god modell. Vurder gyldighetsområdet.',
  oversikt: 'Lag en systematisk oversikt … for at volumet blir størst',
};

// Clicks a symbol button the way a mouse does (mousedown, then click).
function press(bar, label) {
  const btn = bar.querySelector(`[data-symbol="${label}"]`);
  if (!btn) throw new Error('no button ' + label);
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  btn.dispatchEvent(down);
  if (!down.defaultPrevented) throw new Error('mousedown not cancelled: the field would lose focus');
  btn.click();
}

registerCases('panel', [
  {
    name: 'fourteen question cards in order, exactly one selected, the sidebar headings',
    run: () => withPanel(async (t) => {
      const cards = [...t.host.querySelectorAll('.card')];
      const titles = cards.map((c) => c.querySelector('.card-title').textContent);
      if (JSON.stringify(titles) !== JSON.stringify(TITLES)) throw new Error('titles: ' + JSON.stringify(titles));
      if (cards.map((c) => c.querySelector('.badge').textContent).join() !== '1,2,3,4,5,6,7,8,9,10,11,12,13,14') throw new Error('badges');
      if (cards.map((c) => c.dataset.question).join() !== IDS.join()) throw new Error('ids: ' + cards.map((c) => c.dataset.question));
      for (const [id, ex] of Object.entries(EXAMPLES)) {
        if (t.host.querySelector(`[data-question="${id}"] .card-example`).textContent !== `«${ex}»`) throw new Error('example of ' + id);
      }
      if (!cards.every((c) => /^«.+»$/.test(c.querySelector('.card-example').textContent))) throw new Error('examples');
      t.pick('momentan');
      if (t.host.querySelectorAll('.card.selected').length !== 1) throw new Error('not exactly one selected');
      if (t.host.querySelector('[data-question="momentan"] .card-body').hidden) throw new Error('fields of the selected card hidden');
      if (!t.host.querySelector('[data-question="snittvekst"] .card-body').hidden) throw new Error('fields of another card shown');
      const h2 = [...t.host.querySelectorAll('h2')].map((h) => h.textContent);
      if (JSON.stringify(h2) !== JSON.stringify(['1 · Funksjonen fra oppgaven', '2 · Hva spør oppgaven om?'])) throw new Error('headings: ' + h2);
      if (t.host.querySelector('[data-action="run"]').textContent !== 'Gjør det i GeoGebra') throw new Error('button text');
      t.pick('likningssett');
      for (const k of ['fn', 'name', 'a', 'b', 'X', 'Y']) if (!t.field(k).disabled) throw new Error(k + ' enabled for likningssett');
    }),
  },
  {
    name: 'sentences belong to their question: switching cards shows each one its own',
    run: () => withPanel(async (t) => {
      if (!(await t.run('verdi', { fn: 'x^2', x: '3' }))) throw new Error('run failed');
      const s = t.sentence();
      t.pick('losning');
      if (t.sentence() !== '') throw new Error('other question shows ' + t.sentence());
      t.pick('verdi');
      if (t.sentence() !== s) throw new Error('sentence lost');
    }),
  },
  {
    name: 'a remembered answer is dropped when the function changes (review 2)',
    run: () => withPanel(async (t) => {
      if (!(await t.run('snittvekst', { fn: 'x^2', x1: '1', x2: '3' }))) throw new Error('Q5 failed');
      t.set('fn', 'x^3');
      if (!(await t.run('ekstrem'))) throw new Error('Q4 failed: ' + t.error());
      t.pick('snittvekst');
      if (t.sentence() !== '') throw new Error('stale sentence shown: ' + t.sentence());
      // Typing in section 1 also drops the remembered answers.
      if (!(await t.run('verdi', { x: '2' }))) throw new Error('Q2 failed');
      t.pick('tegn');
      const fn = t.field('fn');
      fn.value = 'x^4';
      fn.dispatchEvent(new Event('input', { bubbles: true }));
      t.pick('verdi');
      if (t.sentence() !== '') throw new Error('stale sentence after typing: ' + t.sentence());
      // An unchanged function keeps its answer.
      if (!(await t.run('verdi'))) throw new Error('Q2 rerun failed');
      const s = t.sentence();
      t.pick('ekstrem');
      t.pick('verdi');
      if (t.sentence() !== s) throw new Error('answer lost: ' + t.sentence());
    }),
  },
  {
    name: 'π from the symbol bar: f(x) = π*x^2 gives f(1) = π (round 2 C)',
    run: () => withPanel(async (t) => {
      t.pick('verdi');
      const fn = t.field('fn');
      fn.value = '';
      fn.focus();
      const bar = fn.closest('.field').querySelector('.symbol-bar');
      press(bar, 'π');
      if (fn.value !== 'π' || document.activeElement !== fn) throw new Error('after π: ' + fn.value);
      fn.value += '*x';
      fn.setSelectionRange(fn.value.length, fn.value.length);
      press(bar, 'x²');
      if (fn.value !== 'π*x^2') throw new Error('field: ' + fn.value);
      t.set('x', '1');
      if (!(await t.click())) throw new Error('run failed: ' + t.error());
      near(ggb.value('f(1)'), Math.PI, 1e-9, 'f(1)');
      if (!t.sentence().startsWith('f(1) = 3,14.')) throw new Error('sentence: ' + t.sentence());
      // The bar inserts into the math field that last had focus, also from another bar.
      const x = t.field('x');
      x.value = '';
      x.focus();
      press(bar, 'π');
      x.value += '/2';
      if (!(await t.click())) throw new Error('run with x = π/2 failed: ' + t.error());
      near(ggb.xy('A').x, Math.PI / 2, 1e-9, 'x of A');
    }),
  },
  {
    name: 'symbol buttons √, brøk, e and % work in GeoGebra',
    run: () => withPanel(async (t) => {
      t.pick('verdi');
      const fn = t.field('fn');
      const bar = fn.closest('.field').querySelector('.symbol-bar');
      fn.value = '';
      fn.focus();
      press(bar, 'brøk');
      fn.setRangeText('1', fn.selectionStart, fn.selectionEnd, 'end');
      // Cursor is now inside the first ( ): jump to the second and type 2.
      fn.setSelectionRange(5, 5);
      fn.setRangeText('2', 5, 5, 'end');
      fn.setSelectionRange(fn.value.length, fn.value.length);
      fn.setRangeText('*', fn.value.length, fn.value.length, 'end');
      press(bar, '√');
      fn.setRangeText('x', fn.selectionStart, fn.selectionEnd, 'end');
      fn.setSelectionRange(fn.value.length, fn.value.length);
      fn.setRangeText('+', fn.value.length, fn.value.length, 'end');
      press(bar, 'e');
      fn.setRangeText('+50', fn.value.length, fn.value.length, 'end');
      press(bar, '%');
      if (fn.value !== '(1)/(2)*sqrt(x)+ℯ+50%') throw new Error('field: ' + fn.value);
      t.set('x', '4');
      if (!(await t.click())) throw new Error('run failed: ' + t.error());
      near(ggb.value('f(4)'), 1 + Math.E + 0.5, 1e-9, 'f(4)');
    }),
  },
  {
    name: 'section 1 says that f(x) is y (tilbakemelding 4 D)',
    run: () => withPanel(async (t) => {
      const fn = t.field('fn');
      const label = t.host.querySelector(`label[for="${fn.id}"]`);
      if (!label || label.textContent !== 'y = f(x) =') throw new Error('label: ' + (label && label.textContent));
      const hints = [...fn.closest('.field').querySelectorAll('.hint')].map((e) => e.textContent);
      if (!hints.includes('f(x) er det samme som y: verdien du får på y-aksen. Skriv x^2 for x². Komma eller punktum går bra.')) throw new Error('hint: ' + hints);
      const k = t.field('k');
      const kl = t.host.querySelector(`label[for="${k.id}"]`);
      if (kl.textContent !== 'y = f(x) skal være lik') throw new Error('k label: ' + kl.textContent);
      if (!kl.parentElement.textContent.includes('Skriv tallet y skal være lik, f.eks. 80. Selve funksjonen skriver du øverst.')) throw new Error('k hint');
    }),
  },
  {
    name: 'Hexline purple: accent buttons and selected card, no emoji (tilbakemelding 4 B)',
    async run() {
      await window.__hexgebraStartup;
      const side = document.getElementById('sidebar');
      const shot = document.getElementById('screenshot');
      if (shot.textContent !== 'Ta skjermbilde') throw new Error('screenshot text: ' + shot.textContent);
      const css = getComputedStyle(document.documentElement);
      const want = { '--accent': '#6d4aff', '--accent-hover': '#7552ff', '--accent-soft': '#efeaff' };
      for (const [k, v] of Object.entries(want)) if (css.getPropertyValue(k).trim().toLowerCase() !== v) throw new Error(k + ': ' + css.getPropertyValue(k));
      const accent = 'rgb(109, 74, 255)';
      const bgOf = (e) => getComputedStyle(e).backgroundColor;
      if (bgOf(shot) !== accent || getComputedStyle(shot).color !== 'rgb(255, 255, 255)') throw new Error('screenshot button: ' + bgOf(shot));
      const run = side.querySelector('[data-action="run"]');
      if (bgOf(run) !== accent || getComputedStyle(run).color !== 'rgb(255, 255, 255)') throw new Error('run button: ' + bgOf(run));
      const card = side.querySelector('.card.selected');
      if (getComputedStyle(card).borderTopColor !== accent) throw new Error('selected card border: ' + getComputedStyle(card).borderTopColor);
      if (bgOf(card.querySelector('.card-head')) !== 'rgb(239, 234, 255)') throw new Error('selected card background');
      if (bgOf(card.querySelector('.badge')) !== accent) throw new Error('badge');
      // Secondary buttons stay neutral.
      for (const b of [document.getElementById('new-task'), side.querySelector('.sym'), side.querySelector('[data-action="regression-window"]')]) {
        if (bgOf(b) === accent) throw new Error('secondary button is purple: ' + b.textContent);
      }
      if (/\p{Extended_Pictographic}/u.test(side.textContent)) throw new Error('emoji in the sidebar');
    },
  },
  {
    name: 'axis tip in the header (tilbakemelding 3)',
    async run() {
      const tip = document.querySelector('#sidebar .header .axis-tip');
      if (!tip || tip.textContent !== 'Tips: Hold inne Shift og dra i en akse for å endre hvor mye av aksen som vises.') throw new Error('tip: ' + (tip && tip.textContent));
      if (tip.hidden || tip.offsetParent === null) throw new Error('tip hidden');
    },
  },
]);

