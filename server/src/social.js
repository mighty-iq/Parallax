/* Parallax Online: profiles, online challenges, reports and the admin's hide. */
import { APP_URL, TTL } from './config.js';
import { fail, json, readJson } from './http.js';
import { randomId, ID_RE } from './crypto.js';
import { requirePlayer, sessionOf } from './auth.js';
import { spend } from './limits.js';
import { challengeSpec, challengeResult, reportBody, hideBody } from './validate.js';
import { withRanks, sortHist } from './rank.js';
import { parseJson } from './results.js';
import * as D from './db.js';

function needId(id) { if (!ID_RE.test(id)) fail(404, 'not-found', 'Not found.'); }

/* ---------- profiles ---------- */

// GET /v1/players/:id → { id, nickname, public, snapshot?, daily?, climbBest? }
export async function player(request, env, id) {
  needId(id);
  const p = await D.playerById(env.DB, id);
  if (!p || p.hidden || !p.nickname) fail(404, 'not-found', 'No such player.');
  const out = { id: p.id, nickname: p.nickname, public: !!p.public_profile };
  if (!p.public_profile) return json(out);
  const snap = await D.latestSnapshot(env.DB, p.id);
  out.snapshot = snap ? { day: snap.day, data: parseJson(snap.data, {}) } : null;
  out.daily = (await D.recentDaily(env.DB, p.id, 14)).map((r) => ({ key: r.key, rid: r.rid, score: r.score, extra: parseJson(r.extra, {}) }));
  out.climbBest = await D.climbBest(env.DB, p.id);
  return json(out);
}

/* ---------- challenges ---------- */

function appUrl(env) { return typeof env.APP_URL === 'string' && /^https?:\/\//.test(env.APP_URL) ? env.APP_URL : APP_URL; }

// POST /v1/challenges { spec } → 201 { id, url, expires }
export async function createChallenge(request, env) {
  const p = await requirePlayer(request, env);
  const body = await readJson(request);
  const v = challengeSpec(body && body.spec);
  if (!v.ok) fail(400, v.code, v.message);
  if (!p.nickname) fail(403, 'nickname-needed', 'Pick a nickname first.');
  if (p.hidden) fail(403, 'account-hidden', 'Your account is hidden after a report.');
  const now = Date.now();
  await spend(env, p, 'challenges', now);
  const c = { id: randomId(), pid: p.id, spec: v.value, at: now, expires: now + TTL.challenge };
  await D.insertChallenge(env.DB, c).run();
  return json({ id: c.id, url: appUrl(env) + '#/c/' + c.id, expires: c.expires }, 201);
}

async function openChallenge(env, id) {
  needId(id);
  const c = await D.challengeById(env.DB, id);
  if (!c) fail(404, 'not-found', 'No such challenge.');
  return c;
}

// GET /v1/challenges/:id → { id, spec, by, created, expires, open, results, me }
export async function getChallenge(request, env, id) {
  const c = await openChallenge(env, id);
  const now = Date.now();
  if (c.expires < now) fail(410, 'expired', 'This challenge has ended.');
  const me = await sessionOf(request, env);
  const rows = await D.challengeResults(env.DB, c.id, 50);
  const hist = sortHist(rows.reduce((h, r) => { const x = h.find((y) => y.score === r.score); if (x) x.n += 1; else h.push({ score: r.score, misses: 0, n: 1 }); return h; }, []));
  const results = withRanks(rows, hist).map((r) => ({ rank: r.rank, id: r.id, rid: r.rid, nickname: r.nickname, score: r.score, extra: parseJson(r.extra, {}) }));
  return json({
    id: c.id, spec: parseJson(c.spec), by: c.p_hidden || !c.nickname ? null : { id: c.pid, nickname: c.nickname },
    created: c.created, expires: c.expires, results, me: me ? (results.find((r) => r.id === me.id) || null) : null,
  });
}

// POST /v1/challenges/:id/results { score, detail } → 201 { id, results }
export async function postChallengeResult(request, env, id) {
  const p = await requirePlayer(request, env);
  const body = await readJson(request);
  const c = await openChallenge(env, id);
  const now = Date.now();
  if (c.expires < now) fail(410, 'expired', 'This challenge has ended.');
  const spec = parseJson(c.spec);
  const v = challengeResult(body, spec);
  if (!v.ok) fail(400, v.code, v.message);
  if (!p.nickname) fail(403, 'nickname-needed', 'Pick a nickname before posting results.');
  if (p.hidden) fail(403, 'account-hidden', 'Your account is hidden after a report.');
  await spend(env, p, 'results', now);
  const r = { id: randomId(), pid: p.id, kind: 'challenge', key: c.id, attempt: '', score: v.value.score, misses: 0,
    extra: { n: spec.n }, detail: v.value.detail, app: v.value.app, at: now };
  try { await D.insertResult(env.DB, r).run(); } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message))) fail(409, 'already-posted', 'Your result for this challenge is posted already.');
    throw e;
  }
  return getChallenge(request, env, id).then(async (res) => json({ id: r.id, ...(await res.json()) }, 201));
}

