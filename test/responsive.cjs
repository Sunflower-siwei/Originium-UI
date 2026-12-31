'use strict';

const assert = require('node:assert/strict');

// Run with the Appearance panel detached and the synthetic thread visible.
// Keep the real fixture in place so later stream and teardown tests still use it.
async function checkResponsive(page) {
  const viewport = page.viewportSize();
  const samples = [];
  try {
    await page.evaluate(() => {
      const shell = document.querySelector('[data-app-shell-page-surface]');
      const children = Array.from(shell.children, (el) => [el, el.hidden]);
      const zoom = document.documentElement.style.zoom;
      const look = originium.picker.look;
      const panel = document.createElement('div');
      panel.id = 'oi-responsive-fixture';
      panel.innerHTML = `
        <style>
          #oi-responsive-fixture [hidden]{display:none!important}
          #oi-responsive-fixture :is(aside,header){position:fixed;top:36px;height:46px;padding:0;border:0}
          #oi-responsive-fixture aside{left:0;width:var(--rail)}
          #oi-responsive-fixture header{left:var(--rail);right:0;display:flex;align-items:flex-end}
          #oi-responsive-fixture [data-app-shell-main-titlebar]{display:flex;align-items:center;
            height:46px;min-width:0;flex:1;padding:0 15px}
          #oi-responsive-fixture button{display:flex;align-items:center;height:28px;gap:6px;
            padding:0 6px;max-width:348px;min-width:0;font-size:13px}
          #oi-responsive-fixture button span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
          #oi-responsive-fixture .share{flex:none;margin-left:auto}
          #oi-responsive-fixture .summary{width:var(--pane);height:46px}
          #oi-responsive-fixture [role=tab]{position:fixed;top:45px;left:50%;transform:translateX(-50%)}
        </style>
        <aside data-sidebar-navigation-root></aside>
        <header data-app-shell-titlebar>
          <div data-app-shell-main-titlebar>
            <button type="button"><span></span>⌄</button>
            <button class="share" type="button">↗</button>
          </div>
          <div class="summary">Summary</div>
          <button role="tab" hidden>Workspace tab</button>
        </header>
        <div aria-modal="true">Dialog</div>`;
      panel.restore = () => {
        document.documentElement.style.zoom = zoom;
        panel.remove();
        for (const [el, hidden] of children) el.hidden = hidden;
        originium.hud.feed({ clear: true });
        originium.picker.select(look);
        originium.hud.refresh(look, originium.picker.options);
      };
      for (const [el] of children) el.hidden = true;
      shell.prepend(panel);
      const find = (s) => panel.querySelector(s);
      const meter = document.getElementById('originium-meter');
      const header = find('header'),
        lane = find('[data-app-shell-main-titlebar]');
      const title = find('button'),
        label = title.querySelector('span'),
        dialog = find('[aria-modal]');
      const rect = (n) => n.getBoundingClientRect();
      const visible = (n) => n.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      panel.sample = () => {
        const m = rect(meter),
          row = rect(lane);
        const overlap = ['aside', 'button', '.share', '.summary', '[role=tab]'].filter(
          (selector) => {
            const el = find(selector),
              r = rect(el);
            return (
              visible(el) &&
              r.width > 0 &&
              r.left < m.right &&
              r.right > m.left &&
              r.bottom > m.top &&
              r.top < m.bottom
            );
          },
        );
        return {
          visible: visible(meter),
          clipped: !!label.style.getPropertyValue('--oi-title-room'),
          x: Math.abs((m.left + m.right - innerWidth) / 2),
          y: Math.abs((m.top + m.bottom - row.top - row.bottom) / 2),
          overlap,
          passive: getComputedStyle(meter).pointerEvents === 'none',
          speed: visible(meter.shadowRoot.querySelector('.speed')),
          usage: visible(meter.shadowRoot.querySelector('.usage')),
        };
      };
      panel.draw = ({
        kind = 'chat',
        palette = 'ef',
        rail = 260,
        pane = 300,
        two = false,
        scale = 1,
        state = '',
        compact = false,
        speed = true,
        usage = true,
      } = {}) => {
        document.documentElement.style.zoom = String(scale);
        panel.style.setProperty('--rail', rail + 'px');
        panel.style.setProperty('--pane', pane + 'px');
        find('aside').hidden = !rail;
        find('.summary').hidden = !pane;
        label.textContent = compact
          ? 'Demo'
          : 'Engineering practice, modelling and design · 测试标题的截断与恢复';
        label.className = kind === 'chat' ? 'truncate min-w-0' : '';
        if (kind === 'chat') title.setAttribute('aria-haspopup', 'menu');
        else title.removeAttribute('aria-haspopup');
        label.toggleAttribute('data-thread-title', kind === 'work');
        header.hidden = state === 'no-bar';
        header.style.height = state === 'stacked' ? '82px' : '46px';
        lane.inert = state === 'inactive';
        lane.ariaHidden = state === 'obscured' ? 'true' : null;
        find('[role=tab]').hidden = state !== 'tab';
        if (state.startsWith('dialog-')) dialog.setAttribute('role', 'dialog');
        else dialog.removeAttribute('role');
        dialog.hidden = state === 'dialog-hidden';
        dialog.dataset.state = state === 'dialog-closed' ? 'closed' : 'open';
        dialog.style.display = state === 'dialog-invisible' ? 'none' : 'block';
        originium.picker.select(palette);
        originium.hud.feed({
          quota: {
            at: Date.now(),
            primary: { usedPercent: 42, windowDurationMins: 10080 },
            secondary: two ? { usedPercent: 28.5, windowDurationMins: 300 } : null,
          },
        });
        originium.hud.refresh(palette, { speed, usage, context: false });
        return panel.sample();
      };
    });
    // When two quotas cannot fit beside the title/summary, give the title its width back.
    for (const [width, rail, pane, two, expected] of [
      [320, 0, 0, false, true],
      [320, 0, 0, true, false],
      [820, 260, 0, false, true],
      [1024, 260, 430, true, false],
      [1024, 260, 300, true, true],
      [1120, 260, 300, true, true],
      [1440, 260, 300, false, true],
      [1829, 260, 300, true, true],
    ]) {
      await page.setViewportSize({ width, height: 760 });
      samples.push(
        ...(await page.evaluate(
          (layout) => {
            const panel = document.getElementById('oi-responsive-fixture');
            const rows = [];
            for (const palette of ['ri', 'rl', 'ef'])
              for (const kind of ['chat', 'work'])
                for (const compact of [false, true]) {
                  const cfg = { ...layout, palette, kind, compact };
                  rows.push({ cfg, expected: layout.expected, ...panel.draw(cfg) });
                }
            return rows;
          },
          { width, rail, pane, two, expected },
        )),
      );
    }
    await page.setViewportSize({ width: 1440, height: 760 });
    samples.push(
      ...(await page.evaluate(async () => {
        const panel = document.getElementById('oi-responsive-fixture');
        const rows = [];
        for (const state of [
          'no-bar',
          'inactive',
          'obscured',
          'tab',
          'dialog-open',
          'dialog-hidden',
          'dialog-invisible',
          'dialog-closed',
          'stacked',
        ]) {
          const expected = [
            'dialog-hidden',
            'dialog-invisible',
            'dialog-closed',
            'stacked',
          ].includes(state);
          rows.push({ state, expected, ...panel.draw({ state }) });
        }
        for (const scale of [0.8, 1.25, 1.5])
          rows.push({ scale, expected: true, ...panel.draw({ scale }) });
        for (const [speed, usage] of [
          [false, true],
          [true, false],
          [false, false],
        ]) {
          const cfg = { speed, usage };
          rows.push({ cfg, expected: speed || usage, ...panel.draw(cfg) });
        }
        rows.push({ state: 'original', expected: false, ...panel.draw({ palette: 'original' }) });
        panel.draw();
        panel.style.setProperty('--rail', '412px');
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        rows.push({ state: 'sidebar-resize', expected: true, ...panel.sample() });
        return rows;
      })),
    );
  } finally {
    await page.evaluate(() => document.getElementById('oi-responsive-fixture')?.restore());
    await page.setViewportSize(viewport);
  }
  for (const row of samples) {
    assert.equal(row.visible, row.expected, JSON.stringify(row));
    if (row.visible) {
      assert(row.passive && row.x < 0.1 && row.y < 0.1 && !row.overlap.length, JSON.stringify(row));
      assert.equal(row.speed, row.cfg?.speed ?? true, JSON.stringify(row));
      assert.equal(row.usage, row.cfg?.usage ?? true, JSON.stringify(row));
    } else assert(!row.clipped, JSON.stringify(row));
  }
  return samples.length;
}

module.exports = { checkResponsive };
