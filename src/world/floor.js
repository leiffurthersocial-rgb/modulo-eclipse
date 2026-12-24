import * as THREE from 'three';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE, GLSL_SANE, uniforms } from '../render/uniforms.js';
import { PI, abs, atan2, clamp, color, cos, exp, floor, hash, hypot, max, min } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';

// Floor: 7,800 separate stone columns, so waves run through it and blows leave craters.
const CELL = 0.25;
export const FLOOR_RADIUS = 12.6;
const floorCells = [];
const floorIx = new Map();
export const reflectionTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });

export const floorUniforms = {
  tR: { value: reflectionTarget.texture },
  uRM: { value: new THREE.Matrix4() },
  uW: { value: [...Array(6)].map(() => new THREE.Vector4(0, 0, 0, 0)) },
  uRf: { value: 1 },
  // How wet the stone is, how bright the runes lie when nobody stands on them, and what grows on it
  uWet: { value: 0 },
  uRl: { value: 0.35 },
  uMs: { value: 0 },
  uMc: { value: new THREE.Color() },
  uK: { value: Object.values(ROSTER).map((f) => color(f.scorch)) },
  uSec: { value: [0, 0, 0, 0, 0, 0] },
  uPull: { value: new THREE.Vector4(0, 0, 3, 0) },
  // A Chladni pattern: centre x, z, strength; wave numbers n, m; colour
  uCy: { value: new THREE.Vector3() },
  uCyN: { value: new THREE.Vector2(1, 3) },
  uCyC: { value: new THREE.Vector3() },
  // Where the fighters stand (x, z, strength) and the colour they lend the runes
  uFp: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  uFc: { value: [new THREE.Vector3(), new THREE.Vector3()] },
};

let floorMesh;
let floorFx;

/** Which stone of the pattern a column belongs to: its random number, extra height and kind. */
function slab(X, Z, r, x, z) {
  const a = atan2(Z, X),
    ring = floor(r / 1.55),
    seg = floor(((a + PI) / (2 * PI)) * max(6, floor(ring * 7)) + ring * 0.5),
    band = (r > 4.6 && r < 5.35) || (r > 10.4 && r < 11.3) || r < 0.8,
    sp = (abs((((((a / (2 * PI)) * 12 + 0.5) % 1) + 1) % 1) - 0.5) * r * 2 * PI) / 12,
    bed =
      (r > 5.6 && r < 9.8 && sp < 0.14 && hash(floor(r * 2), floor(a * 2 + 9)) > 0.28) ||
      (r > 10.7 && r < 10.98 && hash(floor(a * 9), 3) > 0.3) ||
      (r > 1.5 && r < 1.76);
  return [
    hash(ring, seg),
    band ? 0.015 : 0,
    bed ? 'bed' : band ? 'band' : abs(r / 1.55 - ring) < 0.09 ? 'joint' : 'pave',
  ];
}

/** Lays the floor in the colours of an arena, see world/arenas.js. */
export function pave(f) {
  const c = new THREE.Color();
  floorCells.forEach(([X, Z, r, x, z], i) => {
    const [seg, , kind] = slab(X, Z, r, x, z);
    c.set(f[kind]).multiplyScalar(0.8 + seg * 0.35 + (hash(x, z) - 0.5) * 0.13);
    floorMesh.setColorAt(i, c);
  });
  floorMesh.instanceColor.needsUpdate = true;
  floorUniforms.uWet.value = f.wet;
  floorUniforms.uMs.value = f.moss ? 1 : 0;
  if (f.moss) floorUniforms.uMc.value.set(f.moss);
}

{
  for (let x = -52; x < 52; x++)
    for (let z = -52; z < 52; z++) {
      const X = (x + 0.5) * CELL,
        Z = (z + 0.5) * CELL,
        r = hypot(X, Z);
      if (r < FLOOR_RADIUS + hash(x, z) * 0.35 - 0.2) floorCells.push([X, Z, r, x, z]);
    }
  const n = floorCells.length,
    g = new THREE.BoxGeometry(CELL, 1.1, CELL).translate(0, -0.55, 0),
    glow = new Float32Array(n);
  floorFx = new Float32Array(n * 4);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.12 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, floorUniforms, { uT: uniforms.uT, uRune: uniforms.uRune });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aFx;attribute float aG;varying float vH,vK,vG,vC;varying vec3 vLp,vLn;uniform vec4 uW[6],uPull;uniform vec3 uCy;uniform vec2 uCyN;uniform float uT,uSec[6];',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec2 o=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float yy=-aFx.x;
