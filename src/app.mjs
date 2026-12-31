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
  function position() {
    const edge = document.querySelector('[data-sidebar-navigation-root]')?.getBoundingClientRect();
    const bar = document.querySelector('[data-app-shell-titlebar]')?.getBoundingClientRect();
    const px = (n) => Math.round(Math.min(innerWidth, Math.max(0, n))) + 'px';
    ambient.style.setProperty('--oi-top', px(bar?.bottom || 42));
    const start = Math.max(0, edge?.right || 0);
    ambient.style.setProperty('--oi-start', px(start));
    // Keep the brighter wallpaper and mark off a docked tool or Summary pane.
    // The footer tracks the transcript. The main header is a fallback on home.
    const footer = document.querySelector('[data-thread-scroll-footer]');
    const lane = [footer, document.querySelector('[data-app-shell-main-titlebar]')]
      .map((el) => el?.getBoundingClientRect())
      .find((b) => b && b.width > 260 && Math.abs(b.left - start) < 35);
    const end = lane && innerWidth - lane.right > 80 ? lane.right : innerWidth;
    ambient.style.setProperty('--oi-end', px(innerWidth - end));
    const composer = footer?.querySelector('[data-composer-body]')?.getBoundingClientRect();
    const gap = composer?.width > 0 ? end - composer.right : 0;
    if (gap > 0 && gap < 176) {
      const pad = Math.min(18, Math.max(6, Math.round(gap * 0.13)));
      const size = Math.max(28, gap - 2 * pad);
      ambient.style.setProperty('--oi-mark-limit', px(size));
      ambient.style.setProperty('--oi-mark-right', px(pad));
      ambient.style.setProperty('--oi-mark-top', size < 48 ? '5px' : '20px');
    } else {
      for (const k of ['--oi-mark-limit', '--oi-mark-right', '--oi-mark-top'])
        ambient.style.removeProperty(k);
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
