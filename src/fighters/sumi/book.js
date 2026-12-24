import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  cos,
  easeIn,
  easeOut,
  hash,
  max,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { drip, stroke } from './scroll.js';
import { rubble } from '../../fx/debris.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';

const paperMat = voxMat(0.14, { rough: 0.9, bev: 0.2, rim: '#a08a60' });
/** One page. The spine is at x = 0; it lies open towards +X, printed side up. */
const pageGeo = (() => {
  const v = new Vox();
  for (let x = 0; x < 50; x++)
    for (let z = -34; z < 34; z++) {
      // columns of a story that ends badly
      const col = x > 6 && x < 45 && x % 5 < 2 && abs(z) < 29 && hash(x >> 2, z >> 1) > 0.32,
        edge = x > 47 || abs(z + 0.5) > 32;
      v.set(x, 0, z, edge ? '#b39a6a' : col ? '#16121a' : hash(x, z) > 0.85 ? '#cdbb92' : '#dccba4');
      v.set(x, -1, z, x > 47 ? '#8c2018' : '#6e1a16');
    }
  for (let x = 30; x < 38; x++) for (let z = 18; z < 26; z++) v.set(x, 0, z, '#d8321e', 1);
  return v.geo(0.14);
})();

/** They have reached the last page. */
export function* lastPage(a, d) {
  yield* summon(a, 'Read It to the End', {
    pose: 'cast',
    step: () => random() < 0.5 && drip(a.at(a.handR), 3, 0.3),
  });
  const c = clampToArena(d.pos.clone().setY(0), 2),
    P = [-1, 1].map((s) => {
      const g = thing(pageGeo, paperMat);
      g.s = s;
      g.position.copy(c).setY(0.16);
      g.rotation.order = 'YZX';
      g.rotation.y = s < 0 ? PI : 0;
      return g;
    }),
    // 0 lies flat, 1 is shut
    open = (k) => P.forEach((g) => (g.rotation.z = (k * PI) / 2));
  a.pos.copy(clampToArena(c.clone().add(vec3(0, 0, -5.8)), 10));
  a.face(c);
  d.pos.copy(c);
  d.face(a.pos);
  shots.above(a, d);
  sfx.rustle(1);
  yield* tween(
    0.7,
    (t) => {
      P.forEach((g) => g.scale.set(max(0.01, t), 1, 1));
      d.pose('guard', 200);
    },
    easeOut,
  );
  d.pos.y = 0.2;
  // the lines get up and read themselves aloud
  for (let i = 0; i < 5; i++) {
    const g = i * 2.1 + 0.7,
      p = vec3(c.x + cos(g) * 5, 0.4, c.z + sin(g) * 3.4),
      q = vec3(c.x - cos(g) * 4.4, 1.2 + (i % 2), c.z - sin(g) * 3);
    a.pose(i % 2 ? 'sl' : 'sl2', 2200);
    if (i == 2) {
      d.air = true;
      d.pose('tuck', 900);
      run(
        (function* () {
          yield* tween(0.34, (t) => (d.pos.y = 0.2 + sin(t * PI) * 2.2));
          d.air = false;
        })(),
      );
    }
    const s = stroke(p, q, 0.7, i);
    sfx.whoosh(0.7);
    yield* wait(0.12);
    if (i != 2) {
      hit(a, d, { dmg: 14, pow: 1, react: ['hit', 'gut', 'hit2'] });
      drip(d.chest(), 14, 0.4, 2);
    }
    yield* wait(0.16);
    s?.removeFromParent();
  }
  // somebody lifts the covers
  shots.giant(c, 5.5, 0.25);
  a.pose('up', 200);
  sfx.crumble();
  sfx.drone();
  yield* tween(1.15, (t) => {
    open(smooth(t) * 0.66);
    d.pose(t < 0.5 ? 'guard' : 'brace', 200);
    screen.trauma = max(screen.trauma, 0.12 + t * 0.15);
    if (random() < 0.5) drip(vec3(c.x + rand(-3, 3), 1 + rand(3), c.z + rand(-3, 3)), 2, 0.4);
  });
  // both arms out, for all the good it does
  yield* tween(0.6, (t) => {
    open(0.66 + 0.16 * t + sin(t * 40) * 0.008);
    d.pose('open', 260);
    d.shakeT = 0.06;
  });
  hit(a, d, { dmg: 26, pow: 1, react: ['bear'] });
  sound.music = 0;
  sim.slowTo = 0.3;
  yield* wait(0.09);
  sim.slowTo = 1;
  sound.music = 1;
  a.pose('seal', 3000);
  yield* tween(0.09, (t) => open(0.82 + 0.17 * t), easeIn);
  d.vis(false);
  sfx.thud(1.4);
  sfx.boom(1);
  shake(0.9);
  impact(0.1, a.K.color);
  burst(c.clone().setY(3), 90, PARTICLE.dust, 9, { size: 0.24, life: 1.1 });
  // a moment for the reader
  yield* wait(0.5);
  drip(c.clone().setY(0.4), 40, 1.2, 1);
  yield* wait(0.3);
  P.forEach((g) => {
    rubble(g.position.clone().setY(3), 40, 9, 8, 0.3);
    g.removeFromParent();
  });
  d.vis(true);
  d.pos.copy(c);
  ruin(a, d, c, 178, { frame: '#fff6e0', r: 4 });
  launch(d, rand(-4, 4), 11, 6);
  yield* wait(0.9);
}
