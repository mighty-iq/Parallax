/* Parallax Online: the Cloudflare Worker (docs/dev/v1.4/ONLINE.md). ES modules, plain JavaScript, no framework,
   no runtime dependencies. Built by the Chimera community (https://discord.gg/chmr); code under the MIT licence.
   Every route answers JSON ({ error, message } with a 4xx or 5xx on failure), except the two sign-in steps a browser
   opens directly (redirects, or a short page when the sign-in cannot go on). Nothing about a request (address,
   browser, language) is logged or stored. */
import { VERSION } from './config.js';
import { HttpError, json, errorBody, corsHeaders, originAllowed, isDev } from './http.js';
import * as auth from './auth.js';
import * as me from './me.js';
import * as results from './results.js';
import * as social from './social.js';
import { throughCache } from './cache.js';

const ID = '([0-9a-z]{1,40})', KEY = '(\\d{4}-\\d{2}-\\d{2})';
// [method, path pattern (after /v1), handler(request, env, url, ctx, ...captures), navigation (no CORS, no Origin check)]
const ROUTES = [
  ['GET', '/health', (r, e) => health(r, e)],
  ['GET', '/auth/discord/start', (r, e, u) => auth.start(r, e, u), true],
  ['GET', '/auth/discord/callback', (r, e, u, c) => auth.callback(r, e, u, c), true],
  ['POST', '/auth/exchange', (r, e) => auth.exchange(r, e)],
  ['POST', '/auth/logout', (r, e) => auth.logout(r, e)],
  ['POST', '/auth/dev', (r, e) => auth.dev(r, e)],
  ['GET', '/me', (r, e) => me.get(r, e)],
  ['PATCH', '/me', (r, e) => me.patch(r, e)],
  ['DELETE', '/me', (r, e) => me.remove(r, e)],
  ['GET', '/me/export', (r, e) => me.exportMine(r, e)],
  ['POST', '/me/snapshot', (r, e) => me.postSnapshot(r, e)],
  ['POST', '/me/donate', (r, e) => me.donate(r, e)],
  ['POST', '/results', (r, e, u, c) => results.post(r, e, c)],
  ['GET', '/boards/daily/' + KEY, (r, e, u, c, k) => results.board(r, e, u, c, 'daily', k)],
  ['GET', '/boards/climb/' + KEY, (r, e, u, c, k) => results.board(r, e, u, c, 'climb', k)],
  // nothing about the caller in these two: the edge copy serves everyone (cache.js)
  ['GET', '/boards/improved', (r, e, u, c) => throughCache(r, u, c, () => results.improved(r, e))],
  ['GET', '/community/' + KEY, (r, e, u, c, k) => throughCache(r, u, c, () => results.communityWeek(r, e, k))],
  ['GET', '/players/' + ID, (r, e, u, c, id) => social.player(r, e, id)],
  ['POST', '/challenges', (r, e) => social.createChallenge(r, e)],
  ['GET', '/challenges/' + ID, (r, e, u, c, id) => social.getChallenge(r, e, id)],
  ['POST', '/challenges/' + ID + '/results', (r, e, u, c, id) => social.postChallengeResult(r, e, id)],
  ['POST', '/reports', (r, e) => social.report(r, e)],
  ['GET', '/admin/reports', (r, e, u) => social.adminReports(r, e, u)],
  ['POST', '/admin/hide', (r, e, u, c) => social.adminHide(r, e, c)],
].map(([method, path, fn, nav]) => ({ method, re: new RegExp('^/v1' + path + '$'), fn, nav: !!nav }));

