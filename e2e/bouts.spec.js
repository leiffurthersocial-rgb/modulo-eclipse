import { expect, test } from '@playwright/test';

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

/** Small pictures, so the page answers at a normal speed without a GPU, and a pointer that wakes the dock. */
async function brisk(page) {
  await page.evaluate(() => {
    window.eclipse.settings.quality = 0;
    window.eclipse.setScale(0.15);
  });
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 300);
}

/** Steps the simulation without drawing. */
const advance = (page, seconds, dt = 1 / 50) =>
  page.evaluate(
    ([seconds, dt]) => {
      for (let t = 0; t < seconds; t += dt) window.eclipse.tick(dt);
    },
    [seconds, dt],
  );

/** Puts two fighters opposite each other with nothing else going on. */
const face = (page, a, b) =>
  page.evaluate(
    ([a, b]) => {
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
    },
    [a, b],
  );

/** Starts one move of the left fighter. */
const perform = (page, list, i) =>
  page.evaluate(
    ([list, i]) => {
      const e = window.eclipse,
        move = list === 'exchange' ? e.EXCHANGES[i] : e.KITS[e.left.c][list][i];
      window.moveDone = false;
      e.run(
        (function* () {
          yield* move(e.left, e.right, {});
          window.moveDone = true;
        })(),
      );
    },
    [list, i],
  );

/** Runs the move out and checks that it leaves the fight as it found it. */
async function settled(page, name) {
  const end = await page.evaluate(() => {
    const e = window.eclipse;
    for (let t = 0; t < 16 && !window.moveDone; t += 1 / 50) e.tick(1 / 50);
    const { left, right, sim } = e;
    return {
      done: window.moveDone,
      visible: left.root.visible && right.root.visible,
      held: !!(left.rp || right.rp),
      slow: sim.slowTo,
      world: sim.world,
    };
  });
  expect(end, name).toEqual({ done: true, visible: true, held: false, slow: 1, world: 1 });
}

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

  test(`${id}: every ultimate and special runs and draws`, async ({ page }) => {
    const errors = await open(page);
    const moves = await page.evaluate((id) => {
      const kit = window.eclipse.KITS[id];
      return ['ultimates', 'specials'].flatMap((list) => kit[list].map((_, i) => [list, i]));
    }, id);
    expect(moves.filter(([list]) => list === 'ultimates').length).toBeGreaterThanOrEqual(3);
    expect(moves.filter(([list]) => list === 'specials').length).toBeGreaterThanOrEqual(3);
    for (const [list, i] of moves) {
      await face(page, id, foe);
      await perform(page, list, i);
      await advance(page, list === 'ultimates' ? 3.6 : 0.9);
      await page.evaluate(() => window.eclipse.draw(window.eclipse.cam.l));
      await page.screenshot({ path: `e2e/artifacts/${id}-${list}-${i + 1}.png` });
      await settled(page, `${id} ${list} ${i + 1}`);
    }
    expect(errors).toEqual([]);
  });
}

test('both fighters decide for themselves, and it shows', async ({ page }) => {
  const errors = await open(page);
  const seen = await page.evaluate(() => {
    const e = window.eclipse,
      plans = [new Set(), new Set()],
      poses = [new Set(), new Set()];
    let together = 0,
      free = 0;
    for (const pair of [
      ['fire', 'time'],
      ['wind', 'metal'],
    ]) {
      e.sel.splice(0, 2, ...pair);
      e.start();
      for (let t = 0; t < 60; t += 1 / 50) {
        e.tick(1 / 50);
        const F = [e.left, e.right];
        if (!F[0]?.thought || !F[1]?.thought) continue;
        free++;
        F.forEach((f, i) => {
          plans[i].add(f.thought.plan);
          poses[i].add(f.poseName);
        });
        // Nobody waits for their turn
        if (F.every((f) => f.poseName != 'idle')) together++;
      }
    }
    return {
      plans: plans.map((s) => s.size),
      poses: poses.map((s) => s.size),
      together: together / free,
      free,
    };
  });
  expect(seen.free).toBeGreaterThan(1000);
  for (const n of seen.plans) expect(n).toBeGreaterThan(2);
  for (const n of seen.poses) expect(n).toBeGreaterThan(12);
  expect(seen.together).toBeGreaterThan(0.08);
  expect(errors).toEqual([]);
});

