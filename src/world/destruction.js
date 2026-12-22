import { FLOOR_RADIUS, floorUniforms } from './floor.js';
import { PARTICLE, attractor, burst } from '../fx/particles.js';
import { PI, atan2, floor, hypot, max, noise, rand, random, vec3, clamp } from '../core/math.js';
import { SPIKES } from '../fx/spikes.js';
import { Vox, mesh } from '../render/voxels.js';
import { blast } from '../fx/blast.js';
import { braziers, gate, pillars } from './arenas.js';
import { direction } from '../fight/combat.js';
import { hole } from '../fx/blackHole.js';
import { impact, screen, shake } from '../render/screen.js';
import { left, right } from '../fight/bout.js';
import { rubble } from '../fx/debris.js';
import { run, sim, wait } from '../core/sim.js';
import { camera, scene } from '../render/renderer.js';
import { uniforms } from '../render/uniforms.js';
import { sfx } from '../audio/sfx.js';
import { tmp } from '../core/scratch.js';

const chunks = [];
const chunkCache = new Map();

export const offCourse = (d, t) => {
  const v = d.v,
    l = hypot(v.x, v.z) || 1,
    n = direction(d.pos, t);
  return -(n.x * v.x + n.z * v.z) / l;
};

function fracture(V, s, cs) {
  let C = chunkCache.get(V);
  if (C) return C;
  C = new Map();
  for (const v of V.m.values()) {
    const j = floor(noise(v[0] * 0.3, v[1] * 0.3) * 2.4),
      k = [floor((v[0] + j) / cs), floor((v[1] + j) / cs), floor(v[2] / max(cs, 8))].join();
    (C.get(k) || C.set(k, []).get(k)).push(v);
  }
  C = [...C.values()].map((L) => {
    let x = 0,
      y = 0,
      z = 0;
    for (const v of L) {
      x += v[0];
      y += v[1];
      z += v[2];
    }
    x = floor(x / L.length);
    y = floor(y / L.length);
    z = floor(z / L.length);
    const q = new Vox();
    for (const v of L) q.set(v[0] - x, v[1] - y, v[2] - z, v[3], v[4]);
    return { g: q.geo(s), c: vec3(x * s, y * s, z * s), r: Math.cbrt(L.length) * s * 0.45 };
  });
  chunkCache.set(V, C);
  return C;
}

export function topple(t, from, f = 1) {
  if (!t.up) return;
  t.up = false;
  t.o.visible = false;
  const s = 0.25,
    big = t === gate,
    C = fracture(t.V, s, big ? 9 : 6);
  t.o.updateMatrixWorld();
  const n = from ? direction(from, t) : vec3(0, 0, -1);
  for (const c of C) {
    const o = mesh(c.g, t.o.material);
    o.position.copy(c.c).applyMatrix4(t.o.matrixWorld);
    o.quaternion.copy(t.o.quaternion);
    scene.add(o);
    const low = !big && c.c.y < 1.1;
    chunks.push({
      o,
      r: c.r,
      t: 0,
      fix: low,
      v: vec3(
        n.x * rand(1, 5) * f + rand(-2, 2),
        rand(1, 5) * f + c.c.y * 0.25,
        n.z * rand(1, 5) * f + rand(-2, 2),
      ),
      w: vec3(rand(-3, 3), rand(-2, 2), rand(-3, 3)).multiplyScalar(f),
      l: rand(5, 9),
    });
  }
  const p = vec3(t.x, 1.6, t.z);
  rubble(p, 30, 5, 8, 0.3);
  burst(p, 50, PARTICLE.dust, 6, { size: 0.38, life: 1.6, grav: -1, r: 0.8 });
  shake(0.5);
  sfx.boom(big ? 1.2 : 0.8);
  sfx.crumble();
}

