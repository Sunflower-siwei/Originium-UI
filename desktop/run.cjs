'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const { launch } = require('./pipe.cjs'),
  { make } = require('./profile.cjs');
const { assemble, startupSource } = require('./bundle.cjs'),
  { vocab, prepare } = require('./prepare.cjs');
const { newOutputs } = require('./observed.cjs'),
  { readLimits } = require('./quota.cjs');
const root = path.resolve(__dirname, '..'),
  home = path.join(root, '.lab-private');
const flags = new Set(process.argv.slice(2));
// This runs only in the private LAB child. Read the three motion choices
// needed for the loader, leaving the rest of the profile in the renderer.
function labStartup() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem('originium-lab.v1'));
  } catch {}
  const look = ['original', 'ri', 'rl', 'ef'].includes(saved?.look) ? saved.look : 'original';
  return {
    look,
    allowStartupMotion: saved?.allowStartupMotion === true,
    choices: { [look]: { startup: saved?.choices?.[look]?.startup !== false } },
  };
}
async function run() {
  if (!flags.has('--offline')) {
    try {
      await vocab(path.join(root, 'local-art'));
    } catch (e) {
      console.warn('Token speed unavailable until the o200k vocabulary is installed.', e.message);
    }
  }
  const code = assemble();
  if (flags.has('--check')) {
    console.log(
      'Bundle',
      code.revision,
      'local assets',
      code.art,
      'startup marks',
      code.marks,
      'wordmark',
      code.wordmark,
      'o200k',
      code.hasTokenizer,
    );
    return;
  }
  await prepare(process.env.ORIGINIUM_SOURCE, home);
  const spec = make('lab', home, { fullMotion: flags.has('--full-motion') });
  if (flags.has('--probe')) {
    const { probe } = require('./stream-probe.cjs');
    console.log('Starting one text-only, ephemeral online probe. Uses account allowance.');
    const data = await probe(
      spec,
      fs.readFileSync(path.join(root, 'local-art', 'o200k_base.tiktoken')),
      (x) => {
        if (x.rpc) console.log(x.rpc.mode, Number(x.rpc.rate).toFixed(1), 'tok/s');
      },
    );
    console.log(
      data.stats.deltas,
      'deltas,',
      data.stats.liveSamples,
      'live samples, native average:',
      data.stats.native,
    );
    return;
  }
  return serve(spec, code);
}
function serve(spec, code, opts = {}) {
  const badge = fs
    .readFileSync(path.join(root, 'src/lab-badge.js'), 'utf8')
    .trim()
    .replace(/;$/, '');
  const app = launch(spec, (code, signal) => {
    if (!closing && !ever)
      console.warn('Early exit from the private copy.', code || signal || 'No open window');
    console.log('Isolated window closed.');
    if (!opts.testing) process.exit(closing || ever ? 0 : 1);
  });
  const outputs = newOutputs(spec);
  let closing = false,
    ever = false,
    started = Date.now(),
    lastShell = started,
    refresh = 0,
    quota = null,
    pending = false,
    failed = false;
  let timer;
  let booted = false;
  const bootSkipped = new Set();
  const end = () => {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    app.close();
  };
  process.once('SIGINT', end);
  process.once('SIGTERM', end);
  if (process.stdin.isTTY) {
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (v) => {
      if (v.trim().toLowerCase() === 'q') end();
    });
  }
  function pollQuota() {
    if (pending || Date.now() < refresh) return;
    pending = true;
    readLimits(spec)
      .then((v) => {
        if (v && (!quota || v.at >= quota.at)) quota = v;
        refresh = Date.now() + (v ? 180000 : 60000);
      })
      .catch(() => {
        refresh = Date.now() + 60000;
      })
      .finally(() => {
        pending = false;
      });
  }
  async function step() {
    if (app.done || closing) return;
    try {
      const ids = await app.targets();
      if (ids.length) lastShell = Date.now();
      if (Date.now() - lastShell > (ever ? 45000 : 90000)) {
        console.warn('No lab shell. A second launch cannot attach to an existing client.');
        end();
        return;
      }
      let needed = false;
      for (const id of ids) {
        if (!ever && !booted && !bootSkipped.has(id) && Date.now() - started < 15000) {
          const prefs = await app.isolated(id, '(' + labStartup.toString() + ')()');
          const src = prefs && startupSource(prefs);
          const result = src ? await app.isolated(id, src) : 'skip';
          if (result === true) booted = true;
          else if (result === 'skip') bootSkipped.add(id);
        }
        const check = await app.isolated(id, badge);
        if (!check?.lab || !check.shell) {
          if (check?.lab) {
            quota = null;
            refresh = 0;
          }
          continue;
        }
        if (!(await app.isolated(id, '!!globalThis.originium'))) {
          const ok = await app.isolated(id, code.init);
          if (!ok?.attached) continue;
          ever = true;
          console.log('Originium loaded in the isolated desktop. Settings > Appearance.');
        }
        const flags = await app.isolated(
          id,
          '(()=>{const x=globalThis.originium.picker;return {custom:x.look!=="original",usage:x.options.usage,speed:x.options.speed,context:x.options.context?globalThis.originium.hud.contextRequest():null}})()',
        );
        if (!flags?.custom) continue;
        if (flags.usage) {
          needed = true;
          pollQuota();
        }
        const observed =
          flags.usage || flags.speed || flags.context
            ? outputs(flags.context, !!(flags.usage || flags.speed))
            : {};
        if (flags.usage && observed.quota && (!quota || observed.quota.at >= quota.at))
          quota = observed.quota;
        const data = {
          clear: !flags.usage || !quota,
          quota: flags.usage ? quota : null,
          messages: flags.speed ? observed.messages : [],
          context: observed.context ?? null,
        };
        await app.isolated(id, 'globalThis.originium.hud.feed(' + JSON.stringify(data) + ')');
      }
      if (!needed && quota && Date.now() - quota.at > 600000) quota = null;
      failed = false;
    } catch {
      if (!failed && !closing && !app.done) console.warn('Desktop not ready, retrying locally.');
      failed = true;
    }
    const fast = !booted && !bootSkipped.size && Date.now() - started < 6000;
    if (!app.done && !closing) timer = setTimeout(step, ever ? 950 : fast ? 12 : 105);
  }
  console.log('LAB / ISOLATED. Type Q then Enter here to end this copy.');
  step();
  return { end, app };
}
if (require.main === module)
  run().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = { serve };
