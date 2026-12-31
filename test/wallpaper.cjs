'use strict';
const assert = require('node:assert/strict');

// The activated lab thread has no account data. Supply only the geometry of
// the chat lane, including a parked sidebar and unrelated footer.
async function checkWallpaper(page) {
  const viewport = page.viewportSize();
  try {
    await page.setViewportSize({ width: 1440, height: 760 });
    const rows = await page.evaluate(async () => {
      const html = document.documentElement;
      const shell = document.querySelector('[data-app-shell-page-surface]');
      const ambient = document.getElementById('originium-ambient');
      const saved = {
        zoom: html.style.zoom,
        look: originium.picker.look,
        wall: html.dataset.oiWall,
        mark: html.dataset.oiEmblem,
      };
      const previous = Array.from(shell.children, (el) => [el, el.hidden]);
      const fixture = document.createElement('div');
      fixture.id = 'oi-wall-fixture';
      fixture.innerHTML = `
   <style>
    #oi-wall-fixture{--left:260px;--right:300px;--gap:64px}
    #oi-wall-fixture [hidden]{display:none!important}
    #oi-wall-fixture [data-sidebar-navigation-root]{position:fixed;left:0;top:0;bottom:0;width:var(--left)}
    #oi-wall-fixture [data-app-shell-titlebar]{position:fixed;top:36px;height:46px;left:0;right:0}
    #oi-wall-fixture .lane,#oi-wall-fixture .body,#oi-wall-fixture .footer{position:fixed;left:var(--left);right:var(--right);top:36px;height:46px}
    #oi-wall-fixture .body{top:82px;bottom:0;height:auto}
    #oi-wall-fixture .footer{top:auto;bottom:0;height:76px}
    #oi-wall-fixture .summary{position:absolute;inset:0 0 0 auto;width:var(--right)}
    #oi-wall-fixture [data-composer-body]{position:absolute;inset:6px var(--gap)}
   </style>
   <div data-sidebar-navigation-root aria-hidden="true" style="width:640px"></div>
   <div data-app-shell-titlebar hidden style="height:94px"></div>
   <div data-app-shell-main-titlebar class="lane" style="right:560px"></div>
   <div class="rail"><div data-sidebar-navigation-root></div></div>
   <div data-app-shell-titlebar class="bar">
     <div data-app-shell-main-titlebar class="lane" style="left:1000px"></div>
     <div data-app-shell-main-titlebar class="lane primary"></div>
     <div data-app-shell-panel-header class="summary"></div>
   </div>
   <div data-app-shell-main-pane class="body"></div>
   <div data-thread-scroll-footer class="footer" inert style="right:540px"></div>
   <div data-thread-scroll-footer class="footer" style="left:1000px;right:0"><div data-composer-body></div></div>
   <div data-thread-scroll-footer class="footer valid"><div data-composer-body></div></div>`;
      const find = (s) => fixture.querySelector(s);
      const change = (k, n) => fixture.style.setProperty('--' + k, n + 'px');
      const resize = () => window.dispatchEvent(new Event('resize'));
      const settle = async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      };
      const results = [];
      function measure(name) {
        const b = ambient.getBoundingClientRect(),
          row = find('.bar').getBoundingClientRect(),
          lane = find('.valid').getBoundingClientRect();
        const marker = getComputedStyle(ambient, '::after');
        const gap = lane.right - find('.valid [data-composer-body]').getBoundingClientRect().right;
        const extent =
          (parseFloat(marker.width) + parseFloat(marker.right)) * ambient.currentCSSZoom;
        results.push({
          name,
          left: b.left - lane.left,
          right: b.right - lane.right,
          top: b.top - row.bottom,
          bottom: b.bottom - innerHeight,
          gap,
          extent,
          passive: getComputedStyle(ambient).pointerEvents === 'none',
        });
      }
      try {
        for (const [el] of previous) el.hidden = true;
        shell.prepend(fixture);
        for (const look of ['ri', 'rl', 'ef']) {
          originium.picker.select(look);
          // Exercise marker dimensions even on a checkout without local artwork.
          html.dataset.oiWall = 'on';
          html.dataset.oiEmblem = 'on';
          for (const scale of [0.8, 1.25, 1.5, 1]) {
            html.style.zoom = String(scale);
            resize();
            measure(look + '/' + scale);
          }
        }
        change('left', 368);
        change('right', 415);
        await settle();
        measure('drag-without-window-resize');
        change('gap', 16);
        await settle();
        measure('narrow-gutter');
        find('.rail').inert = true;
        find('.rail > div').style.width = '368px';
        change('left', 0);
        change('gap', 92);
        await settle();
        measure('parked-sidebar');
        find('.body').hidden = true;
        find('.primary').hidden = true;
        find('.summary').hidden = true;
        await settle();
        measure('footer-only');
        find('.summary').hidden = false;
        find('.primary').hidden = false;
        find('.primary').style.right = '0';
        find('.valid').setAttribute('aria-hidden', 'true');
        await settle();
        const panel = find('.summary').getBoundingClientRect(),
          layer = ambient.getBoundingClientRect();
        if (Math.abs(layer.right - panel.left) > 0.1)
          throw Error('Wallpaper reaches the right panel');
        find('.body').hidden = false;
        find('.body').setAttribute('data-app-shell-right-panel-full-width', 'true');
        await settle();
        if (ambient.getBoundingClientRect().width > 0.1)
          throw Error('Wallpaper on a full-width panel');
        originium.picker.select('original');
        if (
          ambient.style.getPropertyValue('--oi-start') ||
          ambient.style.getPropertyValue('--oi-mark-limit')
        )
          throw Error('Original retained wallpaper offsets');
        return results;
      } finally {
        html.style.zoom = saved.zoom;
        fixture.remove();
        for (const [el, hidden] of previous) el.hidden = hidden;
        originium.picker.select(saved.look);
        for (const [k, v] of [
          ['oiWall', saved.wall],
          ['oiEmblem', saved.mark],
        ]) {
          if (v == null) delete html.dataset[k];
          else html.dataset[k] = v;
        }
        resize();
      }
    });
    for (const row of rows) {
      assert(
        row.passive &&
          Math.max(
            Math.abs(row.left),
            Math.abs(row.right),
            Math.abs(row.top),
            Math.abs(row.bottom),
          ) < 0.1,
        JSON.stringify(row),
      );
      assert(row.extent <= row.gap + 0.1, JSON.stringify(row));
    }
    return rows.length;
  } finally {
    await page.setViewportSize(viewport);
  }
}
module.exports = { checkWallpaper };
