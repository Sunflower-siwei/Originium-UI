import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import observed from '../desktop/observed.cjs';
import { normalize } from '../desktop/state.cjs';
import { contextLabel } from '../src/meter.mjs';

const event = (type, fields = {}) =>
  JSON.stringify({
    timestamp: '2026-01-02T12:00:00.000Z',
    type: 'event_msg',
    payload: { type, ...fields },
  }) + '\n';
const sample = (used = 19421, limit = 100000) =>
  event('token_count', {
    info: {
      last_token_usage: { total_tokens: used, output_tokens: 37 },
      total_token_usage: { total_tokens: 987654321 },
      model_context_window: limit,
    },
    rate_limits: { not_used: 'private' },
  });
const request = (id) => ({
  key: crypto.createHash('sha256').update(id).digest('hex'),
  day: Math.floor(Date.parse('2025-07-18T00:00:00Z') / 86400000),
});
function mock(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'oi-context-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'sessions', '2025', '07', '18');
  fs.mkdirSync(dir, { recursive: true });
  const a = '00000000-0000-7000-8000-000000000001',
    b = a.slice(0, -1) + '2';
  const file = (id) => path.join(dir, 'rollout-2025-07-18T16-34-42-' + id + '.jsonl');
  return { root, a, b, file, read: observed.contextReader(root) };
}

test('Context uses last.totalTokens, never the cumulative session usage or a made-up limit', () => {
  assert.deepEqual(observed.contextLine(sample()), { used: 19421, limit: 100000 });
  assert.deepEqual(observed.contextLine(sample(0)), { used: 0, limit: 100000 });
  assert.deepEqual(observed.contextLine(sample(200001)), { used: 100000, limit: 100000 });
  for (const pair of [
    [0, 0],
    [-1, 100],
    [1.5, 100],
    [30, null],
    ['12', 100],
    [1, Number.MAX_SAFE_INTEGER + 1],
  ])
    assert.equal(observed.contextLine(sample(...pair)), null);
  for (const s of [
    'bad json',
    event('token_count'),
    event('user_message', { message: 'token_count' }),
    event('item_completed'),
  ])
    assert.equal(observed.contextLine(s), undefined);
  assert.equal(observed.contextLine(event('context_compacted')), null);
  assert.equal(observed.contextLine(event('thread_rolled_back')), null);
});

test('Context lookup is scoped to the visible thread, works after restart and ignores other files', (t) => {
  const { a, b, file, read } = mock(t);
  fs.writeFileSync(file(a), sample() + event('user_message', { message: 'private body' }));
  fs.writeFileSync(file(b), sample(99, 100));
  const ra = request(a),
    rb = request(b),
    data = read(ra);
  assert.deepEqual(data, { key: ra.key, used: 19421, limit: 100000 });
  assert.equal(read(ra), data);
  assert.equal(JSON.stringify(data).includes('private'), false);
  assert.equal(read(rb).used, 99);
  assert.equal(read(ra).used, 19421);
  assert.equal(read({ ...ra, key: '../state' }), null);
  assert.equal(read({ ...ra, day: '../' }), null);
  assert.equal(read({ ...ra, key: '0'.repeat(64) }), null);
  assert.equal(read(null), null);
  fs.appendFileSync(file(a), sample(88, 100).trimEnd());
  assert.equal(read(ra).used, 19421);
  fs.appendFileSync(file(a), '\n');
  assert.equal(read(ra).used, 88);
  fs.appendFileSync(file(a), event('context_compacted'));
  assert.equal(read(ra), null);
  fs.appendFileSync(file(a), sample(15, 100));
  assert.equal(read(ra).used, 15);
  fs.writeFileSync(file(a), sample(33, 100));
  assert.equal(read(ra).used, 33);
  fs.appendFileSync(file(a), event('thread_rolled_back'));
  assert.equal(read(ra), null);
  fs.unlinkSync(file(a));
  assert.equal(read(ra), null);
});

test('Context scans only a bounded tail, including numeric records split over blocks', (t) => {
  const { a, file, read } = mock(t);
  for (const extra of [1, 44, 100, 190, 265, 65535]) {
    fs.writeFileSync(
      file(a),
      'x'.repeat(70000) + '\n' + sample() + 'a'.repeat(65536 - extra) + '\n',
    );
    assert.equal(read(request(a))?.used, 19421, 'offset ' + extra);
  }
  fs.writeFileSync(file(a), sample() + 'x'.repeat(2200000) + '\n');
  assert.equal(read(request(a)), null);
  fs.appendFileSync(file(a), sample(41));
  assert.equal(read(request(a)).used, 41);
  const reset =
    JSON.stringify({
      timestamp: '2026-01-02T12:00:00.000Z',
      type: 'compacted',
      payload: { replacement_history: ['x'.repeat(100000)] },
    }) + '\n';
  fs.appendFileSync(file(a), reset);
  assert.equal(read(request(a)), null);
  fs.appendFileSync(file(a), sample(42));
  assert.equal(read(request(a)).used, 42);
});
test('Context refuses hard-linked inputs', (t) => {
  const { a, file, read } = mock(t);
  fs.writeFileSync(file(a), sample());
  try {
    fs.linkSync(file(a), file(a) + '.link');
  } catch (e) {
    if (['EPERM', 'ENOTSUP', 'EACCES'].includes(e.code))
      return t.skip('Hard links unavailable in this filesystem');
    throw e;
  }
  assert.equal(read(request(a)), null);
});

test('Context estimate never displays a percentage. Exact counts and native percentages are distinct', () => {
  const estimate = contextLabel({ mode: 'est', count: 12396 });
  assert.equal(estimate.tag, 'EST');
  assert.equal(estimate.main, '12.4k');
  assert(!JSON.stringify(estimate).includes('%'));
  assert.equal(contextLabel({ mode: 'est', count: 20001, partial: true }).main, '≥20k');
  assert.equal(contextLabel({ mode: 'est', count: 19999, partial: true }).main, '≥19.9k');
  const exact = contextLabel({ mode: 'count', used: 184418, limit: 258400, percent: 71 });
  assert.equal(exact.main, '71%');
  assert.equal(exact.detail, '184.4k / 258.4k');
  assert.equal(contextLabel({ mode: 'native', percent: 0 }).main, '0%');
  assert.equal(contextLabel({ mode: 'native', percent: 120 }).main, '—');
  assert.equal(contextLabel(null).main, '—');
  const choices = JSON.parse(
    normalize(
      JSON.stringify({
        look: 'ef',
        choices: {
          ef: { context: true, glass: true, tokenCount: 333 },
          ri: { context: false, glass: 'yes' },
        },
      }),
    ),
  ).choices;
  assert.deepEqual(choices.ef, { glass: true, context: true });
  assert.deepEqual(choices.ri, { context: false });
});
