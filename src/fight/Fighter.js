import { Trail } from '../fx/trails.js';
import { sim } from '../core/sim.js';
import { CLASSES } from './classes.js';
import * as THREE from 'three';
import { DN, debris, rubble } from '../fx/debris.js';
import { KITS } from '../fighters/kits.js';
import { LIGHT } from '../fx/elements.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  color,
  cos,
  exp,
  floor,
  hash,
  hypot,
  lerp,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../core/math.js';
import { POSE, RAD } from './poses.js';
import { ROSTER } from '../fighters/roster.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
import { crater, wave } from '../world/floor.js';
import { direction } from './combat.js';
import { left, other, right } from './bout.js';
import { scene } from '../render/renderer.js';
import { screen, shake } from '../render/screen.js';
import { sfx } from '../audio/sfx.js';
import { smash } from '../world/destruction.js';
import { tmp } from '../core/scratch.js';

export const parts = {};

function buildParts(k) {
  const s = ROSTER[k].scale,
    G = { vox: {} },
    B = () => new Vox(),
    g = (n, v) => {
      G.vox[n] = v;
      return (G[n] = v.geo(s));
    };
  KITS[k].build(g, B);
  return G;
}

// Hips and trunk lead, arms come after, hands and head last: a blow travels through the body.
// Order as in poseFormat.js: trunk, head, right arm and elbow, left arm and elbow, legs, hips
const each = (...a) => a.flatMap(([n, v]) => Array(n).fill(v));
const STIFF = each([3, 1.3], [3, 0.6], [3, 1], [1, 0.72], [3, 1], [1, 0.72], [6, 1.1], [6, 1.2]);
const DAMP = each([3, 0.78], [3, 0.58], [3, 0.7], [1, 0.58], [3, 0.7], [1, 0.58], [6, 0.85], [6, 0.8]);

// How far the wrist turns a weapon into the blow, in degrees. `wrist` in data.js overrides it
const WRIST = { sl: 65, sl2: 65, cross: 60, block: 80, parryR: 65, parryL: 40, guard: 62 };

