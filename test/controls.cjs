'use strict';
const assert = require('node:assert/strict');

// Run on the offline Appearance fixture, with the native desktop styles loaded.
async function checkControls(page) {
  const picker = page.locator('#originium-picker');
  const choice = (k) => picker.locator('[data-look=' + k + ']');
  const option = (k) => picker.locator('[data-option=' + k + ']');
  const glass = option('glass');
  const saved = await page.evaluate(() => ({
    look: originium.picker.look,
    theme: document.documentElement.dataset.theme,
  }));
  const select = (look) => page.evaluate((v) => originium.picker.select(v), look);
  const current = () => page.evaluate(() => originium.picker.options);
  const previous = {};
  const media = (forcedColors, contrast = 'no-preference') =>
    page.emulateMedia({ forcedColors, contrast });
  try {
    await media('none');
    for (const look of ['ri', 'ef', 'rl']) {
      await select(look);
      previous[look] = await current();
      await page.evaluate(() => originium.picker.update('glass', false));
    }
    await choice('rl').press('End');
    assert.equal(await choice('ef').getAttribute('aria-checked'), 'true');
    await page.keyboard.press('ArrowRight');
    assert(await glass.isHidden());
    await page.keyboard.press('ArrowDown');
    assert.equal(await choice('ri').getAttribute('aria-checked'), 'true');
    assert.equal(await picker.locator('[role=radio][tabindex="0"]').count(), 1);
    assert(
      await choice('ri').evaluate(
        (e) => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none',
      ),
    );
    for (const [field, level] of [
      ['background', 'opacity'],
      ['emblem', 'emblemOpacity'],
    ]) {
      const toggle = option(field);
      const input = picker.locator('input[data-level=' + level + ']');
      if (await toggle.isDisabled()) {
        assert(await input.isDisabled());
        continue;
      }
      await toggle.press('Space');
      assert.equal(await input.isDisabled(), previous.ri[field]);
      if (await input.isDisabled()) await toggle.press('Space');
      await input.press('Home');
      assert.equal(await input.getAttribute('aria-valuetext'), '0%');
      await input.press('End');
      assert.equal(await input.getAttribute('aria-valuetext'), '100%');
      assert.equal((await current())[level], 100);
    }
    for (const key of ['speed', 'usage', 'context', 'startup']) {
      const toggle = option(key);
      await toggle.press('Space');
      assert.equal((await current())[key], !previous.ri[key]);
      await toggle.press('Enter');
      assert.equal((await current())[key], previous.ri[key]);
    }
    assert(await glass.isEnabled());
    await glass.press('Space');
    assert.equal(await glass.getAttribute('aria-checked'), 'true');
    await select('rl');
    assert.equal((await current()).glass, false);
    await select('ri');
    assert.equal(await page.locator('html').getAttribute('data-oi-glass'), 'on');
    // Re-render the surrounding component with Chinese strings and keep focus.
    await choice('ri').focus();
    await page.evaluate(async () => (await import('/appearance.mjs')).localeChanged(true));
    await page.waitForFunction(() =>
      document
        .querySelector('[data-settings-search-entry="appearance-mode"]')
        ?.textContent.includes('颜色模式'),
    );
    assert.equal(await picker.count(), 1);
    assert(await choice('ri').evaluate((e) => e.matches(':focus')));
    await media('active');
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-oi-glass'));
    assert(await glass.isDisabled());
    assert.equal(await glass.getAttribute('aria-checked'), 'false');
    assert.equal((await current()).glass, true);
    // A CSS-only switch can lose both its thumb and track in forced colours.
    const track = option('usage').locator('i');
    for (let i = 0; i < 2; i++) {
      assert(
        await track.evaluate(
          (e) =>
            getComputedStyle(e, '::after').backgroundColor !== getComputedStyle(e).backgroundColor,
        ),
      );
      await option('usage').press('Space');
    }
    await media('none', 'more');
    assert(await glass.isDisabled());
    await media('none');
    await page.waitForFunction(() => document.documentElement.dataset.oiGlass === 'on');
    await glass.press('Space');
    assert.equal((await current()).glass, false);
    return await checkPaint(page);
  } finally {
    await page.emulateMedia({ forcedColors: null, contrast: null });
    await page.evaluate(async () => (await import('/appearance.mjs')).localeChanged(false));
    await page.evaluate(
      ({ previous, saved }) => {
        for (const [look, options] of Object.entries(previous)) {
          originium.picker.select(look);
          for (const [key, value] of Object.entries(options))
            if (originium.picker.options[key] !== value) originium.picker.update(key, value);
        }
        originium.picker.select(saved.look);
        if (saved.theme === undefined) delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = saved.theme;
      },
      { previous, saved },
    );
  }
}

