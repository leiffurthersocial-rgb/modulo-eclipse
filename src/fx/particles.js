import * as THREE from 'three';
import { PI, cos, exp, floor, lerp, min, random, sin, sqrt, vec3 } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';
import { addFx, flush, instanced } from './instancing.js';
import { screen } from '../render/screen.js';
import { settings } from '../core/settings.js';

// Kinds: colour ramps run bright to spent.  [r,g,b] in HDR, bloom does the rest.
const PARTICLES = [
  {
    name: 'ember',
    ramp: [
      [8, 4, 1],
      [7, 1.8, 0.2],
      [4, 0.6, 0.05],
      [0.8, 0.06, 0.01],
    ],
  },
  {
    name: 'dust',
    ramp: [
      [0.34, 0.28, 0.28],
      [0.27, 0.22, 0.23],
      [0.2, 0.16, 0.17],
      [0.13, 0.1, 0.11],
    ],
    soft: true,
    spin: 2,
  },
  {
    name: 'void',
    ramp: [
      [0.012, 0.004, 0.02],
      [0.02, 0.006, 0.035],
      [0.05, 0.01, 0.09],
      [0.6, 0.05, 1.4],
    ],
    soft: true,
    sway: 2.4,
  },
  {
    name: 'gold',
    ramp: [
      [8, 6.4, 3],
      [7, 4, 1],
      [4, 1.6, 0.2],
      [1, 0.2, 0.02],
    ],
  },
  {
    name: 'fume',
    ramp: [
      [0.75, 0.16, 0.6],
      [0.42, 0.1, 0.42],
      [0.2, 0.06, 0.24],
      [0.09, 0.03, 0.12],
    ],
    soft: true,
    sway: 1.6,
    spin: 1,
  },
  {
    name: 'snow',
    ramp: [
      [0.9, 1, 1],
      [0.85, 0.95, 0.98],
      [0.7, 0.85, 0.9],
      [0.5, 0.7, 0.75],
    ],
    sway: 2.4,
  },
  ...Object.values(ROSTER).map((f) => ({ name: f.id, ...f.particle })),
];

// Name to index, for example K.dust or K.volt
export const PARTICLE = Object.fromEntries(PARTICLES.map((p, i) => [p.name, i]));
const PN = 7000;
export const puffs = { n: 0, d: new Float32Array(PN * 13) };

// x y z vx vy vz age life size grav drag kind spin
const pA = { aP: new Float32Array(PN * 4), aC: new Float32Array(PN * 4) };
const pG = instanced(pA);

addFx(
  pG,
  new THREE.ShaderMaterial({
    vertexShader: `attribute vec4 aP,aC;varying vec3 c;
void main(){float a=aC.w;vec3 p=position*aP.w*smoothstep(.5,2.6,distance(aP.xyz,cameraPosition));float s=sin(a),k=cos(a);p.xz=mat2(k,s,-s,k)*p.xz;p.xy=mat2(k,s*.6,-s*.6,k)*p.xy;
vec3 n=normal;n.xz=mat2(k,s,-s,k)*n.xz;float L=max(max(aC.r,aC.g),aC.b);c=aC.rgb*(L>1.?1.:.55+.75*max(n.y,0.)+.3*max(-n.z,0.));
gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+p,1.);}`,
    fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
  }),
);

export const attractor = { on: 0, p: vec3() };

export function puff(x, y, z, vx, vy, vz, life, size, kind, grav = 0, drag = 1.5) {
  let i = puffs.n;
  if (i >= PN) i = floor(random() * PN);
  else puffs.n++;
  const d = puffs.d,
    o = i * 13;
  d[o] = x;
  d[o + 1] = y;
  d[o + 2] = z;
  d[o + 3] = vx;
  d[o + 4] = vy;
  d[o + 5] = vz;
  d[o + 6] = 0;
  d[o + 7] = life;
  d[o + 8] = size;
  d[o + 9] = grav;
  d[o + 10] = drag;
  d[o + 11] = kind;
  d[o + 12] = random() * 6;
}

