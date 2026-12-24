import { describe, expect, test } from 'vitest';
import { Brain, CHOICES, COST, PLANS } from '../src/fight/brain.js';
import { CLASSES } from '../src/fight/classes.js';
import { ROSTER } from '../src/fighters/roster.js';

/** The same numbers every time. */
const dice =
  (s = 7) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const me = { hp: 800, breath: 100, stun: 0, edge: 0 };
const OPTIONS = ['light', 'heavy', 'launch', 'grab', 'feint', 'block', 'parry', 'dodge', 'back'];
const picks = (b, n = 300) => {
  const c = {};
  for (let i = 0; i < n; i++) {
    const o = b.choose(OPTIONS, 'near', true, me, me);
    c[o] = (c[o] || 0) + 1;
  }
  return c;
};

describe('a fighter thinks for themselves', () => {
  test('sees nothing before their reflexes allow', () => {
    const b = new Brain({ reflex: 0.2 });
    b.see(1, 'old');
    expect(b.seen(1.1)).toBeNull();
    b.see(1.1, 'new');
    expect(b.seen(1.21)).toBe('old');
    b.see(1.31, 'later');
    expect(b.seen(1.31)).toBe('new');
  });

  test('learns a habit, and forgets it again', () => {
    const b = new Brain();
    for (let i = 0; i < 8; i++) b.learn('near', 'block');
    expect(b.guess('near').choice).toBe('block');
    expect(b.guess('near').sure).toBeGreaterThan(0.5);
    for (let i = 0; i < 12; i++) b.learn('near', 'heavy');
    expect(b.guess('near').choice).toBe('heavy');
    for (const p of b.predict('far')) expect(p).toBeCloseTo(1 / CHOICES.length);
  });

  test('throws whoever only blocks, and answers whoever only swings', () => {
    const open = picks(new Brain({}, dice()));
    const wall = new Brain({}, dice());
    for (let i = 0; i < 9; i++) wall.learn('near', 'block');
    expect(picks(wall).grab).toBeGreaterThan((open.grab || 0) * 1.5);
    const brute = new Brain({}, dice());
    for (let i = 0; i < 9; i++) brute.learn('near', 'heavy');
    const c = picks(brute);
    // Avoid it, or be quicker
    const quick = (c.parry || 0) + (c.dodge || 0) + (c.light || 0) + (c.launch || 0);
    expect(quick).toBeGreaterThan(200);
    expect(c.grab || 0).toBeLessThan(30);
  });

  test('reads whoever only jabs, and nobody who mixes it up', () => {
    const reads = (b) => {
      let n = 0;
      for (let i = 1; i < 300; i++) if (b.read(i, 'near', 'light')) n++;
      return n;
    };
    const masher = new Brain({}, dice()),
      fox = new Brain({}, dice());
    for (let i = 0; i < 20; i++) {
      masher.learn('near', 'light');
      fox.learn('near', CHOICES[i % CHOICES.length]);
    }
    expect(reads(masher)).toBeGreaterThan(150);
    expect(reads(fox)).toBeLessThan(30);
  });

  test('stops parrying shadows', () => {
    const answers = (fooled) => {
      const b = new Brain({}, dice());
      b.fooled = fooled;
      let n = 0;
      for (let i = 1; i < 300; i++) if (b.answer(i, 'heavy', 0.3, me, false) == 'parry') n++;
      return n;
    };
    expect(answers(3)).toBeLessThan(answers(0) / 2);
  });

  test('is never entirely predictable', () => {
    const c = picks(new Brain({}, dice()));
    expect(Object.keys(c).length).toBeGreaterThan(4);
    expect(Math.max(...Object.values(c))).toBeLessThan(180);
  });

  test('does nothing they lack the breath for', () => {
    const b = new Brain({}, dice()),
      tired = { ...me, breath: 8 };
    for (let i = 0; i < 200; i++)
      expect(COST[b.choose(OPTIONS, 'near', true, tired, me)] || 0).toBeLessThan(9);
  });

  test('drops a plan that keeps losing', () => {
    const b = new Brain({ attack: 1, patience: 0 }, dice());
    let t = 0;
    expect(b.replan(t, me, me)).toBe('press');
    for (let i = 0; i < 3; i++) {
      b.result(-300);
      b.replan((t += 9), me, me);
    }
    expect(b.worth.press).toBeLessThan(0);
    expect(b.plan).not.toBe('press');
  });

  test('answers an attack once, and a throw never with a block', () => {
    const b = new Brain({ nerve: 1, cunning: 1 }, dice());
    for (let id = 1; id < 200; id++) {
      expect(b.answer(id, 'grab', 0.25, me, false)).not.toBe('block');
      expect(b.answer(id, 'grab', 0.25, me, false)).toBeNull();
    }
  });
});

test.each(Object.values(ROSTER).map((f) => [f.name, f]))('%s has a character of their own', (_, f) => {
  expect(Object.keys(f.mind).sort()).toEqual(['attack', 'cunning', 'nerve', 'patience', 'range', 'reflex']);
  expect(f.mind.reflex).toBeGreaterThan(0.15);
  expect(f.mind.reflex).toBeLessThan(0.35);
  const same = Object.values(ROSTER).filter((o) => JSON.stringify(o.mind) == JSON.stringify(f.mind));
  expect(same).toHaveLength(1);
});

test('plans only lean on options that exist', () => {
  const known = [...OPTIONS, 'art', 'lunge', 'shoot', 'special', 'close', 'circle', 'say', 'gap'];
  for (const p of [...Object.values(PLANS), ...Object.values(CLASSES).map((c) => c.lean)])
    for (const k in p) expect(known).toContain(k);
});
