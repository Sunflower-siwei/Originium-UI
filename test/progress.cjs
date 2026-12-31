'use strict';
const assert = require('node:assert/strict');

async function checkProgress(page) {
  const result = await page.evaluate(() => {
    const panel = document.createElement('div');
    const saved = originium.picker.look;
    const rows = [];
    const label = 'Checking recent files';
    panel.innerHTML = `
      <div data-turn-key="fixture" data-turn-activity-window>
        <button data-turn-disclosure-button>
          <span class="cadencedShimmer-uMTG1d relative inline-block" id="progress-label">
            <span>${label}</span>
            <span aria-hidden="true" class="cadencedShimmerSweep-ICUAVH">
              <span class="cadencedShimmerHighlight-VcX29h">${label}</span>
            </span>
          </span>
        </button>
        <span class="loading-shimmer-pure-text text-size-chat" role="status">${label}</span>
        <span class="working-indicator-label">
          <span class="loading-shimmer-pure-text loading-shimmer-subtle">${label}</span>
        </span>
        <span class="loading-shimmer-pure-text loading-shimmer-on-color">Badge</span>
      </div>
      <span class="loading-shimmer-pure-text">Unrelated content</span>`;
    document.getElementById('answer').append(panel);
    const read = (selector) => getComputedStyle(panel.querySelector(selector));
    const sample = () => ({
      base: read('#progress-label > span').color,
      peak: read('.cadencedShimmerHighlight-VcX29h').color,
      status: read('[role=status]').backgroundColor,
      gradient: read('[role=status]').backgroundImage,
      working: read('.loading-shimmer-subtle').backgroundColor,
    });
    const luminance = (colour) => {
      // Read the resolved sRGB value even when the client returns CSS color().
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = ctx.getImageData(0, 0, 1, 1).data;
      if (alpha !== 255) throw Error('Translucent progress colour ' + colour);
      const linear = (x) => (x <= 10 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    try {
      for (const mode of ['light', 'dark']) {
        panel.dataset.theme = mode;
        originium.picker.select('original');
        const stock = sample();
        for (const look of ['ef', 'rl', 'ri']) {
          originium.picker.select(look);
          const root = getComputedStyle(document.documentElement);
          const bg = luminance(root.getPropertyValue('--oi-base').trim());
          const paint = sample();
          const ratios = ['base', 'peak', 'status', 'working'].map((part) => {
            const fg = luminance(paint[part]);
            return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
          });
          const exclusions = ['.loading-shimmer-on-color', ':scope > span'].map(
            (s) =>
              read(s).getPropertyValue('--shimmer-text-secondary').trim() !==
              read('[role=status]').getPropertyValue('--shimmer-text-secondary').trim(),
          );
          rows.push({
            mode,
            look,
            ratios,
            distinct: paint.base !== paint.peak,
            gradient: paint.gradient.includes('linear-gradient'),
            exclusions,
          });
        }
        originium.picker.select('original');
        if (JSON.stringify(sample()) !== JSON.stringify(stock))
          throw Error('Original paint changed');
      }
      return rows;
    } finally {
      panel.remove();
      originium.picker.select(saved);
    }
  });
  for (const row of result) {
    assert(row.distinct && row.gradient, 'Sweep should remain visible');
    assert(Math.min(...row.ratios) >= 4.5, JSON.stringify(row));
    assert(row.exclusions.every(Boolean), 'An unrelated shimmer was repainted');
  }
  return Math.min(...result.flatMap((r) => r.ratios)).toFixed(2);
}
module.exports = { checkProgress };