export function burst(
  p,
  n,
  kind,
  sp = 6,
  { up = 0.4, size = 0.1, life = 0.7, grav = -6, drag = 2.2, r = 0.1, dir } = {},
) {
  for (let i = 0; i < n; i++) {
    const a = random() * PI * 2,
      c = random() * 2 - 1,
      s = sqrt(1 - c * c),
      q = sp * (0.25 + random() * random() * 1.1);
    let x = cos(a) * s,
      y = c,
      z = sin(a) * s;
    if (dir) {
      x = x * 0.55 + dir.x * 1.1;
      y = y * 0.55 + dir.y * 1.1;
      z = z * 0.55 + dir.z * 1.1;
    }
    puff(
      p.x + x * r,
      p.y + y * r,
      p.z + z * r,
      x * q,
      y * q + sp * up * random(),
      z * q,
      life * (0.4 + random() * 0.9),
      size * (0.4 + random() * 1.1),
      kind,
      grav,
      drag,
    );
  }
}

/** A shockwave: pushes every particle already in the air away from p. */
export function gust(p, r, f) {
  const d = puffs.d;
  for (let i = 0; i < puffs.n; i++) {
    const o = i * 13,
      x = d[o] - p.x,
      y = d[o + 1] - p.y,
      z = d[o + 2] - p.z,
      q = x * x + y * y + z * z;
    if (q > r * r) continue;
    const l = sqrt(q) + 0.3,
      k = (f * (1 - l / (r + 0.3))) / l;
    d[o + 3] += x * k;
    d[o + 4] += (y + 0.5) * k;
    d[o + 5] += z * k;
  }
}

export function stepPuffs(dt, t) {
  const d = puffs.d,
    P = pA.aP,
    C = pA.aC;
  for (let i = 0; i < puffs.n; i++) {
    let o = i * 13;
    if ((d[o + 6] += dt) >= d[o + 7]) {
      const l = --puffs.n * 13;
      if (l !== o) {
        d.copyWithin(o, l, l + 13);
        i--;
      }
      continue;
    }
    const f = exp(-d[o + 10] * dt),
      k = d[o + 11],
      Q = PARTICLES[k];
    d[o + 4] += d[o + 9] * dt;
    d[o + 3] *= f;
    d[o + 4] *= f;
    d[o + 5] *= f;
    if (attractor.on) {
      const X = attractor.p.x - d[o],
        Y = attractor.p.y - d[o + 1],
        Z = attractor.p.z - d[o + 2],
        r = X * X + Y * Y + Z * Z + 1;
      if (screen.hole && r - 1 < screen.hole.r ** 2 * 1.25) {
        d[o + 6] = 9;
        continue;
      }
      const g = (attractor.on * 60 * dt) / r ** 0.8;
      d[o + 3] += (X * 0.7 - Z * 0.6) * g;
      d[o + 4] += Y * 0.7 * g;
      d[o + 5] += (Z * 0.7 + X * 0.6) * g;
    }
    if (Q.sway) {
      const w = Q.sway;
      d[o + 3] += sin(d[o + 1] * 3.1 + t * 5 + d[o + 12]) * w * dt;
      d[o + 5] += cos(d[o] * 2.7 + t * 4 + d[o + 12] * 2) * w * dt;
    }
    d[o] += d[o + 3] * dt;
    d[o + 1] += d[o + 4] * dt;
    d[o + 2] += d[o + 5] * dt;
    if (d[o + 1] < 0.03 && d[o + 9] < 0 && d[o] * d[o] + d[o + 2] * d[o + 2] < 158) {
      d[o + 1] = 0.03;
      d[o + 4] *= -0.35;
      d[o + 3] *= 0.6;
      d[o + 5] *= 0.6;
    }
    const u = d[o + 6] / d[o + 7],
      q = u * 3,
      a = min(2, floor(q)),
      e = q - a,
      C0 = Q.ramp[a],
      C1 = Q.ramp[a + 1],
      j = i * 4;
    const sz =
      d[o + 8] * (Q.soft ? sin(min(1, u * 1.05 + 0.12) * PI) ** 0.6 : min(1, u * 9 + 0.3) * (1 - u * u));
    P[j] = d[o];
    P[j + 1] = d[o + 1];
    P[j + 2] = d[o + 2];
    P[j + 3] = sz;
    const fl = Q.flicker && !settings.calm ? 0.5 + random() : 1;
    C[j] = lerp(C0[0], C1[0], e) * fl;
    C[j + 1] = lerp(C0[1], C1[1], e) * fl;
    C[j + 2] = lerp(C0[2], C1[2], e) * fl;
    C[j + 3] = d[o + 12] + d[o + 6] * (Q.spin || 5);
  }
  flush(pG, puffs.n);
}

export const petals = (p, n, k, sp = 4) =>
  burst(p, n, k, sp, { size: 0.09, life: 1.1, grav: -0.6, drag: 1.6 });
