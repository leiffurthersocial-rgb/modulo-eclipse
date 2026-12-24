import { ageChains, stepChains } from './fx/chain.js';
import { stepImages } from './fx/afterimage.js';
import { stepWards } from './fx/ward.js';
import { stepWeather } from './world/weather.js';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import './styles.css';
import * as THREE from 'three';
import { $ } from './core/dom.js';
import { EXCHANGES } from './fight/exchanges.js';
import { KITS } from './fighters/kits.js';
import { PARTICLE, puff, stepPuffs } from './fx/particles.js';
import { ROSTER } from './fighters/roster.js';
import { SD, fill, lamps, sun } from './render/lights.js';
import { ageHalos, stepHalos } from './fx/halos.js';
import { ARENAS, arena, braziers, stepSet } from './world/arenas.js';
import { cam, midpoint, stepCam } from './camera/director.js';
import { camera, renderer, scene } from './render/renderer.js';
import { uniforms } from './render/uniforms.js';
import { cine, hud } from './ui/hud.js';
import { clamp, exp, lerp, max, min, rand, random } from './core/math.js';
import { draw, resize, setQuality } from './render/post.js';
import { ghosts, left, other, right } from './fight/bout.js';
import { run, sim } from './core/sim.js';
import { score, sel, start } from './fight/match.js';
import { screen } from './render/screen.js';
import { settings } from './core/settings.js';
import { shots } from './camera/shots.js';
import { stepBolts } from './fx/lightning.js';
import { stepGates } from './fx/gate.js';
import { stepChunks } from './world/destruction.js';
import { stepDeb } from './fx/debris.js';
import { lightRunes, stepHeal, stepWaves } from './world/floor.js';
import { stepMood } from './render/mood.js';
import { stepMusic } from './audio/synth.js';
import { stepQuads } from './fx/decals.js';
import { stepSpikes } from './fx/spikes.js';
// Adds the sky, the eclipse and the sea of clouds to the scene
import './world/sky.js';
import { look, presenting, stepStage } from './ui/stage.js';
import { tickIdle } from './ui/controls.js';
import { stepPanel } from './ui/panel.js';
import { unbind } from './fight/unbound.js';

addEventListener('resize', resize);
let ms = 16;
let frames = 0;

