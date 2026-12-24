import { theHungryOne } from './hunger.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, floor, max, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, strike, strikeSpot } from '../../fight/combat.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake, warp } from '../../render/screen.js';
import { call, tag } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';
import { before, gone, procession, shade, wisp } from './wake.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.5 * e) {
      const p = f.at(f.handR);
      puff(
        p.x + rand(-0.3, 0.3),
        p.y + rand(-0.4, 0.2),
        p.z + rand(-0.3, 0.3),
        0,
        rand(0.4, 1),
        0,
        0.8,
        rand(0.04, 0.09),
        PARTICLE.ghost,
        0.4,
      );
    }
    // the hem never quite arrives
    if (random() < 0.5 * e)
      puff(
        f.pos.x + rand(-0.35, 0.35),
        f.pos.y + rand(0.1, 0.5),
        f.pos.z + rand(-0.35, 0.35),
        rand(-0.2, 0.2),
        -0.1,
        rand(-0.2, 0.2),
        1,
        rand(0.06, 0.13),
        PARTICLE.ghost,
        0,
      );
  },

  impact(p, s) {
    burst(p, floor(40 * s), PARTICLE.ghost, 6 * s + 2, { size: 0.15, life: 1.2, grav: 2.5 });
    if (s >= 0.9)
      for (let i = 0; i < 4; i++) {
        const g = i * 1.57 + rand(1);
        thread(p, p.clone().add(vec3(cos(g) * 1.8, rand(0.5, 2.4), sin(g) * 1.8)), 0.3, 0.035, 'ghost');
      }
  },

  sounds: {
    hit: () => sfx.chime(330),
    shot: () => sfx.sink(),
  },

  *dash(a, from, to) {
    // there is nothing in the way when you are nothing
    const L = from.distanceTo(to);
    a.pose('float', 500);
    sfx.sink();
    yield* tween(
      max(0.18, L / 23),
      (t) => {
        a.pos.lerpVectors(from, to, t);
        a.dis(sin(t * PI) * 0.75, 'ghost');
        a.sway = sin(t * PI) * 0.3;
        wisp(a.chest(), 0.8);
      },
      smooth,
    );
    a.sway = 0;
    a.dis(0);
    a.pos.copy(to);
  },

  *enter(f) {
    // the light first. Then hair, then the rest, not all of it in the right order
    const p = f.pos.clone(),
      far = p.clone().multiplyScalar(1.7);
    yield* tween(0.9, (t) => {
      const q = far.clone().lerp(p, t);
      q.y = 1.4 + sin(t * 9) * 0.15;
      wisp(q, 1.2);
      if (random() < 0.3) ring(q.clone().setY(0), 0.7, 'ghost', 0.5);
    });
    sfx.bell(0.7, 180);
    f.vis(true).pose('win').snap();
    f.dis(0.95, 'ghost');
    yield* tween(0.7, (t) => f.dis(0.95 * (1 - t)));
    f.dis(0);
    f.pose('idle', 60);
    yield* wait(0.2);
  },

  victory(f) {
    if (random() < 0.1) wisp(f.pos.clone().add(vec3(rand(-3, 3), rand(0.4, 2.4), rand(-3, 3))), 1);
  },

  specials: [
    function* borrowedHands(a, d) {
      call('Borrowed Hands', a);
      yield* dash(a, strikeSpot(a, d, 1.9), { look: d.pos });
      a.pose('open', 500);
      d.pose('guard', 500);
      yield* wait(0.18);
      // in
      const p = a.pos.clone();
      a.pose('dash', 1200);
      shots.lock(a, d);
      yield* tween(
        0.2,
        (t) => {
          a.pos.lerpVectors(p, d.pos, t);
          a.dis(t, 'ghost');
        },
        easeIn,
      );
      a.vis(false);
      warp(d.chest(), 0.8);
      sfx.sink();
      d.pose('open', 1400);
      const rim = d.m.u.uRim.value.clone();
      d.m.u.uRim.value.setRGB(0.03, 0.9, 0.7);
      const inside = () => {
        a.pos.copy(d.pos);
        wisp(d.at(d.b.hd), 0.6);
        d.shakeT = 0.03;
      };
      yield* tween(0.35, inside);
      shots.close(d, 0.5, 2.8);
      d.pose('win', 160);
      yield* tween(0.35, inside);
      // whose hands are these
      for (let i = 0; i < 3; i++) {
        d.pose(i == 1 ? 'upW' : 'windR', 700);
        yield* tween(0.13, inside);
        d.pose('hitUp', 2600);
        sfx.thud(0.6);
        hit(a, d, { dmg: 14, pow: 1, react: [i == 1 ? 'hitUp' : i ? 'gut' : 'hit'], at: d.at(d.b.hd) });
        yield* tween(0.15, inside);
      }
      // a run-up, and no intention of using the feet
      shots.wide(a, d);
      const c = d.pos.clone(),
        n = direction(vec3(0, 0, 0), c.lengthSq() > 1 ? c : vec3(1, 0, 0)).negate(),
        to = clampToArena(c.clone().addScaledVector(n, 3));
      d.pose('duck', 700);
      yield* tween(0.16, inside);
      d.air = true;
      d.pose('tuck', 500);
      yield* tween(0.5, (t) => {
        d.pos.lerpVectors(c, to, t).y = sin(t * PI) * 3.6;
        d.flip = smooth(t) * PI;
        inside();
      });
      d.flip = 0;
      impact(0.07, a.K.color);
      sfx.boom(1);
      blast(to.clone().setY(0.3), 'ghost', 1.1);
      crater(to.x, to.z, 1.9, 0.35, 1, SCORCH.ghost);
      rubble(to, 34, 6, 8);
      d.m.u.uRim.value.copy(rim);
      a.pos.copy(clampToArena(to.clone().addScaledVector(n, -2.2)));
      a.face(to);
      a.yaw = a.yawTo;
      a.vis(true);
      a.pose('win');
      hit(a, d, { dmg: 68, pow: 3, fin: 1, vel: [6, 9] });
      yield* tween(0.35, (t) => a.dis(1 - t, 'ghost'));
      a.dis(0);
      yield* wait(0.2);
    },
    function* nobodyHome(a, d) {
      call('Nobody Home', a);
      yield* dash(d, strikeSpot(d, a), { look: a.pos });
      a.face(d.pos);
      a.pose('float', 200);
      shots.lock(d, a);
      const n = direction(a.pos, d.pos);
      for (let i = 0; i < 3; i++) {
        run(strike(d, a, d.K.combo[i], { miss: 1, stay: 1 }));
        yield* tween(0.26, (t) => {
          a.dis(0.3 + sin(t * PI) * 0.5, 'ghost');
          wisp(a.chest(), 0.8);
        });
      }
      tag(a, 'Untouched');
      // a hand goes in and comes out with something
      sim.slowTo = 0.35;
      a.pose('cross', 900);
      yield* tween(0.14, (t) => {
        a.pos.addScaledVector(n, sim.dt * 3);
        a.dis(0.4, 'ghost');
        if (t > 0.5) d.pose('open', 900);
      });
      sim.slowTo = 1;
      sfx.heart(1);
      hit(a, d, { dmg: 20, pow: 0, react: ['hang'] });
      const o = d.chest(),
        up = o
          .clone()
          .addScaledVector(n, -1.6)
          .add(vec3(0, 0.6, 0)),
        s = vec3();
      a.pose('up1', 260);
      yield* tween(0.6, (t) => {
        s.lerpVectors(o, up, smooth(t));
        wisp(s, 1 + t);
        for (let i = 0; i < 2; i++)
          thread(s, d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.4, 0.4), 0)), 0.05, 0.03, 'ghost');
        d.shakeT = 0.05;
      });
      a.dis(0);
      // and closes round it
      a.pose('slW', 900);
      yield* wait(0.12);
      a.pose('sl', 3200);
      impact(0.08, a.K.color);
      burst(s, 80, PARTICLE.ghost, 10, { size: 0.16, life: 0.8 });
      ring(s, 2.6, 'ghost', 0.4, false);
      hit(a, d, { dmg: 86, pow: 3, fin: 1, vel: [12, 7] });
      yield* wait(0.45);
    },
    function* followLight(a, d) {
      call('Follow the Light', a);
      const n0 = direction(d.pos, a.pos);
      if (a.pos.distanceTo(d.pos) < 5.5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n0, 6.5)), { look: d.pos });
      a.face(d.pos);
      a.pose('cast', 200);
      sfx.bell(0.6, 240);
      const n = direction(a.pos, d.pos),
        p = d.pos.clone(),
        m = a.pos.clone().addScaledVector(n, 2.4),
        l = vec3();
      // it is a very nice light
      yield* tween(0.4, (t) => {
        l.lerpVectors(a.at(a.handR), m.clone().setY(1.6), t);
        wisp(l, 1 + t * 0.8);
      });
      shots.beyond(a, d);
      d.pose('hang', 160);
      let k = 0;
      yield* tween(1.1, (t, e) => {
        l.copy(m).y = 1.6 + sin(e * 5) * 0.12;
        wisp(l, 1.8 + t);
        d.pos.lerpVectors(p, m.clone().addScaledVector(n, 0.7), smooth(t));
        d.run = e * 5 + 0.01;
        d.face(l);
        if (e > k * 0.22) {
          k++;
          ring(l.clone().setY(0), 1.4, 'ghost', 0.5);
          sfx.chime(330 + k * 40);
        }
      });
      d.run = 0;
      // five more, from behind
      for (let i = 0; i < 6; i++) {
        const g = i * 1.05;
        run(
          tween(
            0.32,
            (t) => {
              const r = 3 * (1 - t) + 0.2;
              wisp(vec3(d.pos.x + cos(g + t * 2) * r, 1.2, d.pos.z + sin(g + t * 2) * r), 1);
            },
            easeOut,
          ),
        );
      }
      a.pose('seal', 1500);
      yield* wait(0.3);
      afterimage(d, 0.4, 'ghost');
      impact(0.07, a.K.color);
      blast(l, 'ghost', 1.7);
      shake(0.4);
      sfx.boom(0.9);
      hit(a, d, { dmg: 104, pow: 3, fin: 1, vel: [13, 8] });
      yield* wait(0.45);
    },
  ],

  ultimates: [before, procession, theHungryOne],

  // Out of the body, a good look at it, and back in far too fast
  *execution(a, d, last) {
    shots.grim(a, d);
    const n = direction(a.pos, d.pos),
      g = shade(d.kind),
      p = d.pos.clone();
    g.pos.copy(p);
    g.yaw = g.yawTo = d.yaw;
    g.pose('kneel').snap();
    a.pose('grab', 400);
    sfx.sink();
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['hang'] });
    g.vis(true);
    g.dis(0.35, 'ghost');
    g.pose('hang', 200);
    const q = p.clone().addScaledVector(n, -0.2).setY(1.7);
    a.pose('up', 160);
    yield* tween(0.8, (t) => {
      g.pos.lerpVectors(p, q, smooth(t));
      wisp(g.chest(), 1);
      for (let i = 0; i < 2; i++) thread(g.chest(), d.chest(), 0.05, 0.04, 'ghost');
      d.pose('kneel', 150);
      d.shakeT = 0.03;
    });
    sfx.heart(1);
    yield* tween(0.3, () => glow(g.chest(), 2.4, 'ghost', 0.7));
    a.pose('slam', 2600);
    yield* tween(0.09, (t) => g.pos.lerpVectors(q, p, t), easeIn);
    gone(g);
    burst(d.chest(), 90, PARTICLE.ghost, 9, { size: 0.18, life: 1.1, grav: 2 });
    last({ vel: [9, 8] });
  },
};
