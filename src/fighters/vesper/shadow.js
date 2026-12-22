import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, min, rand, random, sin, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { Fighter } from '../../fight/Fighter.js';
import { ghosts } from '../../fight/bout.js';
import { clampToArena, conduct, direction, hit, parried, strike } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { eyes } from './hands.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { well } from '../../fx/decals.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { setMood } from '../../render/mood.js';
import { impact, screen } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { call } from '../../ui/hud.js';
// The opponent's own shadow stands up and turns on them
export function* ownShadow(a, d) {
  yield* summon(a, 'Your Own Shadow', {
    pose: 'cast',
    time: 1,
    sky: 4,
    step(t) {
      uniforms.uDark.value = t * 0.75;
    },
  });
  well(a.pos, 3, 1);
  sfx.sink();
  const g = new Fighter(d.kind, { ghost: 1 });
  ghosts.push(g);
  g.vis(false);
  shots.alone(d);
  well(d.pos, 3.4, 5);
  d.pose('guard', 100);
  yield* tween(0.7, (t) => {
    a.hov = -easeIn(t) * 2.4;
    a.dis(t * 0.7, 'shade');
  });
  a.vis(false);
  a.hov = 0;
  const n = d.fwd().negate();
  g.pos.copy(d.pos).addScaledVector(n, 1.7);
  g.face(d.pos);
  g.pose('float').snap();
  g.vis(true);
  sfx.drone();
  yield* tween(
    0.8,
    (t) => {
      g.hov = -2.5 * (1 - t);
      burst(g.pos.clone().setY(0.1), 3, PARTICLE.void, 2.4, { size: 0.24, grav: 3, life: 0.9 });
      eyes(g.at(g.b.hd).add(vec3(0, 0.25, 0)), 0.1);
    },
    easeOut,
  );
  g.hov = 0;
  sim.slowTo = 0.4;
  d.face(g.pos);
  d.pose('open', 260);
  yield* wait(0.18);
  sim.slowTo = 1;
  // it knows every move they have
  shots.flurry(d);
  for (let i = 0; i < 6; i++) {
    const h = i * 2.2,
      p = d.pos.clone().add(vec3(cos(h) * g.K.reach, 0, sin(h) * g.K.reach));
    afterimage(g, 0.4, 'shade');
    g.pos.copy(clampToArena(p, 10));
    g.face(d.pos);
    g.yaw = g.yawTo;
    if (i == 2 || i == 4) {
      d.face(g.pos);
      d.pose(i == 2 ? 'cross' : 'sl', 2400);
      yield* wait(0.05);
      parried(g, d, 0);
    }
    yield* strike(g, d, g.K.combo[i % 5], { dmg: 13, pow: 1, stay: 1, c: 'shade', rest: 0.03 });
  }
  // then it holds them still
  g.pos.copy(d.pos).addScaledVector(d.fwd(), -0.75);
  g.face(d.pos);
  g.yaw = g.yawTo;
  g.pose('grab', 900);
  d.pose('hang', 500);
  d.shakeT = 1;
  const m = d.fwd();
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(m, 3.6), 11));
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.pose('slW').snap();
  a.vis(true);
  shots.beyond(a, d);
  sfx.sink();
  yield* tween(0.5, (t) => a.dis(0.7 * (1 - t), 'shade'));
  a.dis(0);
  sim.slowTo = 0.2;
  sfx.charge(0.3);
  yield* wait(0.12);
  a.pose('sl', 2600);
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(m, -3), 11));
  sfx.slice();
  screen.split = 1;
  yield* wait(0.1);
  sim.slowTo = 1;
  g.shed(200, PARTICLE.void, 3, 1, 1.4);
  g.vis(false);
  uniforms.uDark.value = 0;
  setMood('home', 4);
  const p = d.pos.clone();
  shots.fall(a, d);
  ruin(a, d, p, 190, { frame: '#e9d6ff' });
  launch(d, m.x * 7, 9, m.z * 7);
  yield* tween(0.35, (t) => (screen.split = 1 - t));
  g.free_();
  ghosts.splice(ghosts.indexOf(g), 1);
  yield* descend(a);
  yield* wait(0.3);
}

/** Crows pour out of the cloak and all want the same thing. */
export function* crows(a, d) {
  call('Murder of Crows', a);
  a.pose('up', 400);
  sfx.rustle(1);
  yield* wait(0.3);
  shots.wide(a, d);
  const C = [...Array(16)].map((_, i) => ({
    o: rand(-3.4, 3.4),
    h: rand(0.4, 4),
    w: i * 0.075,
    p: null,
    done: 0,
  }));
  const from = a.chest();
  let n = 0;
  // every flight is thrown
  run(conduct(a, 1.9, ['cast2', 'castW', 'cast', 'up'], 0.42, 0.25));
  yield* tween(1.95, (_, e) => {
    const to = d.chest(),
      m = direction(a.pos, d.pos);
    for (const c of C) {
      const t = (e - c.w) / 0.72;
      if (t < 0 || t > 1.1 || c.done) continue;
      const q = sin(min(1, t) * PI),
        p = from
          .clone()
          .lerp(to, min(1, t))
          .add(vec3(-m.z * c.o * q, c.h * q, m.x * c.o * q));
      if (c.p) {
        const f = 0.4 * sin(e * 34 + c.o * 9),
          v = p.clone().sub(c.p).normalize();
        // body, then two beating wings
        for (let k = 0; k < 3; k++)
          puff(
            p.x - v.x * k * 0.12,
            p.y - v.y * k * 0.12,
            p.z - v.z * k * 0.12,
            0,
            0,
            0,
            0.13,
            0.16,
            PARTICLE.void,
            0,
            0,
          );
        for (const s of [-1, 1])
          for (let k = 1; k < 4; k++)
            puff(
              p.x - v.z * s * k * 0.13,
              p.y + f * k * 0.36,
              p.z + v.x * s * k * 0.13,
              0,
              0,
              0,
              0.09,
              0.13,
              PARTICLE.void,
              0,
              0,
            );
        puff(p.x, p.y + 0.05, p.z, 0, 0, 0, 0.06, 0.07, PARTICLE.shade, 0, 0);
        if (random() < 0.4) puff(p.x, p.y, p.z, 0, 0.3, 0, 0.6, 0.07, PARTICLE.shade, 0);
      }
      c.p = p;
      if (t >= 1) {
        c.done = 1;
        burst(p, 14, PARTICLE.void, 5, { size: 0.15 });
        if (n++ % 3 == 0) hit(a, d, { dmg: 11, pow: 0 });
      }
    }
  });
  impact(0.05, a.K.color);
  blast(d.chest(), 'shade', 1.1);
  hit(a, d, { dmg: 56, pow: 3, fin: 1, vel: [10, 8] });
  yield* wait(0.45);
}
