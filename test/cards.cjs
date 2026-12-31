'use strict';
const assert = require('node:assert/strict');

// Reproduce a native response with prose, a solid card and an independent plot.
// Only the anonymous structure and test labels are supplied by the fixture.
async function checkCards(page) {
  const results = await page.evaluate(() => {
    const panel = document.createElement('div'),
      saved = originium.picker.look;
    panel.innerHTML = `
    <div data-chatgpt-assistant-response>
     <div data-chatgpt-selection-conversation-id="test">
      <div data-markdown-text-style="assistant-message">
       <p id="prose">Summary <a href="#a">link</a></p>
       <table><tbody><tr><td>Plain table</td></tr></tbody></table>
       <div id="slot">
        <div data-dil-response data-d-direction="col" class="DilRenderer-qUxnfl DilResponseRoot-shny72">
         <div data-d-component="card" data-d-variant="default" data-d-direction="col"
           class="Box-DEIPHl Card-xIIqif" style="transition:none;padding:16px">
          <h3 data-d-component="title" data-d-text-flow class="TextBase-s1v_Bw Title-MciRoj">Distribution</h3>
          <div data-d-component="box" data-d-direction="row" class="Box-DEIPHl">
           <span data-d-component="text" data-d-text-flow class="TextBase-s1v_Bw Text-UWq4zM" id="key">Group A</span>
           <span data-d-component="text" data-d-text-flow class="TextBase-s1v_Bw Text-UWq4zM" id="score" style="--text-base-color:var(--color-text-primary)">3</span>
           <span data-d-component="text" class="TextBase-s1v_Bw Text-UWq4zM" id="sum" style="color:var(--color-text-secondary)">Total</span>
           <span id="unit" style="color:var(--color-text-tertiary)">points</span>
          </div>
          <div data-d-component="box" class="Box-DEIPHl" id="plot">
           <span data-d-component="text" class="TextBase-s1v_Bw Text-UWq4zM" id="tick">Axis</span>
           <svg width="18" height="8"><rect width="18" height="8" fill="#3373cc"/></svg>
          </div>
          <a href="#b" style="color:#1766a3"><span>Details</span></a>
          <span data-d-component="text" id="semantic" style="color:#be6718">Orange</span>
         </div>
        </div>
       </div>
       <div data-code-block><pre><code><span style="color:#15865a">const</span></code></pre></div>
      </div>
     </div>
    </div>`;
    document.getElementById('answer').append(panel);
    const elm = (s) => panel.querySelector(s),
      read = (s, pseudo = null) => getComputedStyle(elm(s), pseudo);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const luma = (...layers) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const css of layers) {
        if (!CSS.supports('color', css)) throw Error('Invalid card colour ' + css);
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a !== 255) throw Error('Unexpected translucent base ' + layers);
      const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const paint = (s, fill) => {
      elm(s).style.backgroundColor = fill;
      elm(s).style.setProperty('--smoothing-background-color', fill);
    };
    const card = '[data-d-component=card]';
    const snapshot = () => [
      read(card).backgroundColor,
      read('h3').color,
      read('#key').color,
      read('#score').color,
      read('#sum').color,
      read('#tick').color,
      read('#unit').color,
      read('#prose').color,
      read('#key', '::selection').color,
    ];
    const rows = [];
    try {
      for (const slotted of [false, true]) {
        elm('#slot').toggleAttribute('data-dil-visual-slot', slotted);
        for (const [mode, native, fill] of [
          ['light', 'light', 'var(--color-surface-elevated)'],
          ['dark', 'dark', 'var(--color-surface-elevated)'],
          ['inherit', null, 'var(--color-surface-elevated)'],
          ['fixed-white', 'dark', '#fff'],
          ['fixed-dark', 'light', '#151a20'],
          ['soft', 'light', 'var(--color-surface-tertiary)'],
          ['soft-dark', 'dark', 'var(--color-surface-tertiary)'],
          ['inverted', 'light', 'var(--color-text-prose)'],
          ['inverted-dark', 'dark', 'var(--color-text-prose)'],
        ]) {
          originium.picker.select('original');
          const theme = slotted ? elm('#slot') : elm(card);
          for (const tag of [elm('#slot'), elm(card)]) tag.removeAttribute('data-theme');
          if (native) theme.dataset.theme = native;
          elm(card).dataset.dVariant = mode.startsWith('soft') ? 'soft' : 'default';
          paint(card, fill);
          paint(
            '#plot',
            mode.startsWith('inverted')
              ? 'var(--color-text-prose)'
              : mode === 'dark' || mode === 'fixed-dark'
                ? '#fff'
                : '#19222e',
          );
          const stock = snapshot();
          for (const look of ['ef', 'ri', 'rl']) {
            originium.picker.select(look);
            const root = getComputedStyle(document.documentElement);
            const bg = root.getPropertyValue('--oi-base').trim();
            const surface = read(card).backgroundColor;
            const ratios = {};
            if (
              mode.startsWith('inverted') &&
              [surface, read('#plot').backgroundColor].includes('rgba(0, 0, 0, 0)')
            )
              throw Error('Lost inverse card paint');
            for (const part of ['h3', '#key', '#score', '#sum', '#unit', '#tick']) {
              const base = part === '#tick' ? read('#plot').backgroundColor : surface;
              ratios[part] = ratio(luma(bg, base), luma(bg, base, read(part).color));
            }
            const selection = read('#key', '::selection');
            const highlight = [bg, surface, selection.backgroundColor];
            ratios.selection = ratio(luma(...highlight), luma(...highlight, selection.color));
            const unchanged = [
              read('#semantic').color === 'rgb(190, 103, 24)',
              read('rect').fill === 'rgb(51, 115, 204)',
              read('a[href="#b"] span').color === 'rgb(23, 102, 163)',
              read('code span').color === 'rgb(21, 134, 90)',
              ...['#prose', 'td'].map(
                (s) => luma(read(s).color) === luma(root.getPropertyValue('--oi-text').trim()),
              ),
              luma(read('#prose a').color) === luma(root.getPropertyValue('--oi-hot').trim()),
            ];
            rows.push({ mode, slotted, look, ratios, unchanged });
          }
          originium.picker.select('original');
          if (JSON.stringify(snapshot()) !== JSON.stringify(stock))
            throw Error('Original card paint changed');
        }
      }
      return rows;
    } finally {
      panel.remove();
      originium.picker.select(saved);
    }
  });
  for (const row of results) {
    assert(Math.min(...Object.values(row.ratios)) >= 4.5, JSON.stringify(row));
    assert(row.unchanged.every(Boolean), JSON.stringify(row));
  }
  return {
    cases: results.length,
    minContrast: Math.min(...results.flatMap((r) => Object.values(r.ratios))).toFixed(2),
  };
}
module.exports = { checkCards };
