import { createStartup, reducedMotion } from './startup.mjs';
import { enhance } from './picker.mjs';
import { dashboard } from './dashboard.mjs';
// Private JS world on the local app page. No application cookies, bridges or request interception.
export function installBundle(assets) {
  const shell = document.documentElement;
  if (!document.body) return false;
  globalThis.originium?.remove();
  const style = document.createElement('style');
  style.id = 'originium-ui';
  style.textContent = assets.theme;
  document.head.append(style);
  const ambient = document.createElement('div');
  ambient.id = 'originium-ambient';
  ambient.ariaHidden = 'true';
  document.body.append(ambient);
  const installed = assets.preferences !== undefined;
  let raw = JSON.stringify(assets.preferences || { look: 'original' }),
    disabled = false;
  let store = {
    getItem: () => raw,
    setItem: (_key, value) => {
      raw = value;
    },
  };
  if (!installed) {
    // Only the private LAB uses its own browser storage. The installed
    // controller persists an allowlisted settings object outside the client.
    try {
      store = globalThis.localStorage;
    } catch {}
  }
  const hud = dashboard(assets);
  const startup = createStartup(assets.motion, assets.marks);
  // The native shell can keep inactive tabs, footers and sidebars mounted.
  // Cache only structural nodes, never observe the transcript or its text.
  const parts =
    '[data-sidebar-navigation-root],[data-app-shell-titlebar],' +
    '[data-app-shell-main-titlebar],[data-app-shell-panel-header],' +
    '[data-app-shell-main-pane],[data-thread-scroll-footer],' +
    '[data-thread-scroll-footer] [data-composer-body]';
  const excluded = '[hidden],[inert],[aria-hidden="true"],[role="dialog"]';
  let nodes = [],
    frame = 0;
  const schedule = () => {
    if (!frame && ambient.isConnected)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (ambient.isConnected) position(false);
      });
  };
  const sizeObserver = new ResizeObserver(schedule);
  const attrObserver = new MutationObserver(schedule);
  function bind(next) {
    if (next.length === nodes.length && next.every((el, i) => el === nodes[i])) return;
    sizeObserver.disconnect();
    attrObserver.disconnect();
    nodes = next;
    const attributes = {
      attributes: true,
      attributeFilter: [
        'hidden',
        'inert',
        'aria-hidden',
        'data-sidebar-collapsed',
        'data-app-shell-right-panel-full-width',
        'class',
        'style',
      ],
    };
    for (const el of nodes) {
      sizeObserver.observe(el);
      attrObserver.observe(el, attributes);
      // A collapsed rail can be parked under an inert wrapper without resizing.
      if (
        el.hasAttribute('data-sidebar-navigation-root') &&
        el.parentElement &&
        el.parentElement !== document.body
      )
        attrObserver.observe(el.parentElement, attributes);
    }
  }
  function stopLayout() {
    cancelAnimationFrame(frame);
    frame = 0;
    bind([]);
    ambient.removeAttribute('style');
  }
  function position(scan = true) {
    if (
      !shell.dataset.originium ||
      (shell.dataset.oiWall !== 'on' && shell.dataset.oiEmblem !== 'on')
    )
      return stopLayout();
    if (scan || nodes.some((n) => !n.isConnected))
      bind(Array.from(document.querySelectorAll(parts)));
    // Some desktop shells impose a full viewport minimum on every body child.
    ambient.style.minHeight = '0';
    ambient.style.minWidth = '0';
    const zoom = ambient.currentCSSZoom || 1;
    const boxes = [];
    for (const n of nodes) {
      if (
        n.closest(excluded) ||
        !n.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      const b = n.getBoundingClientRect();
      if (
        b.width > 0 &&
        b.height > 0 &&
        b.left < innerWidth &&
        b.top < innerHeight &&
        b.bottom > 0 &&
        b.right > 0
      )
        boxes.push({ el: n, b });
    }
    // Distances stay in viewport coordinates until written to local CSS.
    const matching = (key, filter = () => true) =>
      boxes.find(({ el, b }) => el.hasAttribute(key) && filter(b, el));
    const bar = matching(
      'data-app-shell-titlebar',
      (b) => b.width > 160 * zoom && b.height >= 24 * zoom && b.height < 128 * zoom,
    );
    const top = Math.min(innerHeight, bar?.b.bottom ?? 42 * zoom);
    let start = 0,
      end = innerWidth;
    for (const { el, b } of boxes)
      if (
        el.hasAttribute('data-sidebar-navigation-root') &&
        b.left <= start + 32 * zoom &&
        !el.closest('[data-sidebar-collapsed]:not([data-sidebar-collapsed="false"])')
      )
        start = Math.max(start, b.right);
    const pane = matching(
      'data-app-shell-main-pane',
      (b) => b.width >= 120 * zoom && b.right > start && b.left < innerWidth / 2,
    );
    if (pane) {
      start = Math.max(start, pane.b.left);
      end = Math.min(end, pane.b.right);
    }
    const aligned = (b) => b.width >= 120 * zoom && Math.abs(b.left - start) <= 36 * zoom;
    const title = matching(
      'data-app-shell-main-titlebar',
      (b, el) => aligned(b) && (!bar || bar.el.contains(el)),
    );
    const summary = matching(
      'data-app-shell-panel-header',
      (b, el) => b.right >= innerWidth - 36 * zoom && (!bar || bar.el.contains(el)),
    );
    const footers = boxes.filter(
      ({ b, el }) =>
        el.hasAttribute('data-thread-scroll-footer') &&
        aligned(b) &&
        !el.closest('[data-app-shell-panel-header],[data-sidebar-navigation-root]'),
    );
    const composer = matching(
      'data-composer-body',
      (b, el) =>
        b.width > 120 * zoom &&
        footers.some((row) => row.el === el.closest('[data-thread-scroll-footer]')),
    );
    const footer =
      footers.find((row) => row.el === composer?.el.closest('[data-thread-scroll-footer]')) ||
      footers[0];
    if (summary) end = Math.min(end, summary.b.left);
    for (const row of [title, footer]) {
      if (row && end - row.b.right > 48 * zoom) end = row.b.right;
    }
    if (pane?.el.getAttribute('data-app-shell-right-panel-full-width') === 'true') end = start;
    // The mark belongs in the free strip to the right of the reading column.
    // Suppress it if the strip is too narrow, rather than covering the text.
    const gap =
      composer && composer.b.left >= start - 1 && composer.b.right <= end + 1
        ? (end - composer.b.right) / zoom
        : Infinity;
    // The default mark has a maximum width of 125px and a 3.2% inset.
    const constrained = gap < Math.max(176, 125 + 6 + (0.032 * (end - start)) / zoom);
    const pad = Math.min(18, Math.max(6, Math.round(gap * 0.13)));
    const size = gap - 2 * pad;
    const values = {
      top: top / zoom,
      start: start / zoom,
      end: (innerWidth - Math.max(start, end)) / zoom,
      'mark-limit': constrained ? (size >= 20 ? size : 0) : null,
      'mark-right': constrained ? pad : null,
      'mark-top': constrained ? (size < 48 ? 5 : 20) : null,
    };
    for (const [name, value] of Object.entries(values)) {
      const prop = '--oi-' + name;
      if (value == null) ambient.style.removeProperty(prop);
      else ambient.style.setProperty(prop, value + 'px');
    }
  }
  function change(look, options) {
    position();
    hud.refresh(look, options);
  }
  const picker = enhance({
    shell,
    panel: document,
    styles: assets.picker,
    art: assets.art,
    allowStartupMotion: assets.allowStartupMotion,
    store,
    onChange: change,
    onDisable: installed
      ? () => {
          disabled = true;
        }
      : null,
    onPreview: (look) => startup.play(look, { enabled: true, preview: true }),
    reducedMotion,
  });
  addEventListener('resize', position);
  let heartbeat = Date.now();
  const timer = setInterval(() => {
    if (installed && Date.now() - heartbeat > 35000) remove();
    else position();
  }, 1200);
  function state() {
    const section = picker.wrap,
      row = document.querySelector('[data-settings-search-entry="appearance-mode"]');
    const native = !!row && section.nextElementSibling === row;
    const pal = getComputedStyle(shell).getPropertyValue('--oi-base').trim();
    return {
      attached: !!style.sheet,
      startup:
        startup.state.phase === 'idle' && globalThis.__oiEarly
          ? { ...globalThis.__oiEarly.state }
          : startup.state,
      look: picker.look,
      settings: section.isConnected,
      native: !!native,
      controls: section.shadowRoot.querySelectorAll('[role=radio]').length,
      selected: section.shadowRoot.querySelector('[aria-checked=true][data-look]')?.dataset.look,
      palette: /^#[0-9a-f]{6}$/i.test(pal) ? pal : null,
      width: section.offsetWidth,
      overflow: section.scrollWidth - section.offsetWidth > 2,
      artwork: Object.keys(assets.art).length,
      ...hud.state(),
    };
  }
  function remove() {
    clearInterval(timer);
    stopLayout();
    globalThis.__oiEarly?.stop();
    removeEventListener('resize', position);
    startup.stop();
    picker.remove();
    hud.remove();
    ambient.remove();
    style.remove();
    delete globalThis.originium;
  }
  globalThis.originium = {
    pulse: () => {
      heartbeat = Date.now();
    },
    picker,
    hud,
    state,
    remove,
    startup,
    preferences: () => raw,
    disabled: () => disabled,
  };
  // Commit from the same frame that installed the verified UI, without
  // waiting for a second round-trip to the desktop controller.
  if (style.sheet) globalThis.__oiEarly?.commit();
  return state();
}
