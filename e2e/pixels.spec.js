import { expect, test } from '@playwright/test';
import { strictMaths } from './strict-maths.js';

const IDS = [
  'volt',
  'shade',
  'fire',
  'ice',
  'wind',
  'blood',
  'grav',
  'tide',
  'time',
  'sun',
  'metal',
  'venom',
  'earth',
  'ink',
  'ghost',
  'death',
  'beast',
  'glass',
  'chain',
  'silk',
  'bone',
  'star',
  'crow',
  'rift',
];

/** Watches every render target, so that `bad()` can count the invalid colour values in them. */
async function open(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  await page.setViewportSize({ width: 320, height: 180 });
  await page.addInitScript(strictMaths);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto('/?manual');
  await page.waitForFunction(() => window.eclipse);
  await page.evaluate(() => {
    const r = window.eclipse.renderer,
      set = r.setRenderTarget.bind(r),
      targets = new Set();
    r.setRenderTarget = (t, ...rest) => {
      if (t) targets.add(t);
      return set(t, ...rest);
    };
    window.bad = () => {
      const found = {};
      for (const t of targets) {
        const d = new Uint16Array(t.width * t.height * 4);
        r.readRenderTargetPixels(t, 0, 0, t.width, t.height, d);
        let n = 0;
        // Half floats: all exponent bits set means infinite or not a number
        for (let i = 0; i < d.length; i++) if (i % 4 < 3 && (d[i] & 0x7c00) === 0x7c00) n++;
        if (n) found[`${t.width}x${t.height}${t.samples ? ' scene' : ''}`] = n;
      }
      return found;
    };
  });
  return errors;
}

for (const [n, id] of IDS.entries())
  test(`${id}: no invalid pixels on a strict graphics card`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await open(page);
    const found = await page.evaluate(
      ([id, foe]) => {
        const e = window.eclipse,
          found = [];
        for (const [list, i] of [
          ['specials', 0],
          ['specials', 1],
          ['specials', 2],
          ['ultimates', 0],
          ['ultimates', 1],
          ['ultimates', 2],
        ]) {
          e.sel.splice(0, 2, id, foe);
          e.start();
          e.setScale(1);
          for (let t = 0; t < 6.5; t += 1 / 50) e.tick(1 / 50);
          e.sim.force = { side: 0, list, i };
          for (let f = 0; f < 16; f++) {
            for (let k = 0; k < 20; k++) e.tick(1 / 50);
            e.draw(e.cam.l);
            const bad = window.bad();
            if (Object.keys(bad).length) found.push([list, i, f, bad]);
          }
        }
        return found;
      },
      [id, IDS[(n + 3) % IDS.length]],
    );
    expect(found).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const place of ['temple', 'lake', 'forge', 'garden', 'roofs', 'library', 'moon', 'stands', 'sea'])
  test(`arena ${place}: draws, and has no invalid pixels`, async ({ page }) => {
    const errors = await open(page);
    const found = await page.evaluate((place) => {
      const e = window.eclipse,
        found = [];
      e.settings.place = place;
      e.sel.splice(0, 2, 'shade', 'metal');
      e.start();
      e.setScale(1);
      for (let t = 0; t < 6.5; t += 1 / 50) e.tick(1 / 50);
      // What the place does to them
      e.sim.force = { side: 0, list: 'exchange', i: 'terrain' };
      for (let f = 0; f < 14; f++) {
        for (let k = 0; k < 25; k++) e.tick(1 / 50);
        e.draw(e.cam.l);
        const bad = window.bad();
        if (Object.keys(bad).length) found.push([f, bad]);
      }
      return found;
    }, place);
    await page.setViewportSize({ width: 960, height: 540 });
    // The resize event comes a moment later and clears the picture, so draw after it. A blank one must not pass
    const spread = await page.evaluate(async () => {
      const { draw, cam, renderer } = window.eclipse;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      draw(cam.l);
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      const g = c.getContext('2d');
      g.drawImage(renderer.domElement, 0, 0, 16, 16);
      const v = [...g.getImageData(0, 0, 16, 16).data].filter((_, i) => i % 4 === 0);
      return Math.max(...v) - Math.min(...v);
    });
    expect(spread).toBeGreaterThan(40);
    await page.screenshot({ path: `e2e/artifacts/arena-${place}.png` });
    expect(found).toEqual([]);
    expect(errors).toEqual([]);
  });

test('an invalid pixel does not spread into a black square', async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(() => {
    const e = window.eclipse,
      T = e.THREE;
    for (let t = 0; t < 7; t += 1 / 50) e.tick(1 / 50);
    e.setScale(1);
    const spot = new T.Mesh(
      new T.PlaneGeometry(0.02, 0.02),
      new T.ShaderMaterial({
        depthTest: false,
        // Always a small patch in the middle of the picture
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'void main(){gl_FragColor=vec4(vec3(uintBitsToFloat(0x7fc00000u)),1.);}',
      }),
    );
    spot.frustumCulled = false;
    spot.renderOrder = 99;
    e.scene.add(spot);
    e.draw(e.cam.l);
    return window.bad();
  });
  // Present in the scene itself, or this would prove nothing, and nowhere after it
  expect(Object.keys(bad).filter((k) => !k.includes('scene'))).toEqual([]);
  expect(Object.keys(bad).length).toBe(1);
});
