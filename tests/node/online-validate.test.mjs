/* Parallax Online (1.4 part A; docs/dev/v1.4/ONLINE.md): the server's validation, pure (server/src/validate.js).
   Nicknames (length, characters, reserved names, case), date and week keys (a day either way of the server's UTC
   date), result bodies for the Daily and the Climb (detail shapes, sizes, the Climb's step count and its end),
   responses, challenge specs (the PXC code's seed and item count must match), snapshots (whitelist; the verbal
   control and unknown fields dropped), reports, hides and PATCH /me. */
import { serverModule } from './online-lib.mjs';

const T = Date.UTC(2026, 11, 17, 12, 0, 0); // Thursday 17 Dec 2026, noon UTC
const SEED = 2147483648; // the smallest shared seed

function daily(over = {}) {
  return { kind: 'daily', key: '2026-12-17', score: 14, appVersion: '1.4.0',
    detail: { ep: 3, right: 4, items: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ s: SEED + i, r: i % 2 ? i % 4 : null })) }, ...over };
}
function climb(over = {}, d = {}) {
  // height 3, then two misses at rung 4: steps = 3 right + 2 wrong
  const steps = [{ rung: 1, m: 0, r: 1 }, { rung: 2, m: 0, r: true }, { rung: 3, m: 0, r: [0, 1] }, { rung: 4, m: 0, r: 2 }, { rung: 4, m: 1, r: 3 }];
  return { kind: 'climb', key: '2026-12-14', score: 3, appVersion: '1.4.0', detail: { attempt: 'A', misses: 2, steps, skipped: [], cannot: [], ...d }, ...over };
}

