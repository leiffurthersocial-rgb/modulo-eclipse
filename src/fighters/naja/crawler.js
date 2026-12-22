import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  clamp,
  cos,
  easeIn,
  hash,
  hypot,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { spit } from './brood.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater } from '../../world/floor.js';

const shell = voxMat(0.1, { rough: 0.35, bev: 0.4, rim: '#ff50c8' });
/** One ring of the body, two legs to it. */
const ringGeo = (() => {
  const v = new Vox();
  for (let x = -8; x < 8; x++)
    for (let y = -5; y < 6; y++)
      for (let z = -5; z < 5; z++)
        if (hypot((x + 0.5) / 8, (y + 0.5) / 5.6) < 1 && abs(z + 0.5) < 5 - (y < 0 ? 1 : 0))
          v.set(
            x,
            y,
            z,
            ...(y > 2 && abs(x + 0.5) < 2
              ? ['#ff5ad0', 1.4]
              : z == 4
                ? ['#5a2450', 0]
                : [hash(x, y, z) > 0.8 ? '#33182f' : '#1c0e1c', 0]),
          );
  for (const s of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const x = s > 0 ? 8 + i : -9 - i,
        y = Math.round(sin((i / 11) * PI) * 4 - i * 0.55) - 1;
      v.box(x, y - 1, -1, x, y, 0, i > 8 ? '#ff7ad8' : '#4a1f42', i > 8 ? 0.8 : 0);
    }
  return v.geo(0.1);
})();
const jawGeo = (() => {
  const v = new Vox();
  for (let x = -9; x < 9; x++)
    for (let y = -5; y < 6; y++)
      for (let z = -6; z < 9; z++)
        if (hypot((x + 0.5) / 9, (y + 0.5) / 5.8, z > 0 ? z / 9 : z / 7) < 1)
          v.set(x, y, z, hash(x, y, z) > 0.8 ? '#4a1f42' : '#220f22');
  for (const s of [-1, 1]) {
    const m = (x) => (s > 0 ? x : -1 - x);
    for (let i = 0; i < 12; i++)
      v.box(
        min(m(8 - (i >> 2)), m(9 - (i >> 2))),
        -3,
        5 + i,
        max(m(8 - (i >> 2)), m(9 - (i >> 2))),
        -1,
        5 + i,
        i > 7 ? '#ff8ae0' : '#7a3a6c',
        i > 7 ? 1.8 : 0,
      );
    for (let k = 0; k < 3; k++) v.set(m(3 + k * 2), 3 - k, 8 - k, '#ffb0ec', 3.4);
    for (let i = 0; i < 16; i++) v.set(m(4 + (i >> 1)), 6 + (i >> 2), 6 + i, '#5a2450');
  }
  return v.geo(0.1);
})();

