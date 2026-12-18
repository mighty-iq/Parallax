/* Parallax Online: sign-in with Discord (OAuth2, scope identify), one-time login codes, sessions.
   The Discord access token is used once to read the account's id, then revoked and dropped; the id is kept only as an
   HMAC with the Worker secret ID_HASH_KEY (ONLINE.md "Privacy").

   A sign-in is bound to the device that started it (RV-online-1.4 H1; ONLINE.md "Changes" 18 Dec): the app keeps a
   nonce (32 random bytes as 64 lower-case hex) and sends its SHA-256 as `nh` to the start; the Worker carries nh in the
   signed OAuth state, writes it beside the one-time login code at the callback, and the exchange takes the code only
   with the nonce whose SHA-256 is nh. A login code made by anyone else's sign-in is then of no use on a device that did
   not start it. The state is signed with the Worker's key (HMAC) and never stored, so an anonymous start writes nothing
   (RV-online-1.4 M1); the return address is the app's own path on the app's origin (L1). Discord's consent screen shows
   on every sign-in (no prompt=none: sign-ins are rare, sessions last 180 days). */
import { DISCORD, TTL, KEY_CHECK } from './config.js';
import { HttpError, fail, json, redirect, page, readJson, bearer, isDev, appBase } from './http.js';
import { randomToken, randomId, sha256Hex, uidOf, devUidOf, hmacHex, hmacB64, safeEqual, textToB64, b64ToText, TOKEN_RE, HEX64_RE } from './crypto.js';
import { retPath } from './validate.js';
import * as D from './db.js';

function discordBase(env) {
  // the local mock of tests/online/ (DEV=1 only); production always talks to discord.com
  if (isDev(env)) return { authorize: env.DISCORD_AUTHORIZE_URL || DISCORD.authorize, api: env.DISCORD_API_BASE || DISCORD.api };
  return DISCORD;
}
function needSecrets(env) {
  if (!env.ID_HASH_KEY || String(env.ID_HASH_KEY).length < 16) fail(503, 'not-configured', 'The server is missing its ID_HASH_KEY secret.');
}
function callbackUrl(request) { return new URL(request.url).origin + '/v1/auth/discord/callback'; }

/* ---------- the key's fingerprint (RV-online-1.4 H2) ---------- */

// true when ID_HASH_KEY is the key the accounts were made with: its HMAC of a fixed text equals the fingerprint the
// deploy kept in D1 (meta 'key-check'). A database without one (a deploy older than the fingerprint) takes this key's.
export async function keyMatches(env) {
  const fp = await hmacHex(String(env.ID_HASH_KEY), KEY_CHECK);
  const row = await D.metaGet(env.DB, 'key-check');
  if (!row) { await D.metaAdd(env.DB, 'key-check', fp).run(); return true; }
  return safeEqual(String(row.value), fp);
}

/* ---------- the signed OAuth state ---------- */

// '1.<expiry, base 36>.<nh>.<return path, base64url>.<HMAC-SHA256 of the rest, base64url>'
export async function makeState(env, ret, nh, now) {
  const body = ['1', (now + TTL.state).toString(36), nh, textToB64(ret)].join('.');
  return body + '.' + (await hmacB64(String(env.ID_HASH_KEY), 'state:' + body));
}
// { ret, nh } of a state this Worker signed that has not expired, else null.
export async function readState(env, state, now) {
  if (typeof state !== 'string' || state.length > 700 || !/^[A-Za-z0-9._-]+$/.test(state)) return null;
  const parts = state.split('.');
  if (parts.length !== 5 || parts[0] !== '1' || !TOKEN_RE.test(parts[4])) return null;
  const body = parts.slice(0, 4).join('.');
  if (!safeEqual(parts[4], await hmacB64(String(env.ID_HASH_KEY), 'state:' + body))) return null;
  const exp = parseInt(parts[1], 36);
  if (!(exp >= now) || !HEX64_RE.test(parts[2])) return null;
  let ret;
  try { ret = b64ToText(parts[3]); } catch (e) { return null; }
  return { ret, nh: parts[2], exp };
}

