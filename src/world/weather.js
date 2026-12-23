import { PI, cos, floor, rand, random, sin, sqrt } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';
import { PARTICLE, puff } from '../fx/particles.js';
import { currentMood, homeSky } from '../render/mood.js';
import { ARENAS, arena } from './arenas.js';
// What falls, drifts or rises through the arena follows whoever holds the sky
export function stepWeather(dt) {
  const w = (ROSTER[currentMood().split(' ')[0]] || ARENAS[arena].skies[homeSky]).weather;
  if (!w) return;
  let n = w.rate * dt;
  n = floor(n) + (random() < n % 1 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = rand(PI * 2),
      r = sqrt(random()) * 13;
    puff(
      cos(a) * r,
      w.from + rand(-1, 1),
      sin(a) * r - 1,
      (w.drift || 0) + rand(-0.6, 0.6),
      w.fall * rand(0.7, 1.3),
      rand(-0.6, 0.6),
      w.life * rand(0.6, 1.2),
      w.size * rand(0.6, 1.4),
      PARTICLE[w.kind],
      0,
      0.1,
    );
  }
}
