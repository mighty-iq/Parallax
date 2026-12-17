/* Parallax Online: ranks, neighbourhood windows, the most-improved rule and the community goal (pure;
   tests/node/online-rank.test.mjs). Design: docs/research/v1.2/G1-game-layer.md, "Leaderboards and social
   comparison" (top 3 plus the player's own neighbourhood; equal scores share a rank; speed is never ranked).

   A board's histogram: [{ score, misses, n }] (one row per distinct score; misses is 0 on the Daily), any order.
   Order on a board: higher score first, then fewer misses (the Climb's "height, then fewer misses"); entries with
   the same score and misses share a rank and are listed by player id (a neutral order: never time). */
import { BOARD } from './config.js';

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

/* ---------- most improved (provisional rule, ONLINE.md; the lead may change it) ----------
   A player's rise = the mean, over the abilities both snapshots show, of (newer level − older level), between the
   player's latest snapshot in the last 28 days and the earliest one in that window, which must be at least 7 days
   older. Public profiles only; only rises above zero are listed; equal rises share a rank. */
export function rise(older, newer) {
  const a = older && older.abilities, b = newer && newer.abilities;
  if (!a || !b) return null;
  const shared = Object.keys(b).filter((k) => a[k] && typeof a[k].level === 'number' && typeof b[k].level === 'number');
  if (!shared.length) return null;
  const mean = shared.reduce((s, k) => s + (b[k].level - a[k].level), 0) / shared.length;
  return { rise: Math.round(mean * 10) / 10, abilities: shared.length };
}

// pairs: [{ id, nickname, first: { day, data }, last: { day, data } }] (days 'YYYY-MM-DD')
export function improvedBoard(pairs, opts = {}) {
  const minGap = opts.minGapDays ?? BOARD.improvedMinGapDays, top = opts.top ?? BOARD.improvedTop;
  const dayN = (k) => Math.round(Date.parse(k + 'T00:00:00Z') / 86400000);
  const rows = [];
  for (const p of pairs) {
    if (!p.first || !p.last) continue;
    const days = dayN(p.last.day) - dayN(p.first.day);
    if (!(days >= minGap)) continue;
    const r = rise(p.first.data, p.last.data);
    if (!r || !(r.rise > 0)) continue;
    rows.push({ id: p.id, nickname: p.nickname, score: r.rise, rise: r.rise, abilities: r.abilities, days, from: p.first.day, to: p.last.day });
  }
  rows.sort((x, y) => (y.rise - x.rise) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const hist = [];
  for (const r of rows) {
    const h = hist.find((x) => x.score === r.rise);
    if (h) h.n += 1; else hist.push({ score: r.rise, misses: 0, n: 1 });
  }
  return { total: rows.length, top: withRanks(rows.slice(0, top), hist).map(({ score, ...r }) => r) };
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
