'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const themes = ['original', 'ri', 'rl', 'ef'];
function normalize(raw) {
  let v = {};
  try {
    v = JSON.parse(raw);
  } catch {}
  const picked = {
    look: themes.includes(v?.look) ? v.look : 'ef',
    allowStartupMotion: v?.allowStartupMotion !== false,
    choices: {},
  };
  for (const theme of themes) {
    const o = v?.choices?.[theme],
      flags = {};
    for (const k of ['startup', 'background', 'emblem', 'speed', 'usage', 'context', 'glass'])
      if (typeof o?.[k] === 'boolean') flags[k] = o[k];
    for (const k of ['opacity', 'emblemOpacity'])
      if (Number.isFinite(o?.[k])) flags[k] = Math.min(100, Math.max(0, Math.round(o[k])));
    picked.choices[theme] = flags;
  }
  return JSON.stringify(picked);
}
function ownedFolder(dir) {
  return (
    fs.lstatSync(dir).isDirectory() &&
    fs.realpathSync.native(dir).toLowerCase() === dir.toLowerCase()
  );
}
function stateAt(root) {
  const state = path.join(root, 'state'),
    id = path.join(root, 'install.id');
  if (!ownedFolder(root) || !ownedFolder(state)) throw Error('Untrusted folder');
  function read(file, max = 4096) {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.size > max || st.nlink !== 1) throw Error('Invalid state file');
    return fs.readFileSync(file, 'utf8');
  }
  const key = read(id, 64).trim();
  if (!/^[a-f0-9]{32}$/.test(key)) throw Error('Not installed');
  function alive() {
    try {
      return (
        !fs.existsSync(path.join(root, 'restore.flag')) &&
        ownedFolder(root) &&
        ownedFolder(state) &&
        read(id, 64).trim() === key
      );
    } catch {
      return false;
    }
  }
  function atomic(name, value) {
    if (!alive()) return false;
    const file = path.join(state, name),
      tmp = path.join(state, name + '.pending');
    if (fs.existsSync(tmp)) {
      if (!fs.lstatSync(tmp).isFile() || fs.statSync(tmp).nlink !== 1)
        throw Error('Invalid pending file');
      fs.unlinkSync(tmp);
    }
    if (fs.existsSync(file)) read(file);
    fs.writeFileSync(tmp, value, { flag: 'wx' });
    if (!alive()) return false;
    fs.renameSync(tmp, file);
    return true;
  }
  function load() {
    let body = '';
    try {
      body = read(path.join(state, 'preferences.json'));
    } catch {}
    return normalize(body);
  }
  function note(code) {
    if (!/^[a-z-]{2,42}$/.test(code)) return;
    try {
      atomic('status.txt', code + '\r\n');
    } catch {}
  }
  function preferences(raw) {
    return atomic('preferences.json', normalize(raw));
  }
  // Enabled only by an explicit local request. All work is bounded to one
  // launch. Persist two numeric samples, their spacing and completion mode.
  function speedCheck(pid) {
    const request = path.join(state, 'speed-check.request'),
      start = Date.now();
    try {
      const deadline = Number(read(request, 32).trim());
      if (!Number.isSafeInteger(deadline) || deadline <= start || deadline > start + 86400000)
        return null;
      const expires = Math.min(deadline, start + 2700000);
      const record = {
        release: '0.4.5.4',
        pid,
        started: start,
        enabled: true,
        done: false,
        work: {},
        chat: {},
      };
      const prior = new Map(),
        success = new Map();
      let finishAfter = Infinity;
      function save() {
        try {
          atomic('speed-check.json', JSON.stringify(record));
        } catch {}
      }
      function stop() {
        if (!record.enabled) return;
        record.enabled = false;
        record.done = !!(record.work.pass && record.chat.pass);
        save();
        prior.clear();
        success.clear();
        try {
          if (Number(read(request, 32).trim()) === deadline) fs.unlinkSync(request);
        } catch {}
      }
      function active() {
        if (!record.enabled) return false;
        const now = Date.now();
        if (now >= expires || now >= finishAfter || !fs.existsSync(request)) {
          stop();
          return false;
        }
        return true;
      }
      function observe(view, s) {
        if (!active()) return;
        if (!s || !['work', 'chat'].includes(s.kind)) {
          prior.delete(view);
          return;
        }
        const out = record[s.kind];
        if (!out.seen) {
          out.seen = true;
          save();
        }
        const previous = prior.get(view);
        if (
          previous &&
          previous.tick === s.tick &&
          previous.seq === s.seq &&
          previous.kind === s.kind
        )
          return;
        const isValue =
          Number.isFinite(s.rate) &&
          s.rate > 0 &&
          s.rate <= 999999 &&
          Number.isSafeInteger(s.n) &&
          s.n > 0;
        if (out.pass && isValue && ['AVG', 'EST AVG'].includes(s.mode)) {
          const ok = success.get(s.kind);
          if (!out.final && ok?.view === view && ok.seq === s.seq) {
            out.final = { mode: s.mode, rate: s.rate };
            save();
          }
          if (record.work.final && record.chat.final) stop();
        }
        if (
          !isValue ||
          s.mode !== 'EST' ||
          !s.live ||
          !Number.isSafeInteger(s.tick) ||
          !Number.isSafeInteger(s.seq) ||
          !Number.isSafeInteger(s.events)
        ) {
          prior.delete(view);
          return;
        }
        if (!out.first) {
          out.first = s.rate;
          save();
        }
        const dt = s.tick - previous?.tick;
        if (
          !out.pass &&
          previous &&
          previous.seq === s.seq &&
          previous.kind === s.kind &&
          dt >= 700 &&
          dt <= 1750 &&
          s.n > previous.n &&
          s.events > previous.events
        ) {
          Object.assign(out, {
            pass: true,
            mode: 'EST',
            from: previous.rate,
            to: s.rate,
            intervalMs: dt,
          });
          success.set(s.kind, { view, seq: s.seq });
          if (record.work.pass && record.chat.pass) {
            record.done = true;
            finishAfter = Date.now() + 20000;
          }
          save();
        }
        if (record.enabled) prior.set(view, s);
      }
      if (!atomic('speed-check.json', JSON.stringify(record))) return null;
      return { active, observe, stop };
    } catch {
      return null;
    }
  }
  return { alive, load, note, preferences, key, speedCheck };
}
module.exports = { normalize, stateAt };
