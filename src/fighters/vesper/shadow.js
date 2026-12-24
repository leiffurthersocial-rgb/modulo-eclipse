import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { Fighter } from '../../fight/Fighter.js';
import { ghosts } from '../../fight/bout.js';
import { clampToArena, direction, hit, parried, slash, strike } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { eyes } from './hands.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { well } from '../../fx/decals.js';
import { PARTICLE, burst } from '../../fx/particles.js';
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

/** A row of their shadows stands like corn between them. She has done this every night, and knows where it ends. */
export function* gleaning(a, d) {
  call('Gleaning', a);
  const n = direction(d.pos, a.pos),
    N = 5,
    end = d.pos.clone().setY(0),
    // The first one is close to her, the last one is them
    at = (i) => clampToArena(end.clone().addScaledVector(n, (N - i) * 1.35));
  shots.border(a, d, 7);
  a.pose('slW', 300);
  d.pose('guard', 300);
  sfx.sink();
  for (let i = 0; i < N; i++) {
    const q = d.root.position.clone();
    d.root.position.copy(at(i));
    afterimage(d, 1.4 + i * 0.35, 'shade');
    d.root.position.copy(q);
    well(at(i), 1.1, 1.6);
    burst(at(i).setY(0.1), 14, PARTICLE.void, 2.2, { size: 0.2, grav: 3, life: 0.8 });
    yield* wait(0.07);
  }
  yield* wait(0.18);
  // one step, one cut. What is done to the shadow is felt
  for (let i = 0; i < N; i++) {
    const from = a.pos.clone(),
      to = at(i).addScaledVector(n, 0.4);
    a.face(d.pos);
    a.pose(i % 2 ? 'sl2' : 'sl', 3000);
    sfx.whoosh(0.7);
    yield* tween(0.1, (t) => a.pos.lerpVectors(from, to, t), easeOut);
    slash(a, [i % 2 ? PI - 0.2 : 0.2, 0], 2.5, at(i).setY(1.2));
    sfx.slice();
    burst(at(i).setY(1.1), 34, PARTICLE.void, 6, { size: 0.2, life: 0.7 });
    burst(at(i).setY(1.1), 12, PARTICLE.shade, 5, { size: 0.12, life: 0.6 });
    hit(a, d, { dmg: 9 + i, pow: 0, react: ['hit', 'gut', 'hit2', 'crouch', 'open'], stop: 0.04 });
    d.pos.copy(end);
    yield* wait(0.09);
  }
  // and the last ear of it
  a.pose('slW', 700);
  d.pose('winded', 400);
  sfx.charge(0.2);
  yield* wait(0.24);
  const from = a.pos.clone(),
    past = clampToArena(end.clone().addScaledVector(n, -2.2));
  a.pose('sl', 3400);
  yield* tween(0.08, (t) => a.pos.lerpVectors(from, past, t));
  slash(a, [0.15, 0], 3.4, d.chest());
  impact(0.05, a.K.color);
  blast(d.chest(), 'shade', 1);
  hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [7, 9] });
  yield* wait(0.45);
}
