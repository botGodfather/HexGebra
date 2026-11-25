import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerClip } from '../src/lib/clipboard.js';

test('the answer part is underlined in the HTML for Word, the plain text is the sentence', () => {
  const c = answerClip('Jeg har tegnet linjen y = 80. Grafen og linjen skjærer når x = 7,1.', 'Grafen og linjen skjærer når x = 7,1.');
  assert.equal(c.text, 'Jeg har tegnet linjen y = 80. Grafen og linjen skjærer når x = 7,1.');
  assert.ok(c.html.includes('Jeg har tegnet linjen y = 80. <u>Grafen og linjen skjærer når x = 7,1.</u>'));
});

test('no answer, or one the text does not end with: nothing is underlined; < and & are escaped', () => {
  assert.ok(!answerClip('f(x) < 3 & mer', '').html.includes('<u>'));
  assert.ok(answerClip('f(x) < 3 & mer', '').html.includes('f(x) &lt; 3 &amp; mer'));
  assert.ok(!answerClip('A. B.', 'C.').html.includes('<u>'));
});
