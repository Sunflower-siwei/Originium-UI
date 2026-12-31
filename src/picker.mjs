// A removable view layer. It owns no transport or application account.
export const looks = ['original', 'ri', 'rl', 'ef'];
const labels = { original: 'Original', ri: 'Rhodes Island', rl: 'Rhine Lab', ef: '终末地工业' };
const initial = () => ({
  background: true,
  emblem: true,
  speed: true,
  usage: true,
  opacity: 88,
  startup: true,
});
export function enhance({
  shell,
  panel,
  styles,
  art = {},
  onChange = () => {},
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
      speed: false,
      usage: false,
      opacity: 0,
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
      for (const field of ['background', 'emblem', 'speed', 'usage'])
        if (typeof opt[field] === 'boolean') choices[k][field] = opt[field];
      if (Number.isFinite(opt.opacity))
        choices[k].opacity = Math.max(0, Math.min(100, opt.opacity));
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
    ['background', 'emblem', 'speed', 'usage']
      .map(
        (k) =>
          '<button class="switch-line" data-option="' +
          k +
          '" type="button" role="switch"><span></span><i></i></button>',
      )
      .join('') +
    '<label class="strength"><span>Opacity</span><input type="range" value="88" min="0" max="100" step="1" aria-label="Background opacity"><output>88%</output></label></div>' +
    '<div class="enh-startup"><button type="button" class="switch-line" role="switch" data-option="startup"><span></span><i></i></button>' +
    '<button type="button" data-preview><svg width="12" height="12" aria-hidden="true" viewBox="0 0 12 12"><path fill="currentColor" d="M2 1l9 5-9 5Z"/></svg><span></span></button></div>' +
    '<button type="button" role="switch" class="switch-line" data-motion-policy hidden><span></span><i></i></button>';
  area.innerHTML = markup;
  for (const k of looks) {
    if (art[k + '-mark']) area.querySelector('.' + k + '-mark').classList.add('has-image');
  }
  const radio = [...area.querySelectorAll('[data-look]')],
    switches = [...area.querySelectorAll('[data-option]')];
  const range = area.querySelector('input'),
    out = area.querySelector('output');
  const preview = area.querySelector('[data-preview]'),
    motionPolicy = area.querySelector('[data-motion-policy]');
  const isNative = () => look === 'original';
  function previewState() {
    const cn = look === 'ef';
    preview.querySelector('span').textContent = cn ? '预览' : 'Preview';
    motionPolicy.hidden = !reducedMotion();
    motionPolicy.querySelector('span').textContent = cn
      ? '减少动态效果时仍允许 LAB 启动动画'
      : 'Allow LAB startup animations with reduced motion';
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
      b.setAttribute('aria-checked', String(!missing && f[k]));
    }
    range.disabled = !f.background || !art[look];
    range.value = f.opacity;
    out.textContent = f.opacity + '%';
    range.previousElementSibling.textContent = cn ? '不透明度' : 'Opacity';
    if (isNative()) {
      shell.style.removeProperty('--oi-opacity');
      delete shell.dataset.oiWall;
      delete shell.dataset.oiEmblem;
    } else {
      shell.style.setProperty('--oi-opacity', String(f.opacity / 100));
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
      ['background', 'emblem', 'speed', 'usage', 'startup'].includes(field) &&
      typeof value === 'boolean'
    )
      choices[look][field] = value;
    else if (field === 'opacity' && Number.isFinite(value))
      choices[look].opacity = Math.max(0, Math.min(100, value));
    else return;
    save();
    paint(field !== 'opacity' && field !== 'startup');
  }
  area.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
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
  range.addEventListener('input', () => update('opacity', Number(range.value)));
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
      removed = true;
      wrap.remove();
      delete shell.dataset.originium;
      delete shell.dataset.oiWall;
      delete shell.dataset.oiEmblem;
      shell.style.removeProperty('--oi-opacity');
      onChange('original', { ...choices.original });
    },
  };
}
