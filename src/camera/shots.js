import { camera } from '../render/renderer.js';
import { SUN } from '../render/uniforms.js';
import { cam, chooseShot, midpoint, portrait, setShot, sideOn } from './director.js';
import {
  atan2,
  clamp,
  cos,
  floor,
  hypot,
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../core/math.js';
import { direction } from '../fight/combat.js';
import { left, right } from '../fight/bout.js';

// How the last ultimate opened
let vow = 0;
let grim = 0;
// How much bigger than most a fighter is, so that every head fits the picture
const size = (f) => f.tall / 2.1;

export const shots = {
  auto(a, d, f) {
    if (!f && cam.t < 2.2 && cam.fn) return;
    const C = [];
    for (let i = 0; i < 4; i++)
      C.push(
        sideOn(a, d, rand(-0.8, 0.8), rand(0.9, 2.2), 3.2),
        sideOn(a, d, rand(-0.6, 0.6), 0.34, 3.2),
        sideOn(a, d, rand(-0.8, 0.8), rand(0.6, 2.2), 3.2, 1),
      );
    for (let i = 0; i < 2; i++)
      C.push(sideOn(a, d, rand(-0.6, 0.6), 4.6, 4.2), sideOn(a, d, rand(-0.6, 0.6), 1.4, 3.4, 1));
    for (const [x, y] of [
      [a, d],
      [d, a],
    ])
      for (const s of [-1, 1])
        C.push((p, l, t) => {
          const n = direction(y.pos, x.pos);
          l.copy(y.pos).lerp(x.pos, 0.3).y += 1.15;
          p.copy(x.pos)
            .addScaledVector(n, 3.3 * portrait())
            .add(vec3(-n.z * 1.9 * s, 2, n.x * 1.9 * s));
          return 44;
        });
    chooseShot(C, [a, d], 5);
    cam.auto = 1;
  },
  wide(a, d) {
    chooseShot(
      [...Array(8)].map(() => {
        const g = rand(-1.2, 1.2),
          // As close as the two of them allow
          r = clamp(6.2 + a.pos.distanceTo(d.pos) * 0.55, 7.6, 11.8) * portrait();
        return (p, l, t) => {
          const m = midpoint(a, d);
          l.set(m.x * 0.85, 1.3 + m.y * 0.8, m.z * 0.85);
          p.set(m.x * 0.6 + sin(g + t * 0.12) * r, 1.4, m.z * 0.6 + cos(g + t * 0.12) * r);
          return 46;
        };
      }),
      [a, d],
      5,
    );
  },
  air(a, d) {
    const g = rand(-0.6, 0.6);
    setShot(
      (p, l, t) => {
        l.copy(d.pos).lerp(a.pos, 0.4).y += 1;
        p.set(
          l.x + sin(g + t * 0.7) * 6 * portrait(),
          max(0.4, l.y - 2.4),
          l.z + cos(g + t * 0.7) * 6 * portrait(),
        );
        return 46;
      },
      false,
      9,
      [a, d],
    );
  },
  lock(a, d) {
    chooseShot(
      [-0.7, -0.35, 0.35, 0.7].flatMap((z) => [sideOn(a, d, z, 0.75, 3.1), sideOn(a, d, z, 0.75, 3.1, 1)]),
      [a, d],
      7,
    );
  },
  duel(a, d) {
    const f = sideOn(a, d, 0.0, 0.8, 4.6);
    setShot(
      (p, l, t) => {
        f(p, l, 0);
        const n = direction(a.pos, d.pos),
          q = smooth(clamp((t - 0.7) * 0.9));
        p.lerp(
          vec3(a.pos.x - n.x * 3.6 + n.z * -(a.wide + 1.4), 2.2, a.pos.z - n.z * 3.6 + n.x * (a.wide + 1.4)),
          (1 - q) * 0.9,
        );
        l.lerp(vec3(d.pos.x, 1.4, d.pos.z), (1 - q) * 0.6);
        return 42 + q * 4;
      },
      true,
      6,
      [a, d],
    );
  },
  /** The start of something great. Never the same way twice in a row. */
  vow(f) {
    vow = (vow + 1 + floor(random() * 2)) % 4;
    if (vow == 0) return shots.hero(f);
    const q = f.K.scale / 0.053,
      s = random() < 0.5 ? -1 : 1,
      // a reflection fights whoever it was made to fight
      o = f.foe ?? (f == left ? right : left),
      at = vec3();
    setShot(
      vow == 1
        ? // small and black in front of the eclipse
          (p, l, t) => {
            const r = (7.6 - t * 1.1) * portrait();
            l.set(f.pos.x, f.pos.y + 2.5 * q + f.hov, f.pos.z);
            p.set(f.pos.x - SUN.x * r + s * 1.2, 0.4, f.pos.z - SUN.z * r);
            return 42;
          }
        : vow == 2
          ? // from the hand up to the face
            (p, l, t) => {
              const y = f.yaw + s * (0.75 - t * 0.35),
                k = smooth(min(1, t * 1.3)),
                r = (1.9 + k * 1.7) * q * portrait();
              f.at(f.handR, at);
              l.copy(f.pos).y += 1.9 * q + f.hov;
              l.lerp(at, 0.85 * (1 - k));
              p.set(f.pos.x + sin(y) * r, max(0.35, l.y - 0.25), f.pos.z + cos(y) * r);
              return 40;
            }
          : // over the shoulder, at the one it is meant for
            (p, l, t) => {
              const n = direction(o.pos, f.pos),
                r = (3 - t * 0.35) * q * portrait();
              l.copy(f.pos).lerp(o.pos, 0.35).y = f.pos.y + 1.7 * q + f.hov;
              p.copy(f.pos).addScaledVector(n, r);
              p.x += -n.z * 1.5 * s * q;
              p.z += n.x * 1.5 * s * q;
              p.y = f.pos.y + 1.1 + t * 0.5;
              return 44;
            },
      true,
      8,
    );
  },
  hero(f) {
    setShot(
      (p, l, t) => {
        const y = f.yaw + 0.55 - t * 0.28,
          q = f.K.scale / 0.053,
          r = (4.3 - t * 0.45) * q * portrait();
        l.copy(f.pos).y += 1.55 * q + f.hov;
        p.set(f.pos.x + sin(y) * r, f.pos.y + 0.55, f.pos.z + cos(y) * r);
        return 40;
      },
      true,
      8,
    );
  },
  close(f, ang, dist) {
    setShot(
      (p, l, t) => {
        const y = f.yaw + ang + t * 0.12;
        l.copy(f.pos).y += 1.6;
        p.set(
          f.pos.x + sin(y) * dist * portrait(),
          max(0.3, f.pos.y + 1.1),
          f.pos.z + cos(y) * dist * portrait(),
        );
        return 38;
      },
      true,
      9,
    );
  },
  storm(a, d) {
    setShot(
      (p, l, t) => {
        l.set(a.pos.x * 0.5 + d.pos.x * 0.5, 3.4, (a.pos.z + d.pos.z) * 0.5);
        p.set(d.pos.x * 0.3 - 3 + t * 0.8, 0.6, 12.2 * portrait());
        return 56;
      },
      true,
      6,
      [a, d],
    );
  },
  fall(a, d) {
    const q = d.pos.clone();
    chooseShot(
      [0.45, -0.5, 0.9, -1, 0, 1.5, -1.5].map((g) => (p, l, t) => {
        l.set(q.x, 1.6 + max(0, 1.2 - t) * 1.6, q.z);
        const r = min(8 + t, 12.2) * portrait();
        p.set(q.x * 0.4 + sin(g + t * 0.1) * r, 1.1 + t * 0.35, q.z * 0.4 + cos(g + t * 0.1) * r);
        return 50;
      }),
      [d],
      6,
    );
  },
  beyond(a, d) {
    chooseShot(
      [a.wide + 1.5, -a.wide - 1.5, a.wide + 2.6, -a.wide - 2.6].map((s) => (p, l, t) => {
        const n = direction(d.pos, a.pos);
        l.copy(a.pos).lerp(d.pos, 0.4).y = 1.45 + d.pos.y * 0.3;
        p.copy(a.pos)
          .addScaledVector(n, 4.4 * portrait())
          .add(vec3(-n.z * s, 0, n.x * s));
        p.y = max(0.5, 0.8 + a.pos.y * 0.7);
        return 44;
      }),
      [a, d],
      8,
    );
  },
  // Over the shoulder and close enough to feel it
  shoulder(a, d) {
    chooseShot(
      [1, -1, 1.5, -1.5].map((s) => (p, l, t) => {
        const n = direction(d.pos, a.pos);
        l.copy(d.pos).lerp(a.pos, 0.2).y += 1.15;
        p.copy(a.pos)
          .addScaledVector(n, (2.1 - min(t, 1) * 0.25) * (a.tall / 2.2) * portrait())
          .add(vec3(-n.z * s, 0, n.x * s).multiplyScalar(a.wide + 1.15));
        p.y = 0.8 * a.tall + a.pos.y * 0.8;
        return 42;
      }),
      [a, d],
      10,
    );
  },
  // From the side at arm's length, turning slowly
  /** Before an execution. Three ways to look at it, in turn. */
  grim(a, d, lift = 0) {
    grim = (grim + 1) % 3;
    const way = grim,
      // everybody's head, however large they are and however high they are held
      big = max(1, max(a.tall, d.tall) / 2.3),
      up = max(1, 0.45 * max(a.tall, d.tall)) + lift * 0.35;
    chooseShot(
      (way == 1 ? [0.5, -0.5, 0.75, -0.75] : [0, 0.45, -0.45]).flatMap((z) =>
        [0, 1].map((k) => (p, l, t) => {
          const m = midpoint(a, d),
            n = direction(a.pos, d.pos),
            s = k ? -1 : 1,
            gap = a.pos.distanceTo(d.pos);
          l.copy(m).y = m.y * 0.6 + up;
          if (way == 1) {
            // from behind the one on one knee, up at the other
            const g = atan2(n.x, n.z) + z,
              r = ((gap * 0.5 + 2.9 - min(t, 2) * 0.2) * big + lift * 0.8) * portrait();
            l.y += 0.35;
            p.set(m.x + sin(g) * r, m.y + 0.4, m.z + cos(g) * r);
            return 46;
          }
          const g = atan2(-n.z * s, n.x * s) + z + (way ? 0 : t * 0.16),
            r = ((3.5 + gap * 0.3 + (way ? 1.4 - min(t, 1.6) * 1.25 : 0)) * big + lift * 0.8) * portrait();
          p.set(m.x + sin(g) * r, m.y + (way ? 1.3 : 0.75), m.z + cos(g) * r);
          return 40;
        }),
      ),
      [a, d],
      9,
    );
  },
  /** From the floor beside them, up at whatever is about to come down. */
  /** Low, looking up at d. With `a` it stays beside the line between the two, so that both can be seen. */
  under(d, y = 2.4, r = 3.6, a = null) {
    const q = d.pos.clone(),
      line = a && atan2(a.pos.x - q.x, a.pos.z - q.z);
    if (a) q.lerp(a.pos, 0.35);
    chooseShot(
      (a ? [1.2, -1.2, 1.5, -1.5, 1.8, -1.8].map((g) => line + g) : [0.4, -0.4, 1.1, -1.1, 2, -2]).map(
        (g) => (p, l, t) => {
          l.set(q.x, y - min(t, 1) * 0.5, q.z);
          p.set(q.x + sin(g) * r * portrait(), 0.5, q.z + cos(g) * r * portrait());
          return 50;
        },
      ),
      a ? [a, d] : [d],
      9,
    );
  },
  /** For what is drawn in the air round somebody and flat across the line: nearly from the front, past a. */
  figure(a, d) {
    chooseShot(
      [0.62, -0.62, 0.8, -0.8].map((k) => (p, l, t) => {
        const g = atan2(a.pos.x - d.pos.x, a.pos.z - d.pos.z) + k,
          r = (6 - min(t, 2) * 0.25) * portrait();
        l.copy(d.pos).y += 1.4;
        p.set(d.pos.x + sin(g) * r, 1.6, d.pos.z + cos(g) * r);
        return 48;
      }),
      [d],
      7,
    );
  },
  /** Behind the shoulder of somebody who is turning, looking at what they swing round. */
  swung(a, d) {
    let g = null;
    setShot(
      (p, l) => {
        const to = atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z);
        if (g === null) g = to;
        g += atan2(sin(to - g), cos(to - g)) * 0.15;
        const s = g + 0.5;
        l.copy(a.pos).lerp(d.pos, 0.55).y = 0.9;
        p.set(a.pos.x - sin(s) * 5.4 * portrait(), 2.7, a.pos.z - cos(s) * 5.4 * portrait());
        return 62;
      },
      true,
      5,
      [a, d],
    );
  },
  above(a, d) {
    setShot(
      (p, l, t) => {
        l.set(d.pos.x * 0.5, lerp(d.pos.y, 2, 0.4), d.pos.z * 0.5);
        p.set(1.6, 10.6 - t * 0.6, 6.2 * portrait());
        return 60;
      },
      true,
      7,
      [a, d],
    );
  },
  singular(c) {
    setShot(
      (p, l, t) => {
        l.copy(c).y -= 1.2;
        const g = 0.55 - t * 0.2;
        p.set(sin(g) * 12.3 * portrait(), 1.2 + t * 0.5, cos(g) * 12.3 * portrait());
        return 56;
      },
      true,
      6,
    );
  },
  sky(a, d) {
    chooseShot(
      [2.6, -2.6, 5, -5].map((s) => (p, l, t) => {
        l.copy(a.pos).lerp(d.pos, 0.45).y += 0.9;
        const m = d.pos;
        p.set(m.x + s, 0.5 + max(0, t - 0.9) * 1.2, m.z + 7.5 * portrait());
        return 62;
      }),
      [a, d],
      8,
    );
  },
  alone(d) {
    setShot(
      (p, l, t) => {
        const g = 0.5 + t * 0.35;
        l.copy(d.pos).y += 1.15;
        p.set(d.pos.x + sin(g) * (6.2 - t) * portrait(), 1.7, d.pos.z + cos(g) * (6.2 - t) * portrait());
        return 40;
      },
      true,
      8,
    );
  },
  grip(d) {
    setShot(
      (p, l, t) => {
        l.copy(d.pos).y += 1.4;
        p.set(d.pos.x + 2 + t * 0.6, 0.5, d.pos.z + 8.2 * portrait());
        return 50;
      },
      true,
      7,
    );
  },
  dragon(h, d) {
    setShot(
      (p, l, t) => {
        const q = h();
        l.set(q.x * 0.4, clamp(q.y * 0.6, 1.8, 5.5), q.z * 0.4);
        const g = 0.5 - t * 0.16;
        p.set(sin(g) * 12.3 * portrait(), 1 + t * 0.5, cos(g) * 12.3 * portrait());
        return 58;
      },
      true,
      5,
    );
  },
  flurry(d) {
    setShot(
      (p, l, t) => {
        const g = 0.4 + t * 0.22;
        l.copy(d.pos).y += 0.9;
        p.set(d.pos.x + sin(g) * 7.4 * portrait(), 1.3 + t * 0.4, d.pos.z + cos(g) * 7.4 * portrait());
        return 46;
      },
      true,
      9,
    );
  },
  maw(f) {
    setShot(
      (p, l, t) => {
        const h = f(0.012),
          q = f(0.085 + t * 0.012);
        l.copy(h).y += 0.1;
        p.copy(q);
        const n = hypot(q.x, q.z) || 1;
        p.x -= (q.x / n) * 2.1;
        p.z -= (q.z / n) * 2.1;
        p.y = max(0.6, q.y - 0.7);
        return 58;
      },
      true,
      14,
    );
  },
  // A fast swing round a moment that hangs in the air
  bullet(a, d, spin = 1.5) {
    chooseShot(
      [-0.9, -0.5, 0.1, 0.6, 2.4, -2.4].map((g0) => (p, l, t) => {
        const m = midpoint(a, d),
          g = g0 + t * spin,
          r = (4.3 + a.pos.distanceTo(d.pos) * 0.35) * portrait();
        l.copy(m).y += 1.2;
        p.set(m.x + sin(g) * r, m.y + 0.9, m.z + cos(g) * r);
        return 42;
      }),
      [a, d],
      12,
    );
  },
  // Low and wide, for things much larger than the fighters
  giant(p0, h = 4, g0 = 0.35) {
    const q = p0.clone();
    setShot(
      (p, l, t) => {
        l.set(q.x * 0.6, h, q.z * 0.6);
        const g = g0 - t * 0.09;
        p.set(sin(g) * 12.2 * portrait(), 0.9 + t * 0.35, cos(g) * 12.2 * portrait());
        return 60;
      },
      true,
      6,
    );
  },
  /** From the line between two halves of the world, with one of them on either side. */
  border(a, d, back = 9.5) {
    const n = direction(a.pos, d.pos).multiplyScalar(a.home > 0 ? -1 : 1),
      tall = camera.aspect < 0.9,
      // a narrow picture has no room for two people side by side, so look along the row instead
      turn = atan2(-n.z, n.x) + (tall ? 0.98 : 0);
    setShot(
      (p, l, t) => {
        l.copy(a.pos).lerp(d.pos, 0.5).y = 1.9;
        const gap = a.pos.distanceTo(d.pos),
          r = tall ? gap * 0.55 + 7 : max(back, gap * 1.05 + 2),
          g = turn + sin(t * 0.7) * 0.08;
        p.set(l.x + sin(g) * r, 1.7 + t * 0.12, l.z + cos(g) * r);
        return tall ? 58 : 50;
      },
      true,
      7,
      [a, d],
    );
  },
  /** Three or four at once: `list` are positions, seen across `n`. */
  tableau(list, n, r = 6, h = 1.7, look = 1.15) {
    const g = atan2(-n.z, n.x),
      c = vec3();
    list.forEach((q) => c.add(q));
    c.multiplyScalar(1 / list.length);
    setShot(
      (p, l, t) => {
        const G = g + (camera.aspect < 0.9 ? 0.75 : 0.25) - t * 0.09;
        l.copy(c).y = look;
        p.set(c.x + sin(G) * r * portrait(), h, c.z + cos(G) * r * portrait());
        return 44;
      },
      true,
      8,
    );
  },
  /** Low on the floor, looking up at the eclipse. */
  heaven() {
    setShot(
      (p, l, t) => {
        // past the gate, where nothing is in the way
        p.set(0, 3, -15);
        l.copy(SUN).multiplyScalar(62).add(p).x -= 7 - t * 2.4;
        return 62 - t * 6;
      },
      true,
      9,
    );
  },
  arrive(f) {
    const s = f === left ? 1 : -1;
    setShot(
      (p, l, t) => {
        const y = f.yaw + s * (0.62 - t * 0.13),
          r = (5 - min(t, 2) * 0.35) * size(f) * portrait();
        l.copy(f.pos).setY(0.58 * f.tall);
        p.set(f.pos.x + sin(y) * r, 0.75, f.pos.z + cos(y) * r);
        return 40;
      },
      true,
      8,
    );
  },
  face() {
    setShot(sideOn(left, right, 0.02, 1.1, 3.6), true, 4, [left, right]);
  },
  /** Both of them small under the closing sun. */
  eclipse(a, b) {
    const m = midpoint(a, b);
    setShot(
      (p, l, t) => {
        const r = (8.6 - min(t, 3) * 0.5) * portrait();
        p.set(m.x - SUN.x * r, 0.55, m.z - SUN.z * r);
        l.copy(p).addScaledVector(SUN, 10).y -= 0.35;
        return 46;
      },
      true,
      4,
      [a, b],
    );
  },
  ko(l0) {
    const w = l0 == left ? right : left,
      side = random() < 0.5 ? -1 : 1,
      orbit = (g0) => (p, l, t) => {
        l.copy(l0.pos).y += 0.8;
        const g = g0 + side * t * 0.4;
        p.set(l0.pos.x + sin(g) * 5.4 * portrait(), 0.7, l0.pos.z + cos(g) * 5.4 * portrait());
        return 44;
      };
    chooseShot(
      [
        ...[0.6, -0.6, 1.5, -1.5].map(orbit),
        // past the one who did it
        ...[-1, 1].map((s) => (p, l, t) => {
          const n = direction(l0.pos, w.pos);
          l.copy(l0.pos).y += 0.9;
          p.copy(w.pos).addScaledVector(n, 2.6 * portrait());
          p.x += -n.z * 2.3 * s;
          p.z += n.x * 2.3 * s;
          p.y = 1 + t * 0.15;
          return 46;
        }),
        // and from above
        ...[0.4, -0.7].map((g0) => (p, l, t) => {
          l.copy(l0.pos).y += 0.5;
          const g = g0 + side * t * 0.2;
          p.set(l0.pos.x + sin(g) * 4.6 * portrait(), 4.5, l0.pos.z + cos(g) * 4.6 * portrait());
          return 44;
        }),
      ],
      [l0],
      9,
    );
  },
  victor(f) {
    setShot(
      (p, l, t) => {
        const g = -0.45 + t * 0.17,
          r = (4 + t * 0.2) * size(f) * portrait();
        l.copy(f.pos).y += 0.62 * f.tall;
        p.set(f.pos.x + sin(g) * r, 0.55, f.pos.z + cos(g) * r);
        return 42;
      },
      true,
      8,
    );
  },
};
