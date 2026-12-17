/* Parallax Online: sign-in with Discord (OAuth2, scope identify), one-time login codes, sessions.
   The Discord access token is used once to read the account's id and then dropped; the id is kept only as an
   HMAC with the Worker secret ID_HASH_KEY (ONLINE.md "Privacy"). */
import { DISCORD, TTL } from './config.js';
import { HttpError, fail, json, redirect, page, readJson, bearer, isDev, originAllowed } from './http.js';
import { randomToken, randomId, sha256Hex, uidOf, devUidOf, TOKEN_RE } from './crypto.js';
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

// The app address a sign-in returns to: an absolute http(s) URL on an allowed origin, without its fragment.
export function returnUrl(raw, env) {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  let u;
  try { u = new URL(raw); } catch (e) { return null; }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || !originAllowed(u.origin, env)) return null;
  u.hash = '';
  return u.toString();
}
function back(ret, query) {
  const u = new URL(ret);
  u.hash = '/online?' + query;
  return redirect(u.toString());
}

// GET /v1/auth/discord/start?return=<url> → 302 to Discord
export async function start(request, env, url) {
  needSecrets(env);
  if (!env.DISCORD_CLIENT_ID) fail(503, 'not-configured', 'The server is missing DISCORD_CLIENT_ID.');
  const ret = returnUrl(url.searchParams.get('return'), env);
  if (!ret) return page('Sign-in could not start', 'The address to return to is not Parallax. Open Parallax and tap Sign in again.', 400);
  const now = Date.now(), state = randomToken();
  await env.DB.batch([D.pruneLogins(env.DB, now), D.insertLogin(env.DB, await sha256Hex(state), 'state', ret, now + TTL.state)]);
  const q = new URLSearchParams({ response_type: 'code', client_id: String(env.DISCORD_CLIENT_ID), scope: 'identify', state,
    redirect_uri: callbackUrl(request), prompt: 'none' });
  return redirect(discordBase(env).authorize + '?' + q.toString());
}

async function discordId(env, request, code) {
  const base = discordBase(env).api;
  const form = new URLSearchParams({ client_id: String(env.DISCORD_CLIENT_ID), client_secret: String(env.DISCORD_CLIENT_SECRET || ''),
    grant_type: 'authorization_code', code, redirect_uri: callbackUrl(request) });
  const tr = await fetch(base + '/oauth2/token', { method: 'POST', body: form, signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' } });
  if (!tr.ok) return null;
  const tok = await tr.json().catch(() => null);
  if (!tok || typeof tok.access_token !== 'string') return null;
  const ur = await fetch(base + '/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (!ur.ok) return null;
  const user = await ur.json().catch(() => null);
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

// GET /v1/auth/discord/callback?code&state → 302 to <return>#/online?login=<code> (or ?error=<code>)
export async function callback(request, env, url) {
  needSecrets(env);
  const state = url.searchParams.get('state') || '';
  const st = TOKEN_RE.test(state) ? await D.takeLogin(env.DB, await sha256Hex(state), 'state') : null;
  const now = Date.now();
  if (!st || st.expires < now) return page('Sign-in expired', 'This sign-in link has expired or was used already. Open Parallax and tap Sign in again.', 400);
  const ret = st.data;
  if (url.searchParams.get('error')) return back(ret, 'error=denied');
  const code = url.searchParams.get('code') || '';
  if (!/^[A-Za-z0-9._~-]{1,200}$/.test(code)) return back(ret, 'error=discord');
  let did = null;
  try { did = await discordId(env, request, code); } catch (e) { did = null; }
  if (!did) return back(ret, 'error=discord');
  const p = await playerFor(env, await uidOf(String(env.ID_HASH_KEY), did), now);
  const login = randomToken();
  await D.insertLogin(env.DB, await sha256Hex(login), 'code', p.id, now + TTL.code).run();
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

// POST /v1/auth/exchange { code } → { token, player }
export async function exchange(request, env) {
  const body = await readJson(request);
  const code = typeof body.code === 'string' ? body.code : '';
  const now = Date.now();
  const row = TOKEN_RE.test(code) ? await D.takeLogin(env.DB, await sha256Hex(code), 'code') : null;
  if (!row || row.expires < now) fail(400, 'login-expired', 'This sign-in has expired. Tap Sign in again.');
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

// The signed-in player of a request (rolling the session and the last-seen day at most once a day), or null.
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
