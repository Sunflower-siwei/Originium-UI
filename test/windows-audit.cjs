'use strict';
// Executed by the QA launcher only. Never start a desktop or read an account.
const path = require('node:path');
const base = path.resolve(__dirname, '../artifacts/windows-qa/mock-user/Local/OriginiumUI');
const lib = (name) => require(path.join(base, 'desktop', name + '.cjs'));
if (process.argv.length !== 3 || process.argv[2] !== '--audit') throw Error('Audit only');
lib('main')
  .check(lib('selection').current(), lib('state').stateAt(base))
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
