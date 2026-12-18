/* Parallax Online (1.4 part A): the Worker's handlers in Node, part 2 (part 1: online-handlers.test.mjs). Online
   challenges (a round trip, one result each, expiry; only visible results listed, the poster's own through `me`;
   "Post my results" off covers them: RV-online-1.4 M2, M5; the result's id answered: L9), reports and the admin's hide
   (only an admin; the admin flag is never set by an endpoint; the list in pages: L10), the daily limits (settings
   changes and one rename a day: M1, L2), snapshots bounded to what the app can produce (M4), export (everything, the
   reports made in full: L12) and delete (every row about the player gone, the kept sums too), CORS preflights,
   origins, body limits and the DEV switches; the kept sums against a rebuild after each step. */
import { freshDb, testEnv, call, serverModule, loadSqlite, ORIGIN, keptSumsDiffer, nonceAndHash } from './online-lib.mjs';
import { dailyBody, climbBody, devPlayer } from './online-handlers.test.mjs';

const SEED = 2147483648;
const DAYMS = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const keyAdd = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * DAYMS).toISOString().slice(0, 10);
const mondayKey = (k) => { const d = new Date(k + 'T00:00:00Z').getUTCDay(); return keyAdd(k, -((d + 6) % 7)); };
const b32 = (n) => { let s = ''; do { s = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[n % 32] + s; n = Math.floor(n / 32); } while (n > 0); return s; };

