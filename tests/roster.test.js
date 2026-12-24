import { describe, expect, it } from 'vitest';
import { CLASSES, fury } from '../src/fight/classes.js';
import { POSE, STRIKES } from '../src/fight/poses.js';
import { reactionName } from '../src/fight/pairs.js';
import { ROSTER } from '../src/fighters/roster.js';

const fighters = Object.values(ROSTER);

describe('roster', () => {
  it('has unique ids and names', () => {
    expect(new Set(fighters.map((f) => f.id)).size).toBe(fighters.length);
    expect(new Set(fighters.map((f) => f.name)).size).toBe(fighters.length);
  });

  it.each(fighters.map((f) => [f.name, f]))('%s is complete', (_name, f) => {
    for (const key of ['reach', 'speed', 'power', 'scale', 'leg']) expect(f[key], key).toBeGreaterThan(0);
    for (const key of ['color', 'scorch', 'rim', 'alt']) expect(f[key], key).toMatch(/^#[0-9a-f]{6}$/i);
    expect(f.light).toHaveLength(3);
    // the character overview
    expect(f.story.length).toBeGreaterThan(20);
    expect(f.story.length).toBeLessThan(56);
    expect(f.about.specials).toHaveLength(3);
    expect(f.about.ultimates).toHaveLength(3);
    for (const [name, text] of [...f.about.specials, ...f.about.ultimates]) {
      expect(name.length).toBeGreaterThan(2);
      expect(text.length, name).toBeGreaterThan(20);
    }
    expect(f.gut).toHaveLength(2);
    expect(f.mood).toHaveLength(10);
    expect(f.particle.ramp).toHaveLength(4);
    for (const stop of f.particle.ramp) expect(stop).toHaveLength(3);
    expect([
      'orb',
      'javelin',
      'crescent',
      'blade',
      'hand',
      'needle',
      'weight',
      'bone',
      'star',
      'crow',
    ]).toContain(f.projectile.shape);
    expect(f.combo).toHaveLength(5);
    for (const blow of f.combo) expect(STRIKES, blow).toHaveProperty(blow);
    expect(['cells', 'flow', 'rings', 'facets', 'strands', 'dial']).toContain(f.ward);
    expect(f.weather.rate).toBeGreaterThan(0);
    // 8 rows of 8, drawn as the picker icon
    expect(f.glyph).toHaveLength(8);
    for (const row of f.glyph) expect(row).toMatch(/^[.#]{8}$/);
  });

  it('names a reaction for every pair of elements, in either order', () => {
    const ids = fighters.map((f) => f.id),
      names = [];
    ids.forEach((a, i) => {
      for (const b of ids.slice(i + 1)) {
        expect(reactionName(a, b), `${a} and ${b}`).toBeTruthy();
        expect(reactionName(b, a)).toBe(reactionName(a, b));
        names.push(reactionName(a, b));
      }
    });
    expect(new Set(names).size).toBe(names.length);
  });

  it('has six classes, none of them thin, and quick moves nobody else has', () => {
    for (const k in CLASSES)
      expect(
        fighters.filter((f) => f.role == k),
        k,
      ).not.toHaveLength(0);
    const names = fighters.flatMap((f) => f.arts.map((o) => o.name));
    expect(new Set(names).size).toBe(names.length);
    for (const f of fighters) {
      expect(f.arts, f.name).toHaveLength(2);
      expect(f.arts[0].shape).not.toBe(f.arts[1].shape);
      expect(f.touch.say, f.name).toBeTruthy();
      expect(f.touch.time).toBeGreaterThan(0);
    }
  });

  it('pays out every status and gives every class its own way to move', () => {
    for (const f of fighters) expect(f.touch.pay, f.name).toBeTruthy();
    expect(new Set(fighters.map((f) => f.touch.pay)).size).toBe(fighters.length);
    for (const k in CLASSES) {
      const { gait, heavy, frame, up } = CLASSES[k];
      expect(gait, k).toBeTruthy();
      for (const blow of heavy) expect(STRIKES, k).toHaveProperty(blow);
      expect(frame, k).toBeDefined();
      expect(up, k).toBeTruthy();
    }
    expect(new Set(Object.values(CLASSES).map((c) => c.frame)).size).toBe(6);
  });

  it('makes the tough hit softer than the frail', () => {
    const { titan, assassin, berserker } = CLASSES,
      health = (k) => {
        const h = fighters.filter((f) => f.role == k).map((f) => f.health);
        return h.reduce((x, y) => x + y) / h.length;
      };
    expect(health('titan')).toBeGreaterThan(health('assassin') + 0.3);
    // A class is a way to fight. How much somebody can take is their own affair
    for (const k in CLASSES)
      expect(new Set(fighters.filter((f) => f.role == k).map((f) => f.health)).size, k).toBeGreaterThan(1);
    expect(assassin.deal).toBeGreaterThan(titan.deal);
    const K = { role: 'berserker' };
    expect(fury(K, 1000)).toBe(1);
    expect(fury(K, 0)).toBeCloseTo(1 + berserker.rage);
    expect(fury({ role: 'titan' }, 0)).toBe(1);
  });

  it('uses the same layout for every pose', () => {
    const poses = [...Object.values(POSE), ...fighters.flatMap((f) => Object.values(f.poses))];
    for (const p of poses) {
      expect(p).toHaveLength(24);
      expect(p.every(Number.isFinite)).toBe(true);
    }
  });
});