// The app address a sign-in returns to: the app's origin with the path the start was given (checked again here).
function returnUrl(env, path) {
  const base = new URL(appBase(env));
  const p = retPath(path, base.pathname);
  return p ? base.origin + p : null;
}
function back(ret, query) {
  const u = new URL(ret);
  u.hash = '/online?' + query;
  return redirect(u.toString());
}

// GET /v1/auth/discord/start?ret=<the app's path>&nh=<SHA-256 of the device's nonce, 64 lower-case hex> → 302 to Discord
export async function start(request, env, url) {
  needSecrets(env);
  if (!env.DISCORD_CLIENT_ID) fail(503, 'not-configured', 'The server is missing DISCORD_CLIENT_ID.');
  const base = new URL(appBase(env));
  const ret = retPath(url.searchParams.get('ret'), base.pathname);
  if (!ret) return page('Sign-in could not start', 'The address to return to is not Parallax. Open Parallax and tap Sign in again.', 400);
  const nh = url.searchParams.get('nh') || '';
  if (!HEX64_RE.test(nh)) return page('Sign-in could not start', 'This sign-in did not come from the Parallax app. Open Parallax and tap Sign in again.', 400);
  const state = await makeState(env, ret, nh, Date.now());
  const q = new URLSearchParams({ response_type: 'code', client_id: String(env.DISCORD_CLIENT_ID), scope: 'identify', state, redirect_uri: callbackUrl(request) });
  return redirect(discordBase(env).authorize + '?' + q.toString());
}

