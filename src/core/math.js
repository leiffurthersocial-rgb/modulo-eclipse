import * as THREE from 'three';

const V3 = THREE.Vector3;
export const vec3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
export const { PI, sin, cos, abs, min, max, sqrt, random, floor, exp, atan2, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => (b === undefined ? random() * a : a + random() * (b - a));
export const pick = (a) => a[floor(random() * a.length)];
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeIn = (t) => t * t * t;

export const hash = (x, y = 0, z = 0) => {
  const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - floor(s);
};

export const noise = (x, y) => {
  const i = floor(x),
    j = floor(y),
    u = smooth(x - i),
    w = smooth(y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), w);
};

export const color = (h) => new THREE.Color(h);
