'use strict';
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const path = require('node:path');
const { inLab } = require('./pipe.cjs');
function cleanWindow(raw) {
  if (!raw) return null;
  const usedPercent = raw.usedPercent ?? raw.used_percent,
    windowDurationMins = raw.windowDurationMins ?? raw.window_minutes;
  const reset = raw.resetsAt ?? raw.resets_at;
  if (
    !Number.isFinite(usedPercent) ||
    !Number.isFinite(windowDurationMins) ||
    windowDurationMins <= 0 ||
    usedPercent < 0 ||
    usedPercent > 100
  )
    return null;
  return {
    usedPercent,
    windowDurationMins,
    resetsAt: Number.isSafeInteger(reset) && reset > 0 ? reset : null,
  };
}
function quotaOf(obj, at = Date.now(), source = 'account') {
  const r = obj?.rateLimitsByLimitId?.codex ?? obj?.rateLimits;
  if (!r || (r.limitId ?? r.limit_id ?? 'codex') !== 'codex') return null;
  const primary = cleanWindow(r.primary),
    secondary = cleanWindow(r.secondary);
  return primary || secondary ? { at, source, primary, secondary } : null;
}
// One read via the bundled CLI's supported app-server protocol, in the copy's
// profile. Never query account/read, login, the browser or credential files.
async function readLimits(spec) {
  const { codex, env, cwd, root } = spec,
    base = path.dirname(path.dirname(root));
  if (
    env.CODEX_HOME !== codex ||
    env.CODEX_CLI_PATH !== path.resolve(base, 'runtime/resources/codex.exe')
  )
    throw Error('Wrong home');
  for (const f of [codex, cwd, env.CODEX_CLI_PATH]) inLab(f, base);
  return query(env.CODEX_CLI_PATH, cwd, env, 'originium_lab');
}
async function readInstalledLimits(spec) {
  const { guard, cli } = require('./selection.cjs');
  guard(spec);
  const env = { ...spec.env, CODEX_HOME: spec.codex };
  return query(cli, require('node:os').tmpdir(), env, 'originium_ui');
}
function query(cli, cwd, env, name) {
  return new Promise((resolve, reject) => {
    let ended = false,
      initialized = false;
    const p = spawn(cli, ['app-server', '--listen', 'stdio://'], {
      cwd,
      env,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const send = (packet) => p.stdin.write(JSON.stringify(packet) + '\n');
    const lines = createInterface({ input: p.stdout });
    const finish = (value, why) => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      lines.close();
      p.stdin.end();
      setTimeout(() => {
        if (p.exitCode === null && !p.killed) p.kill();
      }, 2500).unref();
      if (why) reject(Error(why));
      else resolve(value);
    };
    const timer = setTimeout(() => finish(null, 'Read timed out'), 20000);
    p.on('error', () => finish(null, 'Launch failed'));
    p.stdin.on('error', () => finish(null, 'Input closed'));
    p.on('exit', () => finish(null, 'Server ended'));
    lines.on('line', (line) => {
      if (ended || line.length > 4e6) return;
      let m;
      try {
        m = JSON.parse(line);
      } catch {
        return;
      }
      if (m.method || ![1, 2].includes(m.id)) return;
      if (m.error) return finish(null, 'RPC error ' + Number(m.error.code));
      if (m.id === 1 && !initialized) {
        initialized = true;
        send({ method: 'initialized', params: {} });
        send({ id: 2, method: 'account/rateLimits/read', params: {} });
      } else if (m.id === 2 && initialized) finish(quotaOf(m.result));
    });
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name, version: '0.4.5.1', title: 'Originium UI' } },
    });
  });
}
module.exports = { readLimits, readInstalledLimits, cleanWindow, quotaOf };
