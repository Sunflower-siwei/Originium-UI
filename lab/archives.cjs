/* Local read-only component fixture. No executable, thread database or app profile is opened. */
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  { createHash } = require('node:crypto');
const hash = (b) => createHash('sha256').update(b).digest('hex');
const ids = { settings: 950469, display: 182679, react: 311944, jsx: 841797, dom: 542424 };
const styles = {
  css: 'c1686baad7bb.css',
  activity: '7132d46ae795.css',
  cards: '848c61bbb93e.css',
  code: '900f986371e1.css',
};
function readOriginal(archive) {
  const fd = fs.openSync(archive, 'r');
  const grab = (pos, size) => {
    if (!Number.isSafeInteger(size) || size > 8000000 || size < 0)
      throw Error('Invalid fixture size');
    const b = Buffer.alloc(size);
    if (fs.readSync(fd, b, 0, size, pos) !== size) throw Error('Incomplete ASAR read');
    return b;
  };
  try {
    const h = grab(0, 16),
      start = h.readUInt32LE(4) + 8;
    const web = JSON.parse(grab(16, h.readUInt32LE(12))).files.webview.files.assets.files;
    const pool = { ...web, ...web.async.files },
      map = {};
    for (const name of [...Object.keys(ids), ...Object.keys(styles)]) {
      const found = Object.keys(pool).find((k) =>
        styles[name] ? k === styles[name] : k.startsWith(ids[name] + '.') && k.endsWith('.js'),
      );
      if (!found)
        throw Error('Unrecognized desktop build. Expected 26.1218.14179.0. Missing ' + name);
      const info = pool[found];
      const bytes = grab(start + Number(info.offset), info.size);
      const digest = hash(bytes);
      if (info.integrity?.algorithm === 'SHA256' && info.integrity.hash !== digest)
        throw Error('Integrity failure ' + name);
      map[name] = { found, bytes, digest };
    }
    return map;
  } finally {
    fs.closeSync(fd);
  }
}
module.exports = { readOriginal, hash };
