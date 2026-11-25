// The text a "Kopier" button puts on the clipboard: plain text, and HTML for Word in which the answer
// part of the sentence is underlined (the exam's "sett strek under svaret"). Pure logic.

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// text: the whole sentence; answer: the part of it to underline (where text ends with it), or ''.
// Returns { text, html }.
export function answerClip(text, answer = '') {
  const t = String(text);
  const a = String(answer || '');
  let html;
  if (a && t.endsWith(a)) {
    const method = t.slice(0, t.length - a.length);
    html = `${escape(method)}<u>${escape(a)}</u>`;
  } else {
    html = escape(t);
  }
  return { text: t, html: `<span style="font-family: Calibri, sans-serif; font-size: 11pt">${html}</span>` };
}
