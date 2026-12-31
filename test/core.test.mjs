import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { average, tokenizer, limits, HybridMeter, RATE_PERIOD_MS } from '../src/meter.mjs';
import quota from '../desktop/quota.cjs';
import observed from '../desktop/observed.cjs';
import helpers from '../desktop/profile.cjs';
import bundle from '../desktop/bundle.cjs';
import pipe from '../desktop/pipe.cjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const tmp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oi-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const table = path.join(root, 'local-art/o200k_base.tiktoken');
test('one-second schedule and stable rolling rate', () => {
  assert.equal(RATE_PERIOD_MS, 1000);
  const s = new HybridMeter((t) => t.length);
  s.begin('one');
  s.firstText('one', 1000);
  assert.equal(s.tick('one', 'abc', 2000).rate, 3);
  assert.equal(s.tick('two', 'abcdef', 2100).count, 3);
  assert.equal(s.tick('one', 'abcde', 3000).rate, 2.5);
  assert.equal(s.tick('one', 'abcdefgh', 4000).rate, 8 / 3);
  assert.equal(s.tick('one', 'abcdefghijkl', 5000).rate, 3);
  assert.equal(s.end({ key: 'two', tokens: 90, start: 1, end: 1701 }).count, 12);
  s.tick('one', 'abcdefghijkl', 6000);
  assert.equal(s.tick('one', 'abcdefghijkl', 7000).rate, null);
  assert.equal(s.tick('one', 'short', 8000).mode, 'waiting');
  const v = s.end({ key: 'one', tokens: 155, start: 1000, end: 3500 });
  assert.equal(v.mode, 'avg');
  assert.equal(v.rate, 62);
  assert.equal(average({ tokens: 1, start: 2, end: 2 }), null);
  assert.equal(average({ tokens: -1, start: 2, end: 4 }), null);
});
test('missing, malformed and expired limits never produce a synthetic percentage', () => {
  assert.deepEqual(limits(null, 123), []);
  const raw = {
    limitId: 'codex',
    primary: { usedPercent: 31.5, windowDurationMins: 10080, resetsAt: 999 },
    secondary: null,
  };
  const q = quota.quotaOf({ rateLimits: raw, accountId: 'private' });
  assert.equal(JSON.stringify(q).includes('private'), false);
  assert.deepEqual(limits(q, 0), [{ name: 'WEEKLY', left: 68.5, reset: 999000 }]);
  assert.equal(limits(q, 999000)[0].left, null);
  assert.equal(quota.quotaOf({ rateLimits: { ...raw, limitId: 'other' } }), null);
  assert.equal(quota.cleanWindow({ usedPercent: NaN, windowDurationMins: 5 }), null);
  const two = quota.quotaOf({
    rateLimitsByLimitId: {
      codex: { ...raw, secondary: { usedPercent: 15, windowDurationMins: 300 } },
    },
  });
  assert.deepEqual(
    limits(two, 0).map((x) => x.name),
    ['WEEKLY', '5H'],
  );
});
test('synthetic rollout is filtered, redacted, read only when complete and handles rotation', (t) => {
  const dir = tmp(t),
    file = path.join(dir, 'fixture.jsonl');
  const line = (values = {}) =>
    JSON.stringify({
      type: 'event_msg',
      timestamp: new Date().toISOString(),
      payload: {
        type: 'item_completed',
        thread_id: 'A',
        turn_id: 'B',
        item: { type: 'AgentMessage', id: 'C', text: 'private body' },
        started_at_ms: 1,
        completed_at_ms: 2001,
        content_token_count: 41,
        ...values,
      },
    });
  const expected = createHash('sha256').update('A/B/C').digest('hex');
  assert.deepEqual(observed.observedLine(line()), {
    message: { key: expected, tokens: 41, start: 1, end: 2001 },
  });
  assert.equal(observed.observedLine(line({ item: { type: 'ToolMessage' } })), undefined);
  assert.equal(observed.observedLine(line({ turn_id: null })), undefined);
  assert.equal(observed.observedLine('broken'), undefined);
  const events = [],
    poll = observed.tail(file, (x) => events.push(x));
  const partial = line();
  fs.writeFileSync(file, partial.slice(0, 40));
  poll();
  assert.equal(events.length, 0);
  fs.appendFileSync(file, partial.slice(40) + '\n');
  poll();
  poll();
  assert.equal(events.length, 1);
  fs.writeFileSync(file, '\n');
  poll();
  fs.appendFileSync(file, line({ content_token_count: 55 }) + '\n');
  poll();
  assert.equal(events.at(-1).message.tokens, 55);
  assert(!JSON.stringify(events).includes('private'));
});
test('no inheritance of caller chat, credential or shell injection variables', (t) => {
  const dir = tmp(t);
  const lab = helpers.make('test', dir);
  for (const key of [
    'CODEX_THREAD_ID',
    'CODEX_SESSION_ID',
    'CODEX_APP_TOOLS_PIPE_PATH',
    'OPENAI_API_KEY',
    'GITHUB_TOKEN',
    'NODE_OPTIONS',
    'CODEX_MCP_PARENT_PID',
  ])
    assert(!(key in lab.env));
  for (const value of [
    lab.env.CODEX_HOME,
    lab.env.USERPROFILE,
    lab.env.APPDATA,
    lab.env.TEMP,
    lab.env.CODEX_ELECTRON_USER_DATA_PATH,
  ])
    pipe.inLab(value, dir);
  assert.throws(() => pipe.inLab(os.tmpdir(), dir));
  assert.throws(() => helpers.make('../not-a-profile', dir));
  assert(lab.args.includes('--user-data-dir=' + lab.data));
  assert(!lab.args.some((s) => s.includes('prefers-')));
  const motion = helpers.make('motion', dir, { fullMotion: true });
  assert(motion.args.includes('--force-prefers-no-reduced-motion'));
  assert(motion.args.includes('--user-data-dir=' + motion.data));
  assert(!lab.args.some((x) => x.includes('debugging-port') || x.includes('no-sandbox')));
});
test('scope includes only the desktop shell', () => {
  assert(pipe.isShell('app://-/index.html#conversation'));
  for (const u of [
    'https://chatgpt.com',
    'file:///index.html',
    'app://evil/index.html',
    'app://-/login.html',
    'app://-/index.html/other',
    'app://person@-/index.html',
    'app://-/index.html/..',
  ])
    assert(!pipe.isShell(u));
});
test('public bundle compiles without any private artwork', (t) => {
  const dir = tmp(t),
    v = bundle.assemble(dir);
  assert(!v.hasTokenizer);
  assert.equal(v.art, 0);
  assert.equal(v.marks, 0);
  assert(!v.wordmark);
  new Script(v.init);
  fs.writeFileSync(path.join(dir, 'o200k_base.tiktoken'), 'wrong');
  assert.throws(() => bundle.assemble(dir), /vocabulary/);
});
test('vocabulary fingerprint and multilingual regression', { skip: !fs.existsSync(table) }, () => {
  const bytes = fs.readFileSync(table);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), bundle.digest);
  const count = tokenizer(bytes.toString());
  for (const [v, n] of [
    ['hello world', 2],
    ['2 + 2 = 4', 7],
    ['お誕生日おめでとう', 8],
    ['antidisestablishmentarianism', 6],
    ['', 0],
    ['中国', 1],
  ])
    assert.equal(count(v), n);
  assert.equal(
    count(Array.from({ length: 180 }, (_, i) => String(i + 1).padStart(3, '0')).join(' ')),
    359,
  );
});
test('styles never replace the native input or message radius', () => {
  const css = fs.readFileSync(path.join(root, 'src/themes.css'), 'utf8');
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    if (/composer|user-message-bubble|bg-user-message/.test(selectors))
      assert.doesNotMatch(body, /border-radius\s*:/);
  }
});

