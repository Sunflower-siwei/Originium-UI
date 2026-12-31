// Four short, silent startup transitions. The three team marks are optional.
// No images are downloaded or captured from the desktop.
export const motionDuration = Object.freeze({ original: 1100, ri: 1620, rl: 1600, ef: 1550 });
export function reducedMotion() {
  return (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!document.querySelector(
      'html[data-reduced-motion=true],body[data-reduced-motion=true],[data-app-shell-page-surface][data-reduced-motion=true]',
    )
  );
}
// Codex glyph from LobeHub Icons, MIT. See assets/licenses.txt.
// The three optional PNGs are read only from local artwork at runtime.
const motionScene = {
  original: `<g class="original-inner" fill="currentColor">
  <g transform="translate(145 126) scale(2.8)">
    <g class="product-symbol" data-symbol="original">
      <path fill-rule="evenodd" d="M8.086.457a6.105 6.105 0 013.046-.415c1.333.153 2.521.72 3.564 1.7a.117.117 0 00.107.029c1.408-.346 2.762-.224 4.061.366l.063.03.154.076c1.357.703 2.33 1.77 2.918 3.198.278.679.418 1.388.421 2.126a5.655 5.655 0 01-.18 1.631.167.167 0 00.04.155 5.982 5.982 0 011.578 2.891c.385 1.901-.01 3.615-1.183 5.14l-.182.22a6.063 6.063 0 01-2.934 1.851.162.162 0 00-.108.102c-.255.736-.511 1.364-.987 1.992-1.199 1.582-2.962 2.462-4.948 2.451-1.583-.008-2.986-.587-4.21-1.736a.145.145 0 00-.14-.032c-.518.167-1.04.191-1.604.185a5.924 5.924 0 01-2.595-.622 6.058 6.058 0 01-2.146-1.781c-.203-.269-.404-.522-.551-.821a7.74 7.74 0 01-.495-1.283 6.11 6.11 0 01-.017-3.064.166.166 0 00.008-.074.115.115 0 00-.037-.064 5.958 5.958 0 01-1.38-2.202 5.196 5.196 0 01-.333-1.589 6.915 6.915 0 01.188-2.132c.45-1.484 1.309-2.648 2.577-3.493.282-.188.55-.334.802-.438.286-.12.573-.22.861-.304a.129.129 0 00.087-.087A6.016 6.016 0 015.635 2.31C6.315 1.464 7.132.846 8.086.457zm-.804 7.85a.848.848 0 00-1.473.842l1.694 2.965-1.688 2.848a.849.849 0 001.46.864l1.94-3.272a.849.849 0 00.007-.854l-1.94-3.393zm5.446 6.24a.849.849 0 000 1.695h4.848a.849.849 0 000-1.696h-4.848z"/>
      <rect x="11.7" y="14.4" width="6.9" height="2" class="unders"/>
    </g>
  </g>
  <text x="233" y="175" font-size="44" font-weight="580" letter-spacing="-2" class="word one" textLength="158" lengthAdjust="spacingAndGlyphs">ChatGPT</text>
  <path class="slash" d="M431 140l-12 41" stroke="currentColor" stroke-opacity=".26" stroke-width="2.5"/>
  <text x="450" y="175" font-size="44" font-weight="580" letter-spacing="-2" class="word two" textLength="116" lengthAdjust="spacingAndGlyphs">Codex</text>
 </g>`,
  ri: `<g fill="none" stroke="currentColor" stroke-width="1.6" class="calibration">
  <path d="M62 86V66h20m556 0h20v20m0 148v20h-20m-556 0h-20v-20"/>
  <path d="M38 160h12m-6-6v12m626-6h12m-6-6v12M360 47v12m-6-6h12m-6 208v12m-6-6h12" opacity=".65"/>
 </g>
 <g transform="translate(89 75)">
  <g data-symbol="ri" class="ri-symbol" fill="#d7efff">
   <path d="M85 12 164 150H6Z" fill="none" stroke="currentColor" stroke-width="4"/>
   <path d="M68 70h8v8h6v-8h7v8h6v-8h8v18l-6 6 7 36H66l7-36-5-6Z"/>
   <path d="M85 110v20" stroke="#13232e" stroke-width="8" stroke-linecap="round"/>
  </g>
  <path class="ri-scan" d="M6 0H164" stroke="currentColor" stroke-width="2"/>
 </g>
 <path d="M281 104v113" stroke="currentColor" opacity=".32"/>
 <g class="rise">
   <text x="307" y="146" font-size="49" font-weight="650" letter-spacing="3.2" class="ri-name" textLength="310" lengthAdjust="spacingAndGlyphs" fill="#edf7ff">RHODES ISLAND</text>
   <text x="310" y="174" class="type" textLength="218" lengthAdjust="spacingAndGlyphs" fill="#8ddffd" font-size="14" letter-spacing="6.3">PHARMACEUTICAL</text>
 </g>
 <path d="M309 207H619" stroke="currentColor" opacity=".22"/>
 <path class="trace" pathLength="1" d="M309 207H414l10-7 10 7h10l9-20 12 44 11-35 6 11H619" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>
 <circle cx="619" cy="207" r="4" class="pulse-end" fill="currentColor"/>`,
  rl: `<g class="orbit-center">
   <g class="orbit" stroke="currentColor" stroke-width="1.6" fill="none">
    <path class="ring" pathLength="1" opacity=".65" d="M98 158a96 96 0 0 1 176-53"/>
    <path class="ring second" pathLength="1" opacity=".55" d="M290 158a96 96 0 0 1-176 53"/>
    <path d="M194 49v11m0 200v11M85 158h11m196 0h11" opacity=".5"/>
   </g>
   <g class="satellite"><circle cx="194" cy="62" r="6" fill="currentColor"/><circle cx="194" cy="254" r="5" fill="#87ae90"/></g>
   <g transform="translate(118 84)">
     <g data-symbol="rl" class="rl-symbol" fill="#16543e">
       <g fill="none" stroke="currentColor" stroke-width="3">
        <circle cx="46" cy="76" r="41"/><circle cx="106" cy="76" r="41"/>
       </g>
       <text x="46" y="87" text-anchor="middle" font-size="34" class="type">R</text>
       <text x="106" y="87" text-anchor="middle" font-size="34" class="type">L</text>
     </g>
   </g>
 </g>
 <g class="reveal" fill="currentColor">
  <text x="337" y="166" font-size="58" font-weight="580" letter-spacing="-2" class="rl-name" textLength="250" lengthAdjust="spacingAndGlyphs">Rhine Lab</text>
  <path class="rl-line" pathLength="1" d="M341 187h249" stroke="currentColor" stroke-width="1" opacity=".38"/>
  <g class="rl-ticks" stroke="currentColor" stroke-width="2"><path d="M341 197v6m9-6v6m9-6v6m9-6v6m9-6v6m9-6v6m9-6v6m9-6v6m9-6v6"/></g>
  <circle cx="590" cy="187" r="3.5" fill="currentColor"/>
 </g>`,
  ef: `<g transform="translate(77 59)">
   <g class="ef-symbol" data-symbol="ef" fill="#fff">
    <path d="M18 36h148l-12 41h-20l7-21H33L26 77H6ZM36 115l56 48 56-48h-27l-29 23-29-23Z"/>
    <text x="92" y="111" text-anchor="middle" font-size="54" letter-spacing="3" class="type">EF</text>
   </g>
  </g>
  <path class="ef-divider" d="M284 93V203" stroke="#828582" stroke-width="1" opacity=".7"/>
  <g transform="translate(315 99)">
   <g class="press" fill="#fff" data-wordmark="ef">
    <text x="166" y="51" font-size="56" text-anchor="middle" font-weight="800" letter-spacing="8" class="ef-name" textLength="334" lengthAdjust="spacingAndGlyphs">终末地工业</text>
   </g>
  </g>
  <g class="ef-caption">
    <text x="316" y="194" font-size="15" font-weight="600" letter-spacing="8" class="type" textLength="336" lengthAdjust="spacingAndGlyphs" fill="#f4f5f1">ENDFIELD INDUSTRIES</text>
  </g>
  <g class="rail">
    <path d="M78 262H649" stroke="#4e5250" stroke-width="2"/>
    <path d="M78 262H649" stroke="currentColor" stroke-width="2" class="track" pathLength="1"/>
    <g fill="currentColor" transform="translate(0 256) skewX(-21)">
     <path class="plate a" d="M84 0h13v12H84z"/><path class="plate b" d="M103 0h13v12h-13z"/><path class="plate c" d="M122 0h13v12h-13z"/>
    </g>
  </g>`,
};
const markSizes = { ri: [170, 170], rl: [152, 152], ef: [184, 184], wordmark: [338, 65] };
let maskId = 0;
function applyMark(scene, look, source) {
  if (
    !Object.hasOwn(markSizes, look) ||
    typeof source !== 'string' ||
    !source.startsWith('data:image/png;base64,')
  )
    return;
  const ns = 'http://www.w3.org/2000/svg',
    [width, height] = markSizes[look],
    layer = scene.querySelector(look === 'wordmark' ? '[data-wordmark]' : '[data-symbol]');
  const id = 'oi-mask-' + ++maskId;
  const mask = document.createElementNS(ns, 'mask'),
    pic = document.createElementNS(ns, 'image'),
    rect = document.createElementNS(ns, 'rect');
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('mask-type', 'alpha');
  mask.id = id;
  const fallback = Array.from(layer.childNodes);
  pic.addEventListener(
    'load',
    () => {
      layer.dataset.localMark = 'ready';
    },
    { once: true },
  );
  pic.addEventListener(
    'error',
    () => {
      layer.replaceChildren(...fallback);
      layer.dataset.localMark = 'fallback';
    },
    { once: true },
  );
  if (look === 'wordmark') pic.setAttribute('preserveAspectRatio', 'xMidYMin slice');
  pic.setAttribute('href', source);
  for (const n of [mask, pic, rect]) {
    n.setAttribute('x', '0');
    n.setAttribute('y', '0');
    n.setAttribute('width', String(width));
    n.setAttribute('height', String(height));
  }
  mask.append(pic);
  rect.setAttribute('mask', 'url(#' + id + ')');
  layer.replaceChildren(mask, rect);
  layer.dataset.localMark = 'loading';
}
export function createScene(look, css, { hold = false, requested = false, marks = {} } = {}) {
  if (!Object.hasOwn(motionScene, look)) throw Error('Unknown motion theme');
  const host = document.createElement('div'),
    shadow = host.attachShadow({ mode: 'open' });
  host.dataset.oiMotion = look;
  host.style.setProperty('--time', motionDuration[look] + 'ms');
  const style = document.createElement('style');
  style.textContent = css;
  const scene = document.createElement('div');
  scene.className = 'scene ' + look + (hold ? ' hold' : '') + (requested ? ' requested' : '');
  scene.innerHTML =
    '<svg viewBox="0 0 720 320" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
    motionScene[look] +
    '</svg>';
  applyMark(scene, look, marks[look]);
  if (look === 'ef') applyMark(scene, 'wordmark', marks.wordmark);
  shadow.append(style, scene);
  return host;
}
// The signed desktop page starts with the loader in #root, then reparents it
// while the editor mounts. Stay outside both React and the transparent body
// children. We never remove the app's status element or change its load flags.
export function beginDesktopStartup({ look, css, marks, fonts, allowMotion }) {
  const root = document.documentElement;
  const loader = '.startup-loader:not(.desktop-switch-loader)';
  const nativeLogo = loader + ' .startup-loader__logo[data-startup-surface]';
  const warning = () => document.querySelector(loader + ' .startup-loader__status:not([hidden])');
  if (globalThis.__oiEarly) return true;
  if (
    window.top !== window ||
    warning() ||
    globalThis.originium ||
    (!allowMotion && reducedMotion())
  )
    return 'skip';
  if (!root || !document.body || !document.head || !document.querySelector(nativeLogo))
    return document.readyState === 'loading' ? false : 'skip';
  const events = new AbortController(),
    signal = events.signal;
  const boot = createScene(look, css, { requested: allowMotion, marks });
  const style = document.createElement('style');
  style.id = 'originium-boot-style';
  style.textContent =
    fonts +
    '\nhtml:has(>#originium-boot) ' +
    nativeLogo +
    '{visibility:hidden!important}html:has(>#originium-boot) ' +
    nativeLogo +
    '::after{animation:none!important}';
  boot.id = 'originium-boot';
  boot.dataset.oiBoot = 'paused';
  boot.setAttribute('aria-hidden', 'true');
  boot.style.cssText +=
    ';position:fixed!important;inset:0!important;overflow:hidden!important;' +
    'opacity:1!important;z-index:2147483500!important;user-select:none!important;-webkit-app-region:no-drag!important';
  const start = performance.now();
  const state = { look, phase: 'waiting', at: Math.round(start) };
  let visibleAt = 0,
    uncoveredAt = 0,
    timer,
    fade,
    watchdog,
    monitor,
    ready = false,
    skip = false,
    frame = 0;
  function stop(reason = 'removed') {
    if (signal.aborted) return;
    events.abort();
    clearInterval(timer);
    clearTimeout(watchdog);
    clearTimeout(fade);
    monitor?.disconnect();
    cancelAnimationFrame(frame);
    boot.remove();
    style.remove();
    state.phase = reason;
    state.end = Math.round(performance.now());
  }
  function settle() {
    if (signal.aborted) return;
    if (
      warning() ||
      document.querySelector('input[type=password],dialog[open],[aria-modal=true][role=dialog]')
    )
      return stop('status');
    if (state.phase === 'leaving') return;
    if (!boot.isConnected || !style.isConnected) return stop('removed');
    if (document.hidden) return;
    const now = performance.now();
    if (!visibleAt) {
      visibleAt = now;
      state.phase = 'playing';
      boot.dataset.oiBoot = 'playing';
    }
    if (
      document.body?.hasAttribute('data-desktop-starting') ||
      document
        .querySelector(loader)
        ?.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    ) {
      uncoveredAt = 0;
      return;
    }
    if (!ready) {
      // Authentication, recovery and onboarding can replace the loader
      // without mounting a conversation. Never cover them waiting for a UI.
      if (!uncoveredAt) uncoveredAt = now;
      const chat =
        document.querySelector('[data-app-shell-page-surface]') &&
        document.querySelector('[data-sidebar-navigation-root]');
      if (now - uncoveredAt > (chat ? 2550 : 550)) stop('unavailable');
      return;
    }
    if (!skip && now - visibleAt < motionDuration[look] * 0.78) return;
    state.phase = 'leaving';
    clearInterval(timer);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (signal.aborted) return;
        const duration = skip ? 0 : 210;
        boot.style.setProperty('pointer-events', 'none', 'important');
        boot.style.setProperty('transition', 'opacity ' + duration + 'ms ease-out', 'important');
        boot.style.setProperty('opacity', '0', 'important');
        fade = setTimeout(() => stop(skip ? 'skipped' : 'finished'), duration + 20);
      });
    });
  }
  function requestSkip() {
    skip = true;
    for (const a of boot.shadowRoot.getAnimations()) {
      try {
        if (Number.isFinite(a.effect?.getTiming().iterations)) a.finish();
        else a.pause();
      } catch {}
    }
    settle();
  }
  const api = {
    state,
    stop,
    commit() {
      ready = true;
      settle();
    },
  };
  try {
    document.head.append(style);
    root.append(boot);
    if (!style.sheet || !boot.shadowRoot.querySelector('style')?.sheet) {
      stop('style-unavailable');
      return 'skip';
    }
    globalThis.__oiEarly = api;
    boot.addEventListener('click', requestSkip, { signal });
    addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') requestSkip();
      },
      { signal },
    );
    addEventListener('pagehide', () => stop('navigation'), { once: true, signal });
    document.addEventListener('visibilitychange', settle, { signal });
    monitor = new MutationObserver(settle);
    monitor.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['hidden', 'aria-modal', 'open', 'data-desktop-starting'],
    });
    timer = setInterval(settle, 65);
    // Revealing a sign-in, recovery view or an unexpected new layout is more
    // important than showing a logo. Never leave a failed controller on top.
    watchdog = setTimeout(() => stop('timeout'), 40000);
    settle();
    return true;
  } catch {
    stop('error');
    delete globalThis.__oiEarly;
    return 'skip';
  }
}
export function createStartup(css, marks = {}) {
  let clean = null,
    last = { phase: 'idle' };
  function stop(reason = 'removed') {
    if (clean) clean(reason);
  }
  function play(look, options = {}) {
    if (options.preview) globalThis.__oiEarly?.stop('preview');
    stop('replaced');
    const requested = options.allowMotion === true || options.preview === true;
    const exempt = requested && reducedMotion();
    let reason;
    if (!Object.hasOwn(motionDuration, look)) reason = 'unknown';
    else if (!options.enabled) reason = 'disabled';
    else if (!requested && reducedMotion()) reason = 'reduced';
    else if (document.hidden) reason = 'hidden';
    if (reason === 'hidden' && !options.preview) {
      // Electron may create the main frame while the native window is hidden.
      // Give it a short grace period. Never replay on a much later tab switch.
      const grace = 45000;
      const deadline = performance.now() + grace;
      last = { phase: 'waiting', look };
      function finish(why) {
        clearTimeout(expire);
        document.removeEventListener('visibilitychange', visible);
        clean = null;
        last = { phase: 'skipped', look, reason: why };
      }
      function visible() {
        if (document.hidden) return;
        finish('hidden');
        if (performance.now() < deadline) play(look, options);
      }
      const expire = setTimeout(() => finish('hidden'), grace);
      clean = finish;
      document.addEventListener('visibilitychange', visible);
      return true;
    }
    if (reason) {
      last = { phase: 'skipped', look, reason };
      return false;
    }
    const host = createScene(look, css, { requested, marks });
    host.id = 'originium-startup';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText +=
      ';position:fixed!important;inset:0!important;overflow:hidden!important;z-index:2147483500!important;user-select:none!important;cursor:pointer!important;-webkit-app-region:no-drag!important';
    const start = performance.now(),
      duration = motionDuration[look];
    last = { phase: 'playing', look, duration, preview: !!options.preview };
    const events = new AbortController(),
      signal = events.signal;
    const done = (why) => {
      if (signal.aborted) return;
      events.abort();
      clearTimeout(watchdog);
      host.remove();
      clean = null;
      last = { ...last, phase: why, elapsed: Math.round(performance.now() - start) };
    };
    clean = done;
    const watchdog = setTimeout(() => done('timeout'), duration + 500);
    host.shadowRoot.querySelector('.scene').addEventListener(
      'animationend',
      (e) => {
        if (e.animationName === 'oi-exit' && e.target === e.currentTarget) done('finished');
      },
      { signal },
    );
    host.addEventListener(
      'click',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        done('skipped');
      },
      { signal },
    );
    addEventListener(
      'keydown',
      (e) => {
        if (['Escape', 'Enter', ' '].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
        }
        done('skipped');
      },
      { capture: true, signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) done('hidden');
      },
      { signal },
    );
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
      'change',
      (e) => {
        if (e.matches && !exempt) done('reduced');
      },
      { signal },
    );
    const appMotion = new MutationObserver(() => {
      if (!exempt && reducedMotion()) done('reduced');
    });
    appMotion.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-reduced-motion'],
    });
    signal.addEventListener('abort', () => appMotion.disconnect(), { once: true });
    document.body.append(host);
    return true;
  }
  return {
    play,
    stop,
    get state() {
      return { ...last };
    },
  };
}
