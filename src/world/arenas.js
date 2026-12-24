import * as THREE from 'three';
import {
  PI,
  abs,
  atan2,
  cos,
  floor,
  hash,
  hypot,
  max,
  min,
  noise,
  pick,
  sin,
  sqrt,
  vec3,
} from '../core/math.js';
import { drySea, library, moon, roofs, stands } from './places.js';
import { scene } from '../render/renderer.js';
import { SUN } from '../render/uniforms.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
// The places a bout can happen in. Each one is a floor, an arch, nine things that break, six fires,
// islands in the distance and one huge thing on the horizon. They are built the first time they are needed.

const stone = voxMat(0.5, { rough: 0.85 });
const fine = voxMat(0.25, { rough: 0.8 });
const vast = voxMat(1, { rough: 0.9, bev: 0.2 });

export const some = (list, x, y, z) =>
  list[floor(hash(x * 1.3 + 7, y * 2.1, z * 1.7) * list.length) % list.length];

/** The rock under the arena. `top` is a pair of colours for the rim, `side` a few for the cliffs. */
export function island(g, top, side, icicles = 0) {
  const r = new Vox();
  for (let x = -31; x < 31; x++)
    for (let z = -31; z < 31; z++) {
      const d = hypot(x + 0.5, z + 0.5),
        n = noise(x * 0.16 + 9, z * 0.16 + 4);
      if (d > 28.5 + n * 3) continue;
      const dep = floor((1 - d / 32) ** 0.75 * 20 * (0.55 + n * 0.8) + hash(x, z) * (2.2 + icicles)) + 1,
        up = d > 25.4 ? (hash(floor(x / 3), floor(z / 3)) > 0.55 ? -1 : -2) : -3;
      for (let y = up; y >= up - dep; y--)
        if (y > up - 2 || y < up - dep + 4 || d > 18)
          r.set(x, y, z, y === up ? top[n > 0.55 ? 0 : 1] : some(side, x, y, z));
    }
  g.add(mesh(r.geo(0.5), stone, 0));
}

/** Instead of rock: the top of a building, square, with lights in the windows all the way down. */
export function tower(g, wall) {
  const v = new Vox(),
    R = 30;
  for (let y = -4; y > -64; y--) {
    const r = y > -8 ? R : R - 2;
    for (let i = -r; i < r; i++)
      for (const [x, z] of [
        [i, -r],
        [i, r - 1],
        [-r, i],
        [r - 1, i],
      ])
        v.set(x, y, z, ...[y > -8 ? '#3a4658' : wall(x, y, z, '#232c3c')].flat());
  }
  for (let x = -R; x < R; x++)
    for (let z = -R; z < R; z++) {
      const d = hypot(x + 0.5, z + 0.5);
      if (d > 25)
        v.box(
          x,
          -4,
          z,
          x,
          -3,
          z,
          max(abs(x + 0.5), abs(z + 0.5)) > R - 2 ? '#4a586e' : (x + z) % 4 ? '#2b3648' : '#232c3c',
        );
    }
  g.add(mesh(v.geo(0.5), fine, 0));
}

/** Nine breakable things round the edge, from up to four models. Each model carries its height in units. */
export function circle(g, models, order = [0, 1, 3, 2, 0, 1, 2, 3, 1, 0], mat = fine) {
  const L = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.31;
    // The arch stands here
    if (abs(a - PI * 1.5) < 0.35) continue;
    const V = models[order[i] % models.length],
      o = mesh(V.g, mat, 1);
    o.position.set(cos(a) * 13.7, -0.75, sin(a) * 13.7);
    o.rotation.y = -a + hash(i) * 0.2;
    g.add(o);
    L.push({ o, V, x: o.position.x, z: o.position.z, h: V.h, up: true });
  }
  return L;
}
export const model = (v, h) => {
  v.g = v.geo(0.25);
  v.h = h * 0.25;
  return v;
};

export function fires(g, v) {
  const geo = v.geo(0.14);
  return [...Array(6)].map((_, i) => {
    const a = ((i + 0.5) / 6) * PI * 2,
      o = mesh(geo, fine);
    o.position.set(cos(a) * 12.1, 0, sin(a) * 12.1);
    g.add(o);
    const b = vec3(o.position.x, 1.35, o.position.z);
    b.o = o;
    b.s = (i + 3) % 6;
    return b;
  });
}