test('the four themes have bounded, offline-only startup animations', async () => {
  const { looks } = await import('../src/picker.mjs');
  const { motionDuration, createScene } = await import('../src/startup.mjs');
  assert.deepEqual(Object.keys(motionDuration), looks);
  for (const duration of Object.values(motionDuration)) assert(duration >= 500 && duration < 2000);
  assert.throws(() => createScene('invalid', ''), /Unknown motion theme/);
  const css = fs.readFileSync(path.join(root, 'src/startup.css'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'src/startup.mjs'), 'utf8');
  assert.doesNotMatch(css, /url\(|@import/);
  // Only the loader's accent can loop while the desktop is preparing the shell.
  for (const [, selector, rules] of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    if (rules.includes('infinite')) assert.match(selector, /:host\(\[data-oi-boot\]\)/);
  }
  assert.match(js, /setTimeout\(\(\) => stop\('timeout'\), 40000\)/);
  assert.doesNotMatch(js, /\bfetch\(|<audio|<foreignObject/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('startup gallery is portable and loads only local transparent PNG marks', async (t) => {
  const { motionMarks } = await import('../desktop/marks.cjs');
  const { preview } = await import('../lab/preview.cjs');
  const folder = tmp(t);
  fs.writeFileSync(path.join(folder, 'ignored.png'), 'not an image');
  fs.writeFileSync(path.join(folder, 'ri-mark.webp'), 'other artwork');
  assert.deepEqual(motionMarks(folder), {});
  const clean = preview(folder);
  assert(clean.includes('img-src data:'));
  assert(!clean.includes('/* runtime */'));
  assert(!clean.includes('ri-mark.webp'));
  assert(!clean.includes('data:image/png;base64,iVBOR'));
  const f = path.join(folder, 'rl-startup.png');
  fs.writeFileSync(f, 'bad');
  assert.throws(() => motionMarks(folder), /startup PNG/);
  fs.writeFileSync(f, Buffer.alloc(80));
  assert.throws(() => motionMarks(folder), /transparent/);
  const installed = motionMarks(path.join(root, 'local-art'));
  for (const key of Object.keys(installed)) {
    assert(['ri', 'rl', 'ef', 'wordmark'].includes(key));
    assert(installed[key].startsWith('data:image/png;base64,iVBOR'));
    assert(preview().includes(installed[key]));
  }
});
