import * as THREE from 'three';
import { scene } from '../render/renderer.js';

export const boxG = new THREE.BoxGeometry(1, 1, 1);

export const instanced = (attrs, base = boxG) => {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  g.setAttribute('uv', base.attributes.uv);
  for (const k in attrs)
    g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k], 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  return g;
};

export const flush = (g, n) => {
  g.instanceCount = n;
  for (const k in g.attributes) {
    const a = g.attributes[k];
    if (a.isInstancedBufferAttribute) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = n > 0;
    }
  }
};

export const addFx = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.layers.enable(1);
  scene.add(o);
  return o;
};
