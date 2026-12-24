import { weighed } from './scales.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  floor,
  hash,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, strike, strikeSpot } from '../../fight/combat.js';
import { thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { arc, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';
import { bothBlades, candle, lifeline, roomOfCandles, shears } from './shears.js';

const frame = voxMat(0.08, { rough: 0.8, bev: 0.4 });
/** A sliding door with no house. Lit from the other side. */
const doorGeo = (() => {
  const v = new Vox();
  for (let x = -11; x < 11; x++)
    for (let y = 0; y < 32; y++) {
      const X = x < 0 ? -1 - x : x,
        edge = X > 9 || y > 29 || y < 1,
        bar = X % 5 == 0 || y % 6 == 0;
      if (edge) v.box(x, y, -1, x, y, 1, '#2a1c1a');
      else v.set(x, y, 0, ...(bar ? ['#3a2620', 0] : [hash(x, y) > 0.9 ? '#ffb070' : '#ff7a3c', 0.9]));
    }
  v.box(-14, 32, -1, 13, 33, 1, '#1c1214').box(-15, 34, -2, 14, 35, 2, '#120c0e');
  return v.geo(0.08);
})();
const door = (p, yaw) => {
  const o = thing(doorGeo, frame);
  o.position.copy(p);
  o.rotation.y = yaw;
  o.scale.set(0.02, 1, 1);
  return o;
};

const soot = (p, n = 10) => {
  for (let i = 0; i < n; i++)
    puff(
      p.x + rand(-0.4, 0.4),
      rand(0.1, 2.2),
      p.z + rand(-0.4, 0.4),
      rand(-0.5, 0.5),
      rand(0.5, 1.6),
      rand(-0.5, 0.5),
      rand(0.5, 1),
      rand(0.14, 0.28),
      PARTICLE.dust,
      0.5,
    );
};

export const kit = {
  build,
  aura(f, e) {
    // smoke off the shoulders, and now and then a spark somebody will miss
    if (random() < 0.3 * e) {
      const p = f.at(f.b.tor);
      puff(
        p.x + rand(-0.5, 0.5),
        p.y + 1.6,
        p.z + rand(-0.3, 0.3),
        0,
        rand(0.5, 1),
        0,
        0.9,
        rand(0.04, 0.08),
        random() < 0.4 ? PARTICLE.death : PARTICLE.dust,
        0.3,
      );
    }
    if (random() < 0.4 * e) glow(f.at(f.b.tor).add(vec3(0, 1.5, 0)), 1, 'death', 0.2);
  },

  impact(p, s) {
    burst(p, floor(36 * s), PARTICLE.death, 9 * s + 3, { size: 0.12, life: 0.8, grav: -3 });
    burst(p, floor(12 * s), PARTICLE.dust, 4 * s + 2, { size: 0.24, life: 1, grav: 0.6 });
  },

  sounds: {
    hit: () => sfx.slice(),
    shot: () => sfx.whoosh(0.5),
  },

  *dash(a, from, to) {
    // never seen walking. A little nearer every time the light comes back
    const n = Math.max(2, Math.min(4, Math.round(from.distanceTo(to) / 2.2)));
    for (let i = 1; i <= n; i++) {
      afterimage(a, 0.3);
      soot(a.pos, 7);
      a.vis(false);
      yield* wait(0.03);
      a.pos.lerpVectors(from, to, i / n);
      a.vis(true).pose(i % 2 ? 'glide' : 'idle', 2000);
      a.yaw = a.yawTo;
      burst(a.chest(), 8, PARTICLE.death, 3, { size: 0.09, life: 0.5 });
      sfx.tick(1);
      yield* wait(0.045);
    }
    a.pos.copy(to);
  },

  *enter(f) {
    // one candle. Then a mask, much higher up than it should be
    const p = f.pos.clone(),
      n = direction(p, vec3(0, 0, 0)),
      c = candle(p.clone().addScaledVector(n, 1), 1.2);
    sfx.heart(1);
    yield* tween(0.8, (t) => {
      c.burn(1.6);
      uniforms.uDark.value = t * 0.6;
    });
    f.pose('bow').snap();
    f.vis(true);
    f.dis(0.9, 'death');
    yield* tween(0.6, (t) => {
      c.burn(1.6);
      f.dis(0.9 * (1 - t));
    });
    f.dis(0);
    c.out();
    sfx.thud(0.8);
    yield* tween(0.25, (t) => (uniforms.uDark.value = 0.6 * (1 - t)));
    c.removeFromParent();
    f.pose('idle', 80);
    yield* wait(0.2);
  },

  victory(f) {
    if (random() < 0.03) soot(f.pos.clone().add(vec3(rand(-2, 2), 0, rand(-2, 2))), 5);
  },

  specials: [
    function* redThread(a, d) {
      call('Red Thread', a);
      a.pose('cast', 300);
      sfx.sink();
      shots.duel(a, d);
      const n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos);
      yield* tween(0.4, (t) => lifeline(a.at(a.handL), a.at(a.handL).lerp(d.chest(), t)));
      d.pose('hit', 700);
      sfx.heart(1);
      // it turns out to have been tied on for years
      const p = d.pos.clone();
      for (let i = 0; i < 3; i++) {
        a.pose(i % 2 ? 'cast' : 'castW', 1100);
        const u0 = i / 3,
          s = pick([-1, 1]);
        d.pose(pick(['gut', 'open', 'hit2']), 900);
        yield* tween(
          0.17,
          (t) => {
            const u = (u0 + t / 3) * (1 - 2.4 / Math.max(2.5, L));
            d.pos.copy(p).addScaledVector(n, -u * L).y = sin(t * PI) * 0.5;
            d.pos.x += -n.z * s * sin(t * PI) * 0.7;
            d.pos.z += n.x * s * sin(t * PI) * 0.7;
            lifeline(a.at(a.handL), d.chest());
          },
          easeOut,
        );
        hit(a, d, { dmg: 10, pow: 0 });
        yield* tween(0.09, () => lifeline(a.at(a.handL), d.chest()));
      }
      d.pos.y = 0;
      d.pose('winded', 200);
      a.pose('slW', 500);
      shots.lock(a, d);
      yield* tween(0.3, () => lifeline(a.at(a.handL), d.chest()));
      a.pose('sl', 3400);
      const m = a.at(a.handL).lerp(d.chest(), 0.5);
      arc(m, 1.6, 'death', [0, rand(6), PI / 2], 0.25);
      sfx.slice();
      // cut. Everything that was holding them up was on that thread
      sim.slowTo = 0.25;
      d.pose('hang', 300);
      uniforms.uDark.value = 0.6;
      yield* wait(0.12);
      uniforms.uDark.value = 0;
      sim.slowTo = 1;
      impact(0.08, a.K.color);
      ring(d.chest(), 2.8, 'death', 0.4, false);
      hit(a, d, { dmg: 82, pow: 3, fin: 1, vel: [11, 8] });
      yield* wait(0.45);
    },
    function* countThem(a, d) {
      call('Count the Candles', a);
      a.pose('castW', 300);
      const c = d.pos.clone().setY(0),
        C = [...Array(7)].map((_, i) => {
          const g = (i / 7) * PI * 2;
          return candle(vec3(c.x + cos(g) * 2.1, 9, c.z + sin(g) * 2.1), 2.3);
        });
      sfx.whoosh(0.6);
      yield* tween(0.4, (t) =>
        C.forEach((o, i) => {
          o.position.y = 9 * (1 - easeIn(Math.min(1, t * 1.6 - i * 0.08)));
          if (o.position.y < 0 || t * 1.6 - i * 0.08 < 0)
            o.position.y = Math.max(0, Math.min(9, o.position.y));
          o.burn();
        }),
      );
      C.forEach((o) => (o.position.y = 0));
      sfx.thud(0.7);
      shots.figure(a, d);
      d.pose('guard', 400);
      a.pose('taunt', 300);
      // one, two
      for (let i = 0; i < 6; i++) {
        const o = C[i];
        o.out();
        // pinched out, one after the other
        a.face(o.position);
        a.pose(i % 2 ? 'castW' : 'cast', 1100);
        sfx.tick(1);
        burst(o.position.clone().setY(1), 10, PARTICLE.dust, 1.2, { size: 0.12, life: 1, grav: 2 });
        uniforms.uDark.value = 0.1 * (i + 1);
        crater(o.position.x, o.position.z, 0.8, 0.1, 1, SCORCH.death);
        d.face(o.position);
        hit(a, d, { dmg: 7, pow: 0, react: ['hit', 'hit2', 'gut'] });
        yield* tween(0.2 - i * 0.024, () => C.forEach((q) => q.burn()));
      }
      // the last one jumps back up by itself
      const l = C[6];
      a.face(d.pos);
      a.pose('up1', 500);
      shots.lock(a, d);
      sim.slowTo = 0.5;
      uniforms.uDark.value = 0;
      yield* tween(0.2, (t) => l.burn(1.4 + t * 3));
      sim.slowTo = 1;
      a.pose('slam', 1800);
      C.forEach((o) => o.removeFromParent());
      impact(0.07, a.K.color);
      for (let i = 0; i < 7; i++)
        for (let k = 0; k < 14; k++)
          puff(
            C[i].position.x,
            0.2,
            C[i].position.z,
            (c.x - C[i].position.x) * 1.4,
            rand(4, 13),
            (c.z - C[i].position.z) * 1.4,
            rand(0.4, 0.8),
            rand(0.14, 0.32),
            PARTICLE.death,
            0,
          );
      blast(c.clone().setY(1), 'death', 1.6);
      sfx.boom(1);
      hit(a, d, { dmg: 76, pow: 3, fin: 1, vel: [6, 13] });
      yield* wait(0.5);
    },
    function* afterYou(a, d) {
      call('After You', a);
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      const n = direction(a.pos, d.pos),
        yaw = atan2(n.x, n.z),
        A = d.pos.clone().addScaledVector(n, 1.7),
        one = door(A, yaw);
      a.pose('cast', 700);
      sfx.rustle(1);
      shots.lock(a, d);
      yield* tween(0.2, (t) => (one.scale.x = 0.02 + 0.98 * t), easeOut);
      yield* strike(a, d, 'kick', { dmg: 26, pow: 2, stay: 1, rest: 0 });
      const p = d.pos.clone();
      d.air = true;
      yield* tween(0.12, (t) => (d.pos.lerpVectors(p, A, t).y = 0.3));
      d.vis(false);
      burst(A.clone().setY(1.2), 40, PARTICLE.death, 6, { size: 0.12, life: 0.7 });
      yield* tween(0.14, (t) => (one.scale.x = 1 - 0.98 * t));
      one.removeFromParent();
      sfx.thud(1);
      // a moment of quiet. Then the other side of it
      a.face(a.pos.clone().sub(n));
      a.pose('slW', 260);
      yield* wait(0.35);
      const Q = clampToArena(a.pos.clone().addScaledVector(n, -1.4)).setY(4.6),
        two = door(Q, yaw);
      two.rotation.x = PI / 2;
      sfx.rustle(1);
      shots.wide(a, d);
      yield* tween(0.18, (t) => (two.scale.x = 0.02 + 0.98 * t), easeOut);
      d.pos.copy(Q);
      d.pose('fly').snap();
      d.vis(true);
      const o = shears(0.5);
      o.position.copy(a.chest()).addScaledVector(n, -0.2);
      o.rotation.set(0, yaw + PI, 0);
      yield* tween(
        0.3,
        (t) => {
          d.pos.y = Q.y - (Q.y - 1) * t;
          o.open(0.2 + 0.5 * t);
          two.scale.x = 1 - 0.98 * smooth(t);
        },
        easeIn,
      );
      two.removeFromParent();
      a.pose('sl', 3400);
      yield* tween(0.05, (t) => o.open(0.7 * (1 - t)));
      o.removeFromParent();
      impact(0.08, a.K.color);
      sfx.slice();
      sfx.parry(1);
      shake(0.4);
      rubble(a.pos, 12, 5, 6);
      hit(a, d, { dmg: 82, pow: 3, fin: 1, vel: [13, 7] });
      yield* wait(0.45);
    },
  ],

  ultimates: [roomOfCandles, bothBlades, weighed],

  // On one knee, facing away from it. They hear them open
  *execution(a, d, last) {
    shots.grim(a, d);
    const n = direction(a.pos, d.pos),
      c = d.pos.clone(),
      o = shears(0.62);
    o.rotation.y = atan2(n.x, n.z);
    a.pose('castW', 260);
    const end = c.clone().addScaledVector(n, -2.5).setY(1.15);
    sfx.sink();
    yield* tween(0.7, (t) => {
      o.position.copy(end).addScaledVector(n, -1.6 * (1 - easeOut(t)));
      o.open(0.05 + 0.6 * smooth(t));
      lifeline(d.chest(), vec3(c.x, 7, c.z));
      d.pose('kneel', 160);
      uniforms.uDark.value = 0.55 * t;
    });
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    sfx.heart(1);
    yield* tween(0.45, () => lifeline(d.chest(), vec3(c.x, 7, c.z)));
    a.pose('sl', 3400);
    yield* tween(0.05, (t) => o.open(0.65 * (1 - t)));
    sfx.slice();
    sfx.parry(1);
    impact(0.06, a.K.color);
    yield* wait(0.16);
    uniforms.uDark.value = 0;
    o.removeFromParent();
    last({ vel: [5, 10] });
  },
};