/** Legs at 17 cubes either side: the camera counts on that. */
export function arch(g, v, mat = fine) {
  const o = mesh(v.geo(0.25), mat);
  o.position.set(1.4, -0.75, -14.6);
  g.add(o);
  return { o, V: v, x: 1.4, z: -14.6, h: 9, up: true };
}

export function drifting(g, top, side, dress) {
  return [...Array(7)].map((_, k) => {
    const f = new Vox(),
      R = 4 + floor(hash(k, 5) * 5);
    for (let x = -R; x < R; x++)
      for (let z = -R; z < R; z++) {
        const d = hypot(x + 0.5, z + 0.5);
        if (d > R) continue;
        const n = floor((R - d) * (1 + hash(x, z)));
        for (let y = 0; y >= -n; y--) f.set(x, y, z, y == 0 ? top : side);
      }
    dress?.(f, k, R);
    const o = mesh(f.geo(0.6), stone, 1),
      a = PI * 1.5 + (k - 3) * 0.42;
    o.castShadow = false;
    o.position.set(cos(a) * (26 + hash(k) * 26), -3 + hash(k, 2) * 10, sin(a) * (26 + hash(k) * 26));
    o.by = o.position.y;
    g.add(o);
    return o;
  });
}

export const backdrop = (g, v, s, x, y, z, turn = 0) => {
  const o = mesh(v.geo(s), vast);
  o.castShadow = o.receiveShadow = false;
  o.position.set(x, y, z);
  o.rotation.y = turn;
  g.add(o);
  return o;
};

function temple(g) {
  island(g, ['#5b4c4a', '#4d4450'], ['#3a2b36', '#43303a', '#33262f']);
  const pil = (h, broken) => {
    const p = new Vox().cb(8, 0, 1, 8, '#6d5f60').cb(6, 2, 3, 6, '#857468');
    for (let y = 4; y < h; y++)
      p.cb(4, y, y, 4, (x, yy, z) =>
        broken && y > h - 5 && hash(x, y, z) > (h - y) / 5 ? undefined : y % 7 == 0 ? '#8d7a70' : '#655a60',
      );
    if (!broken) p.cb(6, h, h + 1, 6, '#857468').cb(8, h + 2, h + 2, 8, '#6d5f60');
    return model(p, h);
  };
  const pillars = circle(g, [pil(24), pil(15, 1), pil(19, 1), pil(28)]);
  const braziers = fires(
    g,
    new Vox()
      .cb(6, 0, 0, 6, '#3a2b30')
      .cb(2, 1, 5, 2, '#3a2b30')
      .cb(6, 6, 6, 6, '#4c383a')
      .cb(8, 7, 8, 8, (x, y, z) => (abs(x + 0.5) > 3 || abs(z + 0.5) > 3 ? '#5c4442' : ['#ff8a30', 3])),
  );
  const t = new Vox();
  for (const s of [-1, 1])
    t.box(s * 17 - 2, 0, -2, s * 17 + 1, 33, 1, (x, y, z) =>
      y < 4 ? '#33262b' : hash(x, y >> 1, z) > 0.93 ? '#7c2a24' : '#a8362b',
    );
  t.box(-21, 24, -1, 20, 26, 0, '#8e2d26');
  for (let x = -26; x < 26; x++) {
    const up = floor((abs(x + 0.5) / 26) ** 2.6 * 5);
    t.box(x, 33 + up, -3, x, 35 + up, 2, '#a8362b');
    t.box(x, 36 + up, -4, x, 36 + up, 3, '#2c2027');
  }
  t.box(-2, 27, -1, 1, 32, 0, (x, y) => ['#ffb25e', y % 2 ? 1.6 : 0.8]);
  const isles = drifting(g, '#5b4c4a', '#3a2b36', (f, k) => k % 2 && f.cb(4, 1, 7 + k, 4, '#655a60'));
  return { pillars, braziers, isles, gate: arch(g, t) };
}

