import { underTheFloor } from './crawler.js';
import { sfx } from '../../audio/sfx.js';
import { noiseBurst } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, max, min, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { tmp } from '../../core/scratch.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip, strike } from '../../fight/combat.js';
import { orbGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { calmBrood, eightHeads, spit, theJar } from './brood.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { arc, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact, screen } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';
const mist = (x, y, z, s = 1) =>
  puff(
    x,
    y,
    z,
    rand(-0.6, 0.6),
    rand(0.1, 0.7),
    rand(-0.6, 0.6),
    rand(0.6, 1.3),
    rand(0.1, 0.24) * s,
    PARTICLE.fume,
    0.2,
    0.6,
  );

export const kit = {
  build,
  aura(f, e) {
    // it drips
    if (random() < 0.3 * e) {
      f.at(pick([f.handR, f.handL || f.handR]), tmp);
      puff(tmp.x, tmp.y - 0.1, tmp.z, 0, -0.3, 0, 0.7, rand(0.04, 0.07), PARTICLE.venom, -9);
    }
    if (random() < 0.1 * e)
      puff(
        f.pos.x + rand(-0.6, 0.6),
        f.pos.y + 0.1,
        f.pos.z + rand(-0.6, 0.6),
        rand(-0.3, 0.3),
        0.3,
        rand(-0.3, 0.3),
        1.2,
        rand(0.08, 0.16),
        PARTICLE.venom,
        0.1,
        0.4,
      );
  },

  impact(p, s) {
    spit(p, 30 * s, 0.8);
    if (s >= 1)
      for (let i = 0; i < 5; i++)
        crater(p.x + rand(-1, 1) * s, p.z + rand(-1, 1) * s, 0.5, 0.03, 1.4, SCORCH.venom);
  },

  sounds: {
    hit: () => noiseBurst(2600, 900, 0.16, 0.25, { q: 3 }),
    shot: () => noiseBurst(900, 3200, 0.2, 0.28, { q: 2, a: 0.02 }),
  },

  *dash(a, from, to) {
    // flat to the floor, side to side, faster than it looks
    a.pose('duck', 1200);
    const L = from.distanceTo(to),
      n = direction(from, to),
      s = pick([-1, 1]) * min(1.1, L * 0.16);
    noiseBurst(3400, 1200, 0.25, 0.2, { q: 2, a: 0.04 });
    let k = 0;
    yield* tween(max(0.17, L / 22), (t, e) => {
      const w = sin(t * PI * 3) * s * (1 - t);
      a.pos.lerpVectors(from, to, t);
      a.pos.x -= n.z * w;
      a.pos.z += n.x * w;
      a.pose('duck', 900);
      if (a.pos.y < 0.3) crater(a.pos.x, a.pos.z, 0.42, 0.02, 1.3, SCORCH.venom);
      mist(a.pos.x, a.pos.y + 0.3, a.pos.z);
      if (e > k * 0.045) {
        k++;
        afterimage(a, 0.22);
      }
    });
    a.pos.copy(to);
  },

  *enter(f) {
    // something long comes in low, goes round the mark twice, and stands up
    const p = f.pos.clone();
    noiseBurst(3000, 800, 0.9, 0.2, { q: 2, a: 0.2 });
    yield* tween(0.95, (t) => {
      for (let i = 0; i < 16; i++) {
        const u = t - i * 0.012;
        if (u < 0) continue;
        const g = u * 13,
          r = 4.4 * (1 - u) + 0.1,
          x = p.x + cos(g) * r,
          z = p.z + sin(g) * r;
        puff(x, 0.18, z, 0, 0.2, 0, 0.16, 0.3 - i * 0.012, PARTICLE.venom, 0);
        if (i == 0) crater(x, z, 0.45, 0.03, 1.5, SCORCH.venom);
      }
    });
    f.vis(true).pose('duck').snap();
    f.dis(0.95, 'venom');
    spit(p.clone().setY(0.4), 60, 1.2);
    f.pose('idle', 60);
    yield* tween(0.6, (t) => {
      f.dis(0.95 * (1 - t));
      f.hov = -0.9 * (1 - smooth(t));
      f.spin = (1 - t) * 5;
    });
    f.dis(0);
    f.hov = f.spin = 0;
  },

  victory(f) {
    if (random() < 0.08) mist(f.pos.x + rand(-2, 2), 0.2, f.pos.z + rand(-2, 2), 1.6);
  },

  specials: [
    function* threeBites(a, d) {
      call('Three Bites', a);
      shots.flurry(d);
      for (let i = 0; i < 3; i++) {
        const g = i * 2.1 + rand(1);
        yield* dash(a, clampToArena(d.pos.clone().add(vec3(cos(g) * 1.4, 0, sin(g) * 1.4)), 10), {
          look: d.pos,
        });
        if (i == 1) {
          d.face(a.pos);
          d.pose('cross', 2200);
          a.pose('duck', 2400);
          sfx.whoosh(0.4);
          yield* wait(0.12);
        }
        yield* strike(a, d, ['jab', 'upper', 'cross'][i], { dmg: 14, pow: 1 });
        // each one stays in
        glow(d.chest(), 1 + i, 'venom', 1, 0.5);
        ring(d.chest(), 1 + i * 0.6, 'venom', 0.5, false);
        sfx.heart(0.6 + i * 0.2);
      }
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 3.6), 10), {
        look: d.pos,
      });
      a.pose('win', 200);
      d.pose('winded', 160);
      shots.beyond(a, d);
      // she does not have to be there for the rest
      for (let i = 0; i < 3; i++) {
        sfx.heart(1);
        hit(a, d, { dmg: 7, pow: 0, quiet: 1, react: ['winded', 'gut'] });
        spit(d.chest(), 16 + i * 10, 0.7);
        yield* wait(0.24 - i * 0.05);
      }
      impact(0.06, a.K.color);
      blast(d.chest(), 'venom', 1.3);
      hit(a, d, { dmg: 58, pow: 3, fin: 1, vel: [6, 10] });
      yield* wait(0.45);
    },
    function* breatheIn(a, d) {
      call('Breathe In', a);
      a.pose('cast2', 400);
      const m = a.at(a.b.hd),
        n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos);
      noiseBurst(1800, 500, 0.8, 0.25, { q: 1, a: 0.2 });
      shots.lock(a, d);
      yield* tween(0.7, (t) => {
        for (let i = 0; i < 12; i++) {
          const u = rand(min(1, t * 1.4)) * (L + 1.5),
            w = u * 0.35;
          mist(m.x + n.x * u - n.z * rand(-w, w), rand(0.3, 1.9), m.z + n.z * u + n.x * rand(-w, w), 1.5);
        }
      });
      const fog = (k = 7) => {
        for (let i = 0; i < k; i++) mist(d.pos.x + rand(-3, 3), rand(0.2, 1.6), d.pos.z + rand(-3, 3), 1.4);
        screen.ca = max(screen.ca, 0.7);
      };
      d.pose('winded', 300);
      hit(a, d, { dmg: 10, pow: 0 });
      a.vis(false);
      shots.alone(d);
      // three of her in the fog, none of them there
      for (let i = 0; i < 3; i++) {
        const g = i * 2.2 + 0.4;
        a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(g) * 1.8, 0, sin(g) * 1.8)), 10));
        a.face(d.pos);
        a.yaw = a.yawTo;
        a.pose(['taunt', 'idle', 'cast'][i]).snap();
        a.update(0);
        afterimage(a, 0.7);
        yield* tween(0.1, () => fog());
        yield* strike(d, a, d.K.combo[i], { miss: true, stay: true });
        yield* tween(0.06, () => fog());
      }
      // the fourth breathes on the back of their neck
      const f = d.fwd().negate();
      a.pos.copy(clampToArena(d.pos.clone().addScaledVector(f, 1.1), 10));
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.pose('grab').snap();
      a.vis(true);
      shots.close(d, 0.6, 3.8);
      d.pose('hang', 300);
      sim.slowTo = 0.5;
      sfx.heart(1);
      yield* tween(0.2, () => fog(4));
      sim.slowTo = 1;
      a.pose('sl2', 2600);
      sfx.slice();
      arc(d.chest(), 2.2, 'venom', [0.3, rand(6), 0], 0.3);
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 92, pow: 3, fin: 1, vel: [10, 7] });
      yield* wait(0.45);
    },
    function* spittingCobra(a, d) {
      call('Spitting Cobra', a);
      if (a.pos.distanceTo(d.pos) < 5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6.5)), {
          look: d.pos,
        });
      a.face(d.pos);
      shots.wide(a, d);
      const pools = [];
      for (let i = 0; i < 5; i++) {
        const o = thing(orbGeo, projectileMaterial.venom),
          from = a.at(a.b.hd).addScaledVector(a.fwd(), 0.5),
          g = rand(PI * 2),
          direct = i == 2 || i == 4,
          to = direct
            ? d.pos.clone().setY(0.6)
            : clampToArena(d.pos.clone().add(vec3(cos(g) * 1.2, 0, sin(g) * 1.2)), 10);
        a.pose(i % 2 ? 'cast' : 'cast2', 1800);
        kit.sounds.shot();
        yield* tween(0.24, (t) => {
          o.position.lerpVectors(from, to, t).y += sin(t * PI) * 1.8;
          o.scale.setScalar(0.8 + sin(t * 20) * 0.12);
          mist(o.position.x, o.position.y, o.position.z, 0.7);
        });
        o.removeFromParent();
        spit(to, 34, 1);
        sfx.splash(0.5);
        for (let k = 0; k < 4; k++)
          crater(to.x + rand(-0.7, 0.7), to.z + rand(-0.7, 0.7), 0.7, 0.03, 1.8, SCORCH.venom);
        pools.push(to);
        if (direct) hit(a, d, { dmg: 14, pow: 1 });
        else slip(d, a, i);
      }
      // nowhere dry left to stand
      a.pose('up', 900);
      yield* tween(0.35, () =>
        pools.forEach((p) => random() < 0.6 && mist(p.x + rand(-0.8, 0.8), 0.15, p.z + rand(-0.8, 0.8))),
      );
      sfx.glass(0.8);
      for (const p of pools)
        for (let i = 0; i < 6; i++)
          spike('venom', vec3(p.x + cos(i * 1.05) * 0.5, 0, p.z + sin(i * 1.05) * 0.5), rand(1, 1.9), {
            a: i * 1.05,
            tilt: 0.6,
            life: 1.2,
          });
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 80, pow: 3, fin: 1, vel: [5, 12] });
      yield* wait(0.5);
    },
  ],

  // Two small cuts, and a walk. It is only a matter of counting
  *execution(a, d, last) {
    shots.grim(a, d);
    for (let i = 0; i < 2; i++) {
      a.pose(i ? 'sl2W' : 'slW', 700);
      yield* wait(0.1);
      a.pose(i ? 'sl2' : 'sl', 3800);
      yield* wait(0.05);
      sfx.slice();
      spit(d.chest(), 16, 0.8);
      d.pose(i ? 'hit2' : 'hit', 1500);
      yield* wait(0.1);
    }
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['winded'] });
    const n = direction(d.pos, a.pos),
      p = a.pos.clone(),
      far = clampToArena(p.clone().addScaledVector(n, 1.8));
    a.face(far.clone().addScaledVector(n, 3));
    let k = 0;
    yield* tween(1.15, (t) => {
      a.pos.lerpVectors(p, far, t);
      a.run = t * 8 + 0.01;
      d.pose(k % 2 ? 'gut' : 'kneel', 300);
      const c = d.chest();
      puff(
        c.x + rand(-0.4, 0.4),
        c.y + rand(-0.6, 0.6),
        c.z + rand(-0.4, 0.4),
        0,
        0.6,
        0,
        0.7,
        0.14,
        PARTICLE.venom,
        0,
      );
      if (t > k * 0.27) {
        k++;
        sfx.heart(1);
        glow(c, 1 + k, 'venom', 0.7, 0.15);
        d.shakeT = 0.1;
      }
    });
    a.run = 0;
    a.pose('taunt', 400);
    yield* wait(0.1);
    spit(d.chest(), 90, 1.8);
    for (let i = 0; i < 9; i++)
      spike('venom', vec3(d.pos.x + cos(i * 0.7) * 0.6, 0, d.pos.z + sin(i * 0.7) * 0.6), rand(1, 1.9), {
        a: i * 0.7,
        tilt: 0.6,
        life: 1.2,
      });
    last({ vel: [4, 12] });
  },

  ultimates: [theJar, eightHeads, underTheFloor],

  reset: calmBrood,
};
