/* Parallax Online: posting Daily and Climb results, the boards, the most-improved board and the community goal.
   Reads stay small (RV-online-1.4 M1; db.js): a board's public part (total, histogram, top 3) comes from the kept
   histogram and D1's 60-second copy whoever asks, and only a signed-in player's own part (`me` and the neighbourhood)
   is read per request, by keyset queries; the community goal reads one row per week; most improved one stored copy. */
import { BOARD, GAME, TTL, IMPROVED_RULE } from './config.js';
import { fail, json, readJson } from './http.js';
import { randomId } from './crypto.js';
import { requirePlayer, sessionOf } from './auth.js';
import { spend } from './limits.js';
import { resultBody, isDayKey, mondayOf, dayNum, keyOf, utcDay } from './validate.js';
import { sortHist, totalOf, rankOf, withRanks, cmp, improvedView, reRank, community } from './rank.js';
import { parseEpochs, dailyEpochState } from './epochs.js';
import { throughCache, dropEdge } from './cache.js';
import * as D from './db.js';

export function parseJson(s, fallback = null) { try { return JSON.parse(s); } catch (e) { return fallback; } }
// A board row as the app gets it; checked: the verify job has re-scored it (unchecked rows show at once).
export const entry = (r) => ({ rank: r.rank, id: r.id, rid: r.rid, nickname: r.nickname, score: r.score, extra: parseJson(r.extra, {}), checked: r.status === 'ok' });

