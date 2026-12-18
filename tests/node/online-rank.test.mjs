/* Parallax Online (1.4 part A): ranks, neighbourhood windows, most improved (verified Dailies) and the community goal, pure
   (server/src/rank.js), and the daily limits (server/src/limits.js). Equal scores share a rank ("1224": speed is
   never a tie-break); the Climb orders by height, then fewer misses; the near window holds two above and two
   below where the board has them. */
import { serverModule } from './online-lib.mjs';

export async function run(t) {
  const R = await serverModule('rank.js');
  const L = await serverModule('limits.js');
  const { LIMITS } = await serverModule('config.js');

  t.section('shared ranks');
  // a Daily board: 36 ×1, 30 ×2, 28 ×1, 12 ×3 (scores in any order)
  const hist = R.sortHist([{ score: 12, n: 3 }, { score: 36, n: 1 }, { score: 28, n: 1 }, { score: 30, n: 2 }]);
  t.eq(hist.map((h) => h.score), [36, 30, 28, 12], 'the histogram is ordered best first');
  t.eq(R.totalOf(hist), 7, 'seven entries');
  t.eq([36, 30, 28, 12].map((s) => R.rankOf(hist, s).rank), [1, 2, 4, 5], 'competition ranking: 1, 2, 2, 4, 5, 5, 5');
  t.eq(R.rankOf(hist, 30), { rank: 2, better: 1, same: 2 }, 'two share second');
  t.eq(R.rankOf(hist, 29).rank, 4, 'a score between others ranks after the better ones');
  t.eq(R.wouldRank(hist, 30), { rank: 2, shared: true, of: 8 }, 'a score not posted yet: "would share 2nd of 8"');
  t.eq(R.wouldRank(hist, 40), { rank: 1, shared: false, of: 8 }, 'a new best would be first alone');
  const rows = [{ score: 36 }, { score: 30 }, { score: 30 }, { score: 28 }];
  t.eq(R.withRanks(rows, hist).map((r) => r.rank), [1, 2, 2, 4], 'rows get the shared ranks');

  t.section('the Climb: height, then fewer misses');
  const ch = R.sortHist([{ score: 20, misses: 1, n: 1 }, { score: 20, misses: 0, n: 2 }, { score: 15, misses: 2, n: 1 }, { score: 15, misses: 0, n: 1 }]);
  t.eq(ch.map((h) => h.score + '/' + h.misses), ['20/0', '20/1', '15/0', '15/2'], 'fewer misses first among equal heights');
  t.eq([[20, 0], [20, 1], [15, 0], [15, 2]].map(([s, m]) => R.rankOf(ch, s, m).rank), [1, 3, 4, 5], 'equal height and misses share a rank');

  t.section('neighbourhood windows');
  t.eq(R.nearWindow(10, 100), { offset: 8, limit: 5 }, 'two above and two below in the middle');
  t.eq(R.nearWindow(0, 100), { offset: 0, limit: 3 }, 'at the top: the player and two below');
  t.eq(R.nearWindow(1, 100), { offset: 0, limit: 4 }, 'second: one above, two below');
  t.eq(R.nearWindow(99, 100), { offset: 97, limit: 3 }, 'last: two above');
  t.eq(R.nearWindow(98, 100), { offset: 96, limit: 4 }, 'second to last: two above, one below');
  t.eq(R.nearWindow(0, 1), { offset: 0, limit: 1 }, 'alone on the board');
  t.eq(R.nearWindow(5, 5), null, 'a place past the board has no window');
  t.eq(R.position(3, 2), 5, 'place = better entries + ties listed before');
  // every window holds the player and at most two on each side, on boards of every size
  let okAll = true;
  for (let n = 1; n <= 12; n++) for (let p = 0; p < n; p++) {
    const w = R.nearWindow(p, n);
    if (!(w.offset <= p && p < w.offset + w.limit && p - w.offset <= 2 && w.offset + w.limit - 1 - p <= 2 && w.offset >= 0 && w.offset + w.limit <= n)) okAll = false;
    if (p - w.offset !== Math.min(2, p) || w.offset + w.limit - 1 - p !== Math.min(2, n - 1 - p)) okAll = false;
  }
  t.ok(okAll, 'windows on boards of 1 to 12 entries hold min(2, room) on each side');

  t.section('most improved: verified Dailies (RV-online-1.4 M4)');
  const W = '2026-12-14', wk = (n) => new Date(Date.parse(W + 'T00:00:00Z') - n * 7 * 86400000).toISOString().slice(0, 10);
  const row = (pid, nickname, back, vpoints, vplays) => ({ pid, nickname, week: wk(back), vpoints, vplays });
  const imp = [
    row('p1', 'Ana', 3, 21, 3), row('p1', 'Ana', 1, 60, 3),            // 7 → 20 a Daily: +13
    row('p2', 'Bo', 2, 30, 3), row('p2', 'Bo', 0, 20, 1), row('p2', 'Bo', 1, 40, 2), // 10 → 20: +10, the halves add weeks 0+1 and 2+3
    row('p3', 'Cy', 3, 60, 3), row('p3', 'Cy', 1, 30, 3),             // fell: left out
    row('p4', 'Di', 2, 21, 3), row('p4', 'Di', 1, 40, 2),             // only 2 in the recent half: left out
    row('p5', 'Ed', 3, 30, 3), row('p5', 'Ed', 0, 69, 3),             // +13: shares first with Ana
    row('p6', 'Fy', 4, 0, 3), row('p6', 'Fy', 1, 60, 3),              // the earlier week is outside the four: left out
  ];
  const ib = R.improvedBoard(imp, W);
  t.eq(ib.top.map((r) => [r.id, r.rise, r.rank]), [['p1', 13, 1], ['p5', 13, 1], ['p2', 10, 3]], 'the mean points per checked Daily, the last two weeks against the two before; equal rises share a rank');
  t.eq(ib.total, 3, 'three players qualify (a fall, too few Dailies and an old week left out)');
  t.eq([ib.top[0].before, ib.top[0].after, ib.top[0].plays], [7, 20, 6], 'each row: the means before and after and the Dailies they come from');
  t.ok(ib.top.every((r) => !('score' in r)), 'no internal score field');
  t.eq(R.improvedBoard(imp, W, { minPlays: 2 }).top.map((r) => r.id), ['p1', 'p4', 'p5', 'p2'], 'the minimum plays is a parameter (Di: +13 with two; equal rises by player id)');
  const view = R.improvedView(imp, W, Date.UTC(2026, 11, 17));
  t.eq([view.rule, view.unit, view.week, view.since, view.windowDays, view.minPlays, view.total], ['daily-points-2w', 'points', W, '2026-11-23', 28, 3, 3], 'the answer names its rule, unit and window');
  t.eq(R.reRank([{ id: 'a', rise: 5 }, { id: 'b', rise: 5 }, { id: 'c', rise: 2 }]).map((r) => r.rank), [1, 1, 3], 'ranks again after rows leave');

  t.section('the community goal');
  t.eq(R.goalFrom(null), { metres: 300, plays: 50 }, 'a first week: the floors');
  t.eq(R.goalFrom({ climbMetres: 1000, dailyPlays: 95 }), { metres: 1100, plays: 110 }, '10 % above last week, rounded up');
  const cm = R.community('2026-12-14', { climbMetres: 1200, dailyPlays: 120, players: 30 }, { climbMetres: 1000, dailyPlays: 95, players: 25 });
  t.eq([cm.goal.metres, cm.goal.plays, cm.goal.reached], [1100, 110, true], 'reached when both totals pass the goal');
  t.eq(cm.last, { climbMetres: 1000, dailyPlays: 95, players: 25 }, 'last week rides along');

  t.section('limits per player and day');
  t.eq(LIMITS, { results: 30, snapshot: 1, challenges: 20, reports: 10, donate: 1, patch: 40, rename: 1 }, 'the limits ONLINE.md names (one donation; since the review, 40 settings changes and one rename)');
  t.ok(!L.over('results', 30) && L.over('results', 31), 'the 31st result post of a day is refused');
  t.ok(!L.over('snapshot', 1) && L.over('snapshot', 2), 'one snapshot a day');
  t.ok(!L.over('challenges', 20) && L.over('challenges', 21) && !L.over('reports', 10) && L.over('reports', 11), '20 challenges, 10 reports');
  t.throws(() => L.over('likes', 1), 'unknown limit', 'an unknown limit is a programming error');
  t.ok(/midnight UTC/.test(L.limitMessage('reports')), 'the message says when it resets');
}
