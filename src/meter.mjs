/* o200k_base compatible pre-token splitting. Vocabulary and pattern derived
   from openai/tiktoken (MIT, see assets/tiktoken-license.txt). No networking. */
const splitter =
  /[^\r\n\p{L}\p{N}]?[\p{Lu}\p{Lt}\p{Lm}\p{Lo}\p{M}]*[\p{Ll}\p{Lm}\p{Lo}\p{M}]+(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|[^\r\n\p{L}\p{N}]?[\p{Lu}\p{Lt}\p{Lm}\p{Lo}\p{M}]+[\p{Ll}\p{Lm}\p{Lo}\p{M}]*(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n/]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;
export function tokenizer(table) {
  const ranks = new Map(),
    encode = new TextEncoder();
  for (const line of table.trim().split('\n')) {
    const ix = line.indexOf(' ');
    if (ix !== -1) ranks.set(atob(line.substring(0, ix)), Number(line.substring(ix + 1)));
  }
  if (ranks.size !== 199998) throw new Error('Unknown token vocabulary');
  function cost(word) {
    let binary = '';
    for (const b of encode.encode(word)) binary += String.fromCharCode(b);
    if (ranks.has(binary)) return 1;
    // Cap pathological single runs, e.g. 20 kB of padding in a paste.
    if (binary.length > 384) {
      let total = 0;
      for (let i = 0; i < binary.length; i += 384) total += merge(binary.slice(i, i + 384));
      return total;
    }
    return merge(binary);
  }
  function merge(segment) {
    const parts = segment.split('');
    const pairs = parts.slice(1).map((v, i) => ranks.get(parts[i] + v) ?? Infinity);
    while (parts.length > 1) {
      let value = Infinity,
        at = -1;
      for (let i = 0; i < pairs.length; i++)
        if (pairs[i] < value) {
          value = pairs[i];
          at = i;
        }
      if (at < 0) break;
      parts.splice(at, 2, parts[at] + parts[at + 1]);
      pairs.splice(at, 1);
      for (const i of [at - 1, at])
        if (i >= 0 && i < pairs.length) pairs[i] = ranks.get(parts[i] + parts[i + 1]) ?? Infinity;
    }
    return parts.length;
  }
  return (text) => {
    let total = 0;
    for (const match of text.matchAll(splitter)) total += cost(match[0]);
    return total;
  };
}
export const RATE_PERIOD_MS = 1000;
export function average(record) {
  if (!record) return null;
  const { tokens, start, end } = record;
  if (!Number.isSafeInteger(tokens) || tokens <= 0) return null;
  if (!Number.isFinite(start) || start <= 0) return null;
  if (!Number.isFinite(end) || end <= start) return null;

  const duration = end - start;
  return {
    mode: 'avg',
    rate: (tokens * 1000) / duration,
    count: tokens,
    duration,
    at: end,
  };
}
export class HybridMeter {
  constructor(counter) {
    this.counter = counter;
    this.reset();
  }
  reset() {
    this.key = null;
    this.history = [];
    this.n = 0;
    this.seen = -Infinity;
    this.t0 = null;
    this.out = { mode: 'idle', rate: null, count: 0 };
  }
  begin(key) {
    this.reset();
    this.key = key;
    this.out.mode = 'waiting';
    return this.out;
  }
  tick(key, text, now) {
    if (!this.key || this.key !== key) return this.out;
    if (!text?.length && this.t0 === null) return this.out;
    if (this.t0 === null) this.firstText(key, now);
    const prev = this.history.at(-1);
    if (now <= prev.at) return this.out;
    const n = this.counter(text);
    if (n !== this.n) this.seen = now;
    if (n < this.n) {
      this.history = [{ at: now, n }];
      this.n = n;
      return (this.out = { mode: 'waiting', rate: null, count: n });
    }
    this.n = n;
    this.history.push({ at: now, n });
    while (this.history.length > 2 && this.history[1].at <= now - 3000) this.history.shift();
    const first = this.history[0],
      dt = now - first.at;
    if (n === 0 || now - this.seen > 1700 || dt < 240 || dt > 5300 || first.n >= n) {
      if (dt > 5300) this.history = [{ at: now, n }];
      return (this.out = { mode: 'waiting', rate: null, count: n });
    }
    return (this.out = {
      mode: 'est',
      rate: ((n - first.n) * 1000) / dt,
      count: n,
      duration: now - this.t0,
    });
  }
  firstText(key, now) {
    if (!key || this.key !== key || this.t0 !== null) return;
    this.t0 = now;
    this.history = [{ at: now, n: 0 }];
  }
  end(record) {
    if (!this.key || record?.key !== this.key) return this.out;
    this.reset();
    this.out = average(record) || this.out;
    return this.out;
  }
}
export function limits(quota, now) {
  if (!quota) return [];
  const windows = [quota.primary, quota.secondary];
  const result = [];
  for (const window of windows) {
    if (!window) continue;
    const { usedPercent, windowDurationMins: m, resetsAt } = window;
    if (!Number.isFinite(m) || m <= 0) continue;
    if (!Number.isFinite(usedPercent)) continue;

    let name = m + 'M';
    if (m % 60 === 0) name = m / 60 + 'H';
    if (m % 1440 === 0) name = m / 1440 + 'D';
    if (m === 1440) name = 'DAILY';
    if (m === 10080) name = 'WEEKLY';

    const reset = resetsAt > 0 ? resetsAt * 1000 : null;
    const expired = reset && now >= reset;
    const remaining = Math.max(0, Math.min(100, 100 - usedPercent));
    result.push({ name, left: expired ? null : remaining, reset });
  }
  return result;
}

export function contextLabel(value) {
  function short(n, partial = false) {
    if (n < 1000) return String(n);
    if (partial)
      return n < 1000000 ? Math.floor(n / 100) / 10 + 'k' : Math.floor(n / 10000) / 100 + 'M';
    if (n < 999950) return Number((n / 1000).toFixed(1)) + 'k';
    return Number((n / 1000000).toFixed(2)) + 'M';
  }
  if (value?.mode === 'est' && Number.isSafeInteger(value.count) && value.count > 0) {
    const prefix = value.partial ? '≥' : '';
    return {
      tag: 'EST',
      main: prefix + short(value.count, value.partial),
      detail: '',
      label:
        'Context estimate, ' +
        (value.partial ? 'at least ' : '') +
        value.count +
        ' loaded text tokens. Model limit unavailable.',
    };
  }
  if (
    ['count', 'native'].includes(value?.mode) &&
    Number.isInteger(value.percent) &&
    value.percent >= 0 &&
    value.percent <= 100
  ) {
    const full = value.mode === 'count';
    const desc = full ? ', ' + value.used + ' of ' + value.limit + ' tokens' : '';
    return {
      tag: '',
      main: value.percent + '%',
      detail: full ? short(value.used) + ' / ' + short(value.limit) : '',
      label: 'Context, ' + value.percent + '% used' + desc,
    };
  }
  return { tag: '', main: '—', detail: '', label: 'Context unavailable' };
}
