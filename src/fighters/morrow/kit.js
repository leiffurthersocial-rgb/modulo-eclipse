import { everyDrop } from './rain.js';
import { leash, secondHeart } from './heart.js';
import { build } from './body.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { PI, cos, floor, max, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { arc } from '../../fx/decals.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { clampToArena, hit, strike } from '../../fight/combat.js';
import { crater, wave } from '../../world/floor.js';
import { glow } from '../../fx/halos.js';
import { impact, shake, white } from '../../render/screen.js';
import { javelinGeo, thing } from '../../fight/projectiles.js';
import { noiseBurst } from '../../audio/synth.js';
import { parts } from '../../fight/Fighter.js';
import { rubble } from '../../fx/debris.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { spike } from '../../fx/spikes.js';
import { thread } from '../../fx/lightning.js';
import { tmp } from '../../core/scratch.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.55 * e) {
      f.at(pick([f.handR, f.handL, f.b.hd]), tmp);
      puff(
        tmp.x,
        tmp.y,
        tmp.z,
        rand(-0.3, 0.3),
        rand(-0.2, 0.6),
        rand(-0.3, 0.3),
        rand(0.5, 1),
        rand(0.04, 0.09),
        PARTICLE.blood,
        -3,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(40 * s), PARTICLE.blood, 7 + 5 * s, { size: 0.1, life: 1.3, grav: -13, drag: 0.7 });
    if (p.y < 1.6)
      for (let i = 0; i < 2 + 3 * s; i++) {
        const a = rand(6.3),
          r = rand(0.3, 0.8 + s * 0.6);
        spike('blood', vec3(p.x + cos(a) * r, 0, p.z + sin(a) * r), rand(0.6, 1.2) * (0.6 + s * 0.35), {
          a,
          tilt: 0.7,
          life: rand(0.8, 1.5),
        });
      }
  },

  sounds: {
    hit() {
      noiseBurst(6200, 2400, 0.16, 0.26, { q: 7 });
    },
    shot() {
      noiseBurst(5200, 1700, 0.16, 0.3, { q: 5 });
    },
  },

  *dash(a, from, to) {
    sfx.sink();
    a.pose('hang', 500);
    a.shed(90, PARTICLE.blood, 1.4, 0.8, 0.7);
    a.vis(false);
    const n = [0, 1, 2, 3, 4].map(() => [rand(-1.3, 1.3), rand(0.3, 2), rand(-1.3, 1.3)]);
    let pv = n.map(() => null);
    yield* tween(max(0.17, from.distanceTo(to) / 22), (t) => {
      n.forEach((o, i) => {
        const q = sin(t * PI),
          p = vec3()
            .lerpVectors(from, to, t)
            .add(vec3(o[0] * q, 1.1 + (o[1] - 1.1) * q + to.y * t, o[2] * q));
        if (pv[i]) thread(pv[i], p, 0.28, 0.05 * (0.6 + q));
        pv[i] = p;
        puff(p.x, p.y, p.z, rand(-1, 1), rand(1), rand(-1, 1), 0.6, 0.1, PARTICLE.blood, -5);
      });
    });
    a.pos.copy(to);
    a.vis(true).dis(0.8, 'blood');
    run(tween(0.14, (t) => a.dis(0.8 * (1 - t))));
  },

  *enter(f) {
    sfx.sink();
    yield* tween(0.7, () => {
      for (let i = 0; i < 7; i++) {
        const g = rand(6.3),
          r = rand(1, 3);
        puff(
          f.pos.x + cos(g) * r,
          0.08,
          f.pos.z + sin(g) * r,
          -cos(g) * r * 1.8,
          rand(1, 5),
          -sin(g) * r * 1.8,
          0.5,
          0.12,
          PARTICLE.blood,
          0,
          0,
        );
      }
    });
    crater(f.pos.x, f.pos.z, 1.8, 0, 1.3, SCORCH.blood);
    f.vis(true).pose('win').snap();
    f.dis(0.9, 'blood');
    yield* tween(0.5, (t) => f.dis(0.9 * (1 - t)));
    f.dis(0);
    f.pose('idle', 90);
  },

  specials: [
    function* (a, d) {
      call('Garden of Needles', a);
      a.pose('cast', 500);
      sfx.sink();
      const p = d.pos.clone(),
        N = 14,
        turn = (i, q) => (i / N) * PI * 2 + q,
        needle = (i, r, len, q) => {
          const g = turn(i, q),
            y = 1.1 + sin(i * 2.4) * 0.55,
            from = vec3(p.x + cos(g) * (r + len), y + 0.25, p.z + sin(g) * (r + len)),
            to = vec3(p.x + cos(g) * r, y, p.z + sin(g) * r);
          thread(from, to, 0.05, 0.11);
          return to;
        };
      crater(p.x, p.z, 3, 0, 1.5, SCORCH.blood);
      yield* wait(0.2);
      d.pose('guard', 500);
      shots.lock(a, d);
      // they rise as drops, draw out into needles, and wait
      yield* tween(0.55, (t) => {
        for (let i = 0; i < N; i++) {
          const q = needle(i, 2.9, 0.15 + t * 0.9, t * 0.5);
          if (random() < 0.12) puff(q.x, 0.1, q.z, 0, 3, 0, 0.4, 0.09, PARTICLE.blood, -2);
        }
      });
      yield* tween(0.35, (t) => {
        for (let i = 0; i < N; i++) needle(i, 2.9 + t * 0.35, 1.05, 0.5);
      });
      // three at a time, then all that are left
      for (let r = 0; r < 3; r++) {
        a.pose(r % 2 ? 'cast2' : 'cast', 1500);
        yield* tween(0.1, (t) => {
          for (let i = 0; i < N; i++)
            if (i % 3 >= r) needle(i, i % 3 == r ? 3.25 * (1 - t) + 0.2 : 3.25, 1.05, 0.5);
        });
        sfx.slice();
        shake(0.2);
        hit(a, d, { dmg: 22, pow: 1 });
        yield* tween(0.09, () => {
          for (let i = 0; i < N; i++) if (i % 3 > r) needle(i, 3.25, 1.05, 0.5);
        });
      }
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [3, 12] });
      yield* wait(0.5);
    },
    function* (a, d) {
      call('Thread Waltz', a);
      a.pose('up', 400);
      const P = [];
      for (let i = 0; i < 8; i++) {
        const g = (i / 8) * 6.28;
        P.push(vec3(d.pos.x + cos(g) * 5, i % 2 ? 0.1 : 4.6, d.pos.z + sin(g) * 5));
      }
      shots.wide(a, d);
      sfx.slice();
      d.air = true;
      yield* tween(
        0.7,
        (t) => {
          d.pose('hang', 300);
          d.pos.y = t * 1.5;
          for (const q of P)
            if (random() < 0.6)
              thread(q, d.chest().add(vec3(rand(-0.4, 0.4), rand(-0.7, 0.6), rand(-0.4, 0.4))), 0.09);
        },
        smooth,
      );
      for (let i = 0; i < 4; i++) {
        const q = clampToArena(d.pos.clone().add(vec3(cos(i * 2.4) * 2.4, 0, sin(i * 2.4) * 2.4)), 10);
        thread(a.chest(), q.clone().setY(1.2), 0.35, 0.05);
        a.pos.copy(q).setY(0.6);
        a.air = true;
        a.face(d.pos);
        a.yaw = a.yawTo;
        yield* strike(a, d, i % 2 ? 'sl' : 'sl2', { dmg: 20, pow: 1, stay: 1, rest: 0.03 });
        d.pose('hang', 400);
      }
      for (const q of P) thread(q, d.chest(), 0.2, 0.05);
      sim.slowTo = 0.35;
      yield* wait(0.1);
      sim.slowTo = 1;
      a.air = false;
      a.pos.y = 0;
      impact(0.06, a.K.color);
      sfx.slice();
      hit(a, d, { dmg: 50, pow: 3, fin: 1, vel: [12, 5] });
      yield* wait(0.4);
    },
    leash,
  ],

  // Their own blood is asked to stand up
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('cast', 240);
    sfx.heart(1);
    const T = [...Array(6)].map((_, i) =>
        vec3(d.pos.x + cos(i * 1.05) * 2.4, 3.4 + sin(i * 2) * 0.6, d.pos.z + sin(i * 1.05) * 2.4),
      ),
      strings = () =>
        T.forEach((p) => thread(p, d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.5, 0.5), 0)), 0.05, 0.03));
    yield* tween(0.4, strings);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    d.air = true;
    let k = 0;
    yield* tween(0.9, (t) => {
      d.pos.y = smooth(t) * 1.3;
      d.pose(floor(t * 5) % 2 ? 'open' : 'hang', 700);
      a.pose(floor(t * 5) % 2 ? 'cast' : 'castW', 500);
      strings();
      if (t > k * 0.2) {
        k++;
        sfx.heart(1);
      }
    });
    a.pose('seal', 2600);
    yield* wait(0.14);
    for (let i = 0; i < 12; i++)
      spike('blood', vec3(d.pos.x + cos(i * 0.52) * 0.7, 0, d.pos.z + sin(i * 0.52) * 0.7), rand(1.6, 2.8), {
        a: i * 0.52 + PI,
        tilt: 0.35,
        life: 1.2,
        g: 0.05,
      });
    sfx.slice();
    last({ vel: [5, 9] });
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('blood', 2.6);
      shots.hero(a);
      a.pose('win', 150);
      sfx.drone();
      yield* tween(1, (t) => {
        for (let i = 0; i < 4; i++) {
          const g = rand(6.3);
          puff(
            a.pos.x + cos(g) * 2.4,
            0.1,
            a.pos.z + sin(g) * 2.4,
            -cos(g) * 3,
            rand(2, 6) * t,
            -sin(g) * 3,
            0.8,
            0.12,
            PARTICLE.blood,
            0,
            0.4,
          );
        }
      });
      call('Harvest of the Red Moon', a, 1);
      a.pose('up', 400);
      impact(0.07, a.K.color);
      sfx.boom(0.7);
      // the floor floods, threads fall from the moon
      shots.storm(a, d);
      const y0 = a.pos.clone(),
        up = vec3(a.pos.x * 0.4, 5.6, a.pos.z * 0.4 - 2.5);
      a.air = d.air = true;
      for (let i = 0; i < 26; i++) {
        const g = rand(6.3),
          r = rand(10);
        crater(cos(g) * r, sin(g) * r, rand(1.2, 2.2), 0, 1.2, SCORCH.blood);
      }
      const M = [...Array(10)].map((_, i) => vec3((i - 4.5) * 3.2, 17, -15 + rand(-2, 2)));
      yield* tween(1.2, (t, e) => {
        a.pos.lerpVectors(y0, up, smooth(t));
        for (let i = 0; i < 7; i++)
          puff(rand(-11, 11), rand(6, 11), rand(-10, 8), 0, -13, 0, 0.8, 0.07, PARTICLE.blood, 0, 0);
        d.pose('hang', 260);
        d.pos.y = smooth(t) * 2.6;
        for (const m of M)
          if (random() < 0.45)
            thread(m, d.chest().add(vec3(rand(-0.5, 0.5), rand(-0.9, 0.6), rand(-0.4, 0.4))), 0.1, 0.03);
      });
      const L = [];
      for (let i = 0; i < 12; i++) {
        const g = (i / 12) * 6.28,
          o = thing(parts.blood?.wpn || javelinGeo, a.m);
        o.scale.setScalar(1.5);
        L.push([o, g, rand(-0.6, 1.4)]);
      }
      shots.flurry(d);
      sfx.charge(0.7);
      const c = d.chest();
      yield* tween(0.8, (t, e) => {
        for (const [o, g, h] of L) {
          const q = g + e * 1.4;
          o.position.set(c.x + cos(q) * (4.6 - t * 0.4), c.y + h * 2, c.z + sin(q) * (4.6 - t * 0.4));
          o.lookAt(c);
          if (random() < 0.3)
            puff(o.position.x, o.position.y, o.position.z, 0, -1, 0, 0.5, 0.07, PARTICLE.blood, -4);
        }
        for (const m of M) if (random() < 0.35) thread(m, d.chest(), 0.1, 0.025);
      });
      for (const [o] of L) {
        o.position.lerp(c, 0.86);
        arc(c, 1.8, 'blood', [rand(6), rand(6), 0], 0.2);
        hit(a, d, { dmg: 9, pow: 0 });
        sfx.slice();
        thread(o.position, c, 0.2, 0.06);
        yield* wait(0.045);
      }
      a.pose('cast', 900);
      shots.beyond(a, d);
      sim.slowTo = 0.5;
      const b = d.chest();
      yield* tween(0.6, (t) => {
        glow(b, 2 + t * 5, 'blood', 0.8);
        for (let i = 0; i < 12; i++) {
          const g = rand(6.3),
            e = rand(-1.5, 1.5),
            r = rand(2.5, 4.5);
          puff(
            b.x + cos(g) * r,
            b.y + e * 2,
            b.z + sin(g) * r,
            -cos(g) * r * 3,
            -e * 6,
            -sin(g) * r * 3,
            0.32,
            0.13,
            PARTICLE.blood,
            0,
            0,
          );
        }
      });
      sim.slowTo = 1;
      L.forEach(([o]) => o.removeFromParent());
      shots.fall(a, d);
      impact(0.12, '#ffd8dc');
      white(0.7, '#ff5a6a');
      sim.stop = 0.27;
      sim.slowTo = 0.4;
      hit(a, d, { dmg: 176, pow: 3, fin: 1, quiet: 1 });
      const p = d.pos.clone().setY(0);
      blast(b, 'blood', 3);
      for (let i = 0; i < 44; i++) {
        const g = i * 2.4,
          r = 0.3 + i * 0.085;
        spike('blood', vec3(p.x + cos(g) * r, 0, p.z + sin(g) * r), 2.6 - i * 0.035, {
          a: g,
          tilt: 0.25 + r * 0.18,
          life: 1.5 + rand(0.5),
          g: 0.12 + r * 0.05,
        });
      }
      crater(p.x, p.z, 3.7, 0.45, 1.7, SCORCH.blood);
      rubble(p, 80, 9, 12);
      wave(p, 1, 15);
      sfx.boom(1.4);
      sfx.slice();
      yield* wait(0.35);
      sim.slowTo = 1;
      d.free = true;
      d.v.set(3, 8, 3);
      d.pose('fly');
      yield* tween(0.7, (t) => (a.pos.y = up.y * (1 - t)), smooth);
      a.air = false;
      a.pos.y = 0;
      a.pose('idle', 150);
      yield* wait(0.3);
    },
    secondHeart,
    everyDrop,
  ],
};
