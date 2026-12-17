/* Parallax Online: the Daily's epochs and app versions, as the server knows them (pure; tests/node/online-validate.test.mjs).
   A Daily epoch (js/engine/daily.js, config daily2.epochs) fixes which items a date deals. tools/deploy-server.mjs reads
   the epochs that have a start day from the app's own engine and writes them into the Worker's DAILY_EPOCHS variable,
   [{ n, from }]; the deploy runs again whenever js/engine/daily.js changes. A Daily dealt under an older epoch than its
   date's current one comes from an app that has not updated: the server answers 409 old-version (ONLINE.md "Changes",
   2026-12-17), and the verify job marks such a result old-version (off the boards, not flagged). */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// DAILY_EPOCHS text → [{ n, from }] sorted by start day; [] when missing or malformed (then nothing is refused).
export function parseEpochs(text) {
  let list;
  try { list = JSON.parse(String(text || '[]')); } catch (e) { return []; }
  if (!Array.isArray(list)) return [];
  const out = list.filter((e) => e && Number.isInteger(e.n) && e.n >= 1 && typeof e.from === 'string' && DAY_RE.test(e.from)).map((e) => ({ n: e.n, from: e.from }));
  return out.length === list.length ? out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.n - b.n)) : [];
}

// The epoch a date deals under: the last one begun on or before it (null before the first, or without a table).
export function epochAt(epochs, key) {
  let at = null;
  for (const e of epochs) if (e.from <= key) at = e;
  return at;
}

// 'old' when a Daily of `key` was dealt under an epoch older than the date's current one; 'current', 'newer' (an app
// newer than the server's table: accepted, the verify job judges it) or 'unknown' (no table, or a date before it).
export function dailyEpochState(epochs, key, ep) {
  const cur = epochAt(epochs, key);
  if (!cur) return 'unknown';
  return ep < cur.n ? 'old' : ep > cur.n ? 'newer' : 'current';
}

// App versions ('1.4.0', '1.4.0-test.2'): −1 when a is older than b, 0 the same, 1 newer; null when either is not one.
// A test build counts as older than its release.
export function compareVersions(a, b) {
  const p = (v) => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:-([0-9A-Za-z.-]+))?$/.exec(String(v || '')); return m ? [+m[1], +m[2], +m[3], m[4] || null] : null; };
  const x = p(a), y = p(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  if (x[3] === y[3]) return 0;
  if (x[3] === null) return 1;
  if (y[3] === null) return -1;
  return x[3].localeCompare(y[3], 'en', { numeric: true }) < 0 ? -1 : 1;
}
