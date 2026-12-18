/* Parallax Online: profiles, online challenges, reports and the admin's hide. */
import { TTL } from './config.js';
import { fail, json, readJson, appBase } from './http.js';
import { randomId, ID_RE } from './crypto.js';
import { requirePlayer, sessionOf } from './auth.js';
import { spend } from './limits.js';
import { challengeSpec, challengeResult, reportBody, hideBody, mondayOf, dayNum, keyOf } from './validate.js';
import { withRanks, sortHist } from './rank.js';
import { parseJson, whyHidden } from './results.js';
import { dropEdge } from './cache.js';
import * as D from './db.js';

function needId(id) { if (!ID_RE.test(id)) fail(404, 'not-found', 'Not found.'); }

/* ---------- profiles ---------- */

// GET /v1/players/:id → { id, nickname, public, snapshot?, daily?, climbBest? }. The snapshot's stats are the player's
// own report (selfReported: true; RV-online-1.4 M4); the Daily results and the Climb best come from posted results
// (checked: re-scored by the verify job).
export async function player(request, env, id) {
  needId(id);
  const p = await D.playerById(env.DB, id);
  if (!p || p.hidden || !p.nickname) fail(404, 'not-found', 'No such player.');
  const out = { id: p.id, nickname: p.nickname, public: !!p.public_profile };
  if (!p.public_profile) return json(out);
  const snap = await D.latestSnapshot(env.DB, p.id);
  out.snapshot = snap ? { day: snap.day, data: parseJson(snap.data, {}), selfReported: true } : null;
  out.daily = (await D.recentDaily(env.DB, p.id, 14)).map((r) => ({ key: r.key, rid: r.rid, score: r.score, extra: parseJson(r.extra, {}), checked: r.status === 'ok' }));
  const cb = await D.climbBest(env.DB, p.id);
  out.climbBest = cb ? { rid: cb.rid, week: cb.week, height: cb.height, misses: cb.misses, checked: cb.status === 'ok' } : null;
  return json(out);
}

/* ---------- challenges ---------- */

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
  return json({ id: c.id, url: appBase(env) + '#/c/' + c.id, expires: c.expires }, 201);
}

async function openChallenge(env, id) {
  needId(id);
  const c = await D.challengeById(env.DB, id);
  if (!c) fail(404, 'not-found', 'No such challenge.');
  return c;
}

// The page's view: { id, spec, by, created, expires, open, results, me }. results: visible ones only (never flagged,
// old-version or hidden, never a player's whose posting is off: RV-online-1.4 M2, M5); me: the caller's own result
// whatever its state ({ …, shown: false, status } when it is not listed).
async function challengeView(env, c, me, now) {
  const rows = await D.challengeResults(env.DB, c.id, 50);
  const hist = sortHist(rows.reduce((h, r) => { const x = h.find((y) => y.score === r.score); if (x) x.n += 1; else h.push({ score: r.score, misses: 0, n: 1 }); return h; }, []));
  const results = withRanks(rows, hist).map((r) => ({ rank: r.rank, id: r.id, rid: r.rid, nickname: r.nickname, score: r.score, extra: parseJson(r.extra, {}), checked: r.status === 'ok' }));
  let mine = null;
  if (me) {
    const listed = results.find((r) => r.id === me.id);
    if (listed) mine = { ...listed, shown: true };
    else {
      const own = await D.myChallengeResult(env.DB, c.id, me.id);
      if (own) mine = { rank: null, id: me.id, rid: own.id, nickname: me.nickname, score: own.score, extra: parseJson(own.extra, {}), checked: own.status === 'ok', shown: false, status: whyHidden(own, me) };
    }
  }
  return {
    id: c.id, spec: parseJson(c.spec), by: c.p_hidden || !c.nickname ? null : { id: c.pid, nickname: c.nickname },
    created: c.created, expires: c.expires, open: c.expires >= now, results, me: mine,
  };
}

// GET /v1/challenges/:id. A challenge that has ended still shows its results (open: false) until it is deleted, 30 days
// later; only new results are refused (410).
export async function getChallenge(request, env, id) {
  const c = await openChallenge(env, id);
  return json(await challengeView(env, c, await sessionOf(request, env), Date.now()));
}

