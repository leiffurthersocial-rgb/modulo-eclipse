import { left, right } from '../fight/bout.js';
import { Fighter } from '../fight/Fighter.js';
import { ROSTER } from '../fighters/roster.js';
import { ageChains, stepChains } from '../fx/chain.js';
import { stepQuads } from '../fx/decals.js';
import { ageHalos, stepHalos } from '../fx/halos.js';
import { stepGates } from '../fx/gate.js';
import { stepBolts } from '../fx/lightning.js';
import { stepPuffs } from '../fx/particles.js';
import { PI, clamp, cos, exp, floor, hash, hypot, lerp, max, min, sin, vec3 } from '../core/math.js';
import { sim } from '../core/sim.js';
import { SD, fill, hemi, sun } from '../render/lights.js';
import { currentMood, setMood, stepMood } from '../render/mood.js';
import { camera, scene } from '../render/renderer.js';
import { screen } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
// The place where the character overview shows somebody: a small round stone high above the arena, out of everybody's
// way. The fight below stands still meanwhile, and finds everything as it was.
const UP = 80;
const QUIET = {
  trauma: 0,
  kick: 0,
  radial: 0,
  ca: 0,
  impact: 0,
  split: 0,
  shatter: 0,
  mirror: 0,
  white: 0,
  dof: 0,
  sat: 1,
};
const DARK = ['uDark', 'uVor', 'uFl', 'uFlare', 'uMoon'];

let base = null;
let who = null;
let kept = null;
let frame = null;
let clock = 0;
let act = -1;
let hold = 0;
export const look = vec3();
export const eye = { az: 0.45, el: 0.06, zoom: 1, held: false, v: 0 };

const stone = () => {
  const v = new Vox(),
    R = 13;
  for (let x = -R; x < R; x++)
    for (let z = -R; z < R; z++) {
      const r = hypot(x + 0.5, z + 0.5);
      if (r > R) continue;
      const n = floor(hash(x, z) * 3);
      // Broken off at the bottom, like everything that floats here
      for (let y = 0; y < 2 + floor((1 - r / R) * 9) + n; y++)
        v.set(
          x,
          -1 - y,
          z,
          y ? '#241a26' : r > R - 2 ? '#6a5560' : hash(x >> 2, z >> 2) > 0.5 ? '#43333f' : '#3a2c37',
        );
    }
  return v.geo(0.13);
};

/** Puts somebody on the stone. `el` is the part of the page they should appear in. */
export function present(kind, el) {
  frame = el;
  if (!kept) {
    kept = {
      screen: Object.fromEntries(Object.keys(QUIET).map((k) => [k, screen[k]])),
      rings: screen.rings.splice(0),
      hole: screen.hole,
      light: DARK.map((k) => uniforms[k].value),
      mood: currentMood(),
      side: uniforms.uSide.value.w,
      p: camera.position.clone(),
      q: camera.quaternion.clone(),
      fov: camera.fov,
      time: sim.time,
      dt: sim.dt,
    };
    base ??= mesh(stone(), voxMat(0.13, { rough: 0.8 }));
    base.position.y = UP;
    scene.add(base);
  }
  who?.free_();
  who = new Fighter(kind);
  // Alone up here: nobody to look at, and no edge to be held back from
  who.ghost = true;
  who.pos.set(0, UP, 0);
  who.lastPos.copy(who.pos);
  who.yaw = who.yawTo = 0;
  clock = hold = 0;
  act = -1;
  Object.assign(eye, { az: 0.45, el: 0.06, zoom: 1, v: 0, held: false });
  setMood(ROSTER[kind].id, 5);
}

/** The other way round, and everything below goes on where it stopped. */
export function dismiss() {
  if (!kept) return;
  who.free_();
  who = frame = null;
  scene.remove(base);
  Object.assign(screen, kept.screen, { hole: kept.hole });
  screen.rings.splice(0, 9, ...kept.rings);
  DARK.forEach((k, i) => (uniforms[k].value = kept.light[i]));
  uniforms.uSide.value.w = kept.side;
  camera.clearViewOffset();
  camera.position.copy(kept.p);
  camera.quaternion.copy(kept.q);
  camera.fov = kept.fov;
  camera.updateProjectionMatrix();
  sim.time = kept.time;
  sim.dt = kept.dt;
  setMood(kept.mood, 8);
  // The sky is already right when the fight can be seen again
  stepMood(1);
  sun.target.position.set(0, 0, 0);
  sun.position.copy(SD).multiplyScalar(34);
  for (const f of [left, right]) f?.root.updateMatrixWorld();
  kept = null;
}

