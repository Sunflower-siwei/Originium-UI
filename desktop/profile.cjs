const path = require('node:path'),
  fs = require('node:fs');
function make(name, base = __dirname, { fullMotion = false } = {}) {
  if (!/^[a-z0-9_-]+$/i.test(name)) throw Error('name');
  const root = path.join(base, 'profiles', name),
    cwd = path.join(root, 'empty-project'),
    runtime = path.join(base, 'runtime'),
    exe = path.join(runtime, 'ChatGPT.exe'),
    home = path.join(root, 'user'),
    data = path.join(root, 'electron'),
    codex = path.join(root, 'codex'),
    temp = path.join(root, 'tmp');
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      /^(systemroot|windir|comspec|path|pathext|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE|OS|ALLUSERSPROFILE|PUBLIC|programdata|programfiles.*|CommonProgramFiles.*|USERNAME|USERDOMAIN|COMPUTERNAME|systemdrive|logonserver|psmodulepath)$/i.test(
        k,
      ),
    ),
  );
  Object.assign(env, {
    HOME: home,
    USERPROFILE: home,
    HOMEDRIVE: path.parse(home).root.slice(0, -1),
    HOMEPATH: home.slice(2),
    TEMP: temp,
    TMP: temp,
    APPDATA: path.join(home, 'AppData', 'Roaming'),
    LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
    CODEX_HOME: codex,
    CODEX_ELECTRON_USER_DATA_PATH: data,
    CODEX_SQLITE_HOME: codex,
    CODEX_CLI_PATH: path.join(runtime, 'resources', 'codex.exe'),
    CODEX_CHROME_USER_DATA_DIR: path.join(root, 'browser'),
    CODEX_MAX_LOG_LEVEL: 'warn',
  });
  // Reject redirected profile components before creating a configuration.
  const parent = fs.realpathSync.native(base);
  const build = (name) => {
    let step = base;
    for (const piece of path.relative(base, name).split(path.sep)) {
      if (!piece || piece === '.' || piece === '..') throw Error('Invalid profile segment');
      step = path.join(step, piece);
      if (!fs.existsSync(step)) fs.mkdirSync(step);
      const stat = fs.lstatSync(step);
      const rel = path.relative(parent, fs.realpathSync.native(step));
      if (
        stat.isSymbolicLink() ||
        !stat.isDirectory() ||
        rel.startsWith('..') ||
        path.isAbsolute(rel)
      )
        throw Error('Unsafe profile directory');
    }
  };
  for (const dir of [
    cwd,
    home,
    data,
    codex,
    temp,
    env.APPDATA,
    env.LOCALAPPDATA,
    env.CODEX_CHROME_USER_DATA_DIR,
  ])
    build(dir);
  const conf = path.join(codex, 'config.toml');
  if (fs.existsSync(conf) && !fs.lstatSync(conf).isFile()) throw Error('Unexpected config file');
  if (!fs.existsSync(conf))
    fs.writeFileSync(
      conf,
      'cli_auth_credentials_store = "file"\nsandbox_mode = "read-only"\napproval_policy = "never"\n[analytics]\nenabled = false\n',
      { flag: 'wx' },
    );
  const args = [
    '--user-data-dir=' + data,
    '--no-first-run',
    '--disable-default-apps',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-component-update',
    '--disable-breakpad',
    '--disable-crash-reporter',
    '--no-default-browser-check',
  ];
  if (fullMotion === true) args.push('--force-prefers-no-reduced-motion');
  return { exe, root, codex, data, cwd, env, args };
}
module.exports = { make };
