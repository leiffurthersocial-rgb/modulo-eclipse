import { sfx } from '../../audio/sfx.js';
import { noiseBurst } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, atan2, cos, hypot, min, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip } from '../../fight/combat.js';
import { orbGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { spit } from './brood.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
// The head of something much larger, made of what she carries. It leans over her shoulder to see who it is.
const v = new Vox();
const HOT = '#ff6adc',
  SKIN = (x, y, z) => ((x + y * 2 + z + 90) % 5 == 0 ? '#4a2c66' : '#1a1024');
// neck and hood, one flat sail with a bright rim
for (let y = -26; y < 12; y++) {
  const w = y < -12 ? 3.5 : 3.5 + 11 * Math.max(0, sin(((y + 12) / 24) * 3));
  for (let x = -16; x < 16; x++) {
    const X = abs(x + 0.5);
    if (X > w) continue;
    const z = -Math.round((X / 15) ** 2 * -5) - 4,
      edge = X > w - 1.2 && y > -14,
      eye = hypot(X - 7, y - 1);
    v.box(x, y, z - (X < 3.5 ? 4 : 1), x, y, z, ...(edge ? [HOT, 2.4] : eye < 1.4 ? [HOT, 3] : [SKIN, 0]));
  }
}
// the head, held level
v.box(-4, 6, -6, 3, 11, 10, SKIN)
  .round(8, 6, 11, 16, 2)
  .box(-3, 4, 0, 2, 5, 9, '#2c1838')
  .box(-5, 8, 5, -4, 9, 7, HOT, 9)
  .box(3, 8, 5, 4, 9, 7, HOT, 9)
  .box(-3, 1, 8, -3, 4, 8, '#fff0fa', 2)
  .box(2, 1, 8, 2, 4, 8, '#fff0fa', 2);
const geo = v.geo(0.11);
const mat = voxMat(0.11, { rough: 0.4, rim: '#93359a' });

export function* spittingCobra(a, d) {
  call('Spitting Cobra', a);
  if (a.pos.distanceTo(d.pos) < 5)
    yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6.5)), {
      look: d.pos,
    });
  a.face(d.pos);
  d.face(a.pos);
  const n = direction(a.pos, d.pos),
    o = thing(geo, mat),
    home = a.pos.clone().addScaledVector(n, -1.2);
  o.rotation.y = atan2(n.x, n.z);
  shots.border(a, d, 8);
  a.pose('up', 300);
  sfx.sink();
  const rise = (t) => o.position.set(home.x, -1.2 + 4.2 * t, home.z);
  yield* tween(0.6, (t) => {
    rise(smooth(t));
    o.rotation.z = sin(t * 7) * 0.12 * (1 - t);
    for (let i = 0; i < 4; i++) mist(home.x + rand(-1.2, 1.2), 0.2, home.z + rand(-1.2, 1.2), 0.8);
  });
  sfx.roar();
  const pools = [],
    mouth = () =>
      o.position
        .clone()
        .addScaledVector(n, 1.1)
        .add(vec3(0, 0.5, 0)),
    side = vec3(-n.z, 0, n.x);
  // three, and each of them lands nearer
  for (let i = 0; i < 3; i++) {
    const to = d.pos.clone().addScaledVector(n, [-2.4, -1.1, 0][i]).addScaledVector(side, [0.7, -0.6, 0][i]),
      b = thing(orbGeo, projectileMaterial.venom);
    a.pose('castW', 700);
    // back, and then all of it at once
    yield* tween(0.2, (t) => (o.rotation.x = -0.3 * t));
    a.pose(i % 2 ? 'cast' : 'cast2', 1900);
    kitSound();
    const from = mouth();
    yield* tween(0.2, (t) => {
      o.rotation.x = -0.3 + 0.65 * min(1, t * 2.4);
      b.position.lerpVectors(from, to, t).y += sin(t * PI) * 0.6;
      b.scale.setScalar(1.3);
      mist(b.position.x, b.position.y, b.position.z, 1);
    });
    b.removeFromParent();
    spit(to.clone().setY(0.4), 40, 1.1);
    sfx.splash(0.7);
    for (let k = 0; k < 4; k++)
      crater(to.x + rand(-0.6, 0.6), to.z + rand(-0.6, 0.6), 0.75, 0.03, 1.8, SCORCH.venom);
    pools.push(to);
    if (i == 0) slip(d, a, 1);
    else hit(a, d, { dmg: 20, pow: 1, react: ['hitUp', 'gut'] });
    yield* wait(0.08);
  }
  // nowhere dry left to stand
  a.pose('up', 900);
  yield* tween(0.35, (t) => {
    o.rotation.x = 0.35 - 0.8 * t;
    pools.forEach((p) => random() < 0.6 && mist(p.x + rand(-0.8, 0.8), 0.15, p.z + rand(-0.8, 0.8)));
  });
  a.pose('slam', 1600);
  const p0 = o.position.clone();
  yield* tween(0.12, (t) => {
    o.position.lerpVectors(p0, d.pos.clone().addScaledVector(n, -1).setY(1.2), t);
    o.rotation.x = -0.45 + 0.9 * t;
  });
  o.removeFromParent();
  spit(d.chest(), 90, 1.4);
  sfx.glass(0.8);
  for (const p of pools)
    for (let i = 0; i < 5; i++)
      spike('venom', vec3(p.x + cos(i * 1.26) * 0.5, 0, p.z + sin(i * 1.26) * 0.5), rand(1, 1.8), {
        a: i * 1.26,
        tilt: 0.6,
        life: 1.2,
      });
  impact(0.06, a.K.color, 1);
  hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [5, 12] });
  yield* wait(0.5);
}

/** Something wet, thrown hard. */
const kitSound = () => {
  noiseBurst(900, 300, 0.12, 0.3, {});
  sfx.whoosh(0.4);
};
const mist = (x, y, z, s = 1) =>
  puff(x, y, z, rand(-0.3, 0.3), rand(0.2, 0.9), rand(-0.3, 0.3), 0.6, 0.22 * s, PARTICLE.venom, -0.5);
