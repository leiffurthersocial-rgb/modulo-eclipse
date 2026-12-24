import { settings } from '../core/settings.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  cos,
  exp,
  hypot,
  lerp,
  max,
  min,
  noise,
  random,
  sin,
  vec3,
} from '../core/math.js';
import { camera } from '../render/renderer.js';
import { SUN, uniforms } from '../render/uniforms.js';
import { direction } from '../fight/combat.js';
import { gate, pillars } from '../world/arenas.js';
import { left, other, right } from '../fight/bout.js';
import { screen } from '../render/screen.js';
import { shots } from './shots.js';
import { sim } from '../core/sim.js';
import { swell } from '../world/floor.js';
import { fixedView } from './views.js';

export const cam = {
  p: vec3(0, 3, 11),
  l: vec3(0, 1.2, 0),
  wp: vec3(),
  wl: vec3(),
  fov: 42,
  wf: 42,
  k: 5,
  t: 0,
  fn: null,
  side: 1,
  roll: 0,
  free: false,
  az: 0.3,
  el: 0.28,
  dist: 11,
};

export const setShot = (fn, cut = true, k = 6, keep) => {
  cam.fn = fn;
  cam.t = 0;
  cam.k = k;
  cam.keep = keep || [];
  cam.auto = 0;
  cam.bad = 0;
  if (cut) cam.cut = true;
};

// Every cut is scored first: can both fighters be seen, is a pillar or body in the way, is the eclipse in frame?
const seg = (a, b, x, y, z, flatY) => {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    t = clamp(
      flatY
        ? ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz + 1e-6)
        : ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6),
    );
  return [hypot(a.x + dx * t - x, flatY ? 0 : a.y + dy * t - y, a.z + dz * t - z), t, a.y + dy * t];
};

function blocked(p, G) {
  let n = 0;
  for (const f of G) {
    const c = f.chest(),
      o = other(f);
    if (G.length > 1 && o.root.visible) {
      const h = o.chest(),
        q = seg(p, c, h.x, h.y, h.z);
      if (q[0] < o.wide && q[1] < 0.93) n += 1.4;
    }
    for (const t of [...pillars, gate])
      if (t.up) {
        if (t === gate) {
          for (const s of [-4.2, 4.2]) {
            const q = seg(p, c, t.x + s, 0, t.z, 1);
            if (q[0] < 0.6 && q[1] < 0.98) n += 1;
          }
          continue;
        }
        const q = seg(p, c, t.x, 0, t.z, 1);
        if (q[0] < 0.85 && q[1] < 0.98 && q[2] < t.h) n += 1;
      }
  }
  return n;
}

const tp = vec3();
const tl = vec3();

function neededLens(p, l, G) {
  const f = tl.clone().subVectors(l, p).normalize(),
    r = vec3(-f.z, 0, f.x).normalize(),
    u = vec3().crossVectors(r, f);
  let m = 0;
  for (const g of G)
    for (const h of [0.1, g.tall]) {
      const x = g.pos.x - p.x,
        y = g.pos.y + h - p.y,
        z = g.pos.z - p.z,
        d = x * f.x + y * f.y + z * f.z;
      if (d < 0.8) {
        m = max(m, 9);
        continue;
      }
      const w = g.wide / d;
      m = max(
        m,
        abs(x * u.x + y * u.y + z * u.z) / d + 0.06,
        (abs(x * r.x + z * r.z) / d + w) / camera.aspect,
      );
    }
  return m;
}

/** Whoever has the left health bar is on the left. */
const inOrder = (p, l, G) => {
  const [a, b] = G[0]?.home < 0 ? G : [G[1], G[0]];
  if (!a?.home || !b?.home) return false;
  return (b.pos.x - a.pos.x) * (p.z - l.z) - (b.pos.z - a.pos.z) * (p.x - l.x) > 0;
};

export function chooseShot(C, G, k = 5, cut = true) {
  let b = null,
    bs = -1e9;
  for (const fn of C) {
    fn(tp, tl, 0);
    const r = hypot(tp.x, tp.z);
    const p = tp.clone(),
      l = tl.clone();
    if (r > 12.4) {
      p.x *= 12.4 / r;
      p.z *= 12.4 / r;
    }
    const w = (Math.atan(neededLens(p, l, G)) * 360) / PI;
    // Nobody's back should fill the picture
    // or be too small to follow
    let near = 9,
      far = 0;
    for (const g of G) {
      const q = p.distanceTo(g.chest()) / g.tall;
      near = min(near, q);
      far = max(far, q / portrait());
    }
    // Shots that move have to be good a moment later, too
    fn(tp, tl, 0.8);
    let s =
      random() * 1.5 -
      max(blocked(p, G), blocked(tp, G)) * 3.6 -
      max(0, w - 60) * 0.09 -
      max(0, w - 78) * 0.2 -
      max(0, 2 - near) * 3 -
      max(0, far - 6.2) * 1.2 +
      (l.clone().sub(p).normalize().dot(SUN) > 0.72 ? 0.8 : 0) -
      (cam.p.distanceTo(p) < 2.5 ? 1.6 : 0) +
      (inOrder(p, l, G) ? 1.9 : 0);
    // While the sun is covered the sky is the best of it, and seen from above there is only floor
    if (uniforms.uMoon.value > 0.5) {
      const e = l.clone().sub(p).normalize();
      s += max(0, e.dot(SUN)) * 2.4 + min(0, e.y + 0.12) * 9;
    }
    if (s > bs) {
      bs = s;
      b = fn;
    }
  }
  setShot(b, cut, k, G);
}

