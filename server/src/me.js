/* Parallax Online: the signed-in player's own account: settings, export, delete, snapshots, donations. */
import { BODY, VERSION } from './config.js';
import { fail, json, readJson, readBody } from './http.js';
import { requirePlayer, publicPlayer } from './auth.js';
import { spend } from './limits.js';
import { mePatch, snapshot as checkSnapshot, meanLevel, utcDay, mondayOf, isPlain } from './validate.js';
import { parseJson } from './results.js';
import * as D from './db.js';

// GET /v1/me → { player }
export async function get(request, env) {
  const p = await requirePlayer(request, env);
  return json({ player: publicPlayer(p, true) });
}

// PATCH /v1/me { nickname?, publicProfile?, postResults?, donate? } → { player }
export async function patch(request, env) {
  const p = await requirePlayer(request, env);
  const v = mePatch(await readJson(request));
  if (!v.ok) fail(400, v.code, v.message);
  const f = v.value, db = env.DB;
  const stmts = [D.patchPlayer(db, p.id, f)];
  // a private profile keeps no snapshots; a player who stops donating keeps no donation
  if (f.publicProfile === false) stmts.push(D.deleteSnapshots(db, p.id));
  if (f.donate === false) stmts.push(D.deleteDonations(db, p.id));
  // boards follow the switches at once; a cached board may show the old nickname or profile
  stmts.push(...D.refreshEntries(db, p.id), D.dropCache(db));
  try { await db.batch(stmts); } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message)) && f.nickname) fail(409, 'nickname-taken', 'That nickname is taken. Pick another.');
    throw e;
  }
  return json({ player: publicPlayer(await D.playerById(db, p.id), true) });
}

// DELETE /v1/me → everything stored about the player is deleted, in one transaction.
export async function remove(request, env) {
  const p = await requirePlayer(request, env);
  await env.DB.batch(D.deleteAllStatements(env.DB, p.id));
  return json({ ok: true, deleted: true });
}

// GET /v1/me/export → everything stored about the player (session tokens appear only as their expiry dates).
export async function exportMine(request, env) {
  const p = await requirePlayer(request, env);
  const all = await D.exportAll(env.DB, p.id);
  for (const r of all.results) { r.extra = parseJson(r.extra, {}); r.detail = parseJson(r.detail, null); }
  for (const s of all.snapshots) s.data = parseJson(s.data, {});
  for (const c of all.challenges) c.spec = parseJson(c.spec, null);
  for (const d of all.donations) { const x = parseJson(d.data, null); d.data = x && x.data !== undefined ? x.data : x; } // stored as { data } (donate)
  return json({
    about: 'Everything Parallax Online stores about this account. Times are milliseconds since 1970 (UTC). ' +
      'uid is a keyed hash of your Discord account number; the number itself is not stored.',
    server: VERSION, exported: new Date().toISOString(), ...all,
  });
}

// POST /v1/me/snapshot { data } → { day, data } (one a day, only while the profile is public)
export async function postSnapshot(request, env) {
  const p = await requirePlayer(request, env);
  const body = await readJson(request);
  const v = checkSnapshot(body && body.data);
  if (!v.ok) fail(400, v.code, v.message);
  if (!p.nickname) fail(403, 'nickname-needed', 'Pick a nickname first.');
  if (!p.public_profile) fail(403, 'profile-private', 'Switch your public profile on to show your stats.');
  const now = Date.now(), day = utcDay(now);
  if (JSON.stringify(v.value).length > 16 * 1024) fail(413, 'too-large', 'The snapshot is too large.');
  await spend(env, p, 'snapshot', now);
  await env.DB.batch([D.upsertSnapshot(env.DB, p.id, day, v.value, meanLevel(v.value)), D.dropCache(env.DB)]);
  return json({ day, data: v.value }, 201);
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
