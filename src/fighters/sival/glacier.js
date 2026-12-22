import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, lerp, max, min, rand, sin, smooth, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { parts } from '../../fight/Fighter.js';
import { clampToArena, hit, slip } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { javelinGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { SPIKES, spike } from '../../fx/spikes.js';
import { impact, screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { call } from '../../ui/hud.js';
import { topple } from '../../world/destruction.js';
import { crater, wave } from '../../world/floor.js';
import { pillars } from '../../world/arenas.js';
// A sword the size of a tower, and the long moment before it lands
const blade = (a, s) => {
  const o = thing(parts.ice.wpn, a.m);
  o.scale.setScalar(s);
  o.rotation.x = PI / 2;
  return o;
};
const shatter = (o, n) => {
  const s = o.scale.x;
  for (let i = 0; i < n; i++)
    burst(o.position.clone().setY(max(0.2, o.position.y - rand(1.85) * s)), 12, PARTICLE.ice, 3 + s, {
      size: 0.08 + s * 0.02,
      life: 1.1,
      grav: -9,
      r: 0.1 * s,
    });
  o.removeFromParent();
};

export function* glacierSword(a, d) {
  yield* summon(a, 'The Glacier Draws Its Sword', {
    pose: 'up1',
    time: 1.1,
    step: (t) => glow(a.at(a.handR), 1 + t * 4, 'ice', 0.6),
  });
  shots.wide(a, d);
  sfx.glass(0.7);
  const L = [];
  d.pose('guard', 200);
  // the escort comes first
  for (let i = 0; i < 9; i++) {
    const g = i * 2.4,
      r = i < 7 ? 2.6 : 0.6,
      o = blade(a, 1.5),
      x = d.pos.x + cos(g) * r,
      z = d.pos.z + sin(g) * r;
    o.rotation.y = g;
    L.push(o);
    run(
      (function* () {
        yield* tween(0.2, (t) => o.position.set(x, 14 - 12 * t, z), easeIn);
        crater(x, z, 1, 0.12, 1.4, SCORCH.ice);
        rubble(vec3(x, 0, z), 6, 3, 6);
        burst(vec3(x, 0.2, z), 24, PARTICLE.snow, 5, { size: 0.12 });
        spike('ice', vec3(x + 0.3, 0, z), rand(0.5, 1), { a: g, tilt: 0.5, life: 3 });
        sfx.glass(0.5);
        shake(0.2);
        if (i >= 7) hit(a, d, { dmg: 22, pow: 1 });
      })(),
    );
    yield* wait(0.11);
  }
  yield* wait(0.25);
  const p = clampToArena(d.pos.clone(), 7),
    s = 7,
    big = blade(a, s);
  big.position.set(p.x, 46, p.z);
  shots.giant(p, 6.5, -0.3);
  a.pose('up1', 200);
  sound.music = 0.15;
  d.pose('bear', 90);
  sfx.drone();
  const r0 = ring(p, 5, 'ice', 1.2);
  if (r0) r0.renderOrder = 3;
  yield* tween(1.15, (t) => {
    // its shadow, then its cold, then the thing itself
    big.position.y = lerp(46, 21, smooth(t));
    big.rotation.y = 0.5 - t * 0.5;
    crater(p.x, p.z, 0.6 + t * 2, 0.01, 1.3, SCORCH.ice);
    for (let i = 0; i < 8; i++)
      puff(p.x + rand(-3, 3), rand(4, 11), p.z + rand(-3, 3), 0, -9, 0, 0.7, 0.08, PARTICLE.snow, 0, 0);
    uniforms.uDark.value = t * 0.35;
    screen.trauma = max(screen.trauma, t * 0.25);
  });
  a.pose('slam', 1500);
  sfx.whoosh(1);
  yield* tween(0.16, (t) => (big.position.y = lerp(21, 10.6, t)), easeIn);
  sound.music = 1;
  uniforms.uDark.value = 0;
  screen.split = 0.8;
  run(tween(0.5, (t) => (screen.split = 0.8 * (1 - t))));
  sim.slowTo = 0.35;
  sfx.glass(1);
  hit(a, d, { dmg: 52, pow: 3, quiet: 1 });
  impact(0.1, '#dffffa');
  crater(p.x, p.z, 4, 0.6, 1.7, SCORCH.ice);
  wave(p, 1.1, 15);
  rubble(p, 90, 9, 12);
  sfx.boom(1.5);
  for (const q of pillars.filter((q) => q.up).slice(0, 2)) topple(q, p, 0.8);
  for (let i = 0; i < 22; i++) {
    const g = i * 2.4,
      r = 1.2 + i * 0.16;
    spike('ice', vec3(p.x + cos(g) * r, 0, p.z + sin(g) * r), rand(1.2, 2.3), { a: g, tilt: 0.6, life: 1.5 });
  }
  d.pose('down', 400);
  yield* wait(0.3);
  sim.slowTo = 1;
  // it stands there a moment; then she closes her hand
  a.pose('win', 200);
  yield* tween(0.75, (t, e) => {
    big.position.x = p.x + sin(e * 60) * 0.03 * t;
    glow(vec3(p.x, 3, p.z), 4 + t * 5, 'ice', 0.6);
    screen.trauma = max(screen.trauma, t * 0.3);
  });
  shatter(big, 40);
  L.forEach((o) => shatter(o, 3));
  for (const q of SPIKES.ice.L) q.life = min(q.life, q.t + rand(0.2));
  shots.fall(a, d);
  sfx.glass(1);
  ruin(a, d, p, 180, { frame: '#dffffa' });
  launch(d, 6, 9, 3);
  yield* wait(0.6);
  a.pose('idle', 150);
  yield* wait(0.3);
}

/** Lances of ice out of a clear sky. */
export function* hail(a, d) {
  call('Clear Sky, Falling Knives', a);
  a.pose('up1', 400);
  sfx.glass(0.4);
  const P = [...Array(9)].map((_, i) => {
    const o = thing(javelinGeo, projectileMaterial.ice);
    o.scale.setScalar(0.01);
    o.position.set(d.pos.x + rand(-3, 3), rand(5, 7), d.pos.z + rand(-3, 3));
    o.i = i;
    return o;
  });
  shots.sky(a, d);
  yield* tween(0.6, (t) => {
    for (const o of P) {
      o.scale.setScalar(max(0.01, min(1, t * 2 - o.i * 0.1)) * 0.8);
      o.lookAt(d.chest());
      glow(o.position, 0.9, 'ice', 0.5);
    }
  });
  a.pose('slam', 1500);
  for (const o of P) {
    const last = o.i == 8,
      from = o.position.clone(),
      miss = !last && o.i % 3 == 1,
      to = miss ? d.pos.clone().add(vec3(rand(-1.6, 1.6), 0, rand(-1.6, 1.6))) : d.chest();
    if (miss) slip(d, a, o.i);
    a.pose(last ? 'slam' : o.i % 2 ? 'cast' : 'cast2', 1600);
    if (last) {
      sim.slowTo = 0.4;
      o.scale.setScalar(1.7);
      yield* wait(0.1);
      sim.slowTo = 1;
    }
    o.lookAt(to);
    yield* tween(0.09, (t) => {
      o.position.lerpVectors(from, to, t);
      puff(o.position.x, o.position.y, o.position.z, 0, 0.4, 0, 0.5, 0.14, PARTICLE.snow, 0);
    });
    o.removeFromParent();
    blast(to.setY(max(0.2, to.y)), 'ice', last ? 1.3 : 0.4);
    sfx.glass(0.5);
    if (last) hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [6, 9] });
    else if (!miss) hit(a, d, { dmg: 9, pow: 0 });
  }
  yield* wait(0.45);
}