export const portrait = () => max(1, (1.35 / camera.aspect) ** 0.7);
export const midpoint = (a, b) => a.pos.clone().lerp(b.pos, 0.5);

// Prefers the side that keeps the eclipse behind the fight
export function sideOn(a, d, az, h, pad, flip) {
  const last = vec3();
  return (p, l, t) => {
    const m = midpoint(a, d),
      n = direction(a.pos, d.pos);
    let s = vec3(-n.z, 0, n.x);
    // Which side is decided once per shot. After that it only follows them round, even if they change places
    if (t && last.lengthSq()) s.dot(last) < 0 && s.negate();
    else if (s.z < 0 != !!flip) s.negate();
    last.copy(s);
    const dd = a.pos.distanceTo(d.pos),
      r = clamp(dd * 0.72 + pad, 5.7, 12) * portrait(),
      g =
        atan2(s.x, s.z) +
        (camera.aspect < 0.9 ? sign1(az) * min(0.92, abs(az) * 0.6 + clamp((dd - 2.6) * 0.25, 0, 0.8)) : az) +
        t * 0.05 * sign1(az);
    l.copy(m).y = 1.05 + m.y * 0.95;
    p.set(m.x + sin(g) * r, m.y * 0.7 + h + dd * 0.05, m.z + cos(g) * r);
    return 40;
  };
}

const sign1 = (x) => (x < 0 ? -1 : 1);

export function stepCam(dt, sdt) {
  const c = cam;
  c.t += sdt;
  let k = 1 - exp(-c.k * dt);
  const own = c.free ? null : fixedView(c.wp, c.wl, dt);
  if (c.free) {
    const m = left && right ? midpoint(left, right) : vec3();
    c.wl.set(m.x * 0.6, 1.3 + m.y * 0.6, m.z * 0.6);
    const r = c.dist * portrait();
    c.wp.set(
      c.wl.x + sin(c.az) * cos(c.el) * r,
      max(0.3, c.wl.y + sin(c.el) * r),
      c.wl.z + cos(c.az) * cos(c.el) * r,
    );
    c.wf = 42;
    k = 1 - exp(-9 * dt);
  } else if (own.fov) {
    c.wf = own.fov * min(1.3, portrait() ** 0.4);
    k = 1 - exp(-7 * dt);
    // The director goes on cutting behind the scenes
    c.cut = own.turned;
  } else if (c.fn) c.wf = (c.fn(c.wp, c.wl, c.t) || 42) * min(1.45, portrait() ** 0.6);
  if (own?.turned) c.cut = true;
  if (c.cut) {
    c.p.copy(c.wp);
    c.l.copy(c.wl);
    c.fov = c.wf;
    c.cut = false;
    c.cutNow = 1;
  }
  c.p.lerp(c.wp, k);
  c.l.lerp(c.wl, min(1, k * 1.4));
  c.fov = lerp(c.fov, c.wf, k);
  const r = hypot(c.p.x, c.p.z);
  if (r > 12.4 && c.p.y < 8 && !c.free) {
    c.p.x *= 12.4 / r;
    c.p.z *= 12.4 / r;
  }
  // widen the lens until everyone who matters is in frame; re-cut if the view gets blocked
  const G =
    c.free || (own.fov && settings.view != 'side')
      ? []
      : own.fov
        ? [left, right]
        : c.keep.filter((f) => f.root.visible && (f === left || f === right));
  const w = G.length
    ? min(camera.aspect < 0.8 ? 86 : 76, (Math.atan(neededLens(c.p, c.l, G)) * 360) / PI)
    : 0;
  c.nf =
    c.cutNow || w > c.nf
      ? lerp(c.nf || 0, w, c.cutNow ? 1 : 1 - exp(-14 * dt))
      : lerp(c.nf || 0, w, 1 - exp(-2 * dt));
  c.cutNow = 0;
  if (c.auto && !c.free && !own.fov && G.length == 2) {
    c.bad = blocked(c.p, G) > 0 ? c.bad + sdt : max(0, c.bad - sdt * 2);
    if (c.bad > 0.35 && c.t > 0.7) {
      c.bad = 0;
      shots.auto(left, right, 1);
    }
  }
  screen.trauma = max(0, screen.trauma - dt * 1.5);
  const s = screen.trauma ** 2 * settings.shake * (settings.calm ? 0.35 : 1),
    t = sim.real * 31;
  camera.position.copy(c.p);
  camera.lookAt(c.l);
  const n = (i) => noise(t, i * 17.3) * 2 - 1;
  camera.position.x += n(1) * s * 0.3;
  // Above the floor, also where a wave is lifting it
  const { x, y, z } = c.p,
    lift = max(swell(x, z), swell(lerp(x, c.l.x, 0.35), lerp(z, c.l.z, 0.35)));
  c.lift = lerp(c.lift || 0, lift, 1 - exp(-(lift > (c.lift || 0) ? 26 : 5) * dt));
  camera.position.y = max(0.18 + c.lift * 1.25, y + n(2) * s * 0.3);
  camera.rotation.x += n(3) * s * 0.03;
  camera.rotation.y += n(4) * s * 0.03;
  camera.rotation.z += n(5) * s * 0.05;
  screen.kick *= exp(-dt * 9);
  camera.fov = max(c.fov, c.nf || 0) - screen.kick * 4;
  camera.updateProjectionMatrix();
  screen.radial = lerp(screen.radial, screen.kick, 0.5);
}
