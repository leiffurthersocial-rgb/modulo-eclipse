import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, floor, hypot, min, rand, sin, smooth, vec3 } from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slip } from '../../fight/combat.js';
import { props } from '../../fight/projectiles.js';
import { sweepGeo, sweepMat } from './clock.js';
import { arc } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { impact } from '../../render/screen.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
// A blade on a very long arm. It keeps time, and he walks through its path as if he had read the timetable.
const v = new Vox();
for (let z = -15; z < 15; z++)
  for (let y = -15; y < 6; y++) {
    const q = hypot(z + 0.5, y + 0.5),
      in_ = hypot(z + 0.5, y - 5.5);
    if (q > 15 || in_ < 13.5) continue;
    const edge = q > 13.6;
    v.box(edge ? -1 : -2, y, z, edge ? 0 : 1, y, z, edge ? '#dfe6ff' : '#1c2348', edge ? 3.4 : 0);
  }
v.box(-2, -10, -2, 1, 2, 1, '#6e4e26').box(-3, -9, -3, 2, -5, 2, '#b98a4a');
const bladeGeo = v.geo(0.1);
const bladeMat = voxMat(0.1, { rough: 0.35, rim: '#5262c0' });
const LONG = 6.4;

export function* pendulum(a, d) {
  call('Pendulum', a);
  a.pose('up', 400);
  const c = clampToArena(d.pos.clone(), 7),
    n = direction(a.pos, c),
    o = new THREE.Group(),
    rod = mesh(sweepGeo, sweepMat),
    blade = mesh(bladeGeo, bladeMat);
  rod.rotation.z = PI;
  blade.position.y = -LONG;
  o.add(rod, blade);
  o.rotation.order = 'YXZ';
  o.position.set(c.x, 7.8, c.z);
  scene.add(o);
  props.push(o);
  // he starts at the far end of the swing, and comes walking down it
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, -5.6), 10));
  const from = a.pos.clone(),
    to = c.clone().addScaledVector(n, -1.7);
  a.face(c);
  d.face(a.pos);
  d.pose('guard', 400);
  shots.duel(a, d);
  sfx.whoosh(0.6);
  const SWINGS = 4;
  let done = 0;
  yield* tween(2.7, (t) => {
    const s = -cos(t * PI * SWINGS) * (0.72 + t * 0.4),
      x = sin(s) * LONG,
      q = vec3(c.x + n.x * x, 7.8 - cos(s) * LONG, c.z + n.z * x);
    o.rotation.set(-s, atan2(n.x, n.z), 0);
    glow(q, 1.8, 'time', 0.5);
    for (let i = 0; i < 4; i++)
      puff(q.x + rand(-0.2, 0.2), q.y - rand(1), q.z + rand(-0.2, 0.2), 0, 0, 0, 0.4, 0.13, PARTICLE.time, 0);
    // one step for every beat, and it always goes past behind him
    const beat = floor(t * SWINGS),
      u = t * SWINGS - beat;
    a.pos.lerpVectors(from, to, min(1, (beat + smooth(min(1, u * 1.8))) / SWINGS));
    if (a.poseName != 'taunt') a.pose('taunt', 120);
    // through the middle of it
    if (u < 0.5 || done > beat) return;
    done = beat + 1;
    sfx.tick(1.4);
    sfx.whoosh(0.9);
    if (beat == 0) slip(d, a, 2);
    else if (beat < 3) hit(a, d, { dmg: 20, pow: 1, react: ['hit', 'gut'] });
    else {
      // and on the fourth he snaps his fingers
      a.pose('cast', 2600);
      impact(0.07, a.K.color, 4);
      sfx.gong();
      arc(d.chest(), 3.2, 'time', [-PI / 2, 0, 0], 0.35);
      hit(a, d, { dmg: 80, pow: 3, fin: 1, vel: [13, 7] });
    }
  });
  burst(o.position.clone().setY(2), 50, PARTICLE.time, 5, { size: 0.12, life: 0.8 });
  o.removeFromParent();
  a.pose('idle', 160);
  yield* wait(0.25);
}
