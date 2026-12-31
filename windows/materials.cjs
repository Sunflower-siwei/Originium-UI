'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { vocab, verify } = require('../desktop/prepare.cjs');
const { assemble } = require('../desktop/bundle.cjs');
const { app } = require('../desktop/selection.cjs');

async function check() {
  await verify(app);
  const folder = path.resolve(__dirname, '../local-art');
  const file = path.join(folder, 'o200k_base.tiktoken');
  if (process.argv.includes('--offline') && !fs.existsSync(file))
    throw Error('Missing local-art/o200k_base.tiktoken for offline build');
  if (fs.existsSync(file) && !fs.lstatSync(file).isFile()) throw Error('Invalid vocabulary');
  await vocab(folder);
  if (process.argv.includes('--art')) {
    const { art, marks, wordmark } = assemble(folder);
    console.log('Local artwork included', { art, marks, wordmark });
  }
}
check().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
