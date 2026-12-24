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
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tmp } from '../../core/scratch.js';
import { run, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit } from '../../fight/combat.js';
import { PROJECTILE_SHAPE, projectileMaterial, thing } from '../../fight/projectiles.js';
import { chain } from '../../fx/chain.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { call, tag } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { build } from './body.js';
import { broken, solitary } from './bonds.js';
import { heWasTheLock } from './door.js';
// They said he was the danger, and chained him to a door under the world. He was never the danger. He was the lock.
// So: the beam on his shoulders is the bar of that door, the locks are its locks, and he knows every way to hold on.

/** Where the right hand holds the chain. */
const fist = (a) => a.at(a.handR);

export const kit = {
  build,

  aura(f, e) {
    // three locks. Each one goes when he has been hurt enough to stop caring about it
    const gone = f.hp < 250 ? 3 : f.hp < 500 ? 2 : f.hp < 750 ? 1 : 0;
    f.locks ??= gone;
    if (gone > f.locks && f.turning.length) {
      const o = f.turning[f.locks],
        p = f.at(o);
      f.locks++;
      o.visible = false;
      burst(p, 40, PARTICLE.chain, 8, { size: 0.13, life: 0.7 });
      for (let i = 0; i < 4; i++) {
        const g = rand(6.3);
        chain(p, p.clone().add(vec3(cos(g) * 1.6, rand(-0.4, 1), sin(g) * 1.6)), { size: 0.2, life: 0.5 });
      }
      ring(p, 2, 'chain', 0.4, false);
      sfx.parry(true);
      sfx.crumble();
      shake(0.3);
      f.en = min(100, f.en + 9);
      tag(f, ['One lock', 'Two locks', 'No locks'][f.locks - 1]);
    }
    if (random() < 0.1 * e * (1 + f.locks)) {
      const p = f.at(f.b.tor, tmp);
      puff(
        p.x + rand(-0.8, 0.8),
        p.y + rand(-0.4, 0.9),
        p.z + rand(-0.5, 0.5),
        0,
        0.9,
        0,
        0.8,
        0.06,
        PARTICLE.chain,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(24 * s), PARTICLE.chain, 7 * s + 3, { size: 0.11, life: 0.6 });
    burst(p, floor(12 * s), PARTICLE.metal, 9 * s, { size: 0.07, life: 0.5, grav: -14 });
  },

  sounds: {
    hit: () => sfx.block(),
    shot: () => sfx.crumble(),
  },

  *dash(a, from, to) {
    // he throws the weight, and goes where it goes
    const o = thing(PROJECTILE_SHAPE.weight, projectileMaterial.chain),
      hand = fist(a),
      end = to.clone().setY(0.4);
    a.pose('cast', 2400);
    sfx.whoosh(0.7);
    o.scale.setScalar(1.3);
    yield* tween(0.08, (t) => {
      o.position.lerpVectors(hand, end, t);
      chain(fist(a), o.position);
    });
    sfx.thud(0.6);
    burst(end, 12, PARTICLE.dust, 4, { size: 0.2, life: 0.5 });
    a.pose('dash', 1500);
    yield* tween(0.15, (t) => {
      a.pos.lerpVectors(from, to, t * t).setY(sin(t * PI) * 0.5);
      chain(fist(a), o.position);
    });
    a.pos.copy(to);
    o.removeFromParent();
    crater(to.x, to.z, 0.8, 0.1, 0.4, SCORCH.chain);
    a.pose('idle', 500);
  },

  *enter(f) {
    // let down from very high up, by people who then let go
    const p = f.pos.clone(),
      top = [-2.4, 2.4].map((x) => vec3(p.x + x, 15, p.z - 1));
    f.vis(true).pose('hang').snap();
    f.pos.y = 9;
    const hold = () => {
      f.root.updateMatrixWorld();
      chain(f.at(f.handR), top[0], { size: 0.32 });
      chain(f.at(f.handL), top[1], { size: 0.32 });
    };
    sfx.crumble();
    yield* tween(0.7, (t) => {
      f.pos.y = 9 - 7 * easeOut(t);
      hold();
    });
    yield* tween(0.3, () => {
      f.shakeT = 0.1;
      hold();
    });
    sfx.parry(true);
    for (const [i, h] of [f.handR, f.handL].entries()) chain(f.at(h), top[i], { size: 0.32, life: 0.6 });
    f.pose('slamW', 700);
    yield* tween(0.14, (t) => (f.pos.y = 2 * (1 - t * t)));
    f.pos.y = 0;
    f.pose('slam', 1600);
    crater(p.x, p.z, 2, 0.3, 0.8, SCORCH.chain);
    rubble(p, 26, 6, 7);
    wave(p, 0.6);
    shake(0.5);
    sfx.thud(1.3);
    yield* wait(0.4);
    f.pose('idle', 120);
  },

  victory(f) {
    // he is still pulling at what is left
    if (random() < 0.02) {
      f.shakeT = 0.1;
      burst(f.chest(), 6, PARTICLE.chain, 4, { size: 0.1, life: 0.5 });
      sfx.block();
    }
  },

  specials: [
    function* wreckingBall(a, d) {
      call('Wrecking Ball', a);
      if (abs(a.pos.distanceTo(d.pos) - 3.4) > 0.8)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 3.4)), {
          look: d.pos,
        });
      const o = thing(PROJECTILE_SHAPE.weight, projectileMaterial.chain),
        g0 = atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z);
      o.scale.setScalar(2);
      a.pose('spin', 700);
      shots.flurry(a);
      let g = g0 - 2,
        w = 6,
        turns = 0;
      const at = (r, y) => {
        o.position.set(a.pos.x + sin(g) * r, y, a.pos.z + cos(g) * r);
        o.rotation.y = g;
        chain(fist(a), o.position, { size: 0.34 });
        a.yawTo = a.yaw = g;
      };
      // three times round, and it hits something each time
      while (turns < 3) {
        const dt = yield;
        w = min(15, w + 11 * dt);
        g += w * dt;
        at(3.4, 1.2 + sin(g) * 0.25);
        burst(o.position, 1, PARTICLE.chain, 1.5, { size: 0.15, life: 0.4 });
        if (g > g0 + PI * 2 * turns) {
          turns++;
          sfx.whoosh(0.7 + turns * 0.2);
          hit(a, d, { dmg: 14 + turns * 4, pow: 1, react: ['hit2', 'hit', 'gut'] });
          a.pose('spin', 700);
        }
      }
      // up, and over, and straight down
      shots.under(d, 2.6, 6.4, a);
      a.pose('slamW', 900);
      a.face(d.pos);
      yield* tween(0.3, (t) => {
        o.position.lerp(vec3(a.pos.x * 0.6 + d.pos.x * 0.4, 4.8, a.pos.z * 0.6 + d.pos.z * 0.4), t);
        chain(fist(a), o.position, { size: 0.34 });
      });
      a.pose('slam', 2600);
      const p = o.position.clone(),
        c = d.pos.clone().setY(0.6);
      yield* tween(0.1, (t) => {
        o.position.lerpVectors(p, c, t * t);
        chain(fist(a), o.position, { size: 0.34 });
      });
      crater(c.x, c.z, 2.4, 0.4, 1, SCORCH.chain);
      rubble(c, 40, 8, 9);
      wave(c, 0.7);
      sfx.thud(1.4);
      impact(0.06, a.K.color, 3);
      hit(a, d, { dmg: 58, pow: 3, fin: 1, vel: [5, 11] });
      yield* tween(0.35, () => chain(fist(a), o.position, { size: 0.34, sag: 0.3 }));
      o.removeFromParent();
    },

    function* fourWalls(a, d) {
      call('Four Walls', a);
      a.face(d.pos);
      a.pose('slam', 900);
      shots.sky(a, d);
      sfx.crumble();
      const c = d.pos.clone().setY(0),
        n = direction(a.pos, d.pos),
        g0 = atan2(n.x, n.z),
        out = [0.8, -0.8, 2.3, -2.3].map((k) => vec3(c.x + sin(g0 + k) * 4.2, 0, c.z + cos(g0 + k) * 4.2)),
        limb = () => [d.handL, d.handR, d.b.lk, d.b.rk].map((q) => d.at(q));
      // out of the floor, one for each arm and leg
      for (let i = 0; i < 4; i++) {
        const o = out[i];
        crater(o.x, o.z, 0.7, 0.2, 0.8, SCORCH.chain);
        rubble(o, 6, 4, 5);
        run(
          (function* () {
            yield* tween(0.14, (t) => chain(o, o.clone().lerp(limb()[i], t), { size: 0.32 }));
            sfx.parry(false);
            yield* tween(2.15 - i * 0.09, () => d.pos.y < 2.6 && chain(o, limb()[i], { size: 0.32 }));
          })(),
        );
        yield* wait(0.09);
      }
      yield* wait(0.1);
      hit(a, d, { dmg: 18, pow: 1, react: ['open'] });
      d.air = true;
      a.pose('grab', 700);
      yield* tween(0.35, (t) => {
        d.pos.copy(c).y = 1.3 * smooth(t);
        d.pose('open', 300);
      });
      // he takes a run at it
      yield* dash(a, clampToArena(c.clone().addScaledVector(n, -5.2)), { look: d.pos });
      shots.lock(a, d);
      a.pose('charge', 400);
      const p = a.pos.clone();
      yield* tween(0.35, (t) => glow(a.chest(), 1 + t * 2, a.c, 0.5));
      sfx.roar();
      yield* tween(
        0.3,
        (t) => {
          a.pos.lerpVectors(p, c.clone().addScaledVector(n, -1.1), t);
          a.run = t * 14;
          if (random() < 0.7) burst(a.pos.clone().setY(0.1), 4, PARTICLE.dust, 3, { size: 0.24, life: 0.6 });
          d.pos.copy(c).y = 1.3;
        },
        (t) => t * t,
      );
      a.run = 0;
      a.pose('upper', 3000);
      out.forEach((o, i) => chain(o, limb()[i], { size: 0.32, life: 0.7 }));
      d.air = false;
      impact(0.07, a.K.color, 0);
      sfx.parry(true);
      hit(a, d, { dmg: 98, pow: 3, fin: 1, vel: [12, 7] });
      yield* wait(0.55);
    },

    function* theYard(a, d) {
      call('Once Round the Yard', a);
      a.face(d.pos);
      a.pose('castW', 500);
      shots.duel(a, d);
      yield* wait(0.25);
      a.pose('cast', 2600);
      sfx.whoosh(0.9);
      const hook = () => d.at(d.b.rk);
      yield* tween(0.16, (t) => chain(fist(a), fist(a).lerp(hook(), t), { size: 0.3 }));
      sfx.parry(false);
      hit(a, d, { dmg: 16, pow: 1, react: ['winded'] });
      // to the middle of the floor, and then all the way round it
      const p = a.pos.clone(),
        q = d.pos.clone(),
        m = vec3(p.x * 0.3, 0, p.z * 0.3);
      d.pose('down', 500);
      d.air = true;
      shots.swung(a, d);
      const g0 = atan2(q.x - m.x, q.z - m.z);
      let last = 0;
      yield* tween(
        1.25,
        (t) => {
          const g = g0 + t * PI * 2.4,
            r = lerp(min(6, q.distanceTo(m)), 6.4, smooth(clamp(t * 3)));
          a.pos.lerpVectors(p, m, clamp(t * 4));
          a.yawTo = a.yaw = g;
          d.pos.set(m.x + sin(g) * r, 0.12, m.z + cos(g) * r);
          d.face(vec3(m.x + sin(g + 0.4) * r, 0, m.z + cos(g + 0.4) * r));
          d.pose('down', 600);
          a.pose('grab', 500);
          chain(fist(a), hook(), { size: 0.32 });
          burst(d.pos, 5, PARTICLE.dust, 4, { size: 0.26, life: 0.8 });
          burst(d.pos, 2, PARTICLE.chain, 4, { size: 0.12, life: 0.5 });
          screen.trauma = max(screen.trauma, 0.25);
          if (t - last > 0.14) {
            last = t;
            crater(d.pos.x, d.pos.z, 0.9, 0.14, 0.8, SCORCH.chain);
            rubble(d.pos, 5, 4, 6);
            sfx.crumble();
            hit(a, d, { dmg: 6, pow: 0, quiet: 1, still: true, stop: 0 });
          }
        },
        (t) => t * (0.5 + 0.5 * t),
      );
      // and against whatever is there
      a.pose('slamW', 1200);
      shots.under(d, 1.8, 7, a);
      const e = d.pos.clone();
      yield* tween(0.24, (t) => {
        d.pos.lerpVectors(e, m.clone().addScaledVector(direction(m, e), -2.6), t).y = sin(t * PI * 0.62) * 4;
        chain(fist(a), hook(), { size: 0.32 });
      });
      a.pose('slam', 2600);
      const h = d.pos.clone();
      yield* tween(0.1, (t) => {
        d.pos.y = h.y * (1 - t);
        chain(fist(a), hook(), { size: 0.32 });
      });
      d.air = false;
      d.pos.y = 0;
      crater(d.pos.x, d.pos.z, 2.2, 0.36, 1, SCORCH.chain);
      rubble(d.pos, 36, 8, 9);
      sfx.thud(1.3);
      impact(0.06, a.K.color, 3);
      hit(a, d, { dmg: 60, pow: 3, fin: 1, vel: [3, 9] });
      yield* wait(0.5);
    },
  ],

  *execution(a, d, last) {
    // one chain, over something that is not there
    shots.grim(a, d, 1.65);
    const n = direction(a.pos, d.pos),
      c = d.pos.clone(),
      top = vec3(c.x, 5.2, c.z),
      neck = () => d.at(d.b.tor).add(vec3(0, 0.45, 0)),
      hold = (o) => {
        chain(fist(a), top, { size: 0.3, ...o });
        chain(top, neck(), { size: 0.3, ...o });
      };
    a.pose('cast', 1500);
    sfx.whoosh(0.7);
    yield* tween(0.2, (t) => {
      chain(fist(a), fist(a).lerp(top, clamp(t * 2)), { size: 0.3 });
      if (t > 0.5) chain(top, top.clone().lerp(neck(), t * 2 - 1), { size: 0.3 });
    });
    sfx.parry(false);
    a.pose('castW', 500);
    // hand over hand
    d.air = true;
    for (let i = 0; i < 3; i++) {
      a.pose(i % 2 ? 'castW' : 'grab', 900);
      sfx.crumble();
      yield* tween(0.24, (t) => {
        d.pos.copy(c).y = 0.55 * (i + easeOut(t));
        d.pose('hang', 400);
        d.shakeT = 0.05;
        hold();
      });
    }
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['hang'] });
    yield* tween(0.35, () => hold());
    a.pose('slam', 3000);
    hold({ life: 0.6 });
    yield* tween(0.1, (t) => (d.pos.y = 1.65 * (1 - t * t)));
    d.air = false;
    d.pos.copy(c);
    crater(c.x, c.z, 2, 0.4, 1, SCORCH.chain);
    rubble(c, 30, 7, 8);
    sfx.thud(1.3);
    last({ vel: [n.x || n.z ? 5 : 4, 8] });
  },

  ultimates: [solitary, broken, heWasTheLock],
};
