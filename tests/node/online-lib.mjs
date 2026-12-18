/* Helpers for the online tests (tests/node/online-*.test.mjs): a small stand-in for Cloudflare D1 over Node's
   built-in SQLite (node:sqlite, Node 22), the server's migrations applied to it, and a caller for the Worker's
   handler. No packages: the tests workflow runs Node without npm install. Not a test file itself. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const SERVER = path.join(ROOT, 'server');
export const serverModule = (name) => import(pathToFileURL(path.join(SERVER, 'src', name)).href);

// node:sqlite prints an ExperimentalWarning once; it says nothing the tests need.
let sqlite = null;
export async function loadSqlite() {
  if (sqlite !== null) return sqlite || null;
  const emit = process.emitWarning;
  process.emitWarning = (w, ...rest) => { if (!/SQLite/i.test(String(w && w.message || w))) emit.call(process, w, ...rest); };
  try { sqlite = await import('node:sqlite'); } catch (e) { sqlite = false; } finally { process.emitWarning = emit; }
  return sqlite || null;
}

const plain = (row) => (row ? { ...row } : null);

class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) {
    for (const a of args) if (a === undefined || typeof a === 'boolean' || (typeof a === 'object' && a !== null)) throw new Error('D1 stand-in: cannot bind ' + typeof a);
    return new Stmt(this.db, this.sql, args);
  }
  prep() { return this.db.raw.prepare(this.sql); }
  async first(col) {
    this.db.calls++;
    const row = plain(this.prep().get(...this.args));
    return row && col ? row[col] : row;
  }
  async all() { this.db.calls++; return this.allNow(); }
  allNow() { return { success: true, results: this.prep().all(...this.args).map(plain), meta: {} }; }
  async run() {
    this.db.calls++;
    const s = this.prep();
    if (/\bRETURNING\b/i.test(this.sql)) return { success: true, results: s.all(...this.args).map(plain), meta: {} };
    const r = s.run(...this.args);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}

// The subset of D1 the Worker uses: prepare/bind/first/all/run and batch (one transaction). `calls` counts the
// queries, each statement of a batch as one (the strict reading of D1's 50 queries per Worker invocation on the free
// plan), so the tests can hold every request under it.
export class D1 {
  constructor(raw) { this.raw = raw; this.calls = 0; this.most = { n: 0, path: null }; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(stmts) {
    this.raw.exec('BEGIN');
    try {
      const out = [];
      this.calls += stmts.length;
      for (const s of stmts) out.push(s.allNow());
      this.raw.exec('COMMIT');
      return out;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }
  async exec(sql) { this.raw.exec(sql); return { count: 1 }; }
  tableRows(table) { return this.raw.prepare('SELECT * FROM ' + table).all().map(plain); }
}

export async function freshDb() {
  const s = await loadSqlite();
  if (!s) return null;
  const raw = new s.DatabaseSync(':memory:');
  const dir = path.join(SERVER, 'migrations');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) raw.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  return new D1(raw);
}

// The kept sums (hist, tally, weeks) and the boards' entries against what a rebuild from the results gives (VISIBLE and
// the week of a result as in server/src/db.js): [] when they agree, else what differs.
export function keptSumsDiffer(db) {
  const q = (sql) => db.raw.prepare(sql).all().map(plain);
  const VIS = "r.hidden = 0 AND r.status NOT IN ('flagged', 'old-version') AND p.hidden = 0 AND p.post_results = 1 AND p.nickname IS NOT NULL";
  const WK = "CASE WHEN r.kind = 'climb' THEN r.key ELSE date(r.key, '-6 days', 'weekday 1') END";
  const sets = {
    entries: [q('SELECT kind, key, pid, rid, score, misses FROM entries ORDER BY kind, key, pid'),
      q('SELECT kind, key, pid, id AS rid, score, misses FROM (SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses, ROW_NUMBER() OVER (PARTITION BY r.kind, r.key, r.pid ' +
        "ORDER BY r.score DESC, r.misses ASC, r.at ASC) AS rn FROM results r JOIN players p ON p.id = r.pid WHERE r.kind IN ('daily', 'climb') AND " + VIS + ') WHERE rn = 1 ORDER BY kind, key, pid')],
    hist: [q('SELECT kind, key, score, misses, n FROM hist WHERE n <> 0 ORDER BY kind, key, score, misses'),
      q('SELECT kind, key, score, misses, COUNT(*) AS n FROM entries GROUP BY kind, key, score, misses ORDER BY kind, key, score, misses')],
    tally: [q('SELECT week, pid, metres, runs, plays, vpoints, vplays FROM tally ORDER BY week, pid'),
      q("SELECT wk AS week, pid, SUM(CASE WHEN kind = 'climb' THEN score ELSE 0 END) AS metres, SUM(kind = 'climb') AS runs, SUM(kind = 'daily') AS plays, " +
        "SUM(CASE WHEN kind = 'daily' AND status = 'ok' THEN score ELSE 0 END) AS vpoints, SUM(kind = 'daily' AND status = 'ok') AS vplays FROM (" +
        'SELECT r.pid AS pid, r.kind AS kind, r.score AS score, r.status AS status, ' + WK + " AS wk FROM results r JOIN players p ON p.id = r.pid WHERE r.kind IN ('daily', 'climb') AND " + VIS +
        ') GROUP BY wk, pid ORDER BY week, pid')],
    weeks: [q('SELECT week, metres, runs, plays, players FROM weeks WHERE players <> 0 OR metres <> 0 OR runs <> 0 OR plays <> 0 ORDER BY week'),
      q('SELECT week, SUM(metres) AS metres, SUM(runs) AS runs, SUM(plays) AS plays, COUNT(*) AS players FROM tally GROUP BY week ORDER BY week')],
  };
  const out = Object.entries(sets).filter(([, [a, b]]) => JSON.stringify(a) !== JSON.stringify(b))
    .map(([k, [a, b]]) => k + ': kept ' + JSON.stringify(a).slice(0, 400) + ' vs rebuilt ' + JSON.stringify(b).slice(0, 400));
  const neg = q('SELECT COUNT(*) AS n FROM hist WHERE n < 0')[0].n + q('SELECT COUNT(*) AS n FROM weeks WHERE metres < 0 OR runs < 0 OR plays < 0 OR players < 0')[0].n;
  if (neg) out.push(neg + ' kept counts below zero');
  return out;
}

// A test nonce (64 lower-case hex, as the app makes one) and its SHA-256 for the start's nh (RV-online-1.4 H1).
export async function nonceAndHash(seedText) {
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const nonce = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nonce:' + seedText)));
  return { nonce, nh: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))) };
}

// A Worker environment with test secrets made up here (never real values).
export function testEnv(db, extra = {}) {
  return { DB: db, ID_HASH_KEY: 'test-only-hash-key-0123456789abcdef', DISCORD_CLIENT_ID: '100000000000000001',
    DISCORD_CLIENT_SECRET: 'test-only-client-secret', DEV: '1', DEV_LOGIN: '1', APP_URL: 'http://127.0.0.1:8000/', ...extra };
}

export const ORIGIN = 'http://127.0.0.1:8000';

// call(handle, env, method, path, { body, token, origin, raw }) → { status, body, headers }
export async function call(handle, env, method, p, opts = {}) {
  const headers = {};
  if (opts.origin !== null) headers.Origin = opts.origin || ORIGIN;
  if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
  let body;
  if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body); }
  const before = env.DB && env.DB.calls;
  const res = await handle(new Request('http://127.0.0.1:8787' + p, { method, headers, body }), env, { waitUntil() {} });
  if (env.DB && typeof env.DB.calls === 'number' && env.DB.calls - before > env.DB.most.n) env.DB.most = { n: env.DB.calls - before, path: method + ' ' + p };
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch (e) { parsed = text; }
  return { status: res.status, body: parsed, headers: res.headers };
}
