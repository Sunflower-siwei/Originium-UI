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
  host.setAttribute('aria-label', 'Generation and account metrics');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<style>:host{display:block;position:fixed;z-index:10;width:max-content;pointer-events:none;max-width:calc(100vw - 18px);user-select:none;contain:layout style;line-height:normal;font-family:"Segoe UI Variable",system-ui,sans-serif}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}.metrics,.cell,.cell span,.window{display:flex;align-items:center}.metrics{color:var(--oi-sub);border:1px solid var(--oi-line);padding:0 10px;gap:10px;min-height:28px;background:var(--oi-panel);border-radius:var(--oi-radius);white-space:nowrap;overflow:hidden}.cell{gap:8px}.cell+.cell:not(:first-child){border-left:1px solid var(--oi-line);padding-left:10px}.cell[hidden]+.cell{padding-left:0;border-left:0}.cell span,.window{gap:4px}small,em{font-size:10px;letter-spacing:.025em;font-weight:560;font-style:normal}b,strong{font:600 12px/1.35 "Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums;color:var(--oi-text)}strong{font-weight:660;color:var(--oi-hot)}em{font-size:9px;letter-spacing:.06em;color:var(--oi-soft)}i{display:block;width:28px;height:4px;background:var(--oi-line);overflow:hidden}i:before{content:"";display:block;width:var(--left,0);height:100%;background:var(--oi-hot)}.compact small.title,.compact i{display:none}.tiny .window em,.tiny .unit{display:none}.tiny .cell{gap:4px}.tiny{padding:0 6px;gap:5px}.tiny .cell+.cell{padding-left:6px}</style><div class="metrics"><div class="cell speed"><small class="title">Token speed</small><span><em>READY</em><strong>—</strong><small class="unit">tok/s</small></span></div><div class="cell usage" aria-label="Account usage limit"><small class="title">Usage limit</small><span class="bars"></span></div></div>';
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
  function position() {
    if (host.hidden) return;
    const header = Array.from(document.querySelectorAll('[data-app-shell-titlebar]')).find(
      (n) => n.offsetWidth > 160 && n.offsetHeight >= 28,
    );
    const badge = document.getElementById('originium-lab-id');
    const r = header?.getBoundingClientRect();
    const side = document.querySelector('[data-sidebar-navigation-root]')?.getBoundingClientRect();
    const lhs = Math.max(r?.left || 0, side?.right || 0, 0),
      rhs = Math.min(innerWidth, r?.right || innerWidth);
    const mid = (lhs + rhs) / 2;
    let a = lhs + 8,
      b = rhs - 8;
    if (header)
      for (const n of header.querySelectorAll(
        'button,[role=button],a,h1,input,[data-app-shell-header-toolbar]',
      )) {
        const rect = n.getBoundingClientRect();
        if (rect.width < 1 || rect.width >= (rhs - lhs) * 0.86) continue;
        if (rect.right <= mid) a = Math.max(rect.right + 9, a);
        else if (rect.left >= mid) b = Math.min(rect.left - 9, b);
        else if (rect.left - lhs > rhs - rect.right) b = Math.min(rect.left - 9, b);
        else a = Math.max(rect.right + 9, a);
      }
    const gap = b - a;
    box.classList.toggle('compact', gap < (bars.children.length > 1 ? 490 : 388));
    box.classList.toggle('tiny', gap < 245);
    let w = host.offsetWidth,
      h = host.offsetHeight;
    let y = r ? Math.max(4, r.top + (r.height - h) / 2) : 40;
    if (!r || gap < w) {
      a = lhs + 6;
      b = rhs - 6;
      y = Math.max(36, r?.bottom || 0) + 2;
    }
    const x = Math.max(5, Math.min(innerWidth - w - 5, Math.max(a, Math.min(b - w, mid - w / 2))));
    const marker = badge?.getBoundingClientRect();
    if (marker && marker.width > 0 && marker.right > x && marker.left < x + w && marker.bottom > y)
      y = marker.bottom + 6;
    host.style.left = Math.round(x) + 'px';
    host.style.top = Math.max(0, Math.round(y)) + 'px';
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
    if (!shown) return;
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
      meter: !host.hidden,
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
  return {
    refresh,
    feed,
    state,
    remove() {
      clearTimeout(timer);
      removeEventListener('resize', position);
      tracker?.remove();
      host.remove();
    },
  };
}
