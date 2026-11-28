// End-to-end check: one TV and two phones play a round of Turbo Tap.
// Run with: npm test   (needs Playwright + Chromium installed)
const { chromium } = require('playwright');
const assert = require('assert');

process.env.PORT = process.env.PORT || '3999';
const server = require('../server');
const BASE = `http://localhost:${process.env.PORT}`;
const SHOTS = process.env.SHOTS; // optional folder for screenshots

(async () => {
  const browser = await chromium.launch();
  try {
    const tv = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    const phone = () => browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }).then((c) => c.newPage());
    const [a, b] = await Promise.all([phone(), phone()]);
    for (const p of [tv, a, b]) p.on('pageerror', (e) => { throw e; });

    await tv.goto(`${BASE}/tv`);
    await tv.waitForFunction(() => /^[A-Z0-9]{6}$/.test(document.getElementById('codeChip').textContent));
    const code = await tv.textContent('#codeChip');
    assert.ok(await tv.getAttribute('#qr', 'src'), 'QR code should render');

    for (const [p, name] of [[a, 'Ana'], [b, 'Budi']]) {
      await p.goto(`${BASE}/join?code=${code}`);
      await p.fill('#name', name);
      await p.click('button[type=submit]');
      await p.waitForSelector('#lobbyView:not(.hidden)');
    }
    await tv.waitForFunction(() => document.querySelectorAll('#roster .p').length === 2);
    if (SHOTS) await tv.screenshot({ path: `${SHOTS}/tv-lobby.png` });

    // First player is the leader and picks the game from the phone.
    await a.waitForSelector('#menu .g[data-id="turbo-tap"]');
    assert.strictEqual(await b.$('#menu .g'), null, 'only the leader sees the game list');
    if (SHOTS) await a.screenshot({ path: `${SHOTS}/phone-leader.png` });
    await a.click('#menu .g[data-id="turbo-tap"]');

    await tv.waitForSelector('#stage.on');
    const pads = await Promise.all([a, b].map(async (p) => {
      await p.waitForSelector('#pad:not(.hidden)');
      return p.frameLocator('#frame');
    }));
    await Promise.all(pads.map((f) => f.locator('#tap:not([disabled])').waitFor({ timeout: 10000 })));

    // Ana mashes 60 times, Budi only 20.
    for (let i = 0; i < 60; i++) {
      await pads[0].locator('#tap').dispatchEvent('pointerdown');
      if (i < 20) await pads[1].locator('#tap').dispatchEvent('pointerdown');
    }
    if (SHOTS) await tv.screenshot({ path: `${SHOTS}/tv-race.png` });
    await pads[0].locator('#msg', { hasText: 'Finished 1st' }).waitFor({ timeout: 5000 });

    // Results appear after the 8s straggler window.
    const screen = tv.frameLocator('#frame');
    await screen.locator('.results .row').first().waitFor({ timeout: 12000 });
    assert.match(await screen.locator('.results .row').first().textContent(), /Ana/);
    await pads[1].locator('#msg', { hasText: 'You came 2nd' }).waitFor();
    if (SHOTS) await tv.screenshot({ path: `${SHOTS}/tv-results.png` });

    // Menu returns everyone to the lobby.
    await pads[1].locator('#menu').click();
    await tv.waitForSelector('#stage:not(.on)', { state: 'attached' });
    await a.waitForSelector('#pad.hidden', { state: 'attached' });

    // Switch the TV to Malay: phones follow, and games load in Malay.
    await tv.click('#langSwitch [data-lang="ms"]');
    await tv.waitForFunction(() => document.getElementById('catalogHint').textContent.includes('memilih permainan'));
    await a.waitForFunction(() => document.getElementById('menu').textContent.includes('Anda pilih permainan'));
    await b.waitForFunction(() => document.getElementById('menu').textContent.includes('Lihat ke TV'));
    if (SHOTS) await tv.screenshot({ path: `${SHOTS}/tv-lobby-ms.png` });
    if (SHOTS) await b.screenshot({ path: `${SHOTS}/phone-lobby-ms.png` });

    // Start every other game, check both screens come alive, and try one real move where it matters.
    const errors = [];
    for (const p of [tv, a, b]) p.on('console', (m) => m.type() === 'error' && !/fonts\.g/.test(m.text()) && errors.push(m.text()));
    const games = require('../public/games/games.json').map((g) => g.id).filter((id) => id !== 'turbo-tap');
    const LOOK = /^(Look at the TV|Lihat ke TV)?$/;
    const MOVES = {
      'brain-clash': async (pa, pb) => {
        for (const p of [pa, pb]) await p.locator('#grid button').first().waitFor({ timeout: 8000 });
        await pa.locator('#grid button').nth(0).dispatchEvent('pointerdown');
        await pb.locator('#grid button').nth(1).dispatchEvent('pointerdown');
        await pa.locator('#score:not(.hidden)').waitFor({ timeout: 5000 });
      },
      'ular-tangga': async (pa) => {
        await pa.locator('#roll:not([disabled])').waitFor({ timeout: 6000 });
        await pa.locator('#roll').dispatchEvent('pointerdown');
        await tv.frameLocator('#frame').locator('#dice', { hasText: /^[1-6]$/ }).waitFor({ timeout: 3000 });
      },
      congkak: async (pa) => {
        await pa.locator('#holes button:not([disabled])').first().waitFor({ timeout: 6000 });
        await pa.locator('#holes button').first().dispatchEvent('pointerdown');
        await tv.frameLocator('#frame').locator('#p0 .n', { hasText: /^0$/ }).waitFor({ timeout: 3000 });
      },
      ludo: async (pa) => {
        await pa.locator('#roll:not([disabled])').waitFor({ timeout: 6000 });
        await pa.locator('#roll').dispatchEvent('pointerdown');
        await tv.frameLocator('#frame').locator('#dice', { hasText: /^[1-6]$/ }).waitFor({ timeout: 3000 });
      },
      'hurdle-dash': async (pa) => {
        await pa.locator('#msg', { hasText: /Lari!|Run!/ }).waitFor({ timeout: 6000 });
        await pa.locator('#jump').dispatchEvent('pointerdown');
      },
    };
    for (const id of games) {
      await a.click(`#menu .g[data-id="${id}"]`);
      await tv.waitForSelector('#stage.on');
      const pa = a.frameLocator('#frame'), pb = b.frameLocator('#frame');
      await pa.locator('#msg').filter({ hasNotText: LOOK }).waitFor({ timeout: 6000 });
      if (MOVES[id]) await MOVES[id](pa, pb);
      else await tv.waitForTimeout(4500);
      if (SHOTS) await tv.screenshot({ path: `${SHOTS}/tv-${id}.png` });
      if (SHOTS) await a.screenshot({ path: `${SHOTS}/phone-${id}.png` });
      await tv.click('#quit');
      await a.waitForSelector('#pad.hidden', { state: 'attached' });
      console.log('  ok', id);
    }
    assert.deepStrictEqual(errors, [], 'no console errors');
    console.log('e2e passed');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
    process.exit(process.exitCode || 0);
  }
})();
