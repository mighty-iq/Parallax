/* Parallax Online: the Cloudflare Worker (docs/dev/v1.4/ONLINE.md). ES modules, plain JavaScript, no framework,
   no runtime dependencies. Built by the Chimera community (https://discord.gg/chmr); code under the MIT licence.
   Every route answers JSON ({ error, message } with a 4xx or 5xx on failure), except the two sign-in steps a browser
   opens directly (redirects, or a short page when the sign-in cannot go on). Nothing about a request (address,
   browser, language) is logged or stored. */
import { VERSION } from './config.js';
import { HttpError, json, errorBody, corsHeaders, originAllowed } from './http.js';
import * as auth from './auth.js';
import * as me from './me.js';
import * as results from './results.js';
import * as social from './social.js';
import { throughCache } from './cache.js';

const ID = '([0-9a-z]{1,40})', KEY = '(\\d{4}-\\d{2}-\\d{2})';
// [method, path pattern (after /v1), handler(request, env, url, ...captures), navigation (no CORS, no Origin check)]
const ROUTES = [
  ['GET', '/health', health],
  ['GET', '/auth/discord/start', (r, e, u) => auth.start(r, e, u), true],
  ['GET', '/auth/discord/callback', (r, e, u) => auth.callback(r, e, u), true],
  ['POST', '/auth/exchange', (r, e) => auth.exchange(r, e)],
  ['POST', '/auth/logout', (r, e) => auth.logout(r, e)],
  ['POST', '/auth/dev', (r, e) => auth.dev(r, e)],
  ['GET', '/me', (r, e) => me.get(r, e)],
  ['PATCH', '/me', (r, e) => me.patch(r, e)],
  ['DELETE', '/me', (r, e) => me.remove(r, e)],
  ['GET', '/me/export', (r, e) => me.exportMine(r, e)],
  ['POST', '/me/snapshot', (r, e) => me.postSnapshot(r, e)],
  ['POST', '/me/donate', (r, e) => me.donate(r, e)],
  ['POST', '/results', (r, e) => results.post(r, e)],
  ['GET', '/boards/daily/' + KEY, (r, e, u, k) => results.board(r, e, 'daily', k)],
  ['GET', '/boards/climb/' + KEY, (r, e, u, k) => results.board(r, e, 'climb', k)],
  ['GET', '/boards/improved', (r, e) => results.improved(r, e)],
  ['GET', '/community/' + KEY, (r, e, u, k) => results.communityWeek(r, e, k)],
  ['GET', '/players/' + ID, (r, e, u, id) => social.player(r, e, id)],
  ['POST', '/challenges', (r, e) => social.createChallenge(r, e)],
  ['GET', '/challenges/' + ID, (r, e, u, id) => social.getChallenge(r, e, id)],
  ['POST', '/challenges/' + ID + '/results', (r, e, u, id) => social.postChallengeResult(r, e, id)],
  ['POST', '/reports', (r, e) => social.report(r, e)],
  ['GET', '/admin/reports', (r, e) => social.adminReports(r, e)],
  ['POST', '/admin/hide', (r, e) => social.adminHide(r, e)],
].map(([method, path, fn, nav]) => ({ method, re: new RegExp('^/v1' + path + '$'), fn, nav: !!nav }));

async function health(request, env) {
  try {
    await env.DB.prepare('SELECT 1 AS one').first();
    return json({ ok: true, version: VERSION });
  } catch (e) {
    return json({ ok: false, version: VERSION, error: 'db', message: 'The database does not answer.' }, 503);
  }
}

export function match(method, pathname) {
  const found = ROUTES.filter((r) => r.re.test(pathname));
  if (!found.length) return { status: 404 };
  const hit = found.find((r) => r.method === method || (method === 'HEAD' && r.method === 'GET'));
  if (!hit) return { status: 405, allow: [...new Set(found.map((r) => r.method))].join(', ') };
  return { route: hit, args: hit.re.exec(pathname).slice(1) };
}

export async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const withCors = (res) => {
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  };
  try {
    if (request.method === 'OPTIONS') {
      // a preflight: allowed origins get the CORS headers, others get none (their browser then stops the call)
      return new Response(null, { status: 204, headers: { ...cors, 'Cache-Control': 'no-store' } });
    }
    const m = match(request.method, url.pathname);
    if (m.status === 404) throw new HttpError(404, 'not-found', 'No such endpoint.');
    if (m.status === 405) throw new HttpError(405, 'method', 'This endpoint takes ' + m.allow + '.');
    if (!m.route.nav && origin && !originAllowed(origin, env)) throw new HttpError(403, 'origin', 'Parallax Online answers the Parallax app only.');
    // signed-out reads of boards and the community goal go through the edge cache (cache.js: 60 s, never with a token)
    const res = await throughCache(request, url, ctx, () => m.route.fn(request, env, url, ...m.args));
    return m.route.nav ? res : withCors(res);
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