export async function run(t) {
  if (!(await loadSqlite())) { t.ok(true, 'node:sqlite is missing: skipped (needs Node 22.5 or later)'); return; }
  const { handle } = await serverModule('index.js');
  const D = await serverModule('db.js');
  const { PLAYER_COLUMNS } = D;
  const db = await freshDb(), env = testEnv(db);
  const go = (m, p, o) => call(handle, env, m, p, o);
  const sums = (what) => { const d = keptSumsDiffer(db); t.ok(!d.length, 'the kept sums agree with a rebuild (' + what + ')' + (d.length ? ': ' + d.join(' / ') : '')); };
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
  const ra = await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: A.token, body: { score: 5, detail: items(5) } });
  t.eq(ra.status, 201, 'the maker plays it');
  t.ok(ra.body.id !== mk.body.id && ra.body.challenge === mk.body.id && db.raw.prepare('SELECT kind FROM results WHERE id = ?1').get(ra.body.id).kind === 'challenge',
    'the answer names the result\'s id (and the challenge\'s apart: L9)');
  const rb = await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: B.token, body: { score: 6, detail: items(6) } });
  t.eq(rb.body.results.map((r) => [r.nickname, r.score, r.rank]), [['Bob', 6, 1], ['Alice', 5, 2]], 'both results side by side');
  t.eq([rb.body.me.nickname, rb.body.me.shown, rb.body.me.checked], ['Bob', true, false], 'me: the caller\'s own result, listed, not yet checked');
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: B.token, body: { score: 6, detail: items(6) } })).body.error, 'already-posted', 'one result each');
  t.eq((await go('POST', '/v1/challenges/' + mk.body.id + '/results', { token: C.token, body: { score: 7, detail: items(6) } })).body.error, 'score', 'no more than n');
  t.eq((await go('POST', '/v1/challenges', { token: A.token, body: { spec: { ...spec, n: 7 } } })).body.error, 'spec-items', 'a spec must match its code');
  t.eq((await go('GET', '/v1/challenges/zzzzzzzzzzzz')).status, 404, 'unknown challenge: 404');

  t.section('challenge pages list visible results only (M2, M5)');
  db.raw.prepare("UPDATE results SET status = 'flagged', reason = 'score' WHERE id = ?1").run(rb.body.id);
  const fl = await go('GET', '/v1/challenges/' + mk.body.id, { origin: null });
  t.eq(fl.body.results.map((r) => r.nickname), ['Alice'], 'a flagged result leaves the page (a fake 6 of 6 no longer stays first)');
  const fb = await go('GET', '/v1/challenges/' + mk.body.id, { token: B.token });
  t.eq([fb.body.me.shown, fb.body.me.status, fb.body.me.score, fb.body.me.rank], [false, 'flagged', 6, null], 'its poster sees it through me, and why');
  db.raw.prepare("UPDATE results SET status = 'old-version' WHERE id = ?1").run(rb.body.id);
  t.eq((await go('GET', '/v1/challenges/' + mk.body.id, { token: B.token })).body.me.status, 'old-version', 'an old-version result likewise');
  await go('PATCH', '/v1/me', { token: A.token, body: { postResults: false } });
  const off = await go('GET', '/v1/challenges/' + mk.body.id, { token: A.token });
  t.eq([off.body.results.length, off.body.me.status], [0, 'posting-off'], '"Post my results" off takes a player\'s challenge results off the page too');
  const mk2 = await go('POST', '/v1/challenges', { token: C.token, body: { spec } });
  const p2 = await go('POST', '/v1/challenges/' + mk2.body.id + '/results', { token: A.token, body: { score: 3, detail: items(3) } });
  t.eq([p2.status, p2.body.error], [403, 'posting-off'], 'and refuses new challenge results while it is off');
  await go('PATCH', '/v1/me', { token: A.token, body: { postResults: true } });
  t.eq((await go('GET', '/v1/challenges/' + mk.body.id)).body.results.map((r) => r.nickname), ['Alice'], 'on again: back on the page');
  db.raw.prepare("UPDATE results SET status = 'ok', reason = NULL WHERE id = ?1").run(rb.body.id);
  t.eq((await go('GET', '/v1/challenges/' + mk.body.id)).body.results.map((r) => [r.nickname, r.checked]), [['Bob', true], ['Alice', false]], 'checked results say so');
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
  t.eq([list.body.page, list.body.next], [1, null], 'one page');
  const rr = list.body.reports.find((r) => r.kind === 'result');
  t.eq([rr.about.score, rr.about.player.nickname, rr.reasons], [30, 'Bob', ['impossible score']], 'with what was reported');
  t.eq((await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'result', id: posted.body.id, hidden: true } })).body.ok, true, 'hide a result');
  const bd = await go('GET', '/v1/boards/daily/' + today(), { token: B.token });
  t.eq([bd.body.total, bd.body.top.map((e) => e.nickname), bd.body.me.status], [1, ['Cat'], 'hidden'], 'a hidden result leaves the board; its player sees why');
  sums('a result hidden');
  t.eq((await go('GET', '/v1/admin/reports', { token: A.token })).body.reports.map((r) => r.kind), ['player'], 'its reports are resolved');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'result', id: posted.body.id, hidden: false } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 2, 'shown again');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'player', id: B.id, hidden: true } });
  t.eq((await go('GET', '/v1/players/' + B.id)).status, 404, 'a hidden player has no profile');
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.top.map((e) => e.nickname), ['Cat'], 'nor board entries');
  t.eq((await go('GET', '/v1/challenges/' + mk.body.id)).body.results.map((e) => e.nickname), ['Alice'], 'nor challenge results');
  sums('a player hidden');
  t.eq((await go('POST', '/v1/results', { token: B.token, body: climbBody(4, 2) })).body.error, 'account-hidden', 'and posts nothing');
  await go('POST', '/v1/admin/hide', { token: A.token, body: { kind: 'player', id: B.id, hidden: false } });
  t.eq((await go('GET', '/v1/boards/daily/' + today())).body.total, 2, 'shown again');
  sums('shown again');
  const ins = db.raw.prepare('INSERT INTO reports (id, by_pid, kind, target, target_pid, reason, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)');
  for (let i = 0; i < 55; i++) ins.run('rep' + String(i).padStart(9, '0'), C.id, 'result', 'res' + String(i).padStart(9, '0'), null, 'r' + i, Date.now() - i * 1000);
  const pg1 = await go('GET', '/v1/admin/reports', { token: A.token }), pg2 = await go('GET', '/v1/admin/reports?page=2', { token: A.token });
  t.eq([pg1.body.reports.length, pg1.body.next, pg2.body.reports.length, pg2.body.page, pg2.body.next], [50, 2, 5, 2, null], 'the list comes in pages of 50 (L10)');
  t.eq(new Set([...pg1.body.reports, ...pg2.body.reports].map((r) => r.kind + r.target)).size, 55, 'every open report on one page or the other');
  db.raw.exec("DELETE FROM reports WHERE id LIKE 'rep%'");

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
  const wkG = (await serverModule('validate.js')).mondayOf(today());
  await db.batch([...D.refreshEntries(db, G.id, 'daily', today()), ...D.tallyStatements(db, G.id, wkG, keyAdd(wkG, 6))]); // as the verify job does
  const gb = await go('GET', '/v1/boards/daily/' + today(), { token: G.token });
  t.eq([gb.body.me.shown, gb.body.me.status], [false, 'old-version'], 'its player sees why it is not on the board');
  await go('PATCH', '/v1/me', { token: G.token, body: { publicProfile: true } });
  t.eq((await go('GET', '/v1/players/' + G.id)).body.daily, [], 'nor on the profile');
  t.eq((await go('GET', '/v1/admin/reports', { token: A.token })).body.reports.filter((r) => r.about && r.about.id === pg.body.id), [], 'and it is no report for the admin');
  sums('old-version');

  t.section('limits');
  const Dd = await devPlayer(handle, env, 'dee', 'Dee');
  for (let i = 0; i < 20; i++) await go('POST', '/v1/challenges', { token: Dd.token, body: { spec } });
  const over = await go('POST', '/v1/challenges', { token: Dd.token, body: { spec } });
  t.eq([over.status, over.body.error, over.body.limit], [429, 'limit', 20], 'the 21st challenge of the day: 429');
  db.raw.prepare("INSERT INTO counters (pid, day, what, n) VALUES (?1, ?2, 'results', 30)").run(Dd.id, today());
  t.eq((await go('POST', '/v1/results', { token: Dd.token, body: dailyBody(4, 1) })).body.error, 'limit', 'the 31st result post: 429');
  const E = await devPlayer(handle, env, 'ed', 'Ed');
  for (let i = 0; i < 10; i++) await go('POST', '/v1/reports', { token: E.token, body: { kind: 'player', id: A.id, reason: 'r' + i } });
  t.eq((await go('POST', '/v1/reports', { token: E.token, body: { kind: 'player', id: C.id, reason: 'x' } })).status, 429, 'the 11th report: 429');
  const R = await devPlayer(handle, env, 'ren');
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'Alice' } })).body.error, 'nickname-taken', 'a taken first pick');
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'Ren' } })).body.player.nickname, 'Ren', 'the first pick is free');
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'B0B' } })).body.error, 'nickname-taken', 'a taken rename (B0B reads Bob) costs nothing');
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'Renata' } })).body.player.nickname, 'Renata', 'one rename a day');
  const r2 = await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'Rena' } });
  t.eq([r2.status, r2.body.error, r2.body.limit], [429, 'limit', 1], 'a second rename the same day: 429 (L2: no renaming round a report)');
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { nickname: 'Renata', publicProfile: true } })).status, 200, 'the same nickname again is no rename');
  db.raw.prepare("UPDATE counters SET n = 40 WHERE pid = ?1 AND what = 'patch'").run(R.id);
  t.eq((await go('PATCH', '/v1/me', { token: R.token, body: { publicProfile: false } })).body.error, 'limit', 'the 41st settings change of the day: 429 (M1)');

  t.section('snapshots bounded to what the app can produce (M4)');
  const benv = testEnv(db, { BOUNDS: JSON.stringify({ tops: { Vz: 148, SR: 140, MV: 100 }, atlas: 496, achievements: ['summit', 'weekly-goal'], dailyFrom: '2026-11-01', goalFrom: '2026-10-26' }) });
  const S = await devPlayer(handle, benv, 'sam', 'Sam');
  await call(handle, benv, 'PATCH', '/v1/me', { token: S.token, body: { publicProfile: true } });
  const snap = (data) => call(handle, benv, 'POST', '/v1/me/snapshot', { token: S.token, body: { data } });
  t.eq((await snap({ abilities: { MV: { level: 120, lo: 100, hi: 130 } } })).body.error, 'snapshot-abilities', 'a level past its ability\'s top (MV 100) is refused');
  t.eq((await snap({ abilities: { Vz: { level: 140, lo: 130, hi: 150 } } })).body.error, 'snapshot-abilities', 'a range past the top (Vz 148) too');
  const days = Math.round((Date.parse(today() + 'T00:00:00Z') - Date.parse('2026-11-01T00:00:00Z')) / DAYMS);
  const overDays = await snap({ dailyDays: days + 3, climbBest: 15 });
  t.eq([overDays.status, overDays.body.data, overDays.body.clamped], [201, { dailyDays: days + 2, climbBest: 15 }, [{ field: 'dailyDays', sent: days + 3, shown: days + 2, why: 'limit' }]],
    'more Daily days than days since the Daily began: stored at the most, named in `clamped`, the rest kept (N2)');
  db.raw.prepare("DELETE FROM counters WHERE pid = ?1 AND what = 'snapshot'").run(S.id);
  const good = await snap({ abilities: { Vz: { level: 148, lo: 140, hi: 148 }, SR: { level: 98, lo: 72, hi: 100 }, CS: { level: 50, lo: 40, hi: 60 } }, achievements: ['summit', 'first-session'], atlas: 31, dailyDays: 10, weeksAtGoal: 2 });
  t.eq([good.status, Object.keys(good.body.data.abilities).sort(), good.body.data.achievements, good.body.clamped], [201, ['SR', 'Vz'], ['summit'], []],
    'elite tops pass; an ability no exercise trains and an id the app never awards are dropped; nothing clamped');
  t.eq(db.raw.prepare('SELECT COUNT(*) AS n FROM snapshots WHERE pid = ?1').get(S.id).n, 1, 'one snapshot a day: the later one replaced the clamped one');
  db.raw.prepare('UPDATE snapshots SET day = ?2 WHERE pid = ?1').run(S.id, keyAdd(today(), -5));
  db.raw.prepare("DELETE FROM counters WHERE pid = ?1 AND what = 'snapshot'").run(S.id);
  const fast = await snap({ dailyDays: 30, weeksAtGoal: 9 });
  t.eq([fast.status, fast.body.data, fast.body.clamped.map((c) => [c.field, c.sent, c.shown, c.why])], [201, { dailyDays: 21, weeksAtGoal: 5 }, [['weeksAtGoal', 9, 5, 'growth'], ['dailyDays', 30, 21, 'growth']]],
    'five days after the first snapshot (10 days, 2 weeks), Daily days grow by at most eleven and goal weeks by three: the rest clamped, the snapshot kept');
  let sp = await call(handle, benv, 'GET', '/v1/players/' + S.id);
  t.eq([sp.body.snapshot.data.dailyDays, sp.body.snapshot.data.weeksAtGoal], [21, 5], 'the profile shows the clamped counts');
  db.raw.prepare("DELETE FROM counters WHERE pid = ?1 AND what = 'snapshot'").run(S.id);
  t.eq((await snap({ dailyDays: 16, weeksAtGoal: 3 })).body.clamped, [], 'within the growth: taken as sent');
  sp = await call(handle, benv, 'GET', '/v1/players/' + S.id);
  t.eq([sp.body.snapshot.selfReported, sp.body.snapshot.data.dailyDays], [true, 16], 'the profile marks the stats as the player\'s own report');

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
  await go('POST', '/v1/reports', { token: C.token, body: { kind: 'result', id: posted.body.id, reason: 'Cat reports Bob' } });
  const exp = await go('GET', '/v1/me/export', { token: C.token });
  const xb = exp.body;
  t.eq([xb.player.nickname, xb.results.length, xb.snapshots.length, xb.challenges.length, xb.reportsMade.length, xb.reportsAbout, xb.donations.length],
    ['Cat', 2, 1, 2, 2, 1, 1], 'the export holds the player, results, snapshots, challenges, reports made, a count of reports about them, the donation');
  const made = xb.reportsMade.find((r) => r.kind === 'result');
  t.eq(made, { ...made, target: posted.body.id, target_pid: B.id, reason: 'Cat reports Bob', resolved: 0 }, 'the reports they made in full (L12)');
  t.eq(xb.weekTotals.map((w) => [w.plays, w.runs, w.metres]), [[1, 1, 3]], 'and their weekly totals');
  t.ok(/given as a count/.test(xb.about), 'it says reports about them come as a count');
  t.eq(xb.donations[0].data.format, 'parallax-pooled', 'the donation as it was given');
  t.ok(xb.results.every((r) => r.detail && typeof r.detail === 'object') && /^[0-9a-f]{64}$/.test(xb.player.uid), 'details and the uid hash are in it');
  t.ok(xb.sessions.length >= 1 && xb.sessions.every((s) => Object.keys(s).join() === 'expires'), 'sessions appear only as expiry dates (no token hash)');
  t.ok(!JSON.stringify(xb).includes(C.token), 'never the token');
  // Cat and Bob on the stored most-improved copy: checked Dailies three and one weeks back (Cat) and two and one (Bob)
  const wk = mondayKey(today());
  const insDaily = db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, app, status, at) VALUES (?1, ?2, 'daily', ?3, '', ?4, 0, '{}', '{}', '1.4.0', 'ok', ?5)");
  let uid = 0;
  const dailies = (pid, weeksBack, scores) => scores.forEach((sc, i) => insDaily.run('u' + String(++uid).padStart(11, '0'), pid, keyAdd(keyAdd(wk, -7 * weeksBack), i), sc, Date.now() - weeksBack * 7 * DAYMS));
  dailies(C.id, 3, [5, 5, 5]); dailies(C.id, 1, [25, 25, 25]); dailies(B.id, 2, [10, 10, 10]); dailies(B.id, 1, [15, 15, 15]);
  await db.batch(D.rebuildStatements(db));
  db.raw.exec("DELETE FROM cache WHERE key = 'improved'");
  const impBefore = await go('GET', '/v1/boards/improved');
  t.eq([impBefore.body.top.map((e) => [e.nickname, e.rank]), impBefore.body.total], [[['Cat', 1], ['Bob', 2]], 2], 'Cat and Bob on the stored most-improved copy');
  sums('before the delete');
  const del = await go('DELETE', '/v1/me', { token: C.token });
  t.eq(del.body, { ok: true, deleted: true }, 'deleted');
  const storedImp = db.raw.prepare("SELECT data FROM cache WHERE key = 'improved'").get();
  const keptImp = JSON.parse(storedImp.data);
  t.eq([keptImp.top.map((e) => e.id), keptImp.total, storedImp.data.includes('Cat'), storedImp.data.includes(C.id)], [[B.id], 1, false, false],
    'the stored most-improved copy loses them at once: no id, nickname or Daily means, the total one less (N1)');
  t.eq((await go('GET', '/v1/boards/improved')).body.top.map((e) => [e.nickname, e.rank]), [['Bob', 1]], 'the board ranks the rest again');
  const lone = await freshDb();
  await lone.batch(D.deleteAllStatements(lone, C.id));
  t.ok(true, 'the deletion runs without a stored copy');
  lone.raw.prepare("INSERT INTO cache (key, data, at) VALUES ('improved', 'not json', 1)").run();
  await lone.batch(D.deleteAllStatements(lone, C.id));
  t.eq(lone.raw.prepare("SELECT data FROM cache WHERE key = 'improved'").get().data, 'not json', 'or with a broken one (left for the next rewrite)');
  const left = PLAYER_COLUMNS.map(([tb, col]) => [tb, col, db.raw.prepare('SELECT COUNT(*) AS n FROM ' + tb + ' WHERE ' + col + ' = ?1').get(C.id).n]).filter((x) => x[2]);
  t.eq(left, [], 'no row in any table names the player');
  sums('after the delete: its scores left the histograms and the week sums');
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
  const { nh } = await nonceAndHash('cors');
  const env2 = testEnv(db, { DEV: '0', DISCORD_AUTHORIZE_URL: 'http://127.0.0.1:9/authorize' });
  const st = await call(handle, env2, 'GET', '/v1/auth/discord/start?ret=' + encodeURIComponent('/Parallax/') + '&nh=' + nh, { origin: null });
  t.ok(st.headers.get('Location').startsWith('https://discord.com/oauth2/authorize?'), 'without DEV=1 the Discord addresses cannot be replaced');
  t.eq((await call(handle, testEnv(db, { ID_HASH_KEY: '' }), 'POST', '/v1/auth/dev', { body: { name: 'z' } })).body.error, 'not-configured', 'no sign-in without ID_HASH_KEY');

  t.section('D1 calls per request');
  t.ok(db.most.n <= 45, 'every request makes at most 45 D1 queries, each statement of a batch counted (the free plan allows 50): the most was ' + db.most.n + ' (' + db.most.path + ')');
}
