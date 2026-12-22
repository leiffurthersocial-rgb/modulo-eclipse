import { quarry } from '../fx/debris.js';
import { ARENAS, arena, raise } from '../world/arenas.js';
import { hideColossus } from '../world/colossus.js';
import { setDome } from '../fx/dome.js';
import { settings } from '../core/settings.js';
import { EXCHANGES } from './exchanges.js';
import { Fighter } from './Fighter.js';
import { KITS } from '../fighters/kits.js';
import { LIGHT } from '../fx/elements.js';
import { PARTICLE, attractor } from '../fx/particles.js';
import { apart, unbind } from './unbound.js';
import { beams } from '../fx/decals.js';
import { call, callName, cine, endCombo, hud, tally } from '../ui/hud.js';
import { cam } from '../camera/director.js';
import { dash, direction, evade, recover } from './combat.js';
import { healFloor, pave } from '../world/floor.js';
import { impact, screen } from '../render/screen.js';
import { deal } from './deck.js';
import { floor, max, min, pick, rand, random, vec3 } from '../core/math.js';
import { music } from '../audio/synth.js';
import { next, save, score } from './match.js';
import { props } from './projectiles.js';
import { rebuild } from '../world/destruction.js';
import { recorder, replay } from './replay.js';
import { setHome, setMood } from '../render/mood.js';
import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { sim, together, tween, wait, waitUntil } from '../core/sim.js';
import { uniforms } from '../render/uniforms.js';

export let left = null;
export let right = null;
export const other = (f) => (f === left ? right : left);
export const ghosts = [];

function* enter(f, side) {
  f.pos.set(side * 3.6, 0, 0);
  f.face(vec3());
  f.yaw = f.yawTo;
  f.vis(false);
  shots.arrive(f);
  yield* wait(0.25);
  yield* KITS[f.c].enter(f);
  callName(f);
  yield* wait(0.95);
}

export function* bout(ka, kb) {
  for (const f of [left, right, ...ghosts]) f?.free_();
  ghosts.length = 0;
  props.forEach((p) => p.removeFromParent());
  props.length = 0;
  for (const k in KITS) KITS[k].reset?.();
  beams.forEach((b) => (b.visible = false));
  healFloor();
  // The next place, unless the settings panel holds on to one
  const place = Object.keys(ARENAS);
  raise(ARENAS[settings.place] ? settings.place : place[deal('arena', place.length)]);
  pave(ARENAS[arena].floor);
  quarry(ARENAS[arena].floor);
  setHome(arena);
  hideColossus();
  rebuild();
  recorder.on = 0;
  recorder.f.length = recorder.ev.length = 0;
  setDome(0);
  attractor.on = 0;
  screen.hole = null;
  Object.assign(sim, { slowTo: 1, slow: 1, stop: 0, world: 1 });
  Object.assign(screen, { split: 0, dof: 0, impact: 0, sat: 1 });
  uniforms.uDark.value = uniforms.uVor.value = uniforms.uFlare.value = 0;
  setMood('home', 2);
  cine(false);
  document.body.classList.remove('replay');
  document.body.classList.add('intro');
  left = new Fighter(ka, { en: rand(20) });
  right = new Fighter(kb, { alt: ka == kb, en: rand(20) });
  left.vis(false);
  right.vis(false);
  hud(true);
  music(0.35);
  yield* enter(left, -1);
  yield* enter(right, 1);
  shots.face();
  document.body.classList.remove('intro');
  call(ARENAS[arena].name, null);
  sfx.gong();
  music(1);
  yield* wait(1);
  let lt = null,
    recent = [],
    lastA = null,
    streak = 0,
    n = 0;
  // What this bout has in store, and when
  const chest = 3 + floor(random() * 4),
    giant = random() < 0.5 ? 7 + floor(random() * 4) : 0;
  while (left.hp > 0 && right.hp > 0) {
    // Momentum swings toward whoever is behind, so bouts stay close without being fixed
    const edge = (right.hp - left.hp) / 2600;
    let a = random() < 0.5 + edge ? left : right;
    // The settings panel can ask for a certain move
    const order = sim.force;
    if (!settings.repeat) sim.force = null;
    if (order) a = order.side ? right : left;
    else if (a === lastA && ++streak > 2) {
      a = other(a);
      streak = 0;
    } else if (a !== lastA) streak = 0;
    lastA = a;
    const d = other(a);
    n++;
    const full = order ? order.list == 'ultimates' && a : [a, d].find((f) => f.en >= 100 && n > 2);
    const low = [a, d].find((f) => f.hp < 330 && !f.unb && f.hp > 0);
    recorder.on = 1;
    recorder.ult = !!full;
    const down = !order && !full && [a, d].find((f) => f.stun >= 100 && f.hp > 0);
    sim.tame = false;
    if (low && !full && !order && !down) {
      apart(low);
      yield* unbind(low);
    }
    if (full) {
      const o = other(full);
      if (o.en >= 100 && !order) {
        // Both are ready at once: everything they have, in one collision
        full.en = o.en = 0;
        full.ults++;
        o.ults++;
        apart(full);
        yield* EXCHANGES.beams(a, d, { over: true });
      } else {
        full.en = 0;
        full.ults++;
        apart(full);
        const list = KITS[full.c].ultimates;
        yield* list[(order?.i ?? deal(full.c + ' ultimate', list.length)) % list.length](full, o);
      }
      yield* together(recover(left), recover(right));
      cine(false);
      setMood('home', 0.8);
    } else if (down) {
      endCombo();
      yield* EXCHANGES.execute(other(down), down);
      yield* together(recover(left), recover(right));
    } else {
      // Feeling each other out, then everything, then no more patience
      const all = left.hp + right.hp,
        early = all > 1450 ? 0 : 1,
        late = all < 800 ? 1 : 0;
      sim.tame = !late && random() < 0.6;
      let W = [
          ['rush', 3],
          ['juggle', 2.4],
          ['volley', 2],
          ['clash', 1.6],
          ['beams', early * 1.3],
          ['vanish', 1.5],
          ['counter', 1.8],
          ['special', n > 1 ? 7 : 0],
          ['chase', 2.4],
          ['parry', 2.2],
          ['weave', 1.9],
          ['deflect', 1.8],
          ['ward', early * 1.6],
          ['grapple', 2],
          ['barrage', 1.8],
          ['cross', 1.6 + late],
          ['recall', a.scy ? 2.2 : 0],
          ['wreck', a.mass > 1.2 ? 2.2 : 1.1],
        ].filter((q) => !recent.includes(q[0])),
        r = random() * W.reduce((s, q) => s + q[1], 0),
        b = W[0][0];
      for (const q of W) {
        if ((r -= q[1]) < 0) {
          b = q[0];
          break;
        }
      }
      if (n === chest) b = 'relic';
      if (n === giant) b = 'awaken';
      if (order) b = order.list == 'specials' ? 'special' : order.i;
      recent.push(b);
      if (recent.length > (b == 'special' ? 3 : 4)) recent.shift();
      endCombo();
      if (!['beams', 'clash', 'vanish', 'ward', 'cross', 'relic', 'awaken'].includes(b)) shots.auto(a, d);
      if (b == 'special' || order) sim.tame = false;
      if (order?.list == 'specials') {
        const list = KITS[a.c].specials;
        yield* list[order.i % list.length](a, d);
      } else yield* EXCHANGES[b](a, d, { block: random() < 0.4 });
      if (d.hp > 0)
        yield* together(
          recover(d),
          (function* () {
            yield* wait(0.1);
            yield* recover(a);
          })(),
        );
    }
    if (left.hp <= 0 || right.hp <= 0) break;
    // breathe and circle
    shots.auto(a, d);
    a.pose('idle', 150);
    d.pose('idle', 150);
    if (random() < 0.3) yield* manners(a, d);
    // A full bar stays full: that fighter is executed next
    for (const f of [left, right]) if (f.stun < 100) f.stun = max(0, f.stun - 4);
    const w = rand(0.35, 1) * (left.hp + right.hp < 800 ? 0.6 : 1),
      // Round each other, straight in, or a wary step back
      s = pick([-1, 1]),
      z = pick([0, 0, 0.9, -0.7]);
    yield* tween(w, (_, e) => {
      const q = min(0.05, max(0, e - (lt ?? 0)));
      lt = e;
      for (const f of [left, right]) {
        const o = other(f),
          m = direction(f.pos, o.pos);
        f.face(o.pos);
        const y = o.pos.distanceTo(f.pos) > 3 || z < 0 ? z : 0;
        f.pos.x += (-m.z * s * 1.1 + m.x * y) * q;
        f.pos.z += (m.x * s * 1.1 + m.z * y) * q;
      }
    });
    lt = null;
  }
  yield* finish(left.hp > 0 ? left : right);
}

