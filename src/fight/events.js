import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { PI, easeOut, hypot, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { run, sim, tween, wait } from '../core/sim.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { PARTICLE, burst } from '../fx/particles.js';
import { shake } from '../render/screen.js';
import { tag } from '../ui/hud.js';
import { ARENAS, arena, braziers, pillars } from '../world/arenas.js';
import { topple } from '../world/destruction.js';
import { crater } from '../world/floor.js';
import { other } from './bout.js';
import { clampToArena, dash, direction, evade, hit, slip, strike, strikeSpot } from './combat.js';
import { sprint } from './executions.js';
import { thing } from './projectiles.js';
// What can be torn out of the arena, or thrown and called back.

/** Thrown, dodged, forgotten about, and called back. For those who carry something. */
export function* recall(a, d) {
  if (!a.scy) return yield* wreck(a, d);
  const n = direction(d.pos, a.pos);
  yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n, 5.5)), { look: d.pos });
  a.face(d.pos);
  d.face(a.pos);
  a.pose('slamW', 420);
  sfx.charge(0.4);
  yield* tween(0.35, (t) => glow(a.at(a.handR), 0.6 + t * 2, a.c, 0.8));
  a.pose('slam', 2800);
  yield* wait(0.05);
  const o = thing(a.scy.geometry, a.m),
    s = a.at(a.handR),
    m = direction(a.pos, d.pos);
  a.scy.visible = false;
  a.follow('slamW', 0.3);
  // on past them, into the nearest thing that stands
  const t0 = pillars
      .filter((q) => q.up)
      .map((q) => [direction(a.pos, q).dot(m), q])
      .sort((x, y) => y[0] - x[0])[0],
    end =
      t0 && t0[0] > 0.93
        ? vec3(t0[1].x, 1.6, t0[1].z)
        : clampToArena(d.pos.clone().addScaledVector(m, 6), 11.6).setY(0.5);
  end.addScaledVector(direction(end, d.pos), 0.5);
  shots.lock(a, d);
  sfx.whoosh(1.2);
  const spin = (p, q, T, bend, near) => {
    let past = false;
    return tween(T, (t) => {
      o.position.lerpVectors(p, q, t);
      o.position.x += -m.z * sin(t * PI) * bend;
      o.position.z += m.x * sin(t * PI) * bend;
      o.rotation.set(0, Math.atan2(m.x, m.z), 0);
      o.rotateX(t * T * 34);
      glow(o.position, 1.6, a.c, 0.6);
      burst(o.position, 3, PARTICLE[a.c], 1.5, { size: 0.1, life: 0.4 });
      if (!past && hypot(o.position.x - d.pos.x, o.position.z - d.pos.z) < 1.5) {
        past = true;
        near();
      }
    });
  };
  yield* spin(s, end, 0.42, 0, () => slip(d, a, 2));
  shake(0.4);
  sfx.thud(0.9);
  sfx.crumble();
  rubble(end, 16, 5, 5);
  burst(end, 20, PARTICLE.dust, 4, { size: 0.26, life: 1, grav: -1 });
  tag(d, 'Missed');
  // so: hands
  yield* dash(a, strikeSpot(a, d, 1.3), { look: d.pos });
  d.face(a.pos);
  d.pose('guard', 500);
  shots.shoulder(a, d);
  yield* strike(a, d, 'jab', { dmg: 14, pow: 0 });
  yield* strike(a, d, 'cross', { dmg: 18, pow: 1 });
  d.pose('parryL', 2800);
  sfx.parry(0);
  yield* strike(a, d, 'kick', { dmg: 20, pow: 1, rest: 0.05 });
  const k0 = d.pos.clone(),
    k1 = clampToArena(d.pos.clone().addScaledVector(direction(a.pos, d.pos), 2.2));
  d.pose('gut', 600);
  yield* tween(0.18, (t) => d.pos.lerpVectors(k0, k1, easeOut(t)));
  // an open hand
  a.pose('grab', 260);
  sfx.hum(0.4, 90, 700);
  yield* tween(0.38, (t) => {
    o.position.copy(end).add(vec3(rand(-0.05, 0.05), rand(-0.05, 0.05), 0));
    glow(end, 1 + t * 3, a.c, 0.8);
    glow(a.at(a.handR), 1 + t * 1.5, a.c, 0.8);
  });
  shots.beyond(a, d);
  rubble(end, 12, 5, 5);
  if (t0 && t0[0] > 0.93) topple(t0[1], a.pos, 0.7);
  yield* spin(end.clone(), a.at(a.handR), 0.36, 0.5, () => {
    hit(a, d, { dmg: 34, pow: 2, react: ['open'] });
    d.pos.addScaledVector(direction(d.pos, a.pos), 0.7);
  });
  // caught, and the catch becomes the swing
  o.removeFromParent();
  a.scy.visible = true;
  a.pose('slamW', 1800);
  sfx.parry(1);
  burst(a.at(a.handR), 24, PARTICLE.gold, 7, { size: 0.06, life: 0.35 });
  sim.stop = 0.12;
  shake(0.35);
  yield* strike(a, d, 'slam', { dmg: 58, pow: 2, fin: 1, vel: [9, 7], rest: 0.35 });
}

