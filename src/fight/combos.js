import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { PI, atan2, cos, easeIn, easeOut, floor, rand, random, sin, vec3 } from '../core/math.js';
import { run, sim, together, tween, wait, waitUntil } from '../core/sim.js';
import { clampToArena, dash, direction, hit, parried, slip, strike, strikeSpot } from './combat.js';
import { launch } from './finale.js';
import { shot } from './projectiles.js';
import { react } from './reactions.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { bolt } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { impact, screen, shake, warp } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { tag } from '../ui/hud.js';
import { crater, wave } from '../world/floor.js';
// More ways for two people to disagree. Each is (a, d): `a` comes out ahead.

const mid = (a, d, y = 1.35) => a.pos.clone().lerp(d.pos, 0.5).setY(y);

/** Down to the floor at the end of something airborne. */
function* touchDown(f, t = 0.25) {
  const y = f.pos.y;
  if (y > 0.02) yield* tween(t, (u) => (f.pos.y = y * (1 - u)), easeIn);
  f.air = false;
  f.pos.y = 0;
  f.pose('idle', 200);
}

/** Black sparks: the blow and the force behind it land at the same instant. It looks like a tear in the picture. */
function tear(a, d, k = 1) {
  const p = d.chest();
  impact(0.09 + k * 0.03, a.K.color);
  warp(p, 1 + k * 0.5, 1.5);
  screen.split = 0;
  for (let i = 0; i < 6 + k * 3; i++) {
    const g = rand(PI * 2);
    bolt(p, p.clone().add(vec3(cos(g) * rand(1.5, 4), rand(-1, 3), sin(g) * rand(1.5, 4))), {
      w: 0.07,
      j: 0.2,
      life: 0.35,
      c: i % 3 ? a.c : 'blood',
    });
  }
  burst(p, 50, PARTICLE.void, 11, { size: 0.24, life: 0.6 });
  ring(p, 3.4, a.c, 0.4, false);
  sfx.thunder(0.5);
}

