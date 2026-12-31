'use strict';
// Offline preview. Optional local logo files stay in the generated HTML.
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const { motionMarks } = require('../desktop/marks.cjs');
function preview(folder = path.join(root, 'local-art')) {
  const icons = JSON.stringify(motionMarks(folder));
  const faces = [
    ['OI Barlow', 'barlow-condensed'],
    ['OI Outfit', 'outfit'],
  ]
    .map(
      ([family, source]) =>
        '@font-face{font-family:"' +
        family +
        '";src:url("data:font/woff2;base64,' +
        fs.readFileSync(path.join(root, 'assets', source + '.woff2')).toString('base64') +
        '")format("woff2");font-display:swap;}',
    )
    .join('\n');
  const script = read('src/startup.mjs').replace(/^export /gm, '');
  const css = JSON.stringify(read('src/startup.css'));
  return read('lab/preview.html')
    .replace('/* fonts */', () => faces)
    .replace('/* runtime */', () => script + '\nconst styling=' + css + ', marks=' + icons + ';')
    .replace(
      '<!-- licenses -->',
      () =>
        '<template id="font-licenses">' +
        read('assets/licenses.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
        '</template>',
    );
}
if (require.main === module) {
  const name = path.resolve(process.argv[2] || path.join(root, 'artifacts', 'startup.html'));
  if (!name.toLowerCase().endsWith('.html') || name === path.join(__dirname, 'preview.html'))
    throw Error('Choose a new .html file');
  fs.mkdirSync(path.dirname(name), { recursive: true });
  fs.writeFileSync(name, preview(), { flag: 'wx' });
  console.log('Created ' + name);
}
module.exports = { preview };
