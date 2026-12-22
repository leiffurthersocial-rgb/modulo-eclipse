import * as THREE from 'three';
import { LIGHT, SCORCH } from './elements.js';
import { PARTICLE, burst } from './particles.js';
import { ROSTER } from '../fighters/roster.js';
import { addFx, flush, instanced } from './instancing.js';
import { crater, wave } from '../world/floor.js';
import { flash } from '../render/screen.js';
import { glow } from './halos.js';
import { lamp } from '../render/lights.js';
import { abs, rand, random, vec3 } from '../core/math.js';
import { rubble } from './debris.js';
import { settings } from '../core/settings.js';
import { sfx } from '../audio/sfx.js';

// Lightning: jagged paths of square bars that re-fork every few frames
const BN = 2600;
export const bolts = [];
const bA = { aA: new Float32Array(BN * 4), aB: new Float32Array(BN * 4), aC: new Float32Array(BN * 4) };
const bG = instanced(bA, new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5));

addFx(
  bG,
  new THREE.ShaderMaterial({
    vertexShader: `attribute vec4 aA,aB,aC;varying vec3 c;void main(){vec3 d=aB.xyz-aA.xyz;float l=max(length(d),.0001);vec3 z=d/l,x=normalize(cross(z,abs(z.y)>.9?vec3(1,0,0):vec3(0,1,0))),y=cross(z,x);
vec3 p=aA.xyz+(x*position.x+y*position.y)*aA.w+z*position.z*(l+aA.w*.3);c=aC.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
  }),
);

const snap = (x, c) => Math.round(x / c) * c;

function stairs(S, a, b, w) {
  let p = a;
  for (const k of random() < 0.5 ? 'yxz' : 'xzy') {
    if (abs(p[k] - b[k]) < 1e-4) continue;
    const q = p.clone();
    q[k] = b[k];
    S.push([p, q, w]);
    p = q;
  }
}

function forge(b) {
  const S = [],
    A = b.a.isVector3 ? b.a : b.a(),
    B = b.b.isVector3 ? b.b : b.b(),
    L = A.distanceTo(B);
  const path = (p, q, j, w, dep) => {
    let P = [p.clone(), q.clone()],
      m = j;
    const it = dep ? 2 : L > 6 ? 5 : L > 2 ? 4 : 3;
    for (let i = 0; i < it; i++) {
      const Q = [P[0]];
      for (let k = 1; k < P.length; k++) {
        const c = P[k - 1].clone().lerp(P[k], 0.35 + random() * 0.3);
        c.x += (random() - 0.5) * m;
        c.y += (random() - 0.5) * m;
        c.z += (random() - 0.5) * m;
        Q.push(c, P[k]);
      }
      P = Q;
      m *= 0.54;
    }
    // It climbs in steps along the axes, like everything built of cubes. Threads stay straight
    const cell = b.j < 0.03 ? 0 : L > 2 ? 0.16 : 0.08;
    if (cell) for (const q of P) q.set(snap(q.x, cell), snap(q.y, cell), snap(q.z, cell));
    for (let k = 1; k < P.length; k++) {
      const W = w * (dep ? 1 - (k / P.length) * 0.6 : 1);
      if (cell) stairs(S, P[k - 1], P[k], W);
      else S.push([P[k - 1], P[k], W]);
      if (dep < 2 && random() < b.fork * (dep ? 0.4 : 1)) {
        const d = P[k]
          .clone()
          .sub(P[k - 1])
          .normalize()
          .multiplyScalar(L * rand(0.08, 0.24));
        d.x += (random() - 0.5) * L * 0.22;
        d.y += (random() - 0.5) * L * 0.16;
        d.z += (random() - 0.5) * L * 0.22;
        path(P[k], P[k].clone().add(d), m * 4 + j * 0.25, w * 0.5, dep + 1);
      }
    }
  };
  path(A, B, b.j * L, b.w, 0);
  b.S = S;
}

export function bolt(a, b, o = {}) {
  const x = { a, b, w: 0.05, j: 0.22, fork: 0.07, life: 0.22, t: 0, r: 0, c: 'volt', hdr: 9, ...o };
  forge(x);
  bolts.push(x);
  return x;
}

export function stepBolts(dt) {
  let n = 0;
  for (let i = bolts.length; i--;) {
    const b = bolts[i];
    b.t += dt;
    b.r += dt;
    if (b.t > b.life) {
      bolts.splice(i, 1);
      continue;
    }
    if (b.r > 0.045) {
      b.r = 0;
      forge(b);
    }
    const f = (1 - b.t / b.life) ** 0.6 * b.hdr * (settings.calm ? 0.6 : 0.7 + random() * 0.5),
      c = LIGHT[b.c],
      W = ROSTER[b.c]?.whiteBolts ? 0.45 : 0.12;
    for (const [p, q, w] of b.S) {
      if (n >= BN) break;
      const j = n++ * 4;
      bA.aA.set([p.x, p.y, p.z, w * (0.5 + 0.5 * (1 - b.t / b.life))], j);
      bA.aB.set([q.x, q.y, q.z, 0], j);
      bA.aC[j] = (c[0] + W) * f;
      bA.aC[j + 1] = (c[1] + W * 0.8) * f;
      bA.aC[j + 2] = (c[2] + W) * f;
    }
  }
  flush(bG, n);
}

export const strikeBolt = (p, w = 0.16, o = {}) => {
  const top = vec3(p.x + rand(-3, 3), 24, p.z + rand(-3, 3));
  bolt(top, vec3(p.x, 0.05, p.z), { w, life: 0.42, j: 0.1, fork: 0.13, ...o });
  bolt(top, vec3(p.x, 0.05, p.z), { w: w * 0.5, life: 0.34, j: 0.16, fork: 0.1 });
  flash('volt', 0.8);
  lamp(vec3(p.x, 1.4, p.z), 'volt', 220, 0.4);
  glow(vec3(p.x, 0.6, p.z), 6, 'volt', 1.2, 0.25);
  crater(p.x, p.z, 1.1, 0.13, 1.3, SCORCH.volt);
  rubble(p, 12, 5, 8);
  wave(p, 0.25);
  burst(vec3(p.x, 0.2, p.z), 40, PARTICLE.volt, 9, { size: 0.1 });
  sfx.thunder(0.7);
};

export const thread = (a, b, life = 0.3, w = 0.022, c = 'blood') =>
  bolt(a, b, { w, life, j: 0.012, fork: 0, c, hdr: 7 });
