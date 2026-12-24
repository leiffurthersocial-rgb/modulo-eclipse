import { sfx } from '../audio/sfx.js';
import { PI, cos, min, rand, random, sin, vec3 } from '../core/math.js';
import { tween, wait } from '../core/sim.js';
import { direction } from './combat.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { ring } from '../fx/decals.js';
import { glow } from '../fx/halos.js';
import { thread } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { spike } from '../fx/spikes.js';
import { plate } from '../fx/ward.js';
import { shake } from '../render/screen.js';
import { tag } from '../ui/hud.js';
import { gate } from '../fx/gate.js';
// A shot has arrived, and the one it was meant for knows something better than being hit by it. By what they are;
// duel.js asks at most every ten seconds. `q` holds: a (who shot), d (whose trick it is), p (where the shot is),
// back(from, times) to send one the other way, sting(dmg) for what hits `a` from somewhere else, live().

export const CROSSFIRE = {
  /** It stops. It goes on when he says so. */
  *time({ a, d, p, back }) {
    tag(d, 'Not yet');
    sfx.gong();
    d.pose('cast', 1400);
    yield* tween(0.55, (t) => {
      glow(p, 1 + 0.3 * sin(t * 30), a.c, 1);
      if (random() < 0.5)
        puff(p.x, p.y, p.z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.4, 0.1, PARTICLE.time, 0);
    });
    ring(p, 1.8, 'time', 0.3, false);
    back(p, 1.3);
  },
  /** One goes in, three come out. */
  *glass({ d, p, back }) {
    tag(d, 'In three');
    plate(d, d.fwd());
    sfx.glass(0.9);
    burst(p, 30, PARTICLE.glass, 6, { size: 0.12, life: 0.6 });
    for (const s of [-1, 0, 1]) {
      back(p.clone().add(vec3(d.fwd().z * s * 0.8, 0.2 * (1 - s * s), -d.fwd().x * s * 0.8)), 0.55);
      yield* wait(0.07);
    }
  },
  /** In at one door. The other one is behind whoever threw it. */
  *rift({ a, d, p, sting }) {
    const n = d.fwd();
    tag(d, 'Return to sender');
    gate(p.clone().addScaledVector(n, 0.3), n, { s: 0.8, life: 0.4 });
    sfx.whoosh(0.9);
    yield* wait(0.16);
    const q = a.chest().addScaledVector(a.fwd(), -1.6);
    gate(q, a.fwd(), { s: 0.8, life: 0.5 });
    yield* wait(0.12);
    blast(a.chest().addScaledVector(a.fwd(), -0.4), a.c, 0.6);
    sting(26);
  },
  /** Once round, and out again faster. */
  *grav({ a, d, p, back }) {
    tag(d, 'Once around');
    d.pose('open', 500);
    sfx.drone();
    const c = d.chest(),
      r = 1.7,
      g0 = Math.atan2(p.z - c.z, p.x - c.x),
      q = vec3();
    yield* tween(0.42, (t) => {
      q.set(c.x + cos(g0 + t * PI * 2) * r, c.y, c.z + sin(g0 + t * PI * 2) * r);
      glow(q, 1.3, a.c, 1);
      puff(q.x, q.y, q.z, 0, 0, 0, 0.35, 0.16, PARTICLE[a.c], 0);
    });
    back(q.clone(), 1.4);
  },
  /** Caught in the threads, which are very elastic. */
  *silk({ a, d, p, back }) {
    tag(d, 'Caught');
    d.pose('bear', 700);
    sfx.rustle();
    const n = d.fwd(),
      C = [0, 1, 2, 3, 4].map((i) => {
        const g = (i / 5) * PI * 2;
        return p.clone().add(vec3(-n.z * cos(g) * 1.3, sin(g) * 1.1, n.x * cos(g) * 1.3));
      }),
      q = p.clone();
    yield* tween(0.36, (t) => {
      q.copy(p).addScaledVector(n, -0.9 * sin(t * PI));
      C.forEach((k) => thread(k, q, 0.05, 0.03, 'silk'));
      glow(q, 1.1, a.c, 1);
    });
    back(q.clone(), 1.2);
  },
  /** Goes through, since there is nothing in the way. */
  *ghost({ a, d, p }) {
    tag(d, 'Straight through');
    d.shed(40, PARTICLE.ghost, 1.6, 0.6, 0.7);
    afterimage(d, 0.4);
    const n = direction(a.pos, d.pos),
      q = vec3();
    yield* tween(0.3, (t) => glow(q.copy(p).addScaledVector(n, 7 * t), 1.1 * (1 - t), a.c, 1));
  },
  /** Something comes up out of the floor and takes it. */
  *earth({ d, p }) {
    tag(d, 'In the way');
    d.pose('slam', 1400);
    spike('stone', p.clone().addScaledVector(d.fwd(), 0.5).setY(0), 1.7, { tilt: 0.06, w: 1.5, life: 0.7 });
    rubble(p, 16, 5, 5);
    sfx.crumble();
    shake(0.2);
    yield* wait(0.15);
  },
  /** One wave of a fan. */
  *wind({ a, d, p }) {
    tag(d, 'Fanned aside');
    d.pose('sl2', 1800);
    sfx.whoosh(1);
    ring(p, 2, 'wind', 0.3, false);
    const n = d.fwd(),
      q = vec3();
    yield* tween(0.35, (t) => glow(q.copy(p).add(vec3(-n.z * 6 * t, 4 * t, n.x * 6 * t)), 1.2, a.c, 1 - t));
    blast(q.clone(), a.c, 0.5);
  },
  /** Goes under without a sound. */
  *tide({ a, d, p }) {
    tag(d, 'Swallowed');
    d.pose('cast', 1400);
    sfx.splash(0.8);
    burst(p, 50, PARTICLE.tide, 5, { size: 0.2, life: 0.7 });
    burst(p, 20, PARTICLE[a.c], 2, { size: 0.12, life: 0.5 });
    d.breath = min(100, d.breath + 10);
    yield* wait(0.1);
  },
  /** Falls into the coat, and is not heard to land. */
  *shade({ d, p }) {
    tag(d, 'Swallowed');
    d.pose('open', 700);
    burst(p, 40, PARTICLE.shade, 3, { size: 0.24, life: 0.8 });
    sfx.sink();
    d.breath = min(100, d.breath + 10);
    yield* wait(0.1);
  },
  /** Somebody catches it. There are a lot of hands. */
  *bone({ d, p, back }) {
    tag(d, 'Caught, thrown back');
    sfx.block();
    spike('bone', p.clone().addScaledVector(d.fwd(), 0.4).setY(0), 1.3, { tilt: 0.1, life: 0.8 });
    d.pose('castW', 900);
    yield* wait(0.22);
    d.pose('cast', 2400);
    back(p, 1);
  },
  /** It was a star the whole time. */
  *star({ a, d, p }) {
    tag(d, 'One more star');
    d.pose('up', 700);
    sfx.chime(1200);
    const q = vec3();
    yield* tween(0.4, (t) => {
      q.copy(p).setY(p.y + 9 * t * t);
      glow(q, 1.4, t < 0.5 ? a.c : 'star', 1);
    });
    d.breath = min(100, d.breath + 10);
  },
};
