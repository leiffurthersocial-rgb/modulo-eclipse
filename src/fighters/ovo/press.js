import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { abs, cos, lerp, max, min, rand, sin } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { hit } from '../../fight/combat.js';
import { thing } from '../../fight/projectiles.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake, warp } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
// Air, but a great deal of it, and all in one place.
const N = 13;
const v = new Vox();
for (let x = -N; x < N; x++)
  for (let z = -N; z < N; z++) {
    const rim = max(abs(x + 0.5), abs(z + 0.5)) > N - 1.2,
      line = (x + 40) % 6 == 0 || (z + 40) % 6 == 0;
    v.box(x, -1, z, x, 1, z, rim ? '#ffc850' : line ? '#5a4416' : '#17131c', rim ? 2.6 : line ? 0.5 : 0);
  }
const geo = v.geo(0.1);
const mat = voxMat(0.1, { rough: 0.5, rim: '#8f6a20' });

export function* heavierThanStone(a, d) {
  call('Heavier Than Stone', a);
  a.face(d.pos);
  a.pose('up1', 400);
  d.pose('hit2', 200);
  shots.duel(a, d);
  sfx.drone();
  const p = d.pos.clone(),
    slabs = [];
  yield* wait(0.3);
  for (let i = 0; i < 3; i++) {
    const o = thing(geo, mat),
      rest = [2.5, 2.05, 1.6][i];
    o.scale.setScalar(0.75 + i * 0.2);
    slabs.push(o);
    // it is there for a moment before it is heavy
    yield* tween(0.24, (t) => {
      o.position.set(p.x, 6.2 - i * 0.3, p.z);
      o.rotation.y = i * 0.26 + (1 - t) * 0.8;
      o.scale.setScalar((0.75 + i * 0.2) * min(1, t * 1.6));
    });
    a.pose('slam', 1500);
    yield* tween(0.09, (t) => (o.position.y = lerp(6.2 - i * 0.3, rest + i * 0.35, t * t)));
    // everything already up there comes down with it
    slabs.forEach((s, k) => (s.position.y = rest + k * 0.35));
    sfx.drop();
    sfx.thud(0.8 + i * 0.3);
    sim.stop = 0.06;
    warp(p.clone().setY(0.6), 1.4, 0.9);
    crater(p.x, p.z, 1.6 + i * 0.6, 0.24, 1.2, SCORCH.grav);
    wave(p, 0.4 + i * 0.15);
    rubble(p, 14 + i * 8, 5, 6);
    shake(0.45);
    for (let k = 0; k < 30; k++) {
      const g = rand(6.3),
        r = rand(1.4, 2.2);
      puff(p.x + cos(g) * r, rest, p.z + sin(g) * r, cos(g) * 5, -3, sin(g) * 5, 0.4, 0.1, PARTICLE.grav, 0);
    }
    d.pos.copy(p);
    hit(a, d, { dmg: 22 + i * 6, pow: 1, react: [i ? 'kneel' : 'bear'] });
    d.pos.copy(p);
    yield* wait(0.14);
    a.pose('up1', 700);
    yield* wait(0.1);
  }
  // and then he closes his hand
  shots.under(d, 2, 4);
  a.pose('castW', 300);
  yield* tween(0.3, (t) => {
    slabs.forEach((s, k) => {
      s.position.y = 1.6 + k * 0.35 - t * 0.2;
      s.rotation.y += (k % 2 ? 1 : -1) * 0.02;
    });
    screen.trauma = max(screen.trauma, 0.3 * t);
    d.shakeT = 0.05;
  });
  a.pose('cast', 2400);
  slabs.forEach((s) => {
    rubble(s.position, 26, 8, 5);
    burst(s.position, 40, PARTICLE.grav, 9, { size: 0.16, life: 0.7 });
    s.removeFromParent();
  });
  crater(p.x, p.z, 3.4, 0.4, 1.4, SCORCH.grav);
  impact(0.07, a.K.color, 3);
  hit(a, d, { dmg: 60, pow: 3, fin: 1, vel: [5, 11] });
  yield* wait(0.4);
  a.pose('idle');
}
