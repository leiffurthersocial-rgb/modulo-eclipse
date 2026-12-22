import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, hash, hypot, max, rand, sin, smooth, vec3 } from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { screen } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';

const crescentMat = voxMat(0.13, { rough: 0.3, bev: 0.3, rim: '#a030ff' });
/** The moon's edge, near enough. Lies flat, the cutting side to +Z. */
const crescentGeo = (() => {
  const v = new Vox();
  for (let x = -40; x < 40; x++)
    for (let z = -14; z < 42; z++) {
      const o = hypot(x + 0.5, z + 0.5),
        i = hypot(x + 0.5, z + 13);
      if (o > 40 || i < 43) continue;
      const rim = o > 38.4;
      v.box(x, 0, z, x, 1, z, rim ? '#d68cff' : hash(x, z) > 0.8 ? '#2c1a3c' : '#140c1c', rim ? 3 : 0);
    }
  return v.geo(0.13);
})();

/** Four seasons, one tool. */
export function* fourHarvests(a, d) {
  yield* summon(a, 'The Moon Is Only a Blade', {
    pose: 'up1',
    step: (t) => (uniforms.uDark.value = t * 0.35),
  });
  const c = clampToArena(d.pos.clone().setY(0), 3.5),
    o = thing(crescentGeo, crescentMat);
  o.rotation.order = 'YXZ';
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 6), 10));
  a.face(c);
  d.face(a.pos);
  // one pass over the whole floor: angle, height, and whether they get out of the way
  const pass = function* (g, y, tilt, away, time = 0.48) {
    const n = vec3(sin(g), 0, cos(g)),
      p = c.clone().addScaledVector(n, -12).setY(y),
      q = c.clone().addScaledVector(n, 15).setY(y);
    o.rotation.set(0, g, tilt);
    o.visible = true;
    a.pose(tilt > 0.5 ? 'slamW' : 'slW', 500);
    o.position.copy(p);
    yield* wait(0.24);
    a.pose(tilt > 0.5 ? 'slam' : 'sl', 2400);
    sfx.whoosh(1.4);
    let met = false;
    yield* tween(time, (t) => {
      o.position.lerpVectors(p, q, t);
      if (away == 'over') {
        d.air = true;
        d.pose('tuck', 900);
        d.pos.y = sin(t * PI) * 2.6;
        d.flip = -t * PI * 2;
      } else if (away == 'under') d.pose('duck', 1400);
      if (!met && t > 0.42) {
        met = true;
        if (!away) {
          hit(a, d, { dmg: 30, pow: 2, react: ['open', 'hit'] });
          sfx.slice();
        } else afterimage(d, 0.4);
      }
      for (let i = -3; i < 4; i++)
        puff(
          o.position.x + cos(g) * i * 1.4,
          y + rand(-0.2, 0.2),
          o.position.z - sin(g) * i * 1.4,
          0,
          0.3,
          0,
          0.7,
          0.2,
          PARTICLE.shade,
          0,
        );
      screen.trauma = max(screen.trauma, 0.25);
    });
    d.flip = d.pos.y = 0;
    d.air = false;
    d.pose('crouch', 700);
    o.visible = false;
  };
  shots.wide(a, d);
  yield* pass(1.2, 0.7, 0.3, 'over');
  yield* pass(-1.3, 2, -0.35, 'under');
  shots.giant(c, 4, -0.4);
  yield* pass(0.9, 1.2, -0.4, null);
  yield* pass(-0.8, 1.2, 0.9, null, 0.36);
  // and once from where it belongs
  d.pose('kneel', 260);
  shots.sky(a, d);
  a.pose('up1', 260);
  o.visible = true;
  o.rotation.set(PI / 2, 0.5, 0);
  o.scale.setScalar(1.3);
  sfx.drone();
  yield* tween(0.95, (t) => {
    o.position.set(c.x, 22 - 9 * smooth(t), c.z);
    uniforms.uDark.value = 0.35 + t * 0.4;
    glow(o.position, 3 + t * 5, 'shade', 0.5);
  });
  sfx.heart(1);
  shots.giant(c, 5, 0.5);
  yield* wait(0.22);
  a.pose('slam', 2200);
  yield* tween(0.13, (t) => (o.position.y = 13 - 8.6 * t), easeIn);
  uniforms.uDark.value = 0;
  screen.split = 1;
  ruin(a, d, c, 172, { frame: '#ead0ff', r: 4.4, deep: 0.7 });
  launch(d, 7, 9, -4);
  yield* tween(0.7, (t) => {
    screen.split = 1 - t;
    o.scale.setScalar(1.3 * (1 - t * t));
  });
  screen.split = 0;
  o.removeFromParent();
  yield* wait(0.3);
}
