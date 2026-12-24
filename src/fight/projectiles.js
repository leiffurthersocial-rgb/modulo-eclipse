import { run, sim, tween } from '../core/sim.js';
import { afterimage } from '../fx/afterimage.js';
import { tag } from '../ui/hud.js';
import { LIGHT, SCORCH } from '../fx/elements.js';
import { PARTICLE, puff } from '../fx/particles.js';
import { PI, abs, cos, floor, hash, hypot, max, min, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
import { blast } from '../fx/blast.js';
import { crater } from '../world/floor.js';
import { glow } from '../fx/halos.js';
import { clampToArena, hit } from './combat.js';
import { rubble } from '../fx/debris.js';
import { scene } from '../render/renderer.js';
import { sfx } from '../audio/sfx.js';
import { shake } from '../render/screen.js';
import { tmp } from '../core/scratch.js';

export const thing = (g, m) => {
  const o = mesh(g, m);
  scene.add(o);
  props.push(o);
  return o;
};

export const props = [];
const orbVox = new Vox();

for (let x = -5; x < 5; x++)
  for (let y = -5; y < 5; y++)
    for (let z = -5; z < 5; z++)
      if (hypot(x + 0.5, y + 0.5, z + 0.5) < 4.9)
        orbVox.set(x, y, z, hash(x, y, z) > 0.55 ? '#fff' : '#bbb', 0.22);

export const orbGeo = orbVox.geo(0.07);
const javelinVox = new Vox();

for (let z = -22; z < 22; z++) {
  const w = z > 8 ? floor((22 - z) / 4) + 1 : 1;
  for (let x = -w; x < w; x++)
    for (let y = -w; y < w; y++)
      if (abs(x + 0.5) + abs(y + 0.5) <= w + 0.6)
        javelinVox.set(
          x,
          y,
          z,
          abs(x + 0.5) + abs(y + 0.5) < 1.5 ? '#bfefff' : hash(x, y, z) > 0.5 ? '#1d7fe0' : '#3fb0ff',
          0.7,
        );
}

export const javelinGeo = javelinVox.geo(0.05);

const fxMat = (c, g) => {
  const m = voxMat(0.07, { glow: g, bev: 0 });
  m.u.uTint.value.setRGB(0, 0, 0);
  m.u.uFlash.value.setRGB(...LIGHT[c]).multiplyScalar(g * 0.6);
  return m;
};

export const projectileMaterial = Object.fromEntries(
  Object.values(ROSTER).map((f) => [f.id, fxMat(f.id, f.projectile.glow)]),
);

/** Out of the way of something flying: a slip, a duck, a hop or a step, whatever is quickest. */
function* sidestep(d, dir) {
  const s = random() < 0.5 ? 1 : -1,
    how = random(),
    hop = how < 0.3 && !d.K.heavy,
    slip = how > 0.6,
    p = d.pos.clone(),
    q = clampToArena(
      p.clone().add(vec3(-dir.z * s, 0, dir.x * s).multiplyScalar(slip ? 0.75 : hop ? 0.5 : 1.7)),
    );
  afterimage(d, 0.35);
  d.pose(hop ? 'tuck' : slip ? (random() < 0.4 ? 'duck' : s > 0 ? 'leanL' : 'leanR') : 'dash', 1700);
  sfx.whoosh(0.4);
  yield* tween(hop ? 0.42 : 0.26, (t) => {
    if (d.free || d.hp <= 0) return;
    d.pos.x = p.x + (q.x - p.x) * smooth(t);
    d.pos.z = p.z + (q.z - p.z) * smooth(t);
    if (hop) d.pos.y = sin(t * PI) * 1.7;
  });
  if (d.free || d.hp <= 0) return;
  if (hop) d.pos.y = 0;
  d.pose('guard', 420);
}

export function* shot(a, d, from, o = {}) {
  // o.dodge is the chance that they get out of its way. Returns true if they did.
  // a projectile; o.miss sends it past, o.skin gives it someone else's look, o.then replaces the hit
  const K = (o.skin || a).K,
    s = o.s || 1,
    obj = thing(PROJECTILE_SHAPE[K.projectile.shape], projectileMaterial[K.id]);
  obj.scale.setScalar(K.projectile.size * s);
  obj.castShadow = false;
  const p = from.clone(),
    t = o.to || d.chest();
  if (o.miss) t.add(vec3(rand(-1.4, 1.4), rand(-0.8, 0.2), rand(-1.4, 1.4)));
  const dir = t.clone().sub(p),
    L = dir.length();
  dir.normalize();
  const sp = o.sp || K.projectile.speed;
  sfx.shot(K.id);
  let q = 0;
  let end = o.miss ? L + 7 : L,
    gone = false,
    asked = false;
  const side = vec3(-dir.z, 0, dir.x).multiplyScalar(o.curve || 0);
  while (q < end) {
    const dt = yield;
    q += sp * dt;
    if (o.dodge && !asked && !o.miss && (L - q) / sp < 0.17) {
      asked = true;
      // One movement is good for everything that arrives during it
      const still = sim.time - (d.slipped ?? -9) < 0.3;
      if (still || (random() < o.dodge && !d.free && !d.air && !d.blocking && d.hp > 0 && d.stun < 100)) {
        gone = true;
        end = L + 8;
        if (!still) {
          d.slipped = sim.time;
          tag(d, 'Dodged');
          run(sidestep(d, dir));
        }
      }
    }
    obj.position
      .copy(p)
      .addScaledVector(dir, q)
      .addScaledVector(side, sin(min(1, q / L) * PI));
    obj.lookAt(tmp.copy(obj.position).add(dir));
    if (K.projectile.spins) obj.rotateZ(q * 2.2);
    const e = obj.position;
    for (let i = 0; i < 4; i++)
      puff(
        e.x + rand(-0.15, 0.15) * s,
        e.y + rand(-0.15, 0.15) * s,
        e.z + rand(-0.15, 0.15) * s,
        -dir.x * 2,
        rand(-0.4, 0.8),
        -dir.z * 2,
        rand(0.25, 0.6),
        0.13 * s,
        K.smoky && i % 2 ? PARTICLE.void : PARTICLE[K.id],
        1,
      );
    glow(e, 1.7 * s, K.id, 0.7);
    if (e.y < 0.1) break;
  }
  scene.remove(obj);
  if (o.then) return o.then(obj.position);
  if (o.miss || gone) {
    const e = obj.position;
    if (hypot(e.x, e.z) < 12) {
      blast(e.clone().setY(max(0.1, e.y)), K.id, 0.6);
      if (e.y < 1) {
        crater(e.x, e.z, 0.9, 0.14, 1, SCORCH[K.id]);
        rubble(e, 8);
      }
      sfx.boom(0.4);
      shake(0.15);
    }
    return gone;
  } else {
    blast(obj.position, K.id, 0.55 * s);
    hit(a, d, { dmg: 26, pow: 1, c: K.id, ...o.hit });
  }
}

const crescent = (() => {
  const v = new Vox();
  for (let i = 0; i < 40; i++) {
    const a = (i / 39 - 0.5) * 2.5;
    for (let r = 11 - cos(a * 1.2) * 2.6; r < 12; r += 0.7)
      v.set(floor(cos(a) * r) - 9, floor(sin(a) * r), 0, '#fff', 0.4).set(
        floor(cos(a) * r) - 9,
        floor(sin(a) * r),
        -1,
        '#fff',
        0.4,
      );
  }
  const g = v.geo(0.075);
  g.rotateY(-PI / 2);
  return g;
})();

// A bare sword blade, point first
export const bladeGeo = (() => {
  const v = new Vox();
  for (let z = -10; z < 26; z++) {
    const w = z < -6 ? 1 : z > 20 ? (26 - z) / 2.4 : 2.4;
    for (let x = -3; x < 3; x++)
      if (abs(x + 0.5) < w) v.set(x, 0, z, abs(x + 0.5) > w - 1 ? '#fff' : '#889', 0.35);
  }
  v.box(-3, -1, -6, 2, 1, -6, '#99a');
  return v.geo(0.05);
})();

// The hand of a clock, with the hollow moon near its tip
const hand = (() => {
  const v = new Vox();
  for (let z = -16; z < 22; z++)
    for (let x = -5; x < 5; x++) {
      const m = hypot(x + 0.5, z - 9.5);
      if (m < 4.8 ? hypot(x + 0.5, z - 10.3) > 2.9 : abs(x + 0.5) < (z > 13 ? (22 - z) / 4 : 1))
        v.box(x, -1, z, x, 0, z, '#fff', 0.5);
    }
  return v.geo(0.05);
})();

// A sewing needle as long as an arm, thread still in it
const needle = (() => {
  const v = new Vox();
  v.box(-1, -1, -8, 0, 0, 14, '#fff', 0.35).box(-1, -1, 15, -1, -1, 19, '#fff', 0.6);
  v.box(-2, -1, -14, -2, 0, -9, '#fff', 0.5)
    .box(1, -1, -14, 1, 0, -9, '#fff', 0.5)
    .box(-2, -1, -15, 1, 0, -15, '#fff', 0.5);
  return v.geo(0.045);
})();

// What prisoners are tied to
const weight = (() => {
  const v = new Vox();
  for (let x = -5; x < 5; x++)
    for (let y = -5; y < 5; y++)
      for (let z = -5; z < 5; z++) {
        const m = [x, y, z].filter((q) => q == -5 || q == 4).length;
        if (!m || m == 3) continue;
        const mark = m == 1 && [x, y, z].filter((q) => abs(q + 0.5) < 1).length;
        v.set(x, y, z, m == 2 ? '#aab' : mark ? '#fff' : '#223', mark ? 1.1 : 0);
      }
  return v.geo(0.06);
})();

// Somebody's forearm, on loan
const bone = (() => {
  const v = new Vox();
  for (let z = -9; z < 9; z++) {
    const e = abs(z + 0.5) > 6;
    for (let x = -3; x < 3; x++)
      for (let y = -2; y < 2; y++) {
        if (e ? abs(abs(x + 0.5) - 1.5) + abs(y + 0.5) > 2.2 : abs(x + 0.5) > 1.6 || abs(y + 0.5) > 1)
          continue;
        v.set(x, y, z, hash(x, y, z) > 0.7 ? '#c8bb98' : '#efe6cc', e ? 0.35 : 0.2);
      }
  }
  return v.geo(0.06);
})();

// Eight points, two sizes
const star = (() => {
  const v = new Vox();
  for (let x = -7; x < 7; x++)
    for (let y = -7; y < 7; y++) {
      const X = abs(x + 0.5),
        Y = abs(y + 0.5);
      if (X * Y > 3.4 && !(abs(X - Y) < 1 && X < 4)) continue;
      v.box(x, y, -1, x, y, 0, X + Y < 4 ? '#fff' : '#fc9', X + Y < 4 ? 1.4 : 0.6);
    }
  return v.geo(0.05);
})();

// Wings half raised
export const crowGeo = (() => {
  const v = new Vox(),
    B = '#17151d';
  v.box(-1, -1, -4, 0, 1, 3, B).box(-1, 0, 4, 0, 2, 6, B).box(-1, 1, 7, 0, 1, 8, '#ffb030', 0.8);
  v.set(-2, 2, 5, '#ffb030', 5).set(1, 2, 5, '#ffb030', 5);
  v.box(-2, 0, -7, 1, 0, -5, B);
  for (let x = 1; x < 9; x++)
    for (const s of [x, -1 - x])
      v.box(
        s,
        floor(x * 0.55),
        -3 + (x >> 2),
        s,
        floor(x * 0.55),
        3 - (x >> 1) + (x % 2),
        x > 6 ? '#2c2838' : B,
      );
  return v.geo(0.05);
})();

export const PROJECTILE_SHAPE = {
  bone,
  star,
  crow: crowGeo,
  weight,
  orb: orbGeo,
  javelin: javelinGeo,
  crescent,
  blade: bladeGeo,
  hand,
  needle,
};
