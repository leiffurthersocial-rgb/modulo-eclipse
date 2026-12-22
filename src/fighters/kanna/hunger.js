import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  clamp,
  easeIn,
  easeOut,
  hash,
  hypot,
  max,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { wisp } from './wake.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';

const boneMat = voxMat(0.15, { rough: 0.7, bev: 0.5, rim: '#35dcc0' });
const bone = (x, y, z) =>
  hash(x, y, z) > 0.82 ? '#8fa39a' : hash(x >> 1, y >> 1, z >> 1) > 0.6 ? '#c8d4c8' : '#b4c4b8';
/** Everyone who was never buried, in one piece. Looks along +Z. */
const skullGeo = (() => {
  const v = new Vox();
  for (let x = -13; x < 13; x++)
    for (let y = -4; y < 20; y++)
      for (let z = -13; z < 13; z++) {
        const q = hypot((x + 0.5) / 13, (y - 7) / 12.5, (z + 0.5) / 13);
        if (q < 1 && q > 0.72) v.set(x, y, z, bone(x, y, z));
      }
  v.box(-8, -7, 4, 7, -3, 11, bone);
  for (const s of [-1, 1])
    for (let x = 2; x < 9; x++)
      for (let y = 3; y < 10; y++)
        for (let z = 6; z < 14; z++) {
          const X = s > 0 ? x : -1 - x;
          if (hypot(x - 5, y - 6) < 3.6) v.set(X, y, z, z < 8 ? '#0a1412' : null);
          if (hypot(x - 5, y - 6) < 1.5 && z == 8) v.set(X, y, z, '#5affdc', 4);
        }
  for (let y = -1; y < 3; y++) v.box(-1, y, 9, 0, y, 13, null);
  for (let x = -7; x < 7; x += 2) v.box(x, -9, 10, x, -7, 11, '#dfe8dc');
  return v.geo(0.15);
})();
const jawGeo = (() => {
  const v = new Vox();
  v.box(-8, -4, -6, -6, 0, 10, bone).box(5, -4, -6, 7, 0, 10, bone).box(-8, -4, 8, 7, -1, 11, bone);
  for (let x = -7; x < 7; x += 2) v.box(x, 0, 10, x, 2, 11, '#dfe8dc');
  return v.geo(0.15);
})();
/** Fingers along +Z, curling down. */
const clawGeo = (() => {
  const v = new Vox();
  v.box(-6, 0, -8, 5, 2, 2, bone).box(-2, 0, -40, 1, 2, -9, bone);
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 14; k++)
      v.box(
        -6 + i * 3,
        Math.round(sin((k / 13) * PI * 0.75) * 4 - k * 0.35),
        2 + k,
        -5 + i * 3,
        Math.round(sin((k / 13) * PI * 0.75) * 4 - k * 0.35) + 1,
        2 + k,
        k % 5 == 4 ? '#6a7c74' : bone,
      );
  return v.geo(0.15);
})();

