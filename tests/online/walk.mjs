/* The scenario of the local integration run (tests/online/run.mjs starts the Worker and the Discord mock, then calls
   walk). Every player, result and account here is made up; results come from simulated players (the app's engine). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// The rows-read bound for one public request with 300 players (RV-online-1.4 M1), as the local D1 counts them.
export const ROWS_BOUND = 100;

export async function walk(X) {
  const { S, mock, call, check, section, sql, PX, ROOT, APP, today, mondayOf, b32 } = X;
  const WENV = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: '1' };
  const node = (args, env = {}) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env: { ...WENV, ...env } });
  const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
  const D = await imp('server/src/db.js'), V = await imp('tools/online-verify.mjs'), { fold } = await imp('server/src/validate.js');
  const { PLAYER_COLUMNS } = D;
  const rows = (r) => Number(r.headers.get('x-parallax-rows-read'));
  const hex = (b) => Buffer.from(b).toString('hex');
  const device = (name) => { const nonce = hex(crypto.createHash('sha256').update('nonce:' + name).digest()); return { nonce, nh: hex(crypto.createHash('sha256').update(nonce).digest()) }; };

  section('health, CORS and origins');
  const h = await call('GET', '/v1/health', { origin: null });
  check(h.status === 200 && h.body.ok === true && h.body.version === '1.4.0', 'GET /v1/health answers { ok, version }', h.body);
  const pre = await call('OPTIONS', '/v1/results');
  check(pre.status === 204 && pre.headers.get('access-control-allow-origin') === APP && pre.headers.get('vary') === 'Origin', 'a preflight from the app gets the CORS headers');
  check((await call('OPTIONS', '/v1/results', { origin: 'https://evil.example' })).headers.get('access-control-allow-origin') === null, 'another origin gets none');
  check((await call('GET', '/v1/boards/daily/' + today(), { origin: 'https://evil.example' })).status === 403, 'calls from another origin: 403');

  section('sign-in with Discord (the mock), through the real redirects, bound to the device');
  mock.setUser({ id: '400000000000000123', username: 'mock_user_mira', global_name: 'Mock Mira' });
  const phone = device('phone'), other = device('other');
  const signIn = async (dev, extra = '') => {
    const st = await call('GET', '/v1/auth/discord/start?ret=' + encodeURIComponent('/') + '&nh=' + dev.nh, { origin: null });
    const toDiscord = st.headers.get('location');
    const a = await fetch(toDiscord + extra, { redirect: 'manual' });
    const cb = await fetch(a.headers.get('location'), { redirect: 'manual' });
    return { st, toDiscord, cb, toApp: cb.headers.get('location') || '' };
  };
  check((await call('GET', '/v1/auth/discord/start?ret=%2F', { origin: null })).status === 400, 'a start without the nonce\'s hash is refused');
  const st0 = await call('GET', '/v1/auth/discord/start?ret=%2F&nh=' + phone.nh, { origin: null });
  check(st0.status === 302 && sql(S, 'SELECT COUNT(*) AS n FROM logins')[0][0].n === 0, 'a start writes nothing (the state is signed, not stored)');
  const s1 = await signIn(phone);
  check(s1.st.status === 302 && s1.toDiscord.startsWith(S.mockBase + '/authorize?'), 'start: 302 to the authorize page');
  const q = new URL(s1.toDiscord).searchParams;
  check(q.get('scope') === 'identify' && q.get('client_id') === S.clientId && q.get('redirect_uri') === X.base + '/v1/auth/discord/callback' && !q.has('prompt'),
    'scope identify, the client id, the Worker\'s own callback, no prompt=none');
  check(s1.cb.status === 302 && s1.toApp.startsWith(APP + '/#/online?login='), 'callback: back to the app with a login code', s1.toApp);
  const code = s1.toApp.split('login=')[1];
  const stolen = await call('POST', '/v1/auth/exchange', { body: { code, nonce: other.nonce } });
  check(stolen.status === 400 && stolen.body.error === 'device', 'the code with another device\'s nonce: 400 device (a sign-in link sent by someone else signs nobody in)', stolen.body);
  check((await call('POST', '/v1/auth/exchange', { body: { code, nonce: phone.nonce } })).body.error === 'login-expired', 'and the code is spent');
  const s1b = await signIn(phone);
  const ex = await call('POST', '/v1/auth/exchange', { body: { code: s1b.toApp.split('login=')[1], nonce: phone.nonce } });
  check(ex.status === 200 && /^[A-Za-z0-9_-]{43}$/.test(ex.body.token) && ex.body.player.nickname === null, 'the device that started it: a session token and a player with no nickname yet');
  const mira = { token: ex.body.token, id: ex.body.player.id };
  const dump = JSON.stringify(sql(S, 'SELECT * FROM players; SELECT * FROM sessions; SELECT * FROM logins'));
  check(!/400000000000000123|mock_user_mira|Mock Mira|mocktoken|mockavatar|mockrefresh/.test(dump), 'no Discord id, name, avatar or token is stored');
  check(!dump.includes(mira.token), 'the session token is stored only as its hash');
  const s2 = await signIn(other);
  const ex2 = await call('POST', '/v1/auth/exchange', { body: { code: s2.toApp.split('login=')[1], nonce: other.nonce } });
  check(ex2.body.player && ex2.body.player.id === mira.id, 'signing in again on another device: the same player');
  const n = (c) => mock.calls.filter((x) => x === c).length;
  check(n('POST /api/oauth2/token') === 3 && n('GET /api/users/@me') === 3 && n('POST /api/oauth2/token/revoke') === 3, 'one token, one users and one revoke call to Discord per sign-in', mock.calls);
  check(mock.revoked.length === 3 && mock.live() === 0, 'every Discord token is revoked after its one use (none is left working)');
  const den = await signIn(phone, '&deny=1');
  check(den.toApp === APP + '/#/online?error=denied', 'a refusal at Discord comes back as error=denied', den.toApp);
  check((await call('GET', '/v1/auth/discord/start?ret=' + encodeURIComponent('https://evil.example/') + '&nh=' + phone.nh, { origin: null })).status === 400, 'a return address off the app is refused');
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
  check((await call('PATCH', '/v1/me', { token: dee.token, body: { nickname: 'M1RA' } })).body.error === 'nickname-taken', 'nicknames are unique on a folded form (M1RA reads Mira)');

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
  const bobB = X.simulateClimb(PX, week, 'B', 0.9, 'bobB', { skip: [2] }), cbB = await post(bob, bobB);
  check(cbB.status === 201, 'Bob posts a second run with a rung his device skipped (M3)', cbB.body);

  section('boards, signed out and signed in');
  const out = await call('GET', '/v1/boards/daily/' + day, { origin: null });
  check(out.body.total === 3 && out.body.top.length === 3 && !('near' in out.body) && !('me' in out.body), 'signed out: the total and the top 3, no neighbourhood');
  check(out.body.top.every((e, i) => e.rank >= 1 && (i === 0 || e.score <= out.body.top[i - 1].score) && e.nickname && e.id && e.rid && e.checked === false), 'entries in order, with ranks, nicknames, ids and checked: false');
  check(Array.isArray(out.body.scores) && out.body.scores.reduce((s, x) => s + x.n, 0) === 3, 'the histogram (no names) adds up to the total');
  check(out.headers.get('x-parallax-cache') === 'miss' && out.headers.get('cache-control') === 'no-store', 'the first signed-out read runs the Worker (edge cache miss)');
  const out2 = await call('GET', '/v1/boards/daily/' + day + '?again=1', { origin: null, token: 'not-a-session-but-shaped-like-a-token-0000000' });
  check(out2.headers.get('x-parallax-cache') === 'hit' && out2.body.total === 3 && rows(out2) === 0, 'the next (a junk token too) comes from the edge cache: no D1 read', [out2.headers.get('x-parallax-cache'), rows(out2)]);
  const inn = await call('GET', '/v1/boards/daily/' + day, { token: bob.token });
  check(inn.body.me && inn.body.me.shown && inn.body.near.some((e) => e.id === bob.id), 'signed in: me and the neighbourhood', inn.body.me);
  check(inn.headers.get('x-parallax-cache') === null, 'a signed-in board read never goes through the edge cache');
  const cl = await call('GET', '/v1/boards/climb/' + week, { origin: null });
  check(cl.body.total === 2 && cl.body.top[0].score >= cl.body.top[1].score, 'the Climb board: height first');
  const com = await call('GET', '/v1/community/' + week, { token: bob.token });
  check(com.body.dailyPlays === 3 && com.body.players === 3 && com.body.goal && com.body.goal.metres >= 300, 'the community goal counts this week (from the kept week sums)', com.body);

  section('a challenge round trip');
  const spin = PX.ex.get('spin'), params = PX.engine.model.pool(spin)[3].params, seed = 2900000123;
  const spec = { code: V.encodeChallenge(PX, { exId: 'spin', params, seed, n: 5 }), exId: 'spin', params, seed, n: 5 };
  const ch = await call('POST', '/v1/challenges', { token: mira.token, body: { spec } });
  check(ch.status === 201 && ch.body.url === APP + '/#/c/' + ch.body.id, 'Mira makes a challenge: a #/c/<id> link', ch.body);
  const pres = (who, p, salt) => { const r = X.simulateChallenge(PX, spec, p, salt); return call('POST', '/v1/challenges/' + ch.body.id + '/results', { token: who.token, body: { score: r.score, detail: r.detail } }); };
  await pres(mira, 0.8, 'mira');
  const rb = await pres(bob, 0.6, 'bob');
  check(rb.status === 201 && rb.body.results.length === 2 && rb.body.me && rb.body.me.id === bob.id && rb.body.challenge === ch.body.id && rb.body.id !== ch.body.id,
    'Bob plays it: both results side by side; the answer names his result', rb.body.results);
  const fake = await call('POST', '/v1/challenges/' + ch.body.id + '/results', { token: cyan.token, body: { score: 5, detail: { items: X.simulateChallenge(PX, spec, 0, 'cyan').detail.items } } });
  check(fake.status === 201 && fake.body.results.some((r) => r.id === cyan.id && r.score === 5 && r.rank === 1), 'Cyan posts 5 of 5 with wrong answers: listed first until it is checked');
  const seen = await call('GET', '/v1/challenges/' + ch.body.id, { origin: null });
  check(seen.body.by.nickname === 'Mira' && seen.body.spec.code === spec.code && seen.body.me === null, 'anyone can read it; signed out there is no me');

  section('a report, the admin flag (the workflow\'s step: tools/deploy-server.mjs --admin-event, by uid) and a hide');
  check((await call('POST', '/v1/reports', { token: bob.token, body: { kind: 'result', id: pc.body.id, reason: 'that score cannot be right' } })).status === 201, 'Bob reports Cyan\'s Daily');
  check((await call('GET', '/v1/admin/reports', { token: mira.token })).body.error === 'admin-only', 'the report list needs the admin flag');
  const evFile = path.join(path.dirname(S.config), 'event.json');
  fs.writeFileSync(evFile, JSON.stringify({ inputs: { task: 'admin', player: 'Mira' } }));
  const adm = await X.offline(() => node(['tools/deploy-server.mjs', '--admin-event', '--local', S.state, '--config', S.config], { GITHUB_ACTIONS: 'true', GITHUB_EVENT_PATH: evFile }));
  const admShown = adm.stdout.split('\n').filter((l) => !l.startsWith('::add-mask::')).join('\n');
  check(adm.status === 0 && adm.stdout.startsWith('::add-mask::Mira\n::add-mask::mira\n') && admShown.includes('Set the admin flag of player ' + mira.id) && !/mira/i.test(admShown + adm.stderr),
    'the workflow\'s admin step reads the name from the event file and masks it before any output (L3); it sets the flag by uid, and its log names the player id, not the nickname', (adm.stdout + adm.stderr).slice(-300));
  const rl = await call('GET', '/v1/admin/reports', { token: mira.token });
  check(rl.status === 200 && rl.body.reports.length === 1 && rl.body.reports[0].about.player.nickname === 'Cyan' && rl.body.next === null, 'the admin sees the report and what it is about (one page)', rl.body);
  await call('POST', '/v1/admin/hide', { token: mira.token, body: { kind: 'player', id: cyan.id, hidden: true } });
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.total === 2 && (await call('GET', '/v1/players/' + cyan.id)).status === 404, 'a hidden player leaves the boards and has no profile');
  await call('POST', '/v1/admin/hide', { token: mira.token, body: { kind: 'player', id: cyan.id, hidden: false } });
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.total === 3, 'shown again');

  section('limits');
  let last = null;
  for (let i = 0; i < 21; i++) last = await call('POST', '/v1/challenges', { token: dee.token, body: { spec } });
  check(last.status === 429 && last.body.error === 'limit', 'the 21st challenge of the day: 429', last.body);
  await call('PATCH', '/v1/me', { token: dee.token, body: { nickname: 'Deedee' } });
  check((await call('PATCH', '/v1/me', { token: dee.token, body: { nickname: 'Dede' } })).body.error === 'limit', 'a second nickname change the same day: 429');

  section('an app that has not updated (old-version)');
  const curEp = PX.engine.daily.epoch(day).n, stale = X.simulateDaily(PX, day, 0.7, 'dee');
  stale.detail.ep = curEp - 1;
  const so = await post(dee, stale);
  check(so.status === 409 && so.body.error === 'old-version', 'a Daily dealt under an older epoch than the date\'s: 409 old-version (the app asks for a reload)', so.body);
  const dd = await post(dee, X.simulateDaily(PX, day, 0.7, 'dee'));
  await X.offline(() => sql(S, "UPDATE results SET detail = json_set(detail, '$.ep', " + (curEp - 1) + ") WHERE id = '" + dd.body.id + "'"));
  check(dd.status === 201, 'one that reached the server before it knew the epoch is set up for the verify job');

  section('the verify job against the local D1');
  const v = await X.offline(() => node(['tools/online-verify.mjs', '--local', S.state, '--config', S.config]));
  check(v.status === 0 && /10 results re-scored: 7 ok \(1 with device skips counted as misses\), 2 flagged \(score 2\), 1 old-version \(epoch 1\)/.test(v.stdout), 'it re-scores the ten results: Cyan\'s Daily and challenge flagged, Dee\'s old-version, Bob\'s skip counted as a miss', (v.stdout + v.stderr).slice(-400));
  const wantB = V.verifyClimb(PX, { ...bobB, detail: JSON.stringify(bobB.detail) }).rescore;
  const rowB = sql(S, "SELECT score, misses, json_extract(extra, '$.misses') AS em, status, reason FROM results WHERE id = '" + cbB.body.id + "'")[0][0];
  check(!!wantB && rowB && rowB.status === 'ok' && rowB.score === wantB.score && rowB.misses === wantB.misses && rowB.em === wantB.misses && /counts as a miss on the board/.test(rowB.reason || ''),
    'Bob\'s run stays ok at its board height and misses, with a note (posted ' + bobB.score + '/' + bobB.misses + ', kept ' + (wantB && wantB.score) + '/' + (wantB && wantB.misses) + ')', rowB);
  check(![pc.body.id, dd.body.id, cyan.id, dee.id].some((x) => v.stdout.includes(x)), 'its log names no result or player (counts only)');
  const after = await call('GET', '/v1/boards/daily/' + day, { token: cyan.token });
  check(after.body.total === 2 && after.body.me && after.body.me.status === 'flagged', 'the flagged result leaves the board; Cyan sees why', after.body.me);
  const deeView = await call('GET', '/v1/boards/daily/' + day, { token: dee.token });
  check(deeView.body.me && deeView.body.me.shown === false && deeView.body.me.status === 'old-version', 'the old-version one is off the board too; Dee sees why', deeView.body.me);
  const chAfter = await call('GET', '/v1/challenges/' + ch.body.id, { token: cyan.token });
  check(chAfter.body.results.length === 2 && !chAfter.body.results.some((r) => r.id === cyan.id) && chAfter.body.me.status === 'flagged', 'the fake 5 of 5 leaves the challenge page; Cyan still sees it, flagged');
  const kept = JSON.parse((sql(S, "SELECT data FROM cache WHERE key = 'improved'")[0][0] || { data: 'null' }).data);
  check(kept && kept.rule === 'daily-points-2w' && kept.week === week && Array.isArray(kept.top), 'most improved: the verify job wrote its copy (verified Dailies only)', kept);

  section('300 players: the rows D1 reads for each public request (bound ' + ROWS_BOUND + ')');
  const key = S.secrets.ID_HASH_KEY, days = [0, 1, 2, 3, 4, 5, 6].map((k) => new Date(Date.parse(week + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10)).filter((k) => k <= day);
  const older = [1, 2, 3].map((w) => new Date(Date.parse(week + 'T00:00:00Z') - w * 7 * 86400000).toISOString().slice(0, 10));
  const lines = [], players = [], results = [];
  for (let i = 1; i <= 300; i++) {
    const nm = 'seed' + String(i).padStart(3, '0'), id = 'sd' + String(i).padStart(10, '0');
    const nick = 'Seed' + String(i).padStart(3, '0');
    players.push("('" + id + "', '" + crypto.createHmac('sha256', key).update('dev:' + nm).digest('hex') + "', '" + nick + "', '" + fold(nick) + "', 1, 1, " + (Date.now() - 86400000 * 30) + ', ' + Date.now() + ')');
    const res = (k, kind, rk, att, score, misses, status) => results.push("('" + (kind[0] + 'x' + String(i).padStart(4, '0') + String(k).padStart(6, '0')) + "', '" + id + "', '" + kind + "', '" + rk + "', '" + att + "', " + score + ', ' + misses + ", '{}', '{}', '1.4.0', '" + status + "', " + Date.now() + ')');
    days.forEach((d, k) => res(k, 'daily', d, '', (i * 7 + k * 5) % 37, 0, 'ok'));
    ['A', 'B', 'C'].forEach((a, k) => res(10 + k, 'climb', week, a, (i + k * 3) % 21, (i + k) % 21 === 20 ? 1 : 2, 'ok'));
    older.forEach((w, wi) => [0, 1, 2].forEach((k) => res(20 + wi * 3 + k, 'daily', new Date(Date.parse(w + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10), '', Math.max(0, ((i * 7 + k * 5) % 37) - 8 * (wi + 1) + (i % 5)), 0, 'ok')));
  }
  for (let i = 0; i < players.length; i += 100) lines.push('INSERT INTO players (id, uid, nickname, nick_key, public_profile, post_results, created, seen) VALUES ' + players.slice(i, i + 100).join(', ') + ';');
  for (let i = 0; i < results.length; i += 200) lines.push('INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, app, status, at) VALUES ' + results.slice(i, i + 200).join(', ') + ';');
  const rec = { prepare: (s2) => ({ sql: s2, args: [], bind: (...a) => ({ sql: s2, args: a }) }) };
  for (const st of D.rebuildStatements(rec)) lines.push(V.inline(st.sql, st.args) + ';');
  const file = path.join(path.dirname(S.config), 'seed.sql');
  fs.writeFileSync(file, lines.join('\n') + '\n');
  const seeded = await X.offline(() => spawnSync('npx', ['--no-install', 'wrangler', 'd1', 'execute', 'parallax', '--local', '--persist-to', S.state, '--config', S.config, '--file', file, '--yes'], { cwd: ROOT, encoding: 'utf8', env: WENV, maxBuffer: 64 * 1024 * 1024 }));
  const count = sql(S, "SELECT COUNT(*) AS n FROM players WHERE id LIKE 'sd%'; SELECT COUNT(*) AS n FROM results WHERE pid LIKE 'sd%'; SELECT COUNT(*) AS n FROM entries; SELECT players FROM weeks WHERE week = '" + week + "'");
  check(seeded.status === 0 && count[0][0].n === 300 && count[1][0].n === results.length, '300 players and ' + results.length + ' results seeded, the kept sums rebuilt (' + count[2][0].n + ' board entries; ' + (count[3][0] || {}).players + ' players this week)', (seeded.stderr || '').slice(-300));
  const v2 = await X.offline(() => node(['tools/online-verify.mjs', '--local', S.state, '--config', S.config]));
  check(v2.status === 0 && /most improved lists [1-9]\d* players/.test(v2.stdout), 'the verify job writes most improved from the seeded verified Dailies', v2.stdout.slice(-300));
  const me150 = (await call('POST', '/v1/auth/dev', { body: { name: 'seed150' } })).body;
  check(me150 && me150.player && me150.player.id === 'sd0000000150', 'a seeded player signs in (dev login)');
  const measure = [];
  const m = async (label, method, p, opts) => { const r = await call(method, p, opts); measure.push([label, rows(r), Number(r.headers.get('x-parallax-d1-calls'))]); return r; };
  const fresh = days.length >= 2 ? days[days.length - 2] : older[0]; // a board nobody has read yet: a sure edge miss
  const b1 = await m('daily board, signed out, edge miss', 'GET', '/v1/boards/daily/' + fresh, { origin: null });
  await m('the same, edge hit', 'GET', '/v1/boards/daily/' + fresh, { origin: null });
  await m('the same, junk token', 'GET', '/v1/boards/daily/' + fresh, { token: 'junk-but-shaped-like-a-token-00000000000000' });
  const b4 = await m('daily board, signed in mid-board', 'GET', '/v1/boards/daily/' + day, { token: me150.token });
  await m('climb board, signed in', 'GET', '/v1/boards/climb/' + week, { token: me150.token });
  await m('community goal of last week, signed in, edge miss', 'GET', '/v1/community/' + older[0], { token: me150.token });
  await m('the same, edge hit', 'GET', '/v1/community/' + older[0], { origin: null });
  const im = await m('most improved', 'GET', '/v1/boards/improved', { token: me150.token });
  await m('a profile', 'GET', '/v1/players/sd0000000150', { origin: null });
  check(b1.body.total >= 300 && b4.body.me && b4.body.me.shown && b4.body.near.length === 5, 'the boards hold 300+ entries; the seeded player sees two above and two below', [b1.body.total, b4.body.near && b4.body.near.length]);
  check(im.body.top.length === 10 && im.body.total > 10, 'most improved lists ten of ' + im.body.total);
  console.log('    rows read / D1 calls: ' + measure.map(([l, r, c]) => l + ' ' + r + '/' + c).join('; '));
  check(measure.every(([, r]) => Number.isFinite(r) && r <= ROWS_BOUND), 'every public request reads at most ' + ROWS_BOUND + ' rows with 300 players (most: ' + Math.max(...measure.map((x) => x[1])) + ')', measure);
  check(measure.every(([, , c]) => c <= 45), 'and makes at most 45 D1 queries', measure);
  const newbie = await dev('newbie', 'Newbie'), nd = X.simulateDaily(PX, day, 0.5, 'newbie');
  const posted = await call('POST', '/v1/results', { token: newbie.token, body: { kind: nd.kind, key: nd.key, score: nd.score, detail: nd.detail, appVersion: '1.4.0' } });
  check(posted.status === 201 && posted.body.of >= 301 && rows(posted) <= 2 * ROWS_BOUND, 'a Daily posted beside 300 others: ' + rows(posted) + ' rows read, ' + posted.headers.get('x-parallax-d1-calls') + ' D1 queries');

  section('a snapshot clamped, not refused (N2); a deleted player leaves most improved at once (N1)');
  const topId = im.body.top[0].id, topNick = im.body.top[0].nickname;
  const tp = (await call('POST', '/v1/auth/dev', { body: { name: 'seed' + topId.slice(-3) } })).body;
  check(tp && tp.player && tp.player.id === topId, 'the first of most improved signs in (dev login)', tp && tp.player);
  const sn = await call('POST', '/v1/me/snapshot', { token: tp.token, body: { data: { dailyDays: 100000, climbBest: 12 } } });
  check(sn.status === 201 && sn.body.data.climbBest === 12 && sn.body.clamped.length === 1 && sn.body.clamped[0].field === 'dailyDays' && sn.body.clamped[0].why === 'limit' &&
    sn.body.data.dailyDays === sn.body.clamped[0].shown, 'a snapshot with more Daily days than days since the Daily began: stored at the most, the rest kept, the clamp named', sn.body);
  check((await call('DELETE', '/v1/me', { token: tp.token })).body.deleted === true, 'they delete their account');
  const copy = (sql(S, "SELECT data FROM cache WHERE key = 'improved'")[0][0] || { data: '' }).data;
  check(!!copy && !copy.includes(topId) && !copy.includes('"' + topNick + '"') && JSON.parse(copy).total === im.body.total - 1, 'the stored most-improved copy loses them at once, its total one less', copy.slice(0, 160));
  const im2 = await call('GET', '/v1/boards/improved', { origin: null });
  check(im2.headers.get('x-parallax-cache') === 'miss' && im2.body.top.length === 9 && !im2.body.top.some((e) => e.id === topId) && im2.body.top[0].rank === 1,
    'this data centre\'s edge copy went with it: the next read is fresh, nine ranked again until the verify job rewrites the copy', [im2.headers.get('x-parallax-cache'), im2.body.top.length]);

  section('export and delete');
  const exp = await call('GET', '/v1/me/export', { token: mira.token });
  check(exp.status === 200 && exp.body.player.nickname === 'Mira' && exp.body.results.length === 3 && exp.body.results.every((r) => r.status === 'ok'), 'the export holds Mira\'s results, re-scored ok');
  check(exp.body.challenges.length === 1 && !JSON.stringify(exp.body).includes(mira.token), 'and her challenge; never a token');
  check((await call('DELETE', '/v1/me', { token: mira.token })).body.deleted === true, 'Mira deletes her account');
  const q2 = PLAYER_COLUMNS.map(([t, c]) => 'SELECT COUNT(*) AS n FROM ' + t + ' WHERE ' + c + " = '" + mira.id + "'").join('; ');
  const left = sql(S, q2).map((r, i) => [PLAYER_COLUMNS[i].join('.'), r[0].n]).filter((x) => x[1] > 0);
  check(left.length === 0, 'no table holds a row about her', left);
  check((await call('GET', '/v1/me', { token: mira.token })).status === 401, 'her token is dead');
  check((await call('GET', '/v1/boards/daily/' + day, { token: bob.token })).body.top.every((e) => e.id !== mira.id), 'the boards forget her');
}
