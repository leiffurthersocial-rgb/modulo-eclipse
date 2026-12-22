import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeOut,
  floor,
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
import { tmp } from '../../core/scratch.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, strike } from '../../fight/combat.js';
import { gardenOfTeeth, hundredSprings } from './garden.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, petals, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { build } from './body.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.3 * e) {
      f.at(pick([f.b.hd, f.handL, f.b.tor]), tmp);
      puff(
        tmp.x + rand(-0.3, 0.3),
        tmp.y + 0.3,
        tmp.z + rand(-0.3, 0.3),
        rand(-0.5, 0.5),
        rand(-0.5, 0.2),
        rand(-0.5, 0.5),
        rand(1, 2),
        rand(0.05, 0.09),
        PARTICLE.bloom,
        -0.5,
      );
    }
    // small things sprout where they stand for a while
    if (random() < 0.02 * e && !f.air) {
      const g = rand(PI * 2);
      spike('root', vec3(f.pos.x + cos(g) * 0.8, 0, f.pos.z + sin(g) * 0.8), rand(0.12, 0.3), {
        a: g,
        tilt: 0.6,
        life: 1.6,
      });
    }
  },

  impact(p, s) {
    petals(p, floor(34 * s), PARTICLE.bloom, 5 * s + 3);
    if (p.y < 1.6 && s >= 0.8)
      for (let i = 0; i < 3 + 3 * s; i++) {
        const g = rand(PI * 2),
          r = rand(0.4, 1.4) * s;
        spike('root', vec3(p.x + cos(g) * r, 0, p.z + sin(g) * r), rand(0.4, 0.9) * s, {
          a: g,
          tilt: 0.7,
          life: rand(1, 2),
        });
      }
  },

  sounds: {
    hit: () => sfx.thud(0.5),
    shot: () => sfx.rustle(0.9),
  },

  *dash(a, from, to) {
    // swings over on a vine
    const L = from.distanceTo(to),
      hook = from.clone().lerp(to, 0.55).setY(7.5);
    a.pose('up1', 900);
    a.air = true;
    sfx.rustle(0.7);
    yield* tween(max(0.2, L / 19), (t) => {
      a.pos.lerpVectors(from, to, smooth(t));
      a.pos.y += sin(t * PI) * min(1.6, L * 0.22);
      if (t > 0.6) a.pose('kick', 500);
      if (t < 0.75) thread(a.at(a.handR), hook, 0.045, 0.05, 'bloom');
      petals(a.chest(), 2, PARTICLE.bloom, 2);
    });
    a.pos.copy(to);
    a.air = false;
  },

  *enter(f) {
    // hangs from strings, limp, until the strings are cut
    sfx.rustle(0.6);
    f.vis(true).pose('hang').snap();
    f.air = true;
    const top = vec3(f.pos.x, 9, f.pos.z);
    const strings = () => {
      for (const b of [f.handR, f.handL, f.b.hd, f.b.rk, f.b.lk]) {
        const p = f.at(b);
        thread(p, vec3(lerp(p.x, top.x, 0.3), top.y, p.z), 0.05, 0.018, 'bloom');
      }
    };
    const y0 = f.pos.y;
    yield* tween(
      0.9,
      (t, e) => {
        f.pos.y = y0 + 5 * (1 - t) + 0.9;
        f.yawTo += sin(e * 5) * 0.02;
        strings();
      },
      easeOut,
    );
    sfx.slice();
    f.pose('crouch', 700);
    yield* tween(0.16, (t) => (f.pos.y = y0 + 0.9 * (1 - t * t)));
    f.pos.y = y0;
    f.air = false;
    petals(f.pos, 70, PARTICLE.bloom, 6);
    for (let i = 0; i < 9; i++)
      spike('root', vec3(f.pos.x + cos(i * 0.7) * 1.3, 0, f.pos.z + sin(i * 0.7) * 1.3), rand(0.3, 0.7), {
        a: i * 0.7,
        tilt: 0.7,
        life: 1.8,
      });
    yield* wait(0.2);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.12) {
      const g = rand(PI * 2),
        r = rand(1, 5);
      spike('root', vec3(f.pos.x + cos(g) * r, 0, f.pos.z + sin(g) * r), rand(0.3, 0.9), {
        a: g,
        tilt: 0.4,
        life: 4,
      });
    }
  },

  specials: [
    function* brambleRoad(a, d) {
      call('Bramble Road', a);
      a.pose('slamW', 500);
      yield* wait(0.22);
      a.pose('slam', 1500);
      sfx.crumble();
      const from = a.pos.clone(),
        n = direction(from, d.pos),
        L = from.distanceTo(d.pos);
      shots.lock(a, d);
      d.pose('guard', 500);
      let q = 0.6,
        w = 0;
      while (q < L) {
        q += 15 * (yield);
        const s = sin(q * 1.7) * 0.7 * (1 - q / L);
        for (; w < q; w += 0.28) {
          const p = from
            .clone()
            .addScaledVector(n, w)
            .add(vec3(-n.z * s, 0, n.x * s));
          for (const e of [-1, 1])
            spike('root', p.clone().add(vec3(-n.z * e * 0.3, 0, n.x * e * 0.3)), rand(0.6, 1.2), {
              a: atan2(n.x * e, -n.z * e),
              tilt: 0.8,
              life: 1.7,
            });
          rubble(p, 2, 2, 5);
          screen.trauma = max(screen.trauma, 0.2);
        }
      }
      // closes round the ankles, then the rest
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 9; i++) {
          const g = (i / 9) * PI * 2 + r;
          spike(
            'root',
            vec3(d.pos.x + cos(g) * (1.8 - r * 0.45), 0, d.pos.z + sin(g) * (1.8 - r * 0.45)),
            0.9 + r * 0.5,
            { a: g + PI, tilt: 0.7, life: 1 },
          );
        }
        hit(a, d, { dmg: 15, pow: 1, react: ['hang'] });
        sfx.rustle(1);
        yield* wait(0.13);
      }
      a.pose('up', 1300);
      impact(0.06, a.K.color);
      petals(d.chest(), 80, PARTICLE.bloom, 8);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [4, 12] });
      yield* wait(0.45);
    },
    function* pollenVeil(a, d) {
      call('Pollen Veil', a);
      a.pose('spin', 700);
      const c = d.pos.clone();
      for (let i = 0; i < 90; i++)
        puff(
          c.x + rand(-4, 4),
          rand(0.2, 3),
          c.z + rand(-4, 4),
          rand(-0.4, 0.4),
          0.2,
          rand(-0.4, 0.4),
          rand(2, 3.4),
          rand(0.06, 0.14),
          i % 3 ? PARTICLE.bloom : PARTICLE.gold,
          0,
          0.2,
        );
      sfx.chime(740);
      yield* wait(0.3);
      shots.flurry(d);
      const g0 = rand(PI * 2);
      a.vis(false);
      // they hit what they see; it is never the one that is there
      for (let i = 0; i < 3; i++) {
        const g = g0 + i * 2.3,
          p = clampToArena(c.clone().add(vec3(cos(g) * d.K.reach, 0, sin(g) * d.K.reach)), 10);
        a.pos.copy(p);
        a.face(d.pos);
        a.pose(['taunt', 'win', 'open'][i]).snap();
        a.update(0);
        afterimage(a, 0.5);
        yield* strike(d, a, d.K.combo[i], { miss: true, stay: true });
        petals(p.clone().setY(1.2), 60, PARTICLE.bloom, 6);
        const q = clampToArena(d.pos.clone().addScaledVector(direction(p, d.pos), 1.2), 10);
        a.pos.copy(q);
        a.face(d.pos);
        a.yaw = a.yawTo;
        a.vis(true);
        a.pose(i % 2 ? 'kick' : 'cross', 2600);
        yield* wait(0.05);
        if (i < 2) {
          hit(a, d, { dmg: 22, pow: 1 });
          yield* wait(0.14);
          a.vis(false);
          petals(a.chest(), 30, PARTICLE.bloom, 4);
        } else {
          a.pose('upper', 2600);
          impact(0.06, a.K.color);
          hit(a, d, { dmg: 72, pow: 3, fin: 1, vel: [8, 10] });
        }
      }
      yield* wait(0.45);
    },
    function* lashAndBloom(a, d) {
      call('Lash and Bloom', a);
      if (a.pos.distanceTo(d.pos) < 3.6)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 4.6)), {
          look: d.pos,
        });
      a.face(d.pos);
      shots.beyond(a, d);
      const buds = [];
      const show = () => {
        for (const b of buds) glow(d.chest().add(b), 0.7 + 0.2 * sin(sim.time * 20), 'bloom', 1);
      };
      for (let i = 0; i < 5; i++) {
        a.pose(i % 2 ? 'sl2' : 'sl', 2200);
        sfx.slice();
        const s = i % 2 ? -1 : 1,
          n = direction(a.pos, d.pos);
        yield* tween(0.12, (t) => {
          // a whip: three joints that straighten as it lands
          const A = a.at(s > 0 ? a.handR : a.handL),
            to = d.chest(),
            bend = (1 - t) * 2.4 * s;
          let p = A;
          for (let j = 1; j <= 5; j++) {
            const u = (j / 5) * min(1, 0.5 + t * 0.6),
              q = A.clone()
                .lerp(to, u)
                .add(vec3(-n.z * bend * sin(u * PI), sin(u * PI) * (1 - t), n.x * bend * sin(u * PI)));
            thread(p, q, 0.05, 0.075 - j * 0.008, 'bloom');
            p = q;
          }
          show();
        });
        hit(a, d, { dmg: 10, pow: i > 2 ? 1 : 0 });
        buds.push(vec3(rand(-0.4, 0.4), rand(-0.6, 0.6), rand(-0.3, 0.3)));
        petals(d.chest(), 14, PARTICLE.bloom, 5);
        yield* tween(0.06, show);
      }
      // and then what was planted opens
      a.pose('win', 400);
      yield* tween(0.35, (t) => {
        show();
        d.pose('open', 300);
        glow(d.chest(), 1 + t * 3, 'bloom', 0.6);
      });
      for (const b of buds) blast(d.chest().add(b), 'bloom', 0.5);
      sfx.boom(0.8);
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [10, 9] });
      yield* wait(0.45);
    },
  ],

  ultimates: [hundredSprings, gardenOfTeeth],
};