/** They were forgotten together, so they stayed together. */
export function* theHungryOne(a, d) {
  yield* summon(a, 'The Hungry One', {
    pose: 'float',
    step: () => random() < 0.6 && wisp(vec3(rand(-7, 7), 0.3, rand(-7, 7)), 0.8),
  });
  const c = clampToArena(d.pos.clone().setY(0), 2.5),
    skull = thing(skullGeo, boneMat),
    jaw = thing(jawGeo, boneMat),
    C = [-1, 1].map((s) => Object.assign(thing(clawGeo, boneMat), { s })),
    BIG = 1.7,
    home = vec3(c.x, 6.4, -8.5),
    at = home.clone().setY(-6),
    place = (gape = 0, nod = 0) => {
      skull.position.copy(at);
      skull.rotation.set(nod, atan2(c.x - at.x, c.z - at.z), sin(sim.time * 1.3) * 0.06);
      jaw.position.copy(at);
      jaw.position.y -= BIG + gape * 1.9;
      jaw.rotation.set(nod + gape * 0.35, skull.rotation.y, skull.rotation.z);
      if (random() < 0.7) wisp(at.clone().add(vec3(rand(-2, 2), rand(-1, 3), rand(1, 2))), 1.1);
    };
  skull.scale.setScalar(BIG);
  jaw.scale.setScalar(BIG);
  C.forEach((o) => o.scale.setScalar(1.25));
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().add(vec3(5.5, 0, 1)), 10));
  a.face(c);
  d.pose('guard', 200);
  shots.giant(c.clone().setZ(c.z - 2), 5.4, 0.15);
  sfx.drone();
  sfx.roar();
  C.forEach((o) => {
    o.rotation.order = 'YXZ';
    o.position.set(c.x + o.s * 4.6, -4, -5.4);
  });
  yield* tween(1.4, (t) => {
    at.lerpVectors(home.clone().setY(-8), home, easeOut(t));
    place(t * 0.4);
    C.forEach((o) => {
      o.position.y = -4 + 4.8 * easeOut(clamp(t * 1.6 - 0.4));
      o.rotation.y = -o.s * 0.2;
    });
    screen.trauma = max(screen.trauma, 0.22);
    if (random() < 0.5) rubble(vec3(c.x + rand(-6, 6), 0.1, -6), 3, 3, 6);
  });
  // one hand misses, and the other does not
  for (const [i, o] of C.entries()) {
    const p = o.position.clone(),
      up = vec3(c.x + o.s * 2.4, 6.4, c.z - 3.4),
      q = i ? d.pos.clone().add(vec3(0, 1.4, -1.2)) : c.clone().add(vec3(0, 0.5, -1));
    a.pose(i ? 'slamW' : 'castW', 260);
    yield* tween(
      0.42,
      (t) => {
        o.position.lerpVectors(p, up, t);
        o.rotation.x = -0.6 * t;
        place(0.4);
      },
      smooth,
    );
    a.pose('slam', 1600);
    sfx.whoosh(1.4);
    if (!i) run(dash(d, c.clone().add(vec3(2.6, 0, 1.8)), { look: home }));
    yield* tween(
      0.15,
      (t) => {
        o.position.lerpVectors(up, q, t);
        o.rotation.x = -0.6 + 0.8 * t;
        place(0.4);
      },
      easeIn,
    );
    shake(0.7);
    sfx.boom(1);
    wave(q, 0.7, 15);
    if (!i) {
      crater(q.x, q.z, 2.2, 0.5, 0.5, SCORCH.ghost);
      rubble(q, 26, 6, 8);
      yield* tween(0.3, () => place(0.4));
      d.vis(true);
    } else hit(a, d, { dmg: 40, pow: 2, react: ['bear'] });
  }
  // up to where it can see them properly
  const o = C[1],
    p = o.position.clone(),
    e = vec3(c.x, 5, -3.6);
  d.air = true;
  sfx.charge(0.9);
  shots.giant(vec3(c.x, 1, -4), 4.4, -0.45);
  yield* tween(1.05, (t) => {
    o.position.lerpVectors(p, e, smooth(t));
    o.rotation.x = 0.2;
    d.pos.copy(o.position).add(vec3(0, -1.5, 1.2));
    d.pose('bear', 200);
    d.shakeT = 0.05;
    d.face(home);
    place(0.4 + t * 0.6, t * 0.1);
    d.shed(1, PARTICLE.ghost, 0.5, 1.5, 0.8);
  });
  hit(a, d, { dmg: 26, pow: 1, react: ['open'] });
  sfx.heart(1);
  yield* tween(0.35, () => place(1, 0.1));
  // shut
  const h = at.clone(),
    b = d.pos.clone().add(vec3(0, 1, -0.7));
  a.pose('slam', 2000);
  yield* tween(
    0.13,
    (t) => {
      at.lerpVectors(h, b, t);
      place(1 - t, 0.1);
    },
    easeIn,
  );
  d.vis(false);
  sfx.thud(1.4);
  impact(0.1, a.K.color);
  shake(0.8);
  uniforms.uDark.value = 0.6;
  yield* tween(0.55, () => {
    place(0, 0.1);
    glow(at.clone().add(vec3(0, 0.6, 1)), 3, 'ghost', 0.6);
  });
  uniforms.uDark.value = 0;
  d.vis(true);
  d.pos.set(b.x, 0, b.z + 2.5);
  clampToArena(d.pos, 8);
  ruin(a, d, d.pos.clone(), 158, { frame: '#d8fff4', r: 4 });
  launch(d, rand(-3, 3), 9, 9);
  // nobody left to remember them, again
  const all = [skull, jaw, ...C],
    size = all.map((q) => q.scale.x);
  yield* tween(0.8, (t) => {
    all.forEach((q, i) => {
      q.scale.setScalar(size[i] * (1 - t * t));
      if (random() < 0.7) wisp(q.position.clone().add(vec3(rand(-2, 2), rand(-1, 3), rand(-2, 2))), 1.2);
    });
  });
  all.forEach((q) => q.removeFromParent());
  yield* wait(0.2);
}
