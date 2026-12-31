/* Unit host for the installed 26.1218 appearance component. The component, its
   settings descriptors, React and DOM renderer are read from the local bundle.
   Only the enumerated UI modules are initialized. Storage, system services,
   icon/menu primitives and the surrounding navigation are local test doubles. */
import { __webpack_modules__ as settings } from './native/settings.js';
import { __webpack_modules__ as display } from './native/display.js';
import { __webpack_modules__ as react } from './native/react.js';
import { __webpack_modules__ as jsx } from './native/jsx.js';
import { __webpack_modules__ as dom } from './native/dom.js';
const mod = { ...react, ...jsx, ...dom, ...settings, CqHs: display.CqHs };
const allow = new Set(
  'V69c nxrY etZQ STt3 lWHb Mh4B tB0X s0Rj on57 yPHX Ytra JXJl qN0u fOyg PUEy CqHs hqX3'.split(' '),
);
const cache = new Map(),
  mock = {};
const silent = Object.freeze({});
function lib(k) {
  if (k in mock) return mock[k];
  if (!allow.has(k)) return silent;
  if (cache.has(k)) return cache.get(k).exports;
  const rec = { exports: {} };
  cache.set(k, rec);
  mod[k](rec, rec.exports, lib);
  return rec.exports;
}
lib.d = (target, getters, constants) => {
  for (const [k, get] of Object.entries(getters || {}))
    Object.defineProperty(target, k, { enumerable: true, get });
  if (constants) Object.assign(target, constants);
};
lib.n = (val) => () => val?.default || val;
lib.j = '348410';
mock.PsLZ = lib('lWHb');
mock.Kkz8 = lib('s0Rj');
mock.vuOj = lib('nxrY');
const R = mock.PsLZ,
  el = R.createElement,
  pass = ({ children }) => children ?? null,
  none = () => null,
  id = (x) => x;
const fmt = (m, v = {}) =>
  String(m?.defaultMessage ?? m?.localizedText ?? m?.id ?? '').replace(
    /\{(\w+)\}/g,
    (_, n) => v[n] ?? n,
  );
const intl = { formatMessage: fmt };
const translations = {
  'Visual style': '视觉样式',
  'Color mode': '颜色模式',
  'Use light or dark colors, or follow your system setting': '使用浅色、深色或跟随系统设置',
  Theme: '主题',
  'Start with a preset, then adjust its colors and fonts': '从预设开始，调整颜色和字体',
  Accent: '强调色',
  'Set the color for highlights and selected controls': '设置突出显示和选中控件的颜色',
  Background: '背景',
  'Set the color behind app content': '设置应用内容的背景色',
  Foreground: '前景',
  'Choose the main text color': '设置正文颜色',
  Font: '字体',
  'Set the font for menus and controls': '调整菜单和控件字体',
  Advanced: '高级',
  System: '系统',
  Custom: '自定义',
  'UI font size': '界面字号',
  'Adjust the base size used for ChatGPT': '调整基本字号',
  'Code font size': '代码字号',
  'Adjust the base size used for code across chats and diffs': '调整代码基础字号',
  'Reduce motion': '减少动态效果',
  'Separate light and dark modes': '分开设置浅色和深色',
  'Choose a theme, colors, and font for each': '分别选择主题、颜色和字体',
  'Light theme': '浅色主题',
  'Dark theme': '深色主题',
  On: '开启',
  Off: '关闭',
  'Use pointer cursors': '使用指针光标',
  'Content font': '正文字体',
  'UI font style': '界面字体样式',
  'Code font': '代码字体',
  'Spell check': '拼写检查',
  Regular: '常规',
};
let localized = false;
const subscribers = new Set();
const subscribe = (f) => {
  subscribers.add(f);
  return () => subscribers.delete(f);
};
export function localeChanged(cn) {
  if (localized === cn) return;
  localized = cn;
  for (const fn of subscribers) fn();
}
const label = (m) => {
  const cn = R.useSyncExternalStore(subscribe, () => localized);
  const msg = fmt(m, m.values);
  return cn ? (translations[msg] ?? msg) : msg;
};
const memory = {
  reducedMotionPreference: 'system',
  theme: 'system',
  sansFontSize: 14,
  codeFontSize: 13,
  contentFontSize: 15,
};
const prefs = new Proxy(
  {},
  {
    get: (o, k) => ({
      key: k,
      default: memory[k],
      schema: {
        safeParse: (n) => ({ success: Number.isFinite(+n) && +n >= 8 && +n <= 24, data: +n }),
      },
    }),
  },
);
const store = { get: () => ({ success() {}, danger() {} }), set() {} };
const modeName = () =>
  memory.theme === 'system'
    ? matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
    : memory.theme;
const entries = {
  light: { id: 'codex', label: 'Codex', name: 'Codex' },
  dark: { id: 'codex', label: 'Codex', name: 'Codex' },
};
const skins = {
  light: { surface: '#ffffff', ink: '#222222', accent: '#1479ee' },
  dark: { surface: '#202020', ink: '#efefef', accent: '#5badff' },
};
let redraw = () => {};
const useTheme = (key) => ({
  theme: { ...skins[key], accentSource: 'custom', fonts: {}, contrast: 45, opaqueWindows: true },
  selectedCodeTheme: entries[key],
  codeThemes: [entries[key]],
  fonts: {},
  hasAdvancedThemeChanges: false,
  canImportThemeString: () => false,
  exportThemeString: () => '',
  setThemePatch: async (patch) => {
    Object.assign(skins[key], patch);
    redraw();
  },
  resetAdvancedThemeSettings: async () => {},
  setCodeThemeId: async () => {},
});

