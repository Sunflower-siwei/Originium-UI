import { HybridMeter, average } from './meter.mjs';
// Only visible assistant output is considered. A historical bubble that appears
// whole on navigation does not start the meter. No reply text leaves this world.
const assistantSelector =
  '[data-markdown-text-style="assistant-message"],[data-message-author-role="assistant"] .markdown,[data-message-author-role="assistant"] [data-message-content]';
const idSelector =
  '[data-response-update-thread][data-response-update-turn][data-response-update-item]';
export const newState = () => ({ mode: 'idle', rate: null, count: 0 });
export function latestOutput(doc = document) {
  const arr = doc.querySelectorAll(assistantSelector);
  for (let i = arr.length - 1; i >= 0; i--) {
    const node = arr[i];
    if (
      !node.isConnected ||
      !node.getClientRects().length ||
      node.closest(
        'template,[hidden],[aria-hidden="true"],[data-user-message-bubble],[contenteditable=true],[data-activity-disclosure]',
      )
    )
      continue;
    const rec = node.closest(idSelector) || node.querySelector(idSelector);
    const turn = node.closest(
      '[data-content-search-unit-key],[data-transcript-key],[data-message-id],[data-turn-key],[data-content-search-turn-key]',
    );
    const tag = turn?.dataset || {},
      ids = rec?.dataset;
    const key = ids
      ? [ids.responseUpdateThread, ids.responseUpdateTurn, ids.responseUpdateItem].join('/')
      : tag.contentSearchUnitKey ||
        tag.transcriptKey ||
        tag.messageId ||
        tag.turnKey ||
        tag.contentSearchTurnKey ||
        node;
    const chat = node.closest(
      '[data-chatgpt-assistant-response],[data-chatgpt-selection-conversation-id],[data-message-author-role],[data-chatgpt-conversation-selection-target]',
    );
    const scope = node.closest('[data-chatgpt-selection-conversation-id]')?.dataset
      .chatgptSelectionConversationId;
    const isFinal = !!node.closest('[data-final-response]');
    return {
      node,
      key,
      scope,
      final: isFinal,
      identified: !!ids,
      kind: chat ? 'chat' : ids ? 'work' : 'unified',
    };
  }
  return null;
}
export function streamTracker(counter, doc = document) {
  const meter = new HybridMeter(counter);
  let last = null,
    current = null,
    changedAt = 0,
    startAt = 0,
    hash = '',
    value = newState(),
    seen = 0,
    events = 0,
    inc = 0,
    prevAt = 0;
  let request = 0,
    guard = 0,
    completed = false;
  function reset() {
    guard++;
    current = null;
    last = null;
    hash = '';
    changedAt = startAt = 0;
    seen = events = inc = 0;
    prevAt = 0;
    value = newState();
    completed = false;
    meter.reset();
  }
  async function identity(s, token) {
    if (!s.identified || !globalThis.crypto?.subtle) return;
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s.key));
    if (token === guard)
      hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  function localResult(end) {
    const duration = end - startAt;
    const count = counter(last || '');
    if (duration > 350 && count > 0 && inc >= 2)
      value = { mode: 'local', rate: (1000 * count) / duration, count, duration };
    else value = newState();
    meter.reset();
    inc = 0;
  }
  function inspect() {
    request = 0;
    const next = latestOutput(doc);
    if (!next) {
      if (current && (!current.node.isConnected || !current.node.getClientRects().length)) {
        if (current.kind === 'chat' && meter.key && performance.now() - changedAt < 1100) return;
        reset();
      }
      return;
    }
    const now = performance.now(),
      text = next.node.textContent;
    // Chat changes the search-unit key when the final response is committed.
    // Accept only the active conversation and a matching live text prefix.
    if (
      current?.kind === 'chat' &&
      next.kind === 'chat' &&
      !completed &&
      next.final &&
      meter.key &&
      current.scope === next.scope &&
      last &&
      now - changedAt < 4500 &&
      (text === last ||
        text.startsWith(last) ||
        (last.startsWith(text) && text.length >= last.length * 0.95))
    ) {
      current = next;
      const end = text === last ? changedAt : now;
      last = text;
      localResult(end);
      completed = true;
      last = null;
      return;
    }
    if (!current || current.key !== next.key) {
      reset();
      current = next;
      last = text;
      changedAt = startAt = now;
      identity(next, guard).catch(() => {});
      return;
    }
    current.node = next.node;
    if (text === last || completed) return;
    if (current.kind === 'chat' && current.final && next.final) return;
    const before = last || '';
    const prior = changedAt;
    changedAt = now;
    if (
      now - prior > 7000 ||
      (!text.startsWith(before.slice(0, Math.min(before.length, 24))) &&
        before.length > 36 &&
        text.length <= before.length / 2)
    ) {
      last = text;
      inc = 0;
      startAt = now;
      meter.reset();
      value = newState();
      return;
    }
    last = text;
    if (text.length <= before.length) return;
    inc++;
    events++;
    if (!meter.key) {
      if (inc < 2 || now - startAt < 32) return;
      meter.begin(next.key);
      meter.firstText(next.key, startAt);
    }
  }
  function signal(changes) {
    if (request) return;
    const affected = changes.some(
      (m) => m.type === 'childList' || m.target.parentElement?.closest(assistantSelector),
    );
    if (affected) request = setTimeout(inspect, 60);
  }
  const ob = new MutationObserver(signal);
  ob.observe(doc.body, { subtree: true, childList: true, characterData: true });
  inspect();
  function sample() {
    if (request) {
      clearTimeout(request);
      request = 0;
    }
    inspect();
    if (completed || !meter.key || !current) return value;
    const now = performance.now();
    if (now - changedAt > 2100) {
      localResult(changedAt);
      return value;
    }
    value = meter.tick(current.key, last, now);
    if (value.mode === 'est' && now - prevAt > 400) {
      seen++;
      prevAt = now;
    }
    return value;
  }
  function finish(record) {
    if (!hash || hash !== record?.key || completed || !current || !current.node.isConnected)
      return false;
    const a = average(record);
    if (!a) return false;
    completed = true;
    value = a;
    last = null;
    meter.reset();
    return true;
  }
  return {
    sample,
    finish,
    state: () => ({
      kind: current?.kind || null,
      sequence: guard,
      growing: !!current && !completed && performance.now() - changedAt < 1600,
      identified: !!hash,
      events,
      seen,
      mode: value.mode,
    }),
    remove() {
      clearTimeout(request);
      ob.disconnect();
      reset();
    },
  };
}

