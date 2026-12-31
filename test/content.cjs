'use strict';
const assert = require('node:assert/strict');

// Use the desktop styles on inert content. A code block keeps its native theme;
// a chart and a plot inside it may each choose a different background.
async function checkContent(page) {
  const rows = await page.evaluate(() => {
    const root = document.documentElement;
    const saved = { look: originium.picker.look, mode: root.dataset.theme };
    const panel = document.createElement('article');
    panel.dataset.turnKey = 'fixture';
    panel.style.cssText = 'background:var(--color-surface);color:var(--color-text)';
    const table = `
      <div class="TableFrame-imqMkh" data-d-component="table">
        <div class="TableViewport-a0BnGV" data-d-table-viewport>
          <table class="Table-DxKzo2" data-d-column-sizing="equal" data-d-sticky-header>
            <thead><tr><th><span data-d-component="text" class="TextBase-s1v_Bw Text-UWq4zM">Units</span></th></tr></thead>
            <tbody><tr><td>10</td></tr>
              <tr data-d-component="table-row-label"><td class="RowLabelCell-znV9BZ">
                <div class="RowLabelContent-BxqkIu"><span class="RowLabelText-WsmvAc">Section</span></div>
              </td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <span class="TextBase-s1v_Bw Shimmer-ukMN9g" data-d-component="shimmer-text" data-d-size="md">Loading</span>`;
    panel.innerHTML = `
      <div class="MarkdownRoot-rZKhxa" data-markdown-text-style="assistant-message">
        <h2 class="Heading-Ro3lZr">Example</h2>
        <p class="Paragraph-kKnbIo">Text <strong>bold</strong>
          <span class="InlineCode-Cddi3Y" data-markdown-copy="inline-code">total()</span>
          <a class="ExternalMarkdownLink-WWBYg9" href="#a">Link</a>
          <a data-file-reference href="#b">sheet.pdf</a>
        </p>
        <blockquote class="Blockquote-EqEEot"><p class="Paragraph-kKnbIo">Quote</p></blockquote>
        <table class="Table-LqdUhs">
          <thead class="TableStickyHeader-I7_LNR"><tr><th class="TableHeaderCell-esYSpn">Score</th></tr></thead>
          <tbody class="TableBody-A5sMNL"><tr><td class="TableCell-WcsygL">10</td></tr></tbody>
        </table>
        <div class="CodeViewport-hOK7wG">
          <div class="CodeBlock-zu1QM3 text-default CodeSurface-UAMd1A" data-code-block="true">
            <div class="ActionBar-KWWAct text-default">JavaScript <button class="text-secondary">Copy</button></div>
            <div class="Source-kILllF" data-code-block-source>
              <pre><code class="CodeContent-ybJ8Tl">let n = 10; <span class="Comment-dh5VVn">// units</span></code></pre>
            </div>
          </div>
        </div>
        <div class="DilRenderer-qUxnfl DilResponseRoot-shny72" data-dil-response>
          <div class="Box-DEIPHl Card-xIIqif" data-d-component="card" data-d-variant="default"
               style="transition:none;background-color:white;--smoothing-background-color:white">
            ${table}
            <div class="Box-DEIPHl" data-d-component="box"
                 style="background-color:#232323;--smoothing-background-color:#232323">${table}</div>
          </div>
        </div>
      </div>`;
    document.getElementById('answer').append(panel);
    const find = (s) => panel.querySelector(s);
    const block = find('[data-code-block]');
    const bubble = document.createElement('div');
    bubble.dataset.userMessageBubble = '';
    const userBlock = block.cloneNode(true);
    bubble.append(userBlock, find('.InlineCode-Cddi3Y').cloneNode(true));
    panel.append(bubble);
    const card = '[data-d-component=card]';
    const plot = '[data-d-component=box]';
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const lum = (...colours) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const colour of colours) {
        if (!CSS.supports('color', colour)) throw Error('Invalid content paint ' + colour);
        ctx.fillStyle = colour;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a !== 255) throw Error('Missing content background');
      const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const contrast = (layers, fg) => {
      const a = lum(...layers),
        b = lum(...layers, fg);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const token = (node, name) => {
      const swatch = document.createElement('i');
      swatch.style.color = 'var(' + name + ')';
      node.append(swatch);
      const colour = getComputedStyle(swatch).color;
      swatch.remove();
      return colour;
    };
    const sample = () => {
      const ratios = {};
      const surface = getComputedStyle(panel).backgroundColor;
      const inspect = (selector, layers) => {
        const node = find(selector);
        const paint = getComputedStyle(node);
        if (node.matches('[data-d-component=shimmer-text]')) {
          if (!paint.backgroundImage.includes('linear-gradient'))
            throw Error('Missing native shimmer');
          ratios[selector] = contrast(layers, paint.backgroundColor);
          ratios[selector + ' sweep'] = contrast(layers, token(node, '--shimmer-highlight'));
        } else {
          const base = [...layers, paint.backgroundColor];
          const sel = getComputedStyle(node, '::selection');
          ratios[selector] = contrast(base, paint.color);
          if (paint.userSelect !== 'none')
            ratios[selector + ' selected'] = contrast([...base, sel.backgroundColor], sel.color);
        }
      };
      for (const s of [
        'h2',
        'p',
        'strong',
        '.InlineCode-Cddi3Y',
        'a',
        '[data-file-reference]',
        'blockquote p',
        'th',
        'td',
      ])
        inspect(s, [surface]);
      const code = getComputedStyle(block);
      if (!code.backgroundImage.includes('linear-gradient'))
        throw Error('Missing native code surface');
      const codeLayers = [
        surface,
        code.backgroundColor,
        token(block, '--color-background-secondary-soft-alpha'),
      ];
      for (const s of ['.ActionBar-KWWAct', 'button', 'code', '.Comment-dh5VVn']) {
        inspect(s, codeLayers);
        inspect('[data-user-message-bubble] ' + s, [
          surface,
          getComputedStyle(bubble).backgroundColor,
          getComputedStyle(userBlock).backgroundColor,
          token(userBlock, '--color-background-secondary-soft-alpha'),
        ]);
      }
      inspect('[data-user-message-bubble] .InlineCode-Cddi3Y', [
        surface,
        getComputedStyle(bubble).backgroundColor,
      ]);
      for (const host of [card, plot]) {
        const bg = getComputedStyle(find(host)).backgroundColor;
        const header = getComputedStyle(find(host + ' th'));
        if (header.position !== 'sticky') throw Error('Missing native sticky header');
        inspect(host + ' th span', [surface, bg, header.backgroundColor]);
        inspect(host + ' td', [surface, bg]);
        inspect(host + ' .RowLabelText-WsmvAc', [
          surface,
          bg,
          getComputedStyle(find(host + ' .RowLabelContent-BxqkIu')).backgroundColor,
        ]);
        inspect(host + ' .Shimmer-ukMN9g', [surface, bg]);
      }
      return ratios;
    };
    const results = [];
    try {
      for (const mode of ['light', 'dark']) {
        root.dataset.theme = mode;
        userBlock.dataset.theme = mode;
        userBlock.classList.toggle('light', mode === 'light');
        userBlock.classList.toggle('dark', mode === 'dark');
        block.dataset.theme = mode;
        block.classList.toggle('light', mode === 'light');
        block.classList.toggle('dark', mode === 'dark');
        for (const app of ['chat', 'work']) {
          panel.toggleAttribute('data-chatgpt-assistant-response', app === 'chat');
          originium.picker.select('original');
          const stock = sample();
          for (const look of ['ef', 'rl', 'ri']) {
            originium.picker.select(look);
            const ratios = sample();
            const [item, value] = Object.entries(ratios).sort((a, b) => a[1] - b[1])[0];
            results.push({ mode, app, look, item, value });
          }
          originium.picker.select('original');
          if (JSON.stringify(stock) !== JSON.stringify(sample()))
            throw Error('Original content paint changed');
        }
      }
      return results;
    } finally {
      panel.remove();
      if (saved.mode === undefined) delete root.dataset.theme;
      else root.dataset.theme = saved.mode;
      originium.picker.select(saved.look);
    }
  });
  for (const row of rows) assert(row.value >= 4.5, JSON.stringify(row));
  return { cases: rows.length, minContrast: Math.min(...rows.map((row) => row.value)).toFixed(2) };
}

module.exports = { checkContent };
