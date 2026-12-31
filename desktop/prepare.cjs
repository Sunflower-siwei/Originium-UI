'use strict';
const path = require('node:path'),
  fs = require('node:fs'),
  crypto = require('node:crypto');
const versions = require('./build.json'),
  { inLab } = require('./pipe.cjs');
const { digest } = require('./bundle.cjs');
async function hashOf(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}
async function verify(folder) {
  for (const record of versions) {
    const file = path.resolve(folder, record.name);
    inLab(file, folder);
    if (!fs.lstatSync(file).isFile() || (await hashOf(file)) !== record.sha256.toLowerCase())
      throw Error(
        'Unexpected build or modified ' + record.name + '. Expected Windows 26.1218.14179.0.',
      );
  }
}
async function prepare(source, base) {
  if (process.platform !== 'win32') throw Error('Requires the Windows desktop client');
  const central = path.join(base, 'runtime');
  fs.mkdirSync(base, { recursive: true });
  if (fs.lstatSync(base).isSymbolicLink()) throw Error('Refusing a redirected lab root');
  if (!fs.existsSync(path.join(base, '.gitignore')))
    fs.writeFileSync(path.join(base, '.gitignore'), '*\n', { flag: 'wx' });
  if (!fs.existsSync(central)) {
    if (!source) throw Error('Supply a local OpenAI.Codex MSIX app directory');
    const app = fs.realpathSync.native(source);
    if (!/\\WindowsApps\\OpenAI\.Codex_26\.1218\.14179\.0_x64__2p2nqsd0c76g0\\app$/i.test(app))
      throw Error('Only the tested Windows build is supported');
    await verify(app);
    const tmp = fs.mkdtempSync(path.join(base, 'copy-'));
    console.log('Preparing a private copy of the desktop application (about 1.94 GB)...');
    fs.cpSync(app, tmp, {
      recursive: true,
      force: false,
      errorOnExist: true,
      filter: (f) => {
        if (fs.lstatSync(f).isSymbolicLink()) throw Error('Symlink in source');
        return true;
      },
    });
    await verify(tmp);
    fs.renameSync(tmp, central);
  }
  inLab(central, base);
  await verify(central);
  return central;
}
async function vocab(folder) {
  const dest = path.join(folder, 'o200k_base.tiktoken');
  if (fs.existsSync(dest)) {
    if ((await hashOf(dest)) !== digest) throw Error('Wrong o200k hash');
    return;
  }
  const endpoint = 'https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken';
  const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error('Could not retrieve o200k_base: ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== digest)
    throw Error('Vocabulary hash mismatch');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(dest, bytes, { flag: 'wx' });
}
module.exports = { prepare, vocab, hashOf, verify };
