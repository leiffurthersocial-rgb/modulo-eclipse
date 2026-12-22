import { PARTICLE, burst } from '../../fx/particles.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { abs, hash, max, noise, rand } from '../../core/math.js';
import { scene } from '../../render/renderer.js';
import { sfx } from '../../audio/sfx.js';

export let coffin = null;

{
  const v = new Vox();
  for (let x = -10; x < 10; x++)
    for (let y = 0; y < 44; y++)
      for (let z = -10; z < 10; z++) {
        const w = 10 - abs(y - 18) * 0.16 - (y > 34 ? (y - 34) * 0.75 : 0),
          q =
            max(abs(x + 0.5), abs(z + 0.5), (abs(x + 0.5) + abs(z + 0.5)) * 0.72) +
            noise(x * 0.4 + 9, y * 0.3 + z * 0.4) * 1.6;
        if (q < w && q > w - 2.4)
          v.set(
            x,
            y,
            z,
            ...(hash(x, y, z) > 0.72
              ? ['#e8fffc', 0.8]
              : hash(x, y, z) > 0.3
                ? ['#8fe4e4', 0.25]
                : ['#5cb8c4', 0.1]),
          );
      }
  const m = voxMat(0.085, { rough: 0.15, metal: 0.1, rim: '#8ff0e8' });
  m.transparent = true;
  m.opacity = 0.62;
  const r = mesh(v.geo(0.085), m);
  r.castShadow = false;
  r.visible = false;
  scene.add(r);
  coffin = { r, m };
}

export const encase = (d, k = 1) => {
  coffin.r.visible = true;
  coffin.r.position.copy(d.pos).setY(max(0, d.pos.y - 0.15));
  coffin.r.scale.setScalar(0.01);
  coffin.r.rotation.y = rand(6);
  coffin.k = k;
};

export const crackIce = (p, s) => {
  coffin.r.visible = false;
  sfx.glass(1);
  sfx.boom(0.6 * s);
  burst(p, (150 * s) | 0, PARTICLE.ice, 9 * s, { size: 0.17, life: 1.1, grav: -9, r: 0.7 });
  burst(p, (120 * s) | 0, PARTICLE.snow, 7 * s, { size: 0.13, life: 1.6, grav: -6, r: 0.7 });
};
