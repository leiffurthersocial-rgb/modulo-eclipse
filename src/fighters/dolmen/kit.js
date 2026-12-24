import { cam } from '../../camera/director.js';
import { hillHasHands } from './hands.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  floor,
  max,
  min,
  rand,
  random,
  sin,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait, waitUntil } from '../../core/sim.js';
import { clampToArena, dash, direction, hit } from '../../fight/combat.js';
import { launch } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { build } from './body.js';
import { boulderGeo, floorIsMine, menhirGeo, slabGeo, shrug, stoneMat, wholeHill } from './stones.js';

const dust = (p, r = 0.6, n = 3, up = 3) => {
  for (let i = 0; i < n; i++)
    puff(
      p.x + rand(-r, r),
      p.y + rand(0.2),
      p.z + rand(-r, r),
      rand(-1, 1),
      rand(1, up),
      rand(-1, 1),
      rand(0.4, 0.9),
      rand(0.12, 0.26),
      PARTICLE.dust,
      -5,
    );
};

/** Slabs that stand round a point and look inward. */
const walls = (c, n, r, s) =>
  [...Array(n)].map((_, i) => {
    const o = thing(menhirGeo, stoneMat),
      g = (i / n) * PI * 2 + PI / n;
    o.scale.setScalar(s);
    o.rotation.order = 'YXZ';
    o.rotation.y = -g - PI / 2;
    o.dir = vec3(cos(g), 0, sin(g));
    o.position.copy(c).addScaledVector(o.dir, r).y = -2.5 * s;
    return o;
  });

