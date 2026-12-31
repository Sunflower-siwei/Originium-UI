'use strict';
const { spawn } = require('node:child_process');
const { StringDecoder } = require('node:string_decoder');
const path = require('node:path');
const fs = require('node:fs');
function inLab(file, root) {
  const rel = path.relative(fs.realpathSync.native(root), fs.realpathSync.native(file));
  if (!rel || path.isAbsolute(rel) || rel.startsWith('..'))
    throw Error('Outside isolated directory.');
}
function isShell(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === 'app:' &&
      u.host === '-' &&
      u.pathname === '/index.html' &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
function launch(spec, onExit = () => {}) {
  const { exe, env, cwd, data, codex, args, root } = spec;
  const base = path.dirname(path.dirname(root));
  if (
    exe !== path.join(base, 'runtime', 'ChatGPT.exe') ||
    env.CODEX_HOME !== codex ||
    env.CODEX_ELECTRON_USER_DATA_PATH !== data ||
    !args.includes('--user-data-dir=' + data)
  )
    throw Error('Refusing unscoped launch.');
  for (const f of [exe, root, data, cwd, codex, env.HOME, env.TMP]) inLab(f, base);
  return openPipe(spec, onExit, true);
}
function launchInstalled(spec, onExit = () => {}) {
  require('./selection.cjs').guard(spec);
  return openPipe(spec, onExit, false);
}
function openPipe({ exe, env, cwd, args }, onExit, lab) {
  const p = spawn(exe, [...args, '--remote-debugging-pipe'], {
    env,
    cwd,
    windowsHide: false,
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
  });
  const pending = new Map(),
    sessions = new Map(),
    read = new StringDecoder('utf8');
  let n = 0,
    buffer = '',
    done = false;
  const fail = () => {
    for (const h of pending.values()) h.reject(Error('pipe closed'));
    pending.clear();
  };
  p.once('error', () => {
    done = true;
    fail();
  });
  if (!p.pid || !p.stdio?.[3] || !p.stdio?.[4]) throw Error('Child not started');
  p.once('exit', (code, signal) => {
    done = true;
    fail();
    onExit(code, signal);
  });
  p.stdio[3].on('error', fail);
  p.stdio[4].on('error', fail);
  p.stdio[4].on('data', (d) => {
    buffer += read.write(d);
    while (buffer.includes('\0')) {
      const k = buffer.indexOf('\0'),
        msg = JSON.parse(buffer.slice(0, k));
      buffer = buffer.slice(k + 1);
      const h = pending.get(msg.id);
      if (!h) continue;
      pending.delete(msg.id);
      if (msg.error) h.reject(Error(h.method + ': ' + msg.error.code));
      else h.resolve(msg.result);
    }
  });
  function send(method, params = {}, sessionId) {
    if (done || p.stdio[3].destroyed || !p.stdio[3].writable)
      return Promise.reject(Error('pipe unavailable'));
    const id = ++n;
    return new Promise((yes, no) => {
      const tm = setTimeout(() => {
        pending.delete(id);
        no(Error(method + ' timed out'));
      }, 6400);
      pending.set(id, {
        method,
        resolve: (x) => {
          clearTimeout(tm);
          yes(x);
        },
        reject: (x) => {
          clearTimeout(tm);
          no(x);
        },
      });
      p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  async function targets() {
    const list = (await send('Target.getTargets')).targetInfos
      .filter((t) => t.type === 'page' && isShell(t.url))
      .map((t) => t.targetId);
    for (const id of sessions.keys()) if (!list.includes(id)) sessions.delete(id);
    return list;
  }
  async function isolated(id, source) {
    if (!sessions.has(id)) {
      if (!(await targets()).includes(id)) throw Error('Not an app shell.');
      const { sessionId } = await send('Target.attachToTarget', { targetId: id, flatten: true });
      sessions.set(id, sessionId);
    }
    const sid = sessions.get(id);
    const frame = (await send('Page.getFrameTree', {}, sid)).frameTree.frame;
    if (!isShell(frame.url)) throw Error('Document changed.');
    const { executionContextId } = await send(
      'Page.createIsolatedWorld',
      { frameId: frame.id, worldName: lab ? 'OriginiumLab' : 'OriginiumDesktop' },
      sid,
    );
    const expr =
      '(location.protocol==="app:" && location.host==="-" && location.pathname==="/index.html") ? (' +
      source +
      ') : null';
    const out = await send(
      'Runtime.evaluate',
      { contextId: executionContextId, expression: expr, returnByValue: true, awaitPromise: true },
      sid,
    );
    if (out.exceptionDetails)
      throw Error(
        'Layer: ' +
          (out.exceptionDetails.exception?.className || 'error') +
          ' at ' +
          (out.exceptionDetails.lineNumber + 1) +
          ',' +
          out.exceptionDetails.columnNumber,
      );
    return out.result.value;
  }
  function close() {
    if (!lab || done) return;
    send('Browser.close').catch(() => {});
    setTimeout(() => {
      if (!done && p.exitCode === null && !p.killed) p.kill();
    }, 8000).unref();
  }
  async function detach() {
    for (const sessionId of sessions.values()) {
      try {
        await send('Target.detachFromTarget', { sessionId });
      } catch {}
    }
    sessions.clear();
  }
  function disconnect() {
    p.stdio[3]?.end();
    p.stdio[4]?.destroy();
    p.unref();
    fail();
  }
  return {
    targets,
    isolated,
    ...(lab ? { close } : { detach, disconnect }),
    pid: p.pid,
    get done() {
      return done;
    },
  };
}
module.exports = { launch, launchInstalled, isShell, inLab };
