import * as THREE from 'three';
import { vec3 } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';
import { TINT } from './elements.js';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE } from '../render/uniforms.js';
// A still picture of a fighter in light, left behind where they just were
const images = [];
// Materials are kept and used again: a new one each time would make the graphics card stutter
const spare = [];

const imageMaterial = (c, dark) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uC: { value: vec3(...TINT[c]) }, uA: { value: 1 }, uB: { value: dark ? 1 : 0 } },
    vertexShader:
      'varying vec3 n,v,l;void main(){l=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 n,v,l;uniform vec3 uC;uniform float uA,uB;${GLSL_NOISE}
void main(){if(h2(floor(l.xy*19.)+floor(l.z*19.)*7.)>uA*1.3)discard;float f=pow(max(1.-abs(dot(normalize(n),normalize(v))),0.),1.5);
 gl_FragColor=uB>.5?vec4(uC*f*2.,uA*.8):vec4(uC*(.22+f*1.7)*uA,1.);}`,
  });

export function afterimage(f, life = 0.35, c = f.c) {
  if (images.length > 9) drop(images.shift());
  f.root.updateMatrixWorld(true);
  const g = new THREE.Group(),
    dark = ROSTER[c].darkBlade,
    m = spare.pop() ?? imageMaterial(c, dark);
  m.blending = dark ? THREE.NormalBlending : THREE.AdditiveBlending;
  m.uniforms.uC.value.set(...TINT[c]);
  m.uniforms.uA.value = 1;
  m.uniforms.uB.value = dark ? 1 : 0;
  f.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const q = new THREE.Mesh(o.geometry, m);
    q.matrixAutoUpdate = false;
    q.matrix.copy(o.matrixWorld);
    g.add(q);
  });
  scene.add(g);
  images.push({ g, m, t: 0, life });
}

function drop(q) {
  scene.remove(q.g);
  spare.push(q.m);
}

export function clearImages() {
  images.forEach(drop);
  images.length = 0;
}

export function stepImages(dt) {
  for (let i = images.length; i--;) {
    const q = images[i];
    q.t += dt;
    q.m.uniforms.uA.value = 1 - q.t / q.life;
    if (q.t >= q.life) {
      drop(q);
      images.splice(i, 1);
    }
  }
}
