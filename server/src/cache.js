/* Parallax Online: the edge cache for signed-out reads (ONLINE.md "Changes", 2026-12-17; DECISIONS). Boards (the Daily,
   the Climb, most improved) and the community goal are answered from the Workers Cache API (caches.default) for 60 s
   when the caller is signed out: a flood of reads then costs no D1 rows and almost no CPU, and nothing about the caller
   is kept (no address, no rate-limit key). Rules, tested in tests/node/online-cache.test.mjs:
   - only GET, only those paths, and only a request with no Authorization header at all (signed-in answers carry `me`
     and the neighbourhood: they are never looked up or stored, whatever the token's state);
   - the key is the Worker's own origin and the path: never the query string, a header or anything a caller sends;
   - only a 200 answer is stored, as JSON with `Cache-Control: public, max-age=60` and without CORS headers (they are
     added per request, so one copy serves every allowed origin; a refused origin gets 403 before the cache);
   - the copy sent to a browser says `Cache-Control: no-store` (a browser never mixes a signed-out copy into a signed-in
     read) and `X-Parallax-Cache: hit` or `miss`.
   The Cache API is documented as working for Workers on custom domains; on a workers.dev address it may do nothing,
   and every read then runs as before (docs/dev/v1.4/requests.md). */

export const EDGE_TTL = 60;
const PATHS = /^\/v1\/(?:boards\/(?:daily|climb)\/\d{4}-\d{2}-\d{2}|boards\/improved|community\/\d{4}-\d{2}-\d{2})$/;

export function cacheable(request, url) {
  return request.method === 'GET' && !request.headers.has('Authorization') && PATHS.test(url.pathname);
}

export function cacheKey(url) {
  return new Request(url.origin + url.pathname, { method: 'GET' });
}

export function edge() {
  try { return globalThis.caches && globalThis.caches.default ? globalThis.caches.default : null; } catch (e) { return null; }
}

// The copy kept at the edge (from a 200 answer's body).
export function stored(body) {
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + EDGE_TTL } });
}

// The copy sent to the caller (CORS headers are added by the router afterwards).
export function served(body, status, how) {
  return new Response(body, { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Parallax-Cache': how } });
}

// answer(): runs the handler. A failing cache never fails the read: it falls back to the handler's answer.
export async function throughCache(request, url, ctx, answer) {
  const c = edge();
  if (!c || !cacheable(request, url)) return answer();
  const key = cacheKey(url);
  let hit = null;
  try { hit = await c.match(key); } catch (e) { hit = null; }
  if (hit) return served(await hit.text(), 200, 'hit');
  const res = await answer();
  if (res.status !== 200) return res;
  const body = await res.text();
  const put = Promise.resolve().then(() => c.put(key, stored(body))).catch(() => {});
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  return served(body, 200, 'miss');
}
