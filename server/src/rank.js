/* Parallax Online: ranks, neighbourhood windows, the most-improved rule and the community goal (pure;
   tests/node/online-rank.test.mjs). Design: docs/research/v1.2/G1-game-layer.md, "Leaderboards and social
   comparison" (top 3 plus the player's own neighbourhood; equal scores share a rank; speed is never ranked).

   A board's histogram: [{ score, misses, n }] (one row per distinct score; misses is 0 on the Daily), any order.
   Order on a board: higher score first, then fewer misses (the Climb's "height, then fewer misses"); entries with
   the same score and misses share a rank and are listed by player id (a neutral order: never time). */
import { BOARD, IMPROVED_RULE } from './config.js';

export function cmp(a, b) { return (b.score - a.score) || ((a.misses || 0) - (b.misses || 0)); }

export function sortHist(hist) {
  return hist.map((h) => ({ score: h.score, misses: h.misses || 0, n: h.n })).filter((h) => h.n > 0).sort(cmp);
}
export function totalOf(hist) { return hist.reduce((s, h) => s + h.n, 0); }

// Competition ranking ("1224"): 1 + the number of entries strictly better.
export function rankOf(hist, score, misses = 0) {
  let better = 0, same = 0;
  for (const h of hist) {
    const c = cmp(h, { score, misses });
    if (c < 0) better += h.n; else if (c === 0) same += h.n;
  }
  return { rank: better + 1, better, same };
}

// Ranks for rows of a board (each { score, misses, … }), from the board's histogram.
export function withRanks(rows, hist) {
  return rows.map((r) => ({ ...r, rank: rankOf(hist, r.score, r.misses || 0).rank }));
}

// The player's place in the board's order (0 first): the entries strictly better, then those that share the
// score and come before by id. The near window starts `above` places before it.
export function position(better, tiesBefore) { return better + tiesBefore; }
export function nearWindow(pos, total, above = BOARD.above, below = BOARD.below) {
  if (!(pos >= 0) || pos >= total) return null;
  const offset = Math.max(0, pos - above), end = Math.min(total, pos + below + 1);
  return { offset, limit: end - offset };
}

// What a player would rank with a score not posted yet ("your 6 of 8 would share 12th", ONLINE.md App).
export function wouldRank(hist, score, misses = 0) {
  const r = rankOf(hist, score, misses);
  return { rank: r.rank, shared: r.same > 0, of: totalOf(hist) + 1 };
}

/* ---------- most improved (ONLINE.md "Changes" 18 Dec; RV-online-1.4 M4: verified results only) ----------
   A player's rise = the mean points of the Dailies the verify job found ok in the last two weeks (this week and the
   week before, by their Mondays) minus the same mean in the two weeks before those, each half with at least
   minPlays such Dailies. The Daily deals the same items to everyone on a date, so the points compare like with like.
   Players shown on boards only (posting on, not hidden); only rises above zero are listed; equal rises share a rank.
   Self-reported profile stats play no part. */
const DAYMS = 86400000;
const dayN = (k) => Math.round(Date.parse(k + 'T00:00:00Z') / DAYMS);
const keyN = (n) => new Date(n * DAYMS).toISOString().slice(0, 10);
const tenth = (x) => Math.round(x * 10) / 10;

// rows: [{ pid, nickname, week, vpoints, vplays }] (db.improvedTallies) for the four weeks up to `week` (a Monday)
export function improvedBoard(rows, week, opts = {}) {
  const minPlays = opts.minPlays ?? BOARD.improvedMinPlays, top = opts.top ?? BOARD.improvedTop;
  const W = dayN(week), by = new Map();
  for (const r of rows || []) {
    const d = (W - dayN(r.week)) / 7;
    if (!(Number.isInteger(d) && d >= 0 && d < BOARD.improvedWeeks) || !(r.vplays > 0)) continue;
    const x = by.get(r.pid) || { id: r.pid, nickname: r.nickname, rp: 0, rn: 0, ep: 0, en: 0 };
    if (d < BOARD.improvedWeeks / 2) { x.rp += r.vpoints; x.rn += r.vplays; } else { x.ep += r.vpoints; x.en += r.vplays; }
    by.set(r.pid, x);
  }
  const list = [];
  for (const x of by.values()) {
    if (x.rn < minPlays || x.en < minPlays) continue;
    const before = x.ep / x.en, after = x.rp / x.rn, rise = tenth(after - before);
    if (!(rise > 0)) continue;
    list.push({ id: x.id, nickname: x.nickname, score: rise, rise, before: tenth(before), after: tenth(after), plays: x.en + x.rn });
  }
  list.sort((a, b) => (b.rise - a.rise) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { total: list.length, top: reRank(list.slice(0, top)) };
}
// Shared ranks for a list sorted by rise (each entry's rank = 1 + the entries with a higher rise before it).
export function reRank(sorted) {
  return sorted.map((r, i) => {
    let better = 0;
    for (let j = 0; j < i; j++) if (sorted[j].rise > r.rise) better += 1;
    const { score, rank, ...rest } = r;
    return { rank: better + 1, ...rest };
  });
}
// The board's answer: the rule in words for the app, and its window.
export function improvedView(rows, week, now, opts = {}) {
  const b = improvedBoard(rows, week, opts);
  return { rule: IMPROVED_RULE, unit: 'points', week, since: keyN(dayN(week) - 7 * (BOARD.improvedWeeks - 1)), windowDays: 7 * BOARD.improvedWeeks,
    minPlays: opts.minPlays ?? BOARD.improvedMinPlays, total: b.total, top: b.top, at: new Date(now).toISOString() };
}

/* ---------- the community goal (cooperation beside competition, G1) ----------
   This week's metres climbed together (every posted Climb run's cleared rungs) and Daily plays, against a goal
   set from last week: 10 % above it, rounded up, never below a floor. Provisional numbers (config GOAL). */
export const GOAL = { growth: 1.1, floorMetres: 300, floorPlays: 50, stepMetres: 50, stepPlays: 10 };
export function goalFrom(last) {
  const up = (x, step) => Math.ceil(x / step) * step;
  const metres = Math.max(GOAL.floorMetres, up((last && last.climbMetres || 0) * GOAL.growth, GOAL.stepMetres));
  const plays = Math.max(GOAL.floorPlays, up((last && last.dailyPlays || 0) * GOAL.growth, GOAL.stepPlays));
  return { metres, plays };
}
export function community(week, now, last) {
  const goal = goalFrom(last);
  return {
    week, climbMetres: now.climbMetres, dailyPlays: now.dailyPlays, players: now.players,
    goal: { metres: goal.metres, plays: goal.plays, reached: now.climbMetres >= goal.metres && now.dailyPlays >= goal.plays },
    last: last ? { climbMetres: last.climbMetres, dailyPlays: last.dailyPlays, players: last.players } : null,
  };
}
