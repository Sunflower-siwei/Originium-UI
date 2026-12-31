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
  const readers = new Map(),
    messages = new Map();
  let quota = null,
    initialized = false;
  function accept(r) {
    if (r.quota?.at >= since && (!quota || r.quota.at >= quota.at)) quota = r.quota;
    if (r.message?.end >= since) messages.set(r.message.key, r.message);
  }
  function poll() {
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
    return { quota, messages: [...messages.values()].slice(-10) };
  }
  return poll;
}
module.exports = { observedLine, tail, newOutputs, installedOutputs };
