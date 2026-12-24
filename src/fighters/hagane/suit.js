import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { clamp, cos, easeOut, floor, hash, hypot, max, rand, sin, smooth, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, parried } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { rubble } from '../../fx/debris.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { filings } from '../../world/floor.js';

const plateMat = voxMat(0.07, { rough: 0.35, metal: 0.6, bev: 0.5, rim: '#ff9a70' });
const lacquer = (x, y, z) => (y % 4 == 0 ? '#c8ccd8' : hash(x, y, z) > 0.86 ? '#3a3e4a' : '#20222c');
/** One piece of it: slightly curved, the inside to -Z. */
const plateGeo = (() => {
  const v = new Vox();
  for (let x = -8; x < 8; x++)
    for (let y = -7; y < 7; y++) {
      const z = 2 - floor((x + 0.5) ** 2 / 22);
      v.box(x, y, z, x, y, z + 1, lacquer);
      if (y == 6 || y == -7) v.set(x, y, z + 2, '#ff5a30', 1.2);
      if (x == -8 || x == 7 || y == 0) v.set(x, y, z + 2, '#8a8e9e');
    }
  return v.geo(0.07);
})();

/** The helmet closes last. */
const helmGeo = (() => {
  const v = new Vox();
  for (let x = -7; x < 7; x++)
    for (let y = -3; y < 8; y++)
      for (let z = -7; z < 7; z++) {
        const q = hypot((x + 0.5) / 7, y / 8, (z + 0.5) / 7);
        // open at the front, so that somebody looks out
        if (q < 1 && q > 0.8 && !(z > 1 && y < 3))
          v.set(x, y, z, y == 3 ? '#ff5a30' : lacquer(x, y, z), y == 3 ? 1.2 : 0);
      }
  for (const s of [-1, 1])
    for (let i = 0; i < 15; i++) {
      const x = 3 + Math.round(sin(i / 7) * 6),
        X = s > 0 ? x : -2 - x;
      v.box(X, 6 + i, 3, X + 1, 7 + i, 4, i > 11 ? '#ffd0a0' : '#c8ccd8', i > 11 ? 1.4 : 0);
    }
  return v.geo(0.07);
})();

/** An empty armour is only looking for someone. */
export function* yourSize(a, d) {
  yield* summon(a, 'A Suit in Your Size', {
    pose: 'cast',
    step: () => filings(a.pos, 3, 5, 1, 'metal', 0.3),
  });
  const c = clampToArena(d.pos.clone().setY(0), 4),
    row = (i, t) => vec3(c.x - 7.7 + i * 1.4, 0.9 + max(0, sin(t * 3 - i * 0.5)) * 0.6, c.z - 2.6),
    N = 12,
    P = [...Array(N)].map((_, i) => {
      const o = thing(i == 11 ? helmGeo : plateGeo, plateMat);
      o.s = i == 11 ? 1.6 : 1.12 + hash(i) * 0.12;
      return o;
    }),
    part = ['rk', 'lk', 'ra', 'la', 're', 'le', 'rl', 'll', 'tor', 'tor', 'tor', 'hd'],
    from = vec3(),
    at = vec3(),
    on = P.map(() => 0);
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 5.5), 10));
  a.face(c);
  shots.giant(c, 3.6, 0.5);
  let e = 0;
  const worn = (tight = 1) =>
    P.forEach((o, i) => {
      if (!on[i]) return;
      d.at(d.b[part[i]], at);
      const chest = i > 7 && i < 11,
        helm = i == 11,
        g = helm ? d.yaw : chest ? d.yaw + (i - 9) * 1.7 : d.yaw + (i % 2 ? -0.5 : 0.5),
        r = helm ? 0 : (chest ? 0.42 : 0.2) * tight;
      if (chest) at.y += 0.3;
      if (helm) at.y += 0.24;
      o.position.set(at.x + sin(g) * r, at.y, at.z + cos(g) * r);
      o.rotation.set(0, g, 0);
      o.scale.setScalar(o.s * (helm ? 0.56 : chest ? 0.55 : 0.35) * (0.7 + 0.3 * tight));
    });
  sfx.hum(1, 70, 380);
  yield* tween(0.8, (t) => {
    e += sim.dt;
    P.forEach((o, i) => {
      // out of the floor in a row, like something on display
      o.position.copy(row(i, e)).y -= (1 - easeOut(clamp(t * 2 - i * 0.07))) * 3;
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(o.s);
    });
    d.pose('guard', 200);
  });
  // they get the first few off again. Not the rest
  const lost = d.pos.clone();
  shots.flurry(d);
  for (let i = 0; i < N; i++) {
    const o = P[i];
    from.copy(o.position);
    a.pose(i % 2 ? 'cast' : 'castW', 1600);
    yield* tween(0.13 - i * 0.004, (t) => {
      e += sim.dt;
      for (let k = i + 1; k < N; k++) {
        P[k].position.copy(row(k, e));
      }
      d.at(d.b[part[i]], at);
      o.position.lerpVectors(from, at, t * t);
      d.pos.copy(lost);
      worn();
    });
    if (i == 1) {
      // thrown off
      d.pose('open', 2600);
      o.visible = false;
      rubble(o.position, 5, 5, 5, 0.14);
      parried(d, a, 0);
      yield* wait(0.12);
      o.visible = true;
    }
    on[i] = 1;
    sfx.parry(0);
    burst(at, 12, PARTICLE.gold, 6, { size: 0.05, life: 0.4, grav: -12 });
    if (i % 2) hit(a, d, { dmg: 10, pow: 1, react: ['hit', 'gut', 'hang', 'open'] });
  }
  // it fits. It keeps getting smaller
  d.air = true;
  shots.close(d, 0.5, 6.6);
  sfx.charge(0.9);
  a.pose('grab', 200);
  yield* tween(1, (t) => {
    d.pos.copy(c).y = smooth(t) * 1.4;
    d.pose('seal', 200);
    d.shakeT = 0.05;
    worn(1 - t * 0.5);
    filings(c, 4, 6, 1, 'metal', 0.2);
    glow(d.chest(), 1 + t * 3, 'metal', 0.6);
  });
  hit(a, d, { dmg: 26, pow: 2, react: ['seal'] });
  worn(0.5);
  yield* wait(0.15);
  // open hand
  shots.giant(c, 4, -0.4);
  a.pose('win', 2000);
  sfx.bell(1.4, 90);
  const go = P.map((_, i) => vec3(cos(i * 2.4) * 11, rand(2, 9), sin(i * 2.4) * 11)),
    p0 = P.map((o) => o.position.clone());
  for (let i = 0; i < 12; i++)
    spike('iron', vec3(c.x + cos(i * 0.52) * 1.3, 0, c.z + sin(i * 0.52) * 1.3), rand(0.8, 1.6), {
      a: i * 0.52,
      tilt: 0.6,
      life: 1.6,
    });
  ruin(a, d, c, 168, { frame: '#f4f8ff', r: 4 });
  launch(d, rand(-6, 6), 11, -5);
  yield* tween(0.6, (t) =>
    P.forEach((o, i) => {
      o.position.copy(p0[i]).addScaledVector(go[i], t);
      o.rotation.x += 0.3;
      o.scale.setScalar(o.s * (1 - t));
    }),
  );
  P.forEach((o) => o.removeFromParent());
  yield* wait(0.4);
}
