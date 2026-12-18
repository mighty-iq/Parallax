/* Parallax Online (1.4 part A): the Worker's handlers end to end in Node, over a D1 stand-in on node:sqlite
   (tests/node/online-lib.mjs) with the real migrations. Part 1: sign-in with Discord (Discord's endpoints stubbed; only
   the account id is kept, as an HMAC; the token revoked), the sign-in bound to the device that started it (the start's
   nh, the exchange's nonce: RV-online-1.4 H1), signed OAuth states (nothing stored at the start), return paths under the
   app's own path (L1), the key's fingerprint (H2), one-time login codes, sessions (hashed, rolling, expiring),
   nicknames, Daily and Climb results, boards signed in and out (shared ranks, the neighbourhood by keyset, the kept
   histogram), "post my results" off and on, profiles and snapshots, most improved from verified Dailies (M4) and the
   community goal from the kept week sums (M1), the kept sums against a rebuild after each step.
   Part 2 is online-social.test.mjs. Skips with a note where node:sqlite is missing (Node < 22.5). */
import fs from 'node:fs';
import path from 'node:path';
import { freshDb, testEnv, call, serverModule, loadSqlite, ORIGIN, keptSumsDiffer, nonceAndHash, D1, SERVER } from './online-lib.mjs';

const today = () => new Date().toISOString().slice(0, 10);
const DAYMS = 86400000;
const keyAdd = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * DAYMS).toISOString().slice(0, 10);
const monday = (k) => { const n = Math.round(Date.parse(k + 'T00:00:00Z') / DAYMS); return keyAdd(k, -((n + 3) % 7)); };
const SEED = 2147483648;

export function dailyBody(score, right, n = 8) {
  return { kind: 'daily', key: today(), score, appVersion: '1.4.0',
    detail: { ep: 3, right, items: Array.from({ length: n }, (x, i) => ({ s: SEED + 10 + i, r: i < right ? 0 : 1 })) } };
}
// A finished run (E.climb.over): below the top it ends at the second miss; at the top (20) misses may be 0 or 1.
export function climbBody(height, misses, attempt = 'A') {
  const steps = [];
  let m = 0;
  if (height >= 20) {
    for (let r = 1; r <= 20; r++) {
      if (r === 10) for (let k = 0; k < misses; k++) steps.push({ rung: r, m: m++, r: 1 });
      steps.push({ rung: r, m, r: 0 });
    }
  } else {
    for (let r = 1; r <= height; r++) steps.push({ rung: r, m: 0, r: 0 });
    for (let k = 0; k < misses; k++) steps.push({ rung: height + 1, m: m++, r: 1 });
  }
  return { kind: 'climb', key: monday(today()), score: height, appVersion: '1.4.0', detail: { attempt, misses, steps, skipped: [], cannot: [] } };
}
export async function devPlayer(handle, env, name, nickname) {
  const r = await call(handle, env, 'POST', '/v1/auth/dev', { body: { name } });
  if (nickname) await call(handle, env, 'PATCH', '/v1/me', { token: r.body.token, body: { nickname } });
  return { token: r.body.token, id: r.body.player.id };
}
// Discord's endpoints, stubbed: the token, the user (with fields Parallax must never keep) and the revocation.
export function discordStub(env, user, seen) {
  return async (u, init) => {
    const url = String(u);
    seen.push(url.replace(/^https:\/\/discord\.com\/api\/v10/, ''));
    if (url.endsWith('/oauth2/token/revoke')) { seen.revoked = new URLSearchParams(init.body).get('token'); return new Response(null, { status: 200 }); }
    if (url.endsWith('/oauth2/token')) {
      const f = new URLSearchParams(init.body);
      const good = f.get('code') === 'good-code' && f.get('client_secret') === env.DISCORD_CLIENT_SECRET;
      return Response.json(good ? { access_token: 'discord-access-token', token_type: 'Bearer' } : { error: 'invalid_grant' }, { status: good ? 200 : 400 });
    }
    if (url.endsWith('/users/@me')) return Response.json(user);
    return new Response('no', { status: 404 });
  };
}

