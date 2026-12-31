import { tokenizer, limits, RATE_PERIOD_MS, contextLabel } from './meter.mjs';
import { newState, streamTracker, contextMeter } from './stream.mjs';
export function dashboard(assets) {
  let count = null,
    tracker = null,
    context = null,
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
  host.setAttribute('aria-label', 'Generation, account and context metrics');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{display:block;position:fixed;z-index:10;pointer-events:none;user-select:none;contain:layout style;line-height:normal;font-family:"Segoe UI Variable",system-ui,sans-serif}
    :host([hidden]),[hidden]{display:none!important}
    *{box-sizing:border-box}
    .metrics,.cell,.cell span,.window{display:flex;align-items:center}
    .metrics{width:max-content;min-height:28px;color:var(--oi-sub);border:1px solid var(--oi-line);padding:0 10px;gap:10px;background:var(--oi-frost-fill,var(--oi-panel));border-color:var(--oi-frost-line,var(--oi-line));backdrop-filter:var(--oi-frost,none);border-radius:var(--oi-radius);white-space:nowrap}
    .cell{gap:8px}
    .cell+.cell{border-left:1px solid var(--oi-line);padding-left:10px}
    .cell[hidden]+.cell{padding-left:0;border-left:0}
    .cell span,.window{gap:4px}
    small,em{font-size:10px;letter-spacing:.025em;font-weight:560;font-style:normal}
    b,strong{font:600 12px/1.35 "Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums;color:var(--oi-text);text-align:right}
    strong{font-weight:660;color:var(--oi-hot);min-width:5ch}
    em{font-size:9px;letter-spacing:.06em;font-weight:560;color:var(--oi-soft);text-align:right}
    .speed em{min-width:41px;text-align:center}
    .window em{min-width:40px}
    .window b{min-width:10ch}
    .bars{min-width:148px;justify-content:flex-end}
    .bars .window+.window{margin-left:5px}
    i{display:block;width:28px;height:4px;background:var(--oi-line);overflow:hidden}
    i:before{content:"";display:block;width:var(--left,0);height:100%;background:var(--oi-hot)}
    /* Keep the three English labels at laptop widths before abbreviating. */
    .summary{gap:7px;padding:0 8px}
    .summary .cell,.summary .cell span,.summary .window{gap:4px}
    .summary .cell+.cell{padding-left:7px}
    .summary .cell[hidden]+.cell{padding-left:0}
    .summary .window b{min-width:9ch}
    .summary .bars{min-width:107px}
    .summary i,.compact small.title,.compact i{display:none}
    .compact .bars{min-width:112px}
    .tiny .bars{min-width:0}
    .tiny .window:only-child em{display:none}
    .tiny .cell,.tiny .cell span,.tiny .window{gap:3px}
    .tiny{padding:0 6px;gap:6px}
    .tiny .cell+.cell{padding-left:6px}
    .tiny .cell[hidden]+.cell{padding-left:0}
    .tiny .window b{min-width:9ch}
    .tiny strong{min-width:5ch}
    .narrow .speed em,.narrow .unit{display:none}
    .narrow strong,.narrow b{font-size:11px}
    .narrow .window em{min-width:0;font-size:8px}
    .narrow .bars .window+.window{margin-left:1px}

    .context{gap:6px}
    .context b{min-width:3ch}
    .context .detail{font:500 11px/1.35 "Cascadia Mono",Consolas,monospace;color:var(--oi-sub)}
    .context .short,.summary .detail,.compact .detail,.compact .used,.omit-context .context{display:none}
    .compact .context .short{display:inline}
    .context[data-level=high] b{color:var(--oi-danger)}
    .context[data-level=watch] b{color:var(--oi-hot)}
    .speed:not([hidden]) ~ .context{border-left:1px solid var(--oi-line);padding-left:10px}
    .summary .speed:not([hidden]) ~ .context{padding-left:7px}
    .tiny .speed:not([hidden]) ~ .context{padding-left:6px}
    @media (forced-colors:active) {
      .metrics{color:CanvasText;background:Canvas;border-color:ButtonText;backdrop-filter:none}
      i{forced-color-adjust:none;background:Canvas;border:1px solid CanvasText;height:6px}
      i:before{background:Highlight}
    }
    </style>
    <div class="metrics">
      <div class="cell speed">
        <small class="title">Token speed</small>
        <span><em>READY</em><strong>—</strong><small class="unit">tok/s</small></span>
      </div>
      <div class="cell usage" aria-label="Account usage limit">
        <small class="title">Usage limit</small><span class="bars"></span>
      </div>
      <div class="cell context" role="group" hidden>
        <small class="title">Context</small><small class="short">CTX</small>
        <em hidden></em><b>—</b><small class="used" hidden>used</small><small class="detail" hidden></small>
      </div>
    </div>`;
  const get = (s) => root.querySelector(s);
  const speed = get('.speed'),
    usage = get('.usage'),
    contextCell = get('.context'),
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
          visible(n) &&
          !n.isContentEditable,
      );
    if (clippedTitle && clippedTitle !== title) releaseTitle();
    if (!title) return releaseTitle();
    const d = mid - title.getBoundingClientRect().left;
    const value = Math.floor((d - reserve) / (title.currentCSSZoom || 1));
    if (value < 24) return releaseTitle();
    if (title !== clippedTitle && title.offsetWidth <= value) return;
    clippedTitle = title;
    const max = value + 'px';
    if (title.style.getPropertyValue('--oi-title-room') !== max)
      title.style.setProperty('--oi-title-room', max);
  }
  const densities = [
    'metrics',
    'metrics summary',
    'metrics compact',
    'metrics compact tiny',
    'metrics compact tiny narrow',
  ];
  const visible = (el) =>
    !el.closest('[hidden],[inert],[aria-hidden="true"]') &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  // Pane drags and sidebar transitions do not necessarily resize the window.
  // Watch only the structural boxes. Never observe our own meter or label.
  let frame = 0;
  const watched = new Set();
  const sizes = new ResizeObserver(() => {
    if (!frame && !host.hidden && host.isConnected)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (host.isConnected) position();
      });
  });
  function watch(nodes) {
    for (const node of watched)
      if (!nodes.includes(node)) {
        sizes.unobserve(node);
        watched.delete(node);
      }
    for (const node of nodes)
      if (node && !watched.has(node)) {
        watched.add(node);
        sizes.observe(node);
      }
  }
  // Remember measured density widths while a side pane moves. Only a new
  // configuration or a change in intrinsic width requires another layout pass.
  let fitKey = '';
  const widths = new Map();
  function fitMeter(space, zoom) {
    const key = [
      zoom,
      speed.hidden,
      usage.hidden,
      bars.children.length,
      contextCell.hidden,
      get('.context .detail').textContent.length,
      get('.context em').hidden,
      get('.context b').textContent.length,
      bars.textContent.length,
      get('.speed em').textContent.length,
      get('strong').textContent.length,
    ].join('/');
    const current = box.getBoundingClientRect().width;
    if (fitKey !== key || widths.get(box.className) !== current) {
      widths.clear();
      fitKey = key;
    }
    widths.set(box.className, current);
    const candidates =
      !contextCell.hidden && (!speed.hidden || !usage.hidden)
        ? [...densities, 'metrics compact tiny narrow omit-context']
        : densities;
    for (const cls of candidates) {
      if (widths.get(cls) > space) continue;
      if (box.className !== cls) box.className = cls;
      const width = box.getBoundingClientRect().width;
      widths.set(cls, width);
      if (width <= space) return true;
    }
    return false;
  }
  function conceal() {
    releaseTitle();
    if (host.style.visibility !== 'hidden') host.style.visibility = 'hidden';
  }
  function position() {
    if (host.hidden) return releaseTitle();
    const header = Array.from(document.querySelectorAll('[data-app-shell-titlebar]')).find(
      (n) => n.offsetWidth > 160 && n.offsetHeight >= 28 && n.offsetHeight <= 98 && visible(n),
    );
    const lane = header?.querySelector('[data-app-shell-main-titlebar]');
    const nav = document.querySelector('[data-sidebar-navigation-root]');
    watch([header, lane, nav]);
    // No fallback coordinate: a missing or inactive title row can be occupied
    // by tabs, a floating pane or the first line of the conversation.
    if (!header || (lane && !visible(lane))) return conceal();
    const r = header.getBoundingClientRect();
    const main = lane?.getBoundingClientRect() || r;
    const mid = innerWidth / 2;
    // The shared header can include a separate application-menu row.
    const row = main.height + 2 < r.height ? main : r;
    const cy = row.top + row.height / 2;
    // DOMRects are in viewport units, while inline top and max-width use
    // local CSS units. Browser zoom and display scaling already affect both.
    const zoom = host.currentCSSZoom || 1;
    const radius = box.getBoundingClientRect().height / 2;
    if (main.height < 2 * radius || cy < radius || cy + radius > innerHeight) return conceal();
    const side = nav && visible(nav) ? nav.getBoundingClientRect() : null;
    const left = Math.max(0, side?.right || 0, r.left, main.left);
    const right = Math.min(innerWidth, r.right, main.right);
    const available = (mid - left) / zoom;
    // Use the same size step for either native title variant. Reserve space
    // for the dropdown and, where possible, both allowance windows.
    const both = !speed.hidden && !usage.hidden;
    const two = !usage.hidden && bars.children.length > 1;
    const reserve =
      !contextCell.hidden && (both || two) && available >= 500
        ? two && available >= 575
          ? 432
          : 376
        : !contextCell.hidden && available >= 365
          ? 275
          : !contextCell.hidden && available >= 278
            ? 196
            : !contextCell.hidden && available >= 218
              ? 163
              : both && two && available >= 480
                ? 336
                : (both || two) && available >= 395
                  ? 257
                  : available >= 265
                    ? 172
                    : both && two && available >= 200
                      ? 155
                      : available >= 205
                        ? 134
                        : 96;
    let half = Math.min(mid - left, right - mid, (reserve - 27) * zoom);
    if (half <= 8 * zoom) return conceal();
    fitTitle(header, mid, reserve * zoom);
    const controls = 'button,[role=button],a[href],input,[role=tab],h1,[data-thread-title]';
    for (const el of header.querySelectorAll(controls)) {
      if (
        el.matches('[data-app-shell-header-toolbar],[data-app-shell-header-slot]') ||
        !visible(el)
      )
        continue;
      const rect = el.getBoundingClientRect();
      if (
        rect.width < 1 ||
        rect.height < 1 ||
        rect.bottom <= cy - radius ||
        rect.top >= cy + radius
      )
        continue;
      // Only leaf controls obstruct the HUD, not a group wrapping other actions.
      if (el.querySelector('button,[role=button],input,[role=tab]')) continue;
      half = Math.min(half, Math.max(mid - rect.right, rect.left - mid));
    }
    const marker = document.getElementById('originium-lab-id')?.getBoundingClientRect();
    if (marker && marker.bottom > cy - radius && marker.top < cy + radius)
      half = Math.min(half, Math.max(mid - marker.right, marker.left - mid));
    const space = 2 * (half - 8 * zoom);
    if (space <= 0 || !fitMeter(space, zoom)) return conceal();
    const top = cy / zoom + 'px';
    if (host.style.top !== top) host.style.top = top;
    if (host.style.visibility !== 'visible') host.style.visibility = 'visible';
  }
  function paint() {
    const shown =
      look !== 'original' &&
      (flags.speed || flags.usage || flags.context) &&
      !!document.querySelector('[data-app-shell-page-surface]') &&
      !Array.from(
        document.querySelectorAll(
          '[data-settings-panel],[data-settings-search-entry],dialog[open],[role=dialog][aria-modal=true]:not([data-state="closed"])',
        ),
      ).some(visible);
    if (host.hidden === !!shown) host.hidden = !shown;
    if (!shown) {
      context?.remove();
      watch([]);
      releaseTitle();
      return;
    }
    speed.hidden = !flags.speed;
    usage.hidden = !flags.usage;
    contextCell.hidden = !flags.context;
    if (flags.context && context) {
      let sample = null;
      try {
        sample = context.sample();
      } catch {
        // A replaced conversation subtree may invalidate a pending text cursor.
        // Release that sample without interrupting the other two readouts.
        context.remove();
      }
      const label = contextLabel(sample);
      const tag = get('.context em'),
        detail = get('.context .detail');
      set(tag, label.tag);
      set(get('.context b'), label.main);
      set(detail, label.detail);
      tag.hidden = !label.tag;
      detail.hidden = !label.detail;
      get('.context .used').hidden = sample?.percent == null;
      const level = sample?.percent >= 90 ? 'high' : sample?.percent >= 75 ? 'watch' : 'normal';
      if (contextCell.dataset.level !== level) contextCell.dataset.level = level;
      if (contextCell.getAttribute('aria-label') !== label.label)
        contextCell.setAttribute('aria-label', label.label);
    }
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
    if (k !== 'original' && (opts.speed || opts.context) && assets.vocab && !count)
      count = tokenizer(assets.vocab);
    if (k !== 'original' && opts.context) context ||= contextMeter(count);
    else {
      context?.remove();
      context = null;
    }
    if (k !== 'original' && opts.speed && assets.vocab) {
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
    if ('context' in batch) context?.feed(batch.context);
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
    contextRequest: () => context?.request() ?? null,
    state,
    readout,
    remove() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      sizes.disconnect();
      watched.clear();
      removeEventListener('resize', position);
      tracker?.remove();
      context?.remove();
      releaseTitle();
      host.remove();
    },
  };
}