test('every shared exchange runs to its end', async ({ page }) => {
  const errors = await open(page);
  const names = await page.evaluate(() => Object.keys(window.eclipse.EXCHANGES));
  for (const [i, name] of names.entries()) {
    await face(page, IDS[i % IDS.length], IDS[(i + 3) % IDS.length]);
    await perform(page, 'exchange', name);
    await settled(page, name);
  }
  expect(errors).toEqual([]);
});

test('every quick move comes out in the live fight', async ({ page }) => {
  const errors = await open(page);
  const missing = await page.evaluate((ids) => {
    const e = window.eclipse,
      missing = [];
    e.settings.endless = e.settings.repeat = true;
    for (const [n, id] of ids.entries())
      for (const i of [0, 1]) {
        e.sim.force = null;
        e.sel.splice(0, 2, id, ids[(n + 5 + i * 6) % ids.length]);
        e.start();
        for (let t = 0; t < 8; t += 0.02) e.tick(0.02);
        const o = e.left.K.arts[i];
        e.sim.force = { side: 0, list: 'arts', i };
        e.left.lastArt = null;
        let t = 0;
        for (; t < 60 && e.left.lastArt != o; t += 0.02) e.tick(0.02);
        if (t >= 60) missing.push(o.name);
        for (let t = 0; t < 1.5; t += 0.02) e.tick(0.02);
      }
    e.settings.endless = e.settings.repeat = false;
    e.sim.force = null;
    return missing;
  }, IDS);
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('a reaction that stops the world lets go of it before the fight goes on', async ({ page }) => {
  const errors = await open(page);
  await face(page, 'time', 'fire');
  await perform(page, 'exchange', 'beams');
  await settled(page, 'beams');
  expect(errors).toEqual([]);
});

test('Totality comes once, goes dark, and the light comes back', async ({ page }) => {
  const errors = await open(page);
  await brisk(page);
  const seen = await page.evaluate(() => {
    const e = window.eclipse;
    e.sel.splice(0, 2, 'sun', 'shade');
    e.start();
    for (let t = 0; t < 60 && !(e.left?.brain && e.left.thought); t += 0.02) e.tick(0.02);
    let calls = 0,
      last = '';
    e.left.unb = e.right.unb = 1;
    // Kept alive for a long while, and it must still happen only once
    for (let t = 0; t < 45; t += 0.02) {
      e.left.hp = e.right.hp = 600;
      e.tick(0.02);
      const now = document.querySelector('#call').textContent;
      if (now != last && now == 'Totality') calls++;
      last = now;
    }
    return { calls, dark: e.uniforms?.uDark.value ?? 0 };
  });
  expect(errors).toEqual([]);
  expect(seen.calls).toBe(1);
  expect(seen.dark).toBeLessThan(0.9);
});

test('every class set piece knows who it is up against', async ({ page }) => {
  const errors = await open(page);
  for (const [name, a, d] of [
    ['bulwark', 'earth', 'shade'],
    ['frenzy', 'fire', 'metal'],
    ['ambush', 'venom', 'ice'],
    ['iaido', 'ice', 'time'],
    ['sigils', 'sun', 'wind'],
    ['harvest', 'ghost', 'volt'],
  ]) {
    await face(page, a, d);
    await perform(page, 'exchange', name);
    await settled(page, name);
  }
  expect(errors).toEqual([]);
});

test('the page runs on its own and every control works', async ({ page }) => {
  const errors = await open(page, '?debug');
  await expect(page.locator('#load')).toHaveClass(/off/);
  // These modules only add to the scene; losing their import breaks nothing but the picture
  expect(
    await page.evaluate(() => ['sky', 'clouds'].filter((n) => window.eclipse.scene.getObjectByName(n))),
  ).toEqual(['sky', 'clouds']);
  const before = await page.evaluate(() => window.eclipse.sim.time);
  await brisk(page);
  for (const id of ['#snd', '#cam', '#slo', '#calm', '#rot', '#go', '#p0ice', '#p1grav'])
    await page.locator(id).click({ timeout: 30_000 });
  await expect(page.locator('#s0 span.d')).toHaveText('Sival');
  await expect(page.locator('#s1 span.d')).toHaveText('Ovo');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => window.eclipse.sim.time)).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});