export function stepChunks(dt) {
  for (let i = chunks.length; i--;) {
    const c = chunks[i];
    c.t += dt;
    if (c.fix) continue;
    const p = c.o.position;
    if (attractor.on) {
      tmp.copy(attractor.p).sub(p);
      c.v.addScaledVector(tmp, (attractor.on * 24 * dt) / (tmp.length() + 1));
    } else c.v.y -= 17 * dt;
    p.addScaledVector(c.v, dt);
    c.o.rotation.x += c.w.x * dt;
    c.o.rotation.y += c.w.y * dt;
    c.o.rotation.z += c.w.z * dt;
    const r = hypot(p.x, p.z),
      fl = r < FLOOR_RADIUS ? 0 : r < 15.4 ? -0.75 : -99;
    if (p.y < fl + c.r && p.y > fl - 1.5 && c.v.y < 0) {
      if (c.v.y < -5) {
        burst(vec3(p.x, fl + 0.15, p.z), 8, PARTICLE.dust, 3, { size: 0.3, life: 1, grav: -1 });
        rubble(vec3(p.x, fl + 0.1, p.z), 3, 3, 4, 0.2);
        shake(0.08);
        sfx.thud(0.35);
      }
      p.y = fl + c.r;
      c.v.y *= -0.25;
      c.v.x *= 0.6;
      c.v.z *= 0.6;
      c.w.multiplyScalar(0.45);
    }
    if (c.t > c.l || p.y < -24) {
      const k = 1 - (c.t - c.l) * 2.4;
      if (k <= 0 || p.y < -24) {
        c.o.removeFromParent();
        chunks.splice(i, 1);
      } else c.o.scale.setScalar(k);
    } else {
      // Shrink pieces that would fill the lens
      c.o.scale.setScalar(clamp((p.distanceTo(camera.position) - 1.2) / 3, 0.001, 1));
    }
  }
  for (const b of braziers) {
    const s = floorUniforms.uSec.value[b.s];
    if (s > 0 && b.o.position.y > -30 && uniforms.uT.value - s > 0.5) {
      b.vy = (b.vy || 0) - 9 * dt;
      b.o.position.y += b.vy * dt;
      b.o.rotation.x += dt * 0.7;
      b.dead = true;
    }
  }
}

export function rebuild() {
  for (const c of chunks) c.o.removeFromParent();
  chunks.length = 0;
  for (const p of [...pillars, gate]) {
    p.up = true;
    p.o.visible = true;
  }
  floorUniforms.uSec.value.fill(0);
  for (const b of braziers) {
    b.dead = false;
    b.vy = 0;
    // One of them may have been thrown at someone
    b.o.position.set(b.x, 0, b.z);
    b.o.rotation.set(0, 0, 0);
  }
  floorUniforms.uPull.value.w = 0;
  hole(null, 0);
  for (const k in SPIKES) SPIKES[k].L.length = 0;
}

export function arenaHit(p, s) {
  if (!left || !right) return;
  const L = pillars
    .filter((q) => q.up)
    .map((q) => [hypot(q.x - p.x, q.z - p.z), q])
    .sort((a, b) => a[0] - b[0]);
  if (s >= 2.8) {
    run(
      (function* () {
        for (const [d, q] of L.slice(0, 3)) {
          yield* wait(0.12 + d * 0.02);
          topple(q, p, 1.2);
        }
      })(),
    );
    const i = (floor((atan2(p.z, p.x) / (2 * PI) + 0.5) * 6) + ((random() * 3) | 0) - 1 + 6) % 6;
    if (!floorUniforms.uSec.value[i]) {
      floorUniforms.uSec.value[i] = uniforms.uT.value + 0.25;
      sfx.crumble();
    }
    if (gate.up && left.hp + right.hp < 1050)
      run(
        (function* () {
          yield* wait(0.35);
          topple(gate, p, 1);
        })(),
      );
  } else if (s >= 1.4 && L[0] && L[0][0] < 5.5) topple(L[0][1], p, 0.8);
}

export function smash(f) {
  const t = pillars
      .filter((q) => q.up)
      .sort((a, b) => hypot(a.x - f.pos.x, a.z - f.pos.z) - hypot(b.x - f.pos.x, b.z - f.pos.z))[0],
    c = f.chest();
  if (t && hypot(t.x - f.pos.x, t.z - f.pos.z) < 3.2) {
    topple(t, f.pos, 1.3);
    sim.stop = 0.12;
    impact(0.05, '#ffe6d0');
    if (f.hp > 0) f.hp = max(1, f.hp - 18);
    f.chip(c, 2.6);
    screen.kick = max(screen.kick, 0.8);
  }
  blast(c, 'white', 0.7);
  sfx.thud(1);
  shake(0.4);
}
