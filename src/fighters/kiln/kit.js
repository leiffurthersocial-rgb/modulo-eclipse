import { threeBlows } from './anvil.js';
import { bellows, caldera } from './caldera.js';
import { build } from './body.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import {
  PI,
  atan2,
  clamp,
  cos,
  easeIn,
  easeOut,
  floor,
  hypot,
  lerp,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { clampToArena, dash, direction, hit } from '../../fight/combat.js';
import { crater, wave } from '../../world/floor.js';
import { dragon } from './dragon.js';
import { glow } from '../../fx/halos.js';
import { impact, screen, shake, white } from '../../render/screen.js';
import { lamp } from '../../render/lights.js';
import { noiseBurst } from '../../audio/synth.js';
import { rubble } from '../../fx/debris.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { sim, tween, wait } from '../../core/sim.js';
import { tmp } from '../../core/scratch.js';

export const kit = {
  build,
  aura(f, e) {
    const S = f.K.scale,
      R = f.b;
    for (let i = 0; i < 2.4 * e; i++) {
      f.at(pick([R.hd, f.handR, f.handL, R.hd]), tmp);
      puff(
        tmp.x + rand(-0.14, 0.14),
        tmp.y + (i % 2 ? 0.5 * S * 10 : 0),
        tmp.z + rand(-0.14, 0.14),
        rand(-0.4, 0.4),
        rand(1, 2.4),
        rand(-0.4, 0.4),
        rand(0.25, 0.6),
        rand(0.07, 0.15),
        PARTICLE.fire,
        2,
      );
    }
    if (random() < 0.1 * e) f.shed(1, PARTICLE.ember, 0.6, 1.4, 1.2, 0.8);
  },

  impact(p, s) {
    burst(p, floor(40 * s), PARTICLE.ember, 9 * s + 4, { size: 0.07, life: 1.5, grav: -7, drag: 0.6 });
    burst(p, floor(26 * s), PARTICLE.dust, 4 * s + 2, { size: 0.3, life: 1.7, grav: 0.8, up: 0.6 });
  },

  sounds: {
    hit() {
      noiseBurst(900, 160, 0.35, 0.32, { type: 'lowpass' });
    },
    shot() {
      noiseBurst(400, 1200, 0.25, 0.38, { a: 0.03 });
    },
  },

  *dash(a, from, to) {
    const L = from.distanceTo(to);
    a.pose('upW', 700);
    yield* wait(0.12);
    a.pose('charge', 800);
    sfx.whoosh(1);
    const n = direction(from, to);
    burst(from.clone().setY(0.4), 46, PARTICLE.fire, 6, { dir: n.clone().negate(), size: 0.2 });
    crater(from.x, from.z, 0.9, 0.1, 0.9, SCORCH.fire);
    wave(from, 0.16);
    glow(from.clone().setY(0.6), 4, 'fire', 1, 0.2);
    yield* tween(max(0.12, L / 24), (t) => {
      a.pos.lerpVectors(from, to, t);
      for (let i = 0; i < 5; i++)
        puff(
          a.pos.x + rand(-0.3, 0.3),
          rand(0.1, 1.9) + a.pos.y,
          a.pos.z + rand(-0.3, 0.3),
          -n.x * 3 + rand(-1, 1),
          rand(0, 1.5),
          -n.z * 3 + rand(-1, 1),
          rand(0.3, 0.7),
          rand(0.12, 0.28),
          PARTICLE.fire,
          2,
        );
      if (random() < 0.5) crater(a.pos.x, a.pos.z, 0.5, 0.02, 0.7, SCORCH.fire);
    });
    a.pos.copy(to);
  },

  *enter(f) {
    f.vis(true).pose('slamW').snap();
    f.air = true;
    sfx.whoosh(1);
    yield* tween(
      0.35,
      (t) => {
        f.pos.y = 13 * (1 - t);
        for (let i = 0; i < 9; i++)
          puff(
            f.pos.x + rand(-0.6, 0.6),
            f.pos.y + rand(2),
            rand(-0.6, 0.6),
            0,
            rand(3, 8),
            0,
            0.6,
            0.3,
            PARTICLE.fire,
          );
      },
      easeIn,
    );
    f.pos.y = 0;
    f.air = false;
    f.pose('slam', 2500);
    blast(f.pos.clone().setY(0.3), 'fire', 1.3);
    crater(f.pos.x, f.pos.z, 1.8, 0.25, 1.5, SCORCH.fire);
    rubble(f.pos, 36, 6, 8);
    sfx.boom(1);
    shake(0.8);
    yield* wait(0.3);
    f.pose('idle', 90);
  },

  victory(w) {
    w.shed(2, PARTICLE.ember, 1, 3, 1.4);
  },

  specials: [
    function* meteor(a, d) {
      call('Falling Forge', a);
      a.pose('upW', 500);
      yield* wait(0.22);
      a.air = true;
      a.pose('slamW', 400);
      const p = a.pos.clone(),
        t = d.pos.clone();
      burst(p.clone().setY(0.2), 60, PARTICLE.fire, 7, { size: 0.22 });
      wave(p, 0.35);
      rubble(p, 16);
      sfx.whoosh(1);
      shots.sky(a, d);
      a.lit = true;
      yield* tween(
        0.55,
        (k) => {
          a.pos.lerpVectors(p, t, k);
          a.pos.y = sin(k * PI * 0.5) * 8;
        },
        easeOut,
      );
      sim.slowTo = 0.35;
      yield* wait(0.12);
      sim.slowTo = 1;
      a.pose('slam', 900);
      sfx.whoosh(1);
      yield* tween(
        0.2,
        (k) => {
          a.pos.y = 8 * (1 - k);
          for (let i = 0; i < 12; i++)
            puff(
              a.pos.x + rand(-0.6, 0.6),
              a.pos.y + rand(2),
              a.pos.z + rand(-0.6, 0.6),
              0,
              rand(4, 9),
              0,
              0.6,
              0.32,
              PARTICLE.fire,
            );
        },
        easeIn,
      );
      a.pos.y = 0;
      a.air = false;
      a.lit = false;
      d.pos.addScaledVector(direction(a.pos, d.pos), 1);
      blast(a.pos.clone().setY(0.4), 'fire', 2.2);
      crater(a.pos.x, a.pos.z, 3, 0.5, 1.7, SCORCH.fire);
      rubble(a.pos, 80, 9, 12);
      wave(a.pos, 0.85, 15);
      impact(0.08, a.K.color);
      sfx.boom(1.3);
      shake(1);
      hit(a, d, { dmg: 120, pow: 3, fin: 1, vel: [11, 9] });
      yield* wait(0.5);
    },
    function* fissure(a, d) {
      call('Vein of the World', a);
      if (a.pos.distanceTo(d.pos) < 5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6)), {
          look: d.pos,
        });
      a.face(d.pos);
      a.pose('slamW', 400);
      yield* wait(0.35);
      a.pose('slam', 1800);
      yield* wait(0.05);
      const n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos);
      wave(a.pos, 0.4);
      shake(0.5);
      sfx.boom(0.8);
      for (let i = 1; i <= 8; i++) {
        const p = a.pos.clone().addScaledVector(n, 0.6 + (L * i) / 8);
        const s = vec3(-n.z, 0, n.x).multiplyScalar(i < 8 ? rand(-0.6, 0.6) : 0);
        p.add(s);
        crater(p.x, p.z, 0.9 + i * 0.07, 0.2, 1.7, SCORCH.fire);
        for (let k = 0; k < 44; k++)
          puff(
            p.x + rand(-0.35, 0.35),
            rand(0.4),
            p.z + rand(-0.35, 0.35),
            rand(-0.7, 0.7),
            rand(4, 11 + i * 0.5),
            rand(-0.7, 0.7),
            rand(0.4, 0.9),
            rand(0.14, 0.34),
            PARTICLE.fire,
            -5,
          );
        rubble(p, 8, 3, 9);
        glow(p.clone().setY(1.2), 4, 'fire', 1, 0.3);
        lamp(p.clone().setY(1.5), 'fire', 110, 0.5);
        sfx.thud(0.8);
        shake(0.2);
        yield* wait(0.06);
      }
      hit(a, d, { dmg: 104, pow: 3, fin: 1, vel: [3, 13] });
      yield* wait(0.5);
    },
    bellows,
  ],

  // One hand on the face, and the furnace door opened behind it
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('grab', 900);
    yield* wait(0.12);
    sfx.thud(1);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['hang'] });
    const n = direction(a.pos, d.pos);
    d.air = true;
    a.pose('cast', 200);
    sfx.charge(0.9);
    yield* tween(0.95, (t) => {
      d.pose('hang', 160);
      d.pos.copy(a.pos).addScaledVector(n, 1.35).y = smooth(t) * 0.9;
      const p = d.at(d.b.hd);
      glow(p, 1 + t * 4, 'fire', 0.9);
      for (let i = 0; i < 3 + t * 9; i++)
        puff(
          p.x,
          p.y + 0.2,
          p.z,
          n.x * rand(2, 9) + rand(-2, 2),
          rand(-1, 4),
          n.z * rand(2, 9) + rand(-2, 2),
          rand(0.3, 0.6),
          rand(0.12, 0.3),
          PARTICLE.fire,
          2,
        );
      d.shakeT = 0.05;
      screen.trauma = max(screen.trauma, 0.1 + t * 0.25);
    });
    // shut
    yield* wait(0.12);
    a.pose('slam', 3000);
    const q = d.pos.clone();
    yield* tween(0.09, (t) => (d.pos.y = q.y * (1 - t)));
    crater(d.pos.x, d.pos.z, 2.6, 0.5, 1.7, SCORCH.fire);
    rubble(d.pos, 46, 8, 10);
    last({ vel: [9, 11] });
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('fire', 3);
      shots.hero(a);
      a.lit = true;
      a.pose('win', 160);
      sfx.charge(1.2);
      yield* tween(1.1, (t, e) => {
        glow(a.chest(), 2 + t * 2, 'fire', 0.25);
        a.shed(1, PARTICLE.fire, 1, 2.5, 0.7, 1.1);
        if (random() < 0.3) {
          crater(a.pos.x + rand(-1, 1), a.pos.z + rand(-1, 1), 0.9, 0.03, 1.2, SCORCH.fire);
          rubble(a.pos, 2, 2, 5, 0.16);
        }
        screen.trauma = max(screen.trauma, 0.2);
      });
      a.pose('slamW', 400);
      yield* wait(0.22);
      shots.wide(a, d);
      a.pose('slam', 2000);
      yield* wait(0.05);
      call('First Kiln Dragon', a, 1);
      impact(0.08, a.K.color);
      blast(a.pos.clone().setY(0.3), 'fire', 1.8);
      wave(a.pos, 0.7, 14);
      rubble(a.pos, 50, 7, 10);
      sfx.boom(1.1);
      shake(0.8);
      for (let i = 0; i < 26; i++) {
        const g = rand(6.3),
          r = rand(1, 9);
        crater(cos(g) * r, sin(g) * r, rand(0.7, 1.5), 0.08, 1.6, SCORCH.fire);
      }
      yield* wait(0.35);
      const o = a.pos.clone(),
        t0 = vec3();
      // The body follows a single curve: out of the crater, two coils of the arena, over the top, down
      const path = (u, out = vec3()) => {
        const c = clamp(u, -0.6, 1);
        if (c <= 0.1) return out.set(o.x, lerp(-9, 2.7, clamp((c + 0.6) / 0.7)), o.z);
        const k = (c - 0.1) / 0.6;
        if (k < 1) {
          const g = atan2(o.z, o.x) + k * PI * 3.1,
            r = lerp(hypot(o.x, o.z), 5.9, smooth(min(1, k * 2.6))),
            R = k > 0.75 ? lerp(r, 2, smooth((k - 0.75) * 4)) : r;
          return out.set(cos(g) * R, 2.7 + sin(k * PI * 1.5) * 1 + k * k * 5.5, sin(g) * R);
        }
        const e = (c - 0.7) / 0.3,
          g = atan2(o.z, o.x) + PI * 3.1,
          p = vec3(cos(g) * 2, 7.2, sin(g) * 2);
        const m = vec3(d.pos.x * 0.5, 12, d.pos.z * 0.5),
          q = vec3(d.pos.x, -2, d.pos.z);
        return out.set(
          (1 - e) ** 2 * p.x + 2 * e * (1 - e) * m.x + e * e * q.x,
          (1 - e) ** 2 * p.y + 2 * e * (1 - e) * m.y + e * e * q.y,
          (1 - e) ** 2 * p.z + 2 * e * (1 - e) * m.z + e * e * q.z,
        );
      };
      shots.dragon(() => dragon.h.position, d);
      sfx.roar();
      d.pose('block', 100);
      let step = 0,
        cut = 0;
      yield* tween(
        3.9,
        (t, e) => {
          if (!cut && t > 0.4) {
            cut = 1;
            shots.maw((u) => path(0.06 + t0.x * 0.72 + u));
            sfx.roar();
          }
          if (cut == 1 && t > 0.68) {
            cut = 2;
            shots.dragon(() => dragon.h.position, d);
          }
          t0.x = t;
          const p = dragon.set(path, 0.06 + t * 0.72);
          glow(p, 4, 'fire', 0.45);
          if (e > step * 0.22) {
            step++;
            lamp(p, 'fire', 170, 0.45);
            crater(p.x, p.z, 1.5, 0.04, 1.2, SCORCH.fire);
          }
          screen.trauma = max(screen.trauma, 0.22);
          d.face(p);
        },
        (x) => x,
      );
      sfx.roar();
      shots.fall(a, d);
      sim.slowTo = 0.5;
      yield* tween(
        0.42,
        (t) => {
          dragon.set(path, 0.78 + t * 0.2);
          glow(dragon.h.position, 8, 'fire', 0.9);
        },
        easeIn,
      );
      sim.slowTo = 1;
      const p = d.pos.clone();
      impact(0.12, '#ffe0a8');
      white(1, '#ffb060');
      sim.stop = 0.28;
      sim.slowTo = 0.4;
      hit(a, d, { dmg: 275, pow: 3, fin: 1, quiet: 1 });
      d.air = true;
      d.pose('hang');
      blast(p.clone().setY(0.5), 'fire', 3.4);
      crater(p.x, p.z, 4.2, 0.7, 1.7, SCORCH.fire);
      rubble(p, 130, 11, 15);
      wave(p, 1.1, 16);
      sfx.boom(1.6);
      shake(1);
      yield* tween(0.8, (t) => {
        dragon.set((u, q) => path(min(u, 1), q), 0.98 + t * 0.5);
        for (let i = 0; i < 26; i++) {
          const g = rand(6.3),
            r = rand(2.4) * (1 - t * 0.5);
          puff(
            p.x + cos(g) * r,
            rand(0.6),
            p.z + sin(g) * r,
            cos(g) * 2,
            rand(6, 17),
            sin(g) * 2,
            rand(0.5, 1.1),
            rand(0.2, 0.5),
            PARTICLE.fire,
            -2,
          );
        }
        lamp(p.clone().setY(2.5), 'fire', 260 * (1 - t), 0.1);
        glow(p.clone().setY(2), 11, 'fire', 1 - t);
        screen.trauma = max(screen.trauma, 0.5);
        d.pos.y = 0.4 + t;
      });
      dragon.hide();
      sim.slowTo = 1;
      d.free = true;
      d.v.set(rand(-4, 4), 8, rand(-3, 3));
      d.pose('fly');
      a.lit = false;
      a.pose('idle', 150);
      yield* wait(0.6);
    },
    caldera,
    threeBlows,
  ],

  reset() {
    dragon.hide();
  },
};
