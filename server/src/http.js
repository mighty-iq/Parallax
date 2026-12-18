/* Parallax Online: responses, errors, CORS and request bodies. Pure apart from the Response objects. */
import { APP_ORIGIN, APP_URL, BODY } from './config.js';

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra || null;
  }
}
export const fail = (status, code, message, extra) => { throw new HttpError(status, code, message, extra); };

export function isDev(env) { return !!env && String(env.DEV || '') === '1'; }

// The app's address (sign-ins return under its path, challenge links point at it): APP_URL, or the Worker variable
// APP_URL in local tests (DEV=1 only, as the Discord addresses).
export function appBase(env) {
  if (isDev(env) && typeof env.APP_URL === 'string' && /^https?:\/\/[^/\s?#]+\/[^\s?#]*$/.test(env.APP_URL)) return env.APP_URL;
  return APP_URL;
}

// CORS (ONLINE.md "Server"): the app's origin always; http://127.0.0.1:<port> and http://localhost:<port> only
// when the Worker runs with DEV=1 (local tests).
const LOCAL_RE = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/;
export function originAllowed(origin, env) {
  if (typeof origin !== 'string' || !origin) return false;
  if (origin === APP_ORIGIN) return true;
  return isDev(env) && LOCAL_RE.test(origin);
}

export function corsHeaders(origin, env) {
  if (!originAllowed(origin, env)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, ...headers } });
}

export function errorBody(e) {
  const out = { error: e.code, message: e.message };
  if (e.extra && typeof e.extra === 'object') Object.assign(out, e.extra);
  return out;
}

export function redirect(location, status = 302) {
  return new Response(null, { status, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

// A short page for a browser that reached a sign-in step it cannot finish (no return address known).
export function page(title, text, status = 400) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + '</title></head><body style="font:16px/1.5 system-ui,sans-serif;max-width:32em;margin:3em auto;padding:0 1em">' +
    '<h1 style="font-size:1.3em">' + esc(title) + '</h1><p>' + esc(text) + '</p><p><a href="' + esc(APP_URL) + '">Back to Parallax</a></p></body></html>';
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } });
}

// The request body as JSON, at most `limit` bytes (64 KB; donations 1 MB). Reads the stream itself, so a
// missing or wrong Content-Length cannot get round the limit.
export async function readJson(request, limit = BODY.max) { return (await readBody(request, limit)).data; }
// The body as JSON and as the text it came in (a large donation is stored as sent, saving a stringify of CPU time).
export async function readBody(request, limit = BODY.max) {
  const type = request.headers.get('Content-Type') || '';
  if (!/^application\/json\b/i.test(type)) fail(415, 'content-type', 'Send the body as application/json.');
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > limit) fail(413, 'too-large', 'The request body is too large.');
  if (!request.body) fail(400, 'body', 'The request needs a JSON body.');
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      try { await reader.cancel(); } catch (e) { /* the stream is dropped anyway */ }
      fail(413, 'too-large', 'The request body is too large.');
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  let data, text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(all); data = JSON.parse(text); } catch (e) { fail(400, 'json', 'The body is not valid JSON.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'json', 'The body must be a JSON object.');
  return { data, text };
}

// The bearer token of a signed-in call, or null.
export function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(h.trim());
  return m ? m[1] : null;
}
