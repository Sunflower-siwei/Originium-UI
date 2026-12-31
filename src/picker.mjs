// A removable view layer. It owns no transport or application account.
export const looks = ['original', 'ri', 'rl', 'ef'];
const labels = { original: 'Original', ri: 'Rhodes Island', rl: 'Rhine Lab', ef: '终末地工业' };
const initial = () => ({
  background: true,
  emblem: true,
  glass: false,
  speed: true,
  usage: true,
  context: true,
  opacity: 88,
  emblemOpacity: 34,
  startup: true,
});
export function enhance({
  shell,
  panel,
  styles,
  art = {},
  onChange = () => {},
  onDisable = () => {},
  onPreview = () => {},
  reducedMotion = () => false,
  allowStartupMotion = false,
  store = null,
}) {
  const key = 'originium-lab.v1';
  const choices = {
    ri: initial(),
    rl: initial(),
    ef: initial(),
    original: {
      background: false,
      emblem: false,
      glass: false,
      speed: false,
      usage: false,
      context: false,
      opacity: 0,
      emblemOpacity: 0,
      startup: true,
    },
  };
  let look = 'original',
    removed = false;
  try {
    const saved = JSON.parse(store?.getItem(key) ?? 'null');
    if (looks.includes(saved?.look)) look = saved.look;
    if (typeof saved?.allowStartupMotion === 'boolean')
      allowStartupMotion = saved.allowStartupMotion;
    for (const k of looks) {
      const opt = saved?.choices?.[k];
      if (!opt) continue;
      if (typeof opt.startup === 'boolean') choices[k].startup = opt.startup;
      if (k === 'original') continue;
      for (const field of ['background', 'emblem', 'speed', 'usage', 'context', 'glass'])
        if (typeof opt[field] === 'boolean') choices[k][field] = opt[field];
      for (const field of ['opacity', 'emblemOpacity'])
        if (Number.isFinite(opt[field]))
          choices[k][field] = Math.max(0, Math.min(100, Math.round(opt[field])));
    }
  } catch {}
  const wrap = document.createElement('section'),
    root = wrap.attachShadow({ mode: 'open' }),
    css = document.createElement('style');
  wrap.id = 'originium-picker';
  css.textContent = styles;
  const area = document.createElement('div');
  root.append(css, area);
  area.className = 'enh-selector';
  area.setAttribute('aria-label', 'Interface theme');
  area.dataset.oi = 'picker';
  const markup =
    '<div class="enh-label"><b>Interface theme</b><span>LOCAL</span></div><div class="enh-cards" role="radiogroup" aria-label="Interface theme">' +
    looks
      .map(
        (k) =>
          '<button type="button" role="radio" data-look="' +
          k +
          '" aria-label="' +
          labels[k] +
          '"><span class="card-img">' +
          ('<span class="mark ' +
            k +
            '-mark">' +
            { original: 'Aa', ri: 'R.I.', rl: 'RL', ef: 'EF' }[k] +
            '</span>') +
          '<i>' +
          '✓' +
          '</i></span><span class="card-title">' +
          labels[k] +
          '</span></button>',
      )
      .join('') +
    '</div><div class="enh-options">' +
    ['background', 'emblem', 'glass', 'speed', 'usage', 'context']
      .map(
        (k) =>
          '<button class="switch-line" data-option="' +
          k +
          '" type="button" role="switch"><span></span><i></i></button>',
      )
      .join('') +
    '<div class="levels">' +
    '<label class="strength"><span>Background opacity</span><input data-level="opacity" type="range" value="88" min="0" max="100" step="1" aria-label="Background opacity"><output>88%</output></label>' +
    '<label class="strength"><span>Logo opacity</span><input data-level="emblemOpacity" type="range" value="34" min="0" max="100" step="1" aria-label="Logo opacity"><output>34%</output></label>' +
    '</div></div>' +
    '<div class="enh-startup">' +
    '<button type="button" class="switch-line" role="switch" data-option="startup"><span></span><i></i></button>' +
    '<button type="button" data-preview><svg width="12" height="12" aria-hidden="true" viewBox="0 0 12 12"><path fill="currentColor" d="M2 1l9 5-9 5Z"/></svg><span></span></button></div>' +
    '<button type="button" role="switch" class="switch-line" data-motion-policy hidden><span></span><i></i></button>' +
    '<div class="enh-stop"><small></small><button type="button" data-disable></button></div>';
  area.innerHTML = markup;
  if (!onDisable) area.querySelector('.enh-stop').hidden = true;
  for (const k of looks) {
    if (art[k + '-mark']) area.querySelector('.' + k + '-mark').classList.add('has-image');
  }
  const radio = [...area.querySelectorAll('[data-look]')],
    switches = [...area.querySelectorAll('[data-option]')];
  const levels = [...area.querySelectorAll('input[data-level]')];
  const preview = area.querySelector('[data-preview]'),
    motionPolicy = area.querySelector('[data-motion-policy]');
  const isNative = () => look === 'original';
  const solid = matchMedia('(forced-colors: active), (prefers-contrast: more)');
  // Glass is off by default. Only an explicit, per-theme choice enables it.
  const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
  const glass = area.querySelector('[data-option=glass]');
  function glassState() {
    const cn = look === 'ef';
    const blocked = solid.matches || !CSS.supports('backdrop-filter', 'blur(1px)');
    const on = !isNative() && !blocked && choices[look].glass;
    glass.hidden = isNative();
    glass.disabled = blocked;
    glass.title = blocked
      ? cn
        ? '当前显示设置要求使用不透明界面'
        : 'Solid surfaces are required by the current display settings'
      : cn
        ? '为输入框、菜单和顶部仪表添加轻微的背景模糊'
        : 'Soften the background behind the composer, menus and metrics';
    if (!blocked && reducedTransparency.matches)
      glass.title += cn
        ? '。打开后仅本主题使用透明效果，不修改系统设置。'
        : '. Enabling this effect overrides reduced transparency only for this theme.';
    glass.setAttribute('aria-checked', String(on));
    if (on) shell.dataset.oiGlass = 'on';
    else delete shell.dataset.oiGlass;
  }
  solid.addEventListener('change', glassState);
  reducedTransparency.addEventListener('change', glassState);
  function previewState() {
    const cn = look === 'ef';
    preview.querySelector('span').textContent = cn ? '预览' : 'Preview';
    motionPolicy.hidden = !reducedMotion();
    motionPolicy.querySelector('span').textContent = cn
      ? '减少动态效果时仍允许启动动画'
      : 'Allow startup animations with reduced motion';
    motionPolicy.setAttribute('aria-checked', String(allowStartupMotion));
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', previewState);
  const motionWatcher = new MutationObserver(previewState);
  motionWatcher.observe(shell, {
    subtree: true,
    attributes: true,
    attributeFilter: ['data-reduced-motion'],
  });
  function save() {
    try {
      store?.setItem(key, JSON.stringify({ look, choices, allowStartupMotion }));
    } catch {}
  }
  function mount() {
    if (removed) return;
    const row = panel.querySelector('[data-settings-search-entry="appearance-mode"]');
    if (
      !row ||
      !panel.querySelector(
        '[data-settings-search-entry="appearance-theme"],[data-settings-search-entry="appearance-theme-light"],[data-settings-search-entry="appearance-theme-dark"]',
      )
    ) {
      if (wrap.isConnected) wrap.remove();
      return;
    }
    if (row.previousElementSibling !== wrap) row.before(wrap);
  }
  function paint(emit = true) {
    if (removed) return;
    const f = choices[look],
      cn = look === 'ef';
    if (isNative()) delete shell.dataset.originium;
    else shell.dataset.originium = look;
    area.querySelector('.enh-label b').textContent = cn ? '界面主题' : 'Interface theme';
    area.querySelector('.enh-options').hidden = isNative();
    area.querySelector('[data-disable]').textContent = cn ? '停用增强层' : 'Disable enhancement';
    area.querySelector('.enh-stop small').textContent = cn
      ? '立即恢复原版界面。下次可从增强版快捷方式重新启用。'
      : 'Restore the built-in interface. Use the Originium shortcut to enable it again.';
    previewState();
    radio.forEach((b) => {
      const on = b.dataset.look === look;
      b.tabIndex = on ? 0 : -1;
      b.setAttribute('aria-checked', String(on));
    });
    for (const b of switches) {
      const k = b.dataset.option;
      b.firstChild.textContent = {
        background: cn ? '背景图' : 'Background',
        emblem: cn ? '组织标志' : 'Emblem',
        speed: 'Token speed',
        usage: 'Usage limit',
        context: 'Context',
        glass: cn ? '毛玻璃' : 'Frosted glass',
        startup: cn ? '启动动画' : 'Startup animation',
      }[k];
      const missing =
        (k === 'background' && !art[look]) || (k === 'emblem' && !art[look + '-mark']);
      b.disabled = missing;
      b.title = missing
        ? cn
          ? '请先在 local-art 放入本地贴图'
          : 'Add a local WebP in local-art to enable this option'
        : '';
      if (k === 'usage') b.title = cn ? '显示账户的共享额度' : 'Show the shared account allowance';
      if (k === 'context')
        b.title = cn
          ? '显示当前会话的上下文用量。EST 仅估算已加载的对话文字，无法推断窗口上限。'
          : 'Current context use. EST counts loaded conversation text locally, without assuming a limit.';
      b.setAttribute('aria-checked', String(!missing && f[k]));
    }
    glassState();
    for (const range of levels) {
      const name = range.dataset.level;
      const logo = name === 'emblemOpacity';
      const caption = logo
        ? cn
          ? '标志不透明度'
          : 'Logo opacity'
        : cn
          ? '背景不透明度'
          : 'Background opacity';
      range.disabled = logo ? !f.emblem || !art[look + '-mark'] : !f.background || !art[look];
      range.value = f[name];
      range.nextElementSibling.textContent = f[name] + '%';
      range.previousElementSibling.textContent = caption;
      range.setAttribute('aria-label', caption);
      range.setAttribute('aria-valuetext', f[name] + '%');
    }
    if (isNative()) {
      shell.style.removeProperty('--oi-opacity');
      shell.style.removeProperty('--oi-logo-opacity');
      delete shell.dataset.oiWall;
      delete shell.dataset.oiEmblem;
    } else {
      shell.style.setProperty('--oi-opacity', String(f.opacity / 100));
      shell.style.setProperty('--oi-logo-opacity', String(f.emblemOpacity / 100));
      shell.dataset.oiWall = f.background && art[look] ? 'on' : 'off';
      shell.dataset.oiEmblem = f.emblem && art[look + '-mark'] ? 'on' : 'off';
    }
    if (emit) onChange(look, { ...f });
  }
  function select(value) {
    if (removed || !looks.includes(value) || value === look) return;
    look = value;
    save();
    paint();
  }
  function update(field, value) {
    if ((isNative() && field !== 'startup') || removed) return;
    if (
      ['background', 'emblem', 'speed', 'usage', 'context', 'glass', 'startup'].includes(field) &&
      typeof value === 'boolean'
    )
      choices[look][field] = value;
    else if (['opacity', 'emblemOpacity'].includes(field) && Number.isFinite(value))
      choices[look][field] = Math.max(0, Math.min(100, Math.round(value)));
    else return;
    save();
    paint(!['opacity', 'emblemOpacity', 'glass', 'startup'].includes(field));
  }
  area.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-disable')) {
      onDisable?.();
      return;
    }
    if (b === motionPolicy) {
      allowStartupMotion = !allowStartupMotion;
      save();
      previewState();
    }
    if (b === preview && !preview.disabled) onPreview(look);
    if (b.dataset.look) select(b.dataset.look);
    if (b.dataset.option) update(b.dataset.option, !choices[look][b.dataset.option]);
  });
  area.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-look]');
    if (!b) return;
    const ix = radio.indexOf(b),
      k = e.key,
      n = radio.length;
    const next = {
      ArrowRight: (ix + 1) % n,
      ArrowDown: (ix + 1) % n,
      ArrowLeft: (ix + n - 1) % n,
      ArrowUp: (ix + n - 1) % n,
      Home: 0,
      End: n - 1,
    }[k];
    if (next !== undefined) {
      e.preventDefault();
      select(looks[next]);
      radio[next].focus();
    }
  });
  for (const range of levels)
    range.addEventListener('input', () => update(range.dataset.level, Number(range.value)));
  const watcher = new MutationObserver(() => {
    if (
      wrap.isConnected ||
      wrap.nextElementSibling ||
      panel.querySelector('[data-settings-search-entry="appearance-mode"]')
    )
      mount();
  });
  watcher.observe(panel, { childList: true, subtree: true });
  mount();
  paint();
  return {
    mount,
    select,
    update,
    wrap,
    get look() {
      return look;
    },
    get allowStartupMotion() {
      return allowStartupMotion;
    },
    get options() {
      return { ...choices[look] };
    },
    remove() {
      watcher.disconnect();
      motion.removeEventListener('change', previewState);
      motionWatcher.disconnect();
      solid.removeEventListener('change', glassState);
      reducedTransparency.removeEventListener('change', glassState);
      delete shell.dataset.oiGlass;
      removed = true;
      wrap.remove();
      delete shell.dataset.originium;
      delete shell.dataset.oiWall;
      delete shell.dataset.oiEmblem;
      shell.style.removeProperty('--oi-opacity');
      shell.style.removeProperty('--oi-logo-opacity');
      onChange('original', { ...choices.original });
    },
  };
}
