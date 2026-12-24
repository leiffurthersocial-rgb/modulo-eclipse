import * as THREE from 'three';
import { clamp, max, min, vec3 } from '../core/math.js';
import { tmp } from '../core/scratch.js';
import { TINT } from './elements.js';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE } from '../render/uniforms.js';
// Ribbons of light behind weapons, fists and feet. They only show when the limb is really fast.
const SAMPLES = 10;
const STEPS = 5;
const ROWS = (SAMPLES - 1) * STEPS + 1;
const FADE = 0.17;

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader:
    'attribute vec4 aQ;uniform vec3 uC;varying vec4 q;void main(){q=aQ;gl_Position=projectionMatrix*viewMatrix*vec4((floor(position*11.)+.5)/11.,1.);}',
  fragmentShader: `varying vec4 q;uniform vec3 uC;${GLSL_NOISE}
void main(){float s=floor(q.x*7.)/7.,u=floor(q.y*30.)/30.;float a=q.z*(.12+pow(max(s,0.),2.5)*1.5)*step(h2(vec2(s*31.,u*57.)),q.z*1.3);
 if(a<.01)discard;gl_FragColor=vec4((uC*2.4+vec3(.22)*step(.84,s))*a,1.);}`,
});

const index = [];
for (let i = 0; i < ROWS - 1; i++) {
  const a = i * 2;
  index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
}

const spline = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export class Trail {
  /** tip and base are points in the space of `node` */
  constructor(node, tip, base, c) {
    Object.assign(this, { node, tip, base, n: 0, last: vec3(), live: 0 });
    // Newest first: tip xyz, base xyz, strength, age
    this.s = new Float32Array(SAMPLES * 8);
    this.p = new Float32Array(ROWS * 6);
    this.q = new Float32Array(ROWS * 8);
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aQ', new THREE.BufferAttribute(this.q, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    this.m = material.clone();
    this.m.uniforms = { uC: { value: vec3(...TINT[c]) } };
    this.o = new THREE.Mesh(g, this.m);
    this.o.frustumCulled = false;
    this.o.renderOrder = 4;
    this.o.visible = false;
    scene.add(this.o);
  }
  reset() {
    this.n = 0;
    this.o.visible = false;
  }
  update(dt, shown) {
    if (dt <= 0) return;
    if (!shown) return this.reset();
    const s = this.s;
    tmp.copy(this.tip).applyMatrix4(this.node.matrixWorld);
    const d = tmp.distanceTo(this.last);
    this.last.copy(tmp);
    // A jump this long is a teleport
    if (d > 2.6) return this.reset();
    const speed = d / dt;
    if (dt > 0.003 || this.n === 0) {
      s.copyWithin(8, 0, (SAMPLES - 1) * 8);
      this.n = min(SAMPLES, this.n + 1);
    }
    s[0] = tmp.x;
    s[1] = tmp.y;
    s[2] = tmp.z;
    tmp.copy(this.base).applyMatrix4(this.node.matrixWorld);
    s[3] = tmp.x;
    s[4] = tmp.y;
    s[5] = tmp.z;
    s[6] = clamp((speed - 9) / 16);
    s[7] = 0;
    let any = 0;
    for (let i = 0; i < this.n; i++) {
      s[i * 8 + 7] += dt;
      any = max(any, s[i * 8 + 6] * (1 - s[i * 8 + 7] / FADE));
    }
    this.o.visible = any > 0.02 && this.n > 2;
    if (!this.o.visible) return;
    const N = this.n;
    let r = 0;
    for (let i = 0; i < N - 1; i++) {
      const A = max(0, i - 1) * 8,
        B = i * 8,
        C = (i + 1) * 8,
        D = min(N - 1, i + 2) * 8;
      for (let k = 0; k < STEPS; k++, r++)
        this.row(r, A, B, C, D, k / STEPS, (i + k / STEPS) / (SAMPLES - 1));
    }
    const E = (N - 1) * 8;
    this.row(r++, E, E, E, E, 0, 1);
    this.g.setDrawRange(0, (r - 1) * 6);
    this.g.attributes.position.needsUpdate = this.g.attributes.aQ.needsUpdate = true;
  }
  row(r, A, B, C, D, t, u) {
    const s = this.s,
      a = max(
        0,
        (s[B + 6] + (s[C + 6] - s[B + 6]) * t) * (1 - (s[B + 7] + (s[C + 7] - s[B + 7]) * t) / FADE),
      );
    for (let e = 0; e < 2; e++) {
      for (let x = 0; x < 3; x++) {
        const j = e * 3 + x;
        this.p[r * 6 + j] = spline(s[A + j], s[B + j], s[C + j], s[D + j], t);
      }
      const o = r * 8 + e * 4;
      this.q[o] = 1 - e;
      this.q[o + 1] = u;
      this.q[o + 2] = a;
    }
  }
  dispose() {
    scene.remove(this.o);
    this.g.dispose();
    this.m.dispose();
  }
}