// Discord: the code for an access token, the token for the account's id (nothing else is read), then the token is
// revoked (RV-online-1.4 L11; Discord ends the whole authorisation, so Parallax leaves the player's authorised apps).
async function discordId(env, request, code, ctx) {
  const base = discordBase(env).api, client = { client_id: String(env.DISCORD_CLIENT_ID), client_secret: String(env.DISCORD_CLIENT_SECRET || '') };
  const tr = await fetch(base + '/oauth2/token', { method: 'POST', body: new URLSearchParams({ ...client, grant_type: 'authorization_code', code, redirect_uri: callbackUrl(request) }),
    signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' } });
  if (!tr.ok) return null;
  const tok = await tr.json().catch(() => null);
  if (!tok || typeof tok.access_token !== 'string') return null;
  let user = null;
  try {
    const ur = await fetch(base + '/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    user = ur.ok ? await ur.json().catch(() => null) : null;
  } finally {
    const revoke = fetch(base + '/oauth2/token/revoke', { method: 'POST', body: new URLSearchParams({ ...client, token: tok.access_token, token_type_hint: 'access_token' }),
      signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(() => true, () => false);
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(revoke); else await revoke;
  }
  // only the id is read; the name, avatar and anything else in the answer are dropped here
  return user && typeof user.id === 'string' && /^\d{5,25}$/.test(user.id) ? user.id : null;
}

// The player of a uid (made on the first sign-in, with no nickname), marked seen now.
async function playerFor(env, uid, now) {
  let p = await D.playerByUid(env.DB, uid);
  if (p) {
    await D.touchSeen(env.DB, p.id, now).run();
    return p;
  }
  for (let i = 0; i < 3 && !p; i++) {
    const id = randomId();
    try { await D.insertPlayer(env.DB, { id, uid, at: now }); } catch (e) { if (!/UNIQUE/i.test(String(e && e.message))) throw e; }
    p = await D.playerByUid(env.DB, uid);
  }
  if (!p) fail(500, 'server', 'The account could not be made. Try again.');
  return p;
}

// GET /v1/auth/discord/callback?code&state → 302 to <app>#/online?login=<code> (or ?error=denied | discord | server)
export async function callback(request, env, url, ctx) {
  needSecrets(env);
  const now = Date.now();
  const st = await readState(env, url.searchParams.get('state') || '', now);
  const ret = st && returnUrl(env, st.ret);
  if (!st || !ret) return page('Sign-in expired', 'This sign-in link has expired or did not come from Parallax. Open Parallax and tap Sign in again.', 400);
  if (url.searchParams.get('error')) return back(ret, 'error=denied');
  const code = url.searchParams.get('code') || '';
  if (!/^[A-Za-z0-9._~-]{1,200}$/.test(code)) return back(ret, 'error=discord');
  // a key that is not the one the accounts were made with would make every returning player a new account
  if (!(await keyMatches(env))) return back(ret, 'error=server');
  let did = null;
  try { did = await discordId(env, request, code, ctx); } catch (e) { did = null; }
  if (!did) return back(ret, 'error=discord');
  const p = await playerFor(env, await uidOf(String(env.ID_HASH_KEY), did), now);
  const login = randomToken();
  await env.DB.batch([D.pruneLogins(env.DB, now), D.insertLogin(env.DB, await sha256Hex(login), 'code', p.id, now + TTL.code, st.nh)]);
  return back(ret, 'login=' + login);
}

export function publicPlayer(p, own) {
  const out = { id: p.id, nickname: p.nickname || null };
  if (own) Object.assign(out, { publicProfile: !!p.public_profile, postResults: !!p.post_results, donate: !!p.donate, admin: !!p.admin });
  return out;
}

async function newSession(env, pid, now) {
  const token = randomToken();
  await D.insertSession(env.DB, await sha256Hex(token), pid, now + TTL.session).run();
  return token;
}

// POST /v1/auth/exchange { code, nonce } → { token, player }. The code works once (taken whatever follows), and only
// with the nonce of the device that started the sign-in (400 device otherwise).
export async function exchange(request, env) {
  const body = await readJson(request);
  const code = typeof body.code === 'string' ? body.code : '';
  const nonce = typeof body.nonce === 'string' ? body.nonce : '';
  const now = Date.now();
  const row = TOKEN_RE.test(code) ? await D.takeLogin(env.DB, await sha256Hex(code), 'code') : null;
  if (!row || row.expires < now) fail(400, 'login-expired', 'This sign-in has expired. Tap Sign in again.');
  if (!HEX64_RE.test(nonce) || typeof row.nh !== 'string' || !safeEqual(await sha256Hex(nonce), row.nh)) {
    fail(400, 'device', 'This sign-in was started on another device or in another browser. Tap Sign in again here.');
  }
  const p = await D.playerById(env.DB, row.data);
  if (!p) fail(400, 'login-expired', 'This sign-in has expired. Tap Sign in again.');
  return json({ token: await newSession(env, p.id, now), player: publicPlayer(p, true) });
}

// POST /v1/auth/logout: this session ends (other devices stay signed in).
export async function logout(request, env) {
  const token = bearer(request);
  if (token) await D.deleteSession(env.DB, await sha256Hex(token)).run();
  return json({ ok: true });
}

// POST /v1/auth/dev { name } → { token, player }: local tests only (DEV=1 and DEV_LOGIN=1; tools/deploy-server.mjs refuses both).
export async function dev(request, env) {
  if (String(env.DEV_LOGIN || '') !== '1' || !isDev(env)) fail(404, 'not-found', 'No such endpoint.');
  needSecrets(env);
  const body = await readJson(request);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(name)) fail(400, 'name', 'A dev login needs a name (letters, digits, _ and -).');
  const now = Date.now();
  const p = await playerFor(env, await devUidOf(String(env.ID_HASH_KEY), name), now);
  return json({ token: await newSession(env, p.id, now), player: publicPlayer(p, true) });
}

// The signed-in player of a request (rolling the session and the last-seen day at most once a day), or null. A token
// that is not well formed costs no D1 read.
export async function sessionOf(request, env) {
  const token = bearer(request);
  if (!token || !TOKEN_RE.test(token)) return null;
  const hash = await sha256Hex(token), now = Date.now();
  const p = await D.sessionPlayer(env.DB, hash);
  if (!p) return null;
  if (p.s_expires < now) { await D.deleteSession(env.DB, hash).run(); return null; }
  const writes = [];
  if (p.s_expires - now < TTL.session - TTL.sessionRoll) writes.push(D.rollSession(env.DB, hash, now + TTL.session));
  if (now - p.seen > TTL.seenRoll) writes.push(D.touchSeen(env.DB, p.id, now));
  if (writes.length) await env.DB.batch(writes);
  delete p.s_expires;
  p.tokenHash = hash;
  return p;
}
export async function requirePlayer(request, env) {
  const p = await sessionOf(request, env);
  if (!p) throw new HttpError(401, 'signed-out', 'Sign in first.');
  return p;
}
