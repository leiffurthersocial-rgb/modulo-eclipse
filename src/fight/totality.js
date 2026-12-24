import { sfx } from '../audio/sfx.js';
import { music } from '../audio/synth.js';
import { shots } from '../camera/shots.js';
import { max, min, smooth } from '../core/math.js';
import { settings } from '../core/settings.js';
import { sim, tween, wait } from '../core/sim.js';
import { ring } from '../fx/decals.js';
import { glow } from '../fx/halos.js';
import { PARTICLE } from '../fx/particles.js';
import { impact, shake } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { call, cine } from '../ui/hud.js';
import { wave } from '../world/floor.js';
// The eclipse is the clock of every bout: the less health is left, the less sun. When both of them are Unbound it
// closes, and for a few seconds there is nothing to see but two outlines.

/** t: seconds of darkness left. seen: once per bout is enough. */
export const night = { t: 0, seen: false };

const deep = () => (settings.calm ? 0.35 : 0.66);
const outline = (f, on) => {
  if (!!f.lit === on) return;
  f.lit = on;
  f.m.u.uRim.value.multiplyScalar(on ? 2.2 : 1 / 2.2);
};

export function* totality(a, b) {
  night.seen = true;
  cine(true);
  for (const f of [a, b]) {
    f.face(f === a ? b.pos : a.pos);
    f.pose('guard', 200);
  }
  shots.eclipse(a, b);
  music(0.15);
  sfx.charge(1);
  const m = uniforms.uMoon.value;
  yield* tween(
    1.3,
    (t) => {
      uniforms.uMoon.value = max(uniforms.uMoon.value, m + (1 - m) * t);
      uniforms.uDark.value = max(uniforms.uDark.value, deep() * t * t);
      if (!settings.calm) uniforms.uFlare.value = t * 0.8;
      for (const f of [a, b]) f.shed(1, PARTICLE[f.c], 0.5, 1.2, 0.8);
    },
    smooth,
  );
  uniforms.uMoon.value = 1;
  sfx.gong();
  sfx.boom(0.7);
  impact(0.05, '#ffffff');
  shake(0.5);
  call('Totality');
  for (const f of [a, b]) {
    outline(f, true);
    ring(f.pos, 4, f.c, 0.7);
    wave(f.pos, 0.35, 12);
  }
  yield* wait(0.9);
  night.t = 9;
  cine(false);
  for (const f of [a, b]) f.pose('idle', 200);
}

/** Every frame of the live fight. Set pieces have their own ideas about light, and it is put right again here. */
export function stepNight(a, b, dt) {
  const u = uniforms;
  if (night.t > 0 && (night.t = max(0, night.t - dt)) == 0) {
    for (const f of [a, b]) outline(f, false);
    music(1);
    sfx.bell(1, 240);
    ring(a.pos, 5, a.c, 0.6);
    ring(b.pos, 5, b.c, 0.6);
  }
  const k = min(1, dt * 2.5),
    left = min(a.hp, b.hp) / 1000;
  u.uDark.value += ((night.t ? deep() : 0) - u.uDark.value) * k;
  u.uMoon.value += ((night.t ? 1 : (1 - left) * 0.9) - u.uMoon.value) * k;
  if (night.t)
    for (const f of [a, b]) {
      // Eyes and hands are all that is left of them
      glow(f.chest(), 1.5, f.c, 0.25);
      glow(f.at(f.handR), 0.7, f.c, 0.6);
    }
}

/** Light again, at once or over `time` seconds: it is over, or something brighter is about to happen. */
export function dawn(a, b, time = 0) {
  if (night.t) for (const f of [a, b]) outline(f, false);
  night.t = 0;
  const u = uniforms.uDark,
    from = u.value;
  if (!time) u.value = 0;
  return tween(time || sim.dt, (t) => (u.value = min(u.value, from * (1 - t))));
}
