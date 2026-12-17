/* Parallax Online: posting Daily and Climb results, the boards, the most-improved board and the community goal. */
import { BOARD, GAME, TTL } from './config.js';
import { fail, json, readJson } from './http.js';
import { randomId } from './crypto.js';
import { requirePlayer, sessionOf } from './auth.js';
import { spend } from './limits.js';
import { resultBody, isDayKey, mondayOf, dayNum, keyOf, utcDay } from './validate.js';
import { sortHist, totalOf, rankOf, withRanks, nearWindow, improvedBoard, community } from './rank.js';
import { parseEpochs, dailyEpochState } from './epochs.js';
import * as D from './db.js';

export function parseJson(s, fallback = null) { try { return JSON.parse(s); } catch (e) { return fallback; } }
const entry = (r) => ({ rank: r.rank, id: r.id, rid: r.rid, nickname: r.nickname, score: r.score, extra: parseJson(r.extra, {}) });

// Why the player's own result is not on the board (their best one first).
function whyHidden(res, player) {
  if (player.hidden) return 'account-hidden';
  if (!player.post_results) return 'posting-off';
  if (res.hidden) return 'hidden';
  if (res.status === 'old-version') return 'old-version';
  if (res.status === 'flagged') return 'flagged';
  return 'not-shown';
}

// The Worker's DAILY_EPOCHS, parsed once per value (tools/deploy-server.mjs writes it from the app's engine).
let epochMemo = { text: null, list: [] };
function epochsOf(env) {
  const text = String((env && env.DAILY_EPOCHS) || '');
  if (epochMemo.text !== text) epochMemo = { text, list: parseEpochs(text) };
  return epochMemo.list;
}

// { kind, key, total, scores, top, near, me }: scores is the board's histogram (no names), so the app can say
// what a score not posted yet would rank; near and me only for a signed-in player.
export async function boardView(env, kind, key, player) {
  const db = env.DB;
  const hist = sortHist(await D.histogram(db, kind, key));
  const total = totalOf(hist);
  const top = withRanks(await D.boardRows(db, kind, key, BOARD.top, 0), hist).map(entry);
  const out = { kind, key, total, scores: hist, top };
  if (!player) return out;
  out.near = [];
  out.me = null;
  const mine = await D.myEntry(db, kind, key, player.id);
  if (mine) {
    const rk = rankOf(hist, mine.score, mine.misses);
    const pos = rk.better + await D.tiesBefore(db, kind, key, mine.score, mine.misses, player.id);
    const w = nearWindow(pos, total);
    if (w) out.near = withRanks(await D.boardRows(db, kind, key, w.limit, w.offset), hist).map(entry);
    out.me = { shown: true, rank: rk.rank, shared: rk.same > 1, score: mine.score, misses: mine.misses };
  } else {
    const rs = await D.myResults(db, kind, key, player.id);
    if (rs.length) out.me = { shown: false, status: whyHidden(rs[0], player), score: rs[0].score, misses: rs[0].misses };
  }
  return out;
}

// POST /v1/results { kind, key, score, detail, appVersion } → 201 { id, rank, of, board }
export async function post(request, env) {
  const p = await requirePlayer(request, env);
  const body = await readJson(request);
  const now = Date.now();
  const v = resultBody(body, now);
  if (!v.ok) fail(400, v.code, v.message);
  if (!p.nickname) fail(403, 'nickname-needed', 'Pick a nickname before posting results.');
  if (!p.post_results) fail(403, 'posting-off', 'Posting results is switched off in your settings.');
  if (p.hidden) fail(403, 'account-hidden', 'Your account is hidden after a report, so results are not posted.');
  // a Daily dealt under an older epoch than its date's: the app has not updated (ONLINE.md "Changes", 2026-12-17)
  if (v.value.kind === 'daily' && dailyEpochState(epochsOf(env), v.value.key, v.value.detail.ep) === 'old') {
    fail(409, 'old-version', 'This Daily was played on an older version of Parallax, so it cannot join the board. Reload Parallax to update it.');
  }
  await spend(env, p, 'results', now);
  let id = null;
  for (let i = 0; i < 2 && !id; i++) {
    const r = { id: randomId(), pid: p.id, ...v.value, at: now };
    try {
      await env.DB.batch([D.insertResult(env.DB, r), ...D.refreshEntries(env.DB, p.id, r.kind, r.key)]);
      id = r.id;
    } catch (e) {
      const m = String(e && e.message);
      if (/UNIQUE/i.test(m) && /results\.pid|results\.kind|pid, kind/i.test(m)) {
        fail(409, 'already-posted', r.kind === 'daily' ? 'This Daily is posted already: only the first scored attempt counts.' : 'This Climb attempt is posted already.');
      }
      if (!/UNIQUE/i.test(m)) throw e; // else a random id collided: once more with another
    }
  }
  if (!id) fail(500, 'server', 'The result could not be saved. Try again.');
  const board = await boardView(env, v.value.kind, v.value.key, p);
  return json({ id, rank: board.me && board.me.shown ? board.me.rank : null, of: board.total, board }, 201);
}

// GET /v1/boards/daily/:key, GET /v1/boards/climb/:week
export async function board(request, env, kind, key) {
  if (!isDayKey(key) || (kind === 'climb' && mondayOf(key) !== key)) fail(400, 'key', kind === 'climb' ? 'A Climb week is named by its Monday (YYYY-MM-DD).' : 'A Daily is named by its date (YYYY-MM-DD).');
  const p = await sessionOf(request, env);
  return json(await boardView(env, kind, key, p));
}

// GET /v1/boards/improved (computed at most once an hour; the cache is dropped when a profile changes)
export async function improved(request, env) {
  const now = Date.now(), db = env.DB;
  const c = await D.readCache(db, 'improved');
  if (c && now - c.at < TTL.improvedCache) return json(parseJson(c.data));
  const since = keyOf(dayNum(utcDay(now)) - (BOARD.improvedWindowDays - 1));
  const rows = await D.improvedPairs(db, since), by = new Map();
  for (const r of rows) {
    const x = by.get(r.pid) || { id: r.pid, nickname: r.nickname, first: null, last: null };
    const s = { day: r.day, data: parseJson(r.data, {}) };
    if (!x.first || s.day < x.first.day) x.first = s;
    if (!x.last || s.day > x.last.day) x.last = s;
    by.set(r.pid, x);
  }
  const b = improvedBoard([...by.values()]);
  const out = { since, windowDays: BOARD.improvedWindowDays, minGapDays: BOARD.improvedMinGapDays, total: b.total, top: b.top, at: new Date(now).toISOString() };
  await D.writeCache(db, 'improved', JSON.stringify(out), now).run();
  return json(out);
}

// GET /v1/community/:week → { week, climbMetres, dailyPlays, players, goal, last }
export async function communityWeek(request, env, week) {
  if (!isDayKey(week) || mondayOf(week) !== week) fail(400, 'key', 'A week is named by its Monday (YYYY-MM-DD).');
  const n = dayNum(week), db = env.DB;
  const conv = (s) => ({ climbMetres: s.rungs * GAME.metresPerRung, dailyPlays: s.dailyPlays, players: s.players });
  const cur = conv(await D.weekSums(db, week, keyOf(n + 6)));
  const last = conv(await D.weekSums(db, keyOf(n - 7), keyOf(n - 1)));
  return json(community(week, cur, last));
}
