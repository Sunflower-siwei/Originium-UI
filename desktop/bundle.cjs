'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { motionMarks } = require('./marks.cjs');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const sha = (raw) => crypto.createHash('sha256').update(raw).digest('hex');
const digest = '446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d';
function assemble(folder = path.join(root, 'local-art'), { allowStartupMotion = false } = {}) {
  const file = path.join(folder, 'o200k_base.tiktoken'),
    table = fs.existsSync(file) ? fs.readFileSync(file) : null;
  if (table && sha(table) !== digest) throw Error('Unexpected o200k_base vocabulary.');
  const art = {},
    url = (type, raw) => 'url("data:' + type + ';base64,' + raw.toString('base64') + '")';
  let vars = '#originium-ambient,#originium-picker{';
  for (const key of ['ri', 'rl', 'ef', 'ri-mark', 'rl-mark', 'ef-mark', 'contours', 'ship']) {
    const where = path.join(folder, key + '.webp');
    if (!fs.existsSync(where)) continue;
    if (!fs.lstatSync(where).isFile() || fs.statSync(where).size > 2500000)
      throw Error('Use ordinary local WebP files up to 2.5 MB.');
    const bytes = fs.readFileSync(where);
    if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP')
      throw Error('Expected WebP: ' + key);
    vars += '--oi-' + key + ':' + url('image/webp', bytes) + ';';
    art[key] = true;
  }
  vars += '}';
  for (const [font, name] of [
    ['OI Barlow', 'barlow-condensed'],
    ['OI Outfit', 'outfit'],
  ]) {
    const f = path.join(root, 'assets', name + '.woff2');
    if (fs.existsSync(f))
      vars +=
        '@font-face{font-family:"' +
        font +
        '";src:' +
        url('font/woff2', fs.readFileSync(f)) +
        ' format("woff2");font-display:swap;}';
  }
  const assets = {
    allowStartupMotion: allowStartupMotion === true,
    art,
    theme: vars + read('src/themes.css'),
    picker: read('src/picker.css'),
    motion: read('src/startup.css'),
    marks: motionMarks(folder),
    vocab: table?.toString('utf8') || null,
  };
  const code = ['meter', 'picker', 'stream', 'dashboard', 'startup', 'app']
    .map((n) =>
      read('src/' + n + '.mjs')
        .replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?/gm, '')
        .replace(/^export /gm, ''),
    )
    .join('\n');
  const init = '(()=>{\n' + code + '\nreturn installBundle(' + JSON.stringify(assets) + ');})()';
  return {
    init,
    revision: sha(init).slice(0, 12),
    hasTokenizer: !!table,
    marks: ['ri', 'rl', 'ef'].filter((key) => assets.marks[key]).length,
    wordmark: !!assets.marks.wordmark,
    art: Object.keys(art).length,
  };
}
module.exports = { assemble, digest };
