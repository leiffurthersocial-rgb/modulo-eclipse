import { tone } from '../../audio/synth.js';
import { yourSize } from './suit.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  cos,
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
import { tmp } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit } from '../../fight/combat.js';
import { bladeGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { ironGiant, sheathe, tenThousand } from './swords.js';
import { afterimage } from '../../fx/afterimage.js';
import { arc, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, filings, wave } from '../../world/floor.js';
import { build } from './body.js';
const sand = (p, r = 0.4, up = 1) =>
  puff(
    p.x + rand(-r, r),
    p.y + rand(-r, r),
    p.z + rand(-r, r),
    rand(-1, 1),
    rand(up),
    rand(-1, 1),
    rand(0.3, 0.8),
    rand(0.06, 0.16),
    random() < 0.25 ? PARTICLE.metal : PARTICLE.dust,
    -5,
  );

/** Loose blades around a fighter, each a mesh that is taken away again. */
const blades = (n) =>
  [...Array(n)].map(() => {
    const o = thing(bladeGeo, projectileMaterial.metal);
    o.scale.setScalar(0);
    return o;
  });

/** Steel on steel, a little higher every time. */
const spark = (p, i) => {
  tone(900 + i * 130, 860 + i * 130, 0.12, 0.16, { type: 'triangle' });
  burst(p, 16, PARTICLE.gold, 8, { size: 0.06, life: 0.4, grav: -12 });
};

export const kit = {
  build,
  aura(f, e) {
    // grit that cannot stay on the floor
    if (random() < 0.5 * e) {
      const g = rand(PI * 2);
      puff(
        f.pos.x + cos(g) * 0.8,
        f.pos.y + 0.05,
        f.pos.z + sin(g) * 0.8,
        -cos(g) * 0.4,
        rand(0.8, 2),
        -sin(g) * 0.4,
        rand(0.4, 0.8),
        rand(0.03, 0.06),
        PARTICLE.metal,
        0,
      );
    }
    if (random() < 0.02 * e) thread(f.at(f.b.hd), f.at(f.handR), 0.1, 0.02, 'metal');
  },

  impact(p, s) {
    burst(p, floor(50 * s), PARTICLE.gold, 11 * s + 3, { size: 0.05, life: 0.5, grav: -14 });
    if (s >= 1)
      for (let i = 0; i < 5; i++)
        spike('iron', vec3(p.x + cos(i * 1.26) * s, 0, p.z + sin(i * 1.26) * s), 0.6 * s, {
          a: i * 1.26,
          tilt: 0.6,
          life: 1.4,
        });
  },

  sounds: {
    hit: () => sfx.parry(0),
    shot: () => sfx.slice(),
  },

  *dash(a, from, to) {
    // he does not run; the floor pushes and he lets it
    a.pose('guard', 900);
    sfx.hum(0.25, 90, 260);
    const L = from.distanceTo(to),
      n = direction(from, to);
    yield* tween(
      max(0.15, L / 25),
      (t) => {
        a.pos.lerpVectors(from, to, t);
        for (const s of [-0.3, 0.3]) {
          const x = a.pos.x - n.z * s,
            z = a.pos.z + n.x * s;
          for (let i = 0; i < 4; i++)
            puff(
              x,
              a.pos.y + 0.06,
              z,
              -n.x * rand(3, 9),
              rand(0.5, 3),
              -n.z * rand(3, 9),
              rand(0.2, 0.4),
              0.05,
              PARTICLE.gold,
              -12,
            );
          if (a.pos.y < 0.2 && random() < 0.5) crater(x, z, 0.35, 0.05, 0.9, SCORCH.metal);
        }
        if (random() < 0.3) afterimage(a, 0.18);
      },
      easeOut,
    );
    a.pos.copy(to);
  },

  *enter(f) {
    // eight swords land first. Then the armour comes to collect them
    const B = blades(8),
      p = f.pos.clone();
    B.forEach((o) => o.scale.setScalar(1.1));
    let n = 0;
    yield* tween(0.75, (t) =>
      B.forEach((o, i) => {
        const g = (i / 8) * PI * 2,
          u = min(1, (t * 1.8 - i * 0.1) / 0.3);
        o.position.set(p.x + cos(g) * 1.6, 1 + 12 * (1 - max(0, u)), p.z + sin(g) * 1.6);
        o.lookAt(o.position.x - cos(g) * 0.2, o.position.y - 1, o.position.z - sin(g) * 0.2);
        if (u >= 1 && i == n) {
          n++;
          sfx.parry(0);
          burst(o.position.clone().setY(0.1), 8, PARTICLE.gold, 5, { size: 0.05, grav: -12 });
        }
      }),
    );
    f.vis(true).pose('kneel').snap();
    f.dis(0.95, 'metal');
    const from = B.map((o) => o.position.clone());
    sfx.hum(0.6, 60, 300);
    yield* tween(0.65, (t) => {
      f.dis(0.95 * (1 - t));
      B.forEach((o, i) => {
        o.position.lerpVectors(from[i], tmp.copy(p).setY(1.6), smooth(t));
        o.scale.setScalar(1.1 * (1 - t));
      });
      for (let i = 0; i < 6; i++) sand(f.chest(), 0.9, 2);
    });
    B.forEach((o) => o.removeFromParent());
    f.dis(0);
    ring(p, 3, 'metal', 0.5);
    shake(0.4);
    sfx.thud(1);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.02) filings(f.pos, floor(rand(2, 5)), floor(rand(5, 8)), 0.7, 'metal', 0.8);
  },

  specials: [
    function* ironTide(a, d) {
      call('Iron Tide', a);
      a.pose('castW', 400);
      sfx.hum(0.6, 50, 200);
      yield* tween(0.4, () => {
        for (let i = 0; i < 7; i++)
          sand(a.pos.clone().add(vec3(rand(-1.4, 1.4), 0.1, rand(-1.4, 1.4))), 0.2, 4);
      });
      a.pose('cast2', 1500);
      shots.wide(a, d);
      const p = a.pos.clone(),
        n = direction(p, d.pos),
        L = p.distanceTo(d.pos);
      let k = 0,
        up = 0;
      // black sand with a crest of needles
      yield* tween(0.85, (t) => {
        const q = 1 + (L + 0.4) * t;
        for (let i = 0; i < 16; i++) {
          const s = rand(-1.8, 1.8),
            h = rand(1.7) * (1 - abs(s) / 2.6);
          puff(
            p.x + n.x * q - n.z * s,
            h,
            p.z + n.z * q + n.x * s,
            n.x * 5,
            rand(1, 3),
            n.z * 5,
            rand(0.3, 0.6),
            rand(0.14, 0.3),
            i % 4 ? PARTICLE.dust : PARTICLE.metal,
            -8,
          );
        }
        if (q > k * 0.55 + 1.2) {
          k++;
          for (const s of [-0.9, 0, 0.9])
            spike('iron', vec3(p.x + n.x * q - n.z * s, 0, p.z + n.z * q + n.x * s), rand(0.7, 1.1), {
              a: atan2(n.z, n.x),
              tilt: 0.5,
              life: 1.3,
            });
          sfx.crumble();
        }
        if (!up && q > L - 2.4) {
          // they jump. It was never going to stop at the floor
          up = 1;
          d.air = true;
          d.pose('float', 700);
        }
        if (up) d.pos.y += (2.3 - d.pos.y) * (1 - Math.exp(-10 * sim.dt));
      });
      a.pose('up', 1200);
      const c = d.pos.clone();
      shots.sky(a, d);
      yield* tween(0.4, (t) => {
        const r = 1.9 * (1 - t) + 0.45;
        for (let i = 0; i < 22; i++) {
          const g = rand(PI * 2);
          puff(
            c.x + cos(g) * r,
            rand(c.y + 1.8),
            c.z + sin(g) * r,
            -sin(g) * 4,
            2,
            cos(g) * 4,
            0.24,
            rand(0.12, 0.24),
            i % 4 ? PARTICLE.dust : PARTICLE.metal,
            0,
          );
        }
        d.pose('hang', 400);
      });
      a.pose('win', 1200);
      for (let i = 0; i < 14; i++)
        spike('iron', vec3(c.x + cos(i * 0.449) * 0.9, 0, c.z + sin(i * 0.449) * 0.9), rand(2, 3), {
          a: i * 0.449 + PI,
          tilt: 0.35,
          life: 1.1,
          g: 0.06,
        });
      impact(0.07, a.K.color);
      sfx.parry(1);
      hit(a, d, { dmg: 108, pow: 3, fin: 1, vel: [6, 7] });
      yield* wait(0.5);
    },
    function* nineSwords(a, d) {
      call('Nine Swords, No Hands', a);
      if (a.pos.distanceTo(d.pos) < 5.5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6.2)), {
          look: d.pos,
        });
      a.face(d.pos);
      d.face(a.pos);
      const B = blades(9),
        n = direction(a.pos, d.pos),
        // one behind the other over his shoulder, so that they can be counted
        seat = (i) =>
          a
            .chest()
            .addScaledVector(n, 1.4 - i * 0.62)
            .add(vec3(0, 1.15 + i * 0.16, 0));
      a.pose('taunt', 300);
      shots.border(a, d, 7);
      let shown = 0;
      yield* tween(0.75, (t) =>
        B.forEach((o, i) => {
          const k = clamp(t * 10 - i);
          if (k > 0 && i >= shown) {
            shown++;
            sfx.tick(0.4 + i * 0.12);
          }
          o.position.copy(seat(i)).y += (1 - k) * 1.2;
          o.scale.setScalar(0.95 * k);
          o.lookAt(o.position.clone().add(n));
        }),
      );
      const stuck = [];
      for (let i = 0; i < 8; i++) {
        const o = B[i],
          from = o.position.clone(),
          to = d.chest().add(vec3(rand(-0.3, 0.3), 0.75 - i * 0.2, rand(-0.3, 0.3)));
        if (i % 2 == 0) a.pose(i % 4 ? 'cast2' : 'cast', 1500);
        sfx.whoosh(0.4);
        yield* tween(0.085, (t) => {
          o.position.lerpVectors(from, to, t * t);
          o.lookAt(to.clone().add(n));
          // the rest move up
          for (let j = i + 1; j < 9; j++) B[j].position.copy(seat(j - (i + t) * 0.6));
        });
        o.position.addScaledVector(n, -0.55);
        stuck.push([o, o.position.clone().sub(d.pos)]);
        spark(o.position, i);
        hit(a, d, { dmg: 7, pow: 0, at: o.position, react: ['hit', 'gut', 'hit2'] });
        stuck.forEach(([s, q]) => s.position.copy(d.pos).add(q));
      }
      // the ninth waits until they have looked down
      d.pose('kneel', 300);
      a.pose('up1', 500);
      yield* tween(0.35, () => {
        stuck.forEach(([s, q]) =>
          s.position
            .copy(d.pos)
            .add(q)
            .add(vec3(0, -0.35, 0)),
        );
        B[8].position.lerp(seat(2), 0.2);
      });
      a.pose('cast', 2600);
      const from = B[8].position.clone(),
        end = d.chest().addScaledVector(n, 3);
      sfx.slice();
      yield* tween(0.09, (t) => {
        B[8].position.lerpVectors(from, end, t);
        B[8].scale.setScalar(1.7);
      });
      // and all of them leave the way the last one went
      B.forEach((o) => {
        burst(o.position, 10, PARTICLE.metal, 9, { dir: n, size: 0.1, life: 0.6 });
        o.removeFromParent();
      });
      impact(0.07, a.K.color, 1);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [12, 7] });
      yield* wait(0.45);
    },
    function* polarity(a, d) {
      call('Polarity', a);
      const field = (s) => {
        const p = a.chest(),
          q = d.chest(),
          m = q.clone().sub(p);
        for (let i = 0; i < 5; i++) {
          const g = i * 1.257 + sim.time * 5 * s,
            o = vec3(0, sin(g) * 1.3, 0).addScaledVector(vec3(-m.z, 0, m.x).normalize(), cos(g) * 1.3),
            h = p.clone().lerp(q, 0.5).add(o);
          thread(p, h, 0.05, 0.025, 'metal');
          thread(h, q, 0.05, 0.025, 'metal');
        }
      };
      a.pose('cast', 600);
      shots.duel(a, d);
      sfx.hum(0.4, 400, 90);
      // north: come here
      const p0 = d.pos.clone(),
        n = direction(a.pos, d.pos),
        near = a.pos.clone().addScaledVector(n, 1.5);
      d.pose('brace', 500);
      yield* tween(0.35, (t) => {
        field(1);
        d.pos.lerpVectors(p0, near, t * t * 0.25);
        if (random() < 0.6) burst(d.pos.clone().setY(0.1), 3, PARTICLE.gold, 3, { size: 0.05 });
      });
      const p1 = d.pos.clone();
      d.pose('fly', 900);
      yield* tween(0.14, (t) => d.pos.lerpVectors(p1, near, t));
      a.pose('gut', 1);
      a.pose('cross', 3000);
      hit(a, d, { dmg: 34, pow: 2, react: ['gut'] });
      yield* wait(0.14);
      // south: go away
      a.pose('cast2', 2400);
      sfx.hum(0.3, 90, 600);
      wave(a.pos, 0.5);
      const far = clampToArena(near.clone().addScaledVector(n, 6.5), 10),
        q0 = d.pos.clone();
      d.air = true;
      d.pose('fly', 900);
      yield* tween(
        0.3,
        (t) => {
          field(-1);
          d.pos.lerpVectors(q0, far, t).y = sin(t * PI * 0.5) * 1.6;
        },
        easeOut,
      );
      yield* wait(0.1);
      // north again, with the sword out
      shots.beyond(a, d);
      a.pose('slW', 700);
      sim.slowTo = 0.5;
      const f0 = d.pos.clone();
      sfx.hum(0.3, 500, 80);
      yield* wait(0.1);
      sim.slowTo = 1;
      yield* tween(0.2, (t) => {
        field(1);
        d.pos.lerpVectors(f0, near, t * t);
        d.pose('open', 400);
      });
      a.pose('sl', 3000);
      sfx.slice();
      arc(d.chest(), 3, 'metal', [0, rand(6), 0.2], 0.3);
      impact(0.07, a.K.color);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [11, 9] });
      yield* wait(0.45);
    },
  ],

  // Eight swords, eight directions, one point they all agree on
  *execution(a, d, last) {
    shots.grim(a, d);
    const B = blades(8),
      c = d.chest();
    a.pose('seal', 300);
    sfx.hum(0.8, 80, 500);
    const seat = (i, r, t) => {
      const g = (i / 8) * PI * 2 + t;
      return vec3(c.x + cos(g) * r, c.y + sin(g * 2) * 0.5 + 0.5, c.z + sin(g) * r);
    };
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    yield* tween(0.85, (t) =>
      B.forEach((o, i) => {
        o.scale.setScalar(clamp(t * 6 - i * 0.4));
        o.position.copy(seat(i, 2.9, t * t * 5));
        o.lookAt(c);
        if (random() < 0.15) thread(o.position, a.at(a.handR), 0.06, 0.02, 'metal');
      }),
    );
    yield* wait(0.22);
    a.pose('win', 2600);
    for (let k = 0; k < 2; k++) {
      const from = B.map((o) => o.position.clone());
      sfx.parry(0);
      yield* tween(0.08, (t) =>
        B.forEach((o, i) => i % 2 == k && o.position.lerpVectors(from[i], c, t * 0.86)),
      );
      sfx.slice();
      d.pose(k ? 'open' : 'hang', 2200);
      d.shakeT = 0.15;
      burst(c, 30, PARTICLE.gold, 9, { size: 0.06, life: 0.5, grav: -12 });
      yield* wait(0.2);
    }
    // north, south
    const from = B.map((o) => o.position.clone());
    a.pose('open', 2600);
    run(
      (function* () {
        yield* tween(0.25, (t) => B.forEach((o, i) => o.position.lerpVectors(from[i], seat(i, 9, 0), t)));
        B.forEach((o) => o.removeFromParent());
      })(),
    );
    last({ vel: [6, 11] });
  },

  ultimates: [tenThousand, ironGiant, yourSize],

  reset: sheathe,
};
