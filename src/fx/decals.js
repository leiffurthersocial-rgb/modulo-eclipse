import * as THREE from 'three';
import { camera, scene } from '../render/renderer.js';
import { GLSL_NOISE, uniforms } from '../render/uniforms.js';
import { LIGHT } from './elements.js';
import { PI, easeOut, max, min, random, vec3 } from '../core/math.js';
import { ROSTER } from '../fighters/roster.js';

// Blade arcs, ground rings, shadow wells and beams share one pooled quad shader
const decalMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uP: { value: 0 },
      uC: { value: vec3() },
      uM: { value: 0 },
      uT: uniforms.uT,
      uA: { value: 1 },
      uB: { value: 0 },
    },
    vertexShader:
      'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;varying vec3 w;uniform float uP,uM,uT,uA,uB;uniform vec3 uC;${GLSL_NOISE}
void main(){vec3 c;float a;
 if(uM<.5){vec2 p=(floor(u*44.)+.5)/44.*2.-1.;float r=length(p),t=atan(p.y,p.x)/6.2832+.5;float h=uP*1.25,l=h-t;
  float th=.34*smoothstep(0.,.18,l)*(1.-smoothstep(.12,.75,l))*(1.-uP*.6);a=step(1.-th,r)*step(r,1.)*step(0.,l);
  float ed=smoothstep(1.-th*.55,1.,r);c=uB>.5?mix(vec3(.004,0.,.01),uC*7.,ed*ed):uC*mix(1.6,9.,ed);a*=step(uP*uP,.2+h2(floor(u*44.))*.95);}
 else if(uM<1.5){vec2 p=(floor(u*70.)+.5)/70.*2.-1.;float r=length(p);float w=.13*(1.-uP);a=step(uP-w,r)*step(r,uP)*step(h2(floor(u*70.)),1.15-uP);c=uC*(5.*(1.-uP)+.4);}
 else if(uM<2.5){vec2 p=(floor(u*46.)+.5)/46.*2.-1.;float r=length(p),t=atan(p.y,p.x);float n=fb(vec2(t*2.+r*6.-uT*1.6,r*4.+uT*.7));float R=uP*(.78+.24*n);a=step(r,R);float e=smoothstep(R*.62,R,r);c=mix(vec3(.002,0.,.004),uC*5.,e*e*(.3+n));}
 else{vec2 q=floor(vec2(u.x*16.,u.y*uB*7.))/vec2(16.,7.);float n=fb(vec2(q.x*9.,q.y*2.4-uT*17.)),s=.5+.5*n;c=uC*mix(1.2,9.,smoothstep(.35,.75,n))+vec3(1.6)*smoothstep(.45,.7,n);a=step(.28,n+uA*.3);a*=uA;}
 if(a<.02)discard;gl_FragColor=vec4(c,a);}`,
  });

export const quads = [...Array(26)].map(() => {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMaterial());
  o.visible = false;
  o.layers.enable(1);
  o.renderOrder = 3;
  o.frustumCulled = false;
  scene.add(o);
  return o;
});

function quad(mode, c, life, upd) {
  const o = quads.find((q) => !q.visible);
  if (!o) return null;
  o.visible = true;
  o.scale.setScalar(1);
  o.rotation.set(0, 0, 0);
  const u = o.material.uniforms;
  u.uM.value = mode;
  u.uC.value.set(...LIGHT[c]);
  u.uP.value = 0;
  u.uB.value = ROSTER[c]?.darkBlade && mode == 0 ? 1 : 0;
  o.t = 0;
  o.life = life;
  o.upd = upd;
  return o;
}

export function arc(p, size, c, rot, life = 0.26) {
  const o = quad(0, c, life);
  if (o) {
    o.position.copy(p);
    o.scale.setScalar(size);
    o.rotation.set(...rot);
  }
  return o;
}

export function ring(p, size, c, life = 0.6, flat = true) {
  const o = quad(1, c, life);
  if (o) {
    o.position.copy(p);
    if (flat) {
      o.position.y = max(0.09, p.y);
      o.rotation.x = -PI / 2;
    } else o.quaternion.copy(camera.quaternion);
    o.scale.setScalar(size);
  }
  return o;
}

export function well(p, size, life = 1) {
  const o = quad(
    2,
    'shade',
    life,
    (o, u) => (o.material.uniforms.uP.value = min(1, min(u * 6, (1 - u) * 5))),
  );
  if (o) {
    o.position.set(p.x, 0.075 + random() * 0.01, p.z);
    o.rotation.x = -PI / 2;
    o.scale.setScalar(size);
  }
  return o;
}

export function stepQuads(dt) {
  for (const o of quads)
    if (o.visible) {
      o.t += dt;
      const u = o.t / o.life;
      if (u >= 1) {
        o.visible = false;
        continue;
      }
      if (o.upd) o.upd(o, u);
      else o.material.uniforms.uP.value = o.material.uniforms.uM.value < 0.5 ? u : easeOut(u);
    }
}

const beamG = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(PI / 2);

export const beams = [...Array(5)].map(() => {
  const o = new THREE.Mesh(beamG, decalMaterial());
  o.material.uniforms.uM.value = 3;
  o.visible = false;
  o.layers.enable(1);
  o.frustumCulled = false;
  scene.add(o);
  return o;
});

export function beam(o, a, b, r, c, alpha = 1) {
  o.visible = true;
  o.position.copy(a);
  o.lookAt(b);
  const l = a.distanceTo(b);
  o.scale.set(r, r, l);
  const u = o.material.uniforms;
  u.uC.value.set(...LIGHT[c]);
  u.uB.value = l;
  u.uA.value = alpha;
}