// A lake that froze with everything in it
function lake(g) {
  island(g, ['#dfeaf2', '#a9c3d6'], ['#6f93b0', '#8fb3cb', '#5a7b98'], 5);
  const pine = (h) => {
    const p = new Vox().cb(2, 0, h, 2, '#4a3830');
    for (let y = 5; y < h + 4; y++) {
      const w = 1.4 + ((h + 4 - y) / h) * 7 * (0.55 + 0.45 * (((h + 4 - y) % 5) / 5));
      for (let x = -9; x < 9; x++)
        for (let z = -9; z < 9; z++) {
          const q = hypot(x + 0.5, z + 0.5);
          if (q < w && q > w - 2.4)
            p.set(x, y, z, hash(x, y, z) > 0.62 ? '#e8f2f8' : hash(x, y, z) > 0.3 ? '#2c4a4c' : '#1f383c');
        }
    }
    return model(p, h + 4);
  };
  const shard = (h) => {
    const p = new Vox();
    for (let y = 0; y < h; y++) {
      const w = max(1, 5 * (1 - y / h) + (y < 3 ? 1 : 0)),
        l = floor(y * 0.14);
      for (let x = -6; x < 6; x++)
        for (let z = -6; z < 6; z++)
          if (abs(x + 0.5) + abs(z + 0.5) * 0.8 < w)
            p.set(x + l, y, z, some(['#bfe2f0', '#8fc4dc', '#e6f6fb'], x, y, z), 0.12);
    }
    return model(p, h);
  };
  const pillars = circle(g, [pine(22), shard(16), pine(17), pine(28)]);
  const braziers = fires(
    g,
    new Vox()
      .cb(4, 0, 5, 4, '#3c4654')
      .cb(6, 0, 1, 6, '#e2ecf2')
      .cb(6, 6, 9, 6, (x, y, z) => (abs(x + 0.5) > 2 && abs(z + 0.5) > 2 ? '#2a323e' : ['#7fd0ff', 1.8]))
      .cb(8, 10, 10, 8, '#e2ecf2'),
  );
  // two ribs of something that did not make it to the shore
  const t = new Vox();
  for (const s of [-1, 1])
    for (let i = 0; i < 48; i++) {
      const u = i / 47,
        x = s * (17 - (u > 0.45 ? ((u - 0.45) / 0.55) ** 1.7 * 15.5 : 0)),
        y = floor(sin(min(1, u * 1.12) * PI * 0.5) * 35),
        w = u > 0.85 ? 1 : 2;
      for (let a = -w; a < w; a++)
        for (let b = -w; b < w; b++)
          for (let c = 0; c < 2; c++)
            t.set(floor(x) + a, y + c, b, hash(floor(x) + a, y, b) > 0.75 ? '#b9b2a6' : '#d9d2c4');
      if (i % 9 == 5) t.box(floor(x) - 2, y + 2, -2, floor(x) + 1, y + 2, 1, '#eef6fa');
    }
  t.box(-4, 34, -2, 3, 37, 1, '#c8c0b2').box(-1, 26, 0, 0, 33, 0, ['#9fdcff', 1.2]);
  const isles = drifting(g, '#e4eef4', '#7fa2bc', (f, k) => {
    if (k % 2)
      for (let y = 1; y < 9; y++)
        f.cb(max(1, (10 - y) >> 1) * 2, y, y, max(1, (10 - y) >> 1) * 2, y % 3 ? '#2c4a4c' : '#e4eef4');
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}

// Under the mountain, where the first weapons were made and nobody put the fire out
function forge(g) {
  island(g, ['#3a3034', '#2b2428'], ['#211b20', '#2e2226', '#4a2018']);
  const basalt = (h) => {
    const p = new Vox();
    for (let x = -5; x < 5; x++)
      for (let z = -5; z < 5; z++) {
        if (hypot(x + 0.5, z + 0.5) > 5) continue;
        const H = h - floor(hash(x >> 1, z >> 1) * 9);
        for (let y = 0; y < H; y++)
          p.set(
            x,
            y,
            z,
            ...(noise(x * 0.4 + z * 0.5, y * 0.22) > 0.72
              ? ['#ff7a2a', 1.6]
              : [some(['#2c262c', '#383038', '#241f25'], x >> 1, y >> 2, z >> 1), 0]),
          );
      }
    return model(p, h);
  };
  const chain = (h) => {
    const p = new Vox().cb(8, 0, 2, 8, '#3c3438').cb(6, 3, 5, 6, '#54484a');
    for (let y = 6; y < h; y++) {
      const s = floor(y / 4) % 2;
      for (const k of [-2, 1]) p.box(s ? k : 0 - 1, y, s ? -1 : k, s ? k : 0, y, s ? 0 : k, '#6a5a54');
      if (y % 4 == 0) p.cb(s ? 4 : 2, y, y, s ? 2 : 4, '#7d6a60');
    }
    return model(p, h);
  };
  const pillars = circle(g, [basalt(22), chain(20), basalt(16), basalt(30)]);
  const braziers = fires(
    g,
    new Vox()
      .cb(8, 0, 1, 8, '#2c262c')
      .cb(4, 2, 4, 4, '#3c3438')
      .cb(10, 5, 6, 8, '#4a4046')
      .cb(8, 7, 8, 6, (x, y, z) => (abs(x + 0.5) > 3 || abs(z + 0.5) > 2 ? '#5a4c4e' : ['#ffb040', 3.4])),
  );
  // two hammers crossed over a doorway
  const t = new Vox();
  for (const s of [-1, 1]) {
    t.box(s * 17 - 3, 0, -3, s * 17 + 2, 30, 2, (x, y, z) =>
      noise(x * 0.5 + y * 0.1, z + y * 0.35) > 0.74
        ? ['#ff6a20', 1.8]
        : some(['#2c262c', '#3a3036', '#463a3c'], x >> 1, y >> 1, z >> 1),
    );
    t.box(s * 17 - 4, 30, -4, s * 17 + 3, 33, 3, '#6a5648');
    for (let i = 0; i < 34; i++) {
      const x = floor(s * (17 - i)),
        y = 30 + floor(i * 0.36);
      t.box(x - 1, y, -1, x, y + 2, 0, '#5a4638');
    }
    t.box(s * -15 - 4, 40, -4, s * -15 + 3, 47, 3, (x, y, z) =>
      y == 43 ? ['#ffb040', 1.5] : some(['#54484a', '#6a5a5a'], x, y, z),
    );
  }
  t.box(-4, 27, -2, 3, 34, 1, (x, y) => (abs(x + 0.5) + abs(y - 30.5) < 4 ? ['#ffb040', 2.4] : '#463a3c'));
  // three falls of lava with nothing under them
  const falls = [];
  const fg = new THREE.PlaneGeometry(1, 1, 1, 1);
  for (const [x, z, w, h] of [
    [30, -44, 5, 46],
    [38, -34, 3, 38],
    [-46, -26, 4, 42],
    [8, -60, 6, 50],
  ]) {
    const o = new THREE.Mesh(fg, lava);
    o.scale.set(w, h, 1);
    o.position.set(x, 4, z);
    o.lookAt(0, 4, 0);
    o.layers.enable(1);
    g.add(o);
    falls.push(o);
  }
  const isles = drifting(g, '#3a3034', '#241d22', (f, k, R) => {
    for (let i = 0; i < 6; i++)
      f.set(floor(hash(k, i) * R) - (R >> 1), 0, floor(hash(i, k) * R) - (R >> 1), '#ff8030', 2.4);
    if (k % 2) f.cb(4, 1, 4 + k, 4, '#2c262c');
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}

const lava = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 } },
  vertexShader:
    'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform float uT;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 c=floor(vec2(u.x*9.,u.y*70.+uT*9.));float n=h(c),m=h(floor(vec2(u.x*9.,u.y*17.+uT*3.)));
 float e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);if(e<h(c+3.)*.9)discard;
 gl_FragColor=vec4(mix(vec3(1.5,.16,.02),vec3(5.,1.7,.3),n*.45+m*.55)*smoothstep(0.,.25,u.y),1.);}`,
});

// A courtyard the forest took back, at the foot of the tree that holds everything up
function garden(g) {
  island(g, ['#3f6b4a', '#2f5540'], ['#3a3a34', '#4a4438', '#2e3a30']);
  const moss = (x, y, z, a = '#6a6f68') =>
    noise(x * 0.4 + 3, y * 0.3 + z * 0.4) > 0.52 ? some(['#4a8a55', '#3d7549'], x, y, z) : a;
  const ruin = (h) => {
    const p = new Vox().cb(8, 0, 2, 8, moss);
    for (let y = 3; y < h; y++)
      p.cb(6, y, y, 6, (x, yy, z) =>
        y > h - 6 && hash(x, y, z) > (h - y) / 6 ? undefined : moss(x, y, z, y % 6 ? '#7a7d74' : '#5a5e58'),
      );
    for (let i = 0; i < 5; i++)
      for (let y = 0; y < 5 + hash(i, h) * 8; y++)
        p.set(i - 3, h - 4 - y, 3, y % 3 ? '#3d8a50' : '#6fd07a', y % 3 ? 0 : 0.5);
    return model(p, h);
  };
  const cap = (h, w) => {
    const p = new Vox();
    for (let y = 0; y < h; y++)
      p.cb(y < 3 ? 6 : 4, y, y, y < 3 ? 6 : 4, some(['#cfc6b0', '#b8ae98'], y, 1, 1)).round(4, y, y, 4);
    for (let y = 0; y < 6; y++) {
      const r = w * sqrt(1 - (y / 6.4) ** 2);
      for (let x = -w; x < w; x++)
        for (let z = -w; z < w; z++) {
          const q = hypot(x + 0.5, z + 0.5);
          if (q < r && (q > r - 2 || y > 3 || y == 0))
            p.set(
              x,
              h + y,
              z,
              ...(y == 0
                ? ['#8ff0d8', 1.5]
                : hash(x >> 1, z >> 1) > 0.86
                  ? ['#d8fff0', 1.4]
                  : [y < 3 ? '#2a6a78' : '#327f8c', 0.12]),
            );
        }
    }
    return model(p, h + 6);
  };
  const pillars = circle(g, [ruin(22), cap(13, 9), ruin(16), cap(21, 11)]);
  const braziers = fires(
    g,
    new Vox()
      .cb(6, 0, 0, 6, '#4a5a48')
      .cb(2, 1, 5, 2, '#7a7d74')
      .cb(6, 6, 9, 6, (x, y, z) => (abs(x + 0.5) > 2 && abs(z + 0.5) > 2 ? '#4a4438' : ['#a8ffb0', 1.7]))
      .cb(4, 10, 10, 4, '#5a5e58'),
  );
  // roots that grew into an arch
  const t = new Vox();
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 60; i++) {
        const u = i / 59,
          x = floor(s * (17 - u ** 2.4 * 17) + sin(u * 11 + k * 2.1) * 1.7),
          y = floor(sin(u * PI * 0.5) * 33 + k),
          z = floor(cos(u * 9 + k * 2.1) * 1.8);
        t.box(x - 1, y, z - 1, x + 1, y + 1, z + 1, (X, Y, Z) =>
          some(['#5a4632', '#6a5238', '#4a3a2c'], X, Y, Z),
        );
        if (Y4(i, k)) t.box(x - 2, y + 2, z - 1, x + 1, y + 2, z + 1, '#4a8a55');
        if (i % 13 == 6 && k == 1)
          for (let q = 1; q < 5; q++) t.set(x, y - q - 1, z, q > 3 ? '#b8ffc0' : '#3d7549', q > 3 ? 2.4 : 0);
      }
  // the tree
  const T = new Vox();
  for (let y = 0; y < 62; y++) {
    const w = 5 + 9 * max(0, 1 - y / 14) ** 2 + 3 * max(0, (y - 44) / 18);
    for (let x = -16; x < 16; x++)
      for (let z = -16; z < 16; z++) {
        const a = atan2(z, x),
          q = hypot(x + 0.5, z + 0.5),
          W = w * (0.82 + 0.26 * sin(a * 5 + y * 0.12));
        if (q < W && q > W - 2.5)
          T.set(
            x,
            y,
            z,
            ...(noise(a * 3 + 9, y * 0.07 + a) > 0.77
              ? ['#9affc0', 0.9]
              : [some(['#5a4a3c', '#6a5846', '#4a3d34'], x, y, z), 0]),
          );
      }
  }
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4,
      R = 11 + hash(k, 1) * 17,
      cx = floor(cos(a) * R),
      cz = floor(sin(a) * R * 0.7),
      cy = 56 + floor(hash(k, 2) * 16 - R * 0.2),
      r = 9 + floor(hash(k, 3) * 5);
    for (let x = -r; x < r; x++)
      for (let y = -4; y < 6; y++)
        for (let z = -r; z < r; z++) {
          const q = hypot((x + 0.5) / r, (y + 0.5) / 5.5, (z + 0.5) / r);
          if (q < 1 && q > 0.7 && hash(x + k, y, z) > 0.12)
            T.set(
              cx + x,
              cy + y,
              cz + z,
              ...(hash(x, y + k, z) > 0.93
                ? ['#d0ffd8', 1.8]
                : [some(['#2f7a58', '#3a8f62', '#256650'], x, y, z), 0.06]),
            );
        }
    for (let i = 0; i < 20; i++)
      T.box(
        floor((cx * i) / 20) - 1,
        48 + floor(((cy - 48) * i) / 20),
        floor((cz * i) / 20) - 1,
        floor((cx * i) / 20) + 1,
        50 + floor(((cy - 48) * i) / 20),
        floor((cz * i) / 20) + 1,
        '#5a4a3c',
      );
  }
  backdrop(g, T, 0.85, -28, -16, -46);
  const isles = drifting(g, '#3f6b4a', '#4a4438', (f, k, R) => {
    if (k % 2) f.cb(2, 1, 6, 2, '#5a4632').cb(6, 6, 8, 6, '#3a8f62').cb(4, 9, 9, 4, '#4aa870');
    else for (let y = 1; y < 9; y++) f.set(R - 2, -y, 0, '#6fd0ff', 1);
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}
const Y4 = (i, k) => i % 7 == 3 + k;

/**
 * name; build; `skies`: its colours as in a fighter's data.js and what falls through the air, a new one each visit;
 * which particles the fires burn;
 * floor: paving, joints, bands, rune beds, how wet it is.
 */
export const ARENAS = {
  temple: {
    name: 'The Broken Temple',
    build: temple,
    skies: [
      {
        mood: [
          '#0e2140',
          '#9a5c5a',
          '#2a2442',
          '#e39a7e',
          '#ffd2a0',
          '#ffc79a',
          4.2,
          '#a58fc4',
          '#5a3040',
          1.5,
        ],
        weather: null,
      },
      {
        mood: [
          '#04070f',
          '#24365a',
          '#0a1020',
          '#3c5684',
          '#a8c4ff',
          '#b4ccff',
          2.9,
          '#5a74a8',
          '#241c30',
          1.4,
        ],
        weather: { kind: 'tide', rate: 150, from: 9, fall: -15, drift: -1.5, life: 0.7, size: 0.05 },
      },
    ],
    flame: 'fire',
    floor: { pave: '#4b434d', joint: '#1c161d', band: '#8d7a70', bed: '#201820', wet: 0 },
    ring: true,
  },
  lake: {
    name: 'The Lake of Long Sleep',
    build: lake,
    skies: [
      {
        mood: [
          '#12304e',
          '#a8c4d8',
          '#4a6a86',
          '#dcecf4',
          '#f4fbff',
          '#eaf4ff',
          4,
          '#a8c6e0',
          '#5a7488',
          1.5,
        ],
        weather: { kind: 'snow', rate: 70, from: 9, fall: -2.2, drift: 1.6, life: 4, size: 0.075 },
      },
      {
        mood: [
          '#030a18',
          '#1c6a62',
          '#08182a',
          '#2f8f86',
          '#9affd8',
          '#b8ffe8',
          2.7,
          '#4a8a98',
          '#1c3a48',
          1.4,
        ],
        weather: { kind: 'snow', rate: 26, from: 7, fall: -0.9, drift: 0.5, life: 6, size: 0.06 },
      },
    ],
    flame: 'ice',
    floor: { pave: '#6f98b2', joint: '#dbe9f0', band: '#c8dce6', bed: '#27465e', wet: 0.45 },
  },
  forge: {
    name: 'The Under-Forge',
    build: forge,
    skies: [
      {
        mood: [
          '#120c10',
          '#8a2c14',
          '#1c1216',
          '#c0481c',
          '#ff9a48',
          '#ffa468',
          3.7,
          '#a07068',
          '#5a2414',
          1.5,
        ],
        weather: { kind: 'ember', rate: 26, from: -1, fall: 2.2, life: 4, size: 0.05 },
      },
      {
        mood: [
          '#08090e',
          '#3a4250',
          '#12141a',
          '#5a6472',
          '#cfd8e6',
          '#c4d2ea',
          3.1,
          '#7a8290',
          '#3a2820',
          1.4,
        ],
        weather: { kind: 'dust', rate: 60, from: 8, fall: -1.1, drift: 0.8, life: 6, size: 0.06 },
      },
    ],
    flame: 'fire',
    floor: { pave: '#5a5054', joint: '#1e171b', band: '#6a5648', bed: '#1c1012', wet: -0.1 },
  },
  garden: {
    name: 'The Garden That Won',
    build: garden,
    skies: [
      {
        mood: [
          '#061a2c',
          '#4a8a86',
          '#123040',
          '#7ab8a4',
          '#fff2c0',
          '#ffeec4',
          3.9,
          '#7aa0b0',
          '#33402e',
          1.5,
        ],
        weather: { kind: 'wind', rate: 14, from: 1.4, fall: 0.35, life: 5, size: 0.05 },
      },
      {
        mood: [
          '#2a3a6a',
          '#e8a860',
          '#4a3a4a',
          '#f0c088',
          '#fff0c8',
          '#ffe2b0',
          4.2,
          '#b09a90',
          '#4a3a24',
          1.5,
        ],
        weather: { kind: 'gold', rate: 12, from: 6, fall: -0.7, drift: 1.2, life: 6, size: 0.06 },
      },
    ],
    flame: 'wind',
    floor: { pave: '#66645c', joint: '#2f5a3e', band: '#8a9080', bed: '#1c2c24', wet: 0.12, moss: '#3f7a4c' },
  },
  roofs: {
    name: 'The Tallest Roof',
    build: roofs,
    skies: [
      {
        mood: [
          '#070b1a',
          '#4a3a5c',
          '#0e1424',
          '#5a5a86',
          '#ffc0a0',
          '#c8d0ff',
          3,
          '#6a7ab0',
          '#3a2a3a',
          1.4,
        ],
        weather: { kind: 'tide', rate: 190, from: 9, fall: -16, drift: -2, life: 0.65, size: 0.045 },
      },
      {
        mood: [
          '#1c2c58',
          '#f09a78',
          '#4a4468',
          '#f0b8a0',
          '#ffe0c0',
          '#ffd0a8',
          3.9,
          '#9a92b8',
          '#54404a',
          1.4,
        ],
        weather: { kind: 'snow', rate: 40, from: 8, fall: -1.4, drift: 1, life: 5, size: 0.065 },
      },
    ],
    flame: 'fire',
    floor: { pave: '#3c485a', joint: '#161c28', band: '#6a5a52', bed: '#141a26', wet: 0.5 },
  },
  library: {
    name: 'The Library That Rose',
    build: library,
    skies: [
      {
        mood: [
          '#1c1016',
          '#a8683a',
          '#2a1a1c',
          '#c89058',
          '#ffe0a8',
          '#ffcf90',
          3.8,
          '#a88a78',
          '#4a2c1c',
          1.5,
        ],
        weather: { kind: 'snow', rate: 16, from: 0, fall: 0.9, drift: 0.5, life: 7, size: 0.1 },
      },
      {
        mood: [
          '#050818',
          '#2c3a78',
          '#0c1028',
          '#4a5a9a',
          '#e8dcff',
          '#c8ccff',
          2.9,
          '#6a70b0',
          '#4a2c24',
          1.4,
        ],
        weather: { kind: 'gold', rate: 18, from: 0, fall: 0.8, life: 6, size: 0.05 },
      },
    ],
    flame: 'fire',
    floor: { pave: '#5a3a28', joint: '#22130e', band: '#8a6a3a', bed: '#2a1812', wet: 0.08 },
  },
  moon: {
    name: 'The Far Side',
    build: moon,
    skies: [
      {
        mood: [
          '#010205',
          '#0c1018',
          '#1a1a22',
          '#4a4c58',
          '#fff4e0',
          '#fff8ee',
          4.4,
          '#50587a',
          '#30303a',
          1.2,
        ],
        weather: { kind: 'dust', rate: 14, from: 0.4, fall: 0.5, life: 7, size: 0.05 },
      },
      {
        mood: [
          '#020410',
          '#16306a',
          '#0c1428',
          '#3a62a8',
          '#a8d0ff',
          '#d0e2ff',
          3.4,
          '#4a6ab0',
          '#2a2a40',
          1.4,
        ],
        weather: { kind: 'dust', rate: 14, from: 0.4, fall: 0.5, life: 7, size: 0.05 },
      },
    ],
    flame: 'time',
    floor: { pave: '#8e8c98', joint: '#4a4856', band: '#1b1c26', bed: '#5c5a68', wet: -0.1 },
  },
  stands: {
    name: 'The Seats Are Taken',
    build: stands,
    skies: [
      {
        mood: [
          '#2a1a2c',
          '#c86a44',
          '#4a2830',
          '#f0a868',
          '#ffe0a8',
          '#ffc890',
          4.2,
          '#a08090',
          '#6a4030',
          1.5,
        ],
        weather: { kind: 'dust', rate: 34, from: 1, fall: -0.1, drift: 3.4, life: 4, size: 0.06 },
      },
      {
        mood: [
          '#0a0408',
          '#7a1c24',
          '#1c0a12',
          '#a83a30',
          '#ff9a70',
          '#ffb498',
          3,
          '#6a4a6a',
          '#3a1c20',
          1.4,
        ],
        weather: { kind: 'fire', rate: 26, from: 0.2, fall: 0.9, drift: 0.6, life: 5, size: 0.05 },
      },
    ],
    flame: 'fire',
    floor: { pave: '#a87e54', joint: '#6a4a34', band: '#7a2a28', bed: '#5a3c2c', wet: -0.1 },
  },
  sea: {
    name: 'The Sea That Left',
    build: drySea,
    skies: [
      {
        mood: [
          '#24404a',
          '#d8b888',
          '#4a6468',
          '#ecd8b0',
          '#fff0c8',
          '#ffe8c0',
          4.1,
          '#9ab8b8',
          '#6a5840',
          1.5,
        ],
        weather: { kind: 'dust', rate: 40, from: 2, fall: -0.2, drift: 4.5, life: 4, size: 0.07 },
      },
      {
        mood: [
          '#040c10',
          '#2a6a5a',
          '#0c1c20',
          '#4a9480',
          '#b8ffd8',
          '#c0f0d8',
          2.8,
          '#5a8a8a',
          '#3a3428',
          1.35,
        ],
        weather: { kind: 'snow', rate: 20, from: 3, fall: 0.25, drift: 0.8, life: 7, size: 0.05 },
      },
    ],
    flame: 'ghost',
    floor: { pave: '#a08a68', joint: '#6a5a44', band: '#5a6a5c', bed: '#5c4e3c', wet: -0.05 },
  },
};

// What stands right now. The arrays keep their identity, so everyone can hold on to them
export const pillars = [];
export const braziers = [];
export const isles = [];
export let gate;
export let arena = 'temple';
const built = {};

/** Puts up the set for `k`. The floor, the sky and the weather read ARENAS[arena] themselves. */
export function raise(k) {
  if (built[arena]) built[arena].group.visible = false;
  arena = k;
  if (!built[k]) {
    const group = new THREE.Group();
    built[k] = { ...ARENAS[k].build(group), group };
    scene.add(group);
  }
  const s = built[k];
  s.group.visible = true;
  pillars.splice(0, 9, ...s.pillars);
  braziers.splice(0, 6, ...s.braziers);
  isles.splice(0, 7, ...s.isles);
  gate = s.gate;
  brokenRing.visible = !!ARENAS[k].ring;
}

const rg = new Vox();
for (let x = -24; x < 24; x++)
  for (let y = -24; y < 24; y++) {
    const d = hypot(x + 0.5, y + 0.5),
      a = atan2(y, x);
    if (d < 19 || d > 23.4) continue;
    const g = (((a + PI) / (2 * PI)) * 11) % 1;
    if (g > 0.84 || (floor(((a + PI) / (2 * PI)) * 11) == 6 && g > 0.3)) continue;
    const lit = abs(d - 21.2) < 0.7;
    for (let z = -1; z < 2; z++)
      if (hash(x, y, z) > 0.05)
        rg.set(
          x,
          y,
          z,
          lit && z == 1 ? '#ffc890' : pick(['#4a3844', '#554250', '#3f303b']),
          lit && z == 1 ? 1.4 : 0,
        );
  }
export const brokenRing = mesh(rg.geo(0.85), voxMat(0.85, { rough: 0.9 }));
brokenRing.castShadow = false;
brokenRing.position.copy(SUN).multiplyScalar(78);
brokenRing.lookAt(0, 2, 0);
scene.add(brokenRing);

/** Everything in the set that moves by itself. */
export function stepSet(real, time) {
  lava.uniforms.uT.value = time;
  brokenRing.rotateZ(real * 0.012);
  isles.forEach((o, i) => (o.position.y = o.by + sin(time * 0.3 + i * 2) * 0.5));
}
