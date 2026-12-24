import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/fighters/roster.js';
import { TOLD, WHO, encounterOf } from '../src/fight/meetings.js';

const ids = Object.keys(ROSTER);

describe('scenes for two certain powers', () => {
  it('only names powers that exist', () => {
    for (const [name] of WHO) expect(TOLD[name], name).toBeTruthy();
    for (const [name, first, second] of WHO)
      for (const c of [...first, ...second]) expect(ids, `${name}: ${c}`).toContain(c);
  });

  it('gives no pair two scenes', () => {
    const seen = new Map();
    for (const [name, first, second] of WHO)
      for (const a of first)
        for (const b of second) {
          const k = [a, b].sort().join(' ');
          expect(seen.get(k), `${k} has ${name} and ${seen.get(k)}`).toBeUndefined();
          seen.set(k, name);
        }
  });

  it('finds them whichever way round they stand', () => {
    expect(encounterOf('ice', 'tide')).toEqual({ k: 'freeze', first: true });
    expect(encounterOf('tide', 'ice')).toEqual({ k: 'freeze', first: false });
    expect(encounterOf('ice', 'ice')).toBeNull();
  });

  it('has something for every fighter', () => {
    for (const a of ids) expect(ids.filter((b) => encounterOf(a, b)).length, a).toBeGreaterThan(1);
  });
});