test('the overview shows everybody in 3D and starts their moves', async ({ page }) => {
  const errors = await open(page, '?debug');
  await brisk(page);
  // How many fighters stand on the stone. The slow machines draw their first frame late, so ask until it is right
  const up = () =>
    page.evaluate(
      () => window.eclipse.scene.children.filter((o) => o.type == 'Group' && o.position.y > 60).length,
    );
  const standing = (n) => expect.poll(up, { timeout: 30_000 }).toBe(n);
  await page.locator('#set').click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Characters' }).click({ timeout: 30_000 });
  const book = page.locator('#book');
  await expect(book).toBeVisible();
  await standing(1);
  const k = await page.evaluate(() => Object.keys(window.eclipse.ROSTER ?? {}).length);
  await expect(book.locator('[data-k]')).toHaveCount(k || IDS.length);
  for (const id of ['chain', 'grav', 'rift']) {
    await book.locator(`[data-k=${id}]`).click({ timeout: 30_000 });
    await expect(book.locator('article h2')).toBeVisible();
    await page.waitForTimeout(700);
    // One at a time, and nobody is left behind
    await standing(1);
  }
  await page.keyboard.press('Escape');
  await expect(book).toBeHidden();
  expect(await page.evaluate(() => window.eclipse.settings.paused)).toBe(false);
  await standing(0);
  await page.locator('#set').click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Characters' }).click({ timeout: 30_000 });
  await book.locator('[data-k=chain]').click({ timeout: 30_000 });
  await book.getByRole('button', { name: 'Watch He Was the Lock' }).click({ timeout: 30_000 });
  await expect(book).toBeHidden();
  expect(await page.evaluate(() => window.eclipse.sel.includes('chain'))).toBe(true);
  expect(await page.evaluate(() => window.eclipse.sim.force)).toMatchObject({ list: 'ultimates', i: 2 });
  expect(errors).toEqual([]);
});

test('every camera keeps the fight in view', async ({ page }) => {
  const errors = await open(page);
  const lost = await page.evaluate(() => {
    const { tick, settings, camera, cam } = window.eclipse,
      out = {};
    settings.film = false;
    for (let i = 0; i < 400; i++) tick(0.02);
    for (const v of ['side', 'wide', 'top', 'left', 'right', 'auto']) {
      settings.view = v;
      let n = 0;
      for (let i = 0; i < 250; i++) {
        tick(0.02);
        camera.updateMatrixWorld();
        const p = cam.l.clone().project(camera);
        if (!(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1)) n++;
      }
      out[v] = n;
    }
    return out;
  });
  for (const v in lost) expect(lost[v], v).toBeLessThan(5);
  expect(errors).toEqual([]);
});

test('an arena can be chosen, and the menu hidden', async ({ page }) => {
  const errors = await open(page);
  for (const [k, name] of [
    ['moon', 'The Far Side'],
    ['forge', 'The Under-Forge'],
  ]) {
    await page.locator('#place').selectOption(k);
    const said = await page.evaluate(() => {
      const { tick } = window.eclipse,
        call = document.querySelector('#call'),
        L = new Set();
      for (let t = 0; t < 4; t += 0.02) {
        tick(0.02);
        L.add(call.textContent);
      }
      return [...L];
    });
    expect(said.some((t) => t.includes(name))).toBe(true);
  }
  await page.locator('#hide').click({ timeout: 30_000 });
  await expect(page.locator('#dock')).toBeHidden();
  await expect(page.locator('#menu')).not.toBeFocused();
  await page.locator('#menu').click({ timeout: 30_000 });
  await expect(page.locator('#dock')).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.locator('#dock')).toBeHidden();
  await page.reload();
  await expect(page.locator('#place')).toHaveValue('forge');
  expect(errors).toEqual([]);
});

test('the beaten fighter stays down until they fade', async ({ page }) => {
  const errors = await open(page);
  for (const [n, id] of IDS.entries())
    for (const [list, i] of [
      ['specials', n % 3],
      ['ultimates', 0],
      ['ultimates', 1],
      ['ultimates', 2],
    ]) {
      const seen = await page.evaluate(
        ([id, foe, list, i]) => {
          const e = window.eclipse,
            poses = [];
          let high = 0;
          e.sel.splice(0, 2, id, foe);
          e.start();
          // The bout makes its fighters on the first step
          e.tick(1 / 50);
          e.right.hp = 40;
          e.sim.force = { side: 0, list, i };
          for (let t = 0; t < 60; t += 1 / 50) {
            e.tick(1 / 50);
            const f = e.right;
            if (f.fallen) {
              if (poses.at(-1) !== f.poseName) poses.push(f.poseName);
              high = Math.max(high, f.pos.y);
            }
            if (/wins/.test(document.querySelector('#call').textContent)) return { poses, high };
          }
          return { stuck: true, poses };
        },
        [id, IDS[(n + 4) % IDS.length], list, i],
      );
      expect(seen, `${id} ${list} ${i + 1}`).toEqual({ poses: ['down'], high: 0 });
    }
  expect(errors).toEqual([]);
});

