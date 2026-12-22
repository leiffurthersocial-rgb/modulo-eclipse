import { KITS } from '../fighters/kits.js';
import { ROSTER } from '../fighters/roster.js';
import { min, rand } from '../core/math.js';
import { noiseBurst, tone } from './synth.js';

export const sfx = {
  hit(p, c) {
    tone(170 - p * 18, 38, 0.16 + p * 0.07, 0.75 + p * 0.1);
    noiseBurst(3200, 700, 0.07 + p * 0.03, 0.5);
    noiseBurst(700, 140, 0.13 + p * 0.05, 0.55, { type: 'lowpass' });
    KITS[c]?.sounds?.hit?.();
  },
  swing(c) {
    noiseBurst(500, ROSTER[c]?.swingPitch || 1500, 0.13, 0.2, { q: 2.4, a: 0.04 });
  },
  block() {
    tone(900, 760, 0.22, 0.16, { type: 'triangle' });
    tone(1390, 1300, 0.3, 0.09, { type: 'triangle' });
    noiseBurst(4000, 1800, 0.06, 0.32);
  },
  parry(big) {
    for (const [f, v] of [
      [2100, 0.16],
      [3170, 0.1],
      [4730, 0.06],
    ])
      tone(f * rand(0.96, 1.04), f * 0.97, 0.25 + big * 0.6, v * (1 + big * 0.7), { type: 'triangle' });
    noiseBurst(6500, 3000, 0.05, 0.4, { q: 2 });
    if (big) tone(120, 40, 0.4, 0.6);
  },
  splash(p) {
    noiseBurst(2600, 300, 0.7 * p, 0.5 * p, { type: 'lowpass', a: 0.03 });
    noiseBurst(5200, 1400, 0.4, 0.22 * p, { q: 0.8, a: 0.05 });
    tone(160, 50, 0.4, 0.35 * p);
  },
  tick(p = 1) {
    tone(2400, 2300, 0.04, 0.22 * p, { type: 'square' });
    noiseBurst(6000, 5000, 0.02, 0.3 * p, { q: 4 });
  },
  chime(f = 660) {
    for (const [k, v] of [
      [1, 0.2],
      [2.76, 0.1],
      [5.4, 0.05],
    ])
      tone(f * k, f * k * 0.995, 1.6, v);
  },
  rustle(p) {
    for (let i = 0; i < 5; i++)
      noiseBurst(rand(1800, 4200), rand(900, 2000), rand(0.06, 0.18), 0.16 * p, { q: 1.6, t: i * 0.04 });
  },
  heart(p) {
    tone(72, 34, 0.22, p);
    tone(60, 30, 0.26, p * 0.75, { t: 0.17 });
  },
  thud(p) {
    tone(95, 28, 0.35, 0.8 * p + 0.1);
    noiseBurst(420, 80, 0.3, 0.45 * p, { type: 'lowpass' });
  },
  boom(p) {
    tone(88, 22, 1.0 * p + 0.3, 1);
    tone(150, 30, 0.3, 0.6, { type: 'triangle' });
    noiseBurst(1500, 50, 1.2 * p + 0.3, 0.9 * min(1, p), { type: 'lowpass' });
    noiseBurst(3000, 700, 0.12, 0.4);
  },
  zap(p) {
    for (let i = 0; i < 4; i++)
      noiseBurst(rand(2500, 7000), rand(1200, 3500), 0.05, 0.26 * p, { q: 5, t: i * 0.028 + rand(0.01) });
    tone(1700, 160, 0.13, 0.13 * p, { type: 'sawtooth' });
  },
  thunder(p) {
    noiseBurst(6500, 1500, 0.09, 0.7 * p);
    noiseBurst(900, 45, 1.9, 0.95 * p, { type: 'lowpass', t: 0.03 });
    tone(68, 24, 1.3, 0.7 * p, { t: 0.02 });
    this.zap(p);
  },
  whoosh(p) {
    noiseBurst(240, 1500, 0.38, 0.5 * p, { q: 1.1, a: 0.1 });
    noiseBurst(900, 150, 0.5, 0.35 * p, { type: 'lowpass', t: 0.1 });
  },
  sink() {
    tone(190, 34, 0.6, 0.42);
    noiseBurst(900, 120, 0.6, 0.22, { q: 3 });
  },
  glass(p) {
    for (let i = 0; i < 6; i++)
      tone(rand(1900, 5200), rand(1800, 4800), rand(0.12, 0.5), 0.075 * p, {
        type: 'triangle',
        t: i * 0.022 + rand(0.02),
      });
    noiseBurst(7000, 3800, 0.18, 0.3 * p, { q: 2 });
  },
  drop() {
    tone(150, 18, 0.8, 0.95);
    noiseBurst(260, 40, 0.7, 0.6, { type: 'lowpass' });
    tone(300, 30, 0.25, 0.25, { type: 'triangle' });
  },
  crumble() {
    for (let i = 0; i < 7; i++)
      noiseBurst(rand(300, 900), rand(60, 160), rand(0.15, 0.4), rand(0.15, 0.4), {
        type: 'lowpass',
        t: i * 0.08 + rand(0.06),
      });
  },
  shot(c) {
    KITS[c].sounds.shot();
  },
  charge(d) {
    tone(70, 520, d, 0.18, { type: 'sawtooth', a: d * 0.85 });
    noiseBurst(300, 4200, d, 0.2, { q: 3, a: d * 0.85 });
  },
  beam(d) {
    noiseBurst(900, 700, d, 0.5, { q: 0.8, a: 0.08 });
    tone(110, 96, d, 0.4, { type: 'sawtooth', a: 0.05 });
    tone(221, 190, d, 0.16, { type: 'square', a: 0.05 });
  },
  roar() {
    for (const f of [92, 137, 71]) tone(f * 1.5, f * 0.7, 1.5, 0.3, { type: 'sawtooth', a: 0.2 });
    noiseBurst(700, 220, 1.5, 0.55, { q: 1.6, a: 0.2 });
  },
  slice() {
    noiseBurst(7500, 3000, 0.5, 0.5, { q: 8, a: 0.005 });
    tone(2600, 2100, 0.8, 0.1, { type: 'triangle' });
  },
  drone() {
    tone(49, 46, 3.4, 0.55, { type: 'triangle', a: 0.6 });
    tone(73.5, 69, 3.2, 0.2, { type: 'sawtooth', a: 1 });
  },
  drum() {
    tone(140, 44, 0.4, 1);
    noiseBurst(500, 90, 0.12, 0.4, { type: 'lowpass' });
  },
  // A temple bell: the blow, the voice, then two hums a hair apart that beat against each other
  bell(p = 1, f = 130) {
    noiseBurst(2400, 500, 0.06, 0.4 * p, { q: 0.8 });
    for (const [k, v, d] of [
      [0.5, 0.3, 4.2],
      [0.508, 0.24, 4.2],
      [1, 0.26, 2.4],
      [1.19, 0.14, 1.5],
      [1.5, 0.08, 1.1],
      [2, 0.12, 0.9],
      [2.74, 0.07, 0.5],
      [4.1, 0.04, 0.3],
    ])
      tone(f * k, f * k * 0.996, d * (0.4 + p * 0.6), v * p, { a: 0.004 });
  },
  hum(d, f0 = 110, f1 = 440) {
    tone(f0, f1, d, 0.2, { a: d * 0.7 });
    tone(f0 * 1.01, f1 * 1.01, d, 0.2, { a: d * 0.7 });
    tone(f0 * 3, f1 * 3, d, 0.05, { type: 'triangle', a: d * 0.8 });
  },
  gong() {
    for (const [f, v] of [
      [98, 0.34],
      [147, 0.2],
      [203, 0.16],
      [311, 0.1],
      [437, 0.06],
    ])
      tone(f, f * 0.985, 3.2, v, { a: 0.01 });
    noiseBurst(1800, 300, 1, 0.12);
  },
  dissolve() {
    noiseBurst(1500, 6000, 1.4, 0.18, { q: 2, a: 0.4 });
    tone(330, 660, 1.5, 0.08, { a: 0.5 });
  },
};
