import { KITS } from '../fighters/kits.js';
import { PARTICLE, burst, gust } from './particles.js';
import { ROSTER } from '../fighters/roster.js';
import { arenaHit } from '../world/destruction.js';
import { floor, min, vec3 } from '../core/math.js';
import { glow } from './halos.js';
import { lamp } from '../render/lights.js';
import { ring } from './decals.js';
import { shove } from './debris.js';
import { warp } from '../render/screen.js';
import { wave } from '../world/floor.js';

// One call for every blast, dressed per element
export function blast(p, c, s = 1) {
  if (s >= 1.2) arenaHit(p, s);
  if (s >= 0.5) {
    gust(p, 2.5 + 2.2 * s, 9 * s);
    shove(p, 2 + 1.6 * s, 7 * s);
  }

  burst(p, floor(70 * s), PARTICLE[c] ?? PARTICLE.dust, 5 + 6 * s, {
    size: 0.13 + 0.07 * s,
    life: 0.6 + 0.25 * s,
    up: 0.5,
    grav: ROSTER[c]?.rises ? 1.5 : -5,
  });
  KITS[c]?.impact?.(p, s);
  glow(p, min(5 * s + 1.5, 9), c, 1, 0.24);
  lamp(p, c, 120 * s, 0.4 + 0.2 * s);
  warp(p, min(0.6 + s * 0.5, 1.2));
  if (p.y < 1.4) {
    ring(p, 2.6 * s + 1, c);
    wave(p, 0.22 + 0.2 * s);
    burst(vec3(p.x, 0.1, p.z), floor(26 * s), PARTICLE.dust, 5 * s + 2, {
      size: 0.24,
      life: 1.1,
      grav: -1,
      up: 0.25,
      r: 0.4,
    });
  }
}