for(int i=0;i<6;i++){float d=distance(o,uW[i].xy)-uW[i].z;yy+=uW[i].w*exp(-d*d*2.4);}
float hr=fract(sin(dot(o,vec2(12.9898,78.233)))*43758.5453);float ss=uSec[int(mod(floor((atan(o.y,o.x)/6.28318+.5)*6.),6.))];
if(ss>0.&&length(o)>11.+hr*.45){float q=max(uT-ss-hr*1.1,0.);yy-=min(q*q*9.,40.);}
yy+=uPull.w*exp(-dot(o-uPull.xy,o-uPull.xy)/(uPull.z*uPull.z))*(.35+1.3*hr*hr);
vC=0.;if(uCy.z>.002){vec2 q=(o-uCy.xy)*.2493;float f=cos(uCyN.x*q.x)*cos(uCyN.y*q.y)-cos(uCyN.y*q.x)*cos(uCyN.x*q.y);
float on=uCy.z*smoothstep(13.,9.,length(o));vC=smoothstep(.24,.05,abs(f))*on;yy+=vC*.24+f*sin(uT*21.)*.05*on;}
transformed.y+=yy;vH=aFx.y*exp(-max(uT-aFx.z,0.)*.33);vK=aFx.w;vG=aG;vLp=position/${CELL}+.5;vLn=normal;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vH,vK,vG,vC;varying vec3 vLp,vLn;uniform vec3 uCyC;uniform mat3 normalMatrix;uniform sampler2D tR;uniform mat4 uRM;uniform vec3 uK[${Object.keys(ROSTER).length}],uRune,uFp[2],uFc[2];uniform float uT,uRf,uWet,uRl,uMs;uniform vec3 uMc;vec3 pert;${GLSL_NOISE}${GLSL_SANE}`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
vec3 fr=fract(vLp)-.5;float bf=1.-smoothstep(.1,.45,max(fwidth(vLp.x),fwidth(vLp.z)));pert=smoothstep(.38,.5,abs(fr))*sign(fr)*(1.-abs(vLn))*bf;normal=normalize(normal+normalMatrix*pert*.7);`,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uMc*(.7+.6*h2(floor(vFW.xz*4.))),uMs*smoothstep(.5,.62,fb(vFW.xz*.5+7.)+.08*h2(floor(vFW.xz*4.)))*(1.-vG));',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float wet=smoothstep(.36,.62,fb(vFW.xz*.33+3.)+uWet);float roughnessFactor=mix(.78,.22,wet);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 kc=uK[int(vK+.5)],rn=uRune;vec3 sp=vec3(0.);
for(int i=0;i<2;i++){float fd=distance(vFW.xz,uFp[i].xy);float q=uFp[i].z*exp(-fd*fd*.22);rn=mix(rn,uFc[i]*5./max(uRl,.2),min(q*1.4,.92));sp+=uFc[i]*q*exp(-fd*1.1)*(.5+.5*step(.55,n2(vFW.xz*4.-uT*.8)));}
totalEmissiveRadiance+=sp*.2*step(.5,vLn.y)+uCyC*vC*(vLn.y>.5?1.5:.5);float cr=n2(vFW.xz*5.+vFW.y*3.);
totalEmissiveRadiance+=kc*vH*(.25+3.*smoothstep(.45,.9,cr))*(vLn.y>.5?1.:2.2)+rn*vG*(uRl+.5*uRl*sin(uT*1.4-length(vFW.xz)*1.3))*step(.5,vLn.y);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
if(vLn.y>.5&&uRf>.5){vec4 rp=uRM*vec4(vFW,1.);vec2 ru=rp.xy/rp.w+pert.xz*.012;vec3 rc=vec3(0.);
for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*mix(.018,.004,wet);rc+=min(sane(texture2D(tR,ru+o).rgb),vec3(6.));}
float fz=pow(clamp(1.-dot(normalize(cameraPosition-vFW),vec3(0,1,0)),0.,1.),4.);gl_FragColor.rgb+=rc*.2*mix(.05,.8,fz)*mix(.3,1.,wet);}`,
      );
  };
  floorMesh = new THREE.InstancedMesh(g, m, n);
  floorMesh.receiveShadow = true;
  floorMesh.frustumCulled = false;
  const q = new THREE.Matrix4();
  floorCells.forEach(([X, Z, r, x, z], i) => {
    floorIx.set(x * 1000 + z, i);
    const [seg, y, kind] = slab(X, Z, r, x, z);
    if (kind == 'bed') glow[i] = 1;
    floorMesh.setMatrixAt(i, q.makeTranslation(X, y + (seg - 0.5) * 0.035, Z));
  });
  g.setAttribute('aFx', new THREE.InstancedBufferAttribute(floorFx, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aG', new THREE.InstancedBufferAttribute(glow, 1));
  scene.add(floorMesh);
}

// Floor waves, craters and scorch
const waves = [];

/** Runes near a fighter burn in their colour, brighter as their energy fills. */
export function lightRunes(f, i) {
  const on = f.root.visible ? (0.35 + 0.65 * (f.en / 100) + f.unb * 0.4) / (1 + f.pos.y * f.pos.y * 0.3) : 0;
  floorUniforms.uFp.value[i].set(f.pos.x, f.pos.z, on);
  floorUniforms.uFc.value[i].set(...f.K.light);
}

export const wave = (p, amp = 0.4, sp = 11, far = 13) => {
  if (waves.length > 5) waves.shift();
  waves.push({ x: p.x, z: p.z, r: 0.2, amp, sp, far });
};

/** How far waves are lifting the floor here, as the vertex shader has it. */
export function swell(x, z) {
  let y = 0;
  for (const w of waves) {
    const d = hypot(x - w.x, z - w.z) - w.r;
    y += w.amp * (1 - w.r / w.far) ** 1.3 * exp(-d * d * 2.4);
  }
  return y;
}

const plate = { amp: 0, to: 0, hold: 0 };

/** Iron filings on a humming plate: ridges and light gather in a pattern across the arena. */
export function filings(p, n, m, amp = 1, c = 'metal', hold = 0.5) {
  floorUniforms.uCy.value.set(p.x, p.z, plate.amp);
  floorUniforms.uCyN.value.set(n, m);
  floorUniforms.uCyC.value.set(...ROSTER[c].light);
  plate.to = amp;
  plate.hold = hold;
}

export function stepWaves(dt) {
  if ((plate.hold -= dt) < 0) plate.to = 0;
  plate.amp += (plate.to - plate.amp) * (1 - exp(-dt * (plate.to ? 14 : 2.6)));
  floorUniforms.uCy.value.z = plate.amp;
  for (let i = waves.length; i--;) {
    const w = waves[i];
    w.r += w.sp * dt;
    if (w.r > w.far) waves.splice(i, 1);
  }
  floorUniforms.uW.value.forEach((q, i) => {
    const w = waves[i];
    w ? q.set(w.x, w.z, w.r, w.amp * (1 - w.r / w.far) ** 1.3) : q.set(0, 0, 0, 0);
  });
}

export function crater(x, z, r, deep = 0.3, heat = 1, kind = 0) {
  const R = floor(r / CELL) + 2,
    cx = floor(x / CELL),
    cz = floor(z / CELL);
  for (let i = -R; i <= R; i++)
    for (let j = -R; j <= R; j++) {
      const k = floorIx.get((cx + i) * 1000 + cz + j);
      if (k === undefined) continue;
      const c = floorCells[k],
        d = hypot(c[0] - x, c[1] - z) / r;
      if (d > 1.25) continue;
      const h = hash(c[3], c[4]),
        o = k * 4,
        f = d < 1 ? 1 - d * d : 0;
      let q = f * deep * (0.55 + h * 0.8);
      if (d > 0.8) q -= (1 - abs(d - 1) * 4) * deep * 0.5 * h;
      floorFx[o] = clamp(floorFx[o] + q, -0.3, 0.85);
      const old = floorFx[o + 1] * exp(-(uniforms.uT.value - floorFx[o + 2]) * 0.33);
      floorFx[o + 1] = min(1.7, max(old, heat * max(0, 1.15 - d) * (0.5 + h)));
      floorFx[o + 2] = uniforms.uT.value;
      floorFx[o + 3] = kind;
    }
  floorMesh.geometry.attributes.aFx.needsUpdate = true;
}

let healing = 0;

export const healFloor = () => {
  healing = 1.2;
};

export function stepHeal(dt) {
  if (healing <= 0) return;
  healing -= dt;
  for (let i = 0; i < floorFx.length; i += 4) {
    floorFx[i] *= healing <= 0 ? 0 : exp(-dt * 5);
    if (healing <= 0) floorFx[i + 1] = 0;
  }
  floorMesh.geometry.attributes.aFx.needsUpdate = true;
}

/** How far the plate swings at (x, z) from the middle of the pattern; 0 on its lines. */
export const plateAt = (x, z, n, m) =>
  cos(n * x * 0.2493) * cos(m * z * 0.2493) - cos(m * x * 0.2493) * cos(n * z * 0.2493);
