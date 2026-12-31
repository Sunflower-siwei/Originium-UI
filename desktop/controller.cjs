'use strict';
const { installedOutputs: newOutputs } = require('./observed.cjs'),
  { readInstalledLimits: readLimits } = require('./quota.cjs'),
  { assemble, startupSource } = require('./bundle.cjs'),
  { normalize } = require('./state.cjs');
const shell =
  '!!document.querySelector("[data-app-shell-page-surface]")&&!!document.querySelector("[data-sidebar-navigation-root]")';
function viewSnapshot(verify) {
  return (
    '(()=>{const o=globalThis.originium;if(!o)return null;o.pulse();const x=o.picker;return {' +
    (verify ? 'check:o.hud.readout?.()??null,' : '') +
    'disabled:o.disabled(),prefs:o.preferences(),look:x.look,usage:x.options.usage,speed:x.options.speed,context:x.options.context?o.hud.contextRequest?.():null}})()'
  );
}
const snapshot = viewSnapshot(false);
const retireEarly =
  '(()=>{globalThis.__oiEarly?.stop();delete globalThis.__oiEarly;document.getElementById("originium-boot")?.remove();document.getElementById("originium-boot-style")?.remove();return true})()';
const dispose =
  '(()=>{try{globalThis.originium?.remove()}finally{for(const id of ["originium-picker","originium-startup","originium-meter","originium-ambient","originium-ui"])document.getElementById(id)?.remove();const s=document.documentElement;delete s.dataset.originium;delete s.dataset.oiEmblem;delete s.dataset.oiGlass;delete s.dataset.oiWall;s.style.removeProperty("--oi-opacity");s.style.removeProperty("--oi-logo-opacity");delete globalThis.originium}return true})()';
function serve(app, spec, store, events = {}) {
  let poll,
    newest = store.load(),
    bundle,
    lastBundle,
    attached = false,
    stopped = false,
    timer,
    failures = 0,
    quota = null,
    fetching = false,
    refresh = 0,
    expires = Date.now() + 65000,
    generation = 0;
  const mounted = new Map();
  const born = Date.now();
  const boot = startupSource(JSON.parse(newest));
  const skipped = new Set();
  const observed = new Set();
  let first = null;
  const review = store.speedCheck?.(app.pid);
  const checkedSnapshot = viewSnapshot(true);
  function report(code) {
    store.note(code);
    events.report?.(code);
  }
  function forget() {
    quota = null;
    refresh = 0;
    generation++;
    poll = undefined;
  }
  function fetch() {
    if (fetching || Date.now() < refresh) return;
    fetching = true;
    const pending = generation;
    readLimits(spec)
      .then((v) => {
        if (stopped || pending !== generation) return;
        if (v && (!quota || v.at >= quota.at)) quota = v;
        refresh = Date.now() + (v ? 180000 : 60000);
      })
      .catch(() => {
        refresh = Date.now() + 60000;
      })
      .finally(() => (fetching = false));
  }
  async function remove(id) {
    if (first === id) {
      try {
        await app.isolated(id, retireEarly);
      } catch {}
    }
    try {
      await app.isolated(id, dispose);
    } catch {}
    mounted.delete(id);
  }
  async function stop(reason) {
    if (stopped) return;
    stopped = true;
    review?.stop();
    clearTimeout(timer);
    forget();
    const cleanup = new Set(mounted.keys());
    if (first) cleanup.add(first);
    await Promise.all([...cleanup].map(remove));
    await app.detach();
    report(reason);
    events.end?.(reason);
  }
  async function step() {
    if (app.done || stopped) return;
    if (!store.alive()) return stop('restored');
    try {
      const ids = await app.targets();
      for (const id of mounted.keys()) if (!ids.includes(id)) mounted.delete(id);
      let telemetry = false,
        observing = false;
      for (const id of ids) {
        if (stopped || !store.alive()) return stop('restored');
        const run = (src) => app.isolated(id, src);
        if (!observed.has(id)) {
          if (observed.size) events.window?.();
          observed.add(id);
        }
        if (boot && !attached && !first && !skipped.has(id) && Date.now() - born < 15000) {
          // This is the already-verified, package-local shell. The startup
          // surface can appear many seconds before the conversation layout.
          const result = await run(boot);
          if (result === true) first = id;
          else if (result === 'skip') skipped.add(id);
          if (stopped || !store.alive()) {
            if (first === id) await remove(id);
            return stop('restored');
          }
        }
        if (!(await run(shell))) {
          if (mounted.has(id)) await remove(id);
          continue;
        }
        const viewState = review?.active() ? checkedSnapshot : snapshot;
        let flags = await run(viewState);
        if (!flags) {
          if (review?.active()) review.observe(id, null);
          if (lastBundle !== newest) {
            bundle = assemble(undefined, {
              preferences: JSON.parse(newest),
              allowStartupMotion: true,
            });
            lastBundle = newest;
          }
          mounted.set(id, newest);
          const state = await run(bundle.init);
          if (
            !state?.attached ||
            state.controls !== 4 ||
            state.selected !== state.look ||
            (!state.tokenizer &&
              state.look !== 'original' &&
              JSON.parse(newest).choices[state.look]?.speed !== false)
          )
            return stop('unsupported-layout');
          if (!attached) {
            if (first && first !== id) await remove(first);
            attached = true;
            report('active');
          }
          flags = await run(viewState);
        }
        if (!flags) throw Error('Not ready');
        const normalized = normalize(flags.prefs);
        if (mounted.get(id) !== normalized) {
          mounted.set(id, normalized);
          if (normalized !== newest && store.alive()) {
            store.preferences(normalized);
            newest = normalized;
          }
        }
        if (flags.disabled) return stop('disabled');
        if (review?.active()) review.observe(id, flags.check);
        if (flags.look === 'original') continue;
        const data = { quota: null, clear: true, messages: [], context: null };
        if (flags.usage) {
          telemetry = true;
          fetch();
        }
        if (flags.usage || flags.speed || flags.context) {
          observing = true;
          try {
            poll ||= newOutputs(spec);
            const updates = poll(flags.context, !!(flags.usage || flags.speed));
            data.context = updates.context ?? null;
            if (flags.usage && updates.quota && (!quota || updates.quota.at >= quota.at))
              quota = updates.quota;
            if (flags.speed) data.messages = updates.messages || [];
          } catch {}
          if (flags.usage && quota) {
            data.quota = quota;
            data.clear = false;
          }
        }
        await run('globalThis.originium.hud.feed(' + JSON.stringify(data) + ')');
      }
      if (!telemetry && quota) {
        quota = null;
        refresh = 0;
        generation++;
      }
      if (!observing) poll = undefined;
      if (!attached && Date.now() > expires) return stop('no-compatible-view');
      failures = 0;
    } catch (e) {
      if (
        (++failures > 6 && (attached || Date.now() - born > 8000)) ||
        (!attached && Date.now() > expires)
      )
        return stop('connection-lost');
    }
    const fast = boot && !first && !skipped.size && Date.now() - born < 6000;
    if (!app.done && !stopped)
      timer = setTimeout(step, attached ? 900 : first ? 105 : fast ? 12 : 180);
  }
  report('waiting-for-view');
  step();
  return {
    stop,
    get active() {
      return attached && !stopped;
    },
    get stopped() {
      return stopped;
    },
  };
}
module.exports = { serve, dispose, viewSnapshot };
