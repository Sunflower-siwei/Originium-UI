import { tokenizer, limits, RATE_PERIOD_MS } from './meter.mjs';
import { newState, streamTracker } from './stream.mjs';
export function dashboard(assets) {
  let count = null,
    tracker = null,
    look = 'original',
    flags = {},
    quota = null,
    records = [],
    client = null,
    lastTick = 0;
  let nowView = newState(),
    source = 'ui';
  const host = document.createElement('div');
  host.id = 'originium-meter';
  // Ignore any full-page minimum size inherited by top-level app containers.
  host.style.minHeight = '0';
  host.style.height = 'max-content';
  Object.assign(host.style, {
    width: 'max-content',
    minWidth: '0',
    left: '50%',
    right: 'auto',
    position: 'fixed',
    transform: 'translate(-50%, -50%)',
  });
  host.setAttribute('aria-label', 'Generation and account metrics');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<style>    :host{display:block;position:fixed;z-index:10;pointer-events:none;user-select:none;contain:layout style;line-height:normal;font-family:"Segoe UI Variable",system-ui,sans-serif}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}.metrics,.cell,.cell span,.window{display:flex;align-items:center}.metrics{width:max-content;min-height:28px;color:var(--oi-sub);border:1px solid var(--oi-line);padding:0 10px;gap:10px;background:var(--oi-panel);border-radius:var(--oi-radius);white-space:nowrap}.cell{gap:8px}.cell+.cell{border-left:1px solid var(--oi-line);padding-left:10px}.cell[hidden]+.cell{padding-left:0;border-left:0}.cell span,.window{gap:4px}small,em{font-size:10px;letter-spacing:.025em;font-weight:560;font-style:normal}b,strong{font:600 12px/1.35 "Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums;color:var(--oi-text);text-align:right}strong{font-weight:660;color:var(--oi-hot);min-width:5ch}em{font-size:9px;letter-spacing:.06em;font-weight:560;color:var(--oi-soft);text-align:right}.speed em{min-width:41px;text-align:center}.window em{min-width:40px}.window b{min-width:10ch}.bars{min-width:148px;justify-content:flex-end}.bars .window+.window{margin-left:5px}i{display:block;width:28px;height:4px;background:var(--oi-line);overflow:hidden}i:before{content:"";display:block;width:var(--left,0);height:100%;background:var(--oi-hot)}.compact small.title,.compact i{display:none}.compact .bars{min-width:112px}.tiny .bars{min-width:0}.tiny .window:only-child em{display:none}.tiny .cell,.tiny .cell span,.tiny .window{gap:3px}.tiny{padding:0 6px;gap:6px}.tiny .cell+.cell{padding-left:6px}.tiny .cell[hidden]+.cell{padding-left:0}.tiny .window b{min-width:9ch}.tiny strong{min-width:5ch}.narrow .speed em,.narrow .unit{display:none}.narrow strong,.narrow b{font-size:11px}.narrow .window em{min-width:0;font-size:8px}.narrow .bars .window+.window{margin-left:1px}</style><div class="metrics"><div class="cell speed"><small class="title">Token speed</small><span><em>READY</em><strong>—</strong><small class="unit">tok/s</small></span></div><div class="cell usage" aria-label="Account usage limit"><small class="title">Usage limit</small><span class="bars"></span></div></div>';
  const get = (s) => root.querySelector(s);
  const speed = get('.speed'),
    usage = get('.usage'),
    box = get('.metrics'),
    bars = get('.bars');
  const ticks = [];
  host.hidden = true;
  document.body.append(host);
  function set(n, v) {
    if (n.textContent !== v) n.textContent = v;
  }
  // The whole window supplies x. Only the conversation header supplies y.
  // A flex toolbar often spans both side panes. Its empty space is usable.
  let clippedTitle = null;
  function releaseTitle() {
    clippedTitle?.style.removeProperty('--oi-title-room');
    clippedTitle = null;
  }
  function fitTitle(header, mid, reserve) {
    // The desktop conversation switcher wraps its ellipsized title in a
    // popover button. Cap just the label, never the chevron or button.
    const title =
      header &&
      Array.from(
        header.querySelectorAll(
          'button[aria-haspopup] > span.truncate.min-w-0:first-child,' +
            '[data-thread-title]:not([contenteditable=true]),h1:not(:has(input,button,[contenteditable=true]))',
        ),
      ).find(
        (n) =>
          n.offsetWidth > 0 &&
          n.getBoundingClientRect().left < mid &&
          !n.closest('[hidden],[inert],[aria-hidden="true"]'),
      );
    if (clippedTitle && clippedTitle !== title) releaseTitle();
    if (!title) return releaseTitle();
    const d = mid - title.getBoundingClientRect().left;
    const value = Math.floor(d - reserve);
    if (value < 24) return releaseTitle();
    if (title !== clippedTitle && title.offsetWidth <= value) return;
    clippedTitle = title;
    const max = value + 'px';
    if (title.style.getPropertyValue('--oi-title-room') !== max)
      title.style.setProperty('--oi-title-room', max);
  }
  const densities = [
    'metrics',
    'metrics compact',
    'metrics compact tiny',
    'metrics compact tiny narrow',
  ];
  let fitKey = '';
  function position() {
    if (host.hidden) {
      releaseTitle();
      return;
    }
    const mid = innerWidth / 2;
    const header = Array.from(document.querySelectorAll('[data-app-shell-titlebar]')).find(
      (n) =>
        n.offsetWidth > 160 &&
        n.offsetHeight >= 28 &&
        n.offsetHeight <= 98 &&
        !n.closest('[hidden],[inert],[aria-hidden="true"]'),
    );
    const r = header?.getBoundingClientRect();
    const cy = r ? r.top + r.height / 2 : 59;
    const side = document.querySelector('[data-sidebar-navigation-root]')?.getBoundingClientRect();
    const main = header?.querySelector('[data-app-shell-main-titlebar]')?.getBoundingClientRect();
    const left = Math.max(0, side?.right || 0, r?.left || 0, main?.width ? main.left : 0);
    const right = Math.min(
      innerWidth,
      r?.right || innerWidth,
      main?.width ? main.right : innerWidth,
    );
    const available = mid - left;
    // Use the same size step for either native title variant. Reserve space
    // for the title dropdown and the extra window when both limits are known.
    const both = !speed.hidden && !usage.hidden;
    const two = !usage.hidden && bars.children.length > 1;
    const reserve =
      both && two && available >= 480
        ? 336
        : (both || two) && available >= 395
          ? 257
          : available >= 265
            ? 172
            : available >= 205
              ? 134
              : 96;
    let half = Math.min(available, right - mid, reserve - 27);
    fitTitle(header, mid, reserve);
    if (header) {
      const controls = 'button,[role=button],a[href],input,[role=tab],h1,[data-thread-title]';
      for (const el of header.querySelectorAll(controls)) {
        if (
          el.closest('[aria-hidden="true"],[hidden],[inert]') ||
          el.matches('[data-app-shell-header-toolbar],[data-app-shell-header-slot]') ||
          !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        )
          continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1 || rect.bottom <= cy - 14 || rect.top >= cy + 14)
          continue;
        // Only leaf controls obstruct the HUD, not a group wrapping other actions.
        if (el.querySelector('button,[role=button],input,[role=tab]')) continue;
        const dist = Math.max(mid - rect.right, rect.left - mid);
        half = Math.min(half, dist);
      }
    }
    const marker = document.getElementById('originium-lab-id')?.getBoundingClientRect();
    if (marker && marker.bottom > cy - 14 && marker.top < cy + 14)
      half = Math.min(half, Math.max(mid - marker.right, marker.left - mid));
    const space = Math.max(0, Math.floor(2 * (half - 8)));
    // The density is independent of the live speed. Keep units as space permits.
    const key = [space, speed.hidden, usage.hidden, bars.children.length].join('/');
    if (key !== fitKey || (box.offsetWidth > space && box.className !== densities.at(-1))) {
      for (const cls of densities) {
        if (box.className !== cls) box.className = cls;
        if (box.offsetWidth <= space) break;
      }
      fitKey = key;
    }
    // In a window too narrow for even the compact readout, protect native controls.
    // Never push the box onto the conversation or change its horizontal anchor.
    const visible = box.offsetWidth <= space && cy >= 14 && cy + 14 < innerHeight;
    const visibility = visible ? 'visible' : 'hidden';
    if (host.style.visibility !== visibility) host.style.visibility = visibility;
    const top = cy + 'px';
    if (host.style.top !== top) host.style.top = top;
  }
  function paint() {
    const shown =
      look !== 'original' &&
      (flags.speed || flags.usage) &&
      !document.querySelector(
        '[data-settings-panel],[data-settings-search-entry],[role=dialog][aria-modal=true]',
      ) &&
      !!document.querySelector('[data-app-shell-page-surface]');
    if (host.hidden === !!shown) host.hidden = !shown;
    if (!shown) {
      releaseTitle();
      return;
    }
    speed.hidden = !flags.speed;
    usage.hidden = !flags.usage;
    const v = nowView;
    const mode = { idle: 'IDLE', waiting: 'WAIT', est: 'EST', avg: 'AVG', local: 'EST AVG' }[
      v.mode
    ];
    set(get('.speed em'), (source === 'cli' ? 'RPC · ' : '') + (count ? mode : 'N/A'));
    set(get('strong'), count && Number.isFinite(v.rate) ? v.rate.toFixed(1) : '—');
    const data = limits(quota, Date.now());
    const key = JSON.stringify(data);
    if (bars.dataset.current !== key) {
      bars.dataset.current = key;
      bars.replaceChildren();
      if (!data.length) bars.textContent = '—';
      for (const w of data) {
        const el = document.createElement('span');
        el.className = 'window';
        el.innerHTML = '<em></em><i></i><b></b>';
        set(el.querySelector('em'), w.name);
        el.style.setProperty('--left', (w.left ?? 0) + '%');
        set(el.querySelector('b'), w.left == null ? '—' : parseFloat(w.left.toFixed(1)) + '% left');
        bars.append(el);
      }
    }
    position();
  }
  function refresh(k, opts) {
    look = k;
    flags = opts;
    if (k !== 'original' && opts.speed && assets.vocab) {
      if (!count) count = tokenizer(assets.vocab);
      if (!tracker) tracker = streamTracker(count);
    } else if (tracker) {
      tracker.remove();
      tracker = null;
      nowView = newState();
    }
    paint();
  }
  function feed(batch) {
    if (batch.clear) quota = null;
    if (batch.quota && (!quota || batch.quota.at >= quota.at)) quota = batch.quota;
    if (Array.isArray(batch.messages)) records = batch.messages.slice(-10);
    else if (batch.message) records = [batch.message];
    // Test clients may provide a separately labelled official app-server result.
    if ('rpc' in batch) {
      client = batch.rpc;
    }
  }
  function tick() {
    const t = performance.now();
    if (lastTick && document.visibilityState === 'visible') {
      ticks.push(Math.round((t - lastTick) * 10) / 10);
      if (ticks.length > 20) ticks.shift();
    }
    lastTick = t;
    if (quota && Date.now() - quota.at > 15 * 60 * 1000) quota = null;
    if (tracker)
      for (const record of records) {
        if (tracker.finish(record)) {
          records = [];
          break;
        }
      }
    const ui = tracker?.sample() || newState();
    source = client ? 'cli' : 'ui';
    nowView = client || ui;
    paint();
  }
  let timer;
  const schedule = () => {
    tick();
    timer = setTimeout(schedule, RATE_PERIOD_MS);
  };
  timer = setTimeout(schedule, RATE_PERIOD_MS);
  addEventListener('resize', position);
  function state() {
    const boxRect = host.getBoundingClientRect();
    return {
      meter: !host.hidden && host.style.visibility !== 'hidden',
      rect: [boxRect.x, boxRect.y, boxRect.width, boxRect.height].map(Math.round),
      telemetry: !!quota,
      period: ticks.slice(-12),
      source,
      active: tracker?.state() || null,
      display: nowView.mode,
      rate: Number.isFinite(nowView.rate) ? Math.round(10 * nowView.rate) / 10 : null,
      total: nowView.count || 0,
      duration: Math.round(nowView.duration || 0),
      tokenizer: !!count,
    };
  }
  // Optional, short-lived check of the values actually painted in this layer's
  // own shadow root. Never expose message text, account data or thread IDs.
  function readout() {
    if (
      !tracker ||
      !lastTick ||
      source !== 'ui' ||
      !flags.speed ||
      host.hidden ||
      speed.hidden ||
      document.visibilityState !== 'visible' ||
      !host.isConnected
    )
      return null;
    const label = get('.speed em'),
      value = get('.speed strong'),
      active = tracker.state();
    if (!active || !['work', 'chat'].includes(active.kind)) return null;
    for (const el of [speed, label, value]) {
      const b = el.getBoundingClientRect();
      if (
        b.width <= 0 ||
        b.height <= 0 ||
        b.x < 0 ||
        b.y < 0 ||
        b.right > innerWidth + 1 ||
        b.bottom > innerHeight + 1 ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        return null;
    }
    const status = label.textContent,
      numeric = value.textContent;
    const mode = ['EST', 'AVG', 'EST AVG', 'IDLE', 'WAIT'].includes(status) ? status : 'N/A';
    const rate = /^\d{1,6}\.\d$/.test(numeric) ? Number(numeric) : null;
    return {
      kind: active.kind,
      seq: active.sequence,
      tick: Math.round(lastTick),
      events: active.events,
      live: active.growing,
      mode,
      rate,
      n: nowView.count || 0,
    };
  }
  return {
    refresh,
    feed,
    state,
    readout,
    remove() {
      clearTimeout(timer);
      removeEventListener('resize', position);
      tracker?.remove();
      releaseTitle();
      host.remove();
    },
  };
}
