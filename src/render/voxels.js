import * as THREE from 'three';
import { color, hash } from '../core/math.js';
import { GLSL_SUN, uniforms } from './uniforms.js';

export class Vox {
  constructor() {
    this.m = new Map();
  }
  k(x, y, z) {
    return ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
  }
  set(x, y, z, c, e = 0) {
    c === null ? this.m.delete(this.k(x, y, z)) : this.m.set(this.k(x, y, z), [x, y, z, c, e]);
    return this;
  }
  has(x, y, z) {
    return this.m.has(this.k(x, y, z));
  }
  box(x0, y0, z0, x1, y1, z1, c, e = 0) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) {
          const r = typeof c == 'function' ? c(x, y, z) : c;
          if (r === undefined) continue;
          Array.isArray(r) ? this.set(x, y, z, r[0], r[1]) : this.set(x, y, z, r, e);
        }
    return this;
  }
  // centred slab: width w, depth d
  cb(w, y0, y1, d, c, e = 0, zo = 0) {
    return this.box(-w / 2, y0, -(d >> 1) + zo, w / 2 - 1, y1, -(d >> 1) + d - 1 + zo, c, e);
  }
  round(w, y0, y1, d, zo = 0) {
    for (const x of [-w / 2, w / 2 - 1])
      for (const z of [-(d >> 1) + zo, -(d >> 1) + d - 1 + zo])
        for (let y = y0; y <= y1; y++) this.set(x, y, z, null);
    return this;
  }
  mirror() {
    const n = new Vox();
    for (const [x, y, z, c, e] of this.m.values()) n.set(-1 - x, y, z, c, e);
    return n;
  }
  geo(s, jit = 0.09) {
    const P = [],
      N = [],
      C = [],
      E = [],
      I = [],
      tc = new THREE.Color(),
      cache = {};
    const D = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    this.pts = [];
    for (const [x, y, z, c, e] of this.m.values()) {
      const base = (cache[c] ??= tc.set(c).toArray()),
        j = 1 + (hash(x, y, z) - 0.5) * jit * 2;
      let vis = false;
      for (const n of D) {
        if (this.has(x + n[0], y + n[1], z + n[2])) continue;
        vis = true;
        const a = n[0] ? 0 : n[1] ? 1 : 2,
          u = (a + 1) % 3,
          w = (a + 2) % 3,
          b = P.length / 3,
          ao = [];
        for (const [du, dw] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]) {
          const p = [x, y, z];
          p[u] += du;
          p[w] += dw;
          if (n[a] > 0) p[a]++;
          P.push(p[0] * s, p[1] * s, p[2] * s);
          N.push(...n);
          E.push(e);
          const q = [x + n[0], y + n[1], z + n[2]],
            q1 = [...q],
            q2 = [...q],
            q3 = [...q];
          q1[u] += du * 2 - 1;
          q2[w] += dw * 2 - 1;
          q3[u] += du * 2 - 1;
          q3[w] += dw * 2 - 1;
          const s1 = this.has(...q1),
            s2 = this.has(...q2),
            o = s1 && s2 ? 0 : 3 - s1 - s2 - this.has(...q3);
          ao.push(o);
          const f = j * (e ? 1 : [0.42, 0.62, 0.82, 1][o]);
          C.push(base[0] * f, base[1] * f, base[2] * f);
        }
        const fl = ao[0] + ao[2] < ao[1] + ao[3],
          q = fl ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
        if (n[a] < 0) q.reverse();
        for (const i of q) I.push(b + i);
      }
      if (vis) this.pts.push([(x + 0.5) * s, (y + 0.5) * s, (z + 0.5) * s]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1));
    g.setIndex(I);
    g.pts = this.pts;
    g.s = s;
    return g;
  }
}

// Standard PBR plus: bevelled cube edges, glowing voxels, voxel-by-voxel dissolve, rim light.
export function voxMat(s, o = {}) {
  const u = {
    uVs: { value: s },
    uGlow: { value: o.glow ?? 1 },
    uFlash: { value: color(0) },
    uDis: { value: 0 },
    uDisC: { value: color('#fff') },
    uRim: { value: color(o.rim ?? 0) },
    uTint: { value: color('#fff') },
    uBev: { value: o.bev ?? 1 },
    uT: uniforms.uT,
    uCor: uniforms.uCor,
  };
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: o.rough ?? 0.62,
    metalness: o.metal ?? 0.08,
  });
  m.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aE;varying float vE;varying vec3 vLp,vLn;uniform float uVs;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aE;vLp=position/uVs;vLn=normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vE;varying vec3 vLp,vLn;uniform mat3 normalMatrix;uniform float uGlow,uDis,uBev,uT;uniform vec3 uFlash,uDisC,uRim,uTint,uCor;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        'float hs=h3(floor(vLp-vLn*.5)+200.);if(hs<uDis)discard;\n// Whatever is about to fill the lens breaks up instead\nif(h3(floor(vLp*4.)+9.)>smoothstep(.5,1.7,vViewPosition.z))discard;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb*=uTint*(1.-.8*step(.01,vE));',
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
vec3 fr=fract(vLp)-.5,fq=fwidth(vLp);float bf=uBev*(1.-smoothstep(.12,.5,max(fq.x,max(fq.y,fq.z))));
normal=normalize(normal+normalMatrix*(smoothstep(.33,.5,abs(fr))*sign(fr)*(1.-abs(vLn)))*bf*.38);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float fre=max(1.-abs(dot(normal,normalize(vViewPosition))),0.);
totalEmissiveRadiance+=vColor.rgb*vE*uGlow*(.78+.3*sin(uT*4.+hs*25.))+uFlash*(.18+1.5*fre)
+uDisC*(1.-smoothstep(0.,.18,hs-uDis))*step(.001,uDis)*4.+uRim*pow(fre,2.5)
+uCor*pow(fre,3.)*smoothstep(-.1,.7,dot(normal,(viewMatrix*vec4(${GLSL_SUN},0.)).xyz))*.55;`,
      );
  };
  m.customProgramCacheKey = () => 'vox';
  return m;
}

export const mesh = (g, m, l = 1) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  if (l) o.layers.enable(1);
  return o;
};
