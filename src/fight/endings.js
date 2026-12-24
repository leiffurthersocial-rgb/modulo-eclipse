import { sfx } from '../audio/sfx.js';
import { PI, cos, max, min, rand, random, sin, vec3 } from '../core/math.js';
import { sim, tween, wait } from '../core/sim.js';
import { direction } from './combat.js';
import { crowGeo, projectileMaterial, thing } from './projectiles.js';
import { chain } from '../fx/chain.js';
import { rubble } from '../fx/debris.js';
import { ring, well } from '../fx/decals.js';
import { LIGHT, SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { bolt, thread } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { spike } from '../fx/spikes.js';
import { shake } from '../render/screen.js';
import { gate } from '../fx/gate.js';
import { crater } from '../world/floor.js';
// How somebody goes. It depends on what they were made of and on what beat them. Nobody gets up again for it:
// they lie where they fell, and every ending has them out of sight after about a second and a half.
const LONG = 1.5;
const P = vec3();
const near = (l, r = 0.8) => l.pos.clone().add(vec3(rand(-r, r), rand(0.05, 0.5), rand(-r, r)));

/** Comes apart into the winner's element. */
function* fade(w, l, kind = PARTICLE[w.c], up = 1.6) {
  yield* tween(LONG, (t) => {
    l.dis(t * 1.02);
    l.root.updateMatrixWorld();
    l.shed(7, t > 0.3 ? kind : PARTICLE.dust, 0.5, up, 1.4, 1.2);
  });
}

/** The floor takes them. */
function* sink(w, l, each, depth = 1.6) {
  sfx.sink();
  yield* tween(
    LONG,
    (t) => {
      l.pos.y = -depth * t * t;
      each?.(t);
    },
    (t) => t,
  );
}

const ends = {
  /** Frozen where they lie, and then not there any more. */
  *freeze(w, l) {
    l.m.u.uDisC.value.setRGB(...LIGHT.ice);
    sfx.glass(0.5);
    for (let i = 0; i < 7; i++) {
      spike('ice', near(l, 0.9).setY(0), rand(0.5, 1.1), { tilt: 0.7, life: 1.3 });
      yield* wait(0.09);
    }
    yield* tween(0.4, () => l.shed(4, PARTICLE.snow, 0.3, 0.3, 0.9));
    sfx.glass(1.4);
    burst(l.pos.clone().setY(0.3), 90, PARTICLE.ice, 7, { size: 0.17, life: 1.1, grav: -9 });
    rubble(l.pos, 26, 5, 5);
    l.vis(false);
    yield* wait(0.45);
  },
  /** From the edges, slowly, and the ash goes up. */
  *burn(w, l) {
    l.m.u.uDisC.value.setRGB(...LIGHT.fire);
    sfx.roar();
    yield* tween(LONG, (t) => {
      l.dis(t * 1.02);
      l.root.updateMatrixWorld();
      l.shed(5, PARTICLE.fire, 0.4, 2.6, 0.8, 1.2);
      l.shed(4, PARTICLE.dust, 0.3, 2.2, 1.8, 1);
      glow(P.copy(l.pos).setY(0.4), 2.5 * (1 - t), 'fire', 0.7);
    });
  },
  /** Hisses, smokes and is out. */
  *quench(w, l) {
    sfx.dissolve();
    l.m.u.uDisC.value.setRGB(0.4, 0.42, 0.45);
    l.m.u.uGlow.value = 0.15;
    yield* tween(LONG, (t) => {
      l.dis(max(0, t * 1.4 - 0.4));
      l.root.updateMatrixWorld();
      l.shed(6, PARTICLE.snow, 0.5, 2.8, 1.3, 1.5);
      l.shed(3, PARTICLE.dust, 0.4, 2, 1.5, 1.4);
    });
  },
  /** One more crack, and all of it is on the floor. */
  *shatter(w, l) {
    yield* wait(0.35);
    glow(l.chest(), 3, l.c, 1, 0.3);
    sfx.glass(1.5);
    l.shed(120, PARTICLE[l.c], 5, 3, 1.4, 1.3);
    rubble(l.pos, 34, 6, 6);
    l.vis(false);
    yield* tween(1, () => {
      if (random() < 0.3) burst(near(l, 1.5).setY(0.1), 2, PARTICLE[l.c], 1.5, { size: 0.08, life: 0.6 });
    });
  },
  /** The birds do not wait for anybody. */
  *flock(w, l, c = l.c) {
    const B = [...Array(16)].map(() => {
      const b = thing(crowGeo, projectileMaterial[c]);
      b.position.copy(near(l));
      b.v = vec3(rand(-3, 3), rand(3, 7), rand(-3, 3));
      b.at = rand(0.35);
      b.scale.setScalar(1.2);
      b.castShadow = false;
      return b;
    });
    sfx.rustle();
    l.m.u.uDisC.value.setRGB(...LIGHT[c]);
    yield* tween(LONG, (t) => {
      l.dis(min(1.02, t * 1.6));
      l.root.updateMatrixWorld();
      if (t < 0.6) l.shed(4, PARTICLE.dust, 0.5, 0.6, 1);
      for (const b of B) {
        if (t < b.at) continue;
        P.copy(b.position).addScaledVector(b.v, sim.dt);
        b.lookAt(P);
        b.rotateZ(sin(t * 70 + b.at * 40) * 0.8);
        b.position.copy(P);
        b.v.y += 3 * sim.dt;
      }
    });
    B.forEach((b) => b.removeFromParent());
  },
  /** A dark pool, just large enough. */
  *swallow(w, l) {
    well(l.pos.clone().setY(0.03), 2.4, 1.8);
    yield* sink(w, l, () => {
      const g = rand(PI * 2);
      puff(
        l.pos.x + cos(g) * 1.3,
        0.05,
        l.pos.z + sin(g) * 1.3,
        -cos(g),
        0.4,
        -sin(g),
        0.6,
        0.22,
        PARTICLE[w.c],
        0,
      );
    });
  },
  /** Everything that held them together is wound up again. */
  *unravel(w, l) {
    sfx.rustle();
    l.m.u.uDisC.value.setRGB(...LIGHT[w.c]);
    const to = w.at(w.handR).clone();
    w.pose('grab', 300);
    yield* tween(LONG, (t) => {
      l.dis(t * 1.02);
      l.root.updateMatrixWorld();
      l.shed(3, PARTICLE[l.c], 0.3, 0.6, 0.8);
      for (let i = 0; i < 3; i++) thread(near(l, 0.6), to, 0.05, 0.03, i ? w.c : l.c);
    });
  },
  /** A wave comes for them, and goes back. */
  *wash(w, l) {
    const n = direction(w.pos, l.pos);
    sfx.splash(1.2);
    l.m.u.uDisC.value.setRGB(...LIGHT.tide);
    yield* tween(LONG, (t) => {
      const x = sin(t * PI) * 3.4 - 1.6;
      for (let i = 0; i < 12; i++) {
        const s = rand(-1.9, 1.9);
        puff(
          l.pos.x + n.x * x - n.z * s,
          rand(0.05, 0.55),
          l.pos.z + n.z * x + n.x * s,
          n.x * 2,
          rand(0.4),
          n.z * 2,
          0.5,
          rand(0.15, 0.35),
          PARTICLE.tide,
          -3,
        );
      }
      l.dis(max(0, t * 1.6 - 0.6));
      if (t > 0.4) l.pos.addScaledVector(n, -1.6 * sim.dt);
    });
  },
  /** Only the armour was standing. It lies down in pieces. */
  *collapse(w, l) {
    yield* wait(0.3);
    for (let i = 0; i < 5; i++) {
      l.dis(0.2 * (i + 1));
      l.root.updateMatrixWorld();
      l.shed(18, PARTICLE.dust, 1.5, 0.5, 0.9, 1.3);
      rubble(near(l, 0.7), 9, 2.5, 3);
      sfx.block();
      shake(0.12);
      yield* wait(0.16);
    }
    l.vis(false);
    burst(l.pos.clone().setY(0.4), 26, PARTICLE[l.c], 1.5, { size: 0.12, life: 1.6, grav: 2 });
    yield* wait(0.4);
  },
  /** Light, going back up to where it was before. */
  *ascend(w, l, c = l.c) {
    sfx.chime(900);
    l.m.u.uDisC.value.setRGB(...LIGHT[c]);
    yield* tween(LONG, (t) => {
      l.dis(t * 1.02);
      l.root.updateMatrixWorld();
      l.shed(8, PARTICLE[c], 0.15, 4.5, 1.7, 1);
      thread(l.pos.clone().setY(0.2), l.pos.clone().setY(1 + t * 13), 0.05, 0.05 * (1 - t), c);
    });
  },
  /** Hands, from below. They have been expected. */
  *buried(w, l) {
    const k = w.c == 'bone' ? 'bone' : 'stone';
    for (let i = 0; i < 6; i++) {
      const g = (i / 6) * PI * 2;
      spike(k, vec3(l.pos.x + cos(g) * 1.1, 0, l.pos.z + sin(g) * 1.1), rand(0.7, 1.1), {
        tilt: 0.5,
        life: 1.7,
      });
    }
    sfx.crumble();
    yield* sink(w, l, () => {
      if (random() < 0.4) rubble(near(l, 1), 2, 2, 3);
      shake(0.04);
    });
  },
  /** One last door. */
  *door(w, l) {
    yield* wait(0.3);
    gate(l.pos.clone().setY(0.06), vec3(0, 0, 1), { s: 1.7, life: 1, flat: true });
    sfx.whoosh(1);
    yield* wait(0.18);
    yield* tween(0.3, (t) => (l.pos.y = -2.4 * t * t));
    l.vis(false);
    yield* wait(0.6);
  },
  /** Weighs more and more, until the floor gives up. */
  *press(w, l) {
    sfx.drone();
    for (let i = 0; i < 3; i++) {
      crater(l.pos.x, l.pos.z, 1.4 + i * 0.4, 0.22, 0.5, SCORCH.grav);
      ring(l.pos, 3.4 - i, 'grav', 0.4);
      rubble(l.pos, 10, 3, 5);
      sfx.thud(1);
      shake(0.25);
      const y = l.pos.y;
      yield* tween(0.14, (t) => (l.pos.y = y - 0.32 * t));
      yield* wait(0.2);
    }
    l.vis(false);
    burst(l.pos.clone().setY(0.2), 60, PARTICLE.grav, 6, { size: 0.12, life: 0.8 });
    yield* wait(0.35);
  },
  /** Runs, and leaves a stain. */
  *stain(w, l) {
    sfx.splash(0.6);
    crater(l.pos.x, l.pos.z, 1.7, 0.04, 1, SCORCH.ink);
    l.m.u.uDisC.value.setRGB(...LIGHT.ink);
    yield* tween(LONG, (t) => {
      l.dis(t * 1.02);
      l.root.updateMatrixWorld();
      l.shed(9, PARTICLE.ink, 0.8, -1.5, 0.7, 1.7);
      l.pos.y = -0.35 * t;
    });
  },
  /** Struck once more, a good way after it stopped mattering. */
  *struck(w, l) {
    l.m.u.uDisC.value.setRGB(...LIGHT.volt);
    for (let i = 0; i < 6; i++) {
      bolt(near(l, 0.6), near(l, 1.6).setY(0.05), { c: 'volt', w: 0.05, life: 0.2 });
      sfx.zap();
      l.dis(0.14 * i);
      yield* wait(rand(0.06, 0.2));
    }
    yield* tween(0.7, (t) => {
      l.dis(0.7 + 0.32 * t);
      l.root.updateMatrixWorld();
      l.shed(5, PARTICLE.dust, 0.4, 1.8, 1.4, 1.2);
    });
  },
  /** Taken back down, link by link. */
  *dragged(w, l) {
    const H = [0, 1, 2, 3].map((i) => l.pos.clone().add(vec3(cos(i * 1.57) * 2, 0, sin(i * 1.57) * 2)));
    sfx.block();
    yield* sink(w, l, (t) =>
      H.forEach((h) => chain(h, l.pos.clone().setY(l.pos.y + 0.3), { sag: 0.3 * (1 - t) })),
    );
  },
};

/** By what they were, against anybody or somebody certain. Checked before what beat them. */
const LOSER = {
  glass: ['shatter'],
  crow: ['flock'],
  metal: ['collapse'],
  bone: ['collapse'],
  star: ['ascend'],
  fire: { tide: 'quench', ice: 'quench', earth: 'quench', wind: 'quench' },
  ink: { fire: 'burn', tide: 'stain', glass: 'stain' },
  tide: { ice: 'freeze', any: 'wash' },
  silk: { fire: 'burn', any: 'unravel' },
  ghost: ['ascend'],
  earth: ['buried'],
  ice: { fire: 'wash', sun: 'wash', any: 'shatter' },
};
const WINNER = {
  volt: 'struck',
  shade: 'swallow',
  fire: 'burn',
  ice: 'freeze',
  tide: 'wash',
  grav: 'press',
  sun: 'ascend',
  earth: 'buried',
  bone: 'buried',
  silk: 'unravel',
  death: 'unravel',
  blood: 'unravel',
  ink: 'stain',
  crow: 'flock',
  rift: 'door',
  chain: 'dragged',
  venom: 'swallow',
};

export function endingOf(w, l) {
  const L = LOSER[l];
  if (L?.[w]) return L[w];
  // What beat them has a say in it too, or one of them would always go the same way
  const own = Array.isArray(L) ? L[0] : L?.any,
    won = WINNER[w];
  return own && (!won || random() < 0.6) ? own : won || 'fade';
}

export function* ending(w, l) {
  const k = endingOf(w.c, l.c);
  yield* k == 'fade'
    ? fade(w, l)
    : k == 'flock'
      ? ends.flock(w, l, l.c == 'crow' ? 'crow' : w.c)
      : k == 'ascend'
        ? ends.ascend(w, l, w.c == 'sun' ? 'sun' : l.c)
        : ends[k](w, l);
  l.vis(false);
}
