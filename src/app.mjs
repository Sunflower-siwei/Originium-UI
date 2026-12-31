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
  let store = null;
  try {
    store = globalThis.localStorage;
  } catch {}
  const hud = dashboard(assets);
  function position() {
    const edge = document.querySelector('[data-sidebar-navigation-root]')?.getBoundingClientRect();
    const bar = document.querySelector('[data-app-shell-titlebar]')?.getBoundingClientRect();
    const px = (n) => Math.round(Math.min(innerWidth, Math.max(0, n))) + 'px';
    ambient.style.setProperty('--oi-top', px(bar?.bottom || 42));
    ambient.style.setProperty('--oi-start', px(edge?.right || 0));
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
    store,
    onChange: change,
  });
  const timer = setInterval(position, 1200);
  function state() {
    const section = picker.wrap,
      row = document.querySelector('[data-settings-search-entry="appearance-mode"]');
    const native = !!row && section.nextElementSibling === row;
    const pal = getComputedStyle(shell).getPropertyValue('--oi-base').trim();
    return {
      attached: !!style.sheet,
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
    picker.remove();
    hud.remove();
    ambient.remove();
    style.remove();
    delete globalThis.originium;
  }
  globalThis.originium = { picker, hud, state, remove };
  return state();
}
