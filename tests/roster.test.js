import { describe, expect, it } from 'vitest';
import { POSE } from '../src/fight/poses.js';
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
    expect(f.gut).toHaveLength(2);
    expect(f.mood).toHaveLength(10);
    expect(f.particle.ramp).toHaveLength(4);
    for (const stop of f.particle.ramp) expect(stop).toHaveLength(3);
    expect(['orb', 'javelin', 'crescent']).toContain(f.projectile.shape);
    expect(f.combo).toHaveLength(5);
    // 8 rows of 8, drawn as the picker icon
    expect(f.glyph).toHaveLength(8);
    for (const row of f.glyph) expect(row).toMatch(/^[.#]{8}$/);
  });

  it('uses the same layout for every pose', () => {
    const poses = [...Object.values(POSE), ...fighters.flatMap((f) => Object.values(f.poses))];
    for (const p of poses) {
      expect(p).toHaveLength(24);
      expect(p.every(Number.isFinite)).toBe(true);
    }
  });
});
