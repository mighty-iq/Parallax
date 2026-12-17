/* Parallax Online (1.4 part A): ranks, neighbourhood windows, most improved and the community goal, pure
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

  t.section('most improved (provisional rule)');
  const snap = (lv) => ({ abilities: Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, { level: v, lo: v - 5, hi: v + 5 }])) });
  t.eq(R.rise(snap({ Vz: 40, SR: 60 }), snap({ Vz: 50, SR: 64, MV: 10 })), { rise: 7, abilities: 2 }, 'the mean rise over the abilities both snapshots show');
  t.eq(R.rise(snap({ Vz: 40 }), snap({ SR: 60 })), null, 'no shared ability, no rise');
  const pairs = [
    { id: 'p1', nickname: 'Ana', first: { day: '2026-12-01', data: snap({ Vz: 40 }) }, last: { day: '2026-12-15', data: snap({ Vz: 52 }) } },
    { id: 'p2', nickname: 'Bo', first: { day: '2026-12-10', data: snap({ Vz: 40 }) }, last: { day: '2026-12-15', data: snap({ Vz: 70 }) } }, // 5 days apart
    { id: 'p3', nickname: 'Cy', first: { day: '2026-12-01', data: snap({ Vz: 60 }) }, last: { day: '2026-12-15', data: snap({ Vz: 55 }) } }, // fell
    { id: 'p4', nickname: 'Di', first: { day: '2026-12-02', data: snap({ Vz: 30, SR: 30 }) }, last: { day: '2026-12-16', data: snap({ Vz: 42, SR: 42 }) } },
    { id: 'p0', nickname: 'Ed', first: { day: '2026-12-02', data: snap({ SR: 20 }) }, last: { day: '2026-12-09', data: snap({ SR: 32 }) } },
  ];
  const ib = R.improvedBoard(pairs);
  t.eq(ib.top.map((r) => [r.id, r.rise, r.rank]), [['p0', 12, 1], ['p1', 12, 1], ['p4', 12, 1]], 'snapshots under 7 days apart and falls are left out; equal rises share first (listed by id)');
  t.eq(ib.total, 3, 'three players qualify');
  t.ok(ib.top.every((r) => !('score' in r) && r.days >= 7), 'entries carry the rise and the days between the snapshots');

  t.section('the community goal');
  t.eq(R.goalFrom(null), { metres: 300, plays: 50 }, 'a first week: the floors');
  t.eq(R.goalFrom({ climbMetres: 1000, dailyPlays: 95 }), { metres: 1100, plays: 110 }, '10 % above last week, rounded up');
  const cm = R.community('2026-12-14', { climbMetres: 1200, dailyPlays: 120, players: 30 }, { climbMetres: 1000, dailyPlays: 95, players: 25 });
  t.eq([cm.goal.metres, cm.goal.plays, cm.goal.reached], [1100, 110, true], 'reached when both totals pass the goal');
  t.eq(cm.last, { climbMetres: 1000, dailyPlays: 95, players: 25 }, 'last week rides along');

  t.section('limits per player and day');
  t.eq(LIMITS, { results: 30, snapshot: 1, challenges: 20, reports: 10, donate: 1 }, 'the limits ONLINE.md names (and one donation)');
  t.ok(!L.over('results', 30) && L.over('results', 31), 'the 31st result post of a day is refused');
  t.ok(!L.over('snapshot', 1) && L.over('snapshot', 2), 'one snapshot a day');
  t.ok(!L.over('challenges', 20) && L.over('challenges', 21) && !L.over('reports', 10) && L.over('reports', 11), '20 challenges, 10 reports');
  t.throws(() => L.over('likes', 1), 'unknown limit', 'an unknown limit is a programming error');
  t.ok(/midnight UTC/.test(L.limitMessage('reports')), 'the message says when it resets');
}
