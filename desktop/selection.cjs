'use strict';
const path = require('node:path'),
  fs = require('node:fs');
const build = 'OpenAI.Codex_26.1218.14179.0_x64__2p2nqsd0c76g0';
const app = path.join(process.env.ProgramFiles, 'WindowsApps', build, 'app');
const official = path.join(app, 'ChatGPT.exe');
const cli = path.join(app, 'resources', 'codex.exe');
const alias = path.join(
  process.env.LOCALAPPDATA,
  'Microsoft',
  'WindowsApps',
  'chatgpt-desktop.exe',
);
const motion = '--force-prefers-no-reduced-motion';
function guard(spec) {
  const { exe, env, cwd, args, root, codex, data } = spec;
  if (exe !== alias || fs.realpathSync.native(official).toLowerCase() !== official.toLowerCase())
    throw Error('Not the tested program');
  {
    const profile = process.env.USERPROFILE;
    if (
      exe !== alias ||
      !profile ||
      root !== profile ||
      codex !== path.join(profile, '.codex') ||
      env.CODEX_ELECTRON_USER_DATA_PATH ||
      (env.CODEX_SQLITE_HOME && path.resolve(env.CODEX_SQLITE_HOME) !== codex) ||
      (env.CODEX_HOME && path.resolve(env.CODEX_HOME) !== codex) ||
      (env.CODEX_CLI_PATH && path.resolve(env.CODEX_CLI_PATH) !== cli) ||
      data !== undefined ||
      cwd !== profile ||
      JSON.stringify(args) !== JSON.stringify([motion])
    )
      throw Error('Profile mismatch');
    if (fs.realpathSync.native(codex).toLowerCase() !== codex.toLowerCase())
      throw Error('Unexpected home');
  }
}
function current() {
  const root = process.env.USERPROFILE;
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^(NODE_OPTIONS|NODE_PATH|ELECTRON_RUN_AS_NODE|ORIGINIUM_.*)$/i.test(key)) delete env[key];
  const spec = {
    exe: alias,
    env,
    root,
    codex: path.join(root, '.codex'),
    cwd: root,
    args: [motion],
  };
  guard(spec);
  return spec;
}
module.exports = { current, app, official, alias, guard, cli, motion, build };
