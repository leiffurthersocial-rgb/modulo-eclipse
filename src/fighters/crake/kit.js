import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  cos,
  easeIn,
  easeOut,
  floor,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slash, strike } from '../../fight/combat.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { wave } from '../../world/floor.js';
import { crows, fly, land, mate, wheel } from './birds.js';
import { build } from './body.js';
import { afterDark, dismiss, newHat, tallerAtNight, yourTurn } from './harvest.js';
// He was put up to frighten them. It turned out they had a lot in common.

const straw = (p, n, sp = 4) => burst(p, n, PARTICLE.gold, sp, { size: 0.07, life: 1.1, grav: -3 });
const q = vec3();

export const kit = {
  build,
  reset: dismiss,

  aura(f, e) {
    if (random() < 0.05 * e) {
      const p = f.chest();
      puff(
        p.x + rand(-0.4, 0.4),
        p.y,
        p.z + rand(-0.4, 0.4),
        rand(-0.3, 0.3),
        0.2,
        rand(-0.3, 0.3),
        1.6,
        0.08,
        PARTICLE.crow,
        -0.6,
      );
    }
    if (random() < 0.4) glow(f.chest().addScaledVector(f.fwd(), 0.25), 0.7, 'crow', 0.35);
  },

  impact(p, s) {
    burst(p, floor(24 * s), PARTICLE.crow, 6 * s + 3, { size: 0.12, life: 0.8, grav: -2 });
    if (s > 0.6) straw(p, floor(10 * s));
  },

  sounds: { hit: () => sfx.rustle(0.6), shot: () => sfx.rustle(0.8) },

  *dash(a, from, to) {
    // a cloud of them leaves, and he is wherever they come down
    a.pose('open', 1600);
    burst(a.chest(), 30, PARTICLE.crow, 5, { size: 0.15, life: 0.6 });
    sfx.rustle(1);
    a.vis(false);
    const c = vec3();
    for (let i = 0; i < 16; i++) land(i, from);
    yield* tween(
      0.2,
      (t) => {
        a.pos.lerpVectors(from, to, t);
        c.copy(a.pos).y = 0;
        wheel(16, c, 0.75, 1.9, t * 3, 0.9);
      },
      smooth,
    );
    crows.hide();
    a.pos.copy(to);
    a.vis(true).pose('idle', 700);
    burst(a.chest(), 16, PARTICLE.crow, 4, { size: 0.13, life: 0.5 });
  },

  *enter(f) {
    // a scarecrow, as far as anybody can see. Then a bird sits down on it, and it turns its head
    const p = f.pos.clone();
    f.vis(true).pose('win').snap();
    f.pos.y = 0.6;
    f.air = true;
    const top = f.at(f.b.hd).add(vec3(0, 1.1, 0));
    land(0, vec3(p.x + 6, 6, p.z + 4));
    yield* tween(0.85, (t) => {
      fly(0, q.set(p.x + 6 * (1 - t), top.y + 4 * (1 - t) ** 2, p.z + 4 * (1 - t)), 1.3);
      crows.count = 1;
    });
    sfx.tick(0.7);
    yield* tween(0.3, () => fly(0, top, 1.3));
    for (let i = 0; i < 40; i++) land(i, top);
    f.pose('crouch', 420);
    sfx.rustle(1.2);
    yield* tween(0.55, (t) => {
      f.pos.y = 0.6 * max(0, 1 - t * 3);
      wheel(40, p, 1 + t * 9, 2.4 + t * 5, t * 3, 1.2);
    });
    crows.hide();
    f.air = false;
    f.pos.copy(p);
    f.pose('idle', 120);
    yield* wait(0.3);
  },

  victory(f) {
    wheel(14, f.pos, 2, 3, sim.time * 0.7, 1);
  },

  specials: [
    function* haymaker(a, d) {
      call('Haymaker', a);
      shots.lock(a, d);
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 1.7)), {
        look: d.pos,
      });
      // in, up, and over. The way it is done
      for (let i = 0; i < 3; i++) {
        const n = direction(a.pos, d.pos);
        a.pose('upW', 900);
        yield* wait(0.09);
        a.pose('upper', 2600);
        sfx.whoosh(0.7);
        slash(a, [PI / 2, 0, 0], 2.2);
        hit(a, d, { dmg: 14, pow: 1, react: ['hitUp', 'open'] });
        straw(d.chest(), 26, 6);
        d.air = true;
        const p = d.pos.clone(),
          s = a.pos.clone(),
          to = clampToArena(p.clone().setY(0).addScaledVector(n, 1), 10);
        yield* tween(0.36, (t) => {
          d.pos.lerpVectors(p, to, t).y = p.y * (1 - t) + sin(t * PI) * (1.8 + i * 0.5) + 0.35 * t;
          d.flip = -PI * 2 * t;
          a.pos.lerpVectors(s, to.clone().addScaledVector(n, -1.5), smooth(t));
          if (t > 0.6) a.pose('upW', 900);
        });
        d.flip = 0;
      }
      // enough farming
      a.pose('windR', 500);
      const y = d.pos.y,
        n = direction(a.pos, d.pos);
      yield* tween(0.3, (t) => {
        d.pos.y = y + sin(t * PI) * 0.5 + (1 - y) * t;
        glow(a.at(a.handR), 0.8 + t * 3, 'crow', 0.8);
      });
      a.pos.addScaledVector(n, 0.4);
      a.pose('cross', 3600);
      impact(0.07, a.K.color, 0);
      straw(d.chest(), 60, 11);
      d.air = false;
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [14, 5] });
      shake(0.4);
      yield* wait(0.45);
    },

    function* nothingButStraw(a, d) {
      call('Nothing but Straw', a);
      const n = direction(d.pos, a.pos),
        c = clampToArena(d.pos.clone().addScaledVector(n, 1.7)).setY(0);
      shots.auto(a, d, 1);
      a.pose('win', 400);
      yield* wait(0.25);
      // go on then
      const p = d.pos.clone();
      a.pos.copy(c);
      a.face(d.pos);
      d.pose('windR', 700);
      yield* wait(0.16);
      d.pose('cross', 3000);
      sfx.swing(d.c);
      yield* wait(0.06);
      const H = newHat(),
        h = a.at(a.b.hd).add(vec3(0, 0.45, 0));
      a.vis(false);
      sfx.rustle(1.4);
      straw(c.clone().setY(1.2), 110, 7);
      burst(c.clone().setY(1.2), 40, PARTICLE.crow, 6, { size: 0.16, life: 0.9 });
      shots.under(d, 1.9, 4);
      // nothing in there. Only the hat, and that takes its time
      let look = 0;
      yield* tween(0.85, (t) => {
        H.position.set(
          h.x + sin(t * 9) * 0.5,
          h.y + 0.6 + sin(t * PI) * 0.8 - t * 2.4,
          h.z + cos(t * 9) * 0.4 - n.z * t,
        );
        H.position.y = max(0.2, H.position.y);
        H.rotation.set(sin(t * 8) * 0.4, t * 4, cos(t * 7) * 0.4);
        d.pos.copy(p);
        if (t > 0.35 && !look) {
          look = 1;
          d.pose('guard', 260);
        }
        if (t > 0.62 && look == 1) {
          look = 2;
          d.pose('winded', 200);
        }
      });
      const back = clampToArena(p.clone().addScaledVector(n, -1.5));
      a.pos.copy(back);
      a.face(p);
      a.yaw = a.yawTo;
      a.vis(true).pose('slW').snap();
      burst(a.chest(), 26, PARTICLE.crow, 4, { size: 0.14, life: 0.6 });
      sfx.tick(1.6);
      yield* tween(0.2, () => {
        for (const s of [-0.1, 0.1]) glow(a.at(a.b.hd).add(vec3(s, 0.25, 0)), 0.8, 'crow', 1);
      });
      for (const st of ['sl', 'sl2']) yield* strike(a, d, st, { dmg: 17, pow: 1, stay: 1 });
      a.pose('upW', 900);
      yield* wait(0.14);
      a.pose('upper', 3000);
      sfx.slice();
      slash(a, [PI / 2, 0, 0], 2.6);
      impact(0.06, a.K.color, 1);
      wheel(30, d.pos, 1, 2, 0, 1);
      hit(a, d, { dmg: 72, pow: 3, fin: 1, vel: [4, 11] });
      const o = d.pos.clone();
      yield* tween(0.5, (t) => {
        wheel(30, o, 1 + t * 9, 2 + t * 7, t * 2, 1.1);
        H.scale.setScalar(max(0.01, 1 - t));
      });
      crows.hide();
      H.removeFromParent();
    },

    function* feedingTime(a, d) {
      call('Feeding Time', a);
      const N = 90,
        c = d.pos.clone().setY(0),
        n = direction(a.pos, d.pos);
      shots.border(a, d, 7);
      a.pose('castW', 600);
      yield* wait(0.2);
      a.pose('cast', 2200);
      sfx.rustle(0.8);
      const h = a.at(a.handR);
      for (let i = 0; i < 70; i++) {
        const v = d.chest().sub(h).multiplyScalar(2.1);
        puff(
          h.x,
          h.y,
          h.z,
          v.x + rand(-1.6, 1.6),
          v.y + rand(1.5, 5),
          v.z + rand(-1.6, 1.6),
          1.6,
          0.07,
          PARTICLE.gold,
          -7,
          0.3,
        );
      }
      yield* wait(0.42);
      hit(a, d, { dmg: 6, pow: 0, react: ['guard'], quiet: 1 });
      d.pose('taunt', 260);
      const S = [...Array(N)].map((_, i) => {
        const m = mate(i);
        return vec3(c.x + sin(m.g) * 14, 5 + m.y * 7, c.z + cos(m.g) * 14);
      });
      S.forEach((s, i) => land(i, s));
      a.pose('up1', 500);
      sfx.roar();
      let hits = 0;
      yield* tween(0.95, (t) => {
        S.forEach((s, i) => {
          const m = mate(i),
            // in five waves, each straight through to the other side
            w = (i % 5) / 5,
            u = min(1.6, max(0, t * 2.3 - w * 1.25)),
            e = u * 2 - 1;
          q.set(
            c.x + sin(m.g) * -14 * e + sin(m.f) * 0.5,
            1.1 + m.y * 0.9 + (u < 0.5 ? (0.5 - u) * 12 : (u - 0.5) * 8) * (0.4 + m.r),
            c.z + cos(m.g) * -14 * e + cos(m.f) * 0.5,
          );
          fly(i, q, 1.15);
        });
        crows.count = N;
        if (t * 2.3 > hits * 0.25 + 0.5 && hits < 5) {
          hits++;
          hit(a, d, { dmg: 11, pow: hits % 2, react: ['hit', 'hit2', 'gut', 'crouch'] });
          d.pos.copy(c);
        }
      });
      // they sit down on it first, the way they do
      shots.under(d, 2.6, 5, a);
      d.pose('crouch', 700);
      sfx.rustle(0.6);
      yield* tween(0.3, (t) => wheel(N, q.copy(c).setY(1.1), 0.5 - 0.1 * t, 1.2, t * 0.3, 1));
      hit(a, d, { dmg: 6, pow: 0, react: ['guard'], quiet: 1 });
      // everybody takes a corner
      d.air = true;
      d.pose('hang', 300);
      const top = 5.2;
      yield* tween(
        0.55,
        (t) => {
          d.pos.copy(c).y = top * t;
          wheel(N, d.pos, 0.95, 1.8, t * 2, 1.1);
        },
        smooth,
      );
      a.pose('slam', 2600);
      sfx.whoosh(1);
      yield* tween(
        0.22,
        (t) => {
          d.pos.y = top * (1 - t);
          wheel(N, q.copy(c).setY(top), 1 + t * 5, 2 + t * 2, 2 + t, 1.1);
          d.flip = -t * 2;
        },
        easeIn,
      );
      d.flip = 0;
      d.pos.copy(c);
      d.air = false;
      impact(0.06, a.K.color, 3);
      wave(c, 0.6);
      hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [3, 8] });
      yield* tween(0.45, (t) => wheel(N, q.copy(c).setY(top + t * 8), 6 + t * 10, 4, 3 + t, 1.1), easeOut);
      crows.hide();
      a.pose('idle', 200);
      a.face(d.pos.clone().addScaledVector(n, 1));
    },
  ],

  *execution(a, d, last) {
    // pinned to the floor by the fork, and it goes quiet
    shots.grim(a, d);
    const c = d.pos.clone();
    a.pose('slamW', 500);
    yield* wait(0.26);
    a.pose('slam', 2600);
    sfx.slice();
    hit(a, d, { dmg: 24, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    d.pose('kneel', 700);
    straw(d.chest(), 20);
    yield* wait(0.3);
    a.pose('taunt', 260);
    // the first one lands on his shoulder. The others are not so patient
    for (let i = 0; i < 60; i++) {
      const m = mate(i);
      land(i, vec3(c.x + sin(m.g) * 9, 6, c.z + cos(m.g) * 9));
    }
    sfx.rustle(1.4);
    yield* tween(0.55, (t) => wheel(60, c, 9 - 8.2 * smooth(t), 2.2 + (1 - t) * 4, t * 2.5, 1.1));
    hit(a, d, { dmg: 20, pow: 0, quiet: 1, mercy: 1, react: ['bear'] });
    yield* tween(0.3, (t) => wheel(60, c, 0.8, 2.2, 2.5 + t, 1.1));
    a.pose('upper', 2800);
    slash(a, [PI / 2, 0, 0], 2.4);
    last({ vel: [4, 10] });
    yield* tween(0.35, (t) => wheel(60, c, 0.8 + t * 12, 2.2 + t * 7, 3.5 + t, 1.1));
    crows.hide();
    a.face(c);
  },

  ultimates: [afterDark, yourTurn, tallerAtNight],
};
