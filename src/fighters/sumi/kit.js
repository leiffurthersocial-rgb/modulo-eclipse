import { lastPage } from './book.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, floor, max, pick, rand, random, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slip, strike, strikeSpot } from '../../fight/combat.js';
import { thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';
import { blankPage, drip, inkMat, oneBreath, sealGeo, stroke, tiger } from './scroll.js';

export const kit = {
  build,
  aura(f, e) {
    // it never quite stops running down the sleeves
    if (random() < 0.4 * e) {
      const p = f.at(pick([f.handR, f.handL, f.b.pel]));
      puff(
        p.x + rand(-0.1, 0.1),
        p.y,
        p.z + rand(-0.1, 0.1),
        0,
        -0.4,
        0,
        0.8,
        rand(0.05, 0.1),
        PARTICLE.ink,
        -9,
      );
    }
    if (random() < 0.02 * e)
      crater(f.pos.x + rand(-0.4, 0.4), f.pos.z + rand(-0.4, 0.4), 0.3, 0, 0.4, SCORCH.ink);
  },

  impact(p, s) {
    burst(p, floor(50 * s), PARTICLE.ink, 9 * s + 3, { size: 0.2, life: 1, grav: -12 });
    burst(p, floor(10 * s), PARTICLE.snow, 6 * s + 2, { size: 0.08, life: 0.6, grav: -4 });
  },

  sounds: {
    hit: () => sfx.splash(0.35),
    shot: () => sfx.rustle(0.8),
  },

  *dash(a, from, to) {
    // a line drawn from here to there, with Sumi at the end of it
    const L = from.distanceTo(to),
      n = direction(from, to),
      bend = rand(-1.2, 1.2),
      at = (t) => {
        const p = from.clone().lerp(to, t),
          k = sin(t * PI) * bend * Math.min(1, L / 5);
        p.x += -n.z * k;
        p.z += n.x * k;
        return p;
      };
    a.pose('glide', 700);
    sfx.rustle(0.8);
    let last = from.clone();
    const S = [];
    yield* tween(
      max(0.14, L / 30),
      (t) => {
        a.pos.copy(at(t));
        drip(a.chest(), 6, 0.4);
        if (a.pos.distanceTo(last) > 0.9) {
          const s = stroke(last.clone().setY(last.y + 0.9), a.pos.clone().setY(a.pos.y + 0.9), 0.7, PI / 2);
          s.draw(1.3);
          S.push(s);
          last = a.pos.clone();
        }
      },
      easeOut,
    );
    S.forEach((s) => {
      drip(s.position, 5, 0.4);
      s.removeFromParent();
    });
    a.pos.copy(to);
  },

  *enter(f) {
    // two strokes down, one across, and there is somebody there
    const p = f.pos.clone(),
      S = [
        [vec3(-0.35, 2.6, 0), vec3(-0.3, 0.1, 0)],
        [vec3(0.35, 2.6, 0), vec3(0.4, 0.1, 0)],
        [vec3(-1.1, 1.6, 0), vec3(1.2, 1.8, 0)],
      ].map(([u, v]) => stroke(u.add(p), v.add(p), 0.9, PI / 2));
    for (const s of S) {
      sfx.rustle(1);
      yield* tween(0.2, (t) => s.draw(t), easeOut);
      yield* wait(0.07);
    }
    f.vis(true).pose('taunt').snap();
    f.dis(0.9, 'ink');
    yield* tween(0.45, (t) => {
      f.dis(0.9 * (1 - t));
      S.forEach((s) => {
        s.draw(1 - t);
        drip(s.position, 1, 0.4);
      });
    });
    S.forEach((s) => s.removeFromParent());
    f.dis(0);
    f.pose('idle', 120);
    yield* wait(0.25);
  },

  victory(f) {
    if (random() < 0.06)
      crater(f.pos.x + rand(-3, 3), f.pos.z + rand(-3, 3), rand(0.4, 1), 0, 0.8, SCORCH.ink);
  },

  specials: [
    function* paperTiger(a, d) {
      call('Paper Tiger', a);
      a.face(d.pos);
      const n = direction(a.pos, d.pos),
        from = a.pos.clone().addScaledVector(n, 1),
        o = tiger(1.6),
        turn = Math.atan2(n.x, n.z);
      o.rotation.y = turn;
      o.position.copy(from).y = 0.9;
      o.scale.setScalar(0.01);
      shots.lock(a, d);
      for (let i = 0; i < 3; i++) {
        a.pose(i % 2 ? 'sl2' : 'sl', 1500);
        sfx.rustle(0.7);
        yield* tween(0.13, (t) => {
          o.scale.set(1.6, 1.6 * ((i + t) / 3), 1.6);
          drip(o.position, 5, 0.8);
        });
      }
      sfx.roar();
      a.pose('cast', 900);
      yield* wait(0.12);
      shots.beyond(a, d);
      d.pose('guard', 500);
      const p = o.position.clone(),
        L = p.distanceTo(d.pos);
      yield* tween(max(0.28, L / 17), (t) => {
        const q = max(0, (t - 0.55) / 0.45);
        o.position.lerpVectors(p, d.pos, t * 0.88).y = 0.9 + sin(q * PI) * 0.9;
        o.gait(t * L * 1.5, q);
        drip(o.position, 3, 0.5);
      });
      // jaws shut, and it shakes them
      impact(0.05, a.K.color);
      hit(a, d, { dmg: 30, pow: 2, react: ['hang'] });
      d.air = true;
      const c = d.pos.clone();
      yield* tween(0.7, (t, e) => {
        const s = sin(e * 24);
        o.rotation.y = turn + s * 0.35;
        o.gait(e * 5, 0.55);
        d.pos.set(c.x - n.z * s * 0.6, 0.7, c.z + n.x * s * 0.6);
        d.pose('fly', 500);
        drip(d.chest(), 3, 0.4, 3);
        screen.trauma = max(screen.trauma, 0.22);
      });
      hit(a, d, { dmg: 18, pow: 1, react: ['fly'] });
      // it was only ever paint
      a.pose('seal', 1200);
      yield* wait(0.1);
      o.removeFromParent();
      burst(o.position, 120, PARTICLE.ink, 10, { size: 0.26, life: 1, grav: -9 });
      impact(0.07, a.K.color);
      sfx.splash(1);
      hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [11, 8] });
      yield* wait(0.45);
    },
    function* crossedOut(a, d) {
      call('Crossed Out', a);
      const n = direction(a.pos, d.pos),
        side = vec3(-n.z, 0, n.x),
        c = d.pos.clone();
      shots.lock(a, d);
      const S = [];
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1,
          p = clampToArena(
            c
              .clone()
              .addScaledVector(side, s * 2.6)
              .addScaledVector(n, -1.2),
          ),
          q = clampToArena(
            c
              .clone()
              .addScaledVector(side, -s * 2.6)
              .addScaledVector(n, -1.2),
          );
        a.shed(40, PARTICLE.ink, 1, 0.3, 0.6);
        a.pos.copy(p);
        a.face(q);
        a.yaw = a.yawTo;
        a.pose('slW', 900);
        yield* wait(0.16);
        a.pose('sl', 3000);
        sfx.whoosh(0.8);
        const u = p.clone().addScaledVector(n, 0.9).setY(2.5),
          v = q.clone().addScaledVector(n, 0.9).setY(0.2),
          o = stroke(u, v, 0.8, PI / 2);
        S.push(o);
        yield* tween(0.1, (t) => {
          a.pos.lerpVectors(p, q, t);
          o.draw(t);
          drip(a.chest(), 6, 0.4);
        });
        afterimage(a, 0.4);
        hit(a, d, { dmg: 22, pow: 1, react: ['hit', 'hit2'] });
        yield* wait(0.12);
      }
      // the paint is still wet
      const far = clampToArena(c.clone().addScaledVector(n, -3.4));
      a.shed(40, PARTICLE.ink, 1, 0.3, 0.6);
      a.pos.copy(far);
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.pose('taunt', 300);
      d.pose('winded', 200);
      sim.slowTo = 0.4;
      yield* tween(0.2, () => S.forEach((s) => drip(s.position.clone().lerp(d.chest(), random()), 1, 0.6)));
      sim.slowTo = 1;
      a.pose('seal', 2200);
      yield* tween(
        0.12,
        (t) =>
          S.forEach((s) => {
            s.scale.x = s.w * 4 * (1 + t);
            s.position.addScaledVector(n, 0.06);
          }),
        easeIn,
      );
      S.forEach((s) => s.removeFromParent());
      impact(0.08, a.K.color);
      sfx.slice();
      ring(d.chest(), 3, 'ink', 0.4, false);
      hit(a, d, { dmg: 76, pow: 3, fin: 1, vel: [12, 7] });
      yield* wait(0.45);
    },
    function* wetFloor(a, d) {
      call('Still Wet', a);
      // a puddle, thrown; everything it touches slides
      a.pose('slW', 500);
      yield* wait(0.2);
      a.pose('sl', 2400);
      sfx.splash(0.8);
      const n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos),
        p = a.pos.clone();
      shots.wide(a, d);
      let k = 0;
      yield* tween(0.35, (t) => {
        const q = p.clone().addScaledVector(n, L * t);
        burst(q.setY(0.2), 6, PARTICLE.ink, 3, { size: 0.26, life: 0.7, grav: -9 });
        if (t > k * 0.16) {
          k++;
          crater(q.x, q.z, 1.7, 0, 0.8, SCORCH.ink);
        }
      });
      slip(d, a, 0);
      yield* wait(0.1);
      // hands of it, up the legs
      sfx.sink();
      d.pose('gut', 600);
      const c = d.pos.clone();
      yield* tween(0.55, (t) => {
        for (let i = 0; i < 10; i++) {
          const g = i * 0.63 + t * 6,
            r = 0.9 - t * 0.4;
          puff(c.x + cos(g) * r, t * 1.6 * random(), c.z + sin(g) * r, 0, 2, 0, 0.3, 0.2, PARTICLE.ink, 0);
        }
        d.pos.y = -0.35 * t;
        d.shakeT = 0.03;
      });
      hit(a, d, { dmg: 16, pow: 1, react: ['winded'] });
      // Sumi skates in along the line
      a.pose('glide', 900);
      const spot = strikeSpot(a, d).setY(0),
        a0 = a.pos.clone();
      yield* tween(
        0.24,
        (t) => {
          a.pos.lerpVectors(a0, spot, t);
          drip(a.pos, 6, 0.4, 3);
        },
        easeIn,
      );
      d.pos.y = 0;
      yield* strike(a, d, 'upper', { dmg: 32, pow: 2, stay: 1, rest: 0.05 });
      a.pose('slW', 900);
      yield* wait(0.12);
      shake(0.3);
      yield* strike(a, d, 'sl2', { dmg: 72, pow: 3, fin: 1, stay: 1, vel: [14, 6], rest: 0.3 });
    },
  ],

  ultimates: [blankPage, oneBreath, lastPage],

  // Painted over, line by line, and signed
  *execution(a, d, last) {
    shots.grim(a, d);
    const c = d.chest(),
      n = direction(a.pos, d.pos),
      side = vec3(-n.z, 0, n.x),
      S = [];
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1,
        y = 0.75 - i * 0.36,
        o = stroke(
          c
            .clone()
            .addScaledVector(side, s * 0.85)
            .addScaledVector(n, -0.5)
            .add(vec3(0, y, 0)),
          c
            .clone()
            .addScaledVector(side, -s * 0.95)
            .addScaledVector(n, -0.5)
            .add(vec3(0, y - 0.12, 0)),
          0.75,
          PI / 2,
        );
      S.push(o);
      a.pose(i % 2 ? 'sl2' : 'sl', 900);
      sfx.rustle(1);
      yield* tween(0.13 + i * 0.012, (t) => {
        o.draw(t);
        drip(c.clone().add(vec3(0, y, 0)), 2, 0.6);
      });
      d.shakeT = 0.08;
    }
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    a.pose('up1', 220);
    const o = thing(sealGeo, inkMat);
    o.scale.setScalar(0.6);
    yield* tween(0.55, (t) => {
      o.position.copy(d.pos).setY(4.4 - t * 0.4);
      glow(o.position, 1.4 * t, 'white', 0.4);
      S.forEach((s) => drip(s.position, 1, 0.5));
    });
    a.pose('slam', 2600);
    yield* tween(0.09, (t) => (o.position.y = 4 - t * 2.4), easeIn);
    sfx.thud(1.4);
    S.forEach((s) => s.removeFromParent());
    burst(c, 130, PARTICLE.ink, 11, { size: 0.24, life: 1.1, grav: -10 });
    o.removeFromParent();
    last({ vel: [6, 8] });
  },
};
