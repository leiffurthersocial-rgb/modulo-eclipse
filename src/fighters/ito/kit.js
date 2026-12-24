import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  cos,
  easeOut,
  floor,
  lerp,
  max,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slash } from '../../fight/combat.js';
import { afterimage } from '../../fx/afterimage.js';
import { SCORCH } from '../../fx/elements.js';
import { bolt, thread } from '../../fx/lightning.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { impact } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';
import { chrysalis, clearMoths, longSeam, therest } from './loom.js';
// She does not hit people. She sews, and they are what is lying on the table.

const line = (a, b, life = 0.05, w = 0.02) => thread(a, b, life, w, 'silk');

/** Where the tips of the four long arms are. */
const tips = (f) => f.turning.map((g) => g.localToWorld(vec3(31 * f.K.scale, -13 * f.K.scale, 0)));

/** One stab: something thin goes in, and leaves a line behind it. */
const stab = (from, to, life = 0.4) => {
  line(from, to, life, 0.03);
  burst(to, 8, PARTICLE.silk, 5, { size: 0.09, life: 0.4 });
};

export const kit = {
  build,
  reset: clearMoths,

  aura(f, e) {
    // They are folded while she thinks, and open when she no longer has to
    const busy = f.poseName != 'idle' && f.poseName != 'win' && f.poseName != 'down';
    f.opened = (f.opened ?? 0) + ((busy ? 1 : 0) - (f.opened ?? 0)) * 0.16;
    f.turning.forEach((g, i) => {
      const s = i < 2 ? -1 : 1,
        low = i % 2,
        k = f.opened,
        idle = sin(sim.time * 2.3 + i * 1.9) * 0.07;
      g.rotation.set(
        0,
        s < 0 ? PI + 0.5 - k * 0.9 : -0.5 + k * 0.9,
        (low ? -0.42 : 0.12) + idle + k * (low ? 0.25 : 0.4),
      );
    });
    // now and then a thread catches the light
    if (random() < 0.05 * e && f.turning.length) {
      const t = tips(f),
        p = pick(t);
      line(p, vec3(p.x + rand(-0.4, 0.4), 0, p.z + rand(-0.4, 0.4)), 0.5, 0.012);
    }
  },

  impact(p, s) {
    burst(p, floor(22 * s), PARTICLE.silk, 6 * s + 3, { size: 0.09, life: 0.6 });
    for (let i = 0; i < 3 + s * 2; i++) {
      const g = rand(6.3),
        l = rand(0.6, 1.5) * (0.6 + s);
      line(p, vec3(p.x + cos(g) * l, max(0.05, p.y + rand(-0.8, 0.8)), p.z + sin(g) * l), 0.35, 0.018);
    }
  },

  sounds: {
    hit: () => sfx.slice(),
    shot: () => sfx.whoosh(0.3),
  },

  *dash(a, from, to) {
    // a line first, then her along it
    const h = a.chest(),
      e = to.clone().setY(1.6);
    a.pose('cast', 2600);
    line(h, e, 0.35, 0.024);
    sfx.whoosh(0.5);
    yield* wait(0.05);
    a.pose('glide', 1600);
    a.air = true;
    yield* tween(0.13, (t) => {
      a.pos.lerpVectors(from, to, smooth(t)).setY(sin(t * PI) * 0.8);
      burst(a.chest(), 1, PARTICLE.silk, 1, { size: 0.09, life: 0.4 });
    });
    a.air = false;
    a.pos.copy(to);
    a.pose('idle', 700);
  },

  *enter(f) {
    // she was up there the whole time
    const p = f.pos.clone(),
      top = p.clone().setY(16);
    f.vis(true).pose('seal').snap();
    f.flip = PI;
    sfx.heart(0.8);
    yield* tween(
      1,
      (t) => {
        f.pos.y = lerp(10, 3, t);
        f.spin = (1 - t) * 3;
        f.root.updateMatrixWorld();
        line(f.at(f.b.pel), top, 0.05, 0.03);
      },
      easeOut,
    );
    f.pose('open', 300);
    yield* tween(0.3, () => line(f.at(f.b.pel), top, 0.05, 0.03));
    f.pose('crouch', 500);
    yield* tween(0.26, (t) => {
      f.flip = PI * (1 + t);
      f.pos.y = 3 * (1 - t * t);
    });
    f.flip = f.spin = 0;
    f.pos.copy(p);
    burst(p.clone().setY(0.1), 16, PARTICLE.dust, 3, { size: 0.18, life: 0.6 });
    sfx.thud(0.4);
    yield* wait(0.3);
    f.pose('idle', 120);
  },

  victory(f) {
    if (random() < 0.06) {
      const g = rand(6.3);
      line(f.at(f.handR), vec3(f.pos.x + cos(g) * 3, 0, f.pos.z + sin(g) * 3), 0.7, 0.014);
    }
  },

  specials: [
    function* needlework(a, d) {
      call('Needlework', a);
      const c = d.pos.clone().setY(0),
        n = direction(a.pos, d.pos);
      // out of the light first
      a.pose('up1', 900);
      a.air = true;
      const p = a.pos.clone();
      yield* tween(0.24, (t) => {
        a.pos.y = p.y + t * t * 6;
        line(a.at(a.b.pel), a.at(a.b.pel).setY(14));
      });
      a.vis(false);
      d.pose('guard', 400);
      shots.under(d, 2.6, 4.6);
      yield* wait(0.3);
      d.face(c.clone().addScaledVector(n, 3));
      yield* wait(0.2);
      a.pos.copy(c).addScaledVector(n, -0.5).y = 7;
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.flip = PI;
      a.vis(true).pose('hang').snap();
      const up = () => line(a.at(a.b.pel), a.at(a.b.pel).setY(14), 0.05, 0.03);
      yield* tween(0.3, (t) => {
        a.pos.y = 7 - 3.7 * easeOut(t);
        up();
      });
      // nine, from above, with whatever is free
      for (let i = 0; i < 9; i++) {
        a.pose(i % 2 ? 'cast2' : 'open', 2200);
        const from = i % 3 && a.turning.length ? pick(tips(a)) : a.at(i % 2 ? a.handR : a.handL),
          to = d.chest().add(vec3(rand(-0.5, 0.5), rand(-0.7, 0.5), rand(-0.4, 0.4)));
        stab(from, to, 0.5);
        hit(a, d, { dmg: 5.5, pow: i % 4 == 3 ? 1 : 0, react: ['hitUp', 'open', 'hit'], stop: 0.02 });
        d.pos.copy(c);
        yield* tween(0.075, () => {
          up();
          a.spin += 0.05;
        });
      }
      // tied off, and dropped past
      a.pose('slW', 900);
      yield* tween(0.16, up);
      a.pose('sl', 3000);
      slash(a, [0.2, 0], 2.4, d.chest());
      sfx.slice();
      yield* tween(0.1, (t) => (a.pos.y = 3.3 - t * 1.6));
      impact(0.06, a.K.color, 1);
      hit(a, d, { dmg: 60, pow: 3, fin: 1, vel: [5, 8] });
      yield* tween(0.24, (t) => {
        a.flip = PI * (1 + t);
        a.pos.y = 1.7 * (1 - t);
      });
      a.flip = a.spin = a.pos.y = 0;
      a.air = false;
      a.pose('idle', 300);
      yield* wait(0.3);
    },

    function* catsCradle(a, d) {
      call("Cat's Cradle", a);
      if (abs(a.pos.distanceTo(d.pos) - 3.6) > 1)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 3.6)), {
          look: d.pos,
        });
      a.face(d.pos);
      const c = d.chest(),
        n = direction(a.pos, d.pos),
        s = vec3(-n.z, 0, n.x),
        // points on a frame round them, as if between two very large hands
        P = (x, y) =>
          c
            .clone()
            .addScaledVector(s, x)
            .setY(max(0.15, c.y + y)),
        // three figures. Children know them by name
        figures = [
          [
            [-2.1, 1.7, 2.1, -1],
            [2.1, 1.7, -2.1, -1],
            [-2.1, 0.3, 2.1, 0.3],
            [-2.1, 1.7, 2.1, 1.7],
            [-2.1, -1, 2.1, -1],
          ],
          [
            [-2.1, 1.7, 0, -1.1],
            [2.1, 1.7, 0, -1.1],
            [-2.1, -1, 0, 1.9],
            [2.1, -1, 0, 1.9],
            [-2.1, 0.35, 2.1, 0.35],
            [-1, 1.7, 1, -1],
          ],
          [
            [-2.1, 0.35, 0, 1.9],
            [0, 1.9, 2.1, 0.35],
            [2.1, 0.35, 0, -1.1],
            [0, -1.1, -2.1, 0.35],
            [-1, 1.1, 1, 1.1],
            [-1, -0.4, 1, -0.4],
            [-1, 1.1, -1, -0.4],
            [1, 1.1, 1, -0.4],
          ],
        ],
        draw = (F, k = 1, w = 0.026) => {
          for (const [x, y, X, Y] of F) line(P(x * k, y * k), P(X * k, Y * k), 0.05, w);
          line(a.at(a.handR), P(-2.1 * k, 1.7 * k), 0.05, 0.014);
          line(a.at(a.handL), P(2.1 * k, 1.7 * k), 0.05, 0.014);
        };
      a.pose('seal', 500);
      shots.figure(a, d);
      for (let i = 0; i < 3; i++) {
        const F = figures[i];
        a.pose(['grab', 'seal', 'cast2'][i], 700);
        sfx.chime(380 + i * 130);
        yield* tween(0.26, (t) => draw(F, 1.9 - 0.9 * easeOut(t)));
        yield* tween(0.2, () => draw(F));
        // pulled, and it is a different figure, and they were in the way
        sfx.slice();
        yield* tween(0.08, (t) => draw(F, 1 - 0.55 * t, 0.05));
        for (const [x, y, X, Y] of F.slice(0, 3))
          bolt(P(x, y), P(X, Y), { c: 'silk', w: 0.07, j: 0, fork: 0, life: 0.14 });
        hit(a, d, { dmg: 13 + i * 3, pow: 1, react: [['hit', 'open', 'hitUp'][i]] });
        d.pos.set(c.x, 0, c.z);
      }
      // the last one is only a knot
      a.pose('bear', 700);
      yield* tween(0.3, (t) => draw(figures[2], 1.2 - 0.7 * t, 0.04));
      a.pose('win', 2600);
      impact(0.06, a.K.color, 1);
      for (let i = 0; i < 9; i++) {
        const g = (i / 9) * PI * 2;
        bolt(P(cos(g) * 0.2, sin(g) * 0.2), P(cos(g) * 3.4, sin(g) * 3), {
          c: 'silk',
          w: 0.05,
          j: 0,
          fork: 0,
          life: 0.3,
        });
      }
      sfx.glass(0.8);
      hit(a, d, { dmg: 58, pow: 3, fin: 1, vel: [6, 8] });
      yield* wait(0.45);
    },

    function* runningStitch(a, d) {
      call('Running Stitch', a);
      const c = d.pos.clone().setY(0),
        holes = [a.chest()],
        g0 = atan2(a.pos.x - c.x, a.pos.z - c.z);
      shots.flurry(d);
      a.pose('charge', 500);
      yield* wait(0.2);
      const seam = (life = 0.05) => {
        for (let i = 1; i < holes.length; i++) line(holes[i - 1], holes[i], life, 0.03);
        line(holes.at(-1), a.at(a.handR), life, 0.03);
      };
      a.air = true;
      for (let i = 0; i < 5; i++) {
        // in on one side and out on the other
        const g = g0 + PI * 0.86 * (i + 1),
          to = clampToArena(vec3(c.x + sin(g) * 3, 0, c.z + cos(g) * 3)).setY(i % 2 ? 0 : 0.5),
          p = a.pos.clone();
        a.face(to);
        a.yaw = a.yawTo;
        a.pose('glide', 2600);
        sfx.whoosh(0.6);
        let struck = false;
        yield* tween(0.15, (t) => {
          a.pos.lerpVectors(p, to, t);
          seam();
          if (t > 0.45 && !struck) {
            struck = true;
            holes.push(d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.5, 0.5), rand(-0.3, 0.3))));
            hit(a, d, { dmg: 8.5, pow: 0, react: ['hit', 'hit2', 'gut'], stop: 0.03 });
            d.pos.copy(c);
          }
        });
        holes.push(to.clone().setY(1 + (i % 2) * 0.5));
        const k = holes.at(-1);
        crater(k.x, k.z, 0.4, 0.03, 1, SCORCH.silk);
        afterimage(a, 0.4);
        yield* tween(0.05, () => seam());
      }
      a.air = false;
      a.pos.y = 0;
      a.face(d.pos);
      a.pose('taunt', 500);
      yield* tween(0.35, () => seam());
      // and pull
      a.pose('upper', 2600);
      sfx.slice();
      for (let i = 1; i < holes.length; i++)
        bolt(holes[i - 1], holes[i], { c: 'silk', w: 0.09, j: 0, fork: 0, life: 0.25 });
      impact(0.06, a.K.color, 4);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [-3, 10] });
      yield* wait(0.45);
    },
  ],

  *execution(a, d, last) {
    // she takes up the hem
    shots.grim(a, d, 0.8);
    const c = d.pos.clone(),
      high = [
        [-1.6, 4.6],
        [1.6, 4.6],
        [0, 5.4],
      ].map(([x, y]) => vec3(c.x + x, y, c.z)),
      on = () => [d.at(d.handL), d.at(d.handR), d.at(d.b.hd)],
      strings = (w = 0.022) => on().forEach((p, i) => line(high[i], p, 0.05, w));
    a.pose('seal', 400);
    for (let i = 0; i < 3; i++) {
      stab(a.at(a.handR), on()[i], 0.3);
      sfx.tick(1.2);
      yield* tween(0.13, () => strings());
    }
    // up, arms first, as if it had been their idea
    a.pose('bear', 260);
    d.air = true;
    yield* tween(
      0.7,
      (t) => {
        d.pos.copy(c).y = 0.8 * t;
        d.pose(t < 0.5 ? 'hang' : 'bear', 160);
        strings();
      },
      smooth,
    );
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['bear'] });
    d.pose('bow', 300);
    yield* tween(0.4, () => strings());
    a.pose('sl', 2800);
    sfx.slice();
    on().forEach((p, i) => bolt(high[i], p, { c: 'silk', w: 0.08, j: 0, fork: 0, life: 0.3 }));
    d.air = false;
    d.pos.y = 0;
    last({ vel: [5, 7] });
  },

  ultimates: [longSeam, chrysalis, therest],
};
