import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, hash, hypot, max, sin, smooth } from '../../core/math.js';
import { tween } from '../../core/sim.js';
import { Fighter } from '../../fight/Fighter.js';
import { ghosts } from '../../fight/bout.js';
import { clampToArena, direction } from '../../fight/combat.js';
import { deal } from '../../fight/deck.js';
import { thing } from '../../fight/projectiles.js';
import { KITS } from '../kits.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { impact } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { tag } from '../../ui/hud.js';
// Mirrors, and whoever steps out of them.

const mat = voxMat(0.085, { bev: 0, rough: 0.12, metal: 0.2, rim: '#f0d0ff' });
/** The light in all mirrors at once. */
export const paneMat = mat;
const paneVox = new Vox();
for (let x = -9; x < 9; x++)
  for (let y = 0; y < 32; y++) {
    const q = hypot((x + 0.5) / 9, (y - 15.5) / 16.4);
    if (q > 1) continue;
    if (q > 0.86) paneVox.box(x, y, -1, x, y, 1, hash(x, y) > 0.8 ? '#4a4468' : '#1c1a30');
    else {
      const k = x + y;
      paneVox.set(
        x,
        y,
        0,
        k > 22 && k < 27 ? '#ffffff' : k > 15 && k < 18 ? '#dcd4f4' : y > 16 ? '#8a84b8' : '#6a649c',
        k > 22 && k < 27 ? 0.8 : 0.28,
      );
    }
  }
const paneGeo = paneVox.geo(0.085);

/** A mirror standing at `p`, looking towards `look`. */
export function pane(p, look, s = 1) {
  const o = thing(paneGeo, mat);
  o.position.set(p.x, p.y, p.z);
  o.rotation.y = atan2(look.x - p.x, look.z - p.z);
  o.scale.setScalar(s);
  return o;
}

/** Gone, and everybody within reach knows it. */
export function smash(o, n = 26) {
  if (!o.visible) return;
  o.visible = false;
  const p = o.position.clone().setY(o.position.y + 1.3 * o.scale.y);
  shards(p, n);
  sfx.glass(0.9);
}

/** Splinters: some of light, some of glass. */
export function shards(p, n = 30, sp = 7, dir) {
  burst(p, n, PARTICLE.glass, sp, { size: 0.09, life: 0.8, grav: -13, dir, r: 0.5 });
  burst(p, n >> 1, PARTICLE.glass, sp * 0.6, { size: 0.15, life: 0.6, grav: -9, dir, r: 0.4 });
}

/** The same fighter, the other way round. */
export function reflect(f, at, look, tint = '#b8a8e8') {
  const G = new Fighter(f.kind, { ghost: 1, tint: [tint, '#f0d0ff'] });
  G.root.scale.x = -1;
  G.m.u.uGlow.value = 1.2;
  G.pos.copy(at);
  G.face(look);
  G.yaw = G.yawTo;
  G.pose('idle').snap();
  ghosts.push(G);
  return G;
}

/** Back to nothing. */
export function unreflect(G) {
  if (!ghosts.includes(G)) return;
  shards(G.chest(), 40);
  G.free_();
  ghosts.splice(ghosts.indexOf(G), 1);
}

/** Lends one of the opponent's own moves to their reflection. `list` is 'specials' or 'ultimates'. */
export function* borrow(a, d, list) {
  const n = direction(a.pos, d.pos),
    at = a.pos.clone().addScaledVector(n, 0.7),
    o = pane(at, d.pos);
  shots.duel(a, d);
  sfx.charge(0.35);
  a.pose('cast', 300);
  d.pose('guard', 300);
  yield* tween(0.42, (t) => {
    o.scale.set(1, max(0.02, smooth(t)), 1);
    mat.u.uGlow.value = 1 + sin(t * PI) * 1.5;
    glow(o.position.clone().setY(1.3), 1 + t * 2, 'glass', 0.5);
  });
  // it moves when they move. Then it moves first
  const G = reflect(d, at, d.pos);
  G.pw = 0.95;
  G.foe = d;
  G.credit = { name: `${a.K.name}, as ${d.K.name}`, color: a.K.color };
  G.dis(0.9, 'glass');
  sfx.chime(880);
  yield* tween(0.4, (t) => {
    G.dis(0.9 * (1 - t), 'glass');
    G.pos.copy(at).addScaledVector(n, smooth(t) * 0.8);
    G.pose('guard', 300);
    a.dis(t, 'glass');
  });
  G.dis(0);
  G.hp = 1000;
  a.vis(false);
  a.dis(0);
  smash(o, 40);
  impact(0.05, a.K.color);
  tag(d, 'That is their own move');
  const L = KITS[d.c][list];
  yield* L[deal('stolen ' + d.c + list, L.length)](G, d);
  // whoever is standing there now
  a.pos.copy(clampToArena(G.pos.clone().setY(0), 9));
  a.air = false;
  a.hov = a.spin = a.flip = 0;
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.pose('idle', 300).snap();
  unreflect(G);
  sfx.glass(1);
  a.vis(true);
  a.dis(0.9, 'glass');
  yield* tween(0.3, (t) => a.dis(0.9 * (1 - t), 'glass'));
  a.dis(0);
}
