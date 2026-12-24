import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  floor,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { PROJECTILE_SHAPE, projectileMaterial, thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { bolt } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { call } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { build } from './body.js';
import { amongTheStars, bear, dismiss, figure, hunterLetsGo, inLine, lines } from './heavens.js';
// She used to look at them through a glass. Now they come when she points.

export const kit = {
  build,
  reset: dismiss,

  aura(f, e) {
    if (random() < 0.25 * e) {
      const h = f.at(f.b.hd),
        g = rand(6.3);
      puff(
        h.x + cos(g) * 0.5,
        h.y + 0.3 + rand(-0.3, 0.3),
        h.z + sin(g) * 0.5,
        -sin(g),
        0.2,
        cos(g),
        0.8,
        0.05,
        PARTICLE.star,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(22 * s), PARTICLE.star, 6 * s + 3, { size: 0.09, life: 0.7, grav: -2 });
    // a small figure nobody has named yet
    const q = [...Array(3 + floor(s * 2))].map(() =>
      p.clone().add(vec3(rand(-1, 1), rand(-0.7, 0.9), rand(-1, 1)).multiplyScalar(0.7 + s * 0.4)),
    );
    for (let i = 1; i < q.length; i++)
      bolt(q[i - 1], q[i], { c: 'star', w: 0.016, j: 0, fork: 0, life: 0.4, hdr: 5 });
  },

  sounds: { hit: () => sfx.chime(700), shot: () => sfx.chime(520) },

  *dash(a, from, to) {
    // a line from here to there, and she is at the other end of it
    const h = a.chest(),
      e = to.clone().setY(h.y);
    a.pose('glide', 1500);
    bolt(h, e, { c: 'star', w: 0.03, j: 0, fork: 0, life: 0.35, hdr: 6 });
    for (const p of [h, e]) burst(p, 14, PARTICLE.star, 3, { size: 0.09, life: 0.5, grav: 0 });
    sfx.chime(900);
    yield* wait(0.05);
    a.vis(false);
    yield* tween(
      0.13,
      (t) => {
        a.pos.lerpVectors(from, to, t);
        glow(a.chest(), 1.2, 'star', 0.8);
      },
      smooth,
    );
    a.pos.copy(to);
    a.vis(true).pose('idle', 700);
  },

  *enter(f) {
    // a star comes down, looks round, and gets dressed
    const p = f.pos.clone(),
      o = thing(PROJECTILE_SHAPE.star, projectileMaterial.star),
      top = f.tall * 0.95;
    o.castShadow = false;
    f.vis(true).dis(1, 'star').pose('float').snap();
    yield* tween(
      0.7,
      (t) => {
        const g = t * 9;
        o.position.set(p.x + cos(g) * (1 - t) * 1.6, 9 - (9 - top) * t, p.z + sin(g) * (1 - t) * 1.6);
        o.scale.setScalar(1.8 - t * 0.8);
        o.rotation.z = g;
        glow(o.position, 1.6, 'star', 0.6);
        puff(o.position.x, o.position.y, o.position.z, 0, 0, 0, 0.8, 0.12, PARTICLE.star, 0);
      },
      easeOut,
    );
    sfx.chime(600);
    yield* tween(0.6, (t) => {
      f.dis(1 - t, 'star');
      glow(o.position, 1.6 - t, 'star', 0.6);
    });
    f.dis(0);
    o.removeFromParent();
    ring(p, 2, 'star', 0.5);
    f.pose('idle', 90);
    yield* wait(0.35);
  },

  victory(f) {
    if (random() < 0.04) {
      const h = f.at(f.handL);
      bolt(h, h.clone().add(vec3(rand(-1, 1), rand(0.3, 1.2), rand(-1, 1))), {
        c: 'star',
        w: 0.014,
        j: 0,
        fork: 0,
        life: 0.8,
        hdr: 5,
      });
    }
  },

  specials: [
    function* makeAWish(a, d) {
      call('Make a Wish', a);
      const c = d.pos.clone().setY(0),
        o = thing(PROJECTILE_SHAPE.star, projectileMaterial.star),
        n = direction(d.pos, a.pos);
      o.castShadow = false;
      a.pose('up1', 300);
      shots.under(d, 2.6, 4.4, a);
      d.pose('guard', 300);
      sfx.chime(880);
      let near = 0;
      const hold = c.clone().addScaledVector(n, 0.55).setY(1.55);
      yield* tween(
        1.15,
        (t) => {
          // it has all the time in the world
          o.position.set(
            hold.x + sin(t * 7) * 0.5 * (1 - t),
            hold.y + (1 - t) * 6,
            hold.z + cos(t * 7) * 0.5 * (1 - t),
          );
          o.rotation.set(0, atan2(n.x, n.z), t * 6);
          o.scale.setScalar(1.4);
          glow(o.position, 1.5, 'star', 0.6);
          puff(o.position.x, o.position.y, o.position.z, 0, 0.3, 0, 1, 0.08, PARTICLE.star, 0);
          if (t > 0.35 && !near) {
            near = 1;
            // they cannot help it
            d.pose('open', 160);
          }
          if (t > 0.75 && near == 1) {
            near = 2;
            d.pose('grab', 260);
          }
        },
        easeOut,
      );
      sfx.chime(1200);
      yield* tween(0.35, (t) => {
        o.scale.setScalar(1.4 * (1 - t * 0.7));
        o.rotation.z += 0.05;
        glow(o.position, 1 - t * 0.6, 'star', 0.6);
      });
      // there is a word for what small stars do at the end
      a.pose('grab', 900);
      sfx.charge(0.35);
      const p = d.pos.clone();
      yield* tween(0.4, (t) => {
        o.scale.setScalar(0.42 * (1 - t) + 0.05);
        for (let i = 0; i < 7; i++) {
          const g = rand(6.3),
            r = rand(1.5, 3.2);
          puff(
            o.position.x + cos(g) * r,
            o.position.y + rand(-1, 1.5),
            o.position.z + sin(g) * r,
            -cos(g) * r * 3.2,
            0,
            -sin(g) * r * 3.2,
            0.28,
            0.1,
            PARTICLE.star,
            0,
            0,
          );
        }
        uniforms.uDark.value = t * 0.7;
        d.pos.copy(p).add(vec3(rand(-0.05, 0.05) * t, 0, rand(-0.05, 0.05) * t));
      });
      uniforms.uDark.value = 0;
      o.removeFromParent();
      a.pose('open', 2600);
      impact(0.07, a.K.color);
      blast(hold, 'star', 0.9);
      ring(hold, 5, 'star', 0.5, false);
      ring(c, 6, 'star', 0.6);
      crater(c.x, c.z, 2.8, 0.3, 1.5, SCORCH.star);
      rubble(c, 36, 8, 9);
      wave(c, 0.8);
      sfx.boom(1.1);
      shake(0.6);
      hit(a, d, { dmg: 118, pow: 3, fin: 1, vel: [8, 9] });
      yield* wait(0.45);
      a.pose('idle', 200);
    },

    function* skyTurns(a, d) {
      call('The Sky Turns', a);
      const c = clampToArena(d.pos.clone().setY(0), 7),
        q = vec3(c.x, 1.25, c.z),
        // what a camera sees that was left out all night: every star a piece of a circle
        T = [...Array(80)].map((_, i) => ({
          k: (i >> 4) % 3,
          g: (i % 16) * (PI / 8) + (i >> 4) * 0.7,
          r: ((i >> 4) - 2) * 0.12,
          l: (PI / 8) * (i % 4 == 3 ? 0.45 : 1.06),
          w: 0.7,
        })),
        A = vec3(),
        B = vec3(),
        // three rings, each leaning another way
        lean = [
          [0.3, 0.34],
          [0.36, 0.3],
          [0.26, 0.38],
        ],
        at = (o, k, g, r) => {
          const x = cos(g) * r,
            z = sin(g) * r;
          return o.set(q.x + x, q.y + x * lean[k][0] + z * lean[k][1], q.z + z);
        };
      let turn = 0,
        R = 5.6,
        on = 0;
      const step = (v) => {
        turn += v * sim.dt;
        T.forEach((s, i) => {
          const g = s.g + turn * (1 + s.k * 0.12),
            r = R * (0.62 + s.k * 0.24 + s.r),
            // the faster it goes, the longer the trail
            l = s.l * min(1, 0.35 + v * 0.09);
          at(A, s.k, g, r);
          at(B, s.k, g + l, r);
          lines.aim(i, A, B, on * s.w * 0.55, A.distanceTo(B) * 1.05);
          if (!(i % 4)) glow(B, 0.35 * on, 'star', 1);
        });
        lines.count = T.length;
        uniforms.uDark.value = on * 0.45;
      };
      shots.under(d, 1.9, 5.4, a);
      q.y = 4.8;
      a.pose('up1', 380);
      sfx.hum(0.9);
      d.pose('guard', 400);
      yield* tween(0.5, (t) => {
        on = t;
        step(1.4);
      });
      // she turns her hand, and it turns with it
      a.pose('open', 300);
      let next = 0.24,
        n = 0;
      yield* tween(1.35, (t) => {
        R = 5.6 - smooth(t) * 3.4;
        // and all of it comes down
        q.y = 4.8 - 3.55 * smooth(min(1, t * 1.5));
        step(1.4 + t * t * 13);
        if (t > next) {
          next += 0.13;
          n++;
          hit(a, d, { dmg: 7, pow: 0, react: ['open', 'hit', 'hit2', 'gut'], stop: 0.03, quiet: n % 2 });
          sfx.slice();
          at(A, n % 3, n * 2.1, 0.7);
          burst(A, 12, PARTICLE.star, 6, { size: 0.1, life: 0.5 });
          d.pos.copy(c);
        }
      });
      // until it all goes round one point
      a.pose('grab', 1600);
      sfx.charge(0.25);
      yield* tween(
        0.26,
        (t) => {
          R = 2.2 * (1 - t) + 0.12;
          step(17);
          glow(q, 1 + t * 3, 'star', 0.7);
        },
        easeIn,
      );
      lines.hide();
      uniforms.uDark.value = 0;
      impact(0.07, a.K.color, 2);
      blast(q, 'star', 1.7);
      for (let i = 0; i < 3; i++) ring(vec3(c.x, 0.1 + i * 0.7, c.z), 5 - i, 'star', 0.5);
      crater(c.x, c.z, 2.4, 0.25, 1.4, SCORCH.star);
      rubble(c, 34, 7, 10);
      wave(c, 0.8);
      sfx.boom(0.9);
      shake(0.5);
      a.pose('open', 2600);
      hit(a, d, { dmg: 68, pow: 3, fin: 1, vel: [5, 11] });
      yield* wait(0.4);
      a.pose('idle', 200);
    },

    function* littleBear(a, d) {
      call('The Little Bear', a);
      const n = direction(a.pos, d.pos),
        p = clampToArena(a.pos.clone().addScaledVector(n, 1.2)).setY(0),
        g = atan2(n.x, n.z);
      let run = 0;
      shots.border(a, d, 6.5);
      a.pose('seal', 400);
      sfx.chime(500);
      yield* tween(0.6, (t) => bear(p, g, { k: t }));
      sfx.roar();
      yield* tween(0.24, (t) => bear(p, g, { up: sin(t * PI) * 0.35 }));
      a.pose('cast', 900);
      d.pose('guard', 500);
      const from = p.clone(),
        to = d.pos.clone().addScaledVector(n, -1.9).setY(0);
      yield* tween(
        0.42,
        (t) => {
          p.lerpVectors(from, to, t);
          run += 0.42;
          bear(p, g, { run });
          puff(p.x, 0.2, p.z, 0, 1, 0, 0.5, 0.14, PARTICLE.star, 0);
        },
        easeIn,
      );
      hit(a, d, { dmg: 24, pow: 1, react: ['gut'] });
      shake(0.3);
      shots.lock(a, d);
      for (let i = 0; i < 2; i++) {
        yield* tween(0.18, (t) => bear(p, g, { up: 0.75 * t }));
        sfx.whoosh(0.7);
        yield* tween(0.09, (t) => bear(p, g, { up: 0.75, claw: t }));
        hit(a, d, { dmg: 15, pow: 1, react: [i ? 'hit2' : 'hit'] });
        for (const k of [-0.2, 0, 0.2]) {
          const h = d.chest();
          bolt(
            h.clone().add(vec3(-n.z * 0.7, 0.7 + k, n.x * 0.7)),
            h.clone().add(vec3(n.z * 0.7, -0.6 + k, -n.x * 0.7)),
            { c: 'star', w: 0.05, j: 0, fork: 0, life: 0.2 },
          );
        }
        yield* tween(0.08, (t) => bear(p, g, { up: 0.75, claw: 1 - t }));
        const q = d.pos.clone().addScaledVector(n, -1.9).setY(0);
        p.lerp(q, 0.8);
      }
      // it stands up. It is not little at all
      sfx.roar();
      a.pose('up', 260);
      shots.under(d, 2.8, 5.4);
      yield* tween(0.42, (t) => bear(p, g, { up: 0.75 + smooth(t) * 0.3, s: 1 + smooth(t) * 0.75 }));
      yield* tween(0.12, () => bear(p, g, { up: 1.05, s: 1.75 }));
      a.pose('slam', 2600);
      yield* tween(0.12, (t) => bear(p, g, { up: 1.05 * (1 - t), s: 1.75, claw: t }), easeIn);
      const c = d.pos.clone();
      impact(0.06, a.K.color, 1);
      crater(c.x, c.z, 2.2, 0.28, 1.3, SCORCH.star);
      rubble(c, 28, 7, 8);
      wave(c, 0.6);
      sfx.boom(0.9);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [8, 8] });
      yield* tween(0.4, (t) => {
        const P = bear(p, g, { s: 1.75 });
        P.forEach((q, i) => q.add(vec3(sin(i * 9) * t * 2, t * 2.5, cos(i * 7) * t * 2)));
        figure(P, [], 1, 0.9 * (1 - t));
      });
      dismiss();
      a.pose('idle', 200);
    },
  ],

  *execution(a, d, last) {
    // three points make a triangle, and a triangle is a very sharp thing
    shots.grim(a, d);
    const c = d.pos.clone(),
      n = direction(a.pos, d.pos),
      s = vec3(-n.z, 0, n.x),
      P = [0, 1, 2].map((i) => {
        const g = (i / 3) * PI * 2 + PI / 2;
        return d
          .chest()
          .addScaledVector(s, cos(g) * 1.9)
          .add(vec3(0, sin(g) * 1.6, 0));
      }),
      L = [
        [0, 1],
        [1, 2],
        [2, 0],
      ];
    P.forEach((p) => (p.y = Math.max(0.2, p.y)));
    for (let i = 0; i < 3; i++) {
      a.pose(['jab', 'cast', 'up1'][i], 1600);
      sfx.chime(500 + i * 160);
      yield* tween(0.16, (t) => figure(P, L, (i + t) / 3, 0.8, 0.6));
    }
    d.pose('open', 300);
    yield* tween(0.35, () => figure(P, L, 1, 0.8, 0.6));
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    d.pos.copy(c);
    a.pose('grab', 900);
    sfx.charge(0.3);
    const mid = d.chest(),
      Q = P.map((p) => p.clone());
    yield* tween(
      0.34,
      (t) => {
        P.forEach((p, i) => p.lerpVectors(Q[i], mid, t));
        figure(P, L, 1, 0.8 + t * 0.6, 0.6);
      },
      easeIn,
    );
    dismiss();
    a.pose('open', 2400);
    blast(mid, 'star', 1.7);
    ring(mid, 3.6, 'star', 0.4, false);
    glow(mid, 4, 'star', 1, 0.3);
    last({ vel: [6, 8] });
    yield* wait(min(0.2, sim.dt * 10));
  },

  ultimates: [hunterLetsGo, amongTheStars, inLine],
};
