import { drain, theDeep } from './whirl.js';
import { sfx } from '../../audio/sfx.js';
import { noiseBurst } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeOut, floor, max, min, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { tmp } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip } from '../../fight/combat.js';
import { descend } from '../../fight/finale.js';
import { calmSea, leviathan, moonTide, splash } from './sea.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { arc, beam, beams, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, floorUniforms } from '../../world/floor.js';
import { build } from './body.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.7 * e) {
      f.at(pick([f.handR, f.b.hd, f.b.pel]), tmp);
      puff(
        tmp.x + rand(-0.3, 0.3),
        tmp.y,
        tmp.z + rand(-0.3, 0.3),
        0,
        -0.4,
        0,
        0.8,
        rand(0.04, 0.08),
        PARTICLE.tide,
        -9,
      );
    }
    // rain rings where they stand
    if (random() < 0.035 * e)
      ring(f.pos.clone().add(vec3(rand(-0.8, 0.8), 0, rand(-0.8, 0.8))), rand(0.5, 1), 'tide', 0.6);
  },

  impact(p, s) {
    burst(p, floor(46 * s), PARTICLE.tide, 8 * s + 3, { size: 0.12, life: 1.1, grav: -15, up: 0.9 });
    burst(p, floor(18 * s), PARTICLE.snow, 6 * s + 3, { size: 0.12, life: 0.8, grav: -13, up: 0.8 });
    if (s >= 1) sfx.splash(0.6);
  },

  sounds: {
    hit: () => sfx.splash(0.5),
    shot: () => noiseBurst(500, 1700, 0.22, 0.34, { q: 2, a: 0.03 }),
  },

  *dash(a, from, to) {
    // falls apart into water and pulls itself together again
    sfx.splash(0.6);
    a.pose('duck', 900);
    yield* wait(0.05);
    a.shed(90, PARTICLE.tide, 1.6, 0.4, 0.5);
    a.vis(false);
    const L = from.distanceTo(to),
      n = direction(from, to),
      s = pick([-1, 1]) * min(1.6, L * 0.22);
    yield* tween(max(0.16, L / 23), (t) => {
      const w = sin(t * PI * 2) * s;
      a.pos.lerpVectors(from, to, t);
      const x = a.pos.x - n.z * w,
        z = a.pos.z + n.x * w;
      for (let i = 0; i < 9; i++)
        puff(
          x + rand(-0.35, 0.35),
          a.pos.y + rand(0.05, 0.7),
          z + rand(-0.35, 0.35),
          -n.x * 2,
          rand(1, 4),
          -n.z * 2,
          rand(0.3, 0.7),
          rand(0.12, 0.28),
          i % 4 ? PARTICLE.tide : PARTICLE.snow,
          -12,
        );
      if (random() < 0.5) crater(x, z, 0.6, 0.02, 0.8, SCORCH.tide);
    });
    a.pos.copy(to);
    a.vis(true);
    burst(to.clone().add(vec3(0, 0.9, 0)), 40, PARTICLE.tide, 4, { size: 0.12, life: 0.5, grav: -12 });
    a.dis(0.8, 'tide');
    run(tween(0.14, (t) => a.dis(0.8 * (1 - t))));
  },

  *enter(f) {
    // a pool, then a column, then someone standing in it
    yield* tween(0.7, (t) => {
      crater(f.pos.x, f.pos.z, 0.6 + t * 1.6, 0, 1.2, SCORCH.tide);
      if (random() < 0.2) ring(f.pos, 2.5 * t + 0.5, 'tide', 0.6);
    });
    sfx.splash(1);
    f.vis(true).pose('win').snap();
    f.dis(0.95, 'tide');
    yield* tween(0.55, (t) => {
      f.dis(0.95 * (1 - t));
      for (let i = 0; i < 14; i++) {
        const g = rand(PI * 2);
        puff(
          f.pos.x + cos(g) * 0.7,
          rand(0.2, 1),
          f.pos.z + sin(g) * 0.7,
          0,
          rand(5, 10) * (1 - t),
          0,
          0.7,
          0.18,
          i % 4 ? PARTICLE.tide : PARTICLE.snow,
          -12,
        );
      }
    });
    f.dis(0);
    shake(0.3);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.05) splash(vec3(rand(-7, 7), 0, rand(-8, -2)), 0.6);
  },

  specials: [
    function* undertow(a, d) {
      call('Undertow', a);
      a.pose('cast', 500);
      const c = d.pos.clone(),
        pull = floorUniforms.uPull.value;
      sfx.sink();
      shots.sky(a, d);
      let k = 0;
      d.air = true;
      yield* tween(1.05, (t, e) => {
        pull.set(c.x, c.z, 2.4, -1 * smooth(t));
        d.pose('open', 200);
        d.pos.set(c.x + cos(e * 11) * 0.8 * (1 - t), -0.5 * t, c.z + sin(e * 11) * 0.8 * (1 - t));
        d.yawTo += 15 * sim.dt;
        for (let i = 0; i < 14; i++) {
          const g = rand(PI * 2),
            r = rand(0.5, 3.4);
          puff(
            c.x + cos(g) * r,
            0.2 - t * 0.6 * (r < 1.6),
            c.z + sin(g) * r,
            -sin(g) * 6 - cos(g) * 2,
            0.3,
            cos(g) * 6 - sin(g) * 2,
            0.4,
            rand(0.1, 0.24),
            i % 4 ? PARTICLE.tide : PARTICLE.snow,
            0,
          );
        }
        if (e > 0.2 + k * 0.26 && k < 3) {
          k++;
          hit(a, d, { dmg: 13, pow: 0, react: ['open'] });
        }
      });
      a.pose('up', 1500);
      const b = beams[2];
      impact(0.06, a.K.color);
      splash(c, 1);
      hit(a, d, { dmg: 72, pow: 3, fin: 1, vel: [2, 15] });
      yield* tween(0.5, (t) => {
        pull.w = -1 * (1 - min(1, t * 2));
        beam(b, vec3(c.x, -0.4, c.z), vec3(c.x, 7 * easeOut(t), c.z), 0.8 * (1 - t) + 0.02, 'tide');
      });
      b.visible = false;
      pull.w = 0;
      yield* wait(0.3);
    },
    function* lance(a, d) {
      call('Thin as a Coin', a);
      if (a.pos.distanceTo(d.pos) < 5.5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 7)), {
          look: d.pos,
        });
      a.face(d.pos);
      a.pose('castW', 300);
      sfx.charge(0.5);
      yield* tween(0.5, (t) => glow(a.at(a.handR), 0.6 + t * 1.4, 'tide', 1));
      a.pose('cast', 1600);
      shots.beyond(a, d);
      sfx.beam(1.2);
      const n = direction(a.pos, d.pos);
      let k = 0;
      // three passes of a jet that cuts stone; the first two are ducked
      yield* tween(1.2, (t, e) => {
        const s = sin(t * PI * 3) * 3,
          from = a.at(a.handR).addScaledVector(n, 0.8),
          to = d.pos
            .clone()
            .addScaledVector(n, 1.5)
            .add(vec3(-n.z * s, 0.1, n.x * s));
        beam(beams[0], from, to, 0.055, 'tide');
        beam(beams[1], from, to, 0.16, 'tide', 0.25);
        crater(to.x, to.z, 0.5, 0.12, 1.5, SCORCH.tide);
        burst(to, 5, PARTICLE.tide, 6, { size: 0.1, life: 0.5, up: 1, grav: -14 });
        if (random() < 0.5) rubble(to, 2, 2, 6, 0.13);
        if (e > 0.33 + k * 0.4 && k < 2) {
          slip(d, a, k ? 2 : 1);
          k++;
        }
      });
      beams[0].visible = beams[1].visible = false;
      sim.slowTo = 0.4;
      a.pose('slW', 900);
      yield* wait(0.1);
      sim.slowTo = 1;
      a.pose('sl', 2400);
      sfx.slice();
      arc(d.chest(), 3, 'tide', [-PI / 2, rand(6), 0], 0.35);
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 112, pow: 3, fin: 1, vel: [11, 6] });
      splash(d.pos, 0.6);
      yield* wait(0.45);
    },
    function* raindance(a, d) {
      call('Three Puddles', a);
      const c = d.pos.clone(),
        P = [0, 1, 2].map((i) =>
          clampToArena(c.clone().add(vec3(cos(i * 2.1 + 0.5) * 3, 0, sin(i * 2.1 + 0.5) * 3)), 10),
        );
      for (const p of P) {
        ring(p, 2, 'tide', 0.8);
        crater(p.x, p.z, 1.3, 0.05, 1.5, SCORCH.tide);
        sfx.splash(0.4);
        yield* wait(0.1);
      }
      a.shed(120, PARTICLE.tide, 1.5, -0.6, 0.6);
      a.vis(false);
      shots.flurry(d);
      for (let i = 0; i < 5; i++) {
        const p = P[i % 3],
          q = d.pos.clone().addScaledVector(direction(d.pos, p), 1.2);
        a.pos.copy(p);
        a.face(d.pos);
        a.yaw = a.yawTo;
        a.vis(true);
        a.air = true;
        a.pose('cross').snap();
        splash(p, 0.45);
        yield* tween(0.13, (t) => {
          a.pos.lerpVectors(p, q, t).y = sin(t * PI * 0.5) * 0.8;
        });
        a.pose(i % 2 ? 'sl2' : 'sl', 3000);
        const last = i == 4;
        if (!last) {
          hit(a, d, { dmg: 13, pow: 1 });
          afterimage(a, 0.3);
          a.vis(false);
          a.shed(40, PARTICLE.tide, 2, 0.5, 0.5);
          d.face(P[(i + 1) % 3]);
        } else {
          impact(0.06, a.K.color);
          hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [11, 8] });
        }
        yield* wait(0.07);
      }
      yield* descend(a, 0.2);
      yield* wait(0.35);
    },
  ],

  // A sea with room for one, and the trident straight through it
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('up', 240);
    sfx.splash(1);
    const c = d.pos.clone(),
      ball = (r) => {
        for (let i = 0; i < 22; i++) {
          const g = rand(PI * 2),
            y = rand(-1, 1),
            q = Math.sqrt(1 - y * y) * r,
            s = 3.4;
          puff(
            d.pos.x + cos(g) * q,
            d.pos.y + 1.1 + y * r,
            d.pos.z + sin(g) * q,
            -sin(g) * s,
            0,
            cos(g) * s,
            rand(0.15, 0.3),
            rand(0.12, 0.24),
            i % 6 ? PARTICLE.tide : PARTICLE.snow,
            0,
          );
        }
      };
    d.air = true;
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['hang'] });
    yield* tween(1, (t) => {
      d.pos.copy(c).y = smooth(t) * 1.2 + sin(t * 9) * 0.06;
      d.pose('hang', 60);
      d.spin = sin(t * 5) * 0.4;
      ball(1.5);
    });
    a.pose('slW', 500);
    yield* tween(0.25, () => ball(1.5));
    a.pose('cross', 4200);
    sfx.slice();
    yield* tween(0.06, () => ball(1.1));
    d.spin = 0;
    burst(d.chest(), 130, PARTICLE.tide, 12, { size: 0.18, life: 1.2, grav: -14 });
    burst(d.chest(), 40, PARTICLE.snow, 9, { size: 0.14, life: 0.9, grav: -10 });
    sfx.splash(1);
    last({ vel: [14, 7] });
  },

  ultimates: [moonTide, leviathan, theDeep],

  reset() {
    calmSea();
    drain();
  },
};
