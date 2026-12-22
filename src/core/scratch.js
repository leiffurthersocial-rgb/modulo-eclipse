import * as THREE from 'three';
import { vec3 } from './math.js';

// Reused temporaries, so hot loops do not allocate. Never hold on to one across a yield or a call.
export const tmpMatrix = new THREE.Matrix4();
export const tmpQuat = new THREE.Quaternion();
export const tmpEuler = new THREE.Euler();
export const tmpScale = vec3();
export const tmp = vec3();
