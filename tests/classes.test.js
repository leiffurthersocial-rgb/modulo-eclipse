import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLASSES } from '../src/fight/classes.js';
import { ROSTER } from '../src/fighters/roster.js';

const duel = readFileSync('src/fight/duel.js', 'utf8');

test('every class has an answer of its own to a move it has seen too often', () => {
  const answers = Object.values(CLASSES).map((c) => c.answer);
  expect(new Set(answers).size).toBe(answers.length);
  for (const a of answers) expect(duel, a).toMatch(new RegExp(`\\n    ${a}\\(A, D`));
});

test('ties are of a kind that exists', () => {
  const ties = Object.values(ROSTER).flatMap((K) => K.arts.map((o) => o.tie).filter(Boolean));
  expect(ties.length).toBeGreaterThan(0);
  for (const t of ties) expect(['body', 'floor']).toContain(t);
});