// Local estimate of user + assistant text currently mounted in the main chat.
// No network, storage, independent timer, or assumption about a model's limit.
export function createChatContext(counter, doc = document) {
  const lane = '[data-chatgpt-conversation-selection-target]';
  const primary =
    '[data-user-message-bubble],[data-chatgpt-assistant-response],[data-chatgpt-selection-conversation-id][data-chatgpt-selection-message-id],[data-message-author-role="user"],[data-message-author-role="assistant"]';
  const fallback =
    '[data-markdown-text-style="assistant-message"],[data-markdown-text-tone="user-message"]';
  const rows = primary + ',' + fallback;
  const exclude = [
    'aside,nav,header,footer,dialog,form,input,textarea,select,button,script,style,noscript,template,svg,canvas,.sr-only,.visually-hidden',
    '[role="complementary"],[role="navigation"],[role="dialog"],[role="button"],[role="status"],[role="progressbar"],[role="toolbar"],[role="tooltip"]',
    '[hidden],[aria-hidden="true"],[inert],[contenteditable]:not([contenteditable="false"]),.ProseMirror',
    '[data-sidebar-navigation-root],[data-side-chat],[data-side-chat-root],[data-settings-panel],[data-thread-scroll-footer],[data-composer-body],[data-app-shell-titlebar]',
    '[data-turn-activity-window],[data-turn-disclosure-button],[data-turn-recap],[data-thread-find-skip],[data-turn-summary-slot],[data-activity-disclosure]',
    '[data-tool-call],[data-tool-output],[data-tool-result],[data-message-author-role="tool"],[data-message-author-role="system"]',
    '[data-markdown-copy="exclude"],[data-code-block-controls],[data-code-block-preview],[data-d-component="shimmer-text"],.loading-shimmer-pure-text',
  ].join(',');
  const view = doc.defaultView;
  let scope,
    index,
    cache = new WeakMap(),
    result = null,
    dirty = true,
    stopped = false;
  function invalidate(records) {
    for (const m of records) {
      const child = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      // A streaming delta inside an indexed message leaves the other rows intact.
      let host = child;
      while (host && host !== scope && !cache.has(host)) host = host.parentElement;
      const row = cache.get(host);
      if (row) row.reset = true;
      if (m.type !== 'attributes' && child?.closest(exclude)) continue;
      if (!row && m.type === 'childList') {
        // A recycled row may have changed while it was outside the observed pane.
        for (const el of m.addedNodes)
          if (el.nodeType === 1) {
            cache.delete(el);
            for (const inner of el.querySelectorAll(rows)) cache.delete(inner);
          }
      }
      dirty = true;
      if (!row || (m.type === 'attributes' && child === host)) index = null;
    }
  }
  const observer = new view.MutationObserver(invalidate);
  function watch(next) {
    if (next === scope) return;
    observer.disconnect();
    scope = next;
    index = null;
    result = null;
    cache = new WeakMap();
    dirty = true;
    if (scope)
      observer.observe(scope, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          'hidden',
          'aria-hidden',
          'inert',
          'style',
          'class',
          'contenteditable',
          'role',
          'data-message-author-role',
          'data-chatgpt-conversation-selection-target',
          'data-chatgpt-search-message-ids',
          'data-message-id',
          'data-content-search-unit-key',
          'data-final-response',
          'data-chatgpt-selection-message-id',
          'data-markdown-text-style',
          'data-markdown-text-tone',
          'data-user-message-bubble',
          'data-chatgpt-assistant-response',
          'data-thread-find-skip',
          'data-markdown-copy',
        ],
      });
  }
  function visible(el) {
    if (!el || el.closest(exclude)) return false;
    if (el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return true;
    return view.getComputedStyle(el).display === 'contents' && visible(el.parentElement);
  }
  function mainChat() {
    const main =
      doc.querySelector('[data-app-shell-main-pane]') ||
      doc.querySelector('main,[role="main"]') ||
      doc.querySelector('[data-app-shell-page-surface]');
    if (main && !visible(main)) return null;
    if (main?.matches(lane)) return main;
    const current =
      ':is([aria-current="page"],[aria-current="true"],[data-app-action-sidebar-thread-active="true"])';
    const selected = doc.querySelector(
      current +
        '[data-sidebar-archive-chatgpt-id],' +
        current +
        ' [data-sidebar-archive-chatgpt-id]',
    );
    const targets = Array.from((main || doc).querySelectorAll(lane)).filter(visible);
    if (targets.length > 1)
      return (
        targets.find(
          (t) =>
            t.dataset.chatgptConversationSelectionTarget ===
            selected?.dataset.sidebarArchiveChatgptId,
        ) || null
      );
    if (targets.length) return targets[0];
    if (!main) return null;
    const marker =
      '[data-chatgpt-assistant-response],[data-chatgpt-selection-conversation-id],[data-message-author-role="assistant"]';
    const first = main.querySelector(marker);
    if (first && (visible(first) || Array.from(main.querySelectorAll(marker)).some(visible)))
      return main;
    return selected ? main : null;
  }
  function messages() {
    const seen = new Map();
    for (const host of scope.querySelectorAll(rows)) {
      if (host.parentElement?.closest(rows) || !visible(host)) continue;
      const owner =
        host.closest(
          '[data-chatgpt-search-message-ids],[data-chatgpt-selection-message-id],[data-message-id]',
        ) || host.closest('[data-content-search-unit-key],[data-chatgpt-search-unit-key]');
      const d = owner?.dataset;
      const key =
        d?.chatgptSearchMessageIds?.trim().split(/\s+/, 1)[0] ||
        d?.chatgptSelectionMessageId ||
        d?.messageId ||
        d?.contentSearchUnitKey ||
        d?.chatgptSearchUnitKey;
      const user = host.matches(
        '[data-user-message-bubble],[data-message-author-role="user"],[data-markdown-text-tone="user-message"]',
      );
      const identity = key ? (user ? 'u:' : 'a:') + key : host;
      if (!seen.has(identity) || host.hasAttribute('data-final-response')) seen.set(identity, host);
    }
    return Array.from(seen.values());
  }
  // A partially counted message retains only a DOM cursor and numeric state.
  // A single huge preformatted block can never monopolize a refresh.
  function advance(host, row, budget) {
    let text = '';
    let node = row.cursor;
    while (node && budget.nodes > 0 && budget.chars > 1 && text.length < 2048) {
      if ((budget.nodes & 63) === 0 && view.performance.now() >= budget.until) break;
      budget.nodes--;
      if (node.nodeType === 3) {
        let size = Math.min(node.length - row.offset, budget.chars, 2048 - text.length);
        if (
          size &&
          row.offset + size < node.length &&
          /[\uD800-\uDBFF]/.test(node.substringData(row.offset + size - 1, 1))
        )
          size--;
        text += node.substringData(row.offset, size);
        budget.chars -= size;
        row.offset += size;
        if (row.offset < node.length) break;
        row.offset = 0;
      } else if (node.nodeType === 1 && !node.matches(exclude)) {
        const css = view.getComputedStyle(node);
        if (
          css.display !== 'none' &&
          css.visibility !== 'hidden' &&
          css.contentVisibility !== 'hidden' &&
          css.opacity !== '0'
        ) {
          if (text && /^(P|LI|TR|TH|TD|PRE|H[1-6]|BR|BLOCKQUOTE)$/.test(node.tagName)) {
            text += '\n';
            budget.chars--;
          }
          if (node.firstChild) {
            node = node.firstChild;
            continue;
          }
        }
      }
      while (node !== host && !node.nextSibling) node = node.parentNode;
      node = node === host ? null : node.nextSibling;
    }
    row.cursor = node;
    if (text.trim()) row.count += counter(text);
  }
  function sample() {
    if (stopped || !counter || doc.hidden) return null;
    watch(mainChat());
    if (!scope) return null;
    invalidate(observer.takeRecords());
    if (!dirty) return result;
    dirty = false;
    index ||= messages();
    const budget = { chars: 8192, nodes: 1200, until: view.performance.now() + 6 };
    let count = 0;
    for (const host of index) {
      let row = cache.get(host);
      if (!row || row.reset) {
        row = { count: 0, cursor: host.firstChild, offset: 0 };
        cache.set(host, row);
      }
      while (
        row.cursor &&
        budget.nodes > 0 &&
        budget.chars > 1 &&
        view.performance.now() < budget.until
      )
        advance(host, row, budget);
      if (row.cursor) dirty = true;
      count += row.count;
    }
    result = count > 0 ? { mode: 'est', count, partial: dirty } : null;
    return result;
  }
  return {
    sample,
    remove() {
      stopped = true;
      watch(null);
    },
  };
}

