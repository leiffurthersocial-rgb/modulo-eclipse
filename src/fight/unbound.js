import { PARTICLE, burst } from '../fx/particles.js';
import { SCORCH } from '../fx/elements.js';
import { call, cine } from '../ui/hud.js';
import { clampToArena, direction } from './combat.js';
import { crater, wave } from '../world/floor.js';
import { glow } from '../fx/halos.js';
import { impact, shake, warp } from '../render/screen.js';
import { blast } from '../fx/blast.js';
import { min } from '../core/math.js';
import { other } from './bout.js';
import { ring } from '../fx/decals.js';
import { rubble } from '../fx/debris.js';
import { setMood } from '../render/mood.js';
import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { tween, wait } from '../core/sim.js';

// give a close-up clear air: open the distance on the cut
export function apart(f) {
  const o = other(f),
    n = direction(o.pos, f.pos),
    D = 6.2,
    d = f.pos.distanceTo(o.pos);
  if (d >= D) return;
  clampToArena(f.pos.addScaledVector(n, (D - d) / 2), 8.5);
  clampToArena(o.pos.addScaledVector(n, -(D - d) / 2), 8.5);
  const r = f.pos.distanceTo(o.pos);
  if (r < D - 0.3) {
    const m = f.pos.clone().multiplyScalar(-1);
    m.y = 0;
    if (m.lengthSq() < 1) m.set(1, 0, 0);
    o.pos.copy(f.pos).addScaledVector(m.normalize(), D);
  }
  for (const x of [f, o]) {
    x.lastPos.copy(x.pos);
    x.ft[0].x = x.ft[1].x = undefined;
  }
}

export function* unbind(f) {
  const o = other(f),
    // The second one does not repeat the first. It is an answer
    quick = o.unb,
    L = f.K.loose;
  f.unb = 1;
  f.pw = 1.16;
  f.loose = L;
  if (L.plates) f.plates += L.plates;
  cine(true);
  f.face(o.pos);
  f.pose(quick ? 'brace' : 'kneel', quick ? 500 : 200);
  shots.hero(f);
  sfx.charge(0.7);
  yield* tween(quick ? 0.18 : 0.55, (t) => {
    glow(f.chest(), 1 + t * 2.5, f.c, 0.4);
    f.shed(3, PARTICLE[f.c], 0.6, -1.2, 0.5);
  });
  f.pose(quick ? 'open' : 'up', 900);
  call(L.say, f);
  blast(f.chest(), f.c, quick ? 1.1 : 0.7);
  if (L.pace && f.mass > 1.1) rubble(f.pos, 40, 8, 7);
  if (L.steal) f.shed(60, PARTICLE.blood, 2, 1, 1);
  impact(0.07, f.K.color);
  warp(f.chest(), 1.4, 1.3);
  ring(f.pos, 5, f.c, 0.7);
  wave(f.pos, 0.6, 13);
  crater(f.pos.x, f.pos.z, 1.8, 0.16, 1.5, SCORCH[f.c]);
  rubble(f.pos, 30, 5, 9);
  burst(f.chest(), 110, PARTICLE[f.c], 9, { size: 0.15, life: 1 });
  sfx.boom(0.9);
  shake(0.7);
  setMood(f.c, 4);
  f.m.u.uGlow.value = 1.9;
  f.m.u.uRim.value.multiplyScalar(2.4);
  f.en = min(100, f.en + 12);
  o.pos.addScaledVector(direction(f.pos, o.pos), 1);
  o.pose('block', 500);
  yield* wait(quick ? 0.4 : 0.75);
  f.pose('idle', 160);
  setMood('home', 0.7);
  cine(false);
}
