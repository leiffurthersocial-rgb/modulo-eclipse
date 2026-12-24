import { uniforms } from '../../render/uniforms.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, clamp, cos, easeOut, hypot, max, rand, random, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { rubble } from '../../fx/debris.js';
import { arc, beam, beams } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { screen } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater } from '../../world/floor.js';

const mirrorMat = voxMat(0.09, { rough: 0.1, metal: 0.7, bev: 0.4, rim: '#ffd890' });
/** A bronze mirror, round, polished on one side. Faces +Z. */
const discGeo = (() => {
  const v = new Vox();
  for (let x = -12; x < 12; x++)
    for (let y = -12; y < 12; y++) {
      const r = hypot(x + 0.5, y + 0.5);
      if (r > 11.8) continue;
      v.set(x, y, 0, ...(r > 9.6 ? ['#c89a4a', 0.5] : r > 8.6 ? ['#fff0c0', 2.2] : ['#f0dca8', 0.9]));
      v.set(x, y, -1, r > 9.6 ? '#d8a040' : r > 5 && r < 6 ? '#8a6428' : '#15110f');
    }
  return v.geo(0.09);
})();

/** Light is never late. It only takes the long way round. */
export function* longWayRound(a, d) {
  yield* summon(a, 'The Long Way Round', { pose: 'up1' });
  const c = clampToArena(d.pos.clone().setY(0), 3),
    N = 5,
    // No two the same distance away, and none between the camera and the middle
    turn = 0.94 + 0.75 - PI / 2,
    RAD = [5.4, 7, 6, 6.6, 5],
    RISE = [0.2, 2.4, 1, 3.2, 0.6],
    seat = (i, k = 1) =>
      vec3(
        c.x + cos((i * PI * 2) / N - turn) * RAD[i] * k,
        0.9 + RISE[i],
        c.z + sin((i * PI * 2) / N - turn) * RAD[i] * k,
      ),
    M = [...Array(N)].map((_, i) => {
      const o = thing(discGeo, mirrorMat);
      o.position.copy(seat(i));
      o.scale.setScalar(0.01);
      return o;
    });
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 7), 10));
  a.face(c);
  shots.giant(c, 3, 0.4);
  yield* tween(0.8, (t) => {
    M.forEach((o, i) => {
      o.scale.setScalar(max(0.01, 0.62 * easeOut(clamp(t * 2 - i * 0.2))));
      o.rotation.y += 0.2 * (1 - t);
      o.lookAt(c.x, 1.4, c.z);
      if (random() < 0.05) sfx.chime(620 + i * 90);
    });
    d.pose('guard', 200);
  });
  // low and from the side, so that it is a road and not a star
  uniforms.uDark.value = 0.75;
  shots.giant(c, 2.4, 0.75);
  // from the sword to the first, to the third, to the fifth...
  a.pose('cast', 700);
  sfx.beam(1.6);
  const path = [0, 2, 4, 1, 3, 0].map((i) => seat(i));
  let lit = 0;
  yield* tween(1.6, (t) => {
    const n = t * 5;
    beam(beams[0], a.at(a.handR), path[0], 0.06, 'sun');
    for (let i = 0; i < 4; i++) {
      const k = clamp(n - i);
      if (k <= 0) continue;
      beam(beams[i + 1], path[i], path[i].clone().lerp(path[i + 1], k), 0.09, 'sun');
      glow(path[i], 2.2, 'sun', 0.8);
    }
    if (n > lit + 0.5 && lit < 5) {
      lit++;
      hit(a, d, { dmg: 15, pow: 1, react: ['hit', 'gut', 'hit2'] });
      crater(c.x + rand(-1, 1), c.z + rand(-1, 1), 0.8, 0.05, 1.7, SCORCH.sun);
      sfx.chime(500 + lit * 130);
    }
    d.shakeT = 0.04;
  });
  // they turn, all of them, and look at the same thing
  d.pose('open', 260);
  shots.giant(c, 3, 0.6);
  sfx.charge(0.9);
  yield* tween(0.95, (t) => {
    M.forEach((o, i) => {
      o.position.copy(seat(i, 1 - 0.25 * t)).y += t * 1.3;
      o.lookAt(c.x, 1.2, c.z);
      beam(beams[i], o.position, vec3(c.x, 0.9, c.z), 0.03 + t * t * 0.17, 'sun', 0.8);
    });
    glow(d.chest(), 1 + t * 5, 'sun', 0.8);
    screen.trauma = max(screen.trauma, t * 0.35);
  });
  sim.slowTo = 0.3;
  a.pose('slW', 900);
  yield* wait(0.1);
  sim.slowTo = 1;
  uniforms.uDark.value = 0;
  // one cut along the light
  const p = a.pos.clone();
  yield* tween(0.07, (t) => a.pos.lerpVectors(p, c.clone().addScaledVector(direction(p, c), 2), t));
  a.pose('sl', 3000);
  sfx.slice();
  arc(d.chest(), 5, 'sun', [-PI / 2, 0, 0.4], 0.5);
  beams.forEach((b) => (b.visible = false));
  M.forEach((o) => {
    burst(o.position, 26, PARTICLE.sun, 7, { size: 0.12, life: 0.8 });
    rubble(o.position, 6, 4, 3, 0.16);
    o.removeFromParent();
  });
  sfx.glass(1);
  ruin(a, d, c, 172, { frame: '#fff6d8', r: 4, size: 3.4 });
  const n = direction(p, c);
  launch(d, n.x * 6, 11, n.z * 6);
  yield* wait(0.9);
}
