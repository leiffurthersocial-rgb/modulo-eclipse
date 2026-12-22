import * as THREE from 'three';
import { PARTICLE, attractor, puff } from './particles.js';
import { Vox } from '../render/voxels.js';
import { cos, hypot, rand, random, sin } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { screen } from '../render/screen.js';
import { sim } from '../core/sim.js';

const holeM = (() => {
  const v = new Vox();
  for (let x = -7; x < 7; x++)
    for (let y = -7; y < 7; y++)
      for (let z = -7; z < 7; z++) {
        const q = hypot(x + 0.5, y + 0.5, z + 0.5);
        if (q < 7 && q > 4.5) v.set(x, y, z, '#000');
      }
  const m = new THREE.Mesh(v.geo(0.15), new THREE.MeshBasicMaterial({ color: 0, fog: false }));
  m.visible = false;
  m.layers.enable(1);
  scene.add(m);
  return m;
})();

export function hole(p, r) {
  if (r <= 0) {
    holeM.visible = false;
    screen.hole = null;
    attractor.on = 0;
    return;
  }
  holeM.visible = true;
  holeM.position.copy(p);
  holeM.scale.setScalar(r);
  holeM.rotation.set(sim.time * 0.7, sim.time * 0.9, 0);
  screen.hole = { p, r: r * 1.1 };
  for (let i = 0; i < 14 * r; i++) {
    const g = rand(6.3),
      R = r * rand(1.25, 2.5),
      x = cos(g) * R,
      z = sin(g) * R;
    puff(
      p.x + x,
      p.y + z * 0.32,
      p.z + z,
      -sin(g) * 8 - x * 1.2,
      cos(g) * 2.4,
      cos(g) * 8 - z * 1.2,
      0.28,
      rand(0.05, 0.14) * (0.7 + r * 0.4),
      random() < 0.75 ? PARTICLE.grav : PARTICLE.gold,
      0,
      0.6,
    );
  }
}
