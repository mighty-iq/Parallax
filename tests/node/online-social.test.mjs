/* Parallax Online (1.4 part A): the Worker's handlers in Node, part 2 (part 1: online-handlers.test.mjs). Online
   challenges (a round trip, one result each, expiry), reports and the admin's hide (only an admin; the admin flag
   is never set by an endpoint), the daily limits, export (everything, no token) and delete (every row about the
   player gone; the token dead), CORS preflights, origins, body limits and the DEV switches. */
import { freshDb, testEnv, call, serverModule, loadSqlite, ORIGIN } from './online-lib.mjs';
import { dailyBody, climbBody, devPlayer } from './online-handlers.test.mjs';

const SEED = 2147483648;
const today = () => new Date().toISOString().slice(0, 10);
const b32 = (n) => { let s = ''; do { s = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[n % 32] + s; n = Math.floor(n / 32); } while (n > 0); return s; };

export async function run(t) {
  if (!(await loadSqlite())) { t.ok(true, 'node:sqlite is missing: skipped (needs Node 22.5 or later)'); return; }
  const { handle } = await serverModule('index.js');
  const { PLAYER_COLUMNS } = await serverModule('db.js');
  const db = await freshDb(), env = testEnv(db);
  const go = (m, p, o) => call(handle, env, m, p, o);
  const A = await devPlayer(handle, env, 'alice', 'Alice'), B = await devPlayer(handle, env, 'bob', 'Bob'), C = await devPlayer(handle, env, 'cat', 'Cat');

  t.section('challenges');
  const seed = 3000000007, spec = { code: 'PXC-02-3M-' + b32(seed) + '-6K', exId: 'rotate', params: { angle: 2, cubes: 1, variant: 'pick' }, seed, n: 6 };
  const mk = await go('POST', '/v1/challenges', { token: A.token, body: { spec } });
  t.eq(mk.status, 201, 'made');
  t.ok(/^[0-9a-z]{12}$/.test(mk.body.id) && mk.body.url === 'http://127.0.0.1:8000/#/c/' + mk.body.id, 'a link #/c/<id> on the app address');
  t.ok(Math.abs(mk.body.expires - Date.now() - 14 * 86400000) < 60000, 'open for 14 days');
  const seen = await go('GET', '/v1/challenges/' + mk.body.id, { origin: null });
  t.eq([seen.body.spec, seen.body.by.nickname, seen.body.results, seen.body.me, seen.body.open], [spec, 'Alice', [], null, true], 'anyone can read it (signed out: no me)');
  const items = (k, n = 6) => ({ items: Array.from({ length: n }, (x, i) => ({ s: SEED + 99 + i, r: i < k ? 0 : 1 })) });
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: A.token, body: { score: 5, detail: items(5) } })).status, 201, 'the maker plays it');
  const rb = await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: B.token, body: { score: 6, detail: items(6) } });
  t.eq(rb.body.results.map((r) => [r.nickname, r.score, r.rank]), [['Bob', 6, 1], ['Alice', 5, 2]], 'both results side by side');
  t.eq(rb.body.me.nickname, 'Bob', 'me: the caller\'s own result');
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: B.token, body: { score: 6, detail: items(6) } })).body.error, 'already-posted', 'one result each');
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: C.token, body: { score: 7, detail: items(6) } })).body.error, 'score', 'no more than n');
  t.eq((await go('POST', '/v1/challenges', { token: A.token, body: { spec: { ...spec, n: 7 } } })).body.error, 'spec-items', 'a spec must match its code');
  t.eq((await go('GET', '/v1/challenges/zzzzzzzzzzzz')).status, 404, 'unknown challenge: 404');
  db.raw.prepare('UPDATE challenges SET expires = ?1 WHERE id = ?2').run(Date.now() - 1, mk.body.id);
  const ended = await go('GET', '/v1/challenges/' + mk.body.id);
  t.eq([ended.status, ended.body.open, ended.body.results.length], [200, false, 2], 'after 14 days it has ended (open: false) and still shows its results');
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: C.token, body: { score: 1, detail: items(1) } })).body.error, 'expired', 'new results: 410 expired');

  t.section('reports and the admin');
  const posted = await go('POST', '/v1/results', { token: B.token, body: dailyBody(30, 7) });
  await go('POST', '/v1/results', { token: C.token, body: dailyBody(10, 3) });
  t.eq((await go('POST', '/v1/reports', { token: A.token, body: { kind: 'result', id: posted.body.id, reason: 'impossible score' } })).status, 201, 'a report on a result');
  t.eq((await go('POST', '/v1/reports', { token: A.token, body: { kind: 'result', id: posted.body.id, reason: 'again' } })).status, 201, 'the same report twice changes nothing');
  await go('POST', '/v1/reports', { token: C.token, body: { kind: 'player', id: B.id, reason: 'rude name' } });
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM reports').get().n, 2, 'two reports stored');
  t.eq((await go('POST', '/v1/reports', { token: B.token, body: { kind: 'player', id: B.id, reason: 'x' } })).body.error, 'self', 'no reports on oneself');
  t.eq((await go('POST', '/v1/reports', { token: B.token, body: { kind: 'player', id: 'zzzzzzzzzzzz', reason: 'x' } })).status, 404, 'unknown targets: 404');
  t.eq((await go('GET', '/v1/admin/reports', { token: A.token })).body.error, 'admin-only', 'the admin list needs the admin flag');
  t.eq((await go('PATCH', '/v1/me', { token: A.token, body: { admin: true } })).body.error, 'body', 'which no endpoint sets');
  db.raw.prepare('UPDATE players SET admin = 1 WHERE id = ?1').run(A.id); // as tools/deploy-server.mjs --admin does
  const list = await go('GET', '/v1/admin/reports', { token: A.token });
  t.eq(list.body.reports.map((r) => [r.kind, r.n]).sort(), [['player', 1], ['result', 1]], 'open reports, grouped by target');
  const rr = list.body.reports.find((r) => r.kind === 'result');
  t.eq([rr.about.score, rr.about.player.nickname, rr.reasons], [30, 'Bob', ['impossible score']], 'with what was reported');
  t.eq((await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'result', id: posted.body.id, hidden: true } })).body.ok, true, 'hide a result');
  const bd = await go('GET', '/v1/boards/daily/' + today(), { token: B.token });
  t.eq([bd.body.total, bd.body.top.map((e) => e.nickname), bd.body.me.status], [1, ['Cat'], 'hidden'], 'a hidden result leaves the board; its player sees why');
  t.eq((await go('GET', '/v1/admin/reports', { token: A.token })).body.reports.map((r) => r.kind), ['player'], 'its reports are resolved');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'result', id: posted.body.id, hidden: false } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 2, 'shown again');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'player', id: B.id, hidden: true } });
  t.eq((await go('GET', '/v1/players/' + B.id)).status, 404, 'a hidden player has no profile');
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.top.map((e) => e.nickname), ['Cat'], 'nor board entries');
  t.eq((await go('POST', '/v1/results', { token: B.token, body: climbBody(4, 2) })).body.error, 'account-hidden', 'and posts nothing');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'player', id: B.id, hidden: false } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 2, 'shown again');

  t.section('an app that has not updated (old-version)');
  const eenv = testEnv(db, { DAILY_EPOCHS: '[{"n":1,"from":"2026-11-01"},{"n":2,"from":"2026-11-27"},{"n":3,"from":"2026-12-16"},{"n":4,"from":"' + today() + '"}]' });
  const F = await devPlayer(handle, eenv, 'fin', 'Fin');
  const ov = await call(handle, eenv, 'POST', '/v1/results', { token: F.token, body: dailyBody(12, 3) }); // dealt under epoch 3 on epoch 4's first day
  t.eq([ov.status, ov.body.error, /Reload Parallax/.test(ov.body.message)], [409, 'old-version', true], 'a Daily dealt under an older epoch: 409 old-version, "reload"');
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM results WHERE pid = ?1').get(F.id).n, 0, 'nothing is stored');
  const cur = dailyBody(12, 3); cur.detail.ep = 4;
  t.eq((await call(handle, eenv, 'POST', '/v1/results', { token: F.token, body: cur })).status, 201, 'the date\'s own epoch posts');
  const G = await devPlayer(handle, env, 'gil', 'Gil');
  const pg = await go('POST', '/v1/results', { token: G.token, body: dailyBody(14, 4) });
  t.eq(pg.status, 201, 'without an epoch table nothing is refused');
  db.raw.prepare("UPDATE results SET status = 'old-version', reason = 'epoch' WHERE id = ?1").run(pg.body.id);
  db.raw.exec("DELETE FROM entries WHERE pid = '" + G.id + "'");
  db.raw.exec("INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses FROM results r WHERE r.pid = '" + G.id + "' AND r.status NOT IN ('flagged', 'old-version')");
  const gb = await go('GET', '/v1/boards/daily/' + today(), { token: G.token });
  t.eq([gb.body.me.shown, gb.body.me.status], [false, 'old-version'], 'its player sees why it is not on the board');
  await go('PATCH', '/v1/me', { token: G.token, body: { publicProfile: true } });
  t.eq((await go('GET', '/v1/players/' + G.id)).body.daily, [], 'nor on the profile');
  t.eq((await go('GET', '/v1/admin/reports', { token: A.token })).body.reports.filter((r) => r.about && r.about.id === pg.body.id), [], 'and it is no report for the admin');

  t.section('limits');
  const D = await devPlayer(handle, env, 'dee', 'Dee');
  for (let i = 0; i < 20; i++) await go('POST', '/v1/challenges', { token: D.token, body: { spec } });
  const over = await go('POST', '/v1/challenges', { token: D.token, body: { spec } });
  t.eq([over.status, over.body.error, over.body.limit], [429, 'limit', 20], 'the 21st challenge of the day: 429');
  db.raw.prepare("UPDATE counters SET n = 30 WHERE pid = ?1 AND what = 'challenges'").run(D.id);
  db.raw.prepare("INSERT INTO counters (pid, day, what, n) VALUES (?1, ?2, 'results', 30)").run(D.id, new Date().toISOString().slice(0, 10));
  t.eq((await go('POST', '/v1/results', { token: D.token, body: dailyBody(4, 1) })).body.error, 'limit', 'the 31st result post: 429');
  const E = await devPlayer(handle, env, 'ed', 'Ed');
  for (let i = 0; i < 10; i++) await go('POST', '/v1/reports', { token: E.token, body: { kind: 'player', id: A.id, reason: 'r' + i } });
  t.eq((await go('POST', '/v1/reports', { token: E.token, body: { kind: 'player', id: C.id, reason: 'x' } })).status, 429, 'the 11th report: 429');

  t.section('data donations (phase 2)');
  const pooled = { format: 'parallax-pooled', formatVersion: 2, app: '1.4.0', trials: [[1, 2, 3]], device: { ua: 'a browser string' }, nickname: 'Cat' };
  t.eq((await go('POST', '/v1/me/donate', { token: C.token, body: { data: pooled } })).body.error, 'donate-off', 'only after "Share my training data" is on');
  await go('PATCH', '/v1/me', { token: C.token, body: { donate: true } });
  t.eq((await go('POST', '/v1/me/donate', { token: C.token, body: { data: { format: 'other' } } })).body.error, 'donate-format', 'the community export only');
  const dn = await go('POST', '/v1/me/donate', { token: C.token, body: { data: pooled } });
  t.eq(dn.status, 201, 'a donation is taken');
  const kept = JSON.parse(db.raw.prepare('SELECT data FROM donations WHERE pid = ?1').get(C.id).data).data;
  t.ok(kept.format === 'parallax-pooled' && !('device' in kept) && !('nickname' in kept), 'device facts and the nickname are never stored');
  db.raw.prepare('DELETE FROM counters WHERE pid = ?1').run(C.id);
  t.eq((await go('POST', '/v1/me/donate', { token: C.token, body: { data: pooled } })).body.error, 'limit', 'one a week');
  const big = { ...pooled, trials: Array.from({ length: 4000 }, (x, i) => [i, i * 2, 'x'.repeat(40)]) };
  db.raw.prepare('DELETE FROM donations WHERE pid = ?1').run(C.id);
  db.raw.prepare('DELETE FROM counters WHERE pid = ?1').run(C.id);
  t.eq((await go('POST', '/v1/me/donate', { token: C.token, body: { data: big } })).status, 201, 'a donation may pass 64 KB (up to 1 MB)');
  t.eq(JSON.parse(db.raw.prepare('SELECT data FROM donations WHERE pid = ?1').get(C.id).data).data.trials.length, 4000, 'stored whole');
  t.eq((await go('POST', '/v1/me/donate', { token: C.token, body: { data: pooled, extra: 1 } })).body.error, 'donate-format', 'nothing beside data');
  await go('PATCH', '/v1/me', { token: C.token, body: { donate: false } });
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM donations WHERE pid = ?1').get(C.id).n, 0, 'switching donations off deletes the kept one');
  await go('PATCH', '/v1/me', { token: C.token, body: { donate: true } });
  db.raw.prepare('DELETE FROM counters WHERE pid = ?1').run(C.id);
  await go('POST', '/v1/me/donate', { token: C.token, body: { data: pooled } });

  t.section('export and delete');
  await go('PATCH', '/v1/me', { token: C.token, body: { publicProfile: true } });
  await go('POST', '/v1/me/snapshot', { token: C.token, body: { data: { climbBest: 3, abilities: { SR: { level: 10, lo: 2, hi: 20 } } } } });
  await go('POST', '/v1/results', { token: C.token, body: climbBody(3, 2) });
  const cmk = await go('POST', '/v1/challenges', { token: C.token, body: { spec } });
  await go('POST', '/v1/challenges/' + cmk.body.id + '/results', { token: A.token, body: { score: 2, detail: items(2) } });
  await go('POST', '/v1/reports', { token: A.token, body: { kind: 'player', id: C.id, reason: 'a report about Cat' } });
  const exp = await go('GET', '/v1/me/export', { token: C.token });
  const xb = exp.body;
  t.eq([xb.player.nickname, xb.results.length, xb.snapshots.length, xb.challenges.length, xb.reportsMade.length, xb.reportsAbout, xb.donations.length],
    ['Cat', 2, 1, 1, 1, 1, 1], 'the export holds the player, results, snapshots, challenges, reports made, a count of reports about them, the donation');
  t.eq(xb.donations[0].data.format, 'parallax-pooled', 'the donation as it was given');
  t.ok(xb.results.every((r) => r.detail && typeof r.detail === 'object') && /^[0-9a-f]{64}$/.test(xb.player.uid), 'details and the uid hash are in it');
  t.ok(xb.sessions.length >= 1 && xb.sessions.every((s) => Object.keys(s).join() === 'expires'), 'sessions appear only as expiry dates (no token hash)');
  t.ok(!JSON.stringify(xb).includes(C.token), 'never the token');
  const del = await go('DELETE', '/v1/me', { token: C.token });
  t.eq(del.body, { ok: true, deleted: true }, 'deleted');
  const left = PLAYER_COLUMNS.map(([tb, col]) => [tb, col, db.raw.prepare('SELECT COUNT(*) AS n FROM ' + tb + ' WHERE ' + col + ' = ?1').get(C.id).n]).filter((x) => x[2]);
  t.eq(left, [], 'no row in any table names the player');
  t.eq((await go('GET', '/v1/me', { token: C.token })).status, 401, 'the token is dead');
  t.eq((await go('GET', '/v1/challenges/' + cmk.body.id)).status, 404, 'their challenge is gone');
  t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM results WHERE kind = 'challenge' AND key = ?1").get(cmk.body.id).n, 1, 'other players\' results on it stay theirs');
  const left2 = (await go('GET', '/v1/boards/daily/' + today())).body.top.map((e) => e.nickname);
  t.ok(left2.includes('Bob') && !left2.includes('Cat'), 'and the board forgets them');

  t.section('CORS, origins and bodies');
  const pre = await go('OPTIONS', '/v1/results', { origin: ORIGIN });
  t.eq([pre.status, pre.headers.get('Access-Control-Allow-Origin'), pre.headers.get('Access-Control-Allow-Headers')], [204, ORIGIN, 'Authorization, Content-Type'], 'a preflight from an allowed origin');
  const pre2 = await go('OPTIONS', '/v1/results', { origin: 'https://evil.example' });
  t.eq([pre2.status, pre2.headers.get('Access-Control-Allow-Origin')], [204, null], 'from another origin: no CORS headers');
  t.eq((await go('GET', '/v1/boards/daily/' + today(), { origin: 'https://evil.example' })).status, 403, 'calls from other origins: 403');
  t.eq((await call(handle, testEnv(db, { DEV: '0' }), 'GET', '/v1/health', { origin: ORIGIN })).status, 403, 'local origins only with DEV=1');
  t.eq((await go('GET', '/v1/health', { origin: 'https://mighty-iq.github.io' })).headers.get('Access-Control-Allow-Origin'), 'https://mighty-iq.github.io', 'the app\'s origin always');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: 'x'.repeat(70000) })).status, 413, 'bodies over 64 KB: 413');
  t.eq((await go('POST', '/v1/results', { token: A.token, body: '{"kind":' })).body.error, 'json', 'broken JSON: 400');
  const plain = await handle(new Request('http://127.0.0.1:8787/v1/auth/exchange', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' }, body: '{}' }), env);
  t.eq(plain.status, 415, 'a body that is not application/json: 415');
  const r500 = await handle(new Request('http://127.0.0.1:8787/v1/health', { headers: { Origin: ORIGIN } }), { ...env, DB: { prepare() { throw new Error('down'); } } });
  t.eq(r500.status, 503, 'health says when the database does not answer');
  const env2 = testEnv(db, { DEV: '0', DISCORD_AUTHORIZE_URL: 'http://127.0.0.1:9/authorize' });
  const st = await call(handle, env2, 'GET', '/v1/auth/discord/start?return=' + encodeURIComponent('https://mighty-iq.github.io/Parallax/'), { origin: null });
  t.ok(st.headers.get('Location').startsWith('https://discord.com/oauth2/authorize?'), 'without DEV=1 the Discord addresses cannot be replaced');
  t.eq((await call(handle, testEnv(db, { ID_HASH_KEY: '' }), 'POST', '/v1/auth/dev', { body: { name: 'z' } })).body.error, 'not-configured', 'no sign-in without ID_HASH_KEY');

  t.section('D1 calls per request');
  t.ok(db.most.n <= 20, 'every request makes at most 20 D1 calls (the free plan allows 50 per request): the most was ' + db.most.n + ' (' + db.most.path + ')');
}
