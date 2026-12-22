import { expect, test } from '@playwright/test';

const IDS = ['volt', 'shade', 'fire', 'ice', 'wind', 'blood', 'grav'];

async function open(page, query = '?manual') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  // Tests must not depend on the font server
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto('/' + query);
  await page.waitForFunction(() => window.eclipse);
  return errors;
}

/** Steps the simulation without drawing. */
const advance = (page, seconds, dt = 1 / 50) =>
  page.evaluate(
    ([seconds, dt]) => {
      for (let t = 0; t < seconds; t += dt) window.eclipse.tick(dt);
    },
    [seconds, dt],
  );

for (const [i, id] of IDS.entries()) {
  const foe = IDS[(i + 1) % IDS.length];
  test(`${id} against ${foe}: the bout ends with a winner`, async ({ page }) => {
    const errors = await open(page);
    const result = await page.evaluate(
      ([a, b]) => {
        const e = window.eclipse;
        e.sel.splice(0, 2, a, b);
        e.start();
        for (let t = 0; t < 200; t += 1 / 30) {
          e.tick(1 / 30);
          const { left, right, cam } = e;
          if (![left.pos.x, right.pos.y, left.yaw, cam.p.x].every(Number.isFinite)) return { broken: t };
          if (/wins/.test(document.querySelector('#call').textContent)) return { seconds: t };
        }
        return { stuck: true };
      },
      [id, foe],
    );
    expect(result.seconds).toBeGreaterThan(15);
    expect(errors).toEqual([]);
  });

  test(`${id}: ultimate and both specials run and draw`, async ({ page }) => {
    const errors = await open(page);
    for (const move of ['ultimate', 0, 1]) {
      await page.evaluate(
        ([a, b, move]) => {
          const e = window.eclipse;
          e.settings.scale = 0.4;
          e.sel.splice(0, 2, a, b);
          e.start();
          for (let t = 0; t < 6.5; t += 1 / 50) e.tick(1 / 50);
          e.sim.co.length = 0;
          e.sim.slowTo = 1;
          document.body.className = 'idle';
          for (const [f, x] of [
            [e.left, -3],
            [e.right, 3],
          ]) {
            f.free = f.air = false;
            f.pos.set(x, 0, 0);
            f.vis(true).dis(0).pose('idle');
          }
          const kit = e.KITS[a];
          window.moveDone = false;
          const play = move === 'ultimate' ? kit.ultimate : kit.specials[move];
          e.run(
            (function* () {
              yield* play(e.left, e.right);
              window.moveDone = true;
            })(),
          );
        },
        [id, foe, move],
      );
      await advance(page, move === 'ultimate' ? 3 : 0.9);
      await page.evaluate(() => window.eclipse.draw(window.eclipse.cam.l));
      await page.screenshot({ path: `e2e/artifacts/${id}-${move}.png` });
      await advance(page, 14);
      expect(await page.evaluate(() => window.moveDone)).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test('the page runs on its own and every control works', async ({ page }) => {
  const errors = await open(page, '?debug');
  await expect(page.locator('#load')).toHaveClass(/off/);
  // These modules only add to the scene; losing their import breaks nothing but the picture
  expect(
    await page.evaluate(() => ['sky', 'clouds'].filter((n) => window.eclipse.scene.getObjectByName(n))),
  ).toEqual(['sky', 'clouds']);
  const before = await page.evaluate(() => window.eclipse.sim.time);
  for (const id of ['#snd', '#cam', '#slo', '#calm', '#rot', '#go', '#p0ice', '#p1grav'])
    await page.locator(id).click({ timeout: 30_000 });
  await expect(page.locator('#s0 .d')).toHaveText('Sival');
  await expect(page.locator('#s1 .d')).toHaveText('Ovo');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => window.eclipse.sim.time)).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});
