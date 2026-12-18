/* Parallax Online: the edge cache for public reads (ONLINE.md "Changes", 2026-12-17 and 18 Dec; DECISIONS). Answers that
   hold nothing about the caller come from the Workers Cache API (caches.default) for 60 s: a flood of reads then costs
   no D1 rows and almost no CPU, and nothing about the caller is kept (no address, no rate-limit key). Rules, tested in
   tests/node/online-cache.test.mjs:
   - only GET; most improved and the community goal whoever calls (they carry no `me`: an Authorization header changes
     nothing, RV-online-1.4 M1); a board only for a caller answered signed out (no token, or one that maps to no
     session): a signed-in board read carries `me` and the neighbourhood and is never looked up or stored here (its
     public part comes from D1's 60-second copy instead, results.js);
   - the key is the Worker's own origin and the path: never the query string, a header or anything a caller sends;
   - only a 200 answer is stored, as JSON with `Cache-Control: public, max-age=60` and without CORS headers (they are
     added per request, so one copy serves every allowed origin; a refused origin gets 403 before the cache);
   - the copy sent to a browser says `Cache-Control: no-store` (a browser never mixes a signed-out copy into a signed-in
     read) and `X-Parallax-Cache: hit` or `miss`;
   - a post or a hide drops the board's copy in this data centre (dropEdge); copies elsewhere live out their 60 s.
   The Cache API is documented as working for Workers on custom domains; on a workers.dev address it may do nothing,
   and every read then runs as before (docs/dev/v1.4/requests.md item 17). */

export const EDGE_TTL = 60;
const BOARD_PATH = /^\/v1\/boards\/(?:daily|climb)\/\d{4}-\d{2}-\d{2}$/;
const OPEN_PATH = /^\/v1\/(?:boards\/improved|community\/\d{4}-\d{2}-\d{2})$/;

// signedOut: true when the handler answers this request signed out (only then can a board come from the edge).
export function cacheable(request, url, signedOut) {
  if (request.method !== 'GET') return false;
  if (OPEN_PATH.test(url.pathname)) return true;
  return signedOut === true && BOARD_PATH.test(url.pathname);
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
export async function throughCache(request, url, ctx, answer, signedOut) {
  const c = edge();
  if (!c || !cacheable(request, url, signedOut)) return answer();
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

// Drops this data centre's copies of some paths (a board after a post or a hide). Never fails the request.
export function dropEdge(origin, paths, ctx) {
  const c = edge();
  if (!c || !paths.length) return Promise.resolve();
  const p = Promise.all(paths.map((x) => Promise.resolve().then(() => c.delete(new Request(origin + x, { method: 'GET' }))).catch(() => false))).catch(() => {});
  if (ctx && typeof ctx.waitUntil === 'function') { ctx.waitUntil(p); return Promise.resolve(); }
  return p;
}