export const kit = {
  build,
  reset: shrug,
  aura(f, e) {
    // gravel that has not heard about gravity
    if (random() < 0.25 * e)
      puff(
        f.pos.x + rand(-0.9, 0.9),
        f.pos.y + 0.1,
        f.pos.z + rand(-0.9, 0.9),
        0,
        rand(0.3, 0.9),
        0,
        rand(0.8, 1.4),
        rand(0.05, 0.1),
        random() < 0.3 ? PARTICLE.earth : PARTICLE.dust,
        0,
      );
  },

  impact(p, s) {
    burst(p, floor(26 * s), PARTICLE.dust, 6 * s + 2, { size: 0.24, life: 0.9, grav: -8 });
    if (s >= 0.9)
      for (let i = 0; i < 6; i++)
        spike('stone', vec3(p.x + cos(i * 1.05) * s, 0, p.z + sin(i * 1.05) * s), 0.7 * s, {
          a: i * 1.05,
          tilt: 0.7,
          life: 1.6,
        });
  },

  sounds: {
    hit: () => sfx.crumble(),
    shot: () => sfx.thud(0.6),
  },

  *dash(a, from, to) {
    // he stands still; the ground takes him there
    const L = from.distanceTo(to),
      n = direction(from, to);
    a.pose('brace', 700);
    sfx.crumble();
    let k = 0;
    yield* tween(
      max(0.18, L / 22),
      (t) => {
        a.pos.lerpVectors(from, to, t).y = from.y * (1 - t) + sin(t * PI) * 0.45;
        const w = a.pos.clone().setY(0);
        dust(w, 0.7, 3);
        if (L * t > k * 0.8) {
          k++;
          for (const s of [-0.5, 0.5])
            spike('stone', vec3(w.x - n.z * s, 0, w.z + n.x * s), rand(0.35, 0.6), {
              a: atan2(-n.z, -n.x),
              tilt: 0.8,
              life: 0.5,
              g: 0.05,
            });
          crater(w.x, w.z, 0.7, 0.05, 0.3, SCORCH.earth);
        }
      },
      easeOut,
    );
    a.pos.copy(to);
  },

  *enter(f) {
    // a grave comes up first
    const p = f.pos.clone(),
      W = walls(p, 3, 0.9, 1.1);
    const cap = thing(slabGeo, stoneMat);
    cap.scale.setScalar(0.85);
    cap.position.copy(p).y = 14;
    sfx.crumble();
    yield* tween(0.9, (t) => {
      W.forEach((o, i) => (o.position.y = -2.7 * (1 - easeOut(max(0, min(1, t * 2.4 - i * 0.3))))));
      const u = max(0, (t - 0.55) / 0.45);
      cap.position.y = 14 * (1 - u * u) + 2.8;
      dust(p, 1.2, 4);
    });
    sfx.thud(1.2);
    shake(0.5);
    wave(p, 0.4);
    yield* wait(0.3);
    glow(p.clone().setY(1.4), 3, 'earth', 1, 0.5);
    yield* wait(0.25);
    // and then it stands up
    [...W, cap].forEach((o) => {
      rubble(o.position.clone().setY(1), 9, 5, 6, 0.3);
      o.removeFromParent();
    });
    f.vis(true).pose('up').snap();
    burst(p.clone().setY(1), 60, PARTICLE.earth, 8, { size: 0.12, life: 0.7 });
    sfx.boom(0.8);
    shake(0.5);
    yield* wait(0.4);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.05) {
      const g = rand(PI * 2);
      spike('stone', vec3(f.pos.x + cos(g) * 2, 0, f.pos.z + sin(g) * 2), rand(0.6, 1.6), { life: 2 });
    }
  },

  specials: [
    function* faultLine(a, d) {
      call('Fault Line', a);
      const n0 = direction(d.pos, a.pos);
      if (a.pos.distanceTo(d.pos) < 5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n0, 6)), { look: d.pos });
      a.face(d.pos);
      a.pose('kickW', 300);
      yield* wait(0.3);
      a.pose('crouch', 2600);
      sfx.boom(0.8);
      shake(0.5);
      wave(a.pos, 0.6);
      shots.beyond(a, d);
      const p = a.pos.clone(),
        n = direction(p, d.pos),
        L = p.distanceTo(d.pos);
      let k = 0;
      // it does not go straight, but it arrives
      yield* tween(0.55, (t) => {
        while (k * 0.45 < L * t) {
          const q = 0.9 + k * 0.45,
            s = sin(k * 1.3) * 0.5 * (1 - t);
          for (const w of [-0.4, 0.4])
            spike(
              'stone',
              vec3(p.x + n.x * q - n.z * (s + w), 0, p.z + n.z * q + n.x * (s + w)),
              0.7 + t * 0.9,
              { a: atan2(n.x * w, -n.z * w), tilt: 0.7, life: 1.4, g: 0.05 },
            );
          crater(p.x + n.x * q - n.z * s, p.z + n.z * q + n.x * s, 0.8, 0.3, 1.2, SCORCH.earth);
          k++;
        }
        shake(0.12);
      });
      sfx.crumble();
      const c = d.pos.clone();
      for (let i = 0; i < 10; i++)
        spike('stone', vec3(c.x + cos(i * 0.63) * 0.8, 0, c.z + sin(i * 0.63) * 0.8), rand(1.8, 2.8), {
          a: i * 0.63,
          tilt: 0.45,
          life: 1.3,
          g: 0.05,
        });
      impact(0.07, a.K.color);
      hit(a, d, { dmg: 44, pow: 2 });
      launch(d, 0, 12, 0);
      a.pose('slamW', 500);
      yield* wait(0.55);
      // the crack closes when they are back in it
      yield* waitUntil(() => !d.free, 2);
      a.pose('seal', 1800);
      blast(d.pos.clone().setY(0.3), 'earth', 1.2);
      sfx.boom(1);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [8, 8] });
      yield* wait(0.5);
    },
    function* pocketMountain(a, d) {
      call('Pocket Mountain', a);
      const n0 = direction(d.pos, a.pos);
      if (a.pos.distanceTo(d.pos) < 5.5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n0, 6.5)), { look: d.pos });
      a.face(d.pos);
      a.pose('grab', 500);
      yield* wait(0.18);
      const o = thing(boulderGeo, stoneMat),
        up = a.pos.clone().setY(a.tall + 1.1);
      crater(a.pos.x, a.pos.z, 1.8, 0.4, 0.5, SCORCH.earth);
      sfx.crumble();
      shots.lock(a, d);
      a.pose('up', 260);
      const from = a.pos.clone().addScaledVector(a.fwd(), 1.2).setY(-0.8);
      yield* tween(
        0.5,
        (t) => {
          o.position.lerpVectors(from, up, t);
          o.scale.setScalar(0.4 + t * 1.2);
          dust(from, 1, 4);
        },
        easeOut,
      );
      a.pose('slam', 1500);
      sfx.whoosh(1);
      d.pose('guard', 500);
      const s = o.position.clone();
      yield* tween(0.42, (t) => {
        o.position.lerpVectors(s, d.chest(), t).y += sin(t * PI) * 1.2;
        o.rotation.x += 9 * sim.dt;
        dust(o.position, 0.5, 2, 1);
      });
      // caught, more or less; so he comes to collect
      d.pose('brace', 1500);
      sfx.thud(1);
      shake(0.5);
      hit(a, d, { dmg: 34, pow: 1, react: ['brace'] });
      const q = d.pos.clone(),
        n = direction(a.pos, d.pos),
        far = clampToArena(q.clone().addScaledVector(n, 2.4));
      yield* tween(0.5, (t) => {
        d.pos.lerpVectors(q, far, easeOut(t));
        o.position.copy(d.pos).addScaledVector(n, -1.3).y = 1.3;
        dust(d.pos, 0.5, 3);
      });
      yield* dash(a, d.pos.clone().addScaledVector(n, -3.4), { look: d.pos });
      a.pose('windR', 700);
      sim.slowTo = 0.4;
      yield* wait(0.1);
      sim.slowTo = 1;
      a.pose('cross', 3400);
      yield* wait(0.05);
      o.removeFromParent();
      rubble(o.position, 46, 9, 7, 0.35);
      blast(o.position.clone(), 'earth', 1.4);
      impact(0.08, a.K.color);
      sfx.boom(1.1);
      hit(a, d, { dmg: 76, pow: 3, fin: 1, vel: [14, 7] });
      yield* wait(0.5);
    },
    function* roomForOne(a, d) {
      call('Room for One', a);
      a.pose('castW', 300);
      sfx.drone();
      yield* wait(0.25);
      const c = d.pos.clone().setY(0),
        W = walls(c, 5, 1.7, 1.15);
      a.pose('up', 700);
      shots.lock(a, d);
      // whoever is watching gets to look over the nearest wall
      const eye = direction(c, cam.wp),
        near = W.reduce((x, o) => (o.dir.dot(eye) > x.dir.dot(eye) ? o : x));
      near.scale.y *= 0.42;
      sfx.crumble();
      yield* tween(0.34, (t) => {
        W.forEach((o) => {
          o.position.y = -2.9 * (1 - easeOut(t));
          dust(o.position.clone().setY(0), 0.4, 1);
        });
        d.pose('guard', 500);
      });
      // knocking, from the inside
      for (let i = 0; i < 2; i++) {
        d.pose(i ? 'cross' : 'kick', 2200);
        yield* wait(0.1);
        sfx.thud(0.7);
        shake(0.2);
        const o = W[i * 2];
        dust(o.position.clone().setY(1.4), 0.5, 6);
        yield* wait(0.14);
      }
      a.pose('seal', 700);
      for (let i = 0; i < 3; i++) {
        const r0 = 1.7 - i * 0.35;
        sfx.thud(1);
        yield* tween(
          0.1,
          (t) =>
            W.forEach((o) => {
              const y = o.position.y;
              o.position.copy(c).addScaledVector(o.dir, r0 - 0.35 * t).y = y;
            }),
          easeIn,
        );
        hit(a, d, { dmg: 13, pow: 1, react: ['gut', 'hang'] });
        yield* wait(0.16);
      }
      // the roof
      const cap = thing(slabGeo, stoneMat);
      a.pose('slam', 1400);
      yield* tween(0.24, (t) => cap.position.copy(c).setY(11 - 9 * t), easeIn);
      [...W, cap].forEach((o) => {
        rubble(o.position.clone().setY(1.2), 12, 7, 8, 0.32);
        o.removeFromParent();
      });
      impact(0.08, a.K.color);
      blast(c.clone().setY(0.5), 'earth', 1.7);
      crater(c.x, c.z, 2.6, 0.5, 1.2, SCORCH.earth);
      sfx.boom(1.2);
      hit(a, d, { dmg: 78, pow: 3, fin: 1, vel: [7, 9] });
      yield* wait(0.5);
    },
  ],

  ultimates: [wholeHill, floorIsMine, hillHasHands],

  // Both palms, one of them on either side
  *execution(a, d, last) {
    shots.grim(a, d);
    const c = d.pos.clone(),
      n = direction(a.pos, d.pos),
      side = vec3(-n.z, 0, n.x),
      H = [-1, 1].map((s) => {
        const o = thing(boulderGeo, stoneMat);
        o.scale.setScalar(1.05);
        o.s = s;
        return o;
      });
    a.pose('open', 200);
    sfx.crumble();
    yield* tween(0.6, (t) => {
      H.forEach((o) => {
        o.position.copy(c).addScaledVector(side, o.s * 3.4).y = -1.6 + 3 * easeOut(t);
        o.rotation.y = t * o.s;
        dust(o.position.clone().setY(0), 0.9, 2);
      });
      a.shakeT = 0.04;
    });
    for (let i = 0; i < 2; i++) {
      const wide = i ? 3 : 3.4;
      a.pose('seal', 2200);
      yield* tween(0.11, (t) =>
        H.forEach(
          (o) => (o.position.copy(c).addScaledVector(side, o.s * (wide - (wide - 1.05) * t * t)).y = 1.4),
        ),
      );
      sfx.thud(1.3);
      shake(0.6);
      d.chip(d.chest(), 2.6);
      dust(c, 1, 14, 5);
      if (i) break;
      hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['hang'] });
      yield* wait(0.2);
      a.pose('open', 300);
      yield* tween(0.35, (t) =>
        H.forEach((o) => (o.position.copy(c).addScaledVector(side, o.s * (1.05 + 1.95 * t)).y = 1.4)),
      );
      d.pose('winded', 200);
      yield* wait(0.2);
    }
    H.forEach((o) => {
      rubble(o.position, 26, 7, 8, 0.35);
      o.removeFromParent();
    });
    last({ vel: [4, 11] });
  },
};
