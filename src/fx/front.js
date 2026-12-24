import * as THREE from 'three';
import { TINT } from './elements.js';
import { atan2, vec3 } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { GLSL_NOISE, uniforms } from '../render/uniforms.js';
// Where two worlds touch: a curtain of cubes of light across the arena, each face in the colour of its own side
const u = { uA: { value: vec3() }, uB: { value: vec3() }, uK: { value: 0 }, uT: uniforms.uT };
const front = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 22).translate(0, 10.5, 0),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: u,
    vertexShader:
      'varying vec3 p;varying float z;void main(){p=position;vec4 q=modelViewMatrix*vec4(position,1.);z=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 p;varying float z;uniform vec3 uA,uB;uniform float uK,uT;${GLSL_NOISE}
void main(){vec2 c=floor(p.xy/.32);float n=n2(c*vec2(.22,.09)+vec2(0.,-uT*3.2)),h=h2(c+floor(uT*9.));
 // solid at the floor, in tatters higher up, open where the camera stands
 float a=smoothstep(.25+c.y*.011,.75+c.y*.004,n)+.7*exp(-max(p.y,0.)*1.6);a*=uK*smoothstep(1.,5.,z)*smoothstep(23.,14.,abs(p.x));
 vec2 f=abs(fract(p.xy/.32)-.5);a*=.6+.4*step(max(f.x,f.y),.42);
 if(a<.02)discard;vec3 q=gl_FrontFacing?uA:uB;gl_FragColor=vec4(mix(q,vec3(dot(q,vec3(.4))),.25*h)*(1.2+h*1.6)*a,1.);}`,
  }),
);
front.visible = false;
front.frustumCulled = false;
front.layers.enable(1);
scene.add(front);

/** The curtain at `p`, facing along `n` to the side of `a`. Null takes it away. */
export function setFront(p, n, a, b, k = 1) {
  front.visible = !!p && k > 0;
  if (!front.visible) return;
  front.position.set(p.x, 0, p.z);
  front.rotation.y = atan2(n.x, n.z);
  u.uA.value.set(...TINT[a]);
  u.uB.value.set(...TINT[b]);
  u.uK.value = k;
}
