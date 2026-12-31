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