export async function run(t) {
  const V = await serverModule('validate.js');

  t.section('nicknames');
  const nick = (s) => V.nickname(s);
  t.eq(nick('  Mira  ').value, { nickname: 'Mira', key: 'mira' }, 'trimmed; the key is lower case');
  t.eq(nick('Ada  Lovelace').value.nickname, 'Ada Lovelace', 'runs of spaces become one');
  t.ok(nick('a.b').ok && nick('x_y-z').ok && nick('R2D2').ok, 'letters, digits, space, _ - . pass');
  t.eq(nick('ab').code, 'nickname-length', 'two characters are too few');
  t.eq(nick('a'.repeat(21)).code, 'nickname-length', '21 characters are too many');
  t.ok(nick('a'.repeat(20)).ok, '20 characters are fine');
  for (const bad of ['Mïra', 'Ми́ра', 'a😀b', 'tab\there', 'semi;colon', '<b>x</b>', '---', '. . .']) t.eq(nick(bad).code, 'nickname-chars', 'refused: ' + JSON.stringify(bad));
  for (const r of ['admin', 'Admin', 'ADM1N', 'a.d.m.i.n', 'Moderator', 'mod', 'Owner', 'parallax', 'ParallaxFan', 'chimera_team', 'Discord', 'Official Bot', 'r00t', 'null']) {
    t.eq(nick(r).code, 'nickname-reserved', 'reserved: ' + r);
  }
  for (const fine of ['Modern', 'Rooted', 'Downer', 'Nullius', 'Teamwork9']) t.ok(nick(fine).ok, 'not reserved: ' + fine);
  t.eq(nick(42).code, 'nickname', 'a number is no nickname');

  t.section('dates and weeks');
  t.ok(V.isDayKey('2026-02-28') && !V.isDayKey('2026-02-30') && !V.isDayKey('2026-2-3') && !V.isDayKey('1999-01-01'), 'real dates only');
  t.eq(V.mondayOf('2026-12-17'), '2026-12-14', 'Thursday 17 Dec is in the week of Monday 14 Dec');
  t.eq(V.mondayOf('2026-12-14'), '2026-12-14', 'a Monday is its own week');
  t.eq(V.mondayOf('2026-12-20'), '2026-12-14', 'Sunday closes the week');
  t.ok(V.dailyKeyOk('2026-12-16', T) && V.dailyKeyOk('2026-12-17', T) && V.dailyKeyOk('2026-12-18', T), 'a Daily key may be a day either way of the UTC date');
  t.ok(!V.dailyKeyOk('2026-12-15', T) && !V.dailyKeyOk('2026-12-19', T), 'two days away is refused');
  t.ok(V.climbWeekOk('2026-12-14', T) && !V.climbWeekOk('2026-12-07', T) && !V.climbWeekOk('2026-12-15', T), 'the Climb week is this week\'s Monday');
  const monEarly = Date.UTC(2026, 11, 14, 1, 0, 0); // Monday 01:00 UTC: a player at UTC−5 still has Sunday
  t.ok(V.climbWeekOk('2026-12-07', monEarly) && V.climbWeekOk('2026-12-14', monEarly), 'on Monday, last week is still open for players behind UTC');
  const sunLate = Date.UTC(2026, 11, 20, 23, 0, 0); // Sunday 23:00 UTC: a player at UTC+3 has Monday already
  t.ok(V.climbWeekOk('2026-12-21', sunLate) && V.climbWeekOk('2026-12-14', sunLate), 'late on Sunday, next week is open for players ahead of UTC');

  t.section('responses');
  for (const r of [null, true, false, 0, 3, 271.5, [0, 2], [3, 1, 4, 1, 5], { x: 3, y: 4 }, { x: -1.5, z: 2 }]) t.ok(V.responseOk(r), 'accepted ' + JSON.stringify(r));
  for (const r of ['A', NaN, Infinity, 1e9, new Array(33).fill(0), [[1]], [null], {}, { x: 'a' }, { X: 1 }, { a: 1, b: 2, c: 3, d: 4, e: 5 }, { x: { y: 1 } }]) {
    t.ok(!V.responseOk(r), 'refused ' + JSON.stringify(r));
  }

  t.section('the Daily');
  const d = V.resultBody(daily(), T);
  t.ok(d.ok, 'a well-formed Daily passes: ' + (d.message || ''));
  t.eq(d.value.extra, { right: 4, n: 8 }, 'the board shows right of dealt');
  t.eq(d.value.attempt, '', 'a Daily has no attempt letter');
  t.eq(V.resultBody(daily({ key: '2026-12-15' }), T).code, 'key', 'an old date is refused');
  t.eq(V.resultBody(daily({ score: 37 }), T).code, 'score', 'more than 36 points is refused');
  t.eq(V.resultBody(daily({ score: 2.5 }), T).code, 'score', 'points are whole');
  t.eq(V.resultBody(daily({ appVersion: 'latest' }), T).code, 'app-version', 'appVersion is a version number');
  t.eq(V.resultBody(daily({ extra: 1 }), T).code, 'body', 'unknown fields are refused');
  const dd = (patch) => V.resultBody(daily({ detail: { ...daily().detail, ...patch } }), T);
  t.eq(dd({ ep: 0 }).code, 'detail-epoch', 'the epoch is a positive integer');
  t.eq(dd({ right: 5 }).code, 'detail-right', 'right cannot exceed the answered items (4)');
  t.eq(dd({ items: [] }).code, 'detail-items', 'at least one item');
  t.eq(dd({ items: new Array(9).fill(0).map((x, i) => ({ s: SEED + i, r: 0 })) }).code, 'detail-items', 'at most eight items');
  t.eq(dd({ items: [{ s: 5, r: 0 }] }).code, 'detail-items', 'seeds are shared seeds (≥ 2^31)');
  t.eq(dd({ items: [{ s: SEED, r: 0 }, { s: SEED, r: 1 }], right: 1 }).code, 'detail-items', 'an item twice is refused');
  t.eq(dd({ items: [{ s: SEED, r: 'x' }] }).code, 'detail-response', 'a response of unknown shape is refused');
  t.eq(dd({ items: [{ s: SEED, r: 0, t: 1200 }] }).code, 'detail-items', 'no other fields per item (no times: speed is never ranked)');
  t.eq(V.resultBody(daily({ score: 5, detail: { ...daily().detail, right: 0 } }), T).code, 'score', 'points without a right answer are refused');

  t.section('the Climb');
  const c = V.resultBody(climb(), T);
  t.ok(c.ok, 'a well-formed Climb run passes: ' + (c.message || ''));
  t.eq([c.value.attempt, c.value.misses, c.value.extra], ['A', 2, { misses: 2, attempt: 'A' }], 'attempt and misses come from detail');
  t.eq(V.resultBody(climb({ key: '2026-12-17' }), T).code, 'key', 'the week is named by its Monday');
  t.eq(V.resultBody(climb({ score: 21 }), T).code, 'score', 'at most 20 rungs');
  t.eq(V.resultBody(climb({}, { attempt: 'D' }), T).code, 'detail-attempt', 'attempts A, B and C only');
  t.eq(V.resultBody(climb({}, { misses: 3 }), T).code, 'detail-misses', 'at most two misses (one spare)');
  t.eq(V.resultBody(climb({ score: 4 }), T).code, 'detail-steps', 'steps = height + misses');
  t.eq(V.resultBody(climb({}, { misses: 1, steps: climb().detail.steps.slice(0, 4) }), T).code, 'climb-unfinished', 'a run is posted when it is over');
  const top = Array.from({ length: 20 }, (x, i) => ({ rung: i + 1, m: 0, r: 0 }));
  t.ok(V.resultBody(climb({ score: 20 }, { misses: 0, steps: top }), T).ok, 'a Summit (20 rungs, no miss) passes');
  const skip = top.filter((x) => x.rung !== 7);
  t.ok(V.resultBody(climb({ score: 19 }, { misses: 0, steps: skip, skipped: [7] }), T).ok, 'a skipped rung ends the ladder one higher');
  t.eq(V.resultBody(climb({ score: 19 }, { misses: 0, steps: skip, skipped: [7, 7] }), T).code, 'detail-skipped', 'skipped rungs are distinct');
  const back = [{ rung: 2, m: 0, r: 0 }, { rung: 1, m: 0, r: 0 }, { rung: 3, m: 0, r: 0 }, { rung: 3, m: 1, r: 0 }];
  t.eq(V.resultBody(climb({ score: 2 }, { steps: back }), T).code, 'detail-steps', 'steps go up the ladder');
  t.eq(V.resultBody(climb({}, { cannot: ['Rotate!'] }), T).code, 'detail-cannot', 'cannot lists exercise ids');
  t.eq(V.resultBody(climb({}, { cannot: ['spin', 'fold'] }), T).value.detail.cannot, ['fold', 'spin'], 'cannot is kept sorted');
  t.eq(V.resultBody({ ...climb(), kind: 'check' }, T).code, 'kind', 'only daily and climb (never the Spatial Check, rule 10)');

  t.section('challenges');
  const b32 = (n) => { let s = ''; do { s = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[n % 32] + s; n = Math.floor(n / 32); } while (n > 0); return s; };
  const seed = 3000000007; // a code as js/ui/share.js writes it (the check letter is the app's; the server only reads the shape)
  const spec = { code: 'PXC-02-3M-' + b32(seed) + '-8T', exId: 'rotate', params: { angle: 3, cubes: 1, variant: 'pick' }, seed, n: 8 };
  t.ok(V.challengeSpec(spec).ok, 'a PXC spec passes');
  t.eq(V.challengeSpec({ ...spec, seed: spec.seed + 1 }).code, 'spec-seed', 'the seed must match the code');
  t.eq(V.challengeSpec({ ...spec, n: 9 }).code, 'spec-items', 'the item count must match the code');
  t.eq(V.challengeSpec({ ...spec, code: 'PXC-02' }).code, 'spec-code', 'a cut code is refused');
  t.eq(V.challengeSpec({ ...spec, params: { angle: -1 } }).code, 'spec-params', 'levels are 0 or more');
  t.eq(V.challengeSpec({ ...spec, params: { 'a b': 1 } }).code, 'spec-params', 'param names are identifiers');
  t.ok(V.challengeResult({ score: 2, detail: { items: [{ s: SEED, r: 1 }, { s: SEED + 1, r: 0 }] } }, spec).ok, 'a challenge result passes');
  t.eq(V.challengeResult({ score: 3, detail: { items: [{ s: SEED, r: 1 }, { s: SEED + 1, r: 0 }] } }, spec).code, 'score', 'no more right than answered');
  t.eq(V.challengeResult({ score: 9, detail: { items: [] } }, spec).code, 'score', 'no more than n');

  t.section('snapshots');
  const s = V.snapshot({ abilities: { Vz: { level: 44, lo: 28, hi: 59 }, SR: { level: 98, lo: 72, hi: 100 }, VB: { level: 50, lo: 40, hi: 60 }, XX: { level: 1, lo: 0, hi: 2 } },
    achievements: ['first-summit', 'first-summit', 'grade-5'], atlas: 31, weeksAtGoal: 4, dailyDays: 12, climbBest: 17, check: { far: 1.2 }, userAgent: 'x' });
  t.ok(s.ok, 'a snapshot passes');
  t.eq(Object.keys(s.value.abilities).sort(), ['SR', 'Vz'], 'abilities: the training codes only (the verbal control VB and unknown codes dropped)');
  t.eq(s.value.achievements, ['first-summit', 'grade-5'], 'achievements once each');
  t.ok(!('check' in s.value) && !('userAgent' in s.value), 'fields outside the whitelist are never kept (no Spatial Check numbers, no device facts)');
  t.eq(V.meanLevel(s.value), 71, 'the mean level of the shown abilities');
  t.ok(V.snapshot({ abilities: { Vz: { level: 140, lo: 120, hi: 160 } } }).ok, 'elite levels past 100 are fine');
  t.eq(V.snapshot({ abilities: { Vz: { level: 50, lo: 60, hi: 70 } } }).code, 'snapshot-abilities', 'lo ≤ level ≤ hi');
  t.eq(V.snapshot({ climbBest: 21 }).code, 'snapshot-climbBest', 'the Climb best is a height');
  t.eq(V.snapshot({ check: 1 }).code, 'snapshot', 'a snapshot with nothing to show is refused');

  t.section('Daily epochs and app versions (server/src/epochs.js)');
  const EP = await serverModule('epochs.js');
  const eps = EP.parseEpochs('[{"n":3,"from":"2026-12-16"},{"n":1,"from":"2026-11-01"},{"n":2,"from":"2026-11-27"}]');
  t.eq(eps.map((e) => e.n), [1, 2, 3], 'the table is read and sorted by start day');
  t.eq([EP.parseEpochs(''), EP.parseEpochs('nope'), EP.parseEpochs('[{"n":1}]'), EP.parseEpochs('{}')], [[], [], [], []], 'a missing or malformed table refuses nothing');
  t.eq([EP.epochAt(eps, '2026-11-26').n, EP.epochAt(eps, '2026-11-27').n, EP.epochAt(eps, '2026-12-17').n, EP.epochAt(eps, '2026-10-31')], [1, 2, 3, null], 'the epoch of a date');
  t.eq(['2026-12-17', '2026-12-16', '2026-12-15'].map((k) => EP.dailyEpochState(eps, k, 2)), ['old', 'old', 'current'], 'epoch 2 is old from epoch 3\'s first day');
  t.eq([EP.dailyEpochState(eps, '2026-12-17', 3), EP.dailyEpochState(eps, '2026-12-17', 4), EP.dailyEpochState([], '2026-12-17', 1)], ['current', 'newer', 'unknown'], 'current, newer (accepted), unknown');
  t.eq([EP.compareVersions('1.3.0', '1.4.0'), EP.compareVersions('1.4.0', '1.4.0'), EP.compareVersions('1.10.0', '1.9.2'), EP.compareVersions('1.4.0-test.2', '1.4.0'),
    EP.compareVersions('1.4.0-test.10', '1.4.0-test.9'), EP.compareVersions('x', '1.4.0')], [-1, 0, 1, -1, 1, null], 'app versions compare by number; a test build is older than its release');

  t.section('reports, hides, PATCH /me');
  t.eq(V.reportBody({ kind: 'player', id: 'abcdefghjkmn', reason: '  rude\n name ' }).value.reason, 'rude name', 'the reason is one line');
  t.eq(V.reportBody({ kind: 'player', id: 'abcdefghjkmn', reason: 'x'.repeat(201) }).code, 'reason', 'at most 200 characters');
  t.eq(V.reportBody({ kind: 'check', id: 'abcdefghjkmn', reason: 'x' }).code, 'kind', 'players and results only');
  t.eq(V.reportBody({ kind: 'result', id: 'ABC', reason: 'x' }).code, 'id', 'ids are server ids');
  t.ok(V.hideBody({ kind: 'result', id: 'abcdefghjkmn', hidden: true }).ok && V.hideBody({ kind: 'result', id: 'abcdefghjkmn', hidden: 1 }).code === 'hidden', 'hidden is a boolean');
  t.eq(V.mePatch({ nickname: ' Kai ', postResults: false }).value, { nickname: { nickname: 'Kai', key: 'kai' }, postResults: false }, 'PATCH /me takes the switches');
  t.eq(V.mePatch({ admin: true }).code, 'body', 'admin is never set by an endpoint');
  t.eq(V.mePatch({}).code, 'body', 'an empty PATCH is refused');
  t.eq(V.mePatch({ publicProfile: 'yes' }).code, 'body', 'switches are booleans');
}
