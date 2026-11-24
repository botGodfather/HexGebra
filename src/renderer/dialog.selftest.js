// Selftest: the real dialog renders Norwegian buttons, Escape answers no, nothing is left behind.
import { registerCases } from './selftest.js';
import { askUser, setDialogAnswerForTest } from './dialog.js';

const press = (key) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

registerCases('dialog', [
  {
    name: 'dialog shows Norwegian buttons, Escape answers no, no DOM left',
    async run() {
      setDialogAnswerForTest(null);
      const p = askUser({ text: 'Vil du hente tilbake det du jobbet med sist?', yes: 'Hent tilbake', no: 'Start tomt' });
      await sleep(0);
      const buttons = [...document.querySelectorAll('.dialog-backdrop .dialog button')].map((b) => b.textContent);
      if (buttons.join('|') !== 'Start tomt|Hent tilbake') throw new Error('buttons: ' + buttons.join('|'));
      if (document.activeElement?.textContent !== 'Hent tilbake') throw new Error('focus not on the safe button');
      press('Escape');
      if ((await p) !== false) throw new Error('Escape did not answer no');
      if (document.querySelector('.dialog-backdrop')) throw new Error('dialog left in the DOM');
    },
  },
  {
    name: 'danger dialog focuses "no"; Enter answers the focused button; one at a time',
    async run() {
      setDialogAnswerForTest(null);
      const first = askUser({ text: 'Første?', yes: 'Ja, start på nytt', no: 'Avbryt', danger: true });
      const second = askUser({ text: 'Andre?', yes: 'Ja', no: 'Nei' });
      await sleep(0);
      if (document.querySelectorAll('.dialog-backdrop').length !== 1) throw new Error('more than one dialog open');
      if (document.activeElement?.textContent !== 'Avbryt') throw new Error('danger dialog: focus not on Avbryt');
      press('Enter');
      if ((await first) !== false) throw new Error('Enter on Avbryt did not answer no');
      await sleep(0);
      const t = document.querySelector('.dialog-text')?.textContent;
      if (t !== 'Andre?') throw new Error('second dialog did not follow: ' + t);
      document.querySelector('.dialog-yes').click();
      if ((await second) !== true) throw new Error('clicking yes did not answer true');
      if (document.querySelector('.dialog-backdrop')) throw new Error('dialog left in the DOM');
    },
  },
]);
