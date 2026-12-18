/* Parallax Online: the signed-in player's own account: settings, export, delete, snapshots, donations. */
import { BODY, VERSION, LIMITS } from './config.js';
import { fail, json, readJson, readBody } from './http.js';
import { requirePlayer, publicPlayer } from './auth.js';
import { spend } from './limits.js';
import { mePatch, snapshot as checkSnapshot, meanLevel, utcDay, mondayOf, isPlain, parseBounds, dayNum, keyOf } from './validate.js';
import { parseJson } from './results.js';
import * as D from './db.js';
import { dropEdge } from './cache.js';

// The Worker's BOUNDS variable (what a snapshot can hold, from the app's engine: tools/deploy-server.mjs), parsed once.
let boundsMemo = { text: undefined, value: null };
export function boundsOf(env) {
  const text = env && typeof env.BOUNDS === 'string' ? env.BOUNDS : '';
  if (boundsMemo.text !== text) boundsMemo = { text, value: parseBounds(text) };
  return boundsMemo.value;
}

// GET /v1/me → { player }
export async function get(request, env) {
  const p = await requirePlayer(request, env);
  return json({ player: publicPlayer(p, true) });
}

// PATCH /v1/me { nickname?, publicProfile?, postResults?, donate? } → { player }. At most LIMITS.patch a day, and a
// nickname changes at most once a day after the first pick (RV-online-1.4 M1, L2); a refused rename is not counted.
export async function patch(request, env) {
  const p = await requirePlayer(request, env);
  const v = mePatch(await readJson(request));
  if (!v.ok) fail(400, v.code, v.message);
  const f = v.value, db = env.DB, now = Date.now(), day = utcDay(now);
  await spend(env, p, 'patch', now);
  const renaming = !!(f.nickname && p.nickname && f.nickname.nickname !== p.nickname);
  if (renaming && (await D.counted(db, p.id, day, 'rename')) >= LIMITS.rename) {
    fail(429, 'limit', 'A nickname can change once a day. Try again after midnight UTC.', { limit: LIMITS.rename });
  }
  const stmts = [D.patchPlayer(db, p.id, f)];
  if (renaming) stmts.push(D.bumpStmt(db, p.id, day, 'rename'));
  // a private profile keeps no snapshots; a player who stops donating keeps no donation
  if (f.publicProfile === false) stmts.push(D.deleteSnapshots(db, p.id));
  if (f.donate === false) stmts.push(D.deleteDonations(db, p.id));
  // boards and the weeks' sums follow "post my results" at once; a new nickname shows on boards at once
  if (f.postResults !== undefined && f.postResults !== !!p.post_results) stmts.push(...D.refreshEntries(db, p.id), ...D.tallyStatements(db, p.id, null));
  else if (f.nickname) stmts.push(D.dropBoardCaches(db));
  try { await db.batch(stmts); } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message)) && f.nickname) fail(409, 'nickname-taken', 'That nickname is taken. Pick another.');
    throw e;
  }
  return json({ player: publicPlayer(await D.playerById(db, p.id), true) });
}

// DELETE /v1/me → { ok, deleted }: every row about the player in one transaction (db.deleteAllStatements: out of the histograms, the week
// sums and the stored most-improved copy first, the boards' stored public parts dropped), then this data centre's edge
// copies of what showed them (RV-online-1.4 N1): most improved, this week's and last week's community goal and the
// boards they are on from the last eight days (at most ten; older boards are rarely read). The answer waits for those
// drops, so "deleted" holds here at once; copies in other data centres live out their 60 s (cache.js).
export async function remove(request, env) {
  const p = await requirePlayer(request, env);
  const today = utcDay(Date.now()), week = mondayOf(today);
  const boards = await D.recentBoards(env.DB, p.id, keyOf(dayNum(today) - 8));
  await env.DB.batch(D.deleteAllStatements(env.DB, p.id));
  await dropEdge(new URL(request.url).origin, ['/v1/boards/improved', '/v1/community/' + week, '/v1/community/' + keyOf(dayNum(week) - 7),
    ...boards.map((b) => '/v1/boards/' + b.kind + '/' + b.key)]);
  return json({ ok: true, deleted: true });
}

