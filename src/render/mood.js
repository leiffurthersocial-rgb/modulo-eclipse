import * as THREE from 'three';
import { scene } from './renderer.js';
import { GLSL_SUN, uniforms } from './uniforms.js';
import { ROSTER } from '../fighters/roster.js';
import { ARENAS } from '../world/arenas.js';
import { color, exp, lerp } from '../core/math.js';
import { fill, hemi, sun } from './lights.js';

// The whole world changes with whoever is in control of the fight.
const makeMood = (top, hor, ca, cb, cor, key, ki, sky, gnd, hi) => ({
  top: color(top),
  hor: color(hor),
  ca: color(ca),
  cb: color(cb),
  cor: color(cor),
  key: color(key),
  ki,
  sky: color(sky),
  gnd: color(gnd),
  hi,
});

// 'home' is the sky of the place itself, between the moments when someone holds it
const MOODS = { home: makeMood(...ARENAS.temple.skies[0].mood) };

export let homeSky = 0;
export const setHome = (k, i = 0) => {
  homeSky = i;
  MOODS.home = makeMood(...ARENAS[k].skies[i].mood);
};

for (const k in ROSTER) {
  MOODS[k] = makeMood(...ROSTER[k].mood);
  // Inside a domain the world has other colours
  if (ROSTER[k].domain) MOODS[k + ' domain'] = makeMood(...ROSTER[k].domain);
}

const mood = {};

for (const k in MOODS.home) mood[k] = MOODS.home[k].clone ? MOODS.home[k].clone() : MOODS.home[k];

let moodTo = 'home';
let moodK = 1.2;

export const currentMood = () => moodTo;

export const setMood = (m, k = 1.6) => {
  moodTo = m;
  moodK = k;
};

// Height fog that glows toward the eclipse, patched into every lit material.
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vFW;\n#endif',
  fog_vertex:
    '#ifdef USE_FOG\nvec4 fw_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw_=instanceMatrix*fw_;\n#endif\nvFW=(modelMatrix*fw_).xyz;\n#endif',
  fog_pars_fragment:
    '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFW;\n#endif',
  fog_fragment: `#ifdef USE_FOG
vec3 fd=vFW-cameraPosition;float fl=length(fd);float ff=1.-exp(-fogDensity*fogDensity*fl*fl);
ff=clamp(ff+exp(-max(vFW.y+3.,0.)*.5)*(1.-exp(-fl*.02)),0.,1.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*(.55+1.3*pow(max(dot(fd/fl,${GLSL_SUN}),0.),5.)),ff);
#endif`,
});

scene.fog = new THREE.FogExp2(0x000000, 0.0085);

let second = 'home';
/** Gives the half of the world beyond a line to someone else's sky. `n` points into that half. */
export function splitSky(k, n, offset) {
  if (k) second = k;
  uniforms.uSide.value.set(n?.x ?? 1, n?.z ?? 0, offset ?? 0, k ? 1 : 0);
}

export function stepMood(dt) {
  const g = MOODS[moodTo],
    k = 1 - exp(-moodK * dt);
  for (const q in mood) mood[q].lerp ? mood[q].lerp(g[q], k) : (mood[q] = lerp(mood[q], g[q], k));
  const dk = 1 - uniforms.uDark.value * 0.86;
  uniforms.uTop.value.copy(mood.top).multiplyScalar(dk);
  uniforms.uHor.value.copy(mood.hor).multiplyScalar(dk * dk);
  uniforms.uCA.value.copy(mood.ca).multiplyScalar(dk);
  uniforms.uCB.value.copy(mood.cb).multiplyScalar(dk * dk);
  uniforms.uCor.value.copy(mood.cor);
  uniforms.uRune.value.copy(mood.cor).multiplyScalar(moodTo == 'home' ? 0.6 : 1.5);
  if (uniforms.uSide.value.w > 0) {
    const h = MOODS[second];
    uniforms.uTop2.value.copy(h.top).multiplyScalar(dk);
    uniforms.uHor2.value.copy(h.hor).multiplyScalar(dk * dk);
    uniforms.uCA2.value.copy(h.ca).multiplyScalar(dk);
    uniforms.uCB2.value.copy(h.cb).multiplyScalar(dk * dk);
    uniforms.uCor2.value.copy(h.cor);
  }
  sun.color.copy(mood.key);
  sun.intensity = mood.ki * dk;
  hemi.color.copy(mood.sky);
  hemi.groundColor.copy(mood.gnd);
  hemi.intensity = mood.hi * dk;
  fill.intensity = 1.15 * dk;
  scene.fog.color.copy(uniforms.uHor.value).multiplyScalar(0.8);
}
