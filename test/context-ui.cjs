'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

async function checkContext(page, hasTokenizer) {
  const original = page.viewportSize();
  const fixture = '#oi-context-fixture';
  const first = '018f84ea-41db-71ac-a9c3-cd52c3393001',
    second = '018f84ea-41db-71ac-a9c3-cd52c3393002';
  const key = (id) => createHash('sha256').update(id).digest('hex');
  const request = () => page.evaluate(() => originium.hud.contextRequest());
  const update = (action, data = null) =>
    page.evaluate(
      ({ action, data }) => document.querySelector('#oi-context-fixture').update(action, data),
      { action, data },
    );
  let checks = 0;
  const verify = (condition, text) => {
    assert(condition, text);
    checks++;
  };
  try {
    await page.setViewportSize({ width: 1830, height: 840 });
    await page.evaluate(() => {
      const host = document.querySelector('#answer'),
        f = document.createElement('section');
      const saved = originium.picker.look;
      f.id = 'oi-context-fixture';
      const state = { speed: true, usage: true, context: true };
      f.innerHTML = `<div data-app-shell-main-pane><article></article>
     <div data-thread-scroll-footer><div data-composer-surface-variant="default">
       <span role="img" hidden></span><div contenteditable="true">Exclude draft</div>
     </div></div></div>`;
      host.append(f);
      const section = f.querySelector('article'),
        badge = f.querySelector('span[role=img]');
      const q = (s) => document.querySelector('#originium-meter').shadowRoot.querySelector(s);
      f.restore = () => {
        f.remove();
        originium.hud.feed({ clear: true, context: null });
        originium.picker.select(saved);
        originium.hud.refresh(saved, originium.picker.options);
      };
      f.update = (action, data) => {
        if (action === 'thread') {
          section.innerHTML =
            '<div data-response-update-thread="" data-response-update-turn="test" data-response-update-item="item"><div data-markdown-text-style="assistant-message">Work</div></div>';
          section.firstChild.dataset.responseUpdateThread = data;
        }
        if (action === 'chat') {
          section.innerHTML =
            '<div data-chatgpt-conversation-selection-target><div data-user-message-bubble>hello</div><div data-chatgpt-assistant-response><div data-chatgpt-selection-conversation-id="test"><div data-markdown-text-style="assistant-message">world</div></div><div data-turn-activity-window>Progress excluded</div><div data-user-message-bubble hidden>hidden</div></div>';
        }
        if (action === 'reset') section.replaceChildren();
        if (action === 'extra')
          section.querySelector('[data-markdown-text-style]').textContent += ' another word';
        if (action === 'badge') {
          badge.hidden = !data;
          badge.setAttribute('aria-label', data || '');
        }
        if (action === 'flags') Object.assign(state, data);
        if (action === 'count') originium.hud.feed({ context: data });
        if (action === 'quota')
          originium.hud.feed({
            quota: {
              at: Date.now(),
              primary: { windowDurationMins: 10080, usedPercent: 42 },
              secondary: data ? { windowDurationMins: 300, usedPercent: 28.5 } : null,
            },
          });
        if (action === 'theme') originium.picker.select(data);
        const look = originium.picker.look;
        originium.hud.refresh(look, look === 'original' ? originium.picker.options : state);
        const el = q('.context'),
          rect = q('.metrics').getBoundingClientRect();
        const visible = el.checkVisibility({ visibilityProperty: true });
        return {
          visible,
          mode: q('.metrics').className,
          main: q('.context b').textContent,
          est: q('.context em').textContent,
          details: q('.context .detail').textContent,
          label: el.ariaLabel,
          hidden: el.hidden,
          level: el.dataset.level,
          meter: originium.state().meter,
          center: Math.abs(rect.left + rect.width / 2 - innerWidth / 2),
          width: rect.width,
        };
      };
    });
    await update('theme', 'ef');
    await update('quota', false);
    await update('thread', first);
    await page.waitForFunction(() => originium.hud.contextRequest()?.key);
    const firstReq = await request();
    verify(
      firstReq.key === key(first) && JSON.stringify(firstReq).indexOf(first) < 0,
      'Thread matching is by digest',
    );
    const counts = { key: firstReq.key, used: 184418, limit: 258400 };
    let r = await update('count', counts);
    verify(
      r.visible &&
        r.main === '71%' &&
        r.details === '184.4k / 258.4k' &&
        r.label.includes('184418'),
      JSON.stringify(r),
    );
    r = await update('count', { ...counts, used: 245000 });
    verify(r.main === '95%' && r.level === 'high', 'High context');
    r = await update('count', null);
    verify(r.main === '—', 'Compaction is not zero percent');
    r = await update('count', { ...counts, used: 0 });
    verify(r.main === '0%' && r.level === 'normal', 'Empty count');
    r = await update('thread', second);
    verify(r.main === '—', 'Clear on switch');
    await page.waitForFunction((k) => originium.hud.contextRequest()?.key === k, key(second));
    r = await update('count', counts);
    verify(r.main === '—', 'Late event from a different chat ignored');
    r = await update('count', { ...counts, key: key(second) });
    verify(r.main === '71%', 'New count');
    r = await update('badge', 'Context usage: 30%');
    verify(r.main === '30%' && !r.details, 'Prefer a conflicting native reading over stale counts');
    r = await update('badge', '上下文使用情况：71%');
    verify(r.main === '71%' && r.details.length > 0, 'Matching native reading');
    await update('badge', null);
    for (const theme of ['ri', 'rl', 'ef']) {
      await update('theme', theme);
      for (const two of [true, false]) {
        await update('quota', two);
        for (const width of [1830, 1440, 1280, 1050, 920, 760, 540]) {
          await page.setViewportSize({ width, height: 840 });
          const row = await update('refresh');
          verify(!row.meter || row.center <= 0.51, 'Centered at ' + width + JSON.stringify(row));
          if (width >= 1050)
            verify(
              row.visible && row.main === '71%',
              'Context missing at ' + width + JSON.stringify(row),
            );
        }
      }
    }
    await page.setViewportSize({ width: 1440, height: 840 });
    r = await update('flags', { speed: false, usage: false, context: true });
    verify(r.meter && r.visible, 'Context on its own');
    r = await update('chat');
    verify((await request()) === null, 'No local thread lookup for a ChatGPT response');
    if (hasTokenizer) {
      verify(
        r.est === 'EST' && r.main === '2' && r.details === '' && !r.label.includes('%'),
        JSON.stringify(r),
      );
      r = await update('extra');
      verify(r.est === 'EST' && r.main === '4', JSON.stringify(r));
    } else verify(r.main === '—', 'No fake count without vocabulary');
    r = await update('badge', 'Context usage: 23%');
    verify(!r.est && r.main === '23%' && !r.details, 'Native ChatGPT status');
    r = await update('badge', 'Battery 41%');
    verify(r.main !== '41%', 'Ignore unrelated indicators');
    r = await update('badge', null);
    r = await update('reset');
    verify(r.main === '—', 'No stale metadata on a new chat');
    r = await update('flags', { context: false });
    verify(!r.meter && (await request()) === null, 'All disabled');
    await update('flags', { context: true });
    r = await update('theme', 'original');
    verify(!r.meter && (await request()) === null, 'Original unchanged');
    return checks;
  } finally {
    await page.evaluate(() => document.getElementById('oi-context-fixture')?.restore());
    await page.setViewportSize(original);
  }
}
module.exports = { checkContext };
