import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/fighters/roster.js';
import { MIX } from '../src/fight/mix.js';

const ids = Object.keys(ROSTER),
  all = Object.entries(MIX).flatMap(([by, list]) => Object.entries(list).map(([on, m]) => [by, on, m]));

describe('powers on somebody they were not made for', () => {
  it('only names powers that exist, never the same on itself', () => {
    for (const [by, on, m] of all) {
      expect(ids).toContain(by);
      expect(ids).toContain(on);
      expect(by).not.toBe(on);
      for (const k of m.look) expect([...ids, 'snow']).toContain(k);
    }
  });

  it('keeps what stands over a fighter short', () => {
    for (const [by, on, m] of all) expect(m.say.length, `${by} on ${on}`).toBeLessThan(22);
  });

  it('is good for as many as it is bad for, more or less', () => {
    const score = Object.fromEntries(ids.map((c) => [c, 0]));
    for (const [by, on, m] of all) {
      const good = m.none || m.heal || m.tire < 0 ? -1 : 1;
      score[by] += good;
      score[on] -= good;
    }
    for (const c of ids) expect(Math.abs(score[c]), `${c} ${score[c]}`).toBeLessThan(9);
  });
});