// POST /v1/challenges/:id/results { score, detail, appVersion? } → 201 { …the page's view, id: the result's id,
// challenge: the challenge's id }. "Post my results" off covers challenge results too (403 posting-off; M5).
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
  if (!p.post_results) fail(403, 'posting-off', 'Posting results is switched off in your settings.');
  if (p.hidden) fail(403, 'account-hidden', 'Your account is hidden after a report.');
  await spend(env, p, 'results', now);
  const r = { id: randomId(), pid: p.id, kind: 'challenge', key: c.id, attempt: '', score: v.value.score, misses: 0,
    extra: { n: spec.n }, detail: v.value.detail, app: v.value.app, at: now };
  try { await D.insertResult(env.DB, r).run(); } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message))) fail(409, 'already-posted', 'Your result for this challenge is posted already.');
    throw e;
  }
  return json({ ...(await challengeView(env, c, p, now)), id: r.id, challenge: c.id }, 201);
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

// GET /v1/admin/reports?page=<n> → { reports: [{ kind, target, n, first, last, reasons, about }], page, next }: 50 groups
// a page, the most reported first (RV-online-1.4 L10: a page further on shows the rest; next is null on the last page).
export const REPORTS_PAGE = 50;
export async function adminReports(request, env, url) {
  await requireAdmin(request, env);
  const raw = url ? url.searchParams.get('page') : null, page = /^[1-9]\d{0,4}$/.test(raw || '') ? Number(raw) : 1;
  const got = await D.openReports(env.DB, REPORTS_PAGE + 1, (page - 1) * REPORTS_PAGE);
  const out = got.slice(0, REPORTS_PAGE).map((g) => {
    let about = null;
    if (g.kind === 'player' && g.p_id) about = { id: g.p_id, nickname: g.p_nickname, hidden: !!g.p_hidden };
    if (g.kind === 'result' && g.r_id) {
      about = { id: g.r_id, kind: g.r_kind, key: g.r_key, attempt: g.r_attempt, score: g.r_score, misses: g.r_misses, status: g.r_status,
        reason: g.r_reason, hidden: !!g.r_hidden, player: g.o_id ? { id: g.o_id, nickname: g.o_nickname, hidden: !!g.o_hidden } : null };
    }
    return { kind: g.kind, target: g.target, n: g.n, first: g.first, last: g.last, reasons: String(g.reasons || '').split(' | ').slice(0, 10), about };
  });
  return json({ reports: out, page, next: got.length > REPORTS_PAGE ? page + 1 : null });
}

// POST /v1/admin/hide { kind, id, hidden } → { ok }: hides or shows a nickname (all its results and profile) or one result,
// and closes the reports about it. Boards, their histograms and the weeks' sums follow at once.
export async function adminHide(request, env, ctx) {
  await requireAdmin(request, env);
  const v = hideBody(await readJson(request));
  if (!v.ok) fail(400, v.code, v.message);
  const { kind, id, hidden } = v.value, db = env.DB;
  if (kind === 'player') {
    if (!(await D.playerById(db, id))) fail(404, 'not-found', 'No such player.');
    await db.batch([D.setHiddenPlayer(db, id, hidden), ...D.refreshEntries(db, id), ...D.tallyStatements(db, id, null), D.resolveReports(db, kind, id)]);
  } else {
    const r = await D.resultById(db, id);
    if (!r) fail(404, 'not-found', 'No such result.');
    const week = r.kind === 'challenge' ? null : mondayOf(r.key);
    const follow = week ? [...D.refreshEntries(db, r.pid, r.kind, r.key), ...D.tallyStatements(db, r.pid, week, keyOf(dayNum(week) + 6))] : [];
    await db.batch([D.setHiddenResult(db, id, hidden), ...follow, D.resolveReports(db, kind, id)]);
    if (week) await dropEdge(new URL(request.url).origin, ['/v1/boards/' + r.kind + '/' + r.key], ctx);
  }
  return json({ ok: true, kind, id, hidden });
}
