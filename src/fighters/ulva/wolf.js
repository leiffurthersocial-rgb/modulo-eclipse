import { ring } from '../../fx/decals.js';
import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { tone } from '../../audio/synth.js';
import { PI, abs, atan2, cos, floor, hash, hypot, min, rand, random, sin, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { LIGHT } from '../../fx/elements.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
// The one she hunts with. Five of them wait out of sight; a move borrows one and has to give it back.
const S = 0.062;
const EYE = '#f0ff40';
const fur = (x, y, z) => ['#17181a', '#1f2023', '#26272a'][floor(hash(x, y, z) * 3)];
const tuft = (v, x0, y0, z0, x1, y1, z1, n) => {
  for (let i = 0; i < n; i++) {
    const x = x0 + floor(hash(i, 1, n) * (x1 - x0 + 1)),
      y = y0 + floor(hash(i, 2, n) * (y1 - y0 + 1)),
      z = z0 + floor(hash(i, 3, n) * (z1 - z0 + 1));
    v.set(x, y, z, '#34352f');
  }
  return v;
};

// Everything looks along +Z. The body hangs around its own middle, legs hang from the hip
const bodyGeo = (() => {
  const v = new Vox();
  for (let z = -13; z < 11; z++) {
    const w = z > 3 ? 5.2 : z > -7 ? 3.9 : 4.6,
      h = z > 3 ? 6 : z > -7 ? 4 : 4.8;
    for (let x = -6; x < 6; x++)
      for (let y = -6; y < 7; y++) if (hypot((x + 0.5) / w, (y + 0.5) / h) < 1) v.set(x, y, z, fur(x, y, z));
  }
  // hackles, with a light underneath
  for (let z = -11; z < 11; z++) v.box(-1, 4, z, 0, 5 + (abs(z) % 3 == 0 ? 2 : 1) + (z > 2 ? 2 : 0), z, fur);
  for (let z = -9; z < 9; z += 3) v.set(-1, z > 2 ? 8 : 6, z, EYE, 1.6);
  return tuft(v, -6, -5, 2, 5, 5, 10, 60).geo(S);
})();
const headGeo = (() => {
  const v = new Vox();
  for (let x = -5; x < 5; x++)
    for (let y = -3; y < 6; y++)
      for (let z = -4; z < 7; z++)
        if (hypot((x + 0.5) / 4.9, (y - 1) / 4.6, (z - 1) / 5.4) < 1) v.set(x, y, z, fur(x, y, z));
  v.cb(6, -1, 2, 8, fur, 0, 9).round(6, 2, 2, 8, 9).box(-1, 1, 13, 0, 2, 13, '#050506');
  for (const z of [7, 9, 11]) v.set(-3, -2, z, '#e6e0cc', 0.2).set(2, -2, z, '#e6e0cc', 0.2);
  v.box(-2, -2, 12, -2, -2, 12, '#e6e0cc', 0.2).box(1, -2, 12, 1, -2, 12, '#e6e0cc', 0.2);
  v.box(-5, 2, 5, -4, 3, 5, EYE, 6).box(3, 2, 5, 4, 3, 5, EYE, 6);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      for (let k = 0; k < 3 - (i >> 1); k++)
        v.box(s > 0 ? 2 + k : -3 - k, 5 + i, -1, s > 0 ? 2 + k : -3 - k, 5 + i, 0, fur);
  return tuft(v, -5, -3, -4, 4, 5, 1, 30).geo(S);
})();
const jawGeo = (() => {
  const v = new Vox().box(-2, -1, 0, 1, 0, 9, fur).box(-2, 1, 0, 1, 1, 8, '#5a1c20');
  for (const z of [3, 5, 7]) v.set(-2, 1, z, '#e6e0cc', 0.2).set(1, 1, z, '#e6e0cc', 0.2);
  return v.box(-2, 1, 9, -2, 2, 9, '#e6e0cc', 0.2).box(1, 1, 9, 1, 2, 9, '#e6e0cc', 0.2).geo(S);
})();
const legGeo = new Vox()
  .cb(4, -5, 1, 5, fur)
  .cb(2, -11, -5, 3, fur)
  .box(-2, -12, -1, 1, -11, 3, fur)
  .set(-2, -12, 4, EYE, 1.4)
  .set(1, -12, 4, EYE, 1.4)
  .geo(S);
const tailGeo = new Vox()
  .box(-1, -1, -5, 0, 0, 0, fur)
  .box(-2, -2, -12, 1, 1, -5, fur)
  .box(-1, -1, -15, 0, 0, -12, '#8a8a70')
  .geo(S);

/** Height of the back above the floor at scale 1. */
const UP = 12 * S;

class Wolf {
  constructor() {
    this.o = new THREE.Group();
    this.m = voxMat(S, { rough: 0.95, rim: '#767c18' });
    const part = (geo, x, y, z, to = this.o) => {
      const p = new THREE.Group();
      p.position.set(x * S, y * S, z * S);
      p.add(mesh(geo, this.m));
      to.add(p);
      return p;
    };
    this.o.visible = false;
    this.body = part(bodyGeo, 0, 0, 0);
    this.head = part(headGeo, 0, 5, 12, this.body);
    this.jaw = part(jawGeo, 0, -2, 4, this.head);
    this.tail = part(tailGeo, 0, 3, -12, this.body);
    this.legs = [
      [-3, 8],
      [3, 8],
      [-3, -9],
      [3, -9],
    ].map(([x, z]) => part(legGeo, x, 0, z, this.body));
    this.phase = 0;
    this.s = 1;
    scene.add(this.o);
  }
  show(p, look, s = 1) {
    this.s = s;
    this.o.scale.setScalar(s);
    this.o.visible = true;
    this.o.rotation.set(0, 0, 0);
    this.fade(0);
    this.stand();
    this.at(p, look);
    return this;
  }
  hide() {
    this.o.visible = false;
  }
  fade(x) {
    this.m.u.uDis.value = x;
    this.m.u.uDisC.value.setRGB(...LIGHT.beast);
    return this;
  }
  /** Feet at `p`, nose towards `look`. */
  at(p, look) {
    this.o.position.set(p.x, p.y + UP * this.s, p.z);
    if (look) this.o.rotation.y = atan2(look.x - p.x, look.z - p.z);
    return this;
  }
  /** The mouth, in the world. */
  mouth(out = vec3()) {
    this.jaw.updateWorldMatrix(true, false);
    return this.jaw.localToWorld(out.set(0, 0.06, 0.45));
  }
  bite(open) {
    this.jaw.rotation.x = open * 0.9;
    this.head.rotation.x = -open * 0.35;
    return this;
  }
  /** One frame of running. `v` is how fast, about 1 for a full gallop. */
  run(dt, v = 1) {
    const t = (this.phase += dt * 17 * v),
      w = sin(t);
    this.legs.forEach((l, i) => (l.rotation.x = sin(t + (i > 1 ? 2.3 : 0) + (i % 2) * 0.5) * 0.95));
    this.body.rotation.x = w * 0.13;
    this.body.position.y = abs(w) * 0.12;
    this.head.rotation.x = -w * 0.16;
    this.tail.rotation.set(0.35 + w * 0.3, 0, 0);
    if (random() < 0.4)
      puff(
        this.o.position.x,
        0.1,
        this.o.position.z,
        rand(-1, 1),
        rand(1, 2),
        rand(-1, 1),
        0.6,
        0.16 * this.s,
        PARTICLE.dust,
        -2,
      );
    return this;
  }
  /** Stretched out in the air, `t` from take-off to landing. */
  leap(t) {
    this.legs.forEach((l, i) => (l.rotation.x = i < 2 ? -1.35 + t * 0.9 : 1.2 - t * 1.6));
    this.body.rotation.x = -0.45 + t * 0.95;
    this.tail.rotation.x = -0.3;
    return this;
  }
  stand(t = 0) {
    this.legs.forEach((l, i) => (l.rotation.x = i < 2 ? -0.06 : 0.1));
    this.body.rotation.x = 0;
    this.body.position.y = sin(t * 3) * 0.012;
    this.head.rotation.set(sin(t * 1.3) * 0.06, sin(t * 0.9) * 0.2, 0);
    this.jaw.rotation.x = 0.12;
    this.tail.rotation.set(0.7, sin(t * 4) * 0.25, 0);
    return this;
  }
  /** Sat down, the way it does when it has been told to wait. */
  sit(t = 0) {
    this.stand(t);
    this.body.rotation.x = -0.6;
    this.body.position.y = -0.14;
    this.legs.forEach((l, i) => (l.rotation.x = i < 2 ? 0.52 : -0.85));
    this.head.rotation.x += 0.5;
    this.tail.rotation.x = 0.9;
    return this;
  }
  howl(t) {
    this.stand();
    const k = sin(min(1, t * 1.3) * PI * 0.5);
    this.body.rotation.x = -0.16 * k;
    this.head.rotation.x = -1.05 * k;
    this.jaw.rotation.x = 0.55 * k;
    return this;
  }
  shed(n, sp = 2) {
    burst(this.o.position.clone(), n, PARTICLE.void, sp + 1, {
      size: 0.16 * this.s,
      life: 0.7,
      grav: 0.5,
      r: 0.5 * this.s,
    });
    burst(this.o.position.clone(), n >> 1, PARTICLE.beast, sp, {
      size: 0.08 * this.s,
      life: 0.6,
      grav: 1,
      r: 0.5 * this.s,
    });
  }
}

export const pack = [...Array(5)].map(() => new Wolf());

/** Runs from where it is to `to`, wherever that is by the time it gets there. */
export function* lope(w, to, time) {
  const p = w.o.position.clone().setY(0);
  yield* tween(time, (t) => {
    const q = to.isVector3 ? to : to();
    w.at(p.clone().lerp(q, t).setY(0), q).run(sim.dt);
  });
}

/** Off the ground and at somebody's throat. */
export function* pounce(w, d, { time = 0.3, h = 1.1 } = {}) {
  const p = w.o.position.clone();
  p.y -= UP * w.s;
  yield* tween(time, (t) => {
    const q = p.clone().lerp(d.pos, t * 0.92);
    q.y = p.y * (1 - t) + d.pos.y * t + sin(t * PI) * h + t * 0.55;
    w.at(q, d.pos)
      .leap(t)
      .bite(sin(min(1, t * 1.15) * PI));
  });
  sfx.hit(1, 'beast');
}

/** What it sounds like when it means it. */
export const howl = (big = 1, w) => {
  tone(210 / big, 540 / big, 0.55, 0.2 * big, { type: 'sawtooth' });
  tone(215 / big, 520 / big, 0.6, 0.12 * big, { type: 'triangle' });
  sfx.roar();
  if (!w) return;
  // three rings, out in front of the mouth and not over it
  run(
    (function* () {
      for (let i = 0; i < 3; i++) {
        yield* wait(0.14);
        const y = w.o.rotation.y;
        ring(
          w.mouth().add(vec3(sin(y) * w.s, 0.5 * w.s, cos(y) * w.s)),
          (1.6 + i * 0.9) * w.s ** 0.6,
          'beast',
          0.35,
          false,
        );
      }
    })(),
  );
};
