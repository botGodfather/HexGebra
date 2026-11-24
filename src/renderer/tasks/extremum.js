// Question 5 "Høyeste / laveste verdi": turning points and the largest/smallest value of f on the
// domain (or the default range 0 to 10).
import * as ggb from '../ggb.js';
import { registerQuestion } from '../tasks.js';
import { extremum, pointOnGraph } from '../../lib/commands.js';
import { extremumSentence, outsideTurningNote } from '../../lib/sentences.js';
import { classifyExtremes, turningKind } from '../../lib/extremes.js';
import { runFunctionQuestion, viewFunctions, freeLabel, searchOutside } from './graph.js';

const H = 1e-4;

registerQuestion({
  id: 'ekstrem',
  n: 5,
  title: 'Høyeste / laveste verdi',
  example: 'Toppunkt, bunnpunkt, størst mulig volum',
  create(body, env) {
    const q = {
      lastResult: null,
      lastOutside: null,
      run: () => runFunctionQuestion(env, 'ekstrem', {
        interval: true,
        act({ name, fn, d, created }) {
          const { lo: a, hi: b, isDefault } = fn.domain;
          viewFunctions([name], a, b);
          const turning = [];
          for (const l of ggb.cmdLabels(extremum(name, a, b))) {
            const p = ggb.xy(l);
            if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { ggb.del(l); continue; }
            const left = ggb.value(`${name}(${p.x - H})`);
            const right = ggb.value(`${name}(${p.x + H})`);
            // A neighbour outside [a, b] is undefined: not an interior turning point, the endpoint logic covers it.
            if (!Number.isFinite(left) || !Number.isFinite(right)) { ggb.del(l); continue; }
            // Flat or inflection points are neither: drop them rather than guess.
            const kind = turningKind(left, p.y, right);
            if (!kind) { ggb.del(l); continue; }
            created.push(l);
            turning.push({ x: p.x, y: p.y, kind });
          }
          turning.sort((p, r) => p.x - r.x);
          // f(a) or f(b) is undefined when an existing function is narrower than [a, b]: classifyExtremes then reports no end.
          const fa = ggb.value(`${name}(${a})`);
          const fb = ggb.value(`${name}(${b})`);
          const result = classifyExtremes({ turning, a, fa, b, fb });
          for (const e of [result.maxAtEnd, result.minAtEnd]) {
            if (!e) continue;
            const label = freeLabel('E');
            ggb.cmd(pointOnGraph(label, name, e.x)); // symbolic (a, f(a)), so it follows f
            created.push(label);
          }
          q.lastResult = result;
          // With the default range, turning points outside 0..10 are mentioned in the note.
          const outside = !isDefault ? [] : searchOutside((u, v) => extremum(name, u, v), a, b)
            .map((p) => ({ ...p, kind: turningKind(ggb.value(`${name}(${p.x - H})`), p.y, ggb.value(`${name}(${p.x + H})`)) }))
            .filter((p) => p.kind);
          q.lastOutside = outside;
          const notes = [];
          if (!(Number.isFinite(fa) && Number.isFinite(fb))) notes.push('Funksjonen er ikke definert i hele intervallet, så endepunktene er ikke tatt med.');
          if (outside.length) notes.push(outsideTurningNote(outside, d, a, b));
          const note = notes.join(' ');
          return { note, sentence: extremumSentence({ name, result, a, b, d, X: fn.X, Y: fn.Y, defaultRange: isDefault }) };
        },
      }),
    };
    return q;
  },
});
