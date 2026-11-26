// Selftests for the sidebar panel itself: the cards and the symbol buttons.
import { registerCases } from './selftest.js';
import * as ggb from './ggb.js';
import { withPanel, near } from './selftestPanel.js';

const TITLES = [
  'Tegn grafen', 'Finn y-verdien når x = …', 'Når er f(x) lik …?', 'Når er f(x) over/under …?',
  'Høyeste / laveste verdi', 'Stigningstall', 'Gjennomsnittlig vekstfart', 'Momentan vekstfart', 'Når er to grafer like?',
  'Funksjon fra to punkter', 'Regresjonsanalyse (finn modell fra tabell)', 'Er modellen god? Gyldighetsområde',
  'Systematisk oversikt (regneark)', 'Vekstfaktor og prosent', 'To ukjente (likningssett)',
];
const IDS = ['tegn', 'verdi', 'losning', 'ulikhet', 'ekstrem', 'stigning', 'snittvekst', 'momentan', 'skjaering', 'topunkt',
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
    name: 'points get the next letter and show name and value; the algebra view is sorted by object type (tilbakemelding 5)',
    run: () => withPanel(async (t) => {
      if (ggb.algebraSort() !== ggb.ALGEBRA_SORT_TYPE) throw new Error('sort: ' + ggb.algebraSort());
      if (!(await t.run('snittvekst', { fn: 'x^2', x1: '1', x2: '3' }))) throw new Error('run failed: ' + t.error());
      const a = ggb.getApplet();
      const points = Array.from(a.getAllObjectNames('point')).sort();
      if (points.join() !== 'A,B') throw new Error('points: ' + points);
      for (const p of points) if (a.getLabelStyle(p) !== 1 || !a.getLabelVisible(p)) throw new Error(`${p}: label style ${a.getLabelStyle(p)}`);
      // A point the student makes gets name and value too, and the next letter.
      ggb.cmd('(7, 7)');
      if (!ggb.exists('C') || a.getLabelStyle('C') !== 1) throw new Error('own point: ' + ggb.allNames());
      // After GeoGebra's own "Ny" the defaults come back on the next run.
      ggb.newConstruction();
      if (!(await t.run('verdi', { fn: 'x^2', x: '2' }))) throw new Error('value run failed: ' + t.error());
      if (ggb.algebraSort() !== ggb.ALGEBRA_SORT_TYPE || a.getLabelStyle('A') !== 1) throw new Error('defaults after new: ' + ggb.algebraSort() + ', label style of A: ' + a.getLabelStyle('A'));
    }),
  },
  {
    name: 'fifteen question cards in order, exactly one selected, the sidebar headings',
    run: () => withPanel(async (t) => {
      const cards = [...t.host.querySelectorAll('.card')];
      const titles = cards.map((c) => c.querySelector('.card-title').textContent);
      if (JSON.stringify(titles) !== JSON.stringify(TITLES)) throw new Error('titles: ' + JSON.stringify(titles));
      if (cards.map((c) => c.querySelector('.badge').textContent).join() !== '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15') throw new Error('badges');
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
      if (!t.sentence().includes('f(1) = 3,14.')) throw new Error('sentence: ' + t.sentence());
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
    name: 'section 1 is labelled f(x) =, without y (tilbakemelding 12)',
    run: () => withPanel(async (t) => {
      const fn = t.field('fn');
      const label = t.host.querySelector(`label[for="${fn.id}"]`);
      if (!label || label.textContent !== 'f(x) =') throw new Error('label: ' + (label && label.textContent));
      const hints = [...fn.closest('.field').querySelectorAll('.hint')].map((e) => e.textContent);
      if (!hints.includes('Skriv x^2 for x². Komma eller punktum går bra.')) throw new Error('hint: ' + hints);
      const k = t.field('k');
      const kl = t.host.querySelector(`label[for="${k.id}"]`);
      if (kl.textContent !== 'f(x) skal være lik') throw new Error('k label: ' + kl.textContent);
      if (!kl.parentElement.textContent.includes('Skriv tallet f(x) skal være lik, f.eks. 80. Selve funksjonen skriver du øverst.')) throw new Error('k hint');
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
    name: 'axis tip in the header (tilbakemelding 3), hidden with × and shown again with i',
    async run() {
      const text = 'Tips: Hold inne Shift og dra i en akse for å endre hvor mye av aksen som vises.';
      const tip = document.querySelector('#sidebar .axis-tip');
      const open = document.getElementById('show-tip');
      if (!tip || tip.querySelector('span').textContent !== text) throw new Error('tip: ' + (tip && tip.textContent));
      // Shown at first (the selftest profile is empty), with no "i" button.
      if (tip.hidden || tip.offsetParent === null) throw new Error('tip hidden');
      if (!open.hidden) throw new Error('i button shown while the tip is');
      try {
        document.getElementById('hide-tip').click();
        if (!tip.hidden || open.hidden || open.offsetParent === null) throw new Error('× did not hide the tip');
        if (open.title !== text) throw new Error('i title: ' + open.title);
        if (localStorage.getItem('hexgebra.axisTipHidden') !== '1') throw new Error('hidden tip not saved');
        // The header row still fits in the sidebar with the i button in it.
        const row = document.querySelector('#sidebar .header-row');
        if (row.scrollWidth > row.clientWidth) throw new Error(`header row overflows: ${row.scrollWidth} > ${row.clientWidth}`);
      } finally {
        open.click();
      }
      if (tip.hidden || !open.hidden || localStorage.getItem('hexgebra.axisTipHidden') !== '0') throw new Error('i did not show the tip again');
    },
  },
  {
    name: 'the header with Ta skjermbilde, Desimaler and Ny oppgave stays at the top when the sidebar scrolls (tilbakemelding 5)',
    async run() {
      await window.__hexgebraStartup;
      const side = document.getElementById('sidebar');
      const header = side.querySelector('.header');
      const old = side.scrollTop;
      try {
        side.scrollTop = 600;
        if (side.scrollTop < 100) throw new Error('the sidebar did not scroll: ' + side.scrollTop);
        const top = header.getBoundingClientRect().top - side.getBoundingClientRect().top;
        if (Math.abs(top) > 1) throw new Error('header moved: ' + top);
        // Nothing scrolls over it: the element at the screenshot button is the button.
        const r = document.getElementById('screenshot').getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit !== document.getElementById('screenshot')) throw new Error('screenshot button covered by ' + (hit && hit.className));
      } finally { side.scrollTop = old; }
    },
  },
  {
    name: 'cards in four groups, the example shown on the selected card only, answers under the button',
    run: () => withPanel(async (t) => {
      const groups = [...t.host.querySelectorAll('.cards > .card-group')].map((g) => g.textContent);
      if (JSON.stringify(groups) !== JSON.stringify(['Lese av grafen', 'Stigningstall, vekstfart og to grafer', 'Modeller og tabeller', 'Prosent og likninger'])) throw new Error('groups: ' + groups);
      // Each group heading comes right before its first question.
      const firsts = [...t.host.querySelectorAll('.cards > .card-group')].map((g) => g.nextElementSibling.dataset.n);
      if (firsts.join() !== '1,6,10,14') throw new Error('first questions: ' + firsts);
      if (t.host.querySelector('[data-question="tegn"] .card-head').title !== 'Tegn grafen til f for x mellom 0 og 24') throw new Error('example tooltip');
      // The sidebar's styles only apply in the real sidebar (the selftest host is outside it).
      await window.__hexgebraStartup;
      const side = document.getElementById('sidebar');
      const shown = (card) => card.querySelector('.card-example').getClientRects().length > 0;
      const selected = side.querySelector('.card.selected');
      const other = side.querySelector('.card:not(.selected)');
      if (!shown(selected) || shown(other)) throw new Error('example shown on the wrong cards');
      // The sentences sit in the sticky run area, right under the button and the error line.
      const area = side.querySelector('.run-area');
      if ([...area.children].map((c) => c.className).join() !== 'run-btn primary,error-line,sentences') throw new Error('run area: ' + [...area.children].map((c) => c.className));
      if (getComputedStyle(area).position !== 'sticky') throw new Error('run area not sticky');
    }),
  },
]);