export async function run(t) {
  if (!(await loadSqlite())) { t.ok(true, 'node:sqlite is missing: skipped (needs Node 22.5 or later)'); return; }
  const { handle } = await serverModule('index.js');
  const D = await serverModule('db.js');
  const db = await freshDb(), env = testEnv(db);
  const go = (m, p, o) => call(handle, env, m, p, o);
  const sums = (what) => { const d = keptSumsDiffer(db); t.ok(!d.length, 'the kept sums agree with a rebuild (' + what + ')' + (d.length ? ': ' + d.join(' / ') : '')); };

  t.section('health');
  const h = await go('GET', '/v1/health', { origin: null });
  t.eq([h.status, h.body.ok, h.body.version], [200, true, '1.4.0'], 'GET /v1/health');
  t.eq(db.tableRows('meta').map((r) => r.key), ['key-check'], 'the first health check keeps the key\'s fingerprint (a database without one)');
  t.ok(!JSON.stringify(db.tableRows('meta')).includes(env.ID_HASH_KEY), 'the fingerprint is an HMAC, never the key');
  t.eq((await go('GET', '/v1/nothing')).body.error, 'not-found', 'unknown paths: 404 not-found');
  t.eq((await go('PUT', '/v1/me')).status, 405, 'a known path with another method: 405');

  t.section('sign-in with Discord, bound to the device that started it');
  const dev1 = await nonceAndHash('device-1'), dev2 = await nonceAndHash('device-2');
  const startUrl = (ret, nh) => '/v1/auth/discord/start?' + new URLSearchParams({ ...(ret === undefined ? {} : { ret }), ...(nh === undefined ? {} : { nh }) });
  const page = (r, re) => r.status === 400 && typeof r.body === 'string' && re.test(r.body);
  t.ok(page(await go('GET', startUrl('/index.html'), { origin: null }), /did not come from the Parallax app/), 'a start without nh: 400');
  t.ok(page(await go('GET', startUrl('/index.html', dev1.nh.toUpperCase()), { origin: null }), /did not come from/), 'nh is lower-case hex');
  t.ok(page(await go('GET', startUrl('/index.html', dev1.nh.slice(1)), { origin: null }), /did not come from/), 'nh has 64 characters');
  for (const bad of ['https://evil.example/x', '//evil.example/x', '/a/../b', 'index.html', '/a?b=1']) {
    t.ok(page(await go('GET', startUrl(bad, dev1.nh), { origin: null }), /not Parallax/), 'a return path off the app is refused: ' + bad);
  }
  const st = await go('GET', startUrl('/index.html', dev1.nh) + '&return=' + encodeURIComponent('https://evil.example/'), { origin: null });
  const loc = new URL(st.headers.get('Location'));
  t.eq([st.status, loc.origin + loc.pathname, loc.searchParams.get('scope'), loc.searchParams.get('response_type')],
    [302, 'https://discord.com/oauth2/authorize', 'identify', 'code'], '302 to Discord with scope identify (an old return= is ignored)');
  t.eq(loc.searchParams.get('prompt'), null, 'no prompt=none: Discord asks every time');
  t.eq(loc.searchParams.get('redirect_uri'), 'http://127.0.0.1:8787/v1/auth/discord/callback', 'the callback is the Worker\'s own');
  const state = loc.searchParams.get('state');
  t.ok(/^1\.[0-9a-z]+\.[0-9a-f]{64}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(state) && state.includes(dev1.nh), 'a signed state carrying nh');
  t.eq(db.tableRows('logins').length, 0, 'the start writes nothing (M1: an anonymous start costs no D1 write)');

  const seen = [], user = { id: '123456789012345678', username: 'someone_on_discord', global_name: 'Some One', avatar: 'abc', email: 'someone@example.invalid' };
  const realFetch = globalThis.fetch;
  const viaDiscord = async (s, code = 'good-code') => {
    globalThis.fetch = discordStub(env, user, seen);
    try { return await go('GET', '/v1/auth/discord/callback?code=' + code + '&state=' + encodeURIComponent(s), { origin: null }); } finally { globalThis.fetch = realFetch; }
  };
  const forged = state.slice(0, -2) + (state.endsWith('AA') ? 'BB' : 'AA');
  t.ok(page(await viaDiscord(forged), /expired or did not come from Parallax/) && !seen.length, 'a state with a wrong signature: 400, Discord never called');
  const other = state.replace(dev1.nh, dev2.nh);
  t.ok(page(await viaDiscord(other), /did not come from Parallax/), 'a state whose nh was swapped: 400');
  const cb = await viaDiscord(state);
  const back = new URL(cb.headers.get('Location'));
  t.eq([cb.status, back.origin + back.pathname], [302, ORIGIN + '/index.html'], 'back to the app\'s path on the app\'s origin');
  t.ok(/^#\/online\?login=[A-Za-z0-9_-]{43}$/.test(back.hash), 'with a one-time login code in the fragment');
  t.eq(seen.slice(), ['/oauth2/token', '/users/@me', '/oauth2/token/revoke'], 'Discord\'s token, users and revoke endpoints, nothing else');
  t.eq(seen.revoked, 'discord-access-token', 'the Discord token is revoked after its one use (L11)');
  const everything = JSON.stringify(['players', 'sessions', 'logins', 'results'].map((x) => db.tableRows(x)));
  t.ok(!/someone|Some One|123456789012345678|discord-access-token|abc"/.test(everything), 'no Discord name, id, avatar, email or token is stored');
  t.eq(db.tableRows('logins').map((r) => r.nh), [dev1.nh], 'the login code\'s row keeps nh, nothing else of the device');
  const code = back.hash.split('login=')[1];
  const ex0 = await go('POST', '/v1/auth/exchange', { body: { code, nonce: dev2.nonce } });
  t.eq([ex0.status, ex0.body.error], [400, 'device'], 'another device\'s nonce: 400 device (a login link sent by someone else signs nobody in)');
  t.eq((await go('POST', '/v1/auth/exchange', { body: { code, nonce: dev1.nonce } })).body.error, 'login-expired', 'and the code is spent: it works once, whatever happened');
  const cb1 = await viaDiscord((new URL((await go('GET', startUrl('/index.html', dev1.nh), { origin: null })).headers.get('Location'))).searchParams.get('state'));
  const code1 = new URL(cb1.headers.get('Location')).hash.split('login=')[1];
  t.eq((await go('POST', '/v1/auth/exchange', { body: { code: code1 } })).body.error, 'device', 'no nonce: 400 device (an app from before the fix cannot use a code)');
  const cb2 = await viaDiscord((new URL((await go('GET', startUrl('/index.html', dev1.nh), { origin: null })).headers.get('Location'))).searchParams.get('state'));
  const ex = await go('POST', '/v1/auth/exchange', { body: { code: new URL(cb2.headers.get('Location')).hash.split('login=')[1], nonce: dev1.nonce } });
  t.eq([ex.status, ex.body.player.nickname, ex.body.player.postResults, ex.body.player.publicProfile], [200, null, true, false],
    'the device that started it: a session token and a player with no nickname, posting on, profile private');
  const tokA = ex.body.token;
  t.ok(!JSON.stringify(db.tableRows('sessions')).includes(tokA), 'the session token is stored only as its hash');
  // the same Discord account signs in again: the same player
  const cb3 = await viaDiscord((new URL((await go('GET', startUrl('/', dev2.nh), { origin: null })).headers.get('Location'))).searchParams.get('state'));
  const ex2 = await go('POST', '/v1/auth/exchange', { body: { code: new URL(cb3.headers.get('Location')).hash.split('login=')[1], nonce: dev2.nonce } });
  t.eq(ex2.body.player.id, ex.body.player.id, 'the same Discord account is the same player');
  t.eq(db.tableRows('players').length, 1, 'one player row');
  const st3 = (new URL((await go('GET', startUrl('/', dev2.nh), { origin: null })).headers.get('Location'))).searchParams.get('state');
  const denied = await go('GET', '/v1/auth/discord/callback?error=access_denied&state=' + encodeURIComponent(st3), { origin: null });
  t.eq(new URL(denied.headers.get('Location')).hash, '#/online?error=denied', 'a cancelled sign-in goes back with error=denied');
  t.eq((await go('POST', '/v1/auth/logout', { token: ex2.body.token })).body, { ok: true }, 'logout');
  t.eq((await go('GET', '/v1/me', { token: ex2.body.token })).status, 401, 'that session is over');
  t.eq((await go('GET', '/v1/me', { token: tokA })).status, 200, 'the other device stays signed in');

  t.section('states expire; return paths under the app\'s own path (L1)');
  const A = await serverModule('auth.js');
  const old = await A.makeState(env, '/index.html', dev1.nh, Date.now() - 11 * 60000);
  t.ok(page(await viaDiscord(old), /expired/), 'a state older than 10 minutes: 400');
  const penv = testEnv(db, { APP_URL: 'http://127.0.0.1:8000/Parallax/' });
  const pstart = async (ret) => call(handle, penv, 'GET', startUrl(ret, dev1.nh), { origin: null });
  const retOf = async (ret) => {
    const r = await pstart(ret);
    if (r.status !== 302) return r.status;
    return (await A.readState(penv, new URL(r.headers.get('Location')).searchParams.get('state'), Date.now())).ret;
  };
  t.eq([await retOf(undefined), await retOf('/Parallax/'), await retOf('/Parallax/index.html'), await retOf('/Parallax')],
    ['/Parallax/', '/Parallax/', '/Parallax/index.html', '/Parallax/'], 'the app\'s path or below it (none: the app\'s own)');
  t.eq([await retOf('/'), await retOf('/Parallax2/'), await retOf('/other/Parallax/'), await retOf('/Parallax/./x')], [400, 400, 400, 400], 'other paths of the origin are refused');
  const prod = testEnv(db, { DEV: '0', APP_URL: 'https://evil.example/Parallax/' });
  const ps = await call(handle, prod, 'GET', startUrl('/Parallax/index.html', dev1.nh), { origin: null });
  const pst = new URL(ps.headers.get('Location')).searchParams.get('state');
  globalThis.fetch = discordStub(prod, user, []);
  let pcb;
  try { pcb = await call(handle, prod, 'GET', '/v1/auth/discord/callback?code=good-code&state=' + encodeURIComponent(pst), { origin: null }); } finally { globalThis.fetch = realFetch; }
  t.ok(pcb.headers.get('Location').startsWith('https://mighty-iq.github.io/Parallax/index.html#/online?login='), 'without DEV=1 the app address is the live one (a Worker variable cannot move it)');
  t.ok(page(await call(handle, prod, 'GET', startUrl('/other/', dev1.nh), { origin: null }), /not Parallax/), 'and another path of the Pages origin is refused (other sites share it)');

  t.section('the key\'s fingerprint (H2)');
  const kenv = testEnv(db, { ID_HASH_KEY: 'another-key-of-thirty-two-chars!!' });
  const kh = await call(handle, kenv, 'GET', '/v1/health', { origin: null });
  t.eq([kh.status, kh.body.ok, kh.body.error], [503, false, 'key'], 'a Worker whose ID_HASH_KEY is not the accounts\' key fails /v1/health');
  const ks = new URL((await call(handle, kenv, 'GET', startUrl('/', dev1.nh), { origin: null })).headers.get('Location')).searchParams.get('state');
  const seen2 = [];
  globalThis.fetch = discordStub(kenv, user, seen2);
  let kcb;
  try { kcb = await call(handle, kenv, 'GET', '/v1/auth/discord/callback?code=good-code&state=' + encodeURIComponent(ks), { origin: null }); } finally { globalThis.fetch = realFetch; }
  t.ok(new URL(kcb.headers.get('Location')).hash === '#/online?error=server' && !seen2.length, 'and refuses sign-ins (no new accounts for everyone), before calling Discord');
  t.eq((await go('GET', '/v1/health', { origin: null })).status, 200, 'the right key is fine');

  t.section('sessions');
  const sess = db.tableRows('sessions').find((s) => s.pid === ex.body.player.id);
  db.raw.prepare('UPDATE sessions SET expires = ?1 WHERE hash = ?2').run(Date.now() + 100 * DAYMS, sess.hash);
  await go('GET', '/v1/me', { token: tokA });
  const rolled = db.raw.prepare('SELECT expires FROM sessions WHERE hash = ?1').get(sess.hash).expires;
  t.ok(rolled > Date.now() + 179 * DAYMS, 'a signed-in call moves the expiry on to 180 days (rolling)');
  db.raw.prepare('UPDATE sessions SET expires = ?1 WHERE hash = ?2').run(Date.now() - 1, sess.hash);
  t.eq((await go('GET', '/v1/me', { token: tokA })).body.error, 'signed-out', 'an expired session is refused');
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM sessions WHERE hash = ?1').get(sess.hash).n, 0, 'and deleted');
  t.eq((await go('POST', '/v1/auth/dev', { body: { name: 'x' } })).status, 200, 'dev login with DEV_LOGIN=1');
  t.eq((await call(handle, testEnv(db, { DEV_LOGIN: '0' }), 'POST', '/v1/auth/dev', { body: { name: 'x' } })).status, 404, 'no dev login without DEV_LOGIN=1');
  t.eq((await call(handle, testEnv(db, { DEV: '0' }), 'POST', '/v1/auth/dev', { body: { name: 'x' }, origin: null })).status, 404, 'nor without DEV=1 (and a call with no Origin)');

  t.section('nicknames');
  const Al = await devPlayer(handle, env, 'alice');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: dailyBody(20, 5) })).body.error, 'nickname-needed', 'nothing is posted before a nickname');
  t.eq((await go('PATCH', '/v1/me', { token: Al.token, body: { nickname: 'Admin' } })).body.error, 'nickname-reserved', 'reserved names');
  t.eq((await go('PATCH', '/v1/me', { token: Al.token, body: { nickname: 'Alice' } })).body.player.nickname, 'Alice', 'a nickname');
  const B = await devPlayer(handle, env, 'bob');
  t.eq((await go('PATCH', '/v1/me', { token: B.token, body: { nickname: 'ALICE' } })).body.error, 'nickname-taken', 'unique ignoring case');
  for (const look of ['A1ice', 'AIice', 'ALlCE']) t.eq((await go('PATCH', '/v1/me', { token: B.token, body: { nickname: look } })).body.error, 'nickname-taken', 'unique on the folded form (L2): ' + look);
  await go('PATCH', '/v1/me', { token: B.token, body: { nickname: 'Bob' } });

  t.section('the Daily');
  const pA = await go('POST', '/v1/results', { token: Al.token, body: dailyBody(20, 5) });
  t.eq([pA.status, pA.body.rank, pA.body.of], [201, 1, 1], 'posted: rank 1 of 1');
  t.eq(pA.body.board.top[0].checked, false, 'an entry the verify job has not re-scored yet says so (checked: false)');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: dailyBody(36, 8) })).body.error, 'already-posted', 'the first scored attempt only');
  const others = [['carol', 'Carol', 20, 5], ['dan', 'Dan', 30, 7], ['eve', 'Eve', 12, 3], ['fay', 'Fay', 20, 5], ['gus', 'Gus', 8, 2], ['hal', 'Hal', 6, 2]];
  const P = { A: Al, B };
  for (const [n, nick, s, r] of others) { P[n] = await devPlayer(handle, env, n, nick); await go('POST', '/v1/results', { token: P[n].token, body: dailyBody(s, r) }); }
  sums('seven Dailies');
  const pub = await go('GET', '/v1/boards/daily/' + today(), { origin: null });
  t.eq(pub.body.total, 7, 'seven on the board');
  t.eq(pub.body.top.map((e) => [e.rank, e.score]), [[1, 30], [2, 20], [2, 20]], 'the top 3 with shared ranks');
  t.ok(!('near' in pub.body) && !('me' in pub.body), 'signed out: no neighbourhood, no me');
  t.eq(pub.body.scores.map((s) => [s.score, s.n]), [[30, 1], [20, 3], [12, 1], [8, 1], [6, 1]], 'the histogram (no names) for "would rank"');
  t.ok(pub.body.top.every((e) => e.id && e.rid && e.nickname && e.extra && e.extra.n === 8), 'entries: rank, player id, result id, nickname, score, extra');
  const meG = await go('GET', '/v1/boards/daily/' + today(), { token: P.gus.token });
  t.eq(meG.body.me, { shown: true, rank: 6, shared: false, score: 8, misses: 0 }, 'me: rank 6');
  t.eq(meG.body.near.slice(1).map((e) => e.nickname), ['Eve', 'Gus', 'Hal'], 'near: two above, the player, the one below');
  const third = pub.body.scores && [...db.raw.prepare("SELECT pid FROM entries WHERE kind = 'daily' AND score = 20 ORDER BY pid").all()].pop().pid;
  t.eq(meG.body.near[0].id, third, 'the first of them is the last (by player id) of the three sharing 2nd');
  t.eq(meG.body.near.map((e) => e.rank), [2, 5, 6, 7], 'near holds two above (a shared 2nd, 5th), Gus 6th, Hal 7th');
  const meC = await go('GET', '/v1/boards/daily/' + today(), { token: P.carol.token });
  const tied = db.raw.prepare("SELECT e.pid AS id FROM entries e WHERE kind = 'daily' AND key = ?1 ORDER BY score DESC, misses, pid").all(today()).map((r) => r.id);
  const at = tied.indexOf(P.carol.id);
  t.eq(meC.body.near.map((e) => e.id), tied.slice(Math.max(0, at - 2), at + 3), 'among equal scores the neighbourhood follows the board\'s order by player id');
  t.eq((await go('GET', '/v1/boards/daily/2026-02-30')).body.error, 'key', 'a board key must be a date');
  const B0 = await go('GET', '/v1/boards/daily/' + today(), { token: B.token });
  t.eq([B0.body.me, B0.body.near], [null, []], 'signed in without a result: me null, near empty');

  t.section('post my results: off and on');
  await go('PATCH', '/v1/me', { token: P.dan.token, body: { postResults: false } });
  const off = await go('GET', '/v1/boards/daily/' + today(), { token: P.dan.token });
  t.eq([off.body.total, off.body.top[0].score, off.body.me.shown, off.body.me.status], [6, 20, false, 'posting-off'], 'switched off: Dan leaves the board at once');
  sums('posting off');
  t.eq((await go('POST', '/v1/results', { token: P.dan.token, body: climbBody(5, 2) })).body.error, 'posting-off', 'and posts nothing');
  await go('PATCH', '/v1/me', { token: P.dan.token, body: { postResults: true } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.top[0].nickname, 'Dan', 'switched on again: back on the board');
  sums('posting on again');

  t.section('the Climb');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: climbBody(12, 2, 'A') })).body.rank, 1, 'attempt A: height 12');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: climbBody(15, 2, 'B') })).body.board.me.score, 15, 'attempt B higher: the week\'s best counts');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: climbBody(9, 2, 'C') })).body.board.me.score, 15, 'attempt C lower: the best stays');
  t.eq((await go('POST', '/v1/results', { token: Al.token, body: climbBody(20, 0, 'B') })).body.error, 'already-posted', 'each attempt once');
  await go('POST', '/v1/results', { token: B.token, body: climbBody(20, 1, 'A') });
  await go('POST', '/v1/results', { token: P.carol.token, body: climbBody(20, 0, 'A') });
  t.eq((await go('POST', '/v1/results', { token: P.eve.token, body: climbBody(7, 1, 'A') })).body.error, 'climb-unfinished', 'a run is posted when it is over');
  const cb4 = await go('GET', '/v1/boards/climb/' + monday(today()), { token: Al.token });
  t.eq(cb4.body.top.map((e) => [e.nickname, e.score, e.extra.misses, e.rank]), [['Carol', 20, 0, 1], ['Bob', 20, 1, 2], ['Alice', 15, 2, 3]], 'height, then fewer misses');
  t.eq(cb4.body.total, 3, 'one entry per player (the best of three attempts)');
  t.eq((await go('GET', '/v1/boards/climb/' + today())).status, today() === monday(today()) ? 200 : 400, 'a Climb week is named by its Monday');
  sums('Climb runs');

  t.section('the board\'s public part: D1\'s 60-second copy, dropped on change');
  const ck = 'board:daily:' + today();
  await go('GET', '/v1/boards/daily/' + today(), { origin: null });
  t.ok(!!db.raw.prepare('SELECT 1 AS x FROM cache WHERE key = ?1').get(ck), 'a read keeps the public part in D1');
  db.raw.prepare('UPDATE cache SET data = ?2 WHERE key = ?1').run(ck, JSON.stringify({ kind: 'daily', key: today(), total: 99, scores: [], top: [] }));
  t.eq((await go('GET', '/v1/boards/daily/' + today(), { token: P.gus.token })).body.total, 99, 'the next read, signed in or out, takes it (no histogram read)');
  db.raw.prepare('UPDATE cache SET at = ?2 WHERE key = ?1').run(ck, Date.now() - 61000);
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 7, 'after 60 seconds it is computed again');
  db.raw.prepare('UPDATE cache SET data = ?2 WHERE key = ?1').run(ck, JSON.stringify({ kind: 'daily', key: today(), total: 99, scores: [], top: [] }));
  const H = await devPlayer(handle, env, 'ian', 'Ian');
  t.eq((await go('POST', '/v1/results', { token: H.token, body: dailyBody(4, 1) })).body.of, 8, 'a post drops the copy: its board is fresh');
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 8, 'and so is the next read');

  t.section('profiles and snapshots');
  const snapData = { abilities: { Vz: { level: 44, lo: 28, hi: 59 }, VB: { level: 50, lo: 40, hi: 60 } }, climbBest: 15, check: { far: 2 } };
  t.eq((await go('POST', '/v1/me/snapshot', { token: Al.token, body: { data: snapData } })).body.error, 'profile-private', 'no snapshot while the profile is private');
  await go('PATCH', '/v1/me', { token: Al.token, body: { publicProfile: true } });
  const sn = await go('POST', '/v1/me/snapshot', { token: Al.token, body: { data: snapData } });
  t.eq([sn.status, Object.keys(sn.body.data.abilities)], [201, ['Vz']], 'a snapshot: whitelisted fields only');
  t.eq((await go('POST', '/v1/me/snapshot', { token: Al.token, body: { data: snapData } })).body.error, 'limit', 'one a day');
  const prof = await go('GET', '/v1/players/' + Al.id, { origin: null });
  t.eq([prof.body.public, prof.body.snapshot.data.climbBest, prof.body.daily.length, prof.body.climbBest.height], [true, 15, 1, 15], 'a public profile: the snapshot, recent Dailies, the Climb best');
  t.eq([prof.body.snapshot.selfReported, prof.body.daily[0].checked, prof.body.climbBest.checked], [true, false, false], 'the snapshot is marked as the player\'s own report; posted results say whether they are checked (M4)');
  t.ok(!JSON.stringify(prof.body).includes('"check"') && !JSON.stringify(prof.body).includes('VB'), 'never Spatial Check numbers or the verbal control (rule 10)');
  t.eq(Object.keys((await go('GET', '/v1/players/' + B.id)).body), ['id', 'nickname', 'public'], 'a private profile: the nickname only');
  await go('PATCH', '/v1/me', { token: Al.token, body: { publicProfile: false } });
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM snapshots').get().n, 0, 'going private deletes the snapshots');

  t.section('most improved: verified Dailies only (M4)');
  const ins = db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, app, status, at) VALUES (?1, ?2, 'daily', ?3, '', ?4, 0, '{}', '{}', '1.4.0', ?5, ?6)");
  const wk = monday(today());
  let rid = 0;
  const playDailies = (pid, weeksBack, scores, status = 'ok') => {
    scores.forEach((s, i) => ins.run('u' + String(++rid).padStart(11, '0'), pid, keyAdd(keyAdd(wk, -7 * weeksBack), i), s, status, Date.now() - weeksBack * 7 * DAYMS));
  };
  // Hal and Eve rise; Fay rises but has only 2 checked Dailies in the recent half; Gus rises on unchecked ones; Ian falls
  playDailies(P.hal.id, 3, [6, 8, 7]); playDailies(P.hal.id, 1, [20, 22, 24]);
  playDailies(P.eve.id, 2, [10, 12, 14]); playDailies(P.eve.id, 1, [12, 15, 16]);
  playDailies(P.fay.id, 3, [5, 5, 5]); playDailies(P.fay.id, 1, [30, 30]);
  playDailies(P.gus.id, 2, [4, 4, 4]); playDailies(P.gus.id, 1, [30, 30, 30], 'new');
  playDailies(H.id, 2, [30, 30, 30]); playDailies(H.id, 1, [10, 10, 10]);
  await db.batch(D.rebuildStatements(db));
  db.raw.exec('DELETE FROM cache');
  const imp = await go('GET', '/v1/boards/improved');
  t.eq([imp.body.rule, imp.body.unit, imp.body.windowDays, imp.body.minPlays, imp.body.week], ['daily-points-2w', 'points', 28, 3, wk], 'the rule, its unit and window');
  const halRise = Math.round(((20 + 22 + 24) / 3 - 7) * 10) / 10, eveRise = Math.round(((12 + 15 + 16) / 3 - 12) * 10) / 10;
  t.eq(imp.body.top.map((e) => [e.nickname, e.rise, e.rank]), [['Hal', halRise, 1], ['Eve', eveRise, 2]],
    'the mean points of checked Dailies, the last two weeks against the two before (Fay: too few, Gus: unchecked, Ian: fell)');
  t.eq([imp.body.top[0].before, imp.body.top[0].after, imp.body.top[0].plays], [7, 22, 6], 'each row says before, after and how many Dailies');
  t.ok(!JSON.stringify(imp.body).includes('abilities'), 'no self-reported level plays a part');
  db.raw.prepare("UPDATE results SET score = 36 WHERE pid = ?1 AND id LIKE 'u%' AND key >= ?2").run(P.eve.id, keyAdd(wk, -7));
  await db.batch(D.rebuildStatements(db));
  t.eq((await go('GET', '/v1/boards/improved')).body.top.map((e) => e.nickname), ['Hal', 'Eve'], 'the board is a stored copy (the verify job refreshes it; reads never compute it)');
  await go('PATCH', '/v1/me', { token: P.hal.token, body: { postResults: false } });
  const imp2 = await go('GET', '/v1/boards/improved');
  t.eq(imp2.body.top.map((e) => [e.nickname, e.rank]), [['Eve', 1]], 'a player who leaves the boards leaves the stored copy at once (ranks again)');
  await go('PATCH', '/v1/me', { token: P.hal.token, body: { postResults: true } });
  db.raw.prepare('UPDATE cache SET at = ?2 WHERE key = ?1').run('improved', Date.now() - 13 * 3600e3);
  t.eq((await go('GET', '/v1/boards/improved')).body.top[0].nickname, 'Eve', 'a copy older than 12 hours is computed again (Eve\'s new points)');
  sums('most improved seeded');

  t.section('the community goal from the kept week sums');
  db.raw.exec("DELETE FROM results WHERE id LIKE 'u%'"); // (u is not in the ids' alphabet)
  await db.batch(D.rebuildStatements(db));
  const com = await go('GET', '/v1/community/' + wk);
  t.eq([com.body.week, com.body.climbMetres, com.body.dailyPlays, com.body.players], [wk, 12 + 15 + 9 + 20 + 20, 8, 9], 'this week: metres = every run\'s rungs, Daily plays, players');
  t.eq([com.body.goal.metres, com.body.goal.plays, com.body.last], [300, 50, { climbMetres: 0, dailyPlays: 0, players: 0 }], 'the goal from last week (the floors)');
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM weeks').get().n, 1, 'one kept row a week');
  sums('the end of part 1');

  t.section('migration 0002 on a database that holds data already');
  const sqlite = await loadSqlite(), raw = new sqlite.DatabaseSync(':memory:'), mig = (f) => raw.exec(fs.readFileSync(path.join(SERVER, 'migrations', f), 'utf8'));
  mig('0001_init.sql');
  const pl = raw.prepare('INSERT INTO players (id, uid, nickname, nick_key, post_results, created, seen) VALUES (?1, ?2, ?3, ?4, ?5, 0, 0)');
  pl.run('p00000000001', 'u1', 'Mira', 'mira', 1); pl.run('p00000000002', 'u2', 'M1ra5', 'm1ra5', 1); pl.run('p00000000003', 'u3', 'Off', 'off', 0); pl.run('p00000000004', 'u4', 'M1RA', 'm1ra', 1);
  const rs = raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, detail, status, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, '{}', ?8, ?9)");
  const wk0 = monday(today());
  [['r1', 'p00000000001', 'daily', today(), '', 20, 0, 'ok'], ['r2', 'p00000000002', 'daily', today(), '', 30, 0, 'new'], ['r3', 'p00000000001', 'climb', wk0, 'A', 12, 2, 'ok'],
    ['r4', 'p00000000001', 'climb', wk0, 'B', 15, 2, 'flagged'], ['r5', 'p00000000003', 'daily', today(), '', 9, 0, 'ok'], ['r6', 'p00000000002', 'daily', keyAdd(wk0, -3), '', 7, 0, 'ok']]
    .forEach((r, i) => rs.run(...r, i));
  raw.exec("INSERT INTO entries (kind, key, pid, rid, score, misses) VALUES ('daily', '" + today() + "', 'p00000000001', 'r1', 20, 0), ('daily', '" + today() + "', 'p00000000002', 'r2', 30, 0), " +
    "('climb', '" + wk0 + "', 'p00000000001', 'r3', 12, 2), ('daily', '" + keyAdd(wk0, -3) + "', 'p00000000002', 'r6', 7, 0)");
  mig('0002_review.sql');
  t.eq(keptSumsDiffer(new D1(raw)), [], 'its backfill gives the kept sums a rebuild gives');
  t.eq(raw.prepare('SELECT nick_key FROM players ORDER BY id').all().map((r) => r.nick_key), ['mira', 'miras', 'off', 'm1ra'], 'nickname keys folded (0/o, 1/l/i, 5/s); one that would collide keeps its old key');
  t.eq(raw.prepare("SELECT COUNT(*) AS n FROM logins WHERE kind = 'state'").get().n + raw.prepare('SELECT COUNT(*) AS n FROM meta').get().n, 0, 'no stored states, no fingerprint until the deploy makes one');

  t.section('D1 calls per request');
  t.ok(db.most.n <= 45, 'every request makes at most 45 D1 queries, each statement of a batch counted (the free plan allows 50): the most was ' + db.most.n + ' (' + db.most.path + ')');
}
