// Shared shader inputs. No DOM or WebGL here, so tests can import it.
import { Vector4 } from 'three';
import { color, vec3 } from '../core/math.js';

export const SUN = vec3(0.12, 0.27, -1).normalize();
export const GLSL_SUN = `vec3(${SUN.toArray().map((n) => n.toFixed(5))})`;

export const uniforms = {
  uT: { value: 0 },
  uTop: { value: color(0) },
  uHor: { value: color(0) },
  uCA: { value: color(0) },
  uCB: { value: color(0) },
  uCor: { value: color(0) },
  uFl: { value: 0 },
  uFlC: { value: color('#9fd8ff') },
  uVor: { value: 0 },
  uDark: { value: 0 },
  // How far the moon has come: 0 a crescent of sun is left, 1 none
  uMoon: { value: 0 },
  // The corona flares when something lands really hard
  uFlare: { value: 0 },
  // While two skies meet: the second one, and the line between them as x*nx + z*nz > offset
  uTop2: { value: color(0) },
  uHor2: { value: color(0) },
  uCA2: { value: color(0) },
  uCB2: { value: color(0) },
  uCor2: { value: color(0) },
  uSide: { value: new Vector4(1, 0, 0, 0) },
  uRune: { value: color('#ffb070') },
};

export const GLSL_NOISE = `float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}`;

// A single invalid pixel (NaN) would be spread into a large black square by the bloom.
// The comparisons are false for NaN, so it turns into plain black before anything samples it.
export const GLSL_SANE = `float sane(float x){return x>=0.&&x<6e4?x:0.;}
vec3 sane(vec3 c){return vec3(sane(c.r),sane(c.g),sane(c.b));}
`;
