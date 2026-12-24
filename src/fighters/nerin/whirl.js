import { many } from '../../fx/many.js';
import { camera } from '../../render/renderer.js';
import { ring } from '../../fx/decals.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, max, min, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { screen, shake } from '../../render/screen.js';
import { floorUniforms, wave } from '../../world/floor.js';
// Where the light stops, and what the water weighs down there.

const drop = many(
  (() => {
    const v = new Vox();
    v.box(-1, -1, -1, 0, 0, 0, '#2f62c8', 0.35);
    return v.geo(0.5);
  })(),
  voxMat(0.5, { rough: 0.12, metal: 0.1, rim: '#8ab4ff' }),
  420,
  false,
);
export const drain = () => drop.hide();
const Q = vec3();

/** She remembers how deep it was. She gives them all of it. */
export function* theDeep(a, d) {
  yield* summon(a, 'As Deep as It Was', {
    pose: 'up1',
    step: () =>
      burst(vec3(rand(-6, 6), 0.1, rand(-6, 6)), 4, PARTICLE.tide, 4, {
        size: 0.14,
        life: 0.8,
        grav: -9,
        up: 1,
      }),
  });
  const c = clampToArena(d.pos.clone().setY(0), 5),
    q = vec3(c.x, 1.2, c.z),
    from = d.pos.clone();
  let R = 0,
    turn = 0,
    whole = 0;
  // a ball of water: a skin of cubes that never quite holds still
  const ball = (v) => {
    turn += v * sim.dt;
    const n = drop.instanceMatrix.count;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        r = Math.sqrt(1 - y * y),
        g = i * 2.39996 + turn * (1 + 0.4 * y),
        w = 1 + 0.05 * sin(turn * 3 + y * 9 + g * 2),
        // open towards whoever is watching, or nobody would see them in there
        cx = camera.position.x - q.x,
        cz = camera.position.z - q.z,
        front = (cos(g) * r * cx + sin(g) * r * cz) / (Math.hypot(cx, cz) || 1);
      Q.set(q.x + cos(g) * r * R * w, q.y + y * R * w, q.z + sin(g) * r * R * w);
      const s = i / n < whole ? R * 0.3 * (front > 0.25 ? max(0.12, 0.5 - front * 0.6) : 1) : 0;
      drop.put(i, Q, 0, 0, 0, s);
    }
    drop.count = n;
    floorUniforms.uPull.value.set(c.x, c.z, 4.5, -0.25 * whole);
  };
  shots.giant(c, 2.6, 0.35);
  sfx.splash(1.2);
  // it comes in from everywhere, over the floor and then up
  a.pose('open', 300);
  d.pose('guard', 500);
  d.air = true;
  yield* tween(0.8, (t) => {
    whole = min(1, t * 1.3);
    R = 1 + 1.7 * easeOut(t);
    q.y = 1.2 + 1.7 * smooth(t);
    d.pos.lerpVectors(from, c, min(1, t * 3)).y = max(0, q.y - 1.2);
    if (t > 0.35) d.pose('hang', 200);
    ball(2.4);
    for (let i = 0; i < 10; i++) {
      const g = rand(PI * 2),
        r = rand(3, 7) * (1 - t * 0.5);
      puff(
        c.x + cos(g) * r,
        0.15,
        c.z + sin(g) * r,
        -cos(g) * 7,
        0.6,
        -sin(g) * 7,
        0.4,
        rand(0.12, 0.26),
        PARTICLE.tide,
        0,
      );
    }
  });
  hit(a, d, { dmg: 16, pow: 1, react: ['open'] });
  // down. The light goes first
  sfx.drone();
  shots.giant(c, 3, 0.1);
  let k = 0;
  yield* tween(2.5, (t) => {
    uniforms.uDark.value = min(0.86, t * 1.5);
    screen.sat = 1 - 0.45 * t;
    // every few hundred metres it gets a size smaller
    const f = t * 5 - k;
    R = 2.7 - 0.24 * (k + smooth(min(1, f * 4)));
    ball(1.5 + t * 2);
    d.pos.set(c.x + sin(t * 9) * 0.12, q.y - 1.2 + sin(t * 7) * 0.12, c.z);
    d.spin = sin(t * 4) * 0.4;
    d.flip = sin(t * 5) * 0.3;
    a.pose(k % 2 ? 'grab' : 'up1', 200);
    glow(a.at(a.handR), 1.5 + t * 2, 'tide', 0.6);
    // the last of the air
    const m = d.at(d.b.hd);
    if (random() < 0.5 - t * 0.35)
      puff(
        m.x + rand(-0.1, 0.1),
        m.y,
        m.z + rand(-0.1, 0.1),
        0,
        rand(1.5, 2.6),
        0,
        0.7,
        rand(0.06, 0.14),
        PARTICLE.snow,
        0,
      );
    if (f >= 1) {
      k++;
      sfx.heart(1);
      sfx.thud(0.7);
      shake(0.25 + k * 0.06);
      hit(a, d, { dmg: 13 + k * 3, pow: 1, react: ['gut', 'bear', 'crouch'], stop: 0.05, still: true });
      ring(q, R * 1.4, 'tide', 0.35, false);
    }
  });
  // something down there opens its eyes, and that is deep enough
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) glow(vec3(c.x + s * 2.2, 4.6, c.z - 3), 3, 'tide', 0.9, 0.5);
  sfx.charge(0.4);
  a.pose('grab', 1800);
  yield* tween(
    0.36,
    (t) => {
      R = 1.5 * (1 - t) + 0.45;
      ball(9);
      shake(0.1 + t * 0.2);
    },
    easeIn,
  );
  // she opens her hand, and it all remembers which way is up
  drop.hide();
  uniforms.uDark.value = 0;
  screen.sat = 1;
  floorUniforms.uPull.value.w = 0;
  d.spin = d.flip = 0;
  a.pose('open', 2800);
  shots.giant(c, 3.6, -0.4);
  ruin(a, d, q, 150, { frame: '#e0ecff', r: 4.2, deep: 0.6 });
  sfx.splash(1.6);
  for (let i = 0; i < 3; i++) wave(c, 0.8 - i * 0.2, 10 + i * 4);
  launch(d, rand(-5, 5), 12, rand(-4, 2));
  yield* tween(0.7, (t) => {
    for (let i = 0; i < 26 * (1 - t); i++) {
      const g = rand(PI * 2);
      puff(
        q.x,
        q.y + rand(-0.8, 0.8),
        q.z,
        cos(g) * rand(5, 13),
        rand(2, 12),
        sin(g) * rand(5, 13),
        rand(0.6, 1.1),
        rand(0.18, 0.42),
        i % 5 ? PARTICLE.tide : PARTICLE.snow,
        -20,
        0.4,
      );
    }
  });
  yield* wait(0.3);
}
