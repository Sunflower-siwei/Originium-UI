'use strict';
const path = require('node:path'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const { isolate } = require('../lab/isolated.cjs');
const { checkProgress } = require('./progress.cjs');
const { checkCards } = require('./cards.cjs');
const { checkContent } = require('./content.cjs');
const { checkContext } = require('./context-ui.cjs');
const { checkEstimate } = require('./estimate.cjs');
const { checkResponsive } = require('./responsive.cjs');
const { checkWallpaper } = require('./wallpaper.cjs');
const { checkControls } = require('./controls.cjs');
const { assemble, startupSource } = require('../desktop/bundle.cjs');
const { createHash } = require('node:crypto');
async function test() {
  const { init, hasTokenizer, art, marks, wordmark } = assemble();
  const ctx = await isolate(),
    p = ctx.page;
  try {
    await p.goto(ctx.origin + '/lab.html', { waitUntil: 'load' });
    await p
      .locator('[data-settings-search-entry="appearance-mode"]')
      .waitFor({ state: 'attached' });
    const ready = await p.evaluate(init);
    assert(ready.attached && ready.native && ready.controls === 4);
    const q = '#originium-picker',
      pick = (k) => p.locator(q + ' [data-look=' + k + ']').click(),
      state = () => p.evaluate(() => originium.state());
    const control = await p
      .locator('[data-settings-search-entry="appearance-mode"]')
      .elementHandle();
    const keys = ['original', 'ri', 'rl', 'ef'];
    let transitions = 0,
      cases = 0;
    for (const a of keys)
      for (const b of keys) {
        if (a === b) continue;
        await pick(a);
        await pick(b);
        const d = await state();
        assert.equal(d.selected, b);
        assert.equal(d.look, b);
        assert.equal(d.native, true);
        assert(
          await control.evaluate(
            (n) => n === document.querySelector('[data-settings-search-entry="appearance-mode"]'),
          ),
        );
        assert.equal(!!d.palette, b !== 'original');
        transitions++;
      }
    for (const width of [320, 390, 700, 1050, 1440]) {
      await p.setViewportSize({ width, height: 840 });
      for (const k of keys) {
        await pick(k);
        const v = await state();
        assert.equal(v.overflow, false, k + ' at ' + width);
        assert(
          await p
            .locator(q + ' .card-img')
            .first()
            .evaluate((n) => n.offsetWidth > 45),
        );
        cases++;
      }
    }
    const controls = await checkControls(p);
    await pick('ri');
    const preview = p.locator(q + ' [data-preview]'),
      toggle = p.locator(q + ' [data-option=startup]');
    assert.equal((await state()).startup.phase, 'idle');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    // Reproduce a cold launch where Electron creates an initially hidden shell.
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      originium.startup.play('rl', { enabled: true });
    });
    assert.equal((await state()).startup.phase, 'waiting');
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal((await state()).startup.phase, 'playing');
    await p.evaluate(() => (document.documentElement.dataset.reducedMotion = 'true'));
    await p.waitForFunction(() => originium.startup.state.phase === 'reduced');
    await p.evaluate(() => delete document.documentElement.dataset.reducedMotion);
    assert.equal(await p.locator('#originium-startup').count(), 0);
    const animations = [];
    for (const k of keys) {
      await pick(k);
      assert.equal(await toggle.getAttribute('aria-checked'), 'true');
      await preview.click();
      const start = (await state()).startup;
      assert(start.phase === 'playing' && start.look === k && start.preview);
      const symbol = p.locator('#originium-startup [data-symbol="' + k + '"]');
      assert.equal(await symbol.count(), 1);
      if (k !== 'original' && marks === 3) {
        await p.waitForFunction(
          () =>
            document.querySelector('#originium-startup')?.shadowRoot.querySelector('[data-symbol]')
              ?.dataset.localMark === 'ready',
        );
      } else if (k === 'original' || !marks) {
        assert.equal(await symbol.locator('image').count(), 0);
      }
      if (k === 'ef') {
        assert.equal(await symbol.getAttribute('fill'), '#fff');
        const label = p.locator('#originium-startup [data-wordmark]');
        if (wordmark) {
          await p.waitForFunction(
            () =>
              document
                .getElementById('originium-startup')
                ?.shadowRoot.querySelector('[data-wordmark]')?.dataset.localMark === 'ready',
          );
          assert.equal(
            await label.locator('image').getAttribute('preserveAspectRatio'),
            'xMidYMin slice',
          );
        } else assert.equal(await label.textContent().then((v) => v.trim()), '终末地工业');
      }
      await p.waitForFunction(() => originium.startup.state.phase === 'finished');
      const { elapsed, duration } = (await state()).startup;
      assert(elapsed >= duration - 80 && elapsed < duration + 500);
      assert.equal(await p.locator('#originium-startup').count(), 0);
      animations.push(k);
    }
    await pick('original');
    await toggle.click();
    await pick('ri');
    assert.equal(await toggle.getAttribute('aria-checked'), 'true');
    await pick('original');
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
    await p.evaluate(init);
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
    assert.equal(
      await p.evaluate(() =>
        originium.startup.play('original', { enabled: originium.picker.options.startup }),
      ),
      false,
    );
    await preview.click();
    await p.keyboard.press('Escape');
    assert.equal((await state()).startup.phase, 'skipped');
    await toggle.click();
    await pick('ri');
    await preview.click();
    await p.keyboard.press('Enter');
    assert.equal((await state()).startup.phase, 'skipped');
    await preview.click();
    await p.locator('#originium-startup').click();
    assert.equal((await state()).startup.phase, 'skipped');
    await preview.click();
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.waitForFunction(() => originium.startup.state.phase === 'reduced');
    const exception = p.locator(q + ' [data-motion-policy]');
    assert(await preview.isEnabled());
    assert(await exception.isVisible());
    assert.equal(await p.evaluate(() => originium.startup.play('ef', { enabled: true })), false);
    await preview.click();
    assert.equal((await state()).startup.phase, 'playing');
    await p.keyboard.press('Escape');
    await exception.click();
    await p.evaluate(init);
    assert.equal(await exception.getAttribute('aria-checked'), 'true');
    assert(
      await p.evaluate(() =>
        originium.startup.play('ri', {
          enabled: originium.picker.options.startup,
          allowMotion: originium.picker.allowStartupMotion,
        }),
      ),
    );
    await p.waitForFunction(() => originium.startup.state.phase === 'finished');
    await exception.click();
    assert.equal(await exception.getAttribute('aria-checked'), 'false');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.evaluate(() => (document.documentElement.dataset.reducedMotion = 'true'));
    assert(await exception.isVisible());
    assert.equal(
      await p.evaluate(() => originium.startup.play('original', { enabled: true })),
      false,
    );
    await p.evaluate(() => delete document.documentElement.dataset.reducedMotion);
    assert(!(await preview.isDisabled()));
    const wall = p.locator(q + ' [data-option=background]');
    assert.equal(await p.locator(q + ' input[data-level]').count(), 2);
    if (await wall.isEnabled()) {
      await wall.click();
      assert.equal(await p.locator(q + ' input[data-level=opacity]').isDisabled(), true);
      await pick('ef');
      await pick('ri');
      assert.equal(await wall.getAttribute('aria-checked'), 'false');
      await wall.click();
    } else assert(await wall.isDisabled());
    await p.locator(q + ' [data-look=ri]').press('ArrowRight');
    assert.equal((await state()).look, 'rl');
    await p.evaluate(() => {
      const t = document.querySelector('[data-settings-panel]');
      globalThis.oldPanel = t;
      t.remove();
      document.getElementById('thread').hidden = false;
    });
    await p.waitForFunction(() => !originium.state().settings);
    const progressContrast = await checkProgress(p);
    const cardContrast = await checkCards(p);
    const content = await checkContent(p);
    const responsiveCases = await checkResponsive(p);
    const wallpaperCases = await checkWallpaper(p);
    const contextChecks = await checkContext(p, hasTokenizer);
    await p.setViewportSize({ width: 1160, height: 760 });
    async function checkHeader() {
      await p.waitForFunction(
        () => {
          const meter = document.getElementById('originium-meter');
          const header = document
            .querySelector('[data-app-shell-titlebar]')
            .getBoundingClientRect();
          const box = meter.getBoundingClientRect();
          return (
            meter.checkVisibility({ visibilityProperty: true }) &&
            Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1 &&
            Math.abs(box.top + box.height / 2 - (header.top + header.height / 2)) < 1
          );
        },
        null,
        { timeout: 3500 },
      );
    }
    await checkHeader();
    await p.locator('[data-codex-composer]').focus();
    await p.evaluate(() => originium.startup.play('rl', { enabled: true }));
    await p.keyboard.type('H');
    assert.equal((await state()).startup.phase, 'skipped');
    assert.equal(await p.locator('[data-codex-composer]').textContent(), 'H');
    await p.locator('[data-codex-composer]').fill('');
    const reply = async (kind) =>
      p.evaluate((kind) => {
        document.querySelector('#answer').innerHTML =
          kind === 'work'
            ? '<div data-response-update-thread="demo" data-response-update-turn="t1" data-response-update-item="i1"><div data-markdown-text-style="assistant-message">1</div></div>'
            : '<div data-chatgpt-assistant-response data-content-search-unit-key="temporary"><div data-chatgpt-selection-conversation-id="sample"><div data-markdown-text-style="assistant-message">1</div></div></div>';
        originium.hud.feed({
          quota: {
            at: Date.now(),
            primary: { usedPercent: 45, windowDurationMins: 10080 },
            secondary: null,
          },
        });
      }, kind);
    async function generate() {
      await p.evaluate(async () => {
        for (let i = 2; i <= 30; i++) {
          await new Promise((ok) => setTimeout(ok, 110));
          document.querySelector('[data-markdown-text-style]').textContent += ' ' + i;
        }
      });
      assert.equal((await state()).display, 'est');
    }
    if (hasTokenizer) {
      await reply('work');
      await generate();
      await checkHeader();
      const hash = (s) => createHash('sha256').update(s).digest('hex');
      const entry = { start: 10000, end: 13000, tokens: 120 };
      await p.evaluate((r) => originium.hud.feed(r), {
        messages: [{ ...entry, key: hash('wrong') }],
      });
      await p.waitForTimeout(350);
      assert.notEqual((await state()).display, 'avg');
      await p.evaluate((r) => originium.hud.feed(r), {
        messages: [{ ...entry, key: hash('demo/t1/i1') }],
      });
      await p.waitForFunction(() => originium.state().display === 'avg');
      assert.equal((await state()).rate, 40);
      await reply('chat');
      await generate();
      await checkHeader();
      await p.evaluate(() => {
        const n = document.querySelector('[data-chatgpt-assistant-response]'),
          next = n.cloneNode(true);
        next.dataset.contentSearchUnitKey = 'final';
        next.dataset.finalResponse = 'true';
        n.replaceWith(next);
      });
      await p.waitForFunction(() => originium.state().display === 'local');
      const c = await state();
      assert(c.rate > 0 && c.active.kind === 'chat');
      assert.equal(await p.locator('#originium-meter .usage > small').textContent(), 'Usage limit');
      assert.equal(await p.locator('#originium-meter .usage .window em').textContent(), 'WEEKLY');
      assert(!(await p.locator('#originium-meter .usage').textContent()).includes('CODEX'));
      assert(c.active.seen >= 2);
      await p.waitForTimeout(1150);
      assert.equal((await state()).display, 'local');
      await p.evaluate(() => {
        document.querySelector('#answer').replaceChildren();
      });
      await p.waitForFunction(() => originium.state().display === 'idle');
    }
    for (const k of keys) {
      const result = await p.evaluate((k) => {
        originium.picker.select(k);
        const n = document.querySelector('[data-composer-surface-variant]'),
          b = document.querySelector('[data-user-message-bubble]');
        return [getComputedStyle(n).borderRadius, getComputedStyle(b).borderRadius];
      }, k);
      assert.deepEqual(result, ['22px', '22px']);
    }
    await p.evaluate(() => {
      document.querySelector('main').append(oldPanel);
      document.getElementById('thread').hidden = true;
    });
    await p.waitForFunction(() => originium.state().native);
    await pick('original');
    assert(!(await state()).meter);
    await preview.click();
    await p.evaluate(() => originium.remove());
    assert.equal(await p.locator('#originium-startup').count(), 0);
    assert.equal(await p.locator(q).count(), 0);
    assert.equal(await p.locator('#originium-ambient,#originium-meter,#originium-ui').count(), 0);
    // Model the native loader separately from the Appearance preview surface.
    await p.goto('about:blank');
    const estimates = hasTokenizer ? await checkEstimate(p) : null;
    const loader =
      '<body data-desktop-starting><div class="startup-loader">' +
      '<div class="startup-loader__logo" data-startup-surface></div>' +
      '<div class="startup-loader__status" hidden></div></div></body>';
    const begin = startupSource({ look: 'rl', choices: {}, allowStartupMotion: true });
    await p.setContent(loader);
    assert.equal(await p.evaluate(begin), true);
    assert.equal(await p.evaluate(begin), true);
    assert.equal(await p.locator('#originium-boot').count(), 1);
    assert.equal(
      await p.locator('[data-startup-surface]').evaluate((n) => getComputedStyle(n).visibility),
      'hidden',
    );
    await p.evaluate(() => (document.querySelector('.startup-loader__status').hidden = false));
    await p.waitForFunction(() => !document.getElementById('originium-boot'));
    assert.equal(await p.locator('#originium-boot-style').count(), 0);
    assert.equal(
      await p.locator('[data-startup-surface]').evaluate((n) => getComputedStyle(n).visibility),
      'visible',
    );
    await p.evaluate(() => delete globalThis.__oiEarly);
    assert.equal(await p.evaluate(begin), 'skip');
    await p.setContent(loader);
    assert.equal(await p.evaluate(begin), true);
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      document.querySelector('.startup-loader').remove();
      document.body.removeAttribute('data-desktop-starting');
      globalThis.__oiEarly.commit();
    });
    await p.waitForFunction(() => globalThis.__oiEarly.state.phase === 'skipped');
    assert.equal(await p.locator('#originium-boot,#originium-boot-style').count(), 0);
    assert.deepEqual(ctx.errors, []);
    assert.deepEqual(ctx.blocked, []);
    console.log(
      JSON.stringify({
        transitions,
        animations,
        cases,
        nativeRows: true,
        centered: true,
        progressContrast,
        cardContrast,
        content,
        controls,
        responsiveCases,
        wallpaperCases,
        contextChecks,
        estimates,
        loader: 'boot, status, skip, cleanup',
        reinsert: true,
        localArt: art,
        startupMarks: marks,
        wordmark,
        streams: hasTokenizer ? 'work + chat' : 'skipped, install vocabulary',
        blocked: ctx.blocked.length,
      }),
    );
  } finally {
    await ctx.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
