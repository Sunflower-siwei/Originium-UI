(() => {
  let badge = document.getElementById('originium-lab-id');
  if (!badge && document.body) {
    badge = document.createElement('aside');
    badge.id = 'originium-lab-id';
    badge.setAttribute('aria-label', 'Isolated LAB');
    badge.style.cssText =
      'position:fixed!important;z-index:2147483600!important;left:50%!important;top:4px!important;transform:translateX(-50%)!important;padding:4px 12px!important;border:1px solid #77efff!important;background:#102837!important;color:#87eafe!important;border-radius:4px!important;pointer-events:none!important;font:600 11px/14px Segoe UI,sans-serif!important;letter-spacing:1.2px!important;white-space:nowrap!important;';
    badge.textContent = 'LAB   /   ISOLATED';
    document.body.append(badge);
  }
  return {
    lab: !!badge?.offsetWidth,
    shell: !!document.querySelector('[data-app-shell-page-surface]'),
  };
})();
