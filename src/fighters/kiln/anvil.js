import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { atan2, easeIn, easeOut, hash, rand, random, smooth, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { rubble } from '../../fx/debris.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

const iron = voxMat(0.12, { rough: 0.5, metal: 0.5, bev: 0.5, rim: '#ff7a20' });
const coal = (x, y, z) =>
  hash(x, y, z) > 0.93 ? ['#ff8a2a', 2.4] : hash(x >> 1, y, z >> 1) > 0.6 ? '#3a2c28' : '#241c1c';
const anvilGeo = new Vox()
  .cb(26, 0, 3, 16, coal)
  .cb(14, 4, 9, 10, coal)
  .cb(34, 10, 15, 16, coal)
  .box(17, 11, -4, 23, 14, 3, coal)
  .box(24, 12, -2, 28, 14, 1, coal)
  .geo(0.12);
/** Head downwards, handle to -Z. */
const hammerGeo = new Vox()
  .cb(26, 0, 22, 26, coal)
  .cb(28, 0, 3, 28, '#ff9a34', 1.6)
  .box(-3, 10, -60, 2, 15, -13, '#4a3020')
  .cb(10, 8, 17, 6, '#c8762a', 0.4, -58)
  .geo(0.12);

/** Some metals need persuading. */
export function* threeBlows(a, d) {
  yield* summon(a, 'Hit It Until It Listens', {
    pose: 'up',
    step: () =>
      burst(vec3(rand(-6, 6), 0.1, rand(-6, 6)), 3, PARTICLE.fire, 4, { size: 0.16, life: 0.9, up: 1 }),
  });
  const c = clampToArena(d.pos.clone().setY(0), 3.5),
    an = thing(anvilGeo, iron),
    h = thing(hammerGeo, iron),
    n = direction(c, a.pos),
    yaw = atan2(-n.x, -n.z),
    H = 1.92;
  an.position.copy(c).setY(-2.4);
  an.rotation.y = h.rotation.y = yaw;
  h.visible = false;
  h.rotation.order = 'YXZ';
  shots.giant(c, 4, 0.45);
  sfx.crumble();
  d.air = true;
  d.pose('brace', 600);
  yield* tween(
    0.6,
    (t) => {
      an.position.y = -2.4 * (1 - t);
      d.pos.copy(c).y = H * t;
      if (random() < 0.6) rubble(c, 3, 5, 6);
    },
    easeOut,
  );
  d.pose('kneel', 260);
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, 5.5), 10));
  a.face(c);
  h.visible = true;
  // three, each hotter than the last
  for (let i = 0; i < 3; i++) {
    const last = i == 2,
      up = 6 + i * 2.2;
    a.pose('slamW', 300);
    sfx.charge(0.4);
    yield* tween(
      last ? 0.75 : 0.42,
      (t) => {
        h.position.set(c.x, H + 1.8 + up * t, c.z);
        h.rotation.x = -0.75 * t;
        h.scale.setScalar(0.8 + i * 0.22);
        glow(h.position, 2 + i * 1.6 * t, 'fire', 0.6);
        d.pos.copy(c).y = H;
        for (let k = 0; k < 2 + i * 3; k++)
          puff(
            h.position.x + rand(-1.4, 1.4),
            h.position.y + rand(1),
            h.position.z + rand(-1.4, 1.4),
            0,
            1.5,
            0,
            0.6,
            0.24,
            PARTICLE.fire,
            1,
          );
      },
      smooth,
    );
    if (last) {
      shots.sky(a, d);
      sim.slowTo = 0.3;
      yield* wait(0.1);
      sim.slowTo = 1;
      shots.giant(c, 4, -0.35);
    }
    a.pose('slam', 2400);
    yield* tween(
      0.12,
      (t) => {
        h.position.y = H + 1.8 + up * (1 - t) - 0.9 * t;
        h.rotation.x = -0.75 * (1 - t);
      },
      easeIn,
    );
    sfx.bell(1.2, 140 - i * 24);
    burst(c.clone().setY(H + 0.6), 70 + i * 40, PARTICLE.gold, 13, { size: 0.08, life: 0.9, grav: -14 });
    wave(c, 0.6 + i * 0.2, 15);
    if (last) break;
    hit(a, d, { dmg: 34, pow: 2, react: ['down', 'kneel'] });
    shake(0.6);
    yield* wait(0.16);
  }
  ruin(a, d, c, 178, { frame: '#ffe0a0', r: 4.6, deep: 0.9, size: 3.4 });
  rubble(c.clone().setY(1), 60, 9, 10, 0.4);
  an.removeFromParent();
  launch(d, -n.x * 8, 10, -n.z * 8);
  yield* tween(0.7, (t) => h.scale.setScalar(1.24 * (1 - t * t)));
  h.removeFromParent();
  yield* wait(0.3);
}
