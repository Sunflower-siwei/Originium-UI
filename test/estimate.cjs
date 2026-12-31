'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

// Use a separate, blank page to stress the estimator without replacing the
// desktop fixture. The synthetic nodes exercise recycling and hidden regions.
async function checkEstimate(p) {
  const file = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
  const vocab = file('local-art/o200k_base.tiktoken');
  assert.equal(
    crypto.createHash('sha256').update(vocab).digest('hex'),
    '446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d',
  );
  const meter = file('src/meter.mjs').replace(/^export /gm, '');
  const estimator = file('src/stream.mjs')
    .replace(/^import [^\n]+$/gm, '')
    .replace(/^export /gm, '');
  await p.setContent('<body><div data-app-shell-page-surface></div></body>');
  await p.evaluate(
    '(()=>{' +
      meter +
      '\n' +
      estimator +
      '\nglobalThis.make=createChatContext;globalThis.count=tokenizer(' +
      JSON.stringify(vocab) +
      ');})();',
  );
  const metrics = await p.evaluate(() => {
    const calls = [];
    let reads = 0,
      bytes = 0,
      checks = 0;
    function ok(expr, message) {
      if (!expr) throw Error(message);
      checks++;
    }
    const instrument = (s) => {
      if (s.includes('LEAK')) throw Error('Excluded text entered tokenizer');
      calls.push(s.length);
      reads++;
      bytes += s.length;
      return count(s);
    };
    const ctx = make(instrument);
    const settle = (fallback = ctx) => {
      let out;
      for (let loops = 0; loops < 500; loops++) {
        out = fallback.sample();
        if (out && !out.partial) return out;
      }
      throw Error('estimate did not settle');
    };
    const assertTotal = (messages, tag) => {
      const r = settle();
      const expected = messages.reduce((sum, msg) => sum + count(msg), 0);
      ok(
        r.mode === 'est' && r.count === expected,
        tag + ' got ' + JSON.stringify(r) + ' expected ' + expected,
      );
      ok(Object.keys(r).sort().join() === 'count,mode,partial', 'public fields');
    };
    const user = (id, text) =>
      '<div data-chatgpt-search-message-ids="' +
      id +
      '" data-chatgpt-search-unit-key="u-' +
      id +
      '"><div data-user-message-bubble="true"><p data-markdown-text-tone="user-message">' +
      text +
      '</p></div></div>';
    const reply = (id, text) =>
      '<div data-chatgpt-assistant-response data-chatgpt-search-message-ids="' +
      id +
      ' alias-' +
      id +
      '" data-content-search-unit-key="a-' +
      id +
      '"><div data-chatgpt-selection-conversation-id="first" data-chatgpt-selection-message-id="' +
      id +
      '"><div data-markdown-text-style="assistant-message"><p>' +
      text +
      '</p></div></div></div>';
    const shell = document.querySelector('[data-app-shell-page-surface]');
    shell.innerHTML =
      '<aside data-sidebar-navigation-root>' +
      reply('bad', 'LEAK sidebar') +
      '</aside><main data-app-shell-main-surface="default"><div data-app-shell-main-pane><div hidden data-chatgpt-conversation-selection-target="old">' +
      reply('bad2', 'LEAK old') +
      '</div><div data-chatgpt-conversation-selection-target="first" id="lane"></div></div><div>' +
      reply('bad3', 'LEAK auxiliary') +
      '</div></main>';
    const main = document.querySelector('[data-app-shell-main-pane]'),
      lane = document.getElementById('lane');
    ok(ctx.sample() === null, 'empty');
    const a = '你好，世界！',
      b = 'Hello there 👋🏻',
      c = 'This is a duplicated string.';
    lane.innerHTML =
      user('u1', a) +
      user('u1', a) +
      reply('a1', b) +
      reply('a1', b) +
      user('u2', c) +
      reply('a2', c);
    const extra = document.createElement('div');
    extra.innerHTML =
      '<div hidden>LEAK hidden</div><div aria-hidden="true">LEAK aria</div><div inert>LEAK inert</div><div style="opacity:0">LEAK opacity</div><span style="display:none">LEAK display</span><div style="visibility:hidden">LEAK invisible</div><div style="content-visibility:hidden">LEAK placeholder</div><span contenteditable="true">LEAK draft</span><div class="ProseMirror">LEAK input</div><div role="status">LEAK status</div><div role="progressbar">LEAK meter</div><span data-d-component="shimmer-text">LEAK progress</span><div data-turn-activity-window>LEAK tools</div><div data-markdown-copy="exclude">LEAK toolbar</div><button>LEAK action</button><div data-code-block-preview>LEAK preview</div><div data-tool-call>LEAK call</div><div data-tool-output>LEAK output</div><script type="text/plain">LEAK script</script>';
    lane.querySelector('[data-chatgpt-assistant-response]').append(extra);
    lane.insertAdjacentHTML(
      'beforeend',
      '<div data-thread-scroll-footer>' +
        user('draft', 'LEAK before sending') +
        '</div><aside>' +
        user('side', 'LEAK post') +
        '</aside><div role="dialog">' +
        reply('modal', 'LEAK modal') +
        '</div><div data-turn-activity-window>' +
        reply('think', 'LEAK activity') +
        '</div>',
    );
    assertTotal([a, b, c, c], 'dedup');
    const baseline = reads;
    for (let i = 0; i < 10; i++) assertTotal([a, b, c, c], 'cached');
    ok(reads === baseline, 'do not recount static DOM');
    const text = lane.querySelector('[data-chatgpt-assistant-response] p').firstChild;
    text.data = 'Updated';
    assertTotal([a, 'Updated', c, c], 'edit');
    ok(reads - baseline === 1, 'invalidate only one host');
    lane.querySelector('[data-chatgpt-assistant-response]').remove();
    assertTotal([a, b, c, c], 'swapped duplicate');
    lane.querySelector('[data-chatgpt-assistant-response]').hidden = true;
    assertTotal([a, c, c], 'hidden per id');
    lane.querySelector('[data-chatgpt-assistant-response]').hidden = false;
    assertTotal([a, b, c, c], 'shown');
    lane.innerHTML =
      '<div data-message-author-role="user" data-message-id="q"><div data-message-content>Question</div></div><div data-message-author-role="assistant" data-message-id="s"><div class="markdown"><p>Answer</p><div data-code-block><div data-markdown-copy="exclude">LEAK Copy</div><pre><code>plot(x)</code></pre></div></div></div>';
    assertTotal(['Question', 'Answer\nplot(x)'], 'web markup');
    lane.innerHTML =
      '<div data-chatgpt-selection-conversation-id="abc" data-chatgpt-selection-message-id="ans"><div data-markdown-text-style="assistant-message"><p>Group 1</p></div><div data-markdown-text-style="assistant-message"><p>Group 2</p></div></div>';
    assertTotal(['Group 1\nGroup 2'], 'split markup');
    lane.innerHTML =
      reply('repeat', 'Visible') +
      reply('repeat', 'Visible').replace('alias-repeat', 'alias-another');
    assertTotal(['Visible'], 'outer source id outranks changing alias');
    lane.innerHTML =
      reply('replace', 'Old') +
      reply('replace', 'Final').replace(
        'data-chatgpt-assistant-response',
        'data-chatgpt-assistant-response data-final-response',
      );
    assertTotal(['Final'], 'prefer final rendering');
    lane.innerHTML = user('hidden', 'before');
    assertTotal(['before'], 'mutable setup');
    lane.firstChild.hidden = true;
    ok(ctx.sample() === null, 'hidden parent');
    lane.querySelector('p').textContent = 'after';
    lane.firstChild.hidden = false;
    assertTotal(['after'], 'hidden and rewritten');
    const recycle = lane.firstChild;
    recycle.remove();
    ok(ctx.sample() === null, 'empty after remove');
    recycle.querySelector('p').textContent = 'recycled';
    lane.append(recycle);
    assertTotal(['recycled'], 'detached row edited');
    lane.innerHTML = user('question', 'Same') + reply('same', 'Same');
    assertTotal(['Same', 'Same'], 'repeated text');
    lane.innerHTML = user('large', 'x'.repeat(2047) + '🧪' + ' y'.repeat(48000));
    let max = 0,
      iterations = 0,
      maxElapsed = 0,
      r;
    do {
      let prev = bytes,
        now = performance.now();
      r = ctx.sample();
      maxElapsed = Math.max(maxElapsed, performance.now() - now);
      max = Math.max(max, bytes - prev);
      iterations++;
    } while ((r?.partial || !r) && iterations < 200);
    ok(r.count > 45000 && iterations > 1 && iterations < 200 && !r.partial, 'bounded long input');
    ok(max <= 8192 && Math.max(...calls) <= 2048, 'bounded tokenization work');
    lane.innerHTML = Array.from({ length: 420 }, (_, i) => user('id-' + i, 'Static')).join('');
    const prior = reads;
    assertTotal(Array(420).fill('Static'), 'long history');
    ok(reads === prior + 420, 'no repeated tokenization during batches');
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) ctx.sample();
    const cachedTime = (performance.now() - t0) / 50;
    ok(reads === prior + 420, 'no repeated tokenization in steady state');
    const previous = reads;
    lane.lastChild.querySelector('p').textContent = 'Changed';
    assertTotal([...Array(419).fill('Static'), 'Changed'], 'edit large history');
    ok(reads === previous + 1, 'only retokenize changed message');
    const nav = shell.querySelector('aside');
    nav.innerHTML =
      '<div data-app-action-sidebar-thread-active="true" data-sidebar-archive-chatgpt-id="next"></div>';
    const other = document.createElement('div');
    other.setAttribute('data-chatgpt-conversation-selection-target', 'next');
    other.innerHTML = user('other', 'Current pane');
    main.append(other);
    assertTotal(['Current pane'], 'current visible pane');
    other.remove();
    nav.replaceChildren();
    lane.replaceWith(
      Object.assign(document.createElement('div'), {
        innerHTML:
          '<div data-response-update-thread="c"><div data-markdown-text-style="assistant-message">LEAK work</div></div>',
      }),
    );
    // A retired ChatGPT lane remains mounted behind the Codex page.
    ok(ctx.sample() === null, 'non-chat page');
    nav.innerHTML = '<div aria-current="page" data-sidebar-archive-chatgpt-id="c2"></div>';
    main.innerHTML = user('q1', 'New topic');
    assertTotal(['New topic'], 'sidebar-only user');
    ctx.remove();
    ok(ctx.sample() === null, 'dispose');
    const fresh = make(instrument);
    ok(settle(fresh).count === count('New topic'), 'reinitialize after removal');
    fresh.remove();
    return {
      checks,
      maxCharsPerTick: max,
      largeTicks: iterations,
      longestTickMs: +maxElapsed.toFixed(2),
      cachedTickMs: +cachedTime.toFixed(3),
      maxTokenizationSlice: Math.max(...calls),
    };
  });
  await p.evaluate(() => {
    delete globalThis.make;
    delete globalThis.count;
  });
  return metrics;
}
module.exports = { checkEstimate };
