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
  smooth,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, strike } from '../../fight/combat.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { bones, chainOf, dismiss, ribs, rollCall, roomForOneMore, rows, boneForest } from './army.js';
import { build } from './body.js';
// He is not one person. Every move is several of them doing something together.

export const kit = {
  build,
  reset: dismiss,

  aura(f, e) {
    // something falls off, and is picked up again
    if (random() < 0.05 * e) f.shed(1, PARTICLE.bone, 0.3, -0.5, 0.8, 1.2);
    if (random() < 0.2 * e) {
      const p = f.chest();
      puff(
        p.x + rand(-0.2, 0.2),
        p.y - 0.2,
        p.z + rand(-0.2, 0.2),
        0,
        rand(0.4, 1),
        0,
        0.9,
        0.07,
        PARTICLE.bone,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(20 * s), PARTICLE.bone, 6 * s + 3, { size: 0.12, life: 0.6 });
    rubble(p, floor(5 * s), 4, 5, 0.14);
  },

  sounds: { hit: () => sfx.crumble(), shot: () => sfx.whoosh(0.7) },

  *dash(a, from, to) {
    // the front rank runs, the rest catch up
    a.pose('dash', 700);
    sfx.crumble();
    yield* tween(
      0.26,
      (t) => {
        a.pos.lerpVectors(from, to, t);
        const p = a.pos;
        for (let i = 0; i < 3; i++)
          puff(
            p.x + rand(-0.6, 0.6),
            rand(0.1, 0.5),
            p.z + rand(-0.6, 0.6),
            0,
            1,
            0,
            0.5,
            0.2,
            PARTICLE.dust,
            0,
          );
      },
      smooth,
    );
    a.pos.copy(to);
    shake(0.15);
    sfx.thud(0.6);
    a.pose('idle', 400);
  },

  *enter(f) {
    // a pile of bones, and then somebody gives an order
    const p = f.pos,
      S = [...Array(120)].map((_, i) => [i * 2.4, rand(0.3, 2.2), rand(0.1, 3.2), rand(6.3)]),
      o = vec3();
    sfx.crumble();
    yield* tween(1.25, (t) => {
      const k = smooth(max(0, min(1, t * 1.7 - 0.55)));
      S.forEach(([g, r, y, w], i) => {
        const G = g + k * 5;
        o.set(
          p.x + cos(G) * r * (1 - k * 0.75),
          0.1 + y * k + sin(min(1, t * 3) * PI) * 0.2,
          p.z + sin(G) * r * (1 - k * 0.75),
        );
        bones.put(i, o, w * (1 - k) + k * 1.5, G, 0, 0.9);
      });
      bones.count = S.length;
      if (k > 0.1 && random() < 0.3) sfx.tick(0.5);
    });
    bones.hide();
    f.vis(true).pose('bear').snap();
    blast(f.chest(), 'bone', 1);
    burst(f.chest(), 40, PARTICLE.dust, 5, { size: 0.24, life: 0.8 });
    wave(p, 0.4);
    shake(0.4);
    sfx.drum();
    yield* wait(0.5);
    f.pose('idle', 90);
    yield* wait(0.2);
  },

  victory(f) {
    if (random() < 0.05) f.shed(3, PARTICLE.bone, 0.5, 1, 1, 1.2);
  },

  specials: [
    function* tenFingers(a, d) {
      call('Ten Fingers', a);
      shots.lock(a, d);
      const n = direction(a.pos, d.pos),
        s = vec3(-n.z, 0, n.x),
        B = [],
        from = vec3(),
        to = vec3();
      // where each of them stays, seen from the chest
      const stuck = () => {
        const c = d.chest();
        B.forEach((b, i) => {
          if (!b.in) return;
          to.copy(c).add(b.off);
          from.copy(to).addScaledVector(n, -0.42 - (b.grow || 0) * 0.5);
          bones.aim(i, from, to, 0.75 + (b.grow || 0), from.distanceTo(to));
        });
      };
      const fly = (dt) => {
        const c = d.chest();
        B.forEach((b, i) => {
          if (b.in) return;
          b.t = min(1, b.t + dt * 4.6);
          to.copy(c).add(b.off);
          b.p.lerpVectors(b.from, to, b.t);
          from.copy(b.p).addScaledVector(n, -0.5);
          bones.aim(i, from, b.p, 0.75, 0.5);
          puff(b.p.x, b.p.y, b.p.z, 0, 0, 0, 0.25, 0.07, PARTICLE.bone, 0);
          if (b.t < 1) return;
          b.in = true;
          hit(a, d, {
            dmg: 4,
            pow: 0,
            react: ['hit', 'open', 'hit2'],
            stop: 0.02,
            quiet: i % 2,
            still: true,
          });
          sfx.tick(1);
          burst(b.p, 6, PARTICLE.bone, 4, { size: 0.08, life: 0.4 });
        });
        stuck();
        bones.count = B.length;
      };
      for (const side of [-1, 1]) {
        a.pose(side < 0 ? 'cast' : 'castW', 1400);
        yield* wait(0.14);
        for (let i = 0; i < 5; i++) {
          const h = a.at(side < 0 ? a.handR : (a.handL ?? a.handR));
          B.push({
            from: h.clone(),
            p: h.clone(),
            t: 0,
            off: s
              .clone()
              .multiplyScalar(rand(-0.34, 0.34))
              .add(vec3(0, rand(-0.6, 0.5), 0)),
          });
          sfx.shot('bone');
          yield* tween(0.06, () => fly(sim.dt));
        }
      }
      yield* tween(0.26, () => fly(sim.dt));
      // they are still his. He makes a fist
      a.pose('grab', 700);
      d.pose('open', 220);
      sfx.charge(0.35);
      shots.under(d, 1.8, 4.6, a);
      yield* tween(0.42, (t) => {
        B.forEach((b) => (b.grow = t * 0.8));
        stuck();
        d.shed(1, PARTICLE.bone, 0.5, 1, 0.6);
        shake(0.04 + t * 0.06);
      });
      // and they remember how to grow
      const c = d.pos.clone(),
        q = d.chest().clone(),
        W = [...Array(34)].map((_, i) => {
          const w = i * 2.4,
            y = 1 - (2 * (i + 0.5)) / 34,
            r = Math.sqrt(1 - y * y);
          return vec3(cos(w) * r, y * 0.8 + 0.15, sin(w) * r).multiplyScalar(rand(1.1, 2.1));
        });
      a.pose('open', 2800);
      impact(0.07, a.K.color, 3);
      sfx.crumble();
      sfx.boom(0.8);
      shake(0.5);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [6, 9] });
      crater(c.x, c.z, 2, 0.2, 1.2, SCORCH.bone);
      wave(c, 0.6);
      run(
        (function* () {
          yield* tween(
            0.5,
            (t) => {
              const k = min(1, t * 7) * (1 - max(0, t - 0.6) * 2.5);
              W.forEach((w, i) => {
                to.copy(q).addScaledVector(w, k);
                bones.aim(i, q, to, 1.5 * k, max(0.01, q.distanceTo(to)));
              });
              bones.count = W.length;
            },
            (t) => t,
          );
          W.forEach((w) =>
            burst(to.copy(q).addScaledVector(w, 0.7), 4, PARTICLE.bone, 4, { size: 0.12, life: 0.7 }),
          );
          bones.hide();
        })(),
      );
      yield* wait(0.5);
      a.pose('idle', 200);
    },

    function* forwardMarch(a, d) {
      call('Forward March', a);
      const n = direction(a.pos, d.pos),
        start = d.pos.clone().addScaledVector(n, -1.9).setY(0),
        R = [0, 1, 2].map((i) => ({ p: start.clone().addScaledVector(n, -i * 1.05), up: 0, k: 0 })),
        draw = () => rows(R, n);
      shots.border(a, d, 7.5);
      a.pose('up1', 420);
      sfx.drum();
      d.pose('guard', 500);
      for (let i = 0; i < 3; i++) {
        yield* tween(
          0.13,
          (t) => {
            R[i].up = t;
            draw();
          },
          easeOut,
        );
        sfx.thud(0.5);
        shake(0.12);
      }
      // left, right, left
      for (let i = 0; i < 3; i++) {
        a.pose(i % 2 ? 'up1' : 'cast', 900);
        sfx.drum();
        const q = R.map((r) => r.p.clone()),
          at = d.pos.clone(),
          to = clampToArena(at.clone().addScaledVector(n, 1.25), 10);
        yield* tween(
          0.17,
          (t) => {
            R.forEach((r, j) => {
              r.p.copy(q[j]).addScaledVector(n, 1.25 * t);
              r.k = t * 0.35;
            });
            if (t > 0.3) d.pos.lerpVectors(at, to, (t - 0.3) / 0.7);
            draw();
          },
          smooth,
        );
        hit(a, d, { dmg: 13, pow: 1, react: ['hit', 'open', 'gut'] });
        wave(R[0].p, 0.25);
        yield* tween(0.12, draw);
      }
      // the second rank kneels, and the third has spears
      a.pose('castW', 500);
      yield* tween(0.24, draw);
      a.pose('cast2', 2600);
      sfx.slice();
      const c = d.chest();
      yield* tween(0.09, (t) => {
        for (let i = 0; i < 7; i++) {
          const s = (i - 3) * 0.42,
            f = vec3(R[0].p.x - n.z * s * 2, 1.7, R[0].p.z + n.x * s * 2),
            e = vec3(c.x - n.z * s * 0.6, c.y + (i % 3) * 0.3 - 0.3, c.z + n.x * s * 0.6).addScaledVector(
              n,
              0.8,
            );
          e.lerpVectors(f, e, t);
          bones.aim(i, f, e, 0.9, max(0.1, f.distanceTo(e)));
        }
        bones.count = 7;
        draw();
      });
      impact(0.06, a.K.color, 1);
      hit(a, d, { dmg: 76, pow: 3, fin: 1, vel: [8, 6] });
      yield* tween(0.24, draw);
      bones.hide();
      yield* tween(
        0.3,
        (t) => {
          R.forEach((r) => (r.up = 1 - t));
          draw();
        },
        easeIn,
      );
      dismiss();
      a.pose('idle', 200);
      yield* wait(0.15);
    },

    function* lendMeAnArm(a, d) {
      call('Lend Me an Arm', a);
      shots.swung(a, d);
      const N = 46,
        c = d.pos.clone().setY(0);
      let k = 0,
        tight = 0,
        lift = 0;
      const path = (u, o) => {
          // out towards them, and then round and round
          const h = a.at(a.handR, vec3()),
            v = u * k;
          if (v < 0.5) {
            const w = v / 0.5;
            o.copy(h).lerp(edge(0), w);
            o.y += sin(w * PI) * 0.8;
          } else o.copy(edge((v - 0.5) / 0.5));
        },
        g0 = atan2(a.pos.x - c.x, a.pos.z - c.z),
        edge = (w) => {
          const g = g0 + w * PI * 4.6,
            r = 1.5 - 0.72 * tight;
          return vec3(d.pos.x + sin(g) * r, d.pos.y + 0.5 + w * 1.3, d.pos.z + cos(g) * r);
        },
        draw = () => chainOf(path, N, 0.85);
      a.pose('castW', 600);
      yield* wait(0.2);
      a.pose('cast', 1600);
      sfx.crumble();
      yield* tween(0.42, (t) => {
        k = 0.02 + 0.98 * t;
        draw();
        if (random() < 0.4) sfx.tick(0.7);
      });
      d.pose('guard', 500);
      yield* tween(
        0.12,
        (t) => {
          tight = t;
          draw();
        },
        easeIn,
      );
      hit(a, d, { dmg: 20, pow: 1, react: ['bear'] });
      d.pos.copy(c);
      for (let i = 0; i < 2; i++) {
        a.pose('grab', 900);
        yield* tween(0.15, (t) => {
          tight = 1 + sin(t * PI) * 0.22;
          draw();
        });
        hit(a, d, { dmg: 13, pow: 0, react: ['bear', 'open'], stop: 0.04 });
        d.pos.copy(c);
      }
      // now the arm is lifted
      a.pose('up1', 420);
      d.air = true;
      shots.giant(c, 3, 0.35);
      yield* tween(
        0.42,
        (t) => {
          lift = t * 5;
          d.pos.copy(c).y = lift;
          draw();
        },
        easeOut,
      );
      yield* tween(0.1, draw);
      a.pose('slam', 3000);
      sfx.whoosh(1.2);
      yield* tween(
        0.15,
        (t) => {
          d.pos.y = lift * (1 - t);
          draw();
        },
        easeIn,
      );
      d.air = false;
      d.pos.y = 0;
      bones.hide();
      for (let i = 0; i < 24; i++) burst(edge(i / 24), 3, PARTICLE.bone, 4, { size: 0.13, life: 0.6 });
      impact(0.06, a.K.color, 3);
      crater(c.x, c.z, 2.3, 0.3, 1.1, SCORCH.bone);
      rubble(c, 30, 7, 8);
      wave(c, 0.6);
      sfx.boom(0.9);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [3, 9] });
      yield* wait(0.4);
    },
  ],

  *execution(a, d, last) {
    // the ground has a rib cage too
    shots.grim(a, d);
    const c = d.pos.clone().setY(0);
    a.pose('grab', 320);
    sfx.crumble();
    yield* tween(0.42, (t) => ribs(c, easeOut(t)));
    for (let i = 0; i < 2; i++) {
      a.pose(i ? 'grab' : 'seal', 1200);
      yield* tween(0.2, (t) => ribs(c, 1, 12, 1.5 - (i + smooth(t)) * 0.42));
      hit(a, d, { dmg: 22, pow: 1, quiet: 1, mercy: 1, react: ['bear', 'gut'] });
      sfx.crumble();
      yield* tween(0.2, () => ribs(c, 1, 12, 1.08 - i * 0.42));
    }
    yield* strike(a, d, 'slam', { dmg: 10, pow: 2, stay: 1, miss: 1 });
    dismiss();
    burst(d.chest(), 60, PARTICLE.bone, 9, { size: 0.15, life: 0.8 });
    rubble(c, 26, 7, 8);
    last({ vel: [4, 8] });
  },

  ultimates: [rollCall, boneForest, roomForOneMore],
};
