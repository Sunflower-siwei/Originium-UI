'use strict';
const path = require('node:path'),
  fs = require('node:fs'),
  cp = require('node:child_process');
const sel = require('./selection.cjs'),
  { launchInstalled: launch } = require('./pipe.cjs'),
  { verify } = require('./prepare.cjs'),
  { assemble } = require('./bundle.cjs'),
  { serve } = require('./controller.cjs'),
  { stateAt } = require('./state.cjs');
const base = path.resolve(__dirname, '..');
async function check(spec, store, build = sel.build) {
  if (!store.alive() || build !== sel.build) throw Error('Not supported');
  sel.guard(spec);
  if (
    !fs.lstatSync(spec.exe).isSymbolicLink() ||
    fs.readlinkSync(spec.exe).toLowerCase() !== sel.official.toLowerCase()
  )
    throw Error('Unexpected execution alias');
  await verify(sel.app);
  const b = assemble(undefined, {
    preferences: JSON.parse(store.load()),
    allowStartupMotion: true,
  });
  // No third-party artwork is required in a source checkout.
  if (!b.hasTokenizer) throw Error('Missing o200k_base vocabulary');
  if (!store.alive()) throw Error('Uninstalled');
  return true;
}
function identity(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  const r = cp.spawnSync(path.join(base, 'Originium.exe'), ['--identity', String(pid)], {
    windowsHide: true,
    stdio: 'ignore',
    timeout: 12500,
  });
  return r.status === 0;
}
// Keep Explorer integration optional and short-lived. The helper verifies
// package, profile, parent, launch arguments and shortcut ownership itself.
// All it can change is our verified child's window-level grouping property.
function windowGroup(app) {
  let pending,
    again = false,
    finished = false;
  function run(action) {
    return new Promise((resolve) => {
      try {
        const child = cp.spawn(path.join(base, 'Originium.exe'), [action, String(app.pid)], {
          stdio: 'ignore',
          windowsHide: true,
          timeout: 16500,
        });
        child.once('error', () => resolve(false));
        child.once('exit', (code) => resolve(code === 0));
      } catch {
        resolve(false);
      }
    });
  }
  function attach() {
    if (finished || app.done) return;
    if (pending) {
      again = true;
      return;
    }
    pending = run('--attach-group').then(() => {
      pending = undefined;
      if (again) {
        again = false;
        attach();
      }
    });
  }
  async function detach() {
    finished = true;
    await pending;
    if (!app.done) await run('--detach-group');
  }
  return { attach, detach };
}
async function start(spec, store, notify, opts = {}) {
  await check(spec, store, opts.build);
  if (!store.alive()) return notify('CANCEL');
  let verified = false;
  const app = launch(spec, () => {
    if (verified) store.note('closed');
    opts.closed?.();
  });
  notify('STARTED');
  if (!identity(app.pid)) {
    store.note('unverified-package');
    app.disconnect();
    return;
  }
  verified = true;
  const group = windowGroup(app);
  group.attach();
  const control = serve(app, spec, store, {
    report: opts.report,
    window: group.attach,
    end: async (reason) => {
      await group.detach();
      if (!opts.end) app.disconnect();
      else opts.end(reason, app);
    },
  });
  return { control, app };
}
async function main() {
  const installed = path.join(process.env.LOCALAPPDATA, 'OriginiumUI');
  if (base.toLowerCase() !== installed.toLowerCase()) throw Error('Not installed');
  const spec = sel.current(),
    store = stateAt(base);
  if (process.argv.length !== 3) throw Error('Invalid invocation');
  if (process.argv[2] === '--audit') {
    await check(spec, store);
    return;
  }
  if (process.argv[2] !== '--launch') throw Error('Invalid option');
  await start(spec, store, (v) => process.stdout.write(v + '\n'));
}
if (require.main === module)
  main().catch(() => {
    try {
      stateAt(base).note('stock-fallback');
    } catch {}
    process.stdout.write('STOCK\n');
    process.exitCode = 2;
  });
module.exports = { start, check, identity };
