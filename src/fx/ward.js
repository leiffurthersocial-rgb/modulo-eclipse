import { Vox } from '../render/voxels.js';
import * as THREE from 'three';
import { hypot, max, min, vec3 } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';
import { TINT } from './elements.js';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE, uniforms } from '../render/uniforms.js';
// Shields: a full shell held round a fighter, or a plate that lights up where a blow was stopped.
const PATTERN = { cells: 0, flow: 1, rings: 2, facets: 3, strands: 4, dial: 5 };
// A ball of cubes; only the outside is drawn
const shell = (() => {
  const v = new Vox(),
    R = 9;
  for (let x = -R; x < R; x++)
    for (let y = -R; y < R; y++)
      for (let z = -R; z < R; z++) if (hypot(x + 0.5, y + 0.5, z + 0.5) < R) v.set(x, y, z, '#fff');
  return v.geo(1 / R);
})();

export const wards = [...Array(6)].map(() => {
  const o = new THREE.Mesh(
    shell,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uC: { value: vec3() },
        uD: { value: vec3(0, 0, 1) },
        uCut: { value: -1 },
        uA: { value: 1 },
        uHit: { value: 9 },
        uK: { value: 0 },
        uCrack: { value: 0 },
        uT: uniforms.uT,
      },
      vertexShader:
        'varying vec3 n,w;void main(){n=normalize(position);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 n,w;uniform vec3 uC,uD;uniform float uCut,uA,uHit,uK,uCrack,uT;${GLSL_NOISE}
void main(){vec3 q=normalize(floor(n*13.)+.5);float d=dot(q,uD);if(d<uCut)discard;
 float an=atan(q.z,q.x),f=pow(max(1.-abs(dot(q,normalize(cameraPosition-w))),0.),1.7),k;
 if(uK<.5){vec3 g=abs(fract(n*6.5)-.5);k=smoothstep(.36,.5,max(g.x,max(g.y,g.z)));}
 else if(uK<1.5)k=smoothstep(.55,.75,fb(vec2(an*2.+uT*2.6,q.y*5.-uT*1.4)));
 else if(uK<2.5)k=smoothstep(.75,.95,sin(acos(clamp(d,-1.,1.))*16.-uT*9.)*.5+.5);
 else if(uK<3.5)k=.8*h2(floor(vec2(an*3.,q.y*4.+floor(an*3.)*.5)));
 else if(uK>4.5){vec3 X=normalize(cross(uD,vec3(.02,1.,.01))),Y=cross(X,uD);float g=atan(dot(q,Y),dot(q,X))/6.28318,r=acos(clamp(d,-1.,1.));
  k=step(.5,r)*step(r,.72)*step(.36,abs(fract(g*12.)-.5))+step(abs(r-.86),.05)+step(r,.8)*step(abs(fract(g-uT*.6)-.5),.012);}
 else k=smoothstep(.62,.8,n2(vec2(an*9.+sin(q.y*5.+uT*3.)*.6,q.y*1.4-uT*1.8)));
 float a=acos(clamp(d,-1.,1.)),rd=(a-uHit*5.)*3.2,r=exp(-rd*rd)*max(0.,1.-uHit*1.6);
 float c=step(1.-uCrack*.45,n2(q.xy*7.+q.z*5.));
 float e=uCut>-.9?smoothstep(uCut,uCut+.25,d):1.;
 gl_FragColor=vec4(uC*(f*1.2+k*(.35+f)+r*3.+c*2.)*uA*e,1.);}`,
    }),
  );
  o.visible = false;
  o.frustumCulled = false;
  o.renderOrder = 4;
  o.layers.enable(1);
  scene.add(o);
  return o;
});

function open(c, life) {
  const o = wards.find((q) => !q.visible);
  if (!o) return null;
  const u = o.material.uniforms;
  u.uC.value.set(...TINT[c]);
  u.uK.value = PATTERN[ROSTER[c].ward] ?? 0;
  u.uCut.value = -1;
  u.uHit.value = 9;
  u.uCrack.value = 0;
  u.uA.value = 0;
  Object.assign(o, { visible: true, t: 0, life, f: null, size: 1 });
  return o;
}

/** A shell that follows the fighter until dropWard. May return null when all are in use. */
export function raiseWard(f, size = 1.5) {
  const o = open(f.c, Infinity);
  if (o) {
    o.f = f;
    o.size = size;
  }
  return o;
}

export function strikeWard(o, dir, crack = 0) {
  if (!o) return;
  const u = o.material.uniforms;
  u.uD.value.copy(dir).normalize();
  u.uHit.value = 0;
  u.uCrack.value = max(u.uCrack.value, crack);
}

export function dropWard(o, life = 0.2) {
  if (o) o.life = o.t + life;
}

/** A plate of the defender's element, facing the blow. */
export function plate(f, dir, size = 1.25, life = 0.32) {
  const o = open(f.c, life);
  if (!o) return;
  o.f = f;
  o.size = size;
  strikeWard(o, dir);
  o.material.uniforms.uCut.value = 0.45;
}

export function clearWards() {
  for (const o of wards) o.visible = false;
}

export function stepWards(dt) {
  for (const o of wards)
    if (o.visible) {
      o.t += dt;
      const u = o.material.uniforms;
      if (o.t > o.life) {
        o.visible = false;
        o.f = null;
        continue;
      }
      u.uHit.value += dt;
      u.uA.value = min(1, o.t * 9) * (o.life < 1e9 ? min(1, (o.life - o.t) * 7) : 1);
      const K = o.f.K;
      o.position.copy(o.f.pos).y += (K.leg + 8) * K.scale + o.f.hov;
      o.scale.setScalar(o.size * (0.86 + 0.14 * min(1, o.t * 9)));
    }
}
