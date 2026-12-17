/* The scenario of the local integration run (tests/online/run.mjs starts the Worker and the Discord mock, then calls
   walk). Every player, result and account here is made up; results come from simulated players (the app's engine). */
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export async function walk(X) {
  const { S, mock, call, check, section, sql, PX, ROOT, APP, today, mondayOf, b32 } = X;
  const node = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: '1' } });
  const { PLAYER_COLUMNS } = await import(pathToFileURL(path.join(ROOT, 'server/src/db.js')).href);

  section('health, CORS and origins');
  const h = await call('GET', '/v1/health', { origin: null });
  check(h.status === 200 && h.body.ok === true && h.body.version === '1.4.0', 'GET /v1/health answers { ok, version }', h.body);
  const pre = await call('OPTIONS', '/v1/results');
  check(pre.status === 204 && pre.headers.get('access-control-allow-origin') === APP && pre.headers.get('vary') === 'Origin', 'a preflight from the app gets the CORS headers');
  check((await call('OPTIONS', '/v1/results', { origin: 'https://evil.example' })).headers.get('access-control-allow-origin') === null, 'another origin gets none');
  check((await call('GET', '/v1/boards/daily/' + today(), { origin: 'https://evil.example' })).status === 403, 'calls from another origin: 403');

  section('sign-in with Discord (the mock), through the real redirects');
  mock.setUser({ id: '400000000000000123', username: 'mock_user_mira', global_name: 'Mock Mira' });
  const signIn = async (extra = '') => {
    const st = await call('GET', '/v1/auth/discord/start?return=' + encodeURIComponent(APP + '/#/settings'), { origin: null });
    const toDiscord = st.headers.get('location');
    const a = await fetch(toDiscord + extra, { redirect: 'manual' });
    const cb = await fetch(a.headers.get('location'), { redirect: 'manual' });
    return { st, toDiscord, cb, toApp: cb.headers.get('location') || '' };
  };
  const s1 = await signIn();
  check(s1.st.status === 302 && s1.toDiscord.startsWith(S.mockBase + '/authorize?'), 'start: 302 to the authorize page');
  const q = new URL(s1.toDiscord).searchParams;
  check(q.get('scope') === 'identify' && q.get('client_id') === S.clientId && q.get('redirect_uri') === X.base + '/v1/auth/discord/callback', 'scope identify, the client id and the Worker\'s own callback');
  check(s1.cb.status === 302 && s1.toApp.startsWith(APP + '/#/online?login='), 'callback: back to the app (its old fragment dropped) with a login code', s1.toApp);
  const code = s1.toApp.split('login=')[1];
  const ex = await call('POST', '/v1/auth/exchange', { body: { code } });
  check(ex.status === 200 && /^[A-Za-z0-9_-]{43}$/.test(ex.body.token) && ex.body.player.nickname === null, 'exchange: a session token and a player with no nickname yet');
  check((await call('POST', '/v1/auth/exchange', { body: { code } })).body.error === 'login-expired', 'the login code works once');
  const mira = { token: ex.body.token, id: ex.body.player.id };
  const dump = JSON.stringify(sql(S, 'SELECT * FROM players; SELECT * FROM sessions; SELECT * FROM logins'));
  check(!/400000000000000123|mock_user_mira|Mock Mira|mocktoken|mockavatar|mockrefresh/.test(dump), 'no Discord id, name, avatar or token is stored');
  check(!dump.includes(mira.token), 'the session token is stored only as its hash');
  const s2 = await signIn();
  const ex2 = await call('POST', '/v1/auth/exchange', { body: { code: s2.toApp.split('login=')[1] } });
  check(ex2.body.player && ex2.body.player.id === mira.id, 'signing in again: the same player');
  check(mock.calls.filter((c) => c === 'POST /api/oauth2/token').length === 2 && mock.calls.filter((c) => c === 'GET /api/users/@me').length === 2,
    'one token and one users call to Discord per sign-in, nothing else', mock.calls);
  const den = await signIn('&deny=1');
  check(den.toApp === APP + '/#/online?error=denied', 'a refusal at Discord comes back as error=denied', den.toApp);
  check((await call('GET', '/v1/auth/discord/start?return=' + encodeURIComponent('https://evil.example/'), { origin: null })).status === 400, 'a return address off the app is refused');
  check((await call('POST', '/v1/auth/logout', { token: ex2.body.token })).body.ok === true, 'logout ends that session');
  check((await call('GET', '/v1/me', { token: ex2.body.token })).status === 401 && (await call('GET', '/v1/me', { token: mira.token })).status === 200, 'the other session stays');

  section('nicknames and more players (dev sign-in)');
  const dev = async (name, nick) => {
    const r = await call('POST', '/v1/auth/dev', { body: { name } });
    if (nick) await call('PATCH', '/v1/me', { token: r.body.token, body: { nickname: nick } });
    return { token: r.body.token, id: r.body.player.id };
  };
  const day = today(), week = mondayOf(day);
  const miraDaily = X.simulateDaily(PX, day, 0.9, 'mira');
  const post = (who, r) => call('POST', '/v1/results', { token: who.token, body: { kind: r.kind, key: r.key, score: r.score, detail: r.detail, appVersion: '1.4.0' } });
  check((await post(mira, miraDaily)).body.error === 'nickname-needed', 'nothing is posted before a nickname');
  check((await call('PATCH', '/v1/me', { token: mira.token, body: { nickname: 'Moderator' } })).body.error === 'nickname-reserved', 'reserved nicknames are refused');
  check((await call('PATCH', '/v1/me', { token: mira.token, body: { nickname: 'Mira' } })).body.player.nickname === 'Mira', 'a nickname is set');
  const bob = await dev('bob', 'Bob'), cyan = await dev('cyan', 'Cyan'), dee = await dev('dee', 'Dee');
  check((await call('PATCH', '/v1/me', { token: dee.token, body: { nickname: 'mira' } })).body.error === 'nickname-taken', 'nicknames are unique ignoring case');

  section('Daily and Climb results (simulated players; one tampered)');
  const pm = await post(mira, miraDaily);
  check(pm.status === 201 && pm.body.rank === 1 && pm.body.of === 1, 'Mira posts today\'s Daily: rank 1 of 1', pm.body);
  check((await post(mira, X.simulateDaily(PX, day, 0.2, 'mira2'))).body.error === 'already-posted', 'only the first scored attempt counts');
  const pb = await post(bob, X.simulateDaily(PX, day, 0.5, 'bob'));
  const cd = X.simulateDaily(PX, day, 0.6, 'cyan');
  if (cd.detail.right === 0) cd.detail.right = 1;
  cd.score = Math.min(36, cd.score + 7);
  const pc = await post(cyan, cd);
  check(pb.status === 201 && pc.status === 201, 'Bob and Cyan post theirs (Cyan\'s points raised by hand)');
  const cm = await post(mira, X.simulateClimb(PX, week, 'A', 0.85, 'mira')), cb = await post(bob, X.simulateClimb(PX, week, 'A', 0.6, 'bob'));
  check(cm.status === 201 && cb.status === 201 && cb.body.board.total === 2, 'Mira and Bob post a Climb run each', [cm.body, cb.body.board && cb.body.board.total]);

  section('boards, signed out and signed in');
  const out = await call('GET', '/v1/boards/daily/' + day, { origin: null });
  check(out.body.total === 3 && out.body.top.length === 3 && !('near' in out.body) && !('me' in out.body), 'signed out: the total and the top 3, no neighbourhood');
  check(out.body.top.every((e, i) => e.rank >= 1 && (i === 0 || e.score <= out.body.top[i - 1].score) && e.nickname && e.id && e.rid), 'entries in order, with ranks, nicknames and ids');
  check(Array.isArray(out.body.scores) && out.body.scores.reduce((s, x) => s + x.n, 0) === 3, 'the histogram (no names) adds up to the total');
  check(out.headers.get('x-parallax-cache') === 'miss' && out.headers.get('cache-control') === 'no-store', 'the first signed-out read runs the Worker (edge cache miss)');
  const out2 = await call('GET', '/v1/boards/daily/' + day + '?again=1', { origin: null });
  check(out2.headers.get('x-parallax-cache') === 'hit' && out2.body.total === 3, 'the next comes from the edge cache (60 s; the query string ignored)', out2.headers.get('x-parallax-cache'));
  const inn = await call('GET', '/v1/boards/daily/' + day, { token: bob.token });
  check(inn.body.me && inn.body.me.shown && inn.body.near.some((e) => e.id === bob.id), 'signed in: me and the neighbourhood', inn.body.me);
  check(inn.headers.get('x-parallax-cache') === null, 'a signed-in read never goes through the cache');
  const cl = await call('GET', '/v1/boards/climb/' + week, { origin: null });
  check(cl.body.total === 2 && cl.body.top[0].score >= cl.body.top[1].score, 'the Climb board: height first');
  const com = await call('GET', '/v1/community/' + week);
  check(com.body.dailyPlays === 3 && com.body.players === 3 && com.body.goal && com.body.goal.metres >= 300, 'the community goal counts this week', com.body);

  section('a challenge round trip');
  const spin = PX.ex.get('spin'), params = PX.engine.model.pool(spin)[3].params, seed = 2900000123;
  const spec = { code: 'PXC-' + spin.code.slice(-2) + (spin.version !== 1 ? 'V' + spin.version : '') + '-' + b32(PX.ex.paramsCode(spin, params)) + '-' + b32(seed) + '-5Q', exId: 'spin', params, seed, n: 5 };
  const ch = await call('POST', '/v1/challenges', { token: mira.token, body: { spec } });
  check(ch.status === 201 && ch.body.url === APP + '/#/c/' + ch.body.id, 'Mira makes a challenge: a #/c/<id> link', ch.body);
  const pres = (who, p, salt) => { const r = X.simulateChallenge(PX, spec, p, salt); return call('POST', '/v1/challenges/' + ch.body.id + '/results', { token: who.token, body: { score: r.score, detail: r.detail } }); };
  await pres(mira, 0.8, 'mira');
  const rb = await pres(bob, 0.6, 'bob');
  check(rb.status === 201 && rb.body.results.length === 2 && rb.body.me && rb.body.me.id === bob.id, 'Bob plays it: both results side by side', rb.body.results);
  const seen = await call('GET', '/v1/challenges/' + ch.body.id, { origin: null });
  check(seen.body.by.nickname === 'Mira' && seen.body.spec.code === spec.code && seen.body.me === null, 'anyone can read it; signed out there is no me');

  section('a report, the admin flag (tools/deploy-server.mjs --admin) and a hide');
  check((await call('POST', '/v1/reports', { token: bob.token, body: { kind: 'result', id: pc.body.id, reason: 'that score cannot be right' } })).status === 201, 'Bob reports Cyan\'s Daily');
  check((await call('GET', '/v1/admin/reports', { token: mira.token })).body.error === 'admin-only', 'the report list needs the admin flag');
  const adm = node(['tools/deploy-server.mjs', '--admin', 'Mira', '--local', S.state, '--config', S.config]);
  check(adm.status === 0 && /Set the admin flag of Mira/.test(adm.stdout), 'the workflow\'s admin step sets it', (adm.stdout + adm.stderr).slice(-300));
  const rl = await call('GET', '/v1/admin/reports', { token: mira.token });
  check(rl.status === 200 && rl.body.reports.length === 1 && rl.body.reports[0].about.player.nickname === 'Cyan', 'the admin sees the report and what it is about', rl.body);
  await call('POST', '/v1/admin/hide', { token: mira.token, body: { kind: 'player', id: cyan.id, hidden: true } });
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.total === 2 && (await call('GET', '/v1/players/' + cyan.id)).status === 404, 'a hidden player leaves the boards and has no profile');
  await call('POST', '/v1/admin/hide', { token: mira.token, body: { kind: 'player', id: cyan.id, hidden: false } });
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.total === 3, 'shown again');

  section('limits');
  let last = null;
  for (let i = 0; i < 21; i++) last = await call('POST', '/v1/challenges', { token: dee.token, body: { spec } });
  check(last.status === 429 && last.body.error === 'limit', 'the 21st challenge of the day: 429', last.body);

  section('an app that has not updated (old-version)');
  const curEp = PX.engine.daily.epoch(day).n, stale = X.simulateDaily(PX, day, 0.7, 'dee');
  stale.detail.ep = curEp - 1;
  const so = await post(dee, stale);
  check(so.status === 409 && so.body.error === 'old-version', 'a Daily dealt under an older epoch than the date\'s: 409 old-version (the app asks for a reload)', so.body);
  const dd = await post(dee, X.simulateDaily(PX, day, 0.7, 'dee'));
  sql(S, "UPDATE results SET detail = json_set(detail, '$.ep', " + (curEp - 1) + ") WHERE id = '" + dd.body.id + "'");
  check(dd.status === 201, 'one that reached the server before it knew the epoch is set up for the verify job');

  section('the verify job against the local D1');
  const v = node(['tools/online-verify.mjs', '--local', S.state, '--config', S.config]);
  check(v.status === 0 && /8 results re-scored: 6 ok, 1 flagged, 1 old-version/.test(v.stdout), 'it re-scores the eight results: Cyan\'s flagged, Dee\'s old-version', (v.stdout + v.stderr).slice(-400));
  const after = await call('GET', '/v1/boards/daily/' + day, { token: cyan.token });
  check(after.body.total === 2 && after.body.me && after.body.me.status === 'flagged', 'the flagged result leaves the board; Cyan sees why', after.body.me);
  const deeView = await call('GET', '/v1/boards/daily/' + day, { token: dee.token });
  check(deeView.body.me && deeView.body.me.shown === false && deeView.body.me.status === 'old-version', 'the old-version one is off the board too; Dee sees why', deeView.body.me);

  section('export and delete');
  const exp = await call('GET', '/v1/me/export', { token: mira.token });
  check(exp.status === 200 && exp.body.player.nickname === 'Mira' && exp.body.results.length === 3 && exp.body.results.every((r) => r.status === 'ok'), 'the export holds Mira\'s results, re-scored ok');
  check(exp.body.challenges.length === 1 && !JSON.stringify(exp.body).includes(mira.token), 'and her challenge; never a token');
  check((await call('DELETE', '/v1/me', { token: mira.token })).body.deleted === true, 'Mira deletes her account');
  const q2 = PLAYER_COLUMNS.map(([t, c]) => 'SELECT COUNT(*) AS n FROM ' + t + ' WHERE ' + c + " = '" + mira.id + "'").join('; ');
  const left = sql(S, q2).map((r, i) => [PLAYER_COLUMNS[i].join('.'), r[0].n]).filter((x) => x[1] > 0);
  check(left.length === 0, 'no table holds a row about her', left);
  check((await call('GET', '/v1/me', { token: mira.token })).status === 401, 'her token is dead');
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.total === 1, 'the boards forget her');
}