// GET /v1/me/export → everything stored about the player (session tokens appear only as their expiry dates; reports
// other players made about them as a count: those are the reporters' words).
export async function exportMine(request, env) {
  const p = await requirePlayer(request, env);
  const all = await D.exportAll(env.DB, p.id);
  for (const r of all.results) { r.extra = parseJson(r.extra, {}); r.detail = parseJson(r.detail, null); }
  for (const s of all.snapshots) s.data = parseJson(s.data, {});
  for (const c of all.challenges) c.spec = parseJson(c.spec, null);
  for (const d of all.donations) { const x = parseJson(d.data, null); d.data = x && x.data !== undefined ? x.data : x; } // stored as { data } (donate)
  return json({
    about: 'Everything Parallax Online stores about this account. Times are milliseconds since 1970 (UTC). ' +
      'uid is a keyed hash of your Discord account number; the number itself is not stored. Reports other players made about you are given as a count.',
    server: VERSION, exported: new Date().toISOString(), ...all,
  });
}

// POST /v1/me/snapshot { data } → 201 { day, data, clamped } (one a day, only while the profile is public). The stats
// are the player's own report, bounded to what the app can produce (validate.snapshot; RV-online-1.4 M4). A count past
// its bound is stored at the bound, never refused (N2): `clamped` lists each one as { field, sent, shown, why }, why
// 'growth' (faster than the first kept snapshot allows: it catches up as days pass) or 'limit' (more than the app can
// produce since the Daily or the goal began); [] when nothing was clamped. `data` is what the profile shows.
export async function postSnapshot(request, env) {
  const p = await requirePlayer(request, env);
  const body = await readJson(request);
  if (!p.nickname) fail(403, 'nickname-needed', 'Pick a nickname first.');
  if (!p.public_profile) fail(403, 'profile-private', 'Switch your public profile on to show your stats.');
  const now = Date.now(), day = utcDay(now), first = await D.earliestSnapshot(env.DB, p.id);
  const v = checkSnapshot(body && body.data, boundsOf(env), { now, earliest: first ? { day: first.day, data: parseJson(first.data, {}) } : null });
  if (!v.ok) fail(400, v.code, v.message);
  if (JSON.stringify(v.value).length > 16 * 1024) fail(413, 'too-large', 'The snapshot is too large.');
  await spend(env, p, 'snapshot', now);
  await D.upsertSnapshot(env.DB, p.id, day, v.value, meanLevel(v.value)).run();
  return json({ day, data: v.value, clamped: v.clamped }, 201);
}

// POST /v1/me/donate { data } → { week, size } (phase 2: the community export, opt-in; one a week, the latest one kept).
// The free plan gives a request 10 ms of CPU: a body without device facts or a nickname is stored as it came (one
// JSON.parse, no stringify), which keeps a 1 MB export near 6 ms.
export async function donate(request, env) {
  const p = await requirePlayer(request, env);
  const { data: body, text: raw } = await readBody(request, BODY.donate);
  if (!p.donate) fail(403, 'donate-off', 'Switch on "Share my training data" first.');
  const data = body && body.data;
  if (!isPlain(data) || typeof data.format !== 'string' || !/^parallax-pooled/i.test(data.format) || Object.keys(body).length !== 1) {
    fail(400, 'donate-format', 'Send the community export (Lab → community export) as data.');
  }
  // device facts (a browser string, a language, a time zone) and the nickname never reach the server's tables
  let text = raw;
  if ('device' in data || 'nickname' in data) {
    const { device, nickname, ...clean } = data;
    text = JSON.stringify({ data: clean });
  }
  const now = Date.now(), week = mondayOf(utcDay(now));
  await spend(env, p, 'donate', now);
  const prev = await D.donationOf(env.DB, p.id);
  if (prev && prev.week === week) fail(429, 'limit', 'One data donation a week: this week\'s is in. Thank you!', { limit: 1 });
  await D.upsertDonation(env.DB, p.id, week, text, now).run();
  return json({ week, size: text.length }, 201);
}