export const presenting = () => !!who;

/** The next thing they show. */
export const perform = () => (hold = 0);

/** What they do while somebody is looking: stand there, one of their blows, stand there, be pleased. */
function routine(dt) {
  if ((hold -= dt) > 0) return;
  act++;
  const K = who.K,
    blow = K.combo[(act >> 2) % K.combo.length];
  switch (act % 4) {
    case 0:
      who.pose('idle', 130);
      hold = 3;
      break;
    case 1:
      who.pose(who.look(blow + 'W') ? blow + 'W' : 'guard', 320);
      hold = 0.35;
      break;
    case 2:
      who.pose(blow, 1500);
      hold = 0.6;
      break;
    default:
      who.pose(act % 8 == 7 ? 'win' : 'idle', 130);
      hold = 2.2;
  }
}

export function stepStage(real) {
  const dt = min(real, 0.05);
  clock += dt;
  sim.time += dt;
  sim.dt = sim.fade = dt;
  uniforms.uT.value += dt;
  Object.assign(screen, QUIET, { hole: null });
  for (const k of DARK) uniforms[k].value = 0;
  uniforms.uSide.value.w = 0;
  ageHalos(dt);
  ageChains(dt);
  routine(dt);
  who.update(dt);
  stepPuffs(dt, sim.time);
  stepBolts(dt);
  stepQuads(dt);
  stepHalos();
  stepChains();
  stepGates(dt);
  stepMood(dt);
  // Many of them wear black: more light than in a fight
  hemi.intensity *= 1.5;
  fill.intensity = 2.6;
  // Turns by itself until somebody takes over
  if (!eye.held) {
    eye.az += eye.v * dt;
    eye.v = lerp(eye.v, clock < 0.1 ? 0 : 0.22, 1 - exp(-2 * dt));
  }
  sun.target.position.set(0, UP, 0);
  sun.position.copy(sun.target.position).addScaledVector(SD, 34);

  const b = frame.getBoundingClientRect(),
    W = innerWidth,
    H = innerHeight,
    // Room for hair, halos and a raised weapon
    tall = who.tall * 1.52,
    wide = max(who.wide * 4.4, tall * 0.62),
    fov = 32,
    see = max((tall * H) / max(1, b.height), (wide * H) / max(1, b.width)) / eye.zoom,
    r = see / 2 / Math.tan((fov * PI) / 360);
  look.set(0, UP + who.tall * 0.52, 0);
  camera.position.set(sin(eye.az) * cos(eye.el) * r, look.y + sin(eye.el) * r, cos(eye.az) * cos(eye.el) * r);
  camera.fov = fov;
  camera.lookAt(look);
  // Shifts the picture, so that they stand in the middle of their part of the page
  camera.setViewOffset(W, H, W / 2 - (b.left + b.width / 2), H / 2 - (b.top + b.height / 2), W, H);
}

/** Dragging turns them round, the wheel or two fingers bring them closer, a tap makes them do something. */
export function handle(el) {
  const at = new Map();
  let moved = 0,
    apart = 0;
  el.onpointerdown = (e) => {
    at.set(e.pointerId, [e.clientX, e.clientY]);
    el.setPointerCapture(e.pointerId);
    eye.held = true;
    if (at.size == 1) moved = 0;
    apart = 0;
  };
  el.onpointermove = (e) => {
    const q = at.get(e.pointerId);
    if (!q) return;
    const dx = e.clientX - q[0],
      dy = e.clientY - q[1];
    q[0] = e.clientX;
    q[1] = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (at.size == 1) {
      eye.az -= dx * 0.011;
      eye.el = clamp(eye.el + dy * 0.006, -0.25, 0.9);
      eye.v = clamp(-dx * 0.5, -4, 4);
    } else {
      const [a, b] = [...at.values()],
        d = hypot(a[0] - b[0], a[1] - b[1]);
      if (apart) eye.zoom = clamp((eye.zoom * d) / apart, 0.7, 3);
      apart = d;
    }
  };
  el.onpointerup = el.onpointercancel = (e) => {
    at.delete(e.pointerId);
    apart = 0;
    if (at.size) return;
    eye.held = false;
    if (moved < 6 && e.type == 'pointerup') perform();
  };
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      eye.zoom = clamp(eye.zoom * exp(-e.deltaY * 0.0012), 0.7, 3);
    },
    { passive: false },
  );
  el.onkeydown = (e) => {
    const d = { ArrowLeft: 0.25, ArrowRight: -0.25 }[e.key];
    if (d) eye.az += d;
    else if (e.key == 'Enter') perform();
    else return;
    e.preventDefault();
  };
}