/* ---------- reports and the admin ---------- */

// POST /v1/reports { kind: 'player' | 'result', id, reason } → { ok } (a second report of the same thing by the same
// player changes nothing)
export async function report(request, env) {
  const p = await requirePlayer(request, env);
  const v = reportBody(await readJson(request));
  if (!v.ok) fail(400, v.code, v.message);
  const r = v.value, db = env.DB;
  let targetPid = null;
  if (r.kind === 'player') {
    const t = await D.playerById(db, r.id);
    if (!t || !t.nickname) fail(404, 'not-found', 'No such player.');
    targetPid = t.id;
  } else {
    const t = await D.resultById(db, r.id);
    if (!t) fail(404, 'not-found', 'No such result.');
    targetPid = t.pid;
  }
  if (targetPid === p.id) fail(400, 'self', 'You cannot report yourself.');
  await spend(env, p, 'reports');
  await D.insertReport(db, { id: randomId(), by: p.id, kind: r.kind, target: r.id, targetPid, reason: r.reason, at: Date.now() }).run();
  return json({ ok: true }, 201);
}

async function requireAdmin(request, env) {
  const p = await requirePlayer(request, env);
  if (!p.admin) fail(403, 'admin-only', 'Only an admin can do this.');
  return p;
}

// GET /v1/admin/reports → { reports: [{ kind, target, n, first, last, reasons, about }] }
export async function adminReports(request, env) {
  await requireAdmin(request, env);
  const db = env.DB, list = await D.openReports(db, 100), out = [];
  for (const g of list) {
    let about = null;
    if (g.kind === 'player') {
      const t = await D.playerById(db, g.target);
      if (t) about = { id: t.id, nickname: t.nickname, hidden: !!t.hidden };
    } else {
      const t = await D.resultById(db, g.target);
      if (t) {
        const owner = await D.playerById(db, t.pid);
        about = { id: t.id, kind: t.kind, key: t.key, attempt: t.attempt, score: t.score, misses: t.misses, status: t.status, reason: t.reason,
          hidden: !!t.hidden, player: owner ? { id: owner.id, nickname: owner.nickname, hidden: !!owner.hidden } : null };
      }
    }
    out.push({ kind: g.kind, target: g.target, n: g.n, first: g.first, last: g.last, reasons: String(g.reasons || '').split(' | ').slice(0, 10), about });
  }
  return json({ reports: out });
}

// POST /v1/admin/hide { kind, id, hidden } → { ok }: hides or shows a nickname (all its results and profile) or one result,
// and closes the reports about it.
export async function adminHide(request, env) {
  await requireAdmin(request, env);
  const v = hideBody(await readJson(request));
  if (!v.ok) fail(400, v.code, v.message);
  const { kind, id, hidden } = v.value, db = env.DB;
  if (kind === 'player') {
    if (!(await D.playerById(db, id))) fail(404, 'not-found', 'No such player.');
    await db.batch([D.setHiddenPlayer(db, id, hidden), ...D.refreshEntries(db, id), D.resolveReports(db, kind, id), D.dropCache(db)]);
  } else {
    const r = await D.resultById(db, id);
    if (!r) fail(404, 'not-found', 'No such result.');
    const refresh = r.kind === 'challenge' ? [] : D.refreshEntries(db, r.pid, r.kind, r.key);
    await db.batch([D.setHiddenResult(db, id, hidden), ...refresh, D.resolveReports(db, kind, id)]);
  }
  return json({ ok: true, kind, id, hidden });
}
