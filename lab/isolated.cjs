'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { readOriginal } = require('./archives.cjs');
const { chromium } = require('playwright');
const expected = {
  settings: 'cc4be64bab2a37e2dfa44b0c7b14b697c4e1d19b9e13c9982c14b8f36b5362c4',
  display: '8c135d416d243f5ea53817ca4d1064f70c0207ce0437d63e41123b441761dcf3',
  react: 'c0cd322ad9afdcdeb88d3add160440fae9ad4b710df3e29eb59cf5ef52da9070',
  jsx: '7514874ea97a1a3342e76756d5db8b960aa0698935767d9176f1c96d85727e17',
  dom: 'fc9637036db25f1555c177a121d1b9a3da336ad56629b5125d83c152b6fbebe2',
  css: '0a034f7bde494e421a7230b9dc4740dfa463b01d020e6ec926623a1f5752a728',
  activity: '2286756761f603adfaccf56f8cb3a4d4df2d1ea1ef5b2f3a4b8c4771f9c2277f',
  cards: 'd2bba3fb496b40b65831c454cc97c944b3de069a9ea7439a907b4c4a3b0f07b9',
  code: 'b13e4ea82f384d55f74f5b58853d0467c4ab543df156cb27eb14baed99ce46d9',
};
const origin = 'https://isolated.codex.test';
async function isolate(opts = {}) {
  const native = readOriginal(opts.archive || process.env.CODEX_SAMPLE);
  for (const [k, v] of Object.entries(native))
    if (v.digest !== expected[k]) throw Error('Unsupported settings bundle: ' + k);
  const exe = [
    process.env.LAB_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    chromium.executablePath(),
  ].find((f) => f && fs.existsSync(f));
  if (!exe) throw Error('Chrome or Edge required.');
  const browser = await chromium.launch({
    headless: opts.headless !== false,
    executablePath: exe,
    args: [
      '--disable-background-networking',
      '--disable-sync',
      '--disable-extensions',
      '--disable-lcd-text',
      '--window-size=1460,960',
    ],
  });
  try {
    const ctx = await browser.newContext({
      serviceWorkers: 'block',
      acceptDownloads: false,
      permissions: [],
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      viewport: opts.headless === false ? null : { width: 1440, height: 920 },
      colorScheme: 'light',
    });
    const page = await ctx.newPage(),
      errors = [],
      blocked = [],
      resources = new Set(),
      seen = {};
    page.setDefaultTimeout(3600);
    page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 770) || e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || opts.trace) console.log('>', m.text().slice(0, 410));
    });
    ctx.on('page', (p) => {
      if (p !== page) p.close();
    });
    const mime = {
      js: 'text/javascript',
      mjs: 'text/javascript',
      css: 'text/css',
      html: 'text/html',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      png: 'image/png',
      jpg: 'image/jpeg',
      woff2: 'font/woff2',
      json: 'application/json',
      txt: 'text/plain',
      bin: 'application/octet-stream',
    };
    const csp =
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
    await ctx.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      let body;
      if (url.origin === origin && req.method() === 'GET') {
        const key = url.pathname.slice(1),
          suffix = key.split('.').pop();
        if (/^native\/[a-z]+\.(?:js|css)$/.test(key))
          body = native[key.split('/')[1].split('.')[0]]?.bytes;
        else if (
          /^(?:assets\/)?[a-zA-Z0-9_-]+\.(?:js|mjs|html|css|woff2|webp|png|svg|jpg|txt|json|bin)$/.test(
            key,
          )
        ) {
          const f = path.join(__dirname, key);
          if (fs.existsSync(f)) body = fs.readFileSync(f);
        }
        if (body) {
          resources.add(key);
          seen[key] = (seen[key] || 0) + 1;
          return route.fulfill({
            status: 200,
            body,
            contentType: mime[suffix] || 'application/octet-stream',
            headers: {
              'content-security-policy': csp,
              'cache-control': 'no-store',
              'x-content-type-options': 'nosniff',
            },
          });
        }
      }
      blocked.push(url.origin === origin ? url.pathname : 'external');
      await route.abort('blockedbyclient');
    });
    await ctx.setOffline(true);
    return {
      ctx,
      page,
      errors,
      browser,
      resources,
      blocked,
      seen,
      native,
      origin,
      close: () => browser.close(),
    };
  } catch (e) {
    await browser.close();
    throw e;
  }
}
module.exports = { isolate, expected, origin };
