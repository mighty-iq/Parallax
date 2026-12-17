/* Parallax Online (1.4 part A): the Worker's handlers end to end in Node, over a D1 stand-in on node:sqlite
   (tests/node/online-lib.mjs) with the real migrations. Part 1: sign-in with Discord (Discord's two endpoints
   stubbed; only the account id is kept, as an HMAC), one-time login codes, sessions (hashed, rolling, expiring),
   nicknames, Daily and Climb results, boards signed in and out (shared ranks, the neighbourhood, the histogram),
   "post my results" off and on, profiles and snapshots, most improved and the community goal.
   Part 2 is online-social.test.mjs. Skips with a note where node:sqlite is missing (Node < 22.5). */
import { freshDb, testEnv, call, serverModule, loadSqlite, ORIGIN } from './online-lib.mjs';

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

export async function run(t) {
  if (!(await loadSqlite())) { t.ok(true, 'node:sqlite is missing: skipped (needs Node 22.5 or later)'); return; }
  const { handle } = await serverModule('index.js');
  const db = await freshDb(), env = testEnv(db);
  const go = (m, p, o) => call(handle, env, m, p, o);

  t.section('health');
  const h = await go('GET', '/v1/health', { origin: null });
  t.eq([h.status, h.body.ok, h.body.version], [200, true, '1.4.0'], 'GET /v1/health');
  t.eq((await go('GET', '/v1/nothing')).body.error, 'not-found', 'unknown paths: 404 not-found');
  t.eq((await go('PUT', '/v1/me')).status, 405, 'a known path with another method: 405');

  t.section('sign-in with Discord');
  const ret = ORIGIN + '/index.html';
  const bad = await go('GET', '/v1/auth/discord/start?return=' + encodeURIComponent('https://evil.example/x'), { origin: null });
  t.ok(bad.status === 400 && /not Parallax/.test(bad.body), 'a return address off the allowed origins is refused (no open redirect)');
  const st = await go('GET', '/v1/auth/discord/start?return=' + encodeURIComponent(ret + '#/today'), { origin: null });
  const loc = new URL(st.headers.get('Location'));
  t.eq([st.status, loc.origin + loc.pathname, loc.searchParams.get('scope'), loc.searchParams.get('response_type')],
    [302, 'https://discord.com/oauth2/authorize', 'identify', 'code'], '302 to Discord with scope identify');
  t.eq(loc.searchParams.get('redirect_uri'), 'http://127.0.0.1:8787/v1/auth/discord/callback', 'the callback is the Worker\'s own');
  const state = loc.searchParams.get('state');
  t.ok(/^[A-Za-z0-9_-]{43}$/.test(state), 'a random state of 32 bytes');
  t.ok(!JSON.stringify(db.tableRows('logins')).includes(state), 'the state is stored only as its hash');

  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    seen.push(String(u));
    if (String(u).endsWith('/oauth2/token')) {
      const f = new URLSearchParams(init.body);
      return Response.json(f.get('code') === 'good-code' && f.get('client_secret') === env.DISCORD_CLIENT_SECRET ? { access_token: 'discord-access-token', token_type: 'Bearer' } : { error: 'invalid_grant' }, { status: f.get('code') === 'good-code' ? 200 : 400 });
    }
    if (String(u).endsWith('/users/@me')) return Response.json({ id: '123456789012345678', username: 'someone_on_discord', global_name: 'Some One', avatar: 'abc', email: 'someone@example.invalid' });
    return new Response('no', { status: 404 });
  };
  let cb;
  try {
    cb = await go('GET', '/v1/auth/discord/callback?code=good-code&state=' + state, { origin: null });
  } finally { globalThis.fetch = realFetch; }
  const back = new URL(cb.headers.get('Location'));
  t.eq([cb.status, back.origin + back.pathname], [302, ret], 'back to the app address (its old fragment dropped)');
  t.ok(/^#\/online\?login=[A-Za-z0-9_-]{43}$/.test(back.hash), 'with a one-time login code in the fragment');
  t.eq(seen.map((u) => u.replace(/^https:\/\/discord\.com\/api\/v10/, '')), ['/oauth2/token', '/users/@me'], 'Discord\'s token and users endpoints, nothing else');
  const everything = JSON.stringify(['players', 'sessions', 'logins', 'results'].map((x) => db.tableRows(x)));
  t.ok(!/someone|Some One|123456789012345678|discord-access-token|abc"/.test(everything), 'no Discord name, id, avatar, email or token is stored');
  const again = await go('GET', '/v1/auth/discord/callback?code=good-code&state=' + state, { origin: null });
  t.ok(again.status === 400 && /expired/.test(again.body), 'a state works once');
  const code = back.hash.split('login=')[1];
  const ex = await go('POST', '/v1/auth/exchange', { body: { code } });
  t.eq([ex.status, ex.body.player.nickname, ex.body.player.postResults, ex.body.player.publicProfile], [200, null, true, false],
    'the code gives a session token and a player with no nickname, posting on, profile private');
  t.eq((await go('POST', '/v1/auth/exchange', { body: { code } })).body.error, 'login-expired', 'a login code works once');
  const tokA = ex.body.token;
  t.ok(!JSON.stringify(db.tableRows('sessions')).includes(tokA), 'the session token is stored only as its hash');
  // the same Discord account signs in again: the same player
  const st2 = new URL((await go('GET', '/v1/auth/discord/start?return=' + encodeURIComponent(ret), { origin: null })).headers.get('Location')).searchParams.get('state');
  globalThis.fetch = async (u) => String(u).endsWith('/oauth2/token') ? Response.json({ access_token: 'x' }) : Response.json({ id: '123456789012345678' });
  let cb2;
  try { cb2 = await go('GET', '/v1/auth/discord/callback?code=good-code&state=' + st2, { origin: null }); } finally { globalThis.fetch = realFetch; }
  const ex2 = await go('POST', '/v1/auth/exchange', { body: { code: new URL(cb2.headers.get('Location')).hash.split('login=')[1] } });
  t.eq(ex2.body.player.id, ex.body.player.id, 'the same Discord account is the same player');
  t.eq(db.tableRows('players').length, 1, 'one player row');
  const st3 = new URL((await go('GET', '/v1/auth/discord/start?return=' + encodeURIComponent(ret), { origin: null })).headers.get('Location')).searchParams.get('state');
  const denied = await go('GET', '/v1/auth/discord/callback?error=access_denied&state=' + st3, { origin: null });
  t.eq(new URL(denied.headers.get('Location')).hash, '#/online?error=denied', 'a cancelled sign-in goes back with error=denied');
  t.eq((await go('POST', '/v1/auth/logout', { token: ex2.body.token })).body, { ok: true }, 'logout');
  t.eq((await go('GET', '/v1/me', { token: ex2.body.token })).status, 401, 'that session is over');
  t.eq((await go('GET', '/v1/me', { token: tokA })).status, 200, 'the other device stays signed in');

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
  const A = await devPlayer(handle, env, 'alice');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: dailyBody(20, 5) })).body.error, 'nickname-needed', 'nothing is posted before a nickname');
  t.eq((await go('PATCH', '/v1/me', { token: A.token, body: { nickname: 'Admin' } })).body.error, 'nickname-reserved', 'reserved names');
  t.eq((await go('PATCH', '/v1/me', { token: A.token, body: { nickname: 'Alice' } })).body.player.nickname, 'Alice', 'a nickname');
  const B = await devPlayer(handle, env, 'bob');
  t.eq((await go('PATCH', '/v1/me', { token: B.token, body: { nickname: 'ALICE' } })).body.error, 'nickname-taken', 'unique ignoring case');
  await go('PATCH', '/v1/me', { token: B.token, body: { nickname: 'Bob' } });

  t.section('the Daily');
  const pA = await go('POST', '/v1/results', { token: A.token, body: dailyBody(20, 5) });
  t.eq([pA.status, pA.body.rank, pA.body.of], [201, 1, 1], 'posted: rank 1 of 1');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: dailyBody(36, 8) })).body.error, 'already-posted', 'the first scored attempt only');
  const others = [['carol', 'Carol', 20, 5], ['dan', 'Dan', 30, 7], ['eve', 'Eve', 12, 3], ['fay', 'Fay', 20, 5], ['gus', 'Gus', 8, 2], ['hal', 'Hal', 6, 2]];
  const P = { A, B };
  for (const [n, nick, s, r] of others) { P[n] = await devPlayer(handle, env, n, nick); await go('POST', '/v1/results', { token: P[n].token, body: dailyBody(s, r) }); }
  const pub = await go('GET', '/v1/boards/daily/' + today(), { origin: null });
  t.eq(pub.body.total, 7, 'seven on the board');
  t.eq(pub.body.top.map((e) => [e.rank, e.score]), [[1, 30], [2, 20], [2, 20]], 'the top 3 with shared ranks');
  t.ok(!('near' in pub.body) && !('me' in pub.body), 'signed out: no neighbourhood, no me');
  t.eq(pub.body.scores.map((s) => [s.score, s.n]), [[30, 1], [20, 3], [12, 1], [8, 1], [6, 1]], 'the histogram (no names) for "would rank"');
  t.ok(pub.body.top.every((e) => e.id && e.rid && e.nickname && e.extra && e.extra.n === 8), 'entries: rank, player id, result id, nickname, score, extra');
  const meG = await go('GET', '/v1/boards/daily/' + today(), { token: P.gus.token });
  t.eq(meG.body.me, { shown: true, rank: 6, shared: false, score: 8, misses: 0 }, 'me: rank 6');
  t.eq(meG.body.near.slice(1).map((e) => e.nickname), ['Eve', 'Gus', 'Hal'], 'near: two above, the player, the one below');
  t.ok(['Alice', 'Carol', 'Fay'].includes(meG.body.near[0].nickname), 'the first of them is one of the three sharing 2nd (listed by id)');
  t.eq(meG.body.near.map((e) => e.rank), [2, 5, 6, 7], 'near holds two above (a shared 2nd, 5th), Gus 6th, Hal 7th');
  t.eq((await go('GET', '/v1/boards/daily/2026-02-30')).body.error, 'key', 'a board key must be a date');
  const B0 = await go('GET', '/v1/boards/daily/' + today(), { token: B.token });
  t.eq([B0.body.me, B0.body.near], [null, []], 'signed in without a result: me null, near empty');

  t.section('post my results: off and on');
  await go('PATCH', '/v1/me', { token: P.dan.token, body: { postResults: false } });
  const off = await go('GET', '/v1/boards/daily/' + today(), { token: P.dan.token });
  t.eq([off.body.total, off.body.top[0].score, off.body.me.shown, off.body.me.status], [6, 20, false, 'posting-off'], 'switched off: Dan leaves the board at once');
  t.eq((await go('POST', '/v1/results', { token: P.dan.token, body: climbBody(5, 2) })).body.error, 'posting-off', 'and posts nothing');
  await go('PATCH', '/v1/me', { token: P.dan.token, body: { postResults: true } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.top[0].nickname, 'Dan', 'switched on again: back on the board');

  t.section('the Climb');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: climbBody(12, 2, 'A') })).body.rank, 1, 'attempt A: height 12');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: climbBody(15, 2, 'B') })).body.board.me.score, 15, 'attempt B higher: the week\'s best counts');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: climbBody(9, 2, 'C') })).body.board.me.score, 15, 'attempt C lower: the best stays');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: climbBody(20, 0, 'B') })).body.error, 'already-posted', 'each attempt once');
  await go('POST', '/v1/results', { token: B.token, body: climbBody(20, 1, 'A') });
  await go('POST', '/v1/results', { token: P.carol.token, body: climbBody(20, 0, 'A') });
  t.eq((await go('POST', '/v1/results', { token: P.eve.token, body: climbBody(7, 1, 'A') })).body.error, 'climb-unfinished', 'a run is posted when it is over');
  const cb3 = await go('GET', '/v1/boards/climb/' + monday(today()), { token: A.token });
  t.eq(cb3.body.top.map((e) => [e.nickname, e.score, e.extra.misses, e.rank]), [['Carol', 20, 0, 1], ['Bob', 20, 1, 2], ['Alice', 15, 2, 3]], 'height, then fewer misses');
  t.eq(cb3.body.total, 3, 'one entry per player (the best of three attempts)');
  t.eq((await go('GET', '/v1/boards/climb/' + today())).status, today() === monday(today()) ? 200 : 400, 'a Climb week is named by its Monday');

  t.section('profiles and snapshots');
  const snapData = { abilities: { Vz: { level: 44, lo: 28, hi: 59 }, VB: { level: 50, lo: 40, hi: 60 } }, climbBest: 15, check: { far: 2 } };
  t.eq((await go('POST', '/v1/me/snapshot', { token: A.token, body: { data: snapData } })).body.error, 'profile-private', 'no snapshot while the profile is private');
  await go('PATCH', '/v1/me', { token: A.token, body: { publicProfile: true } });
  const sn = await go('POST', '/v1/me/snapshot', { token: A.token, body: { data: snapData } });
  t.eq([sn.status, Object.keys(sn.body.data.abilities)], [201, ['Vz']], 'a snapshot: whitelisted fields only');
  t.eq((await go('POST', '/v1/me/snapshot', { token: A.token, body: { data: snapData } })).body.error, 'limit', 'one a day');
  const prof = await go('GET', '/v1/players/' + A.id, { origin: null });
  t.eq([prof.body.public, prof.body.snapshot.data.climbBest, prof.body.daily.length, prof.body.climbBest.height], [true, 15, 1, 15], 'a public profile: the snapshot, recent Dailies, the Climb best');
  t.ok(!JSON.stringify(prof.body).includes('"check"') && !JSON.stringify(prof.body).includes('VB'), 'never Spatial Check numbers or the verbal control (rule 10)');
  t.eq(Object.keys((await go('GET', '/v1/players/' + B.id)).body), ['id', 'nickname', 'public'], 'a private profile: the nickname only');
  await go('PATCH', '/v1/me', { token: A.token, body: { publicProfile: false } });
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM snapshots').get().n, 0, 'going private deletes the snapshots');

  t.section('most improved and the community goal');
  const put = (pid, day, vz) => db.raw.prepare('INSERT INTO snapshots (pid, day, data, mean) VALUES (?1, ?2, ?3, ?4)').run(pid, day, JSON.stringify({ abilities: { Vz: { level: vz, lo: vz - 9, hi: vz + 9 } } }), vz);
  for (const [n, pubOn, d0, v0, v1] of [['carol', 1, -20, 30, 45], ['eve', 1, -10, 50, 52], ['fay', 0, -20, 20, 60], ['gus', 1, -3, 10, 40], ['hal', 1, -40, 10, 90]]) {
    db.raw.prepare('UPDATE players SET public_profile = ?2 WHERE id = ?1').run(P[n].id, pubOn);
    put(P[n].id, keyAdd(today(), d0), v0); put(P[n].id, today(), v1);
  }
  const imp = await go('GET', '/v1/boards/improved');
  t.eq(imp.body.top.map((e) => [e.nickname, e.rise, e.rank]), [['Carol', 15, 1], ['Eve', 2, 2]], 'public profiles with snapshots 7+ days apart in the window (Fay private, Gus 3 days, Hal\'s old one outside 28 days)');
  put(P.gus.id, keyAdd(today(), -9), 0);
  t.eq((await go('GET', '/v1/boards/improved')).body.top.length, 2, 'the board is cached for an hour');
  await go('PATCH', '/v1/me', { token: P.gus.token, body: { nickname: 'Gus2' } });
  t.eq((await go('GET', '/v1/boards/improved')).body.top[0].nickname, 'Gus2', 'a profile change drops the cache (Gus2 rose 40)');
  const wk = monday(today());
  const com = await go('GET', '/v1/community/' + wk);
  t.eq([com.body.week, com.body.climbMetres, com.body.dailyPlays, com.body.players], [wk, 12 + 15 + 9 + 20 + 20, 7, 8], 'this week: metres = every run\'s rungs, Daily plays, players');
  t.eq([com.body.goal.metres, com.body.goal.plays], [300, 50], 'the goal from last week (the floors)');

  t.section('D1 calls per request');
  t.ok(db.most.n <= 20, 'every request makes at most 20 D1 calls (the free plan allows 50 per request): the most was ' + db.most.n + ' (' + db.most.path + ')');
}