// GET /v1/health → { ok, version }; 503 when the database does not answer, or when ID_HASH_KEY is not the key the
// accounts were made with (its fingerprint in D1 differs: RV-online-1.4 H2).
async function health(request, env) {
  try {
    await env.DB.prepare('SELECT 1 AS one').first();
  } catch (e) {
    return json({ ok: false, version: VERSION, error: 'db', message: 'The database does not answer.' }, 503);
  }
  if (env.ID_HASH_KEY && String(env.ID_HASH_KEY).length >= 16) {
    let same = true;
    try { same = await auth.keyMatches(env); } catch (e) { return json({ ok: false, version: VERSION, error: 'db', message: 'The database does not answer.' }, 503); }
    if (!same) return json({ ok: false, version: VERSION, error: 'key', message: 'The server\'s ID_HASH_KEY is not the key its accounts were made with.' }, 503);
  }
  return json({ ok: true, version: VERSION });
}

export function match(method, pathname) {
  const found = ROUTES.filter((r) => r.re.test(pathname));
  if (!found.length) return { status: 404 };
  const hit = found.find((r) => r.method === method || (method === 'HEAD' && r.method === 'GET'));
  if (!hit) return { status: 405, allow: [...new Set(found.map((r) => r.method))].join(', ') };
  return { route: hit, args: hit.re.exec(pathname).slice(1) };
}

// Local tests only (DEV=1 and DEV_METER=1): D1's rows read and the D1 calls of each request, in two answer headers
// (tests/online/ holds public reads to a stated bound with 300 players: RV-online-1.4 M1). Never in a deployed Worker
// (tools/deploy-server.mjs refuses DEV).
function meter(db) {
  const m = { rows: 0, calls: 0 };
  const add = (r) => { const x = r && r.meta; if (x && Number.isFinite(x.rows_read)) m.rows += x.rows_read; return r; };
  const wrap = (s) => ({
    inner: s,
    bind: (...a) => wrap(s.bind(...a)),
    first: async (col) => { m.calls += 1; const r = add(await s.all()); const row = (r && r.results && r.results[0]) || null; return row && col ? row[col] : row; },
    all: async () => { m.calls += 1; return add(await s.all()); },
    run: async () => { m.calls += 1; return add(await s.run()); },
  });
  m.db = {
    prepare: (sql) => wrap(db.prepare(sql)),
    batch: async (list) => { m.calls += list.length; const out = await db.batch(list.map((x) => (x && x.inner) || x)); (out || []).forEach(add); return out; },
    exec: (sql) => db.exec(sql),
  };
  return m;
}

export async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const m = isDev(env) && String(env.DEV_METER || '') === '1' && env.DB ? meter(env.DB) : null;
  const envx = m ? { ...env, DB: m.db } : env;
  const finish = (res) => {
    if (m) { res.headers.set('X-Parallax-Rows-Read', String(m.rows)); res.headers.set('X-Parallax-D1-Calls', String(m.calls)); }
    return res;
  };
  const withCors = (res) => {
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return finish(res);
  };
  try {
    if (request.method === 'OPTIONS') {
      // a preflight: allowed origins get the CORS headers, others get none (their browser then stops the call)
      return new Response(null, { status: 204, headers: { ...cors, 'Cache-Control': 'no-store' } });
    }
    const hit = match(request.method, url.pathname);
    if (hit.status === 404) throw new HttpError(404, 'not-found', 'No such endpoint.');
    if (hit.status === 405) throw new HttpError(405, 'method', 'This endpoint takes ' + hit.allow + '.');
    if (!hit.route.nav && origin && !originAllowed(origin, env)) throw new HttpError(403, 'origin', 'Parallax Online answers the Parallax app only.');
    const res = await hit.route.fn(request, envx, url, ctx, ...hit.args);
    return hit.route.nav ? finish(res) : withCors(res);
  } catch (e) {
    if (e instanceof HttpError) return withCors(json(errorBody(e), e.status));
    // no request data in the log: only where it failed
    console.error('parallax-online: ' + (e && e.name ? e.name : 'Error') + ': ' + String(e && e.message).slice(0, 200));
    return withCors(json({ error: 'server', message: 'Something went wrong on the server. Try again later.' }, 500));
  }
}

export default {
  fetch(request, env, ctx) { return handle(request, env, ctx); },
};