async function checkPaint(page) {
  const rows = await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.innerHTML = `
    <div data-composer-surface-variant="default" class="ComposerLayoutRoot-XCKS7O StandardComposer-iOXqZi DarkSurfaceBackground-cbzV0L BackdropEligible-rsXF_0 ComposerSurface-kBJVbE SingleRadiusSurface-buexyL">
      <div data-composer-body><div data-composer-input>
        <div class="ProseMirror" role="textbox" contenteditable="true">
          <p class="placeholder before:composer-placeholder" data-placeholder="Type"></p>
        </div>
        <textarea class="placeholder:composer-placeholder" placeholder="Type"></textarea>
        <div class="composer-placeholder [--composer-editor-placeholder-opacity:var(--opacity-composer-placeholder)]">Type</div>
      </div></div>
    </div>
    <div data-base-ui-portal><div role="dialog"><div data-menu-overlay-surface><div role="menu">
      <div role="menuitem"><span class="text-default">Item</span><span class="text-secondary">Shortcut</span></div>
      <div role="menuitem" data-highlighted><span class="text-primary">Help</span><span class="text-tertiary">Hint</span></div>
      <div role="menuitem"><span class="text-danger">Remove</span></div>
      <button class="bg-primary-solid text-primary-solid"><span>Apply</span></button>
    </div></div></div></div>`;
    document.body.append(fixture);
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const luma = (...layers) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const [paint, opacity = 1] of layers) {
        ctx.globalAlpha = Number(opacity);
        ctx.fillStyle = paint;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const contrast = (el, base, pseudo = null) => {
      const style = getComputedStyle(el, pseudo);
      const bg = luma(...base),
        fg = luma(...base, [style.color, style.opacity]);
      return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
    };
    const result = [];
    const q = (s) => fixture.querySelector(s);
    // The mock host's generic solid composer would hide the real desktop fill.
    const lab = document.querySelector('link[href="lab.css"]').sheet;
    const wasDisabled = lab.disabled;
    const composer = fixture.firstElementChild;
    try {
      lab.disabled = true;
      for (const look of ['ri', 'rl', 'ef']) {
        originium.picker.select(look);
        for (const mode of ['light', 'dark']) {
          document.documentElement.dataset.theme = mode;
          q('[role=dialog]').dataset.theme = mode;
          originium.picker.update('glass', false);
          const radius = getComputedStyle(composer).borderRadius;
          for (const frosted of [false, true]) {
            originium.picker.update('glass', frosted);
            const style = getComputedStyle(composer);
            if (style.borderRadius !== radius || style.backdropFilter.includes('blur(') !== frosted)
              throw Error('Composer geometry or blur mismatch');
            const menu = ['[role=dialog]', '[data-menu-overlay-surface]', '[role=menu]'].map(
              (selector) => [getComputedStyle(q(selector)).backgroundColor],
            );
            // Test black and white content behind the floating composer.
            for (const underlay of ['black', 'white']) {
              const editor = [[underlay], [style.backgroundColor]];
              const values = [
                contrast(q('.placeholder'), editor, '::before'),
                contrast(q('textarea'), editor, '::placeholder'),
                contrast(q('.composer-placeholder'), editor),
                contrast(q('.ProseMirror'), editor),
                ...Array.from(q('[role=menu]').querySelectorAll('span'), (e) =>
                  contrast(e, [
                    [underlay],
                    ...menu,
                    [getComputedStyle(e.parentElement).backgroundColor],
                  ]),
                ),
              ];
              result.push({ look, mode, frosted, underlay, values });
            }
          }
        }
      }
      return result;
    } finally {
      lab.disabled = wasDisabled;
      fixture.remove();
    }
  });
  for (const r of rows) assert(Math.min(...r.values) >= 4.5, JSON.stringify(r));
  return { cases: rows.length, minContrast: Math.min(...rows.flatMap((r) => r.values)).toFixed(2) };
}
module.exports = { checkControls };
