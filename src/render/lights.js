import * as THREE from 'three';
import { LIGHT } from '../fx/elements.js';
import { scene } from './renderer.js';
import { vec3 } from '../core/math.js';

export const sun = new THREE.DirectionalLight(0xffffff, 4);
export const SD = vec3(-0.42, 0.78, -0.75).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 3;
export const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1.4);
export const fill = new THREE.DirectionalLight(0xffe6d8, 1.0);
scene.add(sun, sun.target, hemi, fill, fill.target);

export const lamps = [...Array(6)].map(() => {
  const l = new THREE.PointLight(0xffffff, 0, 22, 1.7);
  l.life = 0;
  l.max = 1;
  l.pow = 0;
  scene.add(l);
  return l;
});

[sun, hemi, fill, ...lamps].forEach((l) => l.layers.enable(1));

export const lamp = (p, c, pow, life) => {
  let l = lamps.reduce((a, b) => (a.life < b.life ? a : b));
  l.position.copy(p);
  l.color.setRGB(...LIGHT[c]);
  l.pow = pow;
  l.life = l.max = life;
  return l;
};

fill.color.set('#ffd9d0');
