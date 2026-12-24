import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/fighters/roster.js';
import { INSTINCTS } from '../src/fight/instincts.js';

const ids = Object.keys(ROSTER);

describe('instincts', () => {
  it('names powers and plans that exist, and says so briefly', () => {
    for (const [who, list] of Object.entries(INSTINCTS)) {
      expect(ids).toContain(who);
      for (const [foe, { say, ...plans }] of Object.entries(list)) {
        expect(ids).toContain(foe);
        expect(foe).not.toBe(who);
        expect(say.length).toBeLessThan(26);
        for (const [p, x] of Object.entries(plans)) {
          expect(['press', 'corner', 'bait', 'zone']).toContain(p);
          expect(Math.abs(x)).toBeLessThanOrEqual(0.6);
        }
      }
    }
  });
});

describe('coming unbound', () => {
  it('leaves every fighter with something of their own', () => {
    for (const k of ids) {
      const { say, ...rest } = ROSTER[k].loose;
      expect(say.length).toBeLessThan(24);
      expect(Object.keys(rest).length).toBeGreaterThan(0);
    }
  });
});
