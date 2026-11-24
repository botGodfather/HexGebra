// One in-app Norwegian yes/no dialog (replaces window.confirm, which shows English buttons).
// askUser({ text, yes, no, danger, focus }) resolves true for "yes", false for "no" / Escape.
// Dialogs are shown one at a time; a second request waits for the first to be answered.

let answerForTest = null;
let queue = Promise.resolve();

// Selftests: fn(text) answers instead of showing the dialog. Pass null to restore the real one.
export function setDialogAnswerForTest(fn) { answerForTest = fn; }

export function isDialogOpen() { return !!document.querySelector('.dialog-backdrop'); }

export function askUser(opts) {
  if (answerForTest) {
    try { return Promise.resolve(answerForTest(opts.text, opts)).then(Boolean); } catch (e) { return Promise.reject(e); }
  }
  const result = queue.then(() => show(opts));
  queue = result.then(() => {}, () => {});
  return result;
}

function show({ text, yes = 'Ja', no = 'Avbryt', danger = false, focus }) {
  return new Promise((resolve) => {
    const previous = document.activeElement;
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    const box = document.createElement('div');
    box.className = 'dialog';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    const p = document.createElement('p');
    p.className = 'dialog-text';
    p.textContent = text;
    const row = document.createElement('div');
    row.className = 'dialog-buttons';
    const noBtn = document.createElement('button');
    noBtn.type = 'button';
    noBtn.className = 'dialog-no';
    noBtn.textContent = no;
    const yesBtn = document.createElement('button');
    yesBtn.type = 'button';
    yesBtn.className = 'dialog-yes ' + (danger ? 'danger' : 'primary');
    yesBtn.textContent = yes;
    row.append(noBtn, yesBtn);
    box.append(p, row);
    backdrop.append(box);

    function done(answer) {
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
      if (previous && previous.isConnected && typeof previous.focus === 'function') {
        try { previous.focus(); } catch { /* ignore */ }
      }
      resolve(answer);
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        done(false);
      } else if (e.key === 'Tab') {
        e.preventDefault(); e.stopPropagation();
        (document.activeElement === yesBtn ? noBtn : yesBtn).focus();
      } else if (e.key === 'Enter') {
        // Enter is the focused button, and never reaches the page behind.
        e.preventDefault(); e.stopPropagation();
        done(document.activeElement === yesBtn);
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        e.stopPropagation();
      }
    }
    yesBtn.addEventListener('click', () => done(true));
    noBtn.addEventListener('click', () => done(false));
    document.addEventListener('keydown', onKey, true);
    document.body.append(backdrop);
    // The safe button: "no" for a destructive question, "yes" otherwise (unless told).
    (focus === 'yes' || (focus !== 'no' && !danger) ? yesBtn : noBtn).focus();
  });
}