/** It has been under the floor since the first bout. It was not hungry then. */
export function* underTheFloor(a, d) {
  yield* summon(a, 'What Lives Under the Floor', {
    pose: 'kneel',
    step(t) {
      const g = t * 9;
      crater(cos(g) * 6, sin(g) * 6, 0.8, -0.25, 0.3, SCORCH.venom);
      screen.trauma = max(screen.trauma, 0.2);
    },
  });
  const N = 26,
    B = [...Array(N)].map((_, i) => {
      const o = thing(i ? ringGeo : jawGeo, shell);
      o.scale.setScalar(i ? 1.15 - (i / N) * 0.55 : 1.3);
      o.visible = false;
      return o;
    }),
    // where the head has been; the rest of it follows
    trail = [],
    look = vec3();
  let L = 0,
    head = vec3(d.pos.x, -3, d.pos.z);
  const crawl = (p) => {
    L += p.distanceTo(head);
    head = p.clone();
    trail.unshift([L, head]);
    while (trail.length > 2 && trail.at(-2)[0] < L - N * 0.62) trail.pop();
    let k = 0;
    B.forEach((o, i) => {
      const s = L - i * 0.62;
      while (k < trail.length - 1 && trail[k + 1][0] > s) k++;
      const [s1, p1] = trail[k],
        [s0, p0] = trail[min(k + 1, trail.length - 1)];
      o.visible = s >= trail.at(-1)[0] && s1 > s0;
      if (!o.visible) return;
      look.copy(p1).sub(p0);
      o.position.lerpVectors(p0, p1, clamp((s - s0) / (s1 - s0)));
      o.lookAt(look.add(o.position));
      o.rotateZ(sin(L * 3 - i * 0.9) * 0.16);
    });
    if (random() < 0.4) puff(head.x, head.y, head.z, 0, 0.6, 0, 0.9, 0.2, PARTICLE.venom, 0);
  };
  const c = clampToArena(d.pos.clone().setY(0), 2.5),
    // across the picture, never out of the lens
    g0 = pick([0, PI]) + rand(-0.35, 0.35),
    breach = (p) => {
      crater(p.x, p.z, 1.7, 0.5, 0.6, SCORCH.venom);
      rubble(p, 22, 6, 9);
      sfx.crumble();
      shake(0.5);
    };
  d.pos.copy(c);
  shots.giant(c, 5, 0.4);
  a.pose('up', 300);
  // up, over, and down again, three times, and somebody is in the way every time
  for (let i = 0; i < 3; i++) {
    const g = g0 + (i == 1 ? PI : i * 0.3),
      p = vec3(c.x + cos(g) * 6, 0, c.z + sin(g) * 6),
      q = vec3(c.x - cos(g) * 6, 0, c.z - sin(g) * 6);
    breach(p);
    let met = false;
    crawl(p.clone().setY(-3));
    yield* tween(0.72 - i * 0.08, (t) => {
      const u = t * 1.3 - 0.15,
        m = p.clone().lerp(q, u);
      m.y = sin(clamp(u) * PI) * (i == 1 ? 4.6 : 2) + (u < 0 ? u * 18 : u > 1 ? (1 - u) * 18 : 0);
      crawl(m);
      if (i == 1 && t > 0.2 && t < 0.7) {
        d.pose('duck', 1200);
      } else if (!met && t > 0.48) {
        met = true;
        hit(a, d, { dmg: 26, pow: 2, react: ['open', 'gut'] });
        spit(d.chest(), 20, 1);
      }
    });
    breach(q);
  }
  // round them, and round them
  shots.above(a, d);
  sfx.roar();
  d.pose('guard', 300);
  yield* tween(1.7, (t) => {
    const g = g0 + t * 17,
      r = 4.6 - 3 * t;
    crawl(vec3(c.x + cos(g) * r, 0.5 + t * 1.6, c.z + sin(g) * r));
    if (t > 0.55) {
      d.pose('seal', 200);
      d.shakeT = 0.05;
    }
    if (random() < 0.3) spit(vec3(c.x + rand(-2, 2), 0.4, c.z + rand(-2, 2)), 4, 0.6);
  });
  hit(a, d, { dmg: 24, pow: 1, react: ['hang'] });
  // it looks down
  shots.giant(c, 4.4, -0.4);
  const h0 = head.clone(),
    h1 = c.clone().setY(6.4);
  a.pose('slamW', 260);
  yield* tween(
    0.55,
    (t) =>
      crawl(
        h0
          .clone()
          .lerp(h1, smooth(t))
          .add(vec3(sin(t * PI) * 1.6, 0, 0)),
      ),
    (t) => t,
  );
  sfx.heart(1);
  yield* wait(0.22);
  a.pose('slam', 2200);
  yield* tween(0.14, (t) => crawl(h1.clone().lerp(c.clone().setY(0.6), t)), easeIn);
  ruin(a, d, c, 162, { frame: '#ffd8f4', r: 4.4, deep: 0.8 });
  spit(c.clone().setY(1), 160, 2.4);
  launch(d, rand(-6, 6), 11, -4);
  yield* tween(0.7, (t) => {
    crawl(c.clone().setY(0.6 - t * 16));
    B.forEach((o, i) => o.position.y < -2 && (o.visible = false));
  });
  B.forEach((o) => o.removeFromParent());
  yield* wait(0.2);
}