// What they do with a free moment depends on how the fight is going
function* manners(a, d) {
  if (d.hp < 300) d.pose('winded', 90);
  if (a.hp > d.hp + 120) a.pose('taunt', 130);
  else if (a.pos.distanceTo(d.pos) < 3) yield* dash(d, evade(d, a), { look: a.pos });
  else a.pose('guard', 130);
  yield* wait(0.5);
  a.pose('idle', 130);
  d.pose('idle', 130);
}

function* finish(w) {
  const l = other(w);
  sim.tame = false;
  cine(true);
  sim.slowTo = 0.16;
  impact(0.12, w.K.color);
  shots.ko(l);
  music(0.2);
  sfx.boom(1);
  yield* wait(0.35);
  sim.slowTo = 0.6;
  // They fade in whatever position the last blow left them, once they have come down
  if (l.pos.y > 0.05 && !l.free) {
    l.free = l.air = true;
    l.v.set(0, 0, 0);
  }
  yield* waitUntil(() => !l.free, 3);
  l.fallen = true;
  l.free = l.air = false;
  l.pos.y = 0;
  yield* wait(0.35);
  sim.slowTo = 1;
  recorder.on = 0;
  if (!recorder.ult && settings.replays) yield* replay(w, l);
  l.m.u.uDisC.value.setRGB(...LIGHT[w.c]);
  sfx.dissolve();
  yield* tween(1.5, (t) => {
    l.dis(t * 1.02);
    l.root.updateMatrixWorld();
    l.shed(7, t > 0.3 ? PARTICLE[w.c] : PARTICLE.dust, 0.5, 1.6, 1.4, 1.2);
  });
  l.vis(false);
  if (w.air) {
    w.air = false;
    w.pos.y = 0;
  }
  w.slide = 0;
  w.pose('win', 90);
  w.face(vec3(w.pos.x + (cam.side || 1) * 0, 0, w.pos.z + 5));
  setMood(w.c, 1.2);
  score[w === left ? 0 : 1]++;
  tally();
  shots.victor(w);
  call(w.K.name + ' wins', w, 1);
  sfx.gong();
  save();
  yield* tween(2.8, (t, e) => {
    KITS[w.c].victory?.(w);
  });
  call('');
  cine(false);
  next();
}
