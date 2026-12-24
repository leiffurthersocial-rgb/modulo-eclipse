import { screen } from '../render/screen.js';
import { sfx } from '../audio/sfx.js';
import { reactionName } from './pairs.js';
import { PARTICLE, attractor, burst, puff } from '../fx/particles.js';
import { SCORCH } from '../fx/elements.js';
import { blast } from '../fx/blast.js';
import { bolt, thread } from '../fx/lightning.js';
import { call } from '../ui/hud.js';
import { PI, cos, rand, sin, vec3 } from '../core/math.js';
import { crater } from '../world/floor.js';
import { gate } from '../fx/gate.js';
import { hole } from '../fx/blackHole.js';
import { run, sim, tween, wait } from '../core/sim.js';
import { spike } from '../fx/spikes.js';
import { twister } from '../fx/twister.js';

/** `quiet` leaves the name out, for when something else is being announced. */
export function react(a, b, p, quiet) {
  const n = reactionName(a, b);
  if (!n) return;
  const has = (x) => a == x || b == x;
  if (!quiet) call(n, null);
  const c = vec3(p.x, 0, p.z);
  run(
    (function* () {
      if (has('ice') && has('fire')) {
        for (let i = 0; i < 10; i++) {
          burst(c.clone().setY(0.6), 34, PARTICLE.snow, 9, { size: 0.5, life: 2.2, grav: 0.8, r: 1 });
          yield* wait(0.05);
        }
        return;
      }
      if (has('time')) {
        // Everything stops, then all of it happens at once
        const o = a == 'time' ? b : a;
        burst(c.clone().setY(1.2), 160, PARTICLE[o], 12, { size: 0.16, life: 1.6, grav: 0 });
        yield* wait(0.12);
        sim.world = 0.03;
        yield* tween(0.7, (t) => (screen.sat = 1 - 0.8 * t));
        sim.world = 1;
        screen.sat = 1;
        blast(c.clone().setY(1.2), o, 1.2);
        return;
      }
      if (has('rift')) {
        // it comes out of six doors at once
        const o = a == 'rift' ? b : a;
        for (let i = 0; i < 6; i++) {
          const g = (i / 6) * PI * 2,
            q = vec3(c.x + cos(g) * 2.6, 1.3 + (i % 2) * 0.9, c.z + sin(g) * 2.6),
            n = c.clone().setY(1.2).sub(q).normalize();
          gate(q, n, { s: 0.8, life: 0.9 });
          yield* wait(0.05);
          burst(q, 34, PARTICLE[o], 11, { dir: n, size: 0.15, life: 0.8 });
          thread(q, c.clone().setY(1.2), 0.3, 0.05, o);
        }
        return;
      }
      if (has('star')) {
        // somebody will give it a name one day
        const o = a == 'star' ? b : a,
          P = [...Array(9)].map(() => vec3(c.x + rand(-3, 3), rand(0.8, 4.4), c.z + rand(-3, 3)));
        for (let i = 0; i < 9; i++) {
          burst(P[i], 16, PARTICLE[i % 2 ? o : 'star'], 5, { size: 0.12, life: 1, grav: 0 });
          if (i) thread(P[i - 1], P[i], 1.3 - i * 0.08, 0.05, i % 2 ? o : 'star');
          yield* wait(0.05);
        }
        blast(P[4], o, 1);
        return;
      }
      if (has('tide') && !has('volt') && !has('wind')) {
        const o = a == 'tide' ? b : a,
          hot = has('fire');
        sfx.splash(1);
        yield* tween(1, (t) => {
          for (let i = 0; i < 16; i++) {
            const g = rand(6.28),
              r = rand(2.4) * (0.4 + t);
            puff(
              c.x + cos(g) * r,
              0.1,
              c.z + sin(g) * r,
              cos(g),
              rand(7, 15) * (1 - t * 0.5),
              sin(g),
              rand(0.6, 1.2),
              hot ? 0.45 : 0.2,
              hot ? PARTICLE.snow : PARTICLE[i % 3 ? 'tide' : o],
              hot ? 1 : -12,
            );
          }
        });
        return;
      }
      if (has('wind')) {
        yield* tween(1.5, () =>
          twister(c, 7, 2.8, 26, [PARTICLE[a], PARTICLE[b], PARTICLE[a == 'wind' ? b : a]]),
        );
        return;
      }
      if (has('volt')) {
        for (let i = 0; i < 7; i++) {
          const g = (i / 7) * 6.28 + rand(0.4),
            q = vec3(c.x + cos(g) * 3.4, 0, c.z + sin(g) * 3.4);
          bolt(c.clone().setY(1), q, { w: 0.09, life: 0.4, c: a == 'volt' ? b : a });
          bolt(vec3(q.x, 18, q.z), q, { w: 0.1, life: 0.4, j: 0.08, c: i % 2 ? a : b });
          crater(q.x, q.z, 0.9, 0.1, 1.2, SCORCH[i % 2 ? a : b]);
          yield* wait(0.05);
        }
        return;
      }
      if (has('grav')) {
        const q = c.clone().setY(3);
        yield* tween(0.9, (t) => {
          attractor.on = 0.7;
          attractor.p.copy(q);
          hole(q, 0.5 + t * 0.5);
          burst(q, 6, PARTICLE[a == 'grav' ? b : a], 6, { size: 0.16 });
        });
        hole(q, 0);
        blast(q, a == 'grav' ? b : a, 1.1);
        return;
      }
      for (let i = 0; i < 16; i++) {
        const g = i * 2.4,
          r = 0.5 + i * 0.17,
          k = has('ice')
            ? 'ice'
            : has('metal')
              ? 'sword'
              : has('venom')
                ? 'venom'
                : has('sun')
                  ? 'sun'
                  : has('blood')
                    ? 'blood'
                    : has('earth')
                      ? 'stone'
                      : has('glass')
                        ? 'glass'
                        : has('chain')
                          ? 'iron'
                          : has('bone')
                            ? 'bone'
                            : null,
          q = vec3(c.x + cos(g) * r, 0, c.z + sin(g) * r);
        if (k) spike(k, q, 1.5 - i * 0.04, { a: g, tilt: 0.4, life: 1.8 });
        // neither of them is anything one could stand up in the floor: two strands, wound round each other
        else
          for (const [o, s] of [
            [a, 0],
            [b, PI],
          ]) {
            const at = (j) => vec3(c.x + cos(j * 0.8 + s) * 1.3, j * 0.32, c.z + sin(j * 0.8 + s) * 1.3);
            thread(at(i), at(i + 1), 0.9, 0.09, o);
          }
        for (let j = 0; j < 8; j++)
          puff(
            q.x,
            0.1,
            q.z,
            rand(-0.5, 0.5),
            rand(3, 8),
            rand(-0.5, 0.5),
            0.9,
            0.22,
            PARTICLE[j % 2 ? a : b],
            0,
          );
        yield* wait(0.02);
      }
    })(),
  );
}
