import * as THREE from 'three';
import { TINT } from './elements.js';
import { addFx, flush, instanced } from './instancing.js';

// Light around things, in squares like everything else
const SN = 160;
const halos = [];
const sA = { aP: new Float32Array(SN * 4), aC: new Float32Array(SN * 4) };
const sG = instanced(sA, new THREE.PlaneGeometry(1, 1));

addFx(
  sG,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      'attribute vec4 aP,aC;varying vec4 c;varying vec2 u;void main(){u=uv*2.-1.;c=aC;vec4 m=viewMatrix*vec4(aP.xyz,1.);m.xy+=position.xy*aP.w;m.z+=min(aP.w*.25,.8);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec4 c;varying vec2 u;void main(){vec2 b=(floor(u*7.)+.5)/7.;float r=mix(length(b),max(abs(b.x),abs(b.y)),.25);float a=pow(max(1.-r,0.),2.4)*.85+pow(max(1.-length(u),0.),2.4)*.15;gl_FragColor=vec4(c.rgb*a*c.a,1.);}',
  }),
).renderOrder = 5;

export const glow = (p, size, c, a = 1, life = 0) => {
  if (halos.length < SN) halos.push({ p: p.clone(), size, c: TINT[c], a, life, t: 0 });
};

export function ageHalos(dt) {
  for (let i = halos.length; i--;) {
    const q = halos[i];
    q.t += dt;
    if (q.t >= q.life) halos.splice(i, 1);
  }
}

export function stepHalos() {
  let n = 0;
  for (const q of halos) {
    if (n >= SN) break;
    const j = n++ * 4,
      f = q.life ? (1 - q.t / q.life) ** 1.5 : 1;
    sA.aP.set([q.p.x, q.p.y, q.p.z, q.size * 2 * (q.life ? 0.7 + (0.6 * q.t) / q.life : 1)], j);
    sA.aC.set([...q.c, q.a * f * 0.6], j);
  }
  flush(sG, n);
}