/** The arena is full of things that can be picked up, if one is strong enough or cross enough. */
export function* wreck(a, d) {
  const near = (L) =>
      L.sort((x, y) => hypot(x.x - a.pos.x, x.z - a.pos.z) - hypot(y.x - a.pos.x, y.z - a.pos.z))[0],
    col = a.mass > 1.2 || random() < 0.35 ? near(pillars.filter((q) => q.up)) : null,
    pan = near(braziers.filter((b) => !b.dead));
  if (!col && !pan)
    return yield* strike(a, d, a.K.combo[4], { dmg: 70, pow: 2, fin: 1, vel: [10, 5], rest: 0.3 });
  const src = col || pan,
    foot = vec3(src.x, 0, src.z);
  shots.auto(a, d, 1);
  yield* sprint(a, clampToArena(foot.clone(), 10), 11);
  a.face(foot);
  a.pose('grab', 700);
  sfx.crumble();
  yield* wait(0.22);
  let o;
  if (col) {
    col.up = false;
    col.o.visible = false;
    o = thing(col.V.g, col.o.material);
    rubble(foot, 26, 5, 7, 0.24);
  } else {
    pan.dead = true;
    o = pan.o;
  }
  shake(0.4);
  a.pose('up', 260);
  const h = a.tall * 0.95,
    s = vec3(src.x, col ? -0.75 : 0, src.z);
  yield* tween(
    0.42,
    (t) => {
      o.position.lerpVectors(s, a.pos.clone().setY(h), t);
      if (col) o.rotation.x = -t * PI * 0.5;
    },
    smooth,
  );
  a.face(d.pos);
  d.face(a.pos);
  shots.beyond(a, d);
  yield* wait(0.12);
  a.pose('slam', 1800);
  sfx.whoosh(1.3);
  const p = o.position.clone(),
    dodge = random() < 0.3,
    q = d.pos.clone().setY(0.9);
  if (dodge) run(dash(d, evade(d, a), { look: a.pos }));
  yield* tween(p.distanceTo(q) / 19, (t) => {
    o.position.lerpVectors(p, q, t).y += sin(t * PI) * 0.8;
    o.rotation.x += 9 * sim.dt;
    if (!col) burst(o.position, 4, PARTICLE[ARENAS[arena].flame], 2, { size: 0.18, life: 0.6 });
  });
  const g = q.clone().setY(0.4);
  blast(g, col ? 'white' : ARENAS[arena].flame, 1.4);
  crater(g.x, g.z, 2, 0.35, col ? 0.3 : 1.7, SCORCH[ARENAS[arena].flame]);
  rubble(g, col ? 70 : 24, 8, 8, col ? 0.3 : 0.18);
  burst(g, 60, PARTICLE.dust, 7, { size: 0.36, life: 1.4, grav: -1 });
  if (!col) burst(g, 90, PARTICLE[ARENAS[arena].flame], 8, { size: 0.2, life: 1.1 });
  sfx.boom(1);
  sfx.crumble();
  shake(0.6);
  if (col) o.removeFromParent();
  else o.position.y = -40;
  if (!dodge) {
    hit(a, d, { dmg: 84, pow: 3, fin: 1, c: col ? 'grav' : ARENAS[arena].flame, vel: [12, 6] });
    return yield* wait(0.4);
  }
  // under it and through the dust
  tag(d, 'Missed');
  yield* wait(0.1);
  yield* dash(d, strikeSpot(d, a), { look: a.pos });
  yield* strike(d, a, d.K.combo[0], { dmg: 22, pow: 1 });
  yield* strike(d, a, d.K.combo[4], { dmg: 60, pow: 2, fin: 1, vel: [10, 5], rest: 0.35 });
  other(a).pose('idle', 160);
}
