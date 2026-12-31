import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Script } from 'node:vm';
import { setImmediate } from 'node:timers/promises';
import { normalize, stateAt } from '../desktop/state.cjs';
import { assemble, startupSource } from '../desktop/bundle.cjs';
import { serve } from '../desktop/controller.cjs';

function tempFolder(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'originium-state-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return fs.realpathSync.native(folder);
}

test('desktop preferences keep independent opacity levels and discard unknown fields', () => {
  const raw = normalize(
    JSON.stringify({
      look: 'ri',
      unexpected: 'ignore',
      allowStartupMotion: false,
      choices: {
        ri: { startup: false, opacity: 122, emblemOpacity: 36.7, usage: 'yes', other: 'ignore' },
        ef: { background: true, opacity: -2, emblemOpacity: 100 },
        other: { startup: true },
      },
    }),
  );
  assert.deepEqual(JSON.parse(raw), {
    look: 'ri',
    allowStartupMotion: false,
    choices: {
      original: {},
      ri: { startup: false, opacity: 100, emblemOpacity: 37 },
      rl: {},
      ef: { background: true, opacity: 0, emblemOpacity: 100 },
    },
  });
  assert.equal(normalize(raw), raw);
  assert.equal(normalize('invalid JSON'), normalize('null'));
});

test('a restore flag or a new installation invalidates the old writer', (t) => {
  const dir = tempFolder(t);
  fs.mkdirSync(path.join(dir, 'state'));
  const marker = path.join(dir, 'install.id');
  fs.writeFileSync(marker, 'a'.repeat(32));
  const store = stateAt(dir);
  assert.equal(store.speedCheck(1), null);
  assert.equal(store.preferences('{"look":"rl","extra":"ignore"}'), true);
  const before = store.load();
  assert.equal(JSON.parse(before).look, 'rl');
  assert.equal(before.includes('ignore'), false);
  const flag = path.join(dir, 'restore.flag');
  fs.writeFileSync(flag, '');
  assert.equal(store.alive(), false);
  assert.equal(store.preferences('{"look":"ef"}'), false);
  fs.writeFileSync(marker, 'b'.repeat(32));
  fs.unlinkSync(flag);
  assert.equal(store.alive(), false);
  assert.equal(store.preferences('{}'), false);
  assert.equal(stateAt(dir).load(), before);
});

test('early scenes support a clean checkout and honour per-theme opt-outs', (t) => {
  const dir = tempFolder(t);
  for (const look of ['original', 'ri', 'rl', 'ef']) {
    const prefs = { look, choices: { [look]: { startup: true } } };
    const script = startupSource(prefs, dir);
    new Script(script);
    assert.match(script, /return beginDesktopStartup\(/);
    assert.doesNotMatch(script, /o200k_base|return installBundle\(|account\/rateLimits/);
    prefs.choices[look].startup = false;
    assert.equal(startupSource(prefs, dir), null);
  }
  assert.equal(startupSource({ look: 'unknown' }, dir), null);
  const bundle = assemble(dir, { preferences: JSON.parse(normalize('{}')) });
  assert.equal(bundle.art, 0);
  assert.equal(bundle.marks, 0);
  new Script(bundle.init);
});

test(
  'controller starts once before the shell, attaches once and retires on restore',
  { timeout: 12000 },
  async (t) => {
    const prefs = normalize('{"look":"original"}');
    const order = [];
    let attached = false;
    const active = Promise.withResolvers();
    const app = {
      pid: 1,
      targets: async () => ['main'],
      async isolated(id, code) {
        assert.equal(id, 'main');
        if (code.includes('return beginDesktopStartup(')) {
          order.push('boot');
          return true;
        }
        if (code.startsWith('!!document.querySelector')) {
          order.push('shell');
          return true;
        }
        if (code.includes('return installBundle(')) {
          order.push('bundle');
          attached = true;
          return { attached, controls: 4, selected: 'original', look: 'original' };
        }
        if (code.includes('o.pulse()')) {
          return attached ? { prefs, look: 'original', usage: false, speed: false } : null;
        }
        if (code.includes('delete globalThis.__oiEarly')) order.push('uncover');
        else if (code.includes('delete globalThis.originium')) order.push('remove');
        else throw Error('Unexpected renderer operation');
        return true;
      },
      async detach() {
        order.push('detach');
      },
    };
    const store = {
      alive: () => true,
      load: () => prefs,
      note: (code) => {
        if (code === 'active') active.resolve();
      },
    };
    const control = serve(app, {}, store);
    t.after(() => control.stop('cleanup'));
    await active.promise;
    await setImmediate();
    assert.equal(control.active, true);
    await control.stop('restored');
    assert.equal(control.active, false);
    assert.deepEqual(order, ['boot', 'shell', 'bundle', 'uncover', 'remove', 'detach']);
  },
);