test('the fight can be paused by button and by key', async ({ page }) => {
  const errors = await open(page, '?debug');
  await brisk(page);
  const now = () => page.evaluate(() => window.eclipse.sim.time);
  const button = page.locator('#pau');
  await button.click({ timeout: 30_000 });
  await expect(button).toHaveText('Resume');
  const time = await now();
  await page.waitForTimeout(1000);
  expect(await now()).toBe(time);
  await button.click();
  await expect.poll(now).toBeGreaterThan(time);
  await button.blur();
  await page.keyboard.press('Space');
  await expect(button).toHaveText('Resume');
  await page.keyboard.press('p');
  await expect(button).toHaveText('Pause');
  // A new fight never starts frozen
  await button.click();
  await page.locator('#go').click();
  await expect(button).toHaveText('Pause');
  expect(errors).toEqual([]);
});

test('the settings panel changes the fight and remembers', async ({ page }) => {
  const errors = await open(page, '?debug');
  await brisk(page);
  await page.locator('#set').click({ timeout: 30_000 });
  await expect(page.locator('#panel')).toBeVisible();
  await page.locator('#panel').getByRole('button', { name: 'Pause' }).click();
  const time = await page.evaluate(() => window.eclipse.sim.time);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.eclipse.sim.time)).toBe(time);
  await page.locator('#panel').getByRole('button', { name: 'One frame' }).click();
  await expect.poll(() => page.evaluate(() => window.eclipse.sim.time)).toBeGreaterThan(time);
  await page.locator('#set-text').fill('1.5');
  await page.locator('#set-stats').check();
  await expect(page.locator('#numbers')).toContainText('Draw calls');
  await page.locator('#move-name').selectOption('specials:2');
  await page.getByRole('button', { name: 'Play next' }).click();
  expect(await page.evaluate(() => window.eclipse.sim.force)).toEqual({ side: 0, list: 'specials', i: 2 });
  await page.screenshot({ path: 'e2e/artifacts/panel.png' });
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.eclipse);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--text'))).toBe('1.5');
  expect(errors).toEqual([]);
});

test('scenes for two certain powers end both ways and leave nothing behind', async ({ page }) => {
  const errors = await open(page);
  const pairs = (
    'ice tide|volt metal|fire ice|fire wind|fire silk|sun shade|glass sun|ghost earth|beast bone|death silk|' +
    'chain beast|grav star|time metal|rift glass|crow shade|tide ink|blood venom|earth metal|death ghost|wind venom'
  ).split('|');
  const bad = await page.evaluate((pairs) => {
    const e = window.eclipse,
      bad = [];
    e.settings.quality = 0;
    for (const pair of pairs)
      for (const turned of [false, true]) {
        e.sel.splice(0, 2, ...pair.split(' '));
        e.start();
        for (let i = 0; i < 325; i++) e.tick(0.02);
        const { left, right, sim } = e;
        sim.co.length = 0;
        left.hp = right.hp = 1000;
        // The live fight was cut off, perhaps in the middle of somebody stepping out of sight
        for (const f of [left, right]) f.vis(true).dis(0);
        const [a, d] = turned ? [right, left] : [left, right];
        let over = false;
        sim.co.length = 0;
        e.run(
          (function* () {
            yield* e.EXCHANGES.encounter(a, d);
            over = true;
          })(),
        );
        for (let i = 0; i < 400 && !over; i++) e.tick(0.02);
        const hurt = 1000 - d.hp;
        if (
          !over ||
          hurt < 20 ||
          hurt > 260 ||
          a.hp < 900 ||
          sim.world !== 1 ||
          !left.root.visible ||
          !right.root.visible
        )
          bad.push([pair, turned, over, hurt | 0, a.hp | 0, sim.world]);
      }
    return bad;
  }, pairs);
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});
