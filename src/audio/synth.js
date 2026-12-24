import { floor, max, random } from '../core/math.js';

let audioContext = null;
let bus;
let dry;
let wet;
let noiseBuffer;
let musicGain;
export const sound = { on: false, music: 0 };

function audio() {
  if (audioContext) return;
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const cp = audioContext.createDynamicsCompressor();
  cp.threshold.value = -16;
  cp.ratio.value = 5;
  bus = audioContext.createGain();
  bus.gain.value = 0;
  bus.connect(cp).connect(audioContext.destination);
  dry = audioContext.createGain();
  dry.connect(bus);
  const R = audioContext.sampleRate;
  noiseBuffer = audioContext.createBuffer(1, R * 3, R);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
  const ir = audioContext.createBuffer(2, R * 2.6, R);
  for (let c = 0; c < 2; c++) {
    const q = ir.getChannelData(c);
    for (let i = 0; i < q.length; i++) q[i] = (random() * 2 - 1) * (1 - i / q.length) ** 3.2;
  }
  const cv = audioContext.createConvolver();
  cv.buffer = ir;
  wet = audioContext.createGain();
  wet.gain.value = 0.34;
  wet.connect(cv).connect(bus);
  musicGain = audioContext.createGain();
  musicGain.gain.value = 0.5;
  musicGain.connect(dry);
  const mw = audioContext.createGain();
  mw.gain.value = 0.4;
  musicGain.connect(mw).connect(wet);
  beatAt = audioContext.currentTime + 0.1;
}

export const setSound = (v) => {
  audio();
  audioContext.resume();
  sound.on = v;
  bus.gain.linearRampToValueAtTime(v ? 0.75 : 0, audioContext.currentTime + 0.15);
};

/** Stops every sound where it is, and lets it go on from there. */
export const holdSound = (v) => {
  if (audioContext) v ? audioContext.suspend() : audioContext.resume();
};

const live = () => audioContext && sound.on && audioContext.state == 'running';

function env(g, t, a, p, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(p, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

export function noiseBurst(f0, f1, d, v, { type = 'bandpass', q = 1, a = 0.003, t = 0, out, w = 1 } = {}) {
  if (!live() && !out) return;
  const T = audioContext.currentTime + t,
    s = audioContext.createBufferSource(),
    f = audioContext.createBiquadFilter(),
    g = audioContext.createGain();
  s.buffer = noiseBuffer;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, T);
  f.frequency.exponentialRampToValueAtTime(max(20, f1), T + a + d);
  env(g, T, a, v, d);
  s.connect(f)
    .connect(g)
    .connect(out || dry);
  if (w) g.connect(wet);
  s.start(T, random() * 2);
  s.stop(T + a + d + 0.05);
}

export function tone(f0, f1, d, v, { type = 'sine', a = 0.003, t = 0, out, w = 1 } = {}) {
  if (!live() && !out) return;
  const T = audioContext.currentTime + t,
    o = audioContext.createOscillator(),
    g = audioContext.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, T);
  o.frequency.exponentialRampToValueAtTime(max(18, f1), T + a + d);
  env(g, T, a, v, d);
  o.connect(g).connect(out || dry);
  if (w) g.connect(wet);
  o.start(T);
  o.stop(T + a + d + 0.05);
}

let beatAt = 0;
let beatN = 0;
export const music = (l) => (sound.music = l);

export function stepMusic() {
  if (!live()) return;
  if (beatAt < audioContext.currentTime - 1) beatAt = audioContext.currentTime + 0.05;
  while (beatAt < audioContext.currentTime + 0.18) {
    const s = beatN % 16,
      b = floor(beatN / 16) % 8,
      t = beatAt - audioContext.currentTime,
      o = { out: musicGain, t, w: 0 },
      L = sound.music;
    if ([0, 3, 6, 10, 11, 14].includes(s) && L > 0.5)
      tone(s % 8 == 0 ? 120 : 150, 42, 0.26, (s == 0 ? 0.85 : 0.5) * L, o);
    if ((s == 4 || s == 12) && L > 0.5) {
      noiseBurst(1700, 600, 0.12, 0.32 * L, o);
      tone(260, 120, 0.1, 0.26 * L, o);
    }
    if (L > 0.5 && (s % 2 || b > 3)) noiseBurst(8200, 7000, 0.03, 0.07 + 0.05 * (s % 4 == 2), { ...o, q: 2 });
    if (b == 7 && s > 9) tone(170 - s * 4, 60, 0.16, 0.5 * L, o);
    const rt = [36.7, 36.7, 43.65, 32.7][floor(b / 2)];
    if (s % 2 == 0)
      tone(rt * 2 * (s == 14 ? 1.5 : 1), rt * 2, 0.17, 0.2 * (0.3 + L), { ...o, type: 'sawtooth' });
    if (s == 0) {
      for (const m of [2, 3, 4.76]) tone(rt * m, rt * m, 2.0, 0.075, { ...o, type: 'triangle', a: 0.7 });
    }
    if (L > 0.8 && b % 2 == 0 && [0, 6, 12].includes(s)) {
      const f = rt * 8 * [1, 1.189, 1.498][[0, 6, 12].indexOf(s)];
      tone(f, f, 0.7, 0.07, { ...o, type: 'triangle', a: 0.02, w: 1 });
    }
    beatN++;
    beatAt += 60 / 146 / 4;
  }
}