// Why the player's own result is not on the board or the challenge page (their best one first).
export function whyHidden(res, player) {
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

// A board's public part { kind, key, total, scores, top }: scores is the histogram (no names), so the app can say what
// a score not posted yet would rank. From D1's copy while it is under 60 s old (a change drops it), unless fresh.
export async function publicBoard(env, kind, key, now, fresh) {
  const db = env.DB, ck = D.boardCacheKey(kind, key);
  if (!fresh) {
    const c = await D.readCache(db, ck);
    if (c && c.at <= now && now - c.at < TTL.board) {
      const v = parseJson(c.data);
      if (v && v.kind === kind && v.key === key) return v;
    }
  }
  const hist = sortHist(await D.histRows(db, kind, key));
  const top = withRanks(await D.boardRows(db, kind, key, BOARD.top), hist).map(entry);
  const out = { kind, key, total: totalOf(hist), scores: hist, top };
  await D.writeCache(db, ck, JSON.stringify(out), now).run();
  return out;
}

// A signed-in player's own part { near, me }: two above and two below in board order (equal scores by player id), read
// by keyset queries, never by position.
const order = (a, b) => cmp(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
async function ownPart(env, kind, key, player, pub) {
  const db = env.DB;
  const mine = (await D.boardRowsOf(db, kind, key, player.id))[0];
  if (!mine) {
    const rs = await D.myResults(db, kind, key, player.id);
    return { near: [], me: rs.length ? { shown: false, status: whyHidden(rs[0], player), score: rs[0].score, misses: rs[0].misses } : null };
  }
  const n = Math.max(BOARD.above, BOARD.below);
  const [up, down] = await Promise.all([D.before(db, kind, key, mine.score, mine.misses, player.id, n), D.after(db, kind, key, mine.score, mine.misses, player.id, n)]);
  const near = up.sort(order).slice(-BOARD.above).concat([mine], down.sort(order).slice(0, BOARD.below));
  const rk = rankOf(pub.scores, mine.score, mine.misses);
  return { near: withRanks(near, pub.scores).map(entry), me: { shown: true, rank: rk.rank, shared: rk.same > 1, score: mine.score, misses: mine.misses } };
}

// { kind, key, total, scores, top, near, me } (near and me only for a signed-in player)
export async function boardView(env, kind, key, player, now = Date.now(), fresh = false) {
  const pub = await publicBoard(env, kind, key, now, fresh);
  if (!player) return pub;
  return { ...pub, ...(await ownPart(env, kind, key, player, pub)) };
}

// POST /v1/results { kind, key, score, detail, appVersion } → 201 { id, rank, of, board }
export async function post(request, env, ctx) {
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
  const { kind, key } = v.value, week = mondayOf(key);
  let id = null;
  for (let i = 0; i < 2 && !id; i++) {
    const r = { id: randomId(), pid: p.id, ...v.value, at: now };
    try {
      await env.DB.batch([D.insertResult(env.DB, r), ...D.refreshEntries(env.DB, p.id, kind, key), ...D.tallyStatements(env.DB, p.id, week, keyOf(dayNum(week) + 6))]);
      id = r.id;
    } catch (e) {
      const m = String(e && e.message);
      if (/UNIQUE/i.test(m) && /results\.pid|results\.kind|pid, kind/i.test(m)) {
        fail(409, 'already-posted', kind === 'daily' ? 'This Daily is posted already: only the first scored attempt counts.' : 'This Climb attempt is posted already.');
      }
      if (!/UNIQUE/i.test(m)) throw e; // else a random id collided: once more with another
    }
  }
  if (!id) fail(500, 'server', 'The result could not be saved. Try again.');
  const board = await boardView(env, kind, key, p, now, true);
  await dropEdge(new URL(request.url).origin, ['/v1/boards/' + kind + '/' + key], ctx);
  return json({ id, rank: board.me && board.me.shown ? board.me.rank : null, of: board.total, board }, 201);
}

// GET /v1/boards/daily/:key, GET /v1/boards/climb/:week. Answered signed out (no session), the board may come from the
// edge cache; signed in, its public part comes from D1's copy and the player's own part is read fresh.
export async function board(request, env, url, ctx, kind, key) {
  if (!isDayKey(key) || (kind === 'climb' && mondayOf(key) !== key)) fail(400, 'key', kind === 'climb' ? 'A Climb week is named by its Monday (YYYY-MM-DD).' : 'A Daily is named by its date (YYYY-MM-DD).');
  const p = await sessionOf(request, env);
  if (!p) return throughCache(request, url, ctx, async () => json(await boardView(env, kind, key, null)), true);
  return json(await boardView(env, kind, key, p));
}

/* ---------- most improved (verified Daily results; rank.js) ---------- */

export async function computeImproved(db, now) {
  const week = mondayOf(utcDay(now));
  return improvedView(await D.improvedTallies(db, keyOf(dayNum(week) - 7 * (BOARD.improvedWeeks - 1)), week), week, now);
}
// The stored copy's players who have left the boards since (posting off, hidden, deleted) are left out at once, and the
// others shown with their nicknames of now.
async function stillShown(db, out) {
  const top = Array.isArray(out.top) ? out.top : [];
  if (!top.length) return out;
  const live = new Map((await D.shownPlayers(db, top.map((e) => e.id))).map((x) => [x.id, x.nickname]));
  const kept = top.filter((e) => live.has(e.id)).map((e) => ({ ...e, nickname: live.get(e.id) }));
  return { ...out, total: Math.max(kept.length, out.total - (top.length - kept.length)), top: reRank(kept) };
}
// GET /v1/boards/improved: the copy the verify job writes after each run (RV-online-1.4 M1: never computed per read);
// the Worker computes it itself only when that copy is missing, of another week or older than 12 hours.
export async function improved(request, env) {
  const now = Date.now(), db = env.DB;
  const c = await D.readCache(db, 'improved');
  let out = c ? parseJson(c.data) : null;
  if (!out || out.rule !== IMPROVED_RULE || out.week !== mondayOf(utcDay(now)) || !(now - c.at < TTL.improvedStale) || c.at > now) {
    out = await computeImproved(db, now);
    await D.writeCache(db, 'improved', JSON.stringify(out), now).run();
  }
  return json(await stillShown(db, out));
}

// GET /v1/community/:week → { week, climbMetres, dailyPlays, players, goal, last }: one kept row per week (db.js weeks)
export async function communityWeek(request, env, week) {
  if (!isDayKey(week) || mondayOf(week) !== week) fail(400, 'key', 'A week is named by its Monday (YYYY-MM-DD).');
  const prev = keyOf(dayNum(week) - 7), rs = await D.weekRows(env.DB, week, prev);
  const conv = (r) => ({ climbMetres: r ? r.metres * GAME.metresPerRung : 0, dailyPlays: r ? r.plays : 0, players: r ? r.players : 0 });
  return json(community(week, conv(rs.find((x) => x.week === week)), conv(rs.find((x) => x.week === prev))));
}
