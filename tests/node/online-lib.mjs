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
    const row = plain(this.prep().get(...this.args));
    return row && col ? row[col] : row;
  }
  async all() { return { success: true, results: this.prep().all(...this.args).map(plain), meta: {} }; }
  async run() {
    const s = this.prep();
    if (/\bRETURNING\b/i.test(this.sql)) return { success: true, results: s.all(...this.args).map(plain), meta: {} };
    const r = s.run(...this.args);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}

// The subset of D1 the Worker uses: prepare/bind/first/all/run and batch (one transaction).
export class D1 {
  constructor(raw) { this.raw = raw; }
  prepare(sql) { return new Stmt(this, sql); }
  async batch(stmts) {
    this.raw.exec('BEGIN');
    try {
      const out = [];
      for (const s of stmts) out.push(await s.all());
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
  const res = await handle(new Request('http://127.0.0.1:8787' + p, { method, headers, body }), env, { waitUntil() {} });
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch (e) { parsed = text; }
  return { status: res.status, body: parsed, headers: res.headers };
}
