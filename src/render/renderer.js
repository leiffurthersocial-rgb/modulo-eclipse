import * as THREE from 'three';
import { $ } from '../core/dom.js';

export const canvas = $('#view');
export let renderer;

try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
} catch (e) {
  $('#msg').textContent = 'This page needs WebGL 2, which this browser has turned off.';
  throw e;
}

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = true;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
export const mirror = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
mirror.layers.set(1);
