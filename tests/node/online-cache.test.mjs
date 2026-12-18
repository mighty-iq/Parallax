/* Parallax Online (1.4 part A): the edge cache for public reads (server/src/cache.js; ONLINE.md "Changes" 17 and 18 Dec).
   The key is the Worker's origin and the path only; most improved and the community goal whoever calls (an
   Authorization header changes nothing: RV-online-1.4 M1), a board only for a caller answered signed out (no session);
   only 200 answers are stored, public for 60 s and without CORS headers; the caller's copy says no-store; a refused
   origin gets 403 before the cache; a post drops its board's copy; a failing cache never fails a read. The Worker runs
   over the D1 stand-in with a fake caches.default. */
import { freshDb, testEnv, call, serverModule, loadSqlite } from './online-lib.mjs';
import { dailyBody, devPlayer } from './online-handlers.test.mjs';

const today = () => new Date().toISOString().slice(0, 10);
const req = (p, headers = {}, method = 'GET') => new Request('http://127.0.0.1:8787' + p, { method, headers });

export async function run(t) {
  const K = await serverModule('cache.js');

  t.section('what is cached');
  const u = (p) => new URL('http://127.0.0.1:8787' + p);
  for (const p of ['/v1/boards/daily/2026-12-17', '/v1/boards/climb/2026-12-14']) {
    t.ok(K.cacheable(req(p), u(p), true), 'a board answered signed out: ' + p);
    t.ok(!K.cacheable(req(p), u(p), false) && !K.cacheable(req(p), u(p)), 'never a board answered signed in (it carries me): ' + p);
    t.ok(!K.cacheable(req(p, {}, 'HEAD'), u(p), true) && !K.cacheable(req(p, {}, 'POST'), u(p), true), 'GET only: ' + p);
  }
  for (const p of ['/v1/boards/improved', '/v1/community/2026-12-14']) {
    t.ok(K.cacheable(req(p), u(p)) && K.cacheable(req(p, { Authorization: 'Bearer ' + 'x'.repeat(43) }), u(p)), 'whoever calls (a token changes nothing: M1): ' + p);
    t.ok(!K.cacheable(req(p, {}, 'HEAD'), u(p)) && !K.cacheable(req(p, {}, 'POST'), u(p)), 'GET only: ' + p);
  }
  for (const p of ['/v1/me', '/v1/me/export', '/v1/players/abcdefghjkmn', '/v1/challenges/abcdefghjkmn', '/v1/health', '/v1/auth/discord/start', '/v1/boards/daily/today', '/v1/boards/daily/2026-12-17/x']) {
    t.ok(!K.cacheable(req(p), u(p), true), 'not cached: ' + p);
  }
  const k1 = K.cacheKey(u('/v1/boards/daily/2026-12-17?a=1')), k2 = K.cacheKey(u('/v1/boards/daily/2026-12-17?b=2&token=x'));
  t.eq([k1.url, k2.url], ['http://127.0.0.1:8787/v1/boards/daily/2026-12-17', 'http://127.0.0.1:8787/v1/boards/daily/2026-12-17'], 'the key drops the query string');
  t.eq([...k1.headers.keys()], [], 'the key carries no header of the caller');
  t.eq(K.EDGE_TTL, 60, '60 seconds');

  if (!(await loadSqlite())) { t.ok(true, 'node:sqlite is missing: the Worker part is skipped'); return; }
  const { handle } = await serverModule('index.js');
  const db = await freshDb(), env = testEnv(db);
  const store = new Map(), log = [];
  const fake = {
    async match(r) { log.push('match ' + r.url); const x = store.get(r.url); return x ? x.clone() : undefined; },
    async put(r, res) { log.push('put ' + r.url); store.set(r.url, res.clone()); },
    async delete(r) { log.push('delete ' + r.url); return store.delete(r.url); },
  };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  Object.defineProperty(globalThis, 'caches', { value: { default: fake }, configurable: true, writable: true });
  try {
    const A = await devPlayer(handle, env, 'ann', 'Ann'), B = await devPlayer(handle, env, 'ben', 'Ben');
    await call(handle, env, 'POST', '/v1/results', { token: A.token, body: dailyBody(20, 5) });
    const path = '/v1/boards/daily/' + today(), key = 'http://127.0.0.1:8787' + path;

    t.section('a signed-out read: miss, then hit');
    const r1 = await call(handle, env, 'GET', path, { origin: null });
    t.eq([r1.status, r1.headers.get('X-Parallax-Cache'), r1.headers.get('Cache-Control'), r1.body.total], [200, 'miss', 'no-store', 1], 'the first read runs the Worker (miss)');
    const kept = store.get(key);
    t.ok(!!kept, 'and is stored under the path');
    t.eq([kept.status, kept.headers.get('Cache-Control')], [200, 'public, max-age=60'], 'the stored copy: 200, public for 60 s');
    t.ok(![...kept.headers.keys()].some((h) => /^access-control/i.test(h)), 'without CORS headers');
    const keptBody = await kept.clone().json();
    t.ok(!('me' in keptBody) && !('near' in keptBody), 'and without me or a neighbourhood');
    const r2 = await call(handle, env, 'GET', path + '?fresh=1', { origin: 'https://mighty-iq.github.io' });
    t.eq([r2.headers.get('X-Parallax-Cache'), r2.body.total, r2.headers.get('Access-Control-Allow-Origin'), r2.headers.get('Cache-Control')],
      ['hit', 1, 'https://mighty-iq.github.io', 'no-store'], 'the next read is a hit (up to 60 s old, a query string changes nothing), with this origin\'s CORS headers');
    const r2b = await call(handle, env, 'GET', path, { token: 'not-a-real-token-but-long-enough-to-look-like-one' });
    t.eq([r2b.status, r2b.headers.get('X-Parallax-Cache'), r2b.body.total], [200, 'hit', 1], 'a token that maps to no session is answered signed out: from the edge too (a junk header costs nothing)');
    await call(handle, env, 'POST', '/v1/results', { token: B.token, body: dailyBody(30, 7) });
    t.ok(log.includes('delete ' + key) && !store.has(key), 'a post drops its board\'s copy in this data centre');
    const r2c = await call(handle, env, 'GET', path, { origin: null });
    t.eq([r2c.headers.get('X-Parallax-Cache'), r2c.body.total], ['miss', 2], 'so the next signed-out read is fresh');

    t.section('signed in: never cached');
    const n0 = log.length;
    const r3 = await call(handle, env, 'GET', path, { token: B.token });
    t.eq([r3.body.total, r3.body.me.rank, r3.headers.get('X-Parallax-Cache')], [2, 1, null], 'a signed-in read is fresh, with me');
    t.eq(log.length, n0, 'no lookup and no store with a token');
    const r4 = await call(handle, env, 'GET', '/v1/community/2026-12-14', { token: B.token });
    t.eq([r4.status, r4.headers.get('X-Parallax-Cache')], [200, 'miss'], 'the community goal goes through it signed in too (nothing in it is the caller\'s)');

    t.section('errors and refused origins are not stored');
    const bad = await call(handle, env, 'GET', '/v1/boards/climb/2026-12-17', { origin: null });
    t.eq([bad.status, store.has('http://127.0.0.1:8787/v1/boards/climb/2026-12-17')], [400, false], 'a 400 (not a Monday) is not stored');
    const n1 = log.length;
    const evil = await call(handle, env, 'GET', path, { origin: 'https://evil.example' });
    t.eq([evil.status, log.length], [403, n1], 'another origin gets 403 before any lookup');
    const com = await call(handle, env, 'GET', '/v1/community/2026-12-14', { origin: null });
    t.eq([com.status, com.headers.get('X-Parallax-Cache')], [200, 'hit'], 'the community goal: one copy for everyone');

    t.section('a deleted account leaves this data centre\'s copies (N1)');
    const mon = (k) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    const comPath = '/v1/community/' + mon(today()), impPath = '/v1/boards/improved', origin = 'http://127.0.0.1:8787';
    await call(handle, env, 'GET', path, { origin: null }); await call(handle, env, 'GET', comPath, { origin: null }); await call(handle, env, 'GET', impPath, { origin: null });
    t.ok([path, comPath, impPath].every((x) => store.has(origin + x)), 'the board, this week\'s goal and most improved are at the edge');
    const gone = await call(handle, env, 'DELETE', '/v1/me', { token: A.token });
    t.eq(gone.body, { ok: true, deleted: true }, 'Ann deletes her account');
    t.ok([path, comPath, impPath].every((x) => log.includes('delete ' + origin + x) && !store.has(origin + x)), 'their copies are dropped with it');
    const after = await call(handle, env, 'GET', path, { origin: null });
    t.eq([after.headers.get('X-Parallax-Cache'), after.body.total, after.body.top.map((e) => e.nickname)], ['miss', 1, ['Ben']], 'the next signed-out read is fresh, without her');

    t.section('a failing cache never fails a read');
    fake.match = async () => { throw new Error('cache down'); };
    fake.put = async () => { throw new Error('cache down'); };
    const r5 = await call(handle, env, 'GET', '/v1/boards/improved', { origin: null });
    t.eq([r5.status, r5.headers.get('X-Parallax-Cache')], [200, 'miss'], 'the Worker answers');
  } finally {
    if (had) Object.defineProperty(globalThis, 'caches', had); else delete globalThis.caches;
  }
  t.ok(!('caches' in globalThis) || !!had, 'the fake cache is removed');
}
