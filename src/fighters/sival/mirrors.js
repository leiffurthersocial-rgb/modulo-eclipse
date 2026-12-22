import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, clamp, cos, easeIn, easeOut, rand, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit, parried } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { crackIce } from './coffin.js';
import { afterimage } from '../../fx/afterimage.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

const glassMat = voxMat(0.1, { rough: 0.08, metal: 0.4, bev: 0.3, rim: '#8ff6ff' });
const mirrorGeo = (() => {
  const v = new Vox();
  for (let x = -9; x < 9; x++)
    for (let y = 0; y < 34; y++) {
      const e = x == -9 || x == 8 || y == 0 || y > 32 - abs(x + 0.5) * 0.7;
      if (y > 34 - abs(x + 0.5) * 0.7) continue;
      const s = (x + y * 2 + 90) % 23;
      v.set(x, y, 0, ...(e ? ['#dffcff', 1.4] : s < 3 ? ['#c8f4ff', 0.5] : ['#3f7f96', 0.05]));
      v.set(x, y, -1, '#22485a');
    }
  return v.geo(0.1);
})();

/** Nine reflections. Eight of them are only being polite. */
export function* coldMirrors(a, d) {
  yield* summon(a, 'Nine Cold Mirrors', {
    pose: 'seal',
    step: () => burst(a.pos, 2, PARTICLE.snow, 4, { size: 0.12, life: 1 }),
  });
  const c = clampToArena(d.pos.clone().setY(0), 3.5),
    N = 9,
    seat = (i, r = 4.8) => vec3(c.x + cos((i / N) * PI * 2) * r, 0, c.z + sin((i / N) * PI * 2) * r),
    M = [...Array(N)].map((_, i) => {
      const o = thing(mirrorGeo, glassMat);
      o.position.copy(seat(i)).setY(-4);
      o.lookAt(c.x, -4, c.z);
      return o;
    });
  d.pos.copy(c);
  d.pose('guard', 300);
  shots.giant(c, 4.5, 0.4);
  let up = 0;
  // The ones nearest the camera stay low, or there is nothing else to see
  const low = (o) => (o.position.z - c.z > 3 ? 2.6 : 0);
  yield* tween(0.95, (t) => {
    M.forEach((o, i) => {
      const k = clamp(t * 2 - i * 0.11);
      o.position.y = -4 * (1 - easeOut(k)) - low(o);
      if (k >= 1 && i == up) {
        up++;
        sfx.glass(0.3);
        wave(o.position, 0.15);
      }
    });
  });
  // from one into the next, and through whoever is standing in between
  a.vis(false);
  shots.above(a, d);
  let at = 0;
  for (let i = 0; i < 9; i++) {
    const to = (at + 4 + (i % 2)) % N,
      p = seat(at, 4.4),
      q = seat(to, 4.4),
      T = 0.2 - i * 0.011;
    glow(p.clone().setY(1.4), 2.4, 'ice', 1, 0.14);
    a.pos.copy(p);
    a.face(q);
    a.yaw = a.yawTo;
    a.vis(true).pose(i % 2 ? 'sl' : 'cross', 3000);
    sfx.whoosh(0.5);
    let cut = false;
    yield* tween(T, (t) => {
      a.pos.lerpVectors(p, q, t);
      afterimage(a, 0.22);
      if (!cut && t > 0.45) {
        cut = true;
        d.face(p);
        // the third one they see coming
        if (i % 4 == 2) {
          d.pose('parryR', 2400);
          parried(d, a, 0);
        } else hit(a, d, { dmg: 11, pow: 1, react: ['hit', 'hit2', 'gut'] });
      }
    });
    a.vis(false);
    burst(q.setY(1.3), 12, PARTICLE.ice, 4, { size: 0.09, life: 0.4 });
    at = to;
    yield* wait(0.05);
  }
  // all nine step out
  shots.giant(c, 4.4, 0.4);
  sfx.chime(880);
  d.pose('open', 260);

  for (let i = 0; i < N; i++) {
    a.pos.copy(seat(i, 3.9));
    a.face(c);
    a.yaw = a.yawTo;
    a.pose('slamW', 9000).snap();
    a.vis(true);
    a.update(0);
    a.root.updateMatrixWorld();
    afterimage(a, 1.6);
    yield* wait(0.05);
  }
  sim.slowTo = 0.4;
  yield* wait(0.22);
  sim.slowTo = 1;
  yield* tween(
    0.13,
    (t) => {
      a.pos.lerpVectors(seat(N - 1, 3.9), c, t * 0.8);
      M.forEach((o, i) => o.position.copy(seat(i, 4.8 - 3 * t)).setY(-low(o)));
    },
    easeIn,
  );
  a.pose('slam', 3000);
  M.forEach((o) => {
    crackIce(o.position.clone().setY(1.5), 0.7);
    o.removeFromParent();
  });
  sfx.glass(1.6);
  for (let i = 0; i < 14; i++)
    spike('ice', vec3(c.x + cos(i * 0.45) * 1.8, 0, c.z + sin(i * 0.45) * 1.8), rand(1.4, 2.8), {
      a: i * 0.45,
      tilt: 0.6,
      life: 1.6,
    });
  ruin(a, d, c, 178, { frame: '#e8ffff', r: 4.2 });
  launch(d, rand(-6, 6), 11, -5);
  yield* wait(0.9);
}
