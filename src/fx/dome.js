import * as THREE from 'three';
import { PI, clamp, cos, hash, sin, sqrt, vec3 } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { tmp, tmpMatrix, tmpQuat, tmpScale } from '../core/scratch.js';
// The wall of a domain: black tiles that close over the arena, and fall apart when it ends
const N = 1700;
const R = 24;
const wall = new THREE.InstancedMesh(
  new THREE.BoxGeometry(2.1, 2.1, 0.5),
  new THREE.MeshStandardMaterial({ color: '#0b0a10', roughness: 0.35, metalness: 0.4, fog: false }),
  N,
);
wall.visible = false;
wall.frustumCulled = false;
wall.layers.enable(1);
scene.add(wall);

const Z = vec3(0, 0, 1);
const spots = [...Array(N)].map((_, i) => {
  // evenly spread from a little below the floor up to the crown
  const y = -0.5 + (1.5 * (i + 0.5)) / N,
    r = sqrt(1 - y * y),
    g = i * PI * (3 - sqrt(5)),
    n = vec3(cos(g) * r, y, sin(g) * r);
  return { n, y, h: hash(i, 7), q: new THREE.Quaternion().setFromUnitVectors(Z, n) };
});

/** `shut` 0 to 1 closes it from the ground up; `gone` 0 to 1 lets it fall outward in pieces. */
export function setDome(shut, gone = 0) {
  wall.visible = shut > 0 && gone < 1;
  if (!wall.visible) return;
  spots.forEach((s, i) => {
    const k = clamp((shut * 1.75 - (s.y + 0.5) / 1.5 - s.h * 0.22) * 4),
      f = clamp(gone * 1.5 - s.h * 0.5);
    tmp.copy(s.n).multiplyScalar(R + (1 - k) * 5 + f * 9);
    tmp.y -= f * f * 26;
    tmpQuat.copy(s.q);
    if (f) tmpQuat.multiply(turn.setFromAxisAngle(axis.set(s.h, 1 - s.h, 0.3).normalize(), f * 5));
    tmpScale.setScalar(k * (1 - f * 0.8));
    wall.setMatrixAt(i, tmpMatrix.compose(tmp, tmpQuat, tmpScale));
  });
  wall.instanceMatrix.needsUpdate = true;
}
const turn = new THREE.Quaternion();
const axis = vec3();
