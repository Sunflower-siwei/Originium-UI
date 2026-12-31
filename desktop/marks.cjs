'use strict';
const fs = require('node:fs'),
  path = require('node:path');
// Only explicitly supplied PNG masks are eligible for a startup scene.
function motionMarks(folder) {
  const result = {};
  for (const key of ['ri', 'rl', 'ef', 'wordmark']) {
    const file = path.join(folder, key === 'wordmark' ? 'ef-wordmark.png' : key + '-startup.png');
    if (!fs.existsSync(file)) continue;
    const info = fs.lstatSync(file);
    if (!info.isFile() || info.size > 1024 * 1024 || info.size < 33)
      throw Error('Expected a regular startup PNG under 1 MiB: ' + key);
    const b = fs.readFileSync(file);
    const width = b.readUInt32BE(16),
      height = b.readUInt32BE(20);
    if (
      b.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      b.toString('ascii', 12, 16) !== 'IHDR' ||
      width === 0 ||
      height === 0 ||
      width > 2048 ||
      height > 2048 ||
      ![4, 6].includes(b[25])
    ) {
      throw Error('Use a transparent RGB or grayscale PNG up to 2048 × 2048: ' + key);
    }
    result[key] = 'data:image/png;base64,' + b.toString('base64');
  }
  return result;
}
module.exports = { motionMarks };