const icon = (letter) => () => el('span', { 'aria-hidden': true }, letter);
const btn = ({ onClick, children, ref, ...rest }) =>
  el(
    'button',
    {
      type: 'button',
      className: 'base-btn',
      ref,
      onClick,
      disabled: !onClick || !!rest['aria-label'],
      title: !onClick || rest['aria-label'] ? 'Isolated host' : undefined,
      ...Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith('aria-'))),
    },
    children,
  );
const sw = ({ checked, onChange, ariaLabel }) =>
  el('button', {
    className: 'base-switch',
    role: 'switch',
    'aria-checked': !!checked,
    'aria-label': ariaLabel,
    onClick: () => onChange?.(!checked),
  });
const section = ({ children, className = '' }) =>
  el('div', { className: 'native-block ' + className }, children);
const nullMenu = () => null;
Object.assign(mock, {
  Wm8S: { w: () => intl, s: label, z: id, Y: id },
  KQsa: {
    y: (t) => t?.testValue ?? null,
    g: () => store,
    u: () => null,
    B: () => ({ testValue: { data: [], isPending: false } }),
    L: id,
  },
  fsOb: { L: id, W: () => null },
  blRf: { L: () => null, N: () => null },
  WSBH: { Z: () => false },
  RyI3: { e: {} },
  jl07: {
    T: ({ options, selectedId, onSelect }) =>
      el(
        'div',
        { className: 'lab-motion' },
        ...options.map((o) =>
          el(
            'button',
            { key: o.id, onClick: () => onSelect(o.id), 'aria-pressed': o.id === selectedId },
            o.label,
          ),
        ),
      ),
  },
  K9HU: { u: {} },
  wjVs: { _: () => none },
  zi5V: {
    gI: { sans: { min: 8, max: 24 }, code: { min: 8, max: 24 } },
    yc: { CODEX: 'codex' },
    jd: prefs,
    CG: prefs,
    Ai: () => ({ key: 'highContrast' }),
  },
  U8qn: {
    i: (o) => memory[o?.key],
    P: async (_, o, x) => {
      memory[o.key] = x;
      redraw();
    },
  },
  dsv6: {
    m: () => ({ id: 'appearance-accessibility', title: { defaultMessage: 'Contrast' } }),
    V: () => [],
  },
  IrJv: { g: none },
  gtRn: { P: () => memory.theme, _: modeName },
  o90R: {
    R: useTheme,
    b: (_, key) => {
      memory.theme = key;
      redraw();
    },
  },
  i2sC: {
    m: ({ content, children }) =>
      R.isValidElement(children)
        ? R.cloneElement(children, { title: typeof content === 'string' ? content : undefined })
        : children,
  },
  tUnq: { YW: () => ({ state: 'ready' }), w: () => false },
  mIrB: { $: btn },
  krsY: { t: section },
  fbbA: { l: sw },
  zeOu: new Proxy(
    { K4: icon('⌃'), Hq: icon('⌄'), M: icon('↓'), U0: icon('⧉') },
    { get: (o, k) => o[k] || none },
  ),
  G6yb: {
    A: ({ triggerButton }) => triggerButton ?? null,
    m: new Proxy({}, { get: () => nullMenu }),
  },
  R60d: {
    v: ({ children, leadingVisual, settingLabel }) =>
      el(
        'button',
        { className: 'base-select', 'aria-label': settingLabel, disabled: true },
        leadingVisual,
        children,
        el('span', null, '⌄'),
      ),
  },
  vHUw: { x: R.createContext(null) },
  ltd0: { P: () => el('span', { className: 'base-swatch' }, 'Aa') },
  xqfF: { R: pass, H: pass, E: none, O: pass, c: pass },
  R9U2: { L: pass, l: ({ triggerContent }) => triggerContent },
  w5yu: { p: ({ variant, ...p }) => el('input', p) },
  iipA: { _: (v) => (typeof v === 'string' ? v : null) },
  pvTN: { C: (v) => v, s: id },
  WZfc: { y: none },
  nVmK: { X: () => false },
  bRpw: { W: btn, h: none, A: pass },
  b50I: { j: none },
  ji7G: { O: { testValue: { isPending: false } }, S: [], s: [] },
  gJRY: { y: false },
  yRbH: { e: () => null },
  fF0h: { u: { options: [] } },
  EyQg: { appServices: {} },
  J3me: { appServices: {} },
  RKDH: {},
  w0hw: {},
  K06E: { s: () => {} },
  ZCez: () => {},
  GAvv: { M: null },
  WXJf: { E: async () => false },
});
export function newAppearance(target) {
  const Component = lib('Ytra').$,
    root = lib('V69c').createRoot(target);
  let disposed = false;
  redraw = () => {
    if (disposed) return;
    document.documentElement.dataset.base = modeName();
    document.documentElement.classList.toggle('dark', modeName() === 'dark');
    root.render(el(Component, { key: memory.theme }));
  };
  redraw();
  return {
    unmount() {
      disposed = true;
      root.unmount();
    },
    get mode() {
      return memory.theme;
    },
    used: [...cache.keys()],
  };
}