export const COMBOS = {
  // One blow in a thousand is timed perfectly. Then another
  *flash(a, d) {
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    d.face(a.pos);
    yield* strike(a, d, a.K.combo[0], { dmg: 16, pow: 0 });
    yield* strike(a, d, a.K.combo[1], { dmg: 16, pow: 1 });
    const n = random() < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const end = i == n - 1;
      shots.bullet(a, d);
      a.pose('windR', 420);
      sim.slowTo = 0.22;
      sfx.heart(1);
      yield* tween(0.11, (t) => {
        glow(a.at(a.handR), 0.5 + t * 2.4, a.c, 1);
        uniforms.uDark.value = t * 0.5;
      });
      uniforms.uDark.value = 0;
      sim.slowTo = 1;
      a.pose('cross', 4200);
      yield* wait(0.05);
      a.pos.copy(strikeSpot(a, d)).setY(0);
      tear(a, d, i);
      tag(a, i ? `Flawless ×${i + 1}` : 'Flawless');
      hit(
        a,
        d,
        end ? { dmg: 84, pow: 3, fin: 1, vel: [16, 6] } : { dmg: 34, pow: 2, react: ['gut', 'hitUp'] },
      );
      yield* wait(end ? 0.5 : 0.2);
    }
  },

  // A clap, and whatever was about to happen happens to the other one
  *swap(a, d) {
    if (a.pos.distanceTo(d.pos) < 5)
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6)), {
        look: d.pos,
      });
    a.face(d.pos);
    d.face(a.pos);
    shots.wide(a, d);
    const clap = () => {
      a.pose('seal', 4000);
      sfx.block();
      sfx.tick(1);
      const p = a.pos.clone(),
        q = d.pos.clone();
      for (const f of [a, d]) {
        burst(f.chest(), 26, PARTICLE[a.c], 5, { size: 0.12, life: 0.5 });
        ring(f.pos, 1.5, a.c, 0.35);
        warp(f.chest(), 0.8);
      }
      a.pos.copy(q);
      d.pos.copy(p);
      a.face(d.pos);
      a.yaw = a.yawTo;
    };
    // a lunge that arrives where nobody is, twice
    for (let i = 0; i < 2; i++) {
      d.pose('dash', 900);
      const p = d.pos.clone(),
        q = strikeSpot(d, a);
      yield* tween(0.16, (t) => d.pos.lerpVectors(p, q, t * 0.8));
      d.pose(d.K.combo[i] == 'jab' ? 'jab' : 'cross', 2600);
      yield* wait(0.03);
      clap();
      yield* wait(0.15);
      d.face(a.pos);
      a.pose('taunt', 300);
      yield* wait(0.2);
    }
    // so they throw something instead
    if (a.pos.distanceTo(d.pos) < 6)
      yield* dash(d, clampToArena(a.pos.clone().addScaledVector(direction(a.pos, d.pos), 7)), {
        look: a.pos,
      });
    d.face(a.pos);
    a.face(d.pos);
    d.pose('castW', 400);
    sfx.charge(0.4);
    yield* tween(0.35, (t) => glow(d.at(d.handR), 1 + t * 3, d.c, 0.8));
    d.pose('cast2', 1600);
    shots.lock(a, d);
    const target = a.chest();
    run(
      (function* () {
        yield* wait(Math.max(0.05, a.pos.distanceTo(d.pos) / 16 - 0.16));
        clap();
        d.pose('open', 900);
        tag(a, 'Switched');
      })(),
    );
    yield* shot(d, a, d.chest().addScaledVector(d.fwd(), 0.9), { s: 2, sp: 16, to: target, then: () => {} });
    blast(target, d.c, 1.1);
    hit(a, d, { dmg: 48, pow: 2, c: d.c, react: ['open'] });
    // a is standing where they threw it from. That is only a step away
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, a.K.bareFists ? 'upper' : 'sl2', {
      dmg: 58,
      pow: 3,
      fin: 1,
      vel: [11, 8],
      rest: 0.3,
    });
  },

  // From one side of the arena to the other, without being allowed to land
  *ricochet(a, d, { up } = {}) {
    if (!up) {
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      yield* strike(a, d, 'kick', { dmg: 22, pow: 2, rest: 0.02 });
    }
    d.free = false;
    shots.wide(a, d);
    a.air = d.air = true;
    let g = atan2(d.pos.z - a.pos.z, d.pos.x - a.pos.x);
    const N = 4;
    for (let i = 0; i < N; i++) {
      const p = d.pos.clone(),
        q = vec3(cos(g) * 9.4, 1 + i * 0.5, sin(g) * 9.4);
      d.pose('fly', 900);
      yield* tween(0.2 - i * 0.015, (t) => {
        d.pos.lerpVectors(p, q, t);
        d.yawTo += 0.5;
        puff(d.pos.x, d.pos.y + 1, d.pos.z, 0, 0, 0, 0.4, 0.2, PARTICLE.dust, 0);
      });
      // the wall is wherever a happens to be
      afterimage(a, 0.35);
      a.shed(30, PARTICLE[a.c], 1, 0.3, 0.45);
      a.pos
        .copy(q)
        .multiplyScalar(1.1)
        .setY(q.y - 0.1);
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.pose(i % 2 ? 'kick' : a.K.combo[i % 3], 3600);
      yield* wait(0.03);
      if (i == N - 1) break;
      hit(a, d, { dmg: 17, pow: 1, react: ['fly'] });
      ring(d.chest(), 2.4, a.c, 0.3, false);
      g += PI + rand(-0.75, 0.75);
    }
    sim.slowTo = 0.3;
    yield* wait(0.08);
    sim.slowTo = 1;
    hit(a, d, { dmg: 70, pow: 3, fin: 1 });
    const n = direction(a.pos, vec3(0, 0, 0));
    launch(d, n.x * 17, -3, n.z * 17);
    yield* touchDown(a);
    yield* wait(0.25);
  },

  // Up, down, and since the floor sends them back up: again
  *bounce(a, d, { up } = {}) {
    if (!up) {
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      yield* strike(a, d, 'upper', { dmg: 22, pow: 2, rest: 0 });
    }
    d.free = false;
    const y0 = d.pos.y;
    a.air = d.air = true;
    shots.air(a, d);
    const c = d.pos.clone(),
      n = direction(a.pos, d.pos),
      top = (y) => {
        d.pos.set(c.x, y, c.z);
        a.pos.set(c.x - n.x * 1.2, y, c.z - n.z * 1.2);
      };
    yield* tween(0.2, (t) => top(y0 + (3.2 - y0) * t), easeOut);
    const rounds = 2 + floor(random() * 2);
    for (let i = 0; i < rounds; i++) {
      for (let k = 0; k < 2; k++) {
        a.face(d.pos);
        yield* strike(a, d, a.K.combo[(i * 2 + k) % 4], {
          dmg: 8,
          pow: 1,
          stay: 1,
          rest: 0.01,
          react: ['hang', 'hitUp'],
        });
      }
      const last = i == rounds - 1;
      yield* strike(a, d, 'slam', { dmg: 13, pow: 2, stay: 1, rest: 0, react: ['fly'] });
      const y = d.pos.y;
      yield* tween(0.09, (t) => (d.pos.y = y * (1 - t)));
      crater(c.x, c.z, 1.5 + i * 0.3, 0.2, 0.8, SCORCH[a.c]);
      rubble(c, 16, 5, 7);
      wave(c, 0.35);
      sfx.boom(0.6 + i * 0.15);
      shake(0.35);
      tag(a, 'Bounce');
      if (last) break;
      d.pose('hang', 300);
      yield* tween(0.24, (t) => (d.pos.y = 3.4 * t), easeOut);
    }
    // the last time, somebody is underneath
    a.pos.set(c.x - n.x * a.K.reach, 0, c.z - n.z * a.K.reach);
    a.air = false;
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.pose('kickW', 700);
    d.pose('hang', 300);
    yield* tween(0.24, (t) => (d.pos.y = 1.7 * sin(t * PI * 0.8)));
    a.pose('kick', 3600);
    yield* wait(0.04);
    hit(a, d, { dmg: 58, pow: 3, fin: 1, vel: [16, 5] });
    yield* wait(0.35);
  },

  // Neither of them blocks. Both of them regret it, one of them for longer
  *even(a, d) {
    const m = clampToArena(mid(a, d, 0), 4),
      n = direction(a.pos, d.pos);
    shots.wide(a, d);
    yield* together(
      dash(a, m.clone().addScaledVector(n, -4.4), { look: d.pos }),
      dash(d, m.clone().addScaledVector(n, 4.4), { look: a.pos }),
    );
    a.face(m);
    d.face(m);
    for (let i = 0; i < 2; i++) {
      a.pose('charge', 500);
      d.pose('charge', 500);
      yield* wait(0.16);
      shots.lock(a, d);
      const p = a.pos.clone(),
        q = d.pos.clone();
      yield* tween(0.14, (t) => {
        a.pos.lerpVectors(p, m.clone().addScaledVector(n, -0.7), t);
        d.pos.lerpVectors(q, m.clone().addScaledVector(n, 0.7), t);
        for (const f of [a, d]) puff(f.pos.x, 0.2, f.pos.z, 0, 1, 0, 0.5, 0.24, PARTICLE.dust, -1);
      });
      a.pose('cross', 4200);
      d.pose('cross', 4200);
      sim.slowTo = 0.3;
      yield* wait(0.05);
      sim.slowTo = 1;
      hit(d, a, { dmg: 20, pow: 2, react: ['hit'] });
      hit(a, d, { dmg: 26, pow: 2, react: ['hit2'] });
      sim.stop = 0.2;
      wave(m, 0.5, 14);
      blast(m.clone().setY(1.3), a.c, 0.7);
      blast(m.clone().setY(1.3), d.c, 0.7);
      rubble(m, 20, 5, 7);
      yield* tween(0.3, (t) => {
        const r = 0.7 + easeOut(t) * (i ? 1.6 : 3.4);
        a.pos.copy(m).addScaledVector(n, -r);
        d.pos.copy(m).addScaledVector(n, r);
      });
      a.pose('winded', 300);
      d.pose('winded', 300);
      yield* wait(i ? 0.45 : 0.18);
    }
    // whoever stands up first
    tag(a, 'Second wind');
    a.pose('idle', 500);
    burst(a.chest(), 40, PARTICLE[a.c], 7, { size: 0.12, life: 0.6 });
    d.pose('kneel', 250);
    yield* wait(0.2);
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, a.K.combo[4], { dmg: 68, pow: 3, fin: 1, vel: [13, 7], rest: 0.3 });
  },

  // The floor comes at them in rings. Two can be jumped
  *quake(a, d) {
    if (a.pos.distanceTo(d.pos) < 5)
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6)), {
        look: d.pos,
      });
    a.face(d.pos);
    shots.wide(a, d);
    const L = a.pos.distanceTo(d.pos);
    for (let i = 0; i < 3; i++) {
      a.pose('slamW', 700);
      a.air = true;
      yield* tween(0.2, (t) => (a.pos.y = sin(t * PI) * 1.5));
      a.pos.y = 0;
      a.air = false;
      a.pose('slam', 3000);
      sfx.boom(0.8 + i * 0.2);
      shake(0.45);
      wave(a.pos, 0.55 + i * 0.15, 15);
      ring(a.pos, 11, a.c, 0.75);
      crater(a.pos.x, a.pos.z, 1.8, 0.25, 1, SCORCH[a.c]);
      rubble(a.pos, 18, 5, 7);
      const o = a.pos.clone(),
        reach = L / 15,
        y0 = d.pos.y;
      if (i < 2) {
        yield* wait(Math.max(0, reach - 0.12));
        d.air = true;
        d.pose('tuck', 700);
        yield* tween(0.36, (t) => {
          d.pos.y = sin(t * PI) * 1.9;
          d.flip = i ? -t * PI * 2 : 0;
        });
        d.flip = 0;
        d.pos.y = 0;
        d.air = false;
        d.pose('crouch', 900);
      } else {
        // the third one was never the point
        d.pose('tuck', 700);
        d.air = true;
        run(tween(0.3, (t) => (d.pos.y = y0 + sin(t * PI * 0.5) * 2)));
        yield* wait(0.08);
        a.air = true;
        const s = strikeSpot(a, d).setY(1.9);
        a.pose('dash', 900);
        yield* tween(0.2, (t) => {
          a.pos.lerpVectors(o, s, t);
          a.shed(3, PARTICLE[a.c], 1, 0, 0.4);
        });
      }
    }
    sim.slowTo = 0.3;
    yield* wait(0.05);
    sim.slowTo = 1;
    a.face(d.pos);
    yield* strike(a, d, 'slam', { dmg: 88, pow: 3, fin: 1, stay: 1, rest: 0 });
    launch(d, 0, -22, 0);
    yield* waitUntil(() => !d.free, 1.5);
    blast(d.pos.clone().setY(0.2), a.c, 1.2);
    rubble(d.pos, 30, 6, 8);
    yield* touchDown(a);
  },

  // The blow they dodged was not the blow
  *feint(a, d) {
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    d.face(a.pos);
    d.pose('guard', 500);
    for (let i = 0; i < 2; i++) {
      a.pose(i ? 'slW' : 'windR', 700);
      yield* wait(0.17);
      slip(d, a, i);
      a.pose('idle', 900);
      yield* wait(0.17);
      a.pos.copy(strikeSpot(a, d)).setY(0);
      a.face(d.pos);
      if (!i) {
        a.pose('taunt', 500);
        yield* wait(0.2);
      }
    }
    // up go both hands, and out goes a leg
    a.pose('slamW', 700);
    d.pose('block', 900);
    yield* wait(0.17);
    shots.lock(a, d);
    a.pose('duck', 1400);
    yield* wait(0.07);
    a.pose('kick', 3200);
    sfx.whoosh(0.7);
    tag(a, 'Feint');
    yield* wait(0.04);
    hit(a, d, { dmg: 26, pow: 1, react: ['fly'] });
    d.air = true;
    sim.slowTo = 0.25;
    yield* tween(0.13, (t) => (d.pos.y = sin(t * PI * 0.5) * 0.8));
    sim.slowTo = 1;
    yield* strike(a, d, 'slam', { dmg: 28, pow: 2, stay: 1, rest: 0, react: ['down'] });
    d.pos.y = 0;
    crater(d.pos.x, d.pos.z, 1.6, 0.25, 0.8, SCORCH[a.c]);
    rubble(d.pos, 20, 5, 7);
    yield* wait(0.16);
    a.pose('kickW', 700);
    yield* wait(0.14);
    a.pose('kick', 3400);
    yield* wait(0.04);
    hit(a, d, { dmg: 54, pow: 3, fin: 1, vel: [13, 5] });
    yield* wait(0.35);
  },

  // Fist to fist, blade to blade, always the same blow, always a little sooner
  *trade(a, d) {
    const m = clampToArena(mid(a, d, 0), 4),
      n = direction(a.pos, d.pos),
      r = 0.55 + (a.K.reach + d.K.reach) * 0.22;
    yield* together(
      dash(a, m.clone().addScaledVector(n, -r), { look: m }),
      dash(d, m.clone().addScaledVector(n, r), { look: m }),
    );
    a.face(d.pos);
    d.face(a.pos);
    shots.lock(a, d);
    const N = 7,
      moves = ['cross', 'sl', 'jab', 'sl2', 'upper'];
    for (let i = 0; i < N; i++) {
      const w = i % 2 ? 'slW' : 'windR',
        s = moves[i % 5],
        T = 0.15 - i * 0.015;
      a.pose(w, 1100);
      d.pose(w, 1100);
      yield* wait(T);
      a.pose(s, 4000);
      d.pose(s, 4000);
      yield* wait(0.04);
      const p = mid(a, d);
      parried(i % 2 ? a : d, i % 2 ? d : a, i > 4 ? 0.5 : 0);
      ring(p, 1.6 + i * 0.35, i % 2 ? a.c : d.c, 0.3, false);
      wave(m, 0.12 + i * 0.05);
      if (i > 2) rubble(m, 4 + i * 2, 4, 6);
      if (i == 4) shots.duel(a, d);
    }
    // nobody thought of the head
    a.pose('hitUp', 700);
    d.pose('windR', 500);
    yield* wait(0.14);
    a.pose('gut', 3600);
    a.pos.addScaledVector(n, 0.35);
    yield* wait(0.05);
    sfx.thud(1.2);
    hit(a, d, { dmg: 34, pow: 2, react: ['hit'] });
    yield* wait(0.12);
    if (random() < 0.4) react(a.c, d.c, mid(a, d));
    yield* strike(a, d, a.K.combo[4], { dmg: 64, pow: 3, fin: 1, vel: [14, 6], rest: 0.3 });
    while (sim.world < 1) yield;
  },
};
