import { PARTICLE, puff } from './particles.js';
import { PI, cos, pick, rand, random, sin, vec3 } from '../core/math.js';
import { arc } from './decals.js';
import { sim } from '../core/sim.js';

export function twister(p, h, r, n, kinds = [PARTICLE.wind, PARTICLE.dust, PARTICLE.snow], sp = 9) {
  if (r > 1.5 && random() < 0.5) {
    const y = rand(0.1, 0.95),
      o = arc(vec3(p.x, y * h, p.z), r * (0.3 + 0.8 * y) * 1.15, 'wind', [0, 0, 0], 0.4);
    if (o) o.rotation.set(PI / 2 + rand(-0.12, 0.12), rand(-0.12, 0.12), rand(6.3));
  }
  for (let i = 0; i < n; i++) {
    const y = random() ** 0.8 * h,
      g = rand(6.3),
      R = r * (0.22 + 0.78 * (y / h)) * rand(0.8, 1.1);
    const x = p.x + cos(g) * R + (sin(sim.time * 2 + y * 0.5) * 0.4 * y) / h,
      z = p.z + sin(g) * R + (cos(sim.time * 1.7 + y * 0.5) * 0.4 * y) / h;
    puff(
      x,
      y,
      z,
      -sin(g) * sp * (0.6 + R * 0.25) - cos(g) * 2,
      rand(1, 4),
      cos(g) * sp * (0.6 + R * 0.25) - sin(g) * 2,
      rand(0.25, 0.6),
      rand(0.05, 0.14) * (1 + R * 0.12),
      pick(kinds),
      0,
      1,
    );
  }
}
