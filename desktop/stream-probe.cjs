'use strict';
// Explicit opt-in integration test. It opens one ephemeral conversation in an
// empty test directory and keeps the response only in process memory.
const { spawn } = require('node:child_process'),
  { createInterface } = require('node:readline');
const fs = require('node:fs'),
  path = require('node:path');
const { inLab } = require('./pipe.cjs'),
  { quotaOf } = require('./quota.cjs');
async function probe(spec, vocab, report = () => {}) {
  const { tokenizer, HybridMeter, RATE_PERIOD_MS } = await import('../src/meter.mjs');
  const { digest } = require('./bundle.cjs');
  if (require('node:crypto').createHash('sha256').update(vocab).digest('hex') !== digest)
    throw Error('Missing vocabulary');
  const count = tokenizer(vocab.toString('utf8')),
    meter = new HybridMeter(count);
  const { codex, root, cwd, env } = spec,
    base = path.dirname(path.dirname(root));
  if (
    env.CODEX_HOME !== codex ||
    env.CODEX_CLI_PATH !== path.resolve(base, 'runtime/resources/codex.exe')
  )
    throw Error('Refused unscoped probe');
  for (const f of [cwd, env.CODEX_CLI_PATH, codex]) inLab(f, base);
  if (fs.readdirSync(cwd).some((n) => n !== '.git')) throw Error('Use a fresh empty test project');
  return new Promise((resolve, reject) => {
    const p = spawn(env.CODEX_CLI_PATH, ['app-server', '--listen', 'stdio://'], {
      env,
      cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const reader = createInterface({ input: p.stdout });
    let ended = false,
      threadId,
      active = null,
      key = null,
      start = 0,
      n = 0,
      buf = '',
      last = null;
    const samples = [],
      stats = { deltas: 0, liveSamples: 0, native: false, quota: false };
    const timer = setInterval(() => {
      const now = performance.now();
      if (!active || !buf) return;
      const v = meter.tick(key, buf, now);
      if (v.mode === 'est') {
        stats.liveSamples++;
        samples.push({ tick: Math.round(now), rate: Math.round(v.rate * 10) / 10, count: v.count });
        report({ rpc: v });
      }
    }, RATE_PERIOD_MS);
    const finish = (err) => {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      clearTimeout(safety);
      reader.close();
      p.stdin.end();
      setTimeout(() => {
        if (p.exitCode === null && !p.killed) p.kill();
      }, 2500).unref();
      buf = '';
      if (err) return reject(Error(err));
      resolve({ stats, samples, final: last });
    };
    const safety = setTimeout(() => finish('Test timeout'), 120000);
    p.on('error', () => finish('Unable to start test'));
    p.on('exit', () => finish('App Server stopped'));
    p.stdin.on('error', () => finish('Input closed'));
    function send(obj) {
      if (!ended) p.stdin.write(JSON.stringify(obj) + '\n');
    }
    reader.on('line', (line) => {
      if (ended || line.length > 5e6) return;
      let r;
      try {
        r = JSON.parse(line);
      } catch {
        return;
      }
      if (!r.method && r.error)
        return finish('RPC ' + r.id + ' failed, code ' + Number(r.error.code));
      if (!r.method && r.id === 1) {
        send({ method: 'initialized', params: {} });
        send({
          id: 2,
          method: 'thread/start',
          params: {
            ephemeral: true,
            cwd,
            sandbox: 'read-only',
            approvalPolicy: 'never',
            developerInstructions:
              'Answer only with text. Do not use any tools, files, web search or commands.',
          },
        });
      }
      if (!r.method && r.id === 2) {
        threadId = r.result?.thread?.id;
        if (!threadId) return finish('No thread created');
        send({
          id: 3,
          method: 'turn/start',
          params: {
            threadId,
            input: [
              {
                type: 'text',
                text: 'Write the numbers from 001 through 180 in order, three digits each, separated by a space. Do not add explanations or use tools.',
              },
            ],
            effort: 'low',
          },
        });
      }
      if (r.method && r.id != null) {
        send({ id: r.id, error: { code: -32601, message: 'Unavailable in text-only test' } });
        return;
      }
      const s = r.params;
      if (!s || !r.method) return;
      if (r.method === 'account/rateLimits/updated') {
        const q = quotaOf(s);
        if (q) {
          stats.quota = true;
          report({ quota: q });
        }
        return;
      }
      if (!threadId || s.threadId !== threadId) return;
      if (r.method === 'item/started' && s.item?.type === 'agentMessage') {
        active = s.item.id;
        key = [threadId, s.turnId, active].join('/');
        start = s.startedAtMs;
        buf = '';
        n = 0;
        meter.begin(key);
      }
      if (
        r.method === 'item/agentMessage/delta' &&
        active === s.itemId &&
        typeof s.delta === 'string'
      ) {
        if (key !== [threadId, s.turnId, s.itemId].join('/')) return;
        if (!buf) meter.firstText(key, performance.now());
        buf += s.delta;
        n++;
        stats.deltas++;
      }
      if (
        r.method === 'item/completed' &&
        s.item?.type === 'agentMessage' &&
        s.item.id === active
      ) {
        if (key !== [threadId, s.turnId, active].join('/')) return;
        const v = meter.end({ key, start, end: s.completedAtMs, tokens: s.contentTokenCount });
        stats.native = v.mode === 'avg';
        stats.visibleCount = count(buf);
        stats.itemDeltas = n;
        last = {
          mode: v.mode,
          duration: v.duration || 0,
          count: v.count,
          rate: v.rate == null ? null : Math.round(10 * v.rate) / 10,
        };
        report({ rpc: last });
        active = null;
        buf = '';
      }
      if (r.method === 'turn/completed')
        finish(s.turn?.status === 'completed' && last ? '' : 'Turn did not complete');
    });
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'originium_stream_probe', version: '0.2.0' } },
    });
  });
}
module.exports = { probe };