export class Fighter {
  constructor(kind, o = {}) {
    Object.assign(this, {
      kind,
      K: ROSTER[kind],
      c: kind,
      hp: 1000,
      en: o.en ?? 20,
      pos: vec3(),
      v: vec3(),
      yaw: 0,
      yawTo: 0,
      free: false,
      air: false,
      slide: 0,
      stagger: 0,
      run: 0,
      // Which side their health bar is on: -1 left, 1 right
      home: o.home ?? 0,
      ghost: !!o.ghost,
      sway: 0,
      lastPos: vec3(),
      spin: 0,
      hov: 0,
      shakeT: 0,
      pw: 1,
      unb: 0,
      lx: 0,
      lz: 0,
      vf: 0,
      vs: 0,
      bob: 0,
      ft: [{ t: 1 }, { t: 1 }],
      lost: 0,
      // Turns head over heels, for flips
      flip: 0,
      // Beaten and on the floor: nothing moves them out of the pose they landed in
      fallen: false,
      // Set while they mean to land on their feet
      tech: 0,
      // Ultimates used this bout; each makes the next one slower to charge
      ults: 0,
      own: [],
      // How close they are to losing their footing for good, see executions.js
      stun: 0,
      executed: 0,
      // Some days the footing is worse than on others
      shaky: rand(0.75, 1.25),
      breath: 100,
      age: 0,
      ready: { special: 0, shoot: 0 },
      still: 0,
      // How far the run has taken over from the pose, and how far the wrist is bent
      ran: 0,
      stride: 0,
      wrist: 0,
      fidget: 0,
    });
    const G = (parts[kind] ??= buildParts(kind)),
      s = this.K.scale,
      m = (this.m = voxMat(s, { rim: this.K.rim, rough: this.K.rough ?? 0.6 }));
    if (o.alt) m.u.uTint.value.set(this.K.alt);
    if (o.ghost) {
      const [tint, rim] = o.tint || ['#0a0610', '#a030ff'];
      m.u.uTint.value.set(tint);
      m.u.uRim.value.set(rim);
      m.u.uGlow.value = 1.5;
    }
    this.root = new THREE.Group();
    this.hip = new THREE.Group();
    this.root.add(this.hip);
    const j = (p, x, y, z, geo) => {
      const g = new THREE.Group();
      g.position.set(x * s, y * s, z * s);
      if (geo) {
        const q = mesh(G[geo], m);
        q.part = geo;
        g.add(q);
      }
      p.add(g);
      return g;
    };
    const rig = {
        shoulder: 7,
        shoulderY: 9,
        hipWidth: 2.4,
        neck: 12,
        neckZ: 0,
        hand: -9,
        cloth: [],
        ...this.K.rig,
      },
      wd = rig.shoulder,
      sy = rig.shoulderY,
      lw = (this.lw = rig.hipWidth);
    this.G = G;
    const b = (this.b = {});
    b.pel = j(this.hip, 0, 0, 0, 'pel');
    b.tor = j(this.hip, 0, 3, 0, 'tor');
    b.hd = j(b.tor, 0, rig.neck, rig.neckZ, 'hd');
    b.ra = j(b.tor, -wd, sy, 0, 'ua');
    b.re = j(b.ra, 0, -8, 0, 'fa');
    b.la = j(b.tor, wd, sy, 0, 'ua');
    b.le = j(b.la, 0, -8, 0, 'fa');
    const tl = (this.tl = (this.K.leg / 2) | 0);
    this.sl = this.K.leg - tl;
    b.rl = j(this.hip, -lw, 0, 0, 'th');
    b.rk = j(b.rl, 0, -tl, 0, 'sh');
    b.ll = j(this.hip, lw, 0, 0, 'th');
    b.lk = j(b.ll, 0, -tl, 0, 'sh');
    this.handR = j(b.re, 0, rig.hand, 0);
    this.handL = j(b.le, 0, rig.hand, 0);
    // cloth
    this.cloth = [];
    const chain = (p, x, y, z, n, len, g, arm) => {
      let q = p;
      const c = [];
      for (let i = 0; i < n; i++) {
        q = j(q, i ? 0 : x, i ? -len : y, i ? 0 : z, g[min(i, g.length - 1)]);
        c.push({ g: q, a: 0, v: 0 });
      }
      c.arm = arm;
      this.cloth.push(c);
    };
    for (const q of rig.cloth)
      chain(
        b[q.on],
        q.x,
        q.y,
        q.z,
        q.links,
        q.length,
        q.parts || ['cl'],
        { re: [b.ra, b.re], le: [b.la, b.le] }[q.on],
      );
    if (rig.weapon) {
      this.scy = mesh(G.wpn, m);
      this.handR.add(this.scy);
      if (rig.weapon == 2) this.handL.add(mesh(G.wpn, m));
    }
    if (rig.halo) {
      const h = rig.halo;
      this.dr = new THREE.Group();
      this.dr.position.set(0, h.y * s, h.z * s);
      b.tor.add(this.dr);
      this.drums = [...Array(h.count)].map((_, i) => {
        const d = mesh(G.drum, m),
          a = (i / h.count) * PI * 2;
        d.scale.setScalar(h.scale[i % h.scale.length]);
        d.position.set(cos(a) * h.radius, sin(a) * h.radius, 0);
        h.flat ? d.rotation.set(PI / 2, 0, 0) : (d.rotation.z = a);
        this.dr.add(d);
        return d;
      });
    }
    // Pieces that keep turning on their own: rings, hands, anything on an axle
    this.turning = (rig.turning || []).map((q) => {
      const g = j(b[q.on], ...q.at, q.part);
      g.rotation.set(...(q.tilt || [0, 0, 0]));
      g.axis = q.axis || 'z';
      g.rate = q.rate;
      return g;
    });
    b.rl.rotation.order = b.ll.rotation.order = 'ZYX';
    this.wound = new Float32Array(26);
    // How far the last step has turned the upper body: -1 to 1
    this.step = 0;
    this.cur = new Float32Array(26);
    this.vel = new Float32Array(26);
    this.tgt = this.K.poses.idle;
    this.cur.set(this.tgt);
    this.k = 160;
    this.poseName = 'idle';
    this.bones = [b.pel, b.tor, b.hd, b.ra, b.re, b.la, b.le, b.rl, b.rk, b.ll, b.lk];
    scene.add(this.root);
    // What the camera has to keep in the picture
    this.wide = max(0.5, rig.shoulder * s + 0.2);
    this.tall = max(2, (this.K.leg + 24) * s);
    // Health always runs from 1000 to 0. Someone tough loses less of it to the same blow
    this.tough = CLASSES[this.K.role].tough;
    this.plates = CLASSES[this.K.role].plates || 0;
    this.marks = 0;
    /** How often each quick move was used, and whether they have seen through one of the other's. */
    this.used = [];
    this.wise = false;
    this.mass = this.K.mass ?? (this.K.heavy ? 1.3 : 1);
    this.trails = this.limbTrails();
    this.update(0.001);
  }
  // Weapons trail along their whole length, bare hands and feet leave a narrow streak
  limbTrails() {
    const s = this.K.scale,
      T = [],
      limb = (node, y) => T.push(new Trail(node, vec3(0, y - 2.6 * s, 0), vec3(0, y + 2.6 * s, 0), this.c));
    if (this.scy) {
      let tip = vec3();
      for (const q of this.scy.geometry.pts) if (tmp.set(...q).lengthSq() > tip.lengthSq()) tip.copy(tmp);
      const base = tip.clone().multiplyScalar(0.45);
      T.push(new Trail(this.handR, tip, base, this.c));
      if (this.K.rig.weapon == 2) T.push(new Trail(this.handL, tip, base, this.c));
    } else {
      limb(this.handR, 0);
      limb(this.handL, 0);
    }
    limb(this.b.rk, -this.sl * s);
    return T;
  }
  /** Their own version of a pose, that of their class, or the one everybody has. */
  look(n) {
    return this.K.poses[n] || CLASSES[this.K.role].poses[n] || POSE[n];
  }
  pose(n, k = 420) {
    if (this.fallen) return this;
    this.poseName = n;
    this.tgt = this.look(n);
    this.k = k;
    return this;
  }
  /** Winds up a little further, slower and slower, until it is let go. */
  coil() {
    if (this.fallen) return;
    const from = this.K.poses.idle,
      to = this.tgt;
    this.tgt = this.wound;
    for (let i = 0; i < 26; i++) this.wound[i] = to[i] + (to[i] - from[i]) * 0.16;
    this.k = 60;
  }
  face(p) {
    if (this.fallen) return this;
    this.yawTo = atan2(p.x - this.pos.x, p.z - this.pos.z);
    return this;
  }
  snap() {
    this.yaw = this.yawTo;
    this.cur.set(this.tgt);
    this.vel.fill(0);
    return this;
  }
  fwd() {
    return vec3(sin(this.yaw), 0, cos(this.yaw));
  }
  at(o, out = vec3()) {
    o.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(o.matrixWorld);
  }
  chest() {
    return this.pos.clone().add(vec3(0, (this.K.leg + 9) * this.K.scale, 0));
  }
  vis(x) {
    this.root.visible = x;
    return this;
  }
  dis(x, c) {
    this.m.u.uDis.value = x;
    if (c) this.m.u.uDisC.value.setRGB(...LIGHT[c]);
    this.root.traverse((o) => {
      if (o.isMesh) o.castShadow = x < 0.5;
    });
    return this;
  }
  // Scatter the body into the cubes it is made of
  shed(n, kind, sp = 1, up = 0.5, life = 0.8, size = 1) {
    for (let i = 0; i < n; i++) {
      const g = pick(this.bones),
        me = g.children.find((q) => q.isMesh);
      if (!me) continue;
      const q = pick(me.geometry.pts);
      tmp.set(...q).applyMatrix4(me.matrixWorld);
      puff(
        tmp.x,
        tmp.y,
        tmp.z,
        rand(-sp, sp),
        rand(-sp * 0.4, sp) + up,
        rand(-sp, sp),
        life * rand(0.4, 1.3),
        this.K.scale * rand(0.9, 1.7) * size,
        kind,
        kind == PARTICLE.dust ? -8 : kind == PARTICLE.fire ? 1.5 : 0.4,
        1.6,
      );
    }
  }
  update(dt) {
    const c = this.cur,
      q = this.vel,
      g = this.tgt,
      n = max(1, Math.ceil(dt * 170)),
      h = dt / n,
      zeta = 2 * sqrt(this.k);
    if (!this.rp)
      for (let s = 0; s < n; s++)
        for (let i = 0; i < 26; i++) {
          q[i] += ((g[i] - c[i]) * this.k * STIFF[i] - q[i] * zeta * DAMP[i]) * h;
          c[i] += q[i] * h;
        }
    if (this.rp) {
      this.pos.copy(this.rp.p);
      this.yaw = this.yawTo = this.rp.y;
      c.set(this.rp.c);
      this.hov = this.rp.h;
    } else if (this.free) {
      this.v.y -= 19 * dt;
      this.pos.addScaledVector(this.v, dt);
      if (this.pos.y <= 0 && this.v.y < 0) this.land();
    }
    if (this.slide > 0) {
      this.pos.x += this.v.x * dt;
      this.pos.z += this.v.z * dt;
      const f = exp(-3.4 * dt);
      this.v.x *= f;
      this.v.z *= f;
      this.slide -= dt;
      if (random() < 0.8)
        puff(this.pos.x, 0.1, this.pos.z, rand(-1, 1), rand(1, 3), rand(-1, 1), 0.7, 0.22, PARTICLE.dust, -2);
    }
    const r = hypot(this.pos.x, this.pos.z);
    const lim = this.free || this.air ? 12.3 : 10.2;
    if (r > lim && !this.ghost && !this.rp) {
      if (!this.free) {
        const q = lerp(1, lim / r, 1 - exp(-7 * dt));
        this.pos.x *= q;
        this.pos.z *= q;
      } else {
        this.pos.x *= lim / r;
        this.pos.z *= lim / r;
        if (hypot(this.v.x, this.v.z) > 6) {
          this.v.x *= -0.42;
          this.v.z *= -0.42;
          this.v.y = max(this.v.y, 3);
          smash(this);
        }
      }
    }
    let dy = this.yawTo - this.yaw;
    dy = atan2(sin(dy), cos(dy));
    this.yaw += dy * (1 - exp(-16 * dt));
    const R = this.b,
      E = (o, i, z) => o.rotation.set(c[i] * RAD, c[i + 1] * RAD, c[i + 2] * RAD * z),
      t = sim.time + (this.K.phase || 0),
      calmP = this.poseName == 'idle' || this.poseName == 'win',
      // Breath gets heavy and the back bends as health runs out
      tired = this.ghost ? 0 : clamp((420 - this.hp) / 420),
      br = calmP ? sin(t * (2.6 + tired * 2.6)) * (1 + tired * 1.6) : 0;
    E(R.tor, 0, 1);
    R.tor.rotation.x += br * 0.035 + (this.poseName == 'idle' ? tired * 0.24 : 0);
    E(R.hd, 3, 1);
    R.hd.rotation.x -= br * 0.03;
    R.ra.rotation.set(c[6] * RAD + br * 0.05, c[7] * RAD, -c[8] * RAD);
    R.re.rotation.x = c[9] * RAD;
    R.la.rotation.set(c[10] * RAD - br * 0.04, -c[11] * RAD, c[12] * RAD);
    R.le.rotation.x = c[13] * RAD;
    if (this.poseName == 'idle' && !this.ghost && !this.run && !this.rp) this.restless(dt);
    else this.still = 0;
    let a1 = c[14] * RAD,
      k1 = c[16] * RAD,
      a2 = c[17] * RAD,
      k2 = c[19] * RAD;
    if (this.run > 0) this.stride = this.run;
    this.ran = clamp(this.ran + (this.run > 0 ? dt : -dt) / 0.12);
    if (this.ran > 0) {
      const w = this.stride,
        s = sin(w),
        r = this.ran,
        mix = (o, k, to) => (o[k] = lerp(o[k], to, r));
      a1 = lerp(a1, -0.35 - s * 0.95, r);
      a2 = lerp(a2, -0.35 + s * 0.95, r);
      k1 = lerp(k1, 0.5 + max(0, sin(w - 1.2)) * 1.3, r);
      k2 = lerp(k2, 0.5 + max(0, -sin(w - 1.2)) * 1.3, r);
      // A weapon trails behind, a bare arm swings
      mix(R.ra.rotation, 'x', this.scy ? 0.7 + s * 0.15 : s * 1.1);
      mix(R.re.rotation, 'x', this.scy ? -0.35 : -1.5);
      mix(R.la.rotation, 'x', -s * 1.1);
      mix(R.le.rotation, 'x', -1.5);
      R.tor.rotation.x += 0.28 * r;
      R.tor.rotation.y += s * 0.18 * r;
      R.hd.rotation.x -= 0.2 * r;
    }
    // Every step goes through the whole body, and each kind of fighter lets it show in another way
    const G = CLASSES[this.K.role].gait,
      [f0, f1] = this.ft,
      go =
        this.poseName != 'idle' || this.run
          ? 0
          : (f1.t < 1 ? sin(f1.t * PI) : 0) - (f0.t < 1 ? sin(f0.t * PI) : 0);
    this.step = lerp(this.step, go, 1 - exp(-14 * dt));
    if (abs(this.step) > 0.01) {
      const w = this.step;
      R.tor.rotation.y += w * G.twist;
      R.tor.rotation.z -= w * G.roll;
      R.hd.rotation.y -= w * G.twist * 0.8;
      R.hd.rotation.z += w * (G.nod || 0);
      R.ra.rotation.x += w * G.arms * (this.scy ? 0.5 : 1);
      R.la.rotation.x -= w * G.arms;
    }
    if (this.scy) {
      let to = (this.K.wrist?.[this.poseName] ?? WRIST[this.poseName] ?? 0) * RAD;
      // However far down the arm goes, the blade stops at the floor and lies along it
      if (this.poseName == 'slam' || this.poseName == 'kneel')
        to = min(
          0,
          (this.K.flat ?? -8) * RAD - (c[20] * RAD + R.tor.rotation.x + R.ra.rotation.x + R.re.rotation.x),
        );
      this.wrist += (to - this.wrist) * (1 - exp(-25 * dt));
      this.handR.rotation.x = this.wrist;
    }
    const S = this.K.scale,
      ex = (a, k) => (cos(a) * this.tl + cos(a + k) * this.sl) * S,
      full = (this.tl + this.sl) * S;
    let hy = max(ex(a1, k1), ex(a2, k2), full * 0.42);
    if (this.air || this.free) hy = full * 0.92;
    const hh = clamp(c[23] / 0.26) * 1;
    hy = lerp(hy, 0.3, hh);
    if (this.K.hover && !hh && (calmP || this.K.hover.always))
      hy += this.K.hover.height + sin(t * this.K.hover.rate) * this.K.hover.sway;
    if (calmP && !hh && !this.air) {
      const q = this.K.bounce || { rate: 2.1, depth: 0.025 };
      hy -= (q.hop ? abs(sin(t * q.rate)) : 0.5 + 0.5 * sin(t * q.rate)) * q.depth;
    }
    this.legs(
      dt,
      hy,
      [a1, k1, c[15] * RAD, a2, k2, c[18] * RAD],
      !this.air &&
        !this.free &&
        !hh &&
        !this.run &&
        !this.rp &&
        this.hov > -0.05 &&
        this.hov < 0.05 &&
        !this.K.hover,
    );
    // weight: lean into acceleration, watch an airborne opponent
    this.lx = lerp(this.lx, clamp(this.vf * 0.045, -0.3, 0.3), 1 - exp(-9 * dt));
    this.lz = lerp(this.lz, clamp(-this.vs * 0.05, -0.22, 0.22), 1 - exp(-9 * dt));
    R.tor.rotation.x += this.lx;
    R.tor.rotation.z += this.lz;
    if (left && right && !this.ghost && !hh) {
      const o = other(this),
        h = o.pos.y - this.pos.y;
      if (abs(h) > 0.4)
        R.hd.rotation.x -=
          clamp(atan2(h, hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) + 0.5), -0.6, 0.7) * 0.7;
    }
    this.hip.position.y = hy + this.hov;
    this.hip.rotation.set(c[20] * RAD + this.flip, c[21] * RAD + this.spin, c[22] * RAD);
    const jx = this.shakeT > 0 ? rand(-0.05, 0.05) : 0;
    this.shakeT -= dt;
    this.root.position.set(this.pos.x + jx, this.pos.y, this.pos.z + jx);
    this.root.rotation.y = this.yaw;
    // cloth lags behind the body
    if (dt > 0) {
      const vx = (this.pos.x - this.lastPos.x) / dt,
        vy = (this.pos.y - this.lastPos.y) / dt,
        vz = (this.pos.z - this.lastPos.z) / dt;
      this.lastPos.copy(this.pos);
      this.vf = clamp(vx * sin(this.yaw) + vz * cos(this.yaw), -9, 9);
      this.vs = clamp(vx * cos(this.yaw) - vz * sin(this.yaw), -9, 9);
      const f = clamp(vx * sin(this.yaw) + vz * cos(this.yaw), -14, 14),
        lean = R.tor.rotation.x + this.hip.rotation.x;
      for (const ch of this.cloth)
        ch.forEach((p, i) => {
          const w = i ? 0.045 : 0.1,
            // What hangs from a wrist hangs straight down, whatever the arm does
            hang = ch.arm && !i ? -lean - ch.arm[0].rotation.x - ch.arm[1].rotation.x : 0,
            to =
              hang +
              clamp(
                (i || ch.arm ? 0 : 0.12 - lean * 0.85) +
                  f * w -
                  clamp(vy, -14, 14) * w * 0.8 +
                  sin(t * 3.1 + i * 1.1 + this.pos.x) * (0.05 + abs(f) * 0.012),
                i ? -0.5 : -0.4,
                i ? 0.9 : 1.9,
              );
          const st = min(dt, 0.02);
          p.v += ((to - p.a) * 90 - p.v * 11) * st;
          p.a += p.v * st;
          p.g.rotation.x = p.a;
        });
    }
    if (this.dr) this.dr.rotation.z += dt * (this.sway || 0.5);
    for (const g of this.turning) g.rotation[g.axis] += dt * g.rate * (this.sway || 1);
    const u = this.m.u;
    u.uFlash.value.multiplyScalar(exp(-(sim.fade || dt) * 20));
    if (dt > 0) {
      this.root.updateMatrixWorld();
      const shown = this.root.visible && u.uDis.value < 0.5;
      for (const q of this.trails) q.update(dt, shown);
      // Badly hurt: what burns inside leaks out
      if (shown && tired > 0.25 && random() < tired * dt * 26)
        this.shed(1, random() < 0.6 ? PARTICLE[this.c] : PARTICLE.dust, 0.3, 0.7, 1.1, 0.8);
    }
    // aura
    if (this.root.visible && u.uDis.value < 0.4 && dt > 0) {
      this.root.updateMatrixWorld();
      const e = ((this.en >= 100 ? 1.8 : 1) + (this.unb ? 1.6 : 0)) * dt * 60;
      KITS[this.kind].aura?.(this, e);
    }
  }
  // Nobody stands still for long: a roll of the shoulders, a turn of the weapon, a look at the damage
  restless(dt) {
    if ((this.still += dt) > 0.5 && this.still - dt <= 0.5) this.fidget = floor(random() * 4);
    const t = (this.still - 0.5) / 1.1;
    if (t < 0) return;
    if (t > 1) {
      if (t > 2.2) this.still = 0;
      return;
    }
    const R = this.b,
      e = sin(t * PI) ** 2;
    if (this.fidget == 0) {
      R.ra.rotation.x -= e * 0.5;
      R.re.rotation.x -= e * 0.7;
      R.ra.rotation.y += sin(t * PI * 4) * 0.5 * e;
    } else if (this.fidget == 1) {
      R.tor.rotation.y += sin(t * PI * 2) * 0.3;
      R.hd.rotation.y -= sin(t * PI * 2) * 0.35;
      R.ra.rotation.z -= e * 0.3;
      R.la.rotation.z += e * 0.3;
    } else if (this.fidget == 2) {
      R.hd.rotation.z += sin(t * PI * 2) * 0.35;
      R.hd.rotation.x += e * 0.2;
    } else {
      R.la.rotation.x -= e * 1.1;
      R.le.rotation.x -= e * 1.2;
      R.hd.rotation.x += e * 0.4;
      R.hd.rotation.y += e * 0.3;
    }
  }
  /** Lets the last pose run on past its end, the way a heavy thing keeps going. */
  follow(from, much = 0.22) {
    if (this.fallen) return;
    const a = this.look(from),
      b = this.tgt;
    this.tgt = b.map((x, i) => (i < 14 ? x + (x - a[i]) * much : x));
    this.k = 260;
  }
  land() {
    this.pos.y = 0;
    const f = -this.v.y,
      h = hypot(this.v.x, this.v.z);
    this.free = false;
    this.air = false;
    if (this.tech && this.hp > 0) {
      // On their feet, sliding to a stop
      this.tech = this.flip = 0;
      this.pose('crouch', 900);
      this.slide = 0.35;
      burst(vec3(this.pos.x, 0.1, this.pos.z), 22, PARTICLE.dust, 4, { size: 0.26, life: 0.9, grav: -1 });
      wave(this.pos, 0.12);
      sfx.thud(0.5);
      return;
    }
    this.tech = this.flip = 0;
    this.pose('down', 260);
    if (this.hp <= 0) this.fallen = true;
    this.slide = 0.7 + h * 0.03;
    if (f > 5) {
      const s = clamp(f / 16, 0.35, 1.3);
      crater(this.pos.x, this.pos.z, 0.7 + s * 0.9, 0.1 + s * 0.18, 0);
      rubble(this.pos, floor(8 + 18 * s), 3 + 3 * s, 3 + 5 * s);
      burst(vec3(this.pos.x, 0.15, this.pos.z), floor(24 * s), PARTICLE.dust, 4, {
        size: 0.3,
        life: 1.2,
        grav: -1,
      });
      wave(this.pos, 0.14 + 0.2 * s);
      shake(0.25 + 0.35 * s);
      sfx.thud(s);
    }
  }
  free_() {
    scene.remove(this.root);
    this.m.dispose();
    this.trails.forEach((q) => q.dispose());
    this.own.forEach((g) => g.dispose());
  }
  // Feet stay where they were put and take real steps when the body moves off them
  legs(dt, hy, L, plant) {
    const S = this.K.scale,
      T = this.tl * S,
      U = this.sl * S,
      R = this.b,
      cy = cos(this.yaw),
      sy = sin(this.yaw),
      gait = CLASSES[this.K.role].gait,
      fast = hypot(this.vf, this.vs) > 8.5;
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1,
        G = i ? R.ll : R.rl,
        N = i ? R.lk : R.rk,
        a = L[i * 3],
        k = L[i * 3 + 1],
        o = L[i * 3 + 2],
        F = this.ft[i],
        O = this.ft[1 - i],
        w = this.lw * S;
      const fz = -(sin(a) * T + sin(a + k) * U),
        ext = cos(a) * T + cos(a + k) * U,
        fx = sd * (w + sin(o) * ext),
        X = this.pos.x + fx * cy + fz * sy,
        Z = this.pos.z - fx * sy + fz * cy;
      if (!plant || fast || hy - ext > 0.17 || F.x === undefined) {
        F.x = X;
        F.z = Z;
        F.t = 1;
        G.rotation.set(a, 0, sd * o);
        N.rotation.x = k;
        continue;
      }
      let y = 0;
      const d = hypot(X - F.x, Z - F.z);
      if (F.t >= 1) {
        if (d > 1.6) {
          F.x = X;
          F.z = Z;
        } else if (d > gait.step && (O.t >= 1 || d > 0.55)) {
          F.t = 0;
          F.a = F.x;
          F.b = F.z;
          F.h = min(0.24, gait.lift + d * 0.3);
        }
      }
      if (F.t < 1) {
        F.t = min(1, F.t + dt / gait.beat[i]);
        const u = smooth(F.t);
        F.x = lerp(F.a, X, u);
        F.z = lerp(F.b, Z, u);
        y = sin(F.t * PI) * F.h;
        if (F.t >= 1) {
          puff(F.x, 0.06, F.z, rand(-0.5, 0.5), 0.5, rand(-0.5, 0.5), 0.5, 0.12, PARTICLE.dust, -1);
          if (this.K.heavy) {
            burst(vec3(F.x, 0.08, F.z), 4, PARTICLE.dust, 2, { size: 0.16, life: 0.6, grav: -2 });
            screen.trauma = max(screen.trauma, 0.13);
          }
        }
      }
      const dx = F.x - this.pos.x,
        dz = F.z - this.pos.z,
        x = dx * cy - dz * sy - sd * w,
        z = dx * sy + dz * cy,
        Y = hy - y,
        V = hypot(x, Y),
        D = clamp(hypot(V, z), abs(T - U) + 0.02, (T + U) * 0.998);
      G.rotation.set(
        -atan2(z, V) - Math.acos(clamp((T * T + D * D - U * U) / (2 * T * D), -1, 1)),
        0,
        atan2(x, Y),
      );
      N.rotation.x = Math.acos(clamp((D * D - T * T - U * U) / (2 * T * U), -1, 1));
    }
  }
  // Blows knock real voxels out of the body and expose what burns underneath
  chip(at, r = 2) {
    let best = null,
      bd = 9;
    for (const b of this.bones) {
      const q = b.children.find((o) => o.isMesh && o.part);
      if (!q) continue;
      q.updateWorldMatrix(true, false);
      tmp.setFromMatrixPosition(q.matrixWorld);
      const d = tmp.distanceTo(at) + random() * 0.9;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (!best || !best.geometry.pts.length) return;
    const s = this.K.scale,
      l = best.worldToLocal(at.clone());
    let p = null,
      pd = 1e9;
    for (const q of best.geometry.pts) {
      const d = (q[0] - l.x) ** 2 + (q[1] - l.y) ** 2 + (q[2] - l.z) ** 2 + random() * s * s * 30;
      if (d < pd) {
        pd = d;
        p = q;
      }
    }
    if (!p) return;
    let V = best.V;
    if (!V) {
      V = new Vox();
      V.m = new Map(this.G.vox[best.part].m);
      V.n0 = V.m.size;
      best.V = V;
    }
    const cx = p[0] / s,
      cy = p[1] / s,
      cz = p[2] / s,
      hd = best.part == 'hd' || best.part == 'tor' || best.part == 'pel' ? 2.6 : 1.1,
      R = Math.ceil(r + 2),
      out = [];
    for (let x = floor(cx) - R; x <= cx + R; x++)
      for (let y = floor(cy) - R; y <= cy + R; y++)
        for (let z = floor(cz) - R; z <= cz + R; z++) {
          const v = V.m.get(V.k(x, y, z));
          if (!v) continue;
          const d = hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz) + hash(x, y, z) * 0.9;
          const core = abs(x + 0.5) < hd && abs(z + 0.5) < hd;
          if (d < r && !core && V.m.size > V.n0 * 0.55) {
            V.m.delete(V.k(x, y, z));
            out.push(v);
          } else if (d < r + 1.5 && (V.burnt = (V.burnt || 0) + 1) < V.n0 * 0.16)
            V.set(
              x,
              y,
              z,
              hash(x, y, z) > 0.35 ? this.K.gut[0] : '#120c12',
              hash(x, y, z) > 0.35 ? this.K.gut[1] : 0,
            );
        }
    const g = V.geo(s);
    if (best.owned) best.geometry.dispose();
    best.owned = 1;
    best.geometry = g;
    this.own.push(g);
    const n = direction(at, this.pos).negate();
    for (let i = 0; i < min(16, out.length); i++) {
      if (debris.length >= DN) debris.shift();
      const v = pick(out);
      tmp.set((v[0] + 0.5) * s, (v[1] + 0.5) * s, (v[2] + 0.5) * s).applyMatrix4(best.matrixWorld);
      debris.push({
        p: tmp.clone(),
        v: vec3(n.x * rand(1, 5) + rand(-2.5, 2.5), rand(2, 6), n.z * rand(1, 5) + rand(-2.5, 2.5)),
        r: [rand(6), rand(6), rand(6)],
        w: rand(-12, 12),
        s: s * rand(1, 1.9),
        t: 0,
        l: rand(2, 5),
        c: color(v[3]),
      });
    }
    if (this.drums) {
      const k = floor((1000 - this.hp) / this.K.rig.halo.lossEvery);
      while (this.lost < k) {
        const d =
          this.drums.find((q, i) => q.visible && i >= this.lost % 3) || this.drums.find((q) => q.visible);
        this.lost++;
        if (!d) break;
        this.at(d, tmp);
        const c = tmp.clone();
        d.visible = false;
        rubble(c, 6, 3, 4, 0.1);
        burst(c, 14, PARTICLE[this.kind], 5, { size: 0.07 });
      }
    }
  }
}
