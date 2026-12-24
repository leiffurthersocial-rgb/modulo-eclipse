import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, easeIn, floor, max, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { run, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slash } from '../../fight/combat.js';
import { PROJECTILE_SHAPE, projectileMaterial, shot, thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { ring } from '../../fx/decals.js';
import { gate } from '../../fx/gate.js';
import { glow } from '../../fx/halos.js';
import { bolt } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { build } from './body.js';
import { bottomless, largeDoor, wrongRoom } from './doors.js';
// He cut something that should not have been cut. Now everything is next door.

/** A blade that comes out of a door at `p`, towards `out`, and goes back in. */
function* through(p, out, long = 1.5, time = 0.24) {
  const m = thing(PROJECTILE_SHAPE.blade, projectileMaterial.rift);
  m.scale.setScalar(long);
  m.lookAt(vec3());
  yield* tween(time, (t) => {
    m.position.copy(p).addScaledVector(out, -0.9 * long + sin(t * PI) * 1.75 * long);
    m.lookAt(q.copy(m.position).add(out));
    glow(m.position, 0.9, 'rift', 0.35);
  });
  m.removeFromParent();
}
const q = vec3();

export const kit = {
  build,

  aura(f, e) {
    // the seams do not hold very well
    if (random() < 0.14 * e) {
      const p = f.chest();
      puff(
        p.x + rand(-0.4, 0.4),
        p.y + rand(-0.6, 0.6),
        p.z + rand(-0.4, 0.4),
        0,
        rand(-0.6, 0.6),
        0,
        0.6,
        0.06,
        PARTICLE.rift,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(22 * s), PARTICLE.rift, 6 * s + 3, { size: 0.1, life: 0.5 });
    // a cut that stays in the air
    const g = rand(6.3),
      l = 0.7 + s * 0.9,
      v = vec3(cos(g) * l, sin(g) * l * 0.8, sin(g * 3) * l * 0.5);
    bolt(p.clone().add(v), p.clone().sub(v), { c: 'rift', w: 0.06 * s + 0.02, j: 0, fork: 0, life: 0.3 });
  },

  sounds: { hit: () => sfx.slice(), shot: () => sfx.slice() },

  *dash(a, from, to) {
    // in here, out there
    const n = direction(from, to),
      h = 1.15;
    gate(from.clone().addScaledVector(n, 0.55).setY(h), n, { s: 1.05, life: 0.32 });
    gate(to.clone().addScaledVector(n, -0.55).setY(h), n, { s: 1.05, life: 0.42 });
    a.pose('dash', 1800);
    sfx.whoosh(0.6);
    yield* tween(0.07, (t) => a.pos.copy(from).addScaledVector(n, t * 0.5));
    a.vis(false);
    yield* wait(0.05);
    a.vis(true);
    yield* tween(0.07, (t) => a.pos.copy(to).addScaledVector(n, (t - 1) * 0.5));
    a.pos.copy(to);
    a.pose('idle', 700);
  },

  *enter(f) {
    // a point comes through first, then a line, then somebody who has got the right place this time
    const p = f.pos.clone(),
      n = f.fwd(),
      s = vec3(n.z, 0, -n.x),
      from = p.clone().addScaledVector(n, -1.2);
    yield* wait(0.15);
    sfx.slice();
    bolt(from.clone().setY(2.9), from.clone().setY(0.2), { c: 'rift', w: 0.05, j: 0, fork: 0, life: 0.6 });
    yield* wait(0.32);
    // two wrong ones
    for (const k of [-1, 1]) {
      gate(
        p
          .clone()
          .addScaledVector(s, k * 2.1)
          .setY(1.3),
        n,
        { s: 0.8, life: 0.4 },
      );
      sfx.tick(1);
      yield* wait(0.18);
    }
    gate(from.clone().setY(1.25), n, { s: 1.25, life: 1 });
    yield* wait(0.2);
    f.pos.copy(from);
    f.vis(true).pose('dash').snap();
    f.pose('taunt', 160);
    yield* tween(0.4, (t) => f.pos.lerpVectors(from, p, smooth(t)));
    f.pos.copy(p);
    yield* wait(0.25);
    f.pose('idle', 110);
    yield* wait(0.2);
  },

  victory(f) {
    if (random() < 0.012) {
      const g = rand(6.3);
      gate(vec3(f.pos.x + sin(g) * 1.8, 1.2, f.pos.z + cos(g) * 1.8), vec3(sin(g), 0, cos(g)), {
        s: 0.7,
        life: 0.5,
      });
    }
  },

  specials: [
    function* sideDoors(a, d) {
      call('Side Doors', a);
      const c = d.pos.clone().setY(0),
        n = direction(a.pos, d.pos),
        mine = a.chest().addScaledVector(n, 1.05),
        g0 = atan2(n.x, n.z);
      shots.flurry(d);
      a.pose('castW', 600);
      gate(mine, n, { s: 0.45, life: 2.4 });
      sfx.whoosh(0.5);
      d.pose('guard', 400);
      yield* wait(0.3);
      const at = [1.2, -1.9, 2.7, -0.7, 0.4, 3.1, -2.6].map((w, i) => {
        const y = [1.3, 0.6, 1.9, 1.1, 2.3, 0.8, 1.6][i],
          p = vec3(c.x + sin(g0 + w) * 1.75, y, c.z + cos(g0 + w) * 1.75);
        return { p, out: d.chest().sub(p).normalize() };
      });
      for (const [i, { p, out }] of at.entries()) {
        gate(p, out, { s: 0.55, life: 0.5 });
        a.pose(i % 2 ? 'castW' : 'windR', 1800);
        yield* wait(0.075 - i * 0.004);
        a.pose(i % 2 ? 'cast' : 'jab', 3600);
        run(through(p, out));
        yield* wait(0.05);
        hit(a, d, { dmg: 8, pow: i == 3 ? 1 : 0, react: ['hit', 'hit2', 'open', 'gut'], stop: 0.025 });
        d.pos.copy(c);
      }
      // he pulls the sword out, looks at it, and turns it over
      a.pose('win', 400);
      yield* wait(0.24);
      const low = c.clone().setY(0.07);
      gate(low, n, { s: 1, life: 0.75, flat: true });
      d.face(low.clone().add(n));
      sfx.charge(0.2);
      yield* wait(0.22);
      a.pose('slam', 3200);
      run(through(low, vec3(0, 1, 0), 3.2, 0.34));
      yield* wait(0.05);
      impact(0.06, a.K.color, 4);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [2, 13] });
      shake(0.3);
      yield* wait(0.45);
      a.pose('idle', 200);
    },

    function* revolvingDoor(a, d) {
      call('Revolving Door', a);
      const n = direction(a.pos, d.pos),
        m = clampToArena(a.pos.clone().lerp(d.pos, 0.5).setY(0), 7),
        inn = m.clone().addScaledVector(n, 2.7).setY(1.25),
        // the way out is behind him
        out = m.clone().addScaledVector(n, -2.9).setY(1.75);
      a.pos.copy(m).addScaledVector(n, -0.75);
      a.face(d.pos);
      d.pos.copy(m).addScaledVector(n, 0.6);
      shots.border(a, d, 6.6);
      gate(inn, n.clone().negate(), { s: 1.2, life: 12 });
      const other = gate(out, n, { s: 1.2, life: 12 });
      sfx.whoosh(0.8);
      yield* wait(0.18);
      d.air = true;
      let first = true;
      for (let i = 0; i < 5; i++) {
        const T = 0.2 - i * 0.024;
        if (first) a.pose('kickW', 900);
        first = false;
        yield* wait(0.06);
        a.pose(i % 2 ? 'cross' : 'kick', 3600);
        hit(a, d, { dmg: 11, pow: 1, react: ['fly', 'gut', 'open'], stop: 0.03 });
        const p = d.pos.clone().setY(0.25);
        yield* tween(T, (t) => {
          d.pos.lerpVectors(p, inn, t).y = 0.25 + 0.25 * t;
          d.flip = -t * 1.5;
          d.spin = t * 2;
          if (t > 0.3) afterimage(d, 0.12);
        });
        burst(inn, 12, PARTICLE.rift, 4, { size: 0.1, life: 0.3 });
        // over his head, and here they are again
        a.pose(i % 2 ? 'kickW' : 'windR', 1600);
        yield* tween(T * 1.1, (t) => {
          d.pos.lerpVectors(out, m, t).addScaledVector(n, 0.75 * t).y = 0.9 + sin(t * PI) * 1.4 - 0.65 * t;
          d.flip = -1.5 - t * 4.8;
        });
        sfx.whoosh(0.5);
      }
      d.flip = d.spin = 0;
      d.pose('hang', 700);
      a.pose('slW', 900);
      yield* tween(0.2, () => glow(a.at(a.handR), 1.6, 'rift', 0.7));
      other?.shut();
      a.pose('sl', 3600);
      slash(a, [0.2, 0], 2.8);
      sfx.slice();
      impact(0.06, a.K.color, 1);
      d.air = false;
      hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [11, 6] });
      // the last time, the door is closed
      gate(inn, n.clone().negate(), { s: 1.2, life: 0.2 });
      yield* wait(0.45);
    },

    function* returnToSender(a, d) {
      call('Return to Sender', a);
      const n = direction(a.pos, d.pos),
        s = vec3(-n.z, 0, n.x),
        wall = a.chest().addScaledVector(n, 1.2);
      a.pose('open', 300);
      shots.border(a, d, 7);
      yield* wait(0.22);
      // everything they have
      const back = [];
      for (let i = 0; i < 4; i++) {
        d.face(a.pos);
        d.pose(i % 2 ? 'cast' : 'jab', 2200);
        const to = wall
          .clone()
          .addScaledVector(s, [0, 0.7, -0.7, 0.2][i])
          .add(vec3(0, [0, 0.3, 0.2, -0.4][i], 0));
        run(
          shot(d, a, d.at(d.handR), {
            to,
            s: 0.8,
            then() {
              gate(to, n, { s: 0.5, life: 0.32 });
              burst(to, 8, PARTICLE[d.c], 3, { size: 0.1, life: 0.3 });
              back.push(1);
            },
          }),
        );
        a.pose(['parryR', 'parryL'][i % 2], 1400);
        yield* wait(0.17);
      }
      let w = 0;
      while (back.length < 4 && w < 1) w += yield;
      // he shrugs
      a.pose('taunt', 500);
      d.pose('guard', 300);
      yield* wait(0.2);
      const c = d.pos.clone();
      for (let i = 0; i < 4; i++) {
        const g = atan2(-n.x, -n.z) + [1.4, -1.5, 2.6, 0.2][i],
          p = vec3(c.x + sin(g) * 3.1, [1.2, 2.3, 1.5, 3.4][i], c.z + cos(g) * 3.1);
        gate(p, d.chest().sub(p), { s: 0.6, life: 0.4 });
        yield* wait(0.05);
        yield* shot(d, d, p, {
          sp: 30,
          then: () =>
            hit(a, d, { dmg: 13, pow: 1, c: d.c, react: ['hit', 'hit2', 'gut', 'open'], stop: 0.04 }),
        });
        d.pos.copy(c);
      }
      // one thing they did not send
      const b = clampToArena(c.clone().addScaledVector(n, 1.6));
      a.pose('dash', 1600);
      gate(a.chest().addScaledVector(n, 0.7), n, { s: 1.1, life: 0.35 });
      yield* wait(0.1);
      a.vis(false);
      yield* wait(0.1);
      gate(b.clone().addScaledVector(n, 0.6).setY(1.2), n.clone().negate(), { s: 1.15, life: 0.5 });
      a.pos.copy(b);
      a.face(c);
      a.yaw = a.yawTo;
      a.vis(true).pose('sl2W').snap();
      yield* wait(0.12);
      a.pose('sl2', 3400);
      slash(a, [PI - 0.2, 0], 2.8);
      ring(d.chest(), 3, 'rift', 0.3, false);
      impact(0.06, a.K.color, 1);
      hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [8, 8] });
      yield* wait(0.45);
    },
  ],

  *execution(a, d, last) {
    // half of them goes through, and the door is a sharp thing to stand in
    shots.grim(a, d);
    const c = d.pos.clone().setY(0),
      n = direction(a.pos, d.pos);
    a.pose('slamW', 500);
    yield* wait(0.2);
    a.pose('slam', 2400);
    sfx.sink();
    const low = gate(c.clone().setY(0.07), n, { s: 0.95, life: 3, flat: true });
    gate(c.clone().setY(3.5), n, { s: 0.95, life: 1.5, flat: true });
    d.air = true;
    d.pose('bear', 500);
    yield* tween(0.3, (t) => (d.pos.y = -0.55 * d.tall * t), smooth);
    hit(a, d, { dmg: 24, pow: 1, quiet: 1, mercy: 1, react: ['bear'] });
    d.pos.x = c.x;
    d.pos.z = c.z;
    // his boot helps
    a.pose('kickW', 700);
    yield* wait(0.24);
    a.pose('kick', 2800);
    yield* tween(0.1, (t) => (d.pos.y = -d.tall * (0.55 + 0.6 * t)), easeIn);
    sfx.whoosh(1);
    a.pose('upW', 800);
    d.pose('fly', 900);
    yield* tween(0.26, (t) => (d.pos.y = max(0.9, 3.4 - 2.5 * t)), easeIn);
    low?.shut();
    d.air = false;
    a.pose('upper', 3000);
    slash(a, [PI / 2, 0, 0], 2.6);
    last({ vel: [5, 9] });
  },

  ultimates: [bottomless, largeDoor, wrongRoom],
};