function tick(real) {
  real = min(real, 0.05);
  sim.real += real;
  // Once it is decided nothing is drawn out any more, whatever the move had planned
  if (sim.over) sim.slow = 1;
  else sim.slow = lerp(sim.slow, sim.slowTo, 1 - exp(-22 * real));
  let dt = real * sim.slow * sim.speed;
  if (!settings.hitStop) sim.stop = 0;
  if (sim.stop > 0) {
    sim.stop -= real * sim.speed;
    dt *= 0.03;
  }
  sim.time += dt;
  sim.dt = dt;
  uniforms.uT.value += dt;
  // Light goes on fading while a hit holds the picture, so what is held is a pose and not a white flash
  sim.fade = sim.stop > 0 ? real * sim.speed : dt;
  ageHalos(sim.fade);
  ageChains(sim.fade);
  for (let i = 0; i < sim.co.length; i++) {
    const g = sim.co[i];
    if (g.next(dt).done) {
      const j = sim.co.indexOf(g);
      if (j >= 0) {
        sim.co.splice(j, 1);
        i--;
      }
    }
  }
  for (const f of [left, right, ...ghosts]) if (f) f.update(dt);
  // While time stands still only the fighters move
  const wt = dt * sim.world;
  for (const b of braziers) {
    if (!b.dead && random() < 0.55)
      puff(
        b.x + rand(-0.25, 0.25),
        b.y - 0.25,
        b.z + rand(-0.25, 0.25),
        0,
        rand(0.8, 2),
        0,
        rand(0.4, 0.9),
        rand(0.1, 0.22),
        PARTICLE[ARENAS[arena].flame],
        1.5,
      );
  }
  if (random() < 0.5)
    puff(
      rand(-12, 12),
      rand(-1, 1),
      rand(-12, 8),
      rand(-0.4, 0.4),
      rand(0.4, 1.4),
      rand(-0.4, 0.4),
      rand(3, 6),
      0.045,
      PARTICLE.ember,
      0.05,
      0.2,
    );
  stepWeather(wt);
  stepPuffs(wt, sim.time);
  stepBolts(wt);
  stepDeb(wt);
  stepQuads(wt);
  stepSpikes(wt);
  stepChunks(wt);
  stepWards(dt);
  stepImages(dt);
  stepWaves(dt);
  stepHeal(real);
  stepHalos();
  stepChains();
  stepGates(wt);
  for (const l of lamps) {
    l.life -= dt;
    l.intensity = l.life > 0 ? l.pow * (l.life / l.max) : 0;
  }
  uniforms.uFl.value *= exp(-7 * real);
  uniforms.uFlare.value *= exp(-1.6 * real);
  screen.white *= exp(-9 * real);
  screen.ca *= exp(-6 * real);
  screen.impact = max(0, screen.impact - real);
  for (let i = screen.rings.length; i--;) {
    const r = screen.rings[i];
    if ((r.t += dt * 2.2) > 1) screen.rings.splice(i, 1);
  }
  stepMood(real);
  stepCam(real, dt);
  stepSet(real, sim.time);
  if (left && right) {
    lightRunes(left, 0);
    lightRunes(right, 1);
    const m = midpoint(left, right);
    sun.target.position.set(clamp(m.x, -3, 3), 0, clamp(m.z, -3, 3));
    sun.position.copy(sun.target.position).addScaledVector(SD, 34);
  }
  fill.position.copy(camera.position).y += 5;
  fill.target.position.copy(cam.l);
  hud();
  stepMusic();
}

let prev = 0;

function frame(t) {
  requestAnimationFrame(frame);
  const real = (t - prev) / 1000;
  prev = t;
  if (real > 1) return;
  const show = presenting();
  if (show) stepStage(real);
  else if (!settings.paused) tick(real);
  else if (settings.step > 0) {
    settings.step--;
    tick(1 / 60);
  } else if (cam.free) stepCam(real, 0);
  draw(show ? look : cam.l);
  tickIdle(real);
  stepPanel(real);
  // Trade resolution for smoothness on slower machines
  if (settings.adapt && !settings.paused && ++frames > 50) {
    ms = lerp(ms, min(real * 1000, 80), 0.05);
    if (frames % 60 == 0) {
      if (ms > 24 && settings.scale > 0.55) {
        settings.scale *= 0.86;
        resize();
        ms = 16;
      } else if (ms > 24 && settings.quality > 0) {
        setQuality(settings.quality - 1);
        ms = 16;
      }
    }
  }
}

resize();

try {
  const s = JSON.parse(localStorage['modulo-eclipse']).sel;
  if (s.length == 2 && s.every((k) => ROSTER[k])) sel.splice(0, 2, ...s);
} catch {}

document.fonts?.ready.catch(() => {});

await new Promise((r) => setTimeout(r, 30));

start();
tick(0.001);
const flags = new URLSearchParams(location.search);

// ?debug exposes the engine as window.eclipse; ?manual also stops the clock so tests can step it
if (flags.has('debug') || flags.has('manual'))
  window.eclipse = {
    scene,
    tick,
    draw,
    cam,
    camera,
    sim,
    screen,
    uniforms,
    run,
    start,
    settings,
    sel,
    score,
    shots,
    renderer,
    unbind,
    other,
    cine,
    THREE,
    ROSTER,
    KITS,
    EXCHANGES,
    get left() {
      return left;
    },
    get right() {
      return right;
    },
    setScale(s) {
      settings.scale = s;
      resize();
    },
  };

if (!flags.has('manual'))
  requestAnimationFrame((t) => {
    prev = t;
    frame(t);
  });

$('#load').classList.add('off');
