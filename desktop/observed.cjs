'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { quotaOf } = require('./quota.cjs');
const { inLab } = require('./pipe.cjs');
const id = (v) => typeof v === 'string' && v.length > 0 && v.length <= 192;
function observedLine(line) {
  if (!line.includes('"type":"event_msg"')) return;
  if (!line.includes('"type":"token_count"') && !line.includes('"type":"item_completed"')) return;
  let e;
  try {
    e = JSON.parse(line);
  } catch {
    return;
  }
  if (e.type !== 'event_msg' || !e.payload) return;
  const p = e.payload,
    at = Date.parse(e.timestamp);
  if (!Number.isFinite(at)) return;
  if (p.type === 'token_count' && p.rate_limits) {
    const quota = quotaOf({ rateLimits: p.rate_limits }, at, 'session');
    if (quota) return { quota };
  }
  if (p.type !== 'item_completed' || p.item?.type !== 'AgentMessage') return;
  const { content_token_count: tokens, started_at_ms: start, completed_at_ms: end } = p;
  if (
    ![tokens, start, end].every(Number.isSafeInteger) ||
    tokens <= 0 ||
    start <= 0 ||
    end <= start ||
    end - start > 24 * 3600e3
  )
    return;
  const ids = [p.thread_id, p.turn_id, p.item.id];
  if (!ids.every(id)) return;
  return {
    message: {
      key: crypto.createHash('sha256').update(ids.join('/')).digest('hex'),
      tokens,
      start,
      end,
    },
  };
}
function fileTag(stat) {
  return stat.dev + '/' + stat.ino + '/' + stat.birthtimeMs;
}
function tail(file, accept, existing = null) {
  let pos = existing?.size || 0,
    tag = existing ? fileTag(existing) : null,
    rest = Buffer.alloc(0),
    skipping = false;
  return function poll() {
    let fd;
    try {
      if (!fs.lstatSync(file).isFile()) return;
      fd = fs.openSync(file, 'r');
      const stat = fs.fstatSync(fd),
        key = fileTag(stat);
      if (!stat.isFile() || stat.nlink !== 1) return;
      if (stat.size < pos || key !== tag) {
        pos = Math.max(0, stat.size - 2 * 1024 * 1024);
        tag = key;
        rest = Buffer.alloc(0);
        skipping = pos > 0;
      }
      const goal = Math.min(stat.size, pos + 4194304);
      while (pos < goal) {
        const chunk = Buffer.allocUnsafe(Math.min(131072, goal - pos)),
          n = fs.readSync(fd, chunk, 0, chunk.length, pos);
        if (!n) break;
        pos += n;
        const block = Buffer.concat([rest, chunk.subarray(0, n)]);
        let from = 0,
          k;
        while ((k = block.indexOf(10, from)) >= 0) {
          if (!skipping && k - from < 2 * 1024 * 1024) {
            const head = block.subarray(from, Math.min(k, from + 650)).toString('utf8');
            if (
              head.includes('"type":"event_msg"') &&
              (head.includes('"type":"token_count"') || head.includes('"type":"item_completed"'))
            ) {
              const record = observedLine(block.subarray(from, k).toString('utf8'));
              if (record) accept(record);
            }
          }
          from = k + 1;
          skipping = false;
        }
        if (block.length - from > 2 * 1024 * 1024) skipping = true;
        rest = skipping ? Buffer.alloc(0) : Buffer.from(block.subarray(from));
      }
      return pos;
    } catch {
    } finally {
      if (fd != null) fs.closeSync(fd);
    }
  };
}
// A token_count event has no thread ID. Match the visible thread against the
// rollout basename before opening it. The renderer supplies a digest and a
// numeric day hint, never a filesystem path. No chat text is returned.
const contextDayMs = 86400000;
function contextLine(line) {
  if (!/^\{"timestamp":/.test(line)) return;
  const head = line.slice(0, 192);
  if (head.includes('"type":"compacted"')) return null;
  if (!head.includes('"type":"event_msg"')) return;
  if (!/"type":"(?:token_count|context_compacted|thread_rolled_back)"/.test(head)) return;
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    return;
  }
  if (event.type !== 'event_msg') return;
  const p = event.payload;
  if (p?.type === 'context_compacted' || p?.type === 'thread_rolled_back') return null;
  if (p?.type !== 'token_count' || !p.info) return;
  // Match the desktop indicator. Total usage is cumulative over many requests.
  const used = p.info.last_token_usage?.total_tokens;
  const limit = p.info.model_context_window;
  if (!Number.isSafeInteger(used) || used < 0 || !Number.isSafeInteger(limit) || limit <= 0)
    return null;
  return { used: Math.min(used, limit), limit };
}
function readContextTail(fd, size) {
  // Read backwards in short blocks. Discard an unfinished record at EOF and
  // skip large message lines without converting them to strings.
  const first = Math.max(0, size - 2097152);
  let end = size,
    right = null;
  while (end > first) {
    const pos = Math.max(first, end - 65536);
    const chunk = Buffer.allocUnsafe(end - pos);
    if (fs.readSync(fd, chunk, 0, chunk.length, pos) !== chunk.length) return null;
    for (let i = chunk.length - 1; i >= 0; i--) {
      if (chunk[i] !== 10 && (pos !== 0 || i !== 0)) continue;
      const from = pos + i + (chunk[i] === 10 ? 1 : 0);
      const len = right == null ? 0 : right - from;
      right = pos + i;
      if (len <= 0) continue;
      // A large compaction record can include an entire replacement history.
      // Treat its envelope as a reset without decoding that history.
      if (len > 65536) {
        const head = Buffer.allocUnsafe(192);
        if (fs.readSync(fd, head, 0, head.length, from) !== head.length) return null;
        if (
          /^\{"timestamp":"[^"]+","type":"(?:compacted"|event_msg","payload":\{"type":"(?:context_compacted|thread_rolled_back)")/.test(
            head.toString('utf8'),
          )
        )
          return null;
        continue;
      }
      const start = from - pos;
      const prefix = chunk.subarray(start, Math.min(chunk.length, start + 192));
      if (
        prefix.length >= 192 &&
        !prefix.includes('"type":"event_msg"') &&
        !prefix.includes('"type":"compacted"')
      )
        continue;
      const line =
        start + len <= chunk.length ? chunk.subarray(start, start + len) : Buffer.allocUnsafe(len);
      if (start + len > chunk.length && fs.readSync(fd, line, 0, len, from) !== len) return null;
      const value = contextLine(line.toString('utf8'));
      if (value !== undefined) return value;
    }
    end = pos;
  }
  return null;
}
function contextReader(codex) {
  const cache = new Map();
  function locate(key, day) {
    const today = Math.floor(Date.now() / contextDayMs);
    const days = new Set([day, day - 1, day + 1, today, today - 1, today + 1]);
    for (const candidate of days) {
      const date = new Date(candidate * contextDayMs).toISOString().slice(0, 10);
      const dir = path.join(codex, 'sessions', ...date.split('-'));
      if (!fs.existsSync(dir)) continue;
      inLab(dir, codex);
      if (!fs.lstatSync(dir).isDirectory()) continue;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const m =
          /^rollout-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.jsonl$/i.exec(
            entry.name,
          );
        if (m && crypto.createHash('sha256').update(m[1].toLowerCase()).digest('hex') === key)
          return path.join(dir, entry.name);
      }
    }
    return null;
  }
  return function context(request) {
    const { key, day } = request || {};
    if (
      typeof key !== 'string' ||
      !/^[a-f0-9]{64}$/.test(key) ||
      !Number.isInteger(day) ||
      day < 19000 ||
      day > Math.floor(Date.now() / contextDayMs) + 2
    )
      return null;
    let fd;
    try {
      let record = cache.get(key);
      if (!record || (!record.file && Date.now() >= record.retry)) {
        if (cache.size >= 8) cache.delete(cache.keys().next().value);
        record = { file: locate(key, day), retry: Date.now() + 4000 };
        cache.set(key, record);
      }
      if (!record.file) return null;
      inLab(record.file, codex);
      if (!fs.lstatSync(record.file).isFile()) return null;
      fd = fs.openSync(record.file, 'r');
      const st = fs.fstatSync(fd);
      if (!st.isFile() || st.nlink !== 1) return null;
      const tag = fileTag(st) + '/' + st.size + '/' + st.mtimeMs;
      if (record.tag !== tag) {
        const next = readContextTail(fd, st.size);
        record.value = next ? { key, ...next } : null;
        record.tag = tag;
      }
      return record.value;
    } catch {
      cache.delete(key);
      return null;
    } finally {
      if (fd != null) fs.closeSync(fd);
    }
  };
}
// Only newly active rollout files in this profile. Ignore symlinks,
// incomplete records, previous sessions and auxiliary subagent directories.
function newOutputs(spec, since = Date.now()) {
  if (spec.codex !== path.join(spec.root, 'codex')) throw Error('Unexpected profile');
  return observe(spec, since);
}
function installedOutputs(spec, since = Date.now()) {
  require('./selection.cjs').guard(spec);
  return observe(spec, since);
}
function observe(spec, since) {
  const base = path.join(spec.codex, 'sessions');
  inLab(spec.codex, spec.root);
  const context = contextReader(spec.codex);
  const readers = new Map(),
    messages = new Map();
  let quota = null,
    initialized = false;
  function accept(r) {
    if (r.quota?.at >= since && (!quota || r.quota.at >= quota.at)) quota = r.quota;
    if (r.message?.end >= since) messages.set(r.message.key, r.message);
  }
  function poll(request, events = true) {
    const currentContext = request ? context(request) : null;
    if (!events) return { context: currentContext };
    const dates = new Set();
    for (const delta of [-86400000, 0, 86400000]) {
      const d = new Date(Date.now() + delta);
      dates.add(
        [
          d.getFullYear(),
          String(d.getMonth() + 1).padStart(2, '0'),
          String(d.getDate()).padStart(2, '0'),
        ].join('/'),
      );
    }
    const keep = new Set();
    for (const day of dates) {
      const dir = path.join(base, day);
      try {
        inLab(dir, spec.codex);
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (!entry.isFile() || !/^rollout-[\w.-]+\.jsonl$/.test(entry.name)) continue;
          const file = path.join(dir, entry.name);
          const stat = fs.lstatSync(file);
          if (!stat.isFile() || stat.nlink !== 1) continue;
          keep.add(file);
          if (!readers.has(file)) {
            const existing = !initialized || stat.birthtimeMs < since ? stat : null;
            readers.set(file, {
              size: existing?.size ?? -1,
              key: fileTag(stat),
              read: tail(file, accept, existing),
            });
          }
          const item = readers.get(file);
          if (item.size === stat.size && item.key === fileTag(stat)) continue;
          item.size = item.read() ?? -1;
          item.key = fileTag(stat);
        }
      } catch {}
    }
    initialized = true;
    for (const file of readers.keys()) if (!keep.has(file)) readers.delete(file);
    for (const [key, r] of messages) if (Date.now() - r.end > 90000) messages.delete(key);
    return { quota, messages: [...messages.values()].slice(-10), context: currentContext };
  }
  return poll;
}
module.exports = { contextLine, contextReader, observedLine, tail, newOutputs, installedOutputs };