// The desktop can expose a rounded percentage in the composer's native
// accessibility label even when no local rollout exists. Restrict the lookup
// to the main composer's status icon, never a percentage in the transcript.
function nativeContext(scope) {
  for (const icon of scope.querySelectorAll(
    ':is([data-thread-scroll-footer], [data-composer-surface-variant]) [role=img][aria-label]',
  )) {
    if (
      icon.closest(
        '[data-user-message-bubble],[contenteditable=true],[data-side-chat],[aria-hidden=true],[hidden],[inert]',
      ) ||
      !icon.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    )
      continue;
    const match =
      /^(?:context (?:window )?usage|上下文(?:窗口)?(?:用量|使用情况|使用量|使用率|占用率))\s*[:：]?\s*(\d{1,3})\s*[%％]$/i.exec(
        icon.getAttribute('aria-label').trim(),
      );
    if (match && +match[1] <= 100) return Number(match[1]);
  }
  return null;
}
const threadPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function contextTarget(doc) {
  const shell = doc.querySelector(
    '[data-app-shell-page-surface]:not([hidden],[inert],[aria-hidden=true])',
  );
  if (!shell) return {};
  const main = shell.querySelector('[data-app-shell-main-pane]') || shell;
  const native = nativeContext(main);
  const selected = shell.querySelector(
    '[data-sidebar-navigation-root] :is([aria-current="page"],[aria-current="true"],[data-app-action-sidebar-thread-active="true"]):is([data-sidebar-archive-thread-id],[data-sidebar-archive-chatgpt-id])',
  );
  const row = selected?.dataset.sidebarArchiveThreadId;
  const nodes = main.querySelectorAll(
    '[data-response-update-thread],[data-chatgpt-assistant-response],[data-chatgpt-selection-conversation-id]',
  );
  let current = null;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (
      n.closest(
        '[data-sidebar-navigation-root],[data-side-chat],[data-side-chat-root],[hidden],[inert],[aria-hidden=true],dialog,[role=dialog]',
      )
    )
      continue;
    if (n.getClientRects().length || n.firstElementChild?.getClientRects().length) {
      current = n;
      break;
    }
  }
  // If navigation has already selected another thread but the previous pane
  // is still fading out, never attach the previous reading to the new page.
  const chat = current?.closest(
    '[data-chatgpt-assistant-response],[data-chatgpt-selection-conversation-id]',
  );
  if (
    chat ||
    (!current &&
      (selected?.hasAttribute('data-sidebar-archive-chatgpt-id') ||
        main.querySelector('[data-chatgpt-conversation-selection-target]')))
  ) {
    if (row) return {};
    return { chat: true, native };
  }
  const shown = current?.dataset.responseUpdateThread;
  if ((row && shown && row !== shown) || selected?.hasAttribute('data-sidebar-archive-chatgpt-id'))
    return {};
  const id = shown || row;
  return { native, id: threadPattern.test(id || '') ? id.toLowerCase() : null };
}
export function contextMeter(counter, doc = document) {
  let identity = null,
    generation = 0,
    request = null,
    values = null,
    estimate = null;
  async function identify(id, ticket) {
    if (!globalThis.crypto?.subtle) return;
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
    if (ticket !== generation) return;
    const epoch =
      id[14] === '7' ? Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16) : Date.now();
    const day = Math.floor(epoch / 86400000);
    request = {
      key: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(''),
      day:
        day >= 19000 && day <= Math.floor(Date.now() / 86400000) + 2
          ? day
          : Math.floor(Date.now() / 86400000),
    };
  }
  function sample() {
    const { id, chat, native } = contextTarget(doc);
    if ((id || null) !== identity) {
      identity = id || null;
      generation++;
      request = values = null;
      if (identity) identify(identity, generation).catch(() => {});
    }
    if (!chat && estimate) {
      estimate.remove();
      estimate = null;
    }
    if (identity && request && values?.key === request.key) {
      const { used, limit } = values;
      const percent = Math.round((100 * used) / limit);
      if (native == null || percent === native) return { mode: 'count', used, limit, percent };
    }
    if (native != null) return { mode: 'native', percent: native };
    if (!chat || !counter) return null;
    estimate ||= createChatContext(counter, doc);
    return estimate.sample();
  }
  function feed(input) {
    if (input == null) values = null;
    else if (
      request &&
      input.key === request.key &&
      Number.isSafeInteger(input.used) &&
      Number.isSafeInteger(input.limit) &&
      input.limit > 0 &&
      input.used >= 0 &&
      input.used <= input.limit
    )
      values = { key: input.key, used: input.used, limit: input.limit };
  }
  return {
    sample,
    feed,
    request: () => request,
    remove() {
      generation++;
      identity = request = values = null;
      estimate?.remove();
      estimate = null;
    },
  };
}
