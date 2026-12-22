/* O14 (PLAN milestone 9: "a partial Daily resumes by seed, with a migration"; acceptance: "the Daily migration is
   tested on 1.1 saves"): js/engine/daily.js names a stored attempt's items by their own seeds, so a part-way
   Daily goes on by seed on any device, and the store's upgrade hook gives older results their seeds.
   Saves: tests/node/fixtures/daily-saves.mjs holds results written by Parallax 1.1 and by 1.2's test builds
   (a whole Daily, one left after three answers, one left after two on a device that could not show the second
   item's exercise; epoch 1 and the ramp), loaded through the store as a saved record, a backup's import and
   another tab's record; and a save taken in the middle of a Daily in this version, reloaded.
   v1.3 (part 1, item 6): an item the device voids twice in a session is skipped, not dealt again; the Daily's items
   and the Climb's rungs are 1.2.0's item by item for every exercise of their pool that did not change
   (tests/node/fixtures/seeded-1.2.mjs); and epoch 3 deals Central Point version 2's items from the 1.3 release day.
   v1.4: Rotate version 2 (role-blind options) changes Rotate's items in every epoch's pool, so epoch 4 begins epoch 3's
   rule and pool again from the 1.4 release day (it ships null), and Rotate joins the changed exercises below. */
import { deepDiff } from './run.mjs';
import { newRecord } from './fixtures/learner.mjs';
import { v11Daily, v12Daily, ANSWERED } from './fixtures/daily-saves.mjs';
import { DAILY_12, DAILY_12_E1, CLIMB_12, VERSIONS_12 } from './fixtures/seeded-1.2.mjs';

const T0 = Date.UTC(2026, 10, 19, 10, 0, 0);
const RAMP = '2026-11-19'; // the ramp's first day in these tests (it ships null and is set at release)
const copy = (x) => JSON.parse(JSON.stringify(x));
function at(day, hour) { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d, hour); }

function mk(t, ramp = true) {
  const c = t.context();
  if (c.loadErrors && c.loadErrors.length) throw new Error('load errors: ' + c.loadErrors.join('; '));
  const PX = c.PX || c.window.PX;
  if (ramp) PX.engine.config.daily2.epochs[1].from = RAMP;
  return PX;
}
// The store with the app's field registrations (as app.js makes them before the first load).
function env(t, ramp = true) {
  const e = t.env({ now: T0 }), PX = e.PX, S = PX.core.store, E = PX.engine;
  if (ramp) E.config.daily2.epochs[1].from = RAMP;
  E.fields().forEach((f) => { try { S.field(f.key, f.def, f.fix); } catch (x) { /* registered */ } });
  S.merge = E.merge;
  return e;
}
function load(e, raw) { const S = e.PX.core.store; e.storage.set(null, S.KEY, JSON.stringify(raw)); return S.load(); }

// Plays on from a plan: answers every item it deals (right unless `wrong` holds its seed); → the dealt seeds.
function playOn(E, plan, rec, now, wrong = []) {
  const dealt = [];
  for (let g = 0; g < 30; g++) {
    const s = E.modes.next(plan, rec, now + g);
    if (s.done) break;
    dealt.push(s.seed);
    E.modes.answer(plan, rec, s, { correct: wrong.indexOf(s.seed) < 0, rt: 1200 }, now + g);
  }
  return dealt;
}
function partialRun(E, rec, day, now, answers, can) {
  const plan = E.modes.start(rec, 'daily', { now, day, can }), dealt = [];
  for (let i = 0; i < answers.length; i++) {
    const s = E.modes.next(plan, rec, now + i);
    dealt.push(s.seed);
    E.modes.answer(plan, rec, s, { correct: answers[i] === 1, rt: 1300 }, now + i);
  }
  E.modes.finish(plan, rec, now + 100, { activeMs: 30000, ended: 'early' });
  return dealt;
}

/* ============================================================ the seeds of a date */

function testSeeds(t) {
  t.section('daily: the seeds of a date');
  const PX = mk(t), D = PX.engine.daily, P0 = mk(t, false);
  const days = ['2026-11-05', '2026-11-18', '2026-11-19', '2026-11-25', '2027-02-14'];
  t.ok(days.every((d) => JSON.stringify(D.daySeeds(d)) === JSON.stringify(D.items(d).map((x) => x.seed))), 'daySeeds(day) are the seeds of items(day), item i first');
  t.ok(days.every((d) => JSON.stringify(P0.engine.daily.daySeeds(d)) === JSON.stringify(D.daySeeds(d))), 'they come from the date alone, the same with the ramp on or off');
  t.ok(days.every((d) => { const s = D.daySeeds(d); return s.length === 8 && new Set(s).size === 8 && s.every((x) => Number.isInteger(x) && x >= 2 ** 31); }), 'eight distinct shared seeds per date');
  // what this version writes: every result names its items
  const rec = newRecord(PX, T0), day = '2026-11-21', gone = D.items(day)[2].exId, can = (d) => d.id !== gone;
  partialRun(PX.engine, rec, day, at(day, 12), [1, 0], can);
  const e = rec.daily[day], dealt = D.items(day).filter((x) => x.exId !== gone).map((x) => x.seed);
  t.ok(e.partial && JSON.stringify(e.seeds) === JSON.stringify(dealt) && e.seeds.length === e.outcomes.length && D.seedsOk(day, e), 'a part-way result keeps each dealt item\'s seed beside its outcome');
  t.ok(!D.seedsOk(day, { outcomes: [1, 0], seeds: e.seeds.slice(0, 2).reverse() }) && !D.seedsOk(day, { outcomes: [1], seeds: [D.daySeeds('2026-11-22')[0]] }) && !D.seedsOk(day, { outcomes: [1, 1], seeds: [e.seeds[0]] }),
    'seeds out of the date\'s order, from another date or not one per outcome are not the item names');
}

/* ============================================================ resume by seed on another device */

function testResume(t) {
  t.section('daily: a part-way attempt goes on by seed on any device');
  const PX = mk(t), E = PX.engine, D = E.daily, day = '2026-11-21', now = at(day, 9), its = D.items(day), all = its.map((x) => x.seed);
  // left on a device that shows everything (right, wrong, right on items 1–3), then opened on one that cannot
  // show item 2's exercise
  const rec = newRecord(PX, T0), gone = its[1].exId, can = (d) => d.id !== gone;
  partialRun(E, rec, day, now, [1, 0, 1]);
  const plan = E.modes.start(rec, 'daily', { now: now + 3600e3, can }), Dp = plan.daily;
  t.ok(Dp.scored && Dp.resumed && Dp.n === 3 && Dp.right === 2 && Dp.points === 1 + 3, 'it goes on with its three answers, two right, 4 points (items 1 and 3)');
  t.ok(Dp.items.some((x) => x.seed === all[1]), 'the item answered wrong stays in the attempt although this device cannot show its exercise');
  const later = its.filter((x, i) => i > 2 && x.exId !== gone).map((x) => x.seed);
  const dealt = playOn(E, plan, rec, now + 3600e3 + 10);
  t.eq(dealt, later, 'it deals the unanswered items this device can show, and never an answered one');
  E.modes.finish(plan, rec, now + 3700e3);
  const e = rec.daily[day], bySeed = {};
  e.seeds.forEach((s, i) => { bySeed[s] = e.outcomes[i]; });
  t.ok(!e.partial && bySeed[all[0]] === 1 && bySeed[all[1]] === 0 && bySeed[all[2]] === 1 && later.every((s) => bySeed[s] === 1), 'every answer stays with its own item (by position, item 3\'s answer would have gone to item 4)');
  t.eq([e.n, e.right, e.points], [its.filter((x, i) => i <= 2 || x.exId !== gone).length, e.outcomes.filter((o) => o === 1).length, e.outcomes.reduce((s, o, i) => s + (o === 1 ? D.items(day).find((x) => x.seed === e.seeds[i]).points : 0), 0)], 'its count, right answers and points follow its items');
  // left on a device that could not show one exercise, opened on one that shows everything
  const r2 = newRecord(PX, T0), gone2 = its[0].exId, can2 = (d) => d.id !== gone2;
  const first = partialRun(E, r2, day, now, [1, 1], can2);
  const p2 = E.modes.start(r2, 'daily', { now: now + 7200e3 });
  t.ok(p2.daily.resumed && p2.daily.n === 2 && p2.daily.items.length === 8, 'opened where every exercise shows, the attempt deals all eight items');
  const d2 = playOn(E, p2, r2, now + 7200e3 + 10);
  t.eq(d2.slice().sort(), all.filter((s) => first.indexOf(s) < 0).sort(), 'it deals the item the first device left out, and never the two answered there');
  E.modes.finish(p2, r2, now + 7300e3);
  t.ok(!r2.daily[day].partial && r2.daily[day].n === 8 && r2.daily[day].right === 8, 'and finishes as a whole Daily');
  // nothing left that this device can show: the attempt finishes with the items it holds
  const r3 = newRecord(PX, T0), keep = its[0].exId;
  partialRun(E, r3, day, now, [1]);
  const p3 = E.modes.start(r3, 'daily', { now: now + 9000e3, can: (d) => d.id === keep });
  const d3 = playOn(E, p3, r3, now + 9000e3);
  E.modes.finish(p3, r3, now + 9100e3);
  const kept = its.filter((x) => x.exId === keep).length;
  t.ok(d3.length === kept - 1 && !r3.daily[day].partial && r3.daily[day].n === kept && / of 8 items on this device /.test(D.shareOf(day, r3.daily[day])), 'a device that shows only one exercise deals the rest of its items; the share line says it showed ' + kept + ' of 8 (' + D.shareOf(day, r3.daily[day]) + ')');
}

/* ============================================================ saves from 1.1 and 1.2's test builds */

function checkSave(t, e, tag, raw, short) {
  const PX = e.PX, S = PX.core.store, E = PX.engine, D = E.daily;
  const st = S.state;
  const full = Object.keys(raw.daily).filter((k) => raw.daily[k].outcomes.length === 8);
  t.ok(full.every((k) => JSON.stringify(st.daily[k].seeds) === JSON.stringify(D.daySeeds(k))), tag + ': whole-day results get the seeds of their date (' + full.join(', ') + ')');
  t.ok(full.every((k) => deepDiff(Object.assign({}, st.daily[k], { seeds: undefined }), Object.assign({}, raw.daily[k], { seeds: undefined })) === null), tag + ': nothing else in them changes');
  t.ok(short.every((k) => st.daily[k].seeds === undefined && deepDiff(st.daily[k], raw.daily[k]) === null), tag + ': a result from a device that dealt fewer items keeps none (which item it left out is not known)');
  const g2 = S.guard(copy(st));
  t.eq(deepDiff(g2.daily, st.daily), null, tag + ': the upgrade is idempotent');
}

function testSaves(t) {
  for (const [tag, mkRec, ramp] of [['1.1', v11Daily, true], ['1.2 test builds', v12Daily, true]]) {
    t.section('daily: results saved by ' + tag + ' (O14 migration)');
    const e = env(t, ramp), PX = e.PX, S = PX.core.store, E = PX.engine, D = E.daily;
    const raw = mkRec(T0);
    load(e, copy(raw));
    const short = Object.keys(raw.daily).filter((k) => raw.daily[k].outcomes.length < 8);
    checkSave(t, e, tag, raw, short);
    // the part-way Daily goes on by seed: the answered items are those its attempt answered
    const parts = Object.keys(raw.daily).filter((k) => raw.daily[k].partial && raw.daily[k].outcomes.length === 8);
    parts.forEach((day) => {
      const want = ANSWERED[day].answered, now = at(day, 18);
      if (raw.daily[day].ep === undefined && D.epoch(day).ramp) return; // a 1.1 attempt on a ramp date starts again (game.test.mjs)
      const plan = E.modes.start(S.state, 'daily', { now });
      const got = plan.daily.items.filter((x, i) => plan.daily.outcomes[i] === 0 || plan.daily.outcomes[i] === 1).map((x) => x.seed);
      t.eq(got, want, tag + ' ' + day + ': it goes on with the items its attempt answered');
      t.ok(plan.daily.resumed && plan.daily.right === raw.daily[day].right && (raw.daily[day].points === undefined || plan.daily.points === raw.daily[day].points), tag + ' ' + day + ': with its right answers' + (raw.daily[day].points !== undefined ? ' and points (' + raw.daily[day].points + ')' : ''));
      const dealt = playOn(E, plan, S.state, now + 10);
      t.ok(dealt.length === 8 - want.length && dealt.every((s) => want.indexOf(s) < 0), tag + ' ' + day + ': it deals the other ' + (8 - want.length) + ' items, never an answered one');
      E.modes.finish(plan, S.state, now + 99999);
      t.ok(!S.state.daily[day].partial && D.seedsOk(day, S.state.daily[day]), tag + ' ' + day + ': the finished result names its items');
    });
    // the part-way Daily of a device that could not show one exercise (no seeds): on such a device it goes on by
    // position, as before; where every exercise shows it starts again
    short.filter((k) => raw.daily[k].partial).forEach((day) => {
      const gone = ANSWERED[day].gone, want = ANSWERED[day].answered, now = at(day, 18);
      const same = E.modes.start(S.state, 'daily', { now, can: (d) => d.id !== gone });
      const got = same.daily.items.filter((x, i) => same.daily.outcomes[i] === 0 || same.daily.outcomes[i] === 1).map((x) => x.seed);
      t.ok(same.daily.resumed && JSON.stringify(got) === JSON.stringify(want), tag + ' ' + day + ': on a device like the one that left it, it goes on with the items it answered');
      const other = E.modes.start(S.state, 'daily', { now });
      t.ok(other.daily.scored && !other.daily.resumed && other.daily.n === 0 && other.daily.items.length === 8, tag + ' ' + day + ': where every exercise shows, it starts again (its answers cannot be named)');
    });
    // a backup and its import, and another tab's record, keep the seeds
    const before = copy(S.state.daily);
    const r = S.importJSON(S.exportJSON());
    t.ok(r.ok && deepDiff(S.state.daily, before) === null, tag + ': a backup and its import keep every result and its seeds');
    const m = E.merge(copy(S.state), copy(Object.assign({}, S.state, { daily: raw.daily })));
    t.ok(Object.keys(raw.daily).every((k) => m.daily[k]), tag + ': a merge with a tab still holding the old results keeps one result per day');
    t.eq(deepDiff(S.guard(m).daily, S.state.daily), null, tag + ': read back, the merged record names the same items');
  }
}

/* ============================================================ a save taken in the middle of a Daily */

function testMidDaily(t) {
  t.section('daily: a save taken in the middle of a Daily, reloaded');
  const e = env(t), PX = e.PX, S = PX.core.store, E = PX.engine, D = E.daily;
  S.load();
  const day = '2026-11-23', now = at(day, 8), its = D.items(day), gone = its[3].exId;
  const plan = E.modes.start(S.state, 'daily', { now, can: (d) => d.id !== gone });
  const dealt = [];
  for (let i = 0; i < 4; i++) { const s = E.modes.next(plan, S.state, now + i); dealt.push(s.seed); E.modes.answer(plan, S.state, s, { correct: i % 2 === 0, rt: 1400 }, now + i); }
  E.modes.finish(plan, S.state, now + 200, { activeMs: 40000, ended: 'early' });
  S.save();
  e.clock.tick(6000);
  const text = e.storage.get(S.KEY);
  t.ok(/"seeds":\[/.test(text) && JSON.parse(text).daily[day].partial === true, 'the saved record holds the part-way attempt with its seeds');
  S.load();
  const p2 = E.modes.start(S.state, 'daily', { now: now + 600e3 });
  const got = p2.daily.items.filter((x, i) => p2.daily.outcomes[i] === 0 || p2.daily.outcomes[i] === 1).map((x) => x.seed);
  t.eq(got, dealt, 'reloaded and opened where every exercise shows, it goes on with the four answered items');
  t.eq([p2.daily.right, p2.daily.items.length], [2, 8], 'two of them right; all eight items in the attempt now');
  const rest = playOn(E, p2, S.state, now + 600e3 + 10);
  t.eq(rest.slice().sort(), its.map((x) => x.seed).filter((s) => dealt.indexOf(s) < 0).sort(), 'it deals the four others, among them the one the first device could not show');
  E.modes.finish(p2, S.state, now + 700e3);
  t.ok(!S.state.daily[day].partial && S.state.daily[day].answered === 8, 'and the attempt is spent');
}

/* ============================================================ each answer writes the attempt through (M2) */

// Review RV-code-1.2 M2: a phone that discards a background tab fires no pagehide, so finish() never runs; the scored
// attempt is written with each answer, as the Climb's runs are, and goes on by seed when the Daily opens again.
function testWriteThrough(t) {
  t.section('daily: each answer writes the scored attempt through (review RV-code-1.2 M2)');
  const PX = mk(t), E = PX.engine, D = E.daily, day = '2026-11-24', now = at(day, 7), its = D.items(day);
  const rec = newRecord(PX, T0), plan = E.modes.start(rec, 'daily', { now }), seen = [];
  for (let i = 0; i < 3; i++) {
    const s = E.modes.next(plan, rec, now + i);
    seen.push(s.seed);
    E.modes.answer(plan, rec, s, { correct: i !== 1, rt: 1500 }, now + 1000 * i);
    const e = rec.daily[day];
    t.ok(e && e.partial === true && e.answered === i + 1 && e.right === (i === 0 ? 1 : i === 1 ? 1 : 2) && D.seedsOk(day, e), 'after answer ' + (i + 1) + ' the record holds the attempt part-way, with its seeds');
  }
  t.eq([rec.daily[day].points, rec.daily[day].t], [1 + 3, now + 2000], 'with its points so far and the time of the last answer');
  const st = D.status(rec, now + 5000);
  t.ok(!st.done && st.partial && st.partial.answered === 3, 'Today says it waits part-way, not that a fresh attempt is open');
  // the tab is discarded here: no finish(); the Daily opens again
  const p2 = E.modes.start(rec, 'daily', { now: now + 3600e3 });
  t.ok(p2.daily.scored && p2.daily.resumed && p2.daily.n === 3 && p2.daily.right === 2, 'opened again, the scored attempt goes on with its three answers');
  const rest = playOn(E, p2, rec, now + 3600e3 + 10);
  t.ok(rest.length === 5 && rest.every((s) => seen.indexOf(s) < 0), 'it deals the five others, never an item already seen');
  t.ok(rec.daily[day].partial === undefined && rec.daily[day].answered === 8, 'the last answer writes the whole result, before finish()');
  const before = copy(rec.daily[day]);
  E.modes.finish(p2, rec, now + 3700e3);
  t.eq(Object.assign({}, rec.daily[day], { t: 0 }), Object.assign({}, before, { t: 0 }), 'finish() writes the same result');
  // practice rounds and voided items write nothing
  const p3 = E.modes.start(rec, 'daily', { now: now + 3800e3 }), s3 = E.modes.next(p3, rec, now + 3800e3);
  E.modes.answer(p3, rec, s3, { correct: false, rt: 900 }, now + 3801e3);
  t.ok(!p3.daily.scored && rec.daily[day].right === before.right && rec.daily[day].answered === 8, 'a practice round changes nothing stored');
  const r2 = newRecord(PX, T0), p4 = E.modes.start(r2, 'daily', { now }), s4 = E.modes.next(p4, r2, now);
  E.modes.answer(p4, r2, s4, { outcome: 'stutter' }, now + 500);
  t.ok(!r2.daily[day], 'a voided item writes nothing (it comes back)');
  void its;
}

// The same through the store: answers saved as the player saves after each one, then a new page (no finish()).
function testWriteThroughStore(t) {
  t.section('daily: a discarded tab keeps the part-way attempt (store)');
  const e = env(t), PX = e.PX, S = PX.core.store, E = PX.engine, D = E.daily;
  S.load();
  const day = '2026-11-25', now = at(day, 9), plan = E.modes.start(S.state, 'daily', { now }), seen = [];
  for (let i = 0; i < 4; i++) {
    const s = E.modes.next(plan, S.state, now + i);
    seen.push(s.seed);
    E.modes.answer(plan, S.state, s, { correct: true, rt: 1400 }, now + 1000 * i);
    S.save();
  }
  e.clock.tick(6000);
  const stored = JSON.parse(e.storage.get(S.KEY)).daily[day];
  t.ok(stored && stored.partial === true && stored.answered === 4 && JSON.stringify(stored.seeds) === JSON.stringify(D.daySeeds(day)), 'the saved record holds the attempt after four answers, with no finish()');
  S.load(); // the page comes back: the discarded tab's plan is gone
  const p2 = E.modes.start(S.state, 'daily', { now: now + 7200e3 });
  t.ok(p2.daily.resumed && p2.daily.n === 4, 'the new page goes on with the four answers');
  const rest = playOn(E, p2, S.state, now + 7200e3 + 10);
  t.ok(rest.length === 4 && rest.every((s) => seen.indexOf(s) < 0), 'and deals only the four items not seen');
}

/* ============================================================ an item voided twice is skipped (v1.3) */

// v1.3, part 1 item 6, and review RV-part1-1.3 M1: a dead-end guard behind 1.2's nearestAt fix. A voided item comes back
// at once; voided twice in one session by the device (a stutter, a fallback item: E.daily.technical) it is skipped for
// that session: nothing takes its place, it stays not answered (null: no points, never wrong) and the attempt ends when
// every other item is answered. A void the player chose (the pause sheet's Skip, a pause during the stimulus, a turned
// screen) or one with no stated reason never counts: the item comes back as in 1.2, however often.
// Results as the player hands them to E.modes.answer (voidReason: its P.voidReason).
const VOIDS = {
  s: { outcome: 'stutter', voided: true, voidReason: 'stutter' }, f: { fallback: true, correct: true }, e: { outcome: 'stutter', voided: true, voidReason: 'error' },
  k: { outcome: 'skipped' }, p: { outcome: 'stutter', voided: true, voidReason: 'paused' }, t: { outcome: 'stutter', voided: true, voidReason: 'turned' }, n: { outcome: 'stutter', voided: true },
};
function runDaily(E, rec, now, script, opts = {}) {
  const plan = E.modes.start(rec, 'daily', { now, ...opts }), dealt = [];
  let i = 0;
  for (let g = 0; g < 40; g++) {
    const s = E.modes.next(plan, rec, now + g);
    if (s.done) break;
    const a = i < script.length ? script[i++] : 1;
    if (a === 'end') { E.modes.answer(plan, rec, s, { outcome: 'skipped' }, now + g); break; }
    dealt.push({ seed: s.seed, index: s.daily.index, a });
    E.modes.answer(plan, rec, s, VOIDS[a] || { correct: a === 1, rt: 1500 }, now + g);
  }
  const fin = E.modes.finish(plan, rec, now + 100, { activeMs: 60000 });
  return { plan, dealt, fin };
}
function testVoidGuard(t) {
  t.section('daily: an item the device voids twice is skipped; a void the player chose never is (v1.3 dead-end guard)');
  const PX = mk(t), E = PX.engine, D = E.daily, day = '2026-11-28', now = at(day, 10), its = D.items(day), seeds = its.map((x) => x.seed);
  t.eq(E.config.daily2.voids, 2, 'the cap is two device voids per item and session (config.daily2.voids)');
  t.ok(['s', 'f', 'e'].every((k) => D.technical(VOIDS[k])) && ['k', 'p', 't', 'n'].every((k) => !D.technical(VOIDS[k])) && !D.technical(null),
    'counted: a stutter, a fallback item, an item that could not be drawn; not counted: the pause sheet\'s Skip, a pause, a turned screen, a void with no reason');
  // item 3 (index 2): a stutter, then a fallback item; every other item right
  const rec = newRecord(PX, T0), r1 = runDaily(E, rec, now, [1, 1, 's', 'f']);
  const order = r1.dealt.map((x) => x.seed);
  t.eq(order.slice(0, 4), [seeds[0], seeds[1], seeds[2], seeds[2]], 'a voided item comes back at once, the same item');
  t.eq(order.slice(4), seeds.slice(3), 'voided twice by the device, it is not dealt again: the run goes on with the next items, and nothing takes its place');
  const e = rec.daily[day];
  t.ok(e && !e.partial && e.outcomes[2] === null && e.answered === 7 && e.right === 7 && e.n === 8 && JSON.stringify(e.skip) === '[2]', 'the attempt ends when every other item is answered; the skipped item stays not answered (null) and the result keeps which (skip: [2])');
  t.eq(e.points, 36 - 3, 'its points are not counted (item 3 is worth 3)');
  t.ok(D.seedsOk(day, e) && JSON.stringify(e.seeds) === JSON.stringify(seeds), 'the stored result still names all eight items by their seeds');
  t.ok(r1.fin.daily && r1.fin.daily.partial === false && JSON.stringify(r1.fin.daily.skipped) === '[2]' && r1.fin.daily.outcomes[2] === null, 'the summary lists the skipped item (index 2) and draws it as not answered');
  t.ok(/ · ✓✓–✓✓✓✓✓ · 1 item skipped · https:\/\/discord\.gg\/chmr$/.test(r1.fin.daily.share), 'the share line marks it (–) and says so: ' + r1.fin.daily.share);
  t.eq(D.shareOf(day, e), r1.fin.daily.share, 'the stored result gives the same share line');
  t.ok(/^One item was skipped because it could not be shown/.test(r1.fin.daily.skipNote || '') && D.skipNote(e) === r1.fin.daily.skipNote && D.skipNote({ skipped: [] }) === null, 'the end card\'s line: ' + r1.fin.daily.skipNote);
  t.ok(D.status(rec, now + 200).done, 'the scored attempt is spent');
  // voids count per item: two items voided once each by the device both come back
  const r2rec = newRecord(PX, T0), r2 = runDaily(E, r2rec, now, ['s', 1, 'e', 0]);
  t.eq(r2.dealt.map((x) => x.seed).slice(0, 4), [seeds[0], seeds[0], seeds[1], seeds[1]], 'each item has its own count (one device void each: both come back)');
  t.ok(!r2rec.daily[day].partial && r2rec.daily[day].answered === 8 && r2rec.daily[day].skip === undefined, 'and both are answered in the end');
  // the player cannot skip an item on purpose: the pause sheet's Skip, a pause during the stimulus, a turned screen or a
  // void with no stated reason bring it back as in 1.2, however often
  for (const [k, what] of [['k', 'the pause sheet\'s Skip'], ['p', 'a pause during the stimulus'], ['t', 'a turned screen'], ['n', 'a void with no stated reason']]) {
    const rk = newRecord(PX, T0), rr = runDaily(E, rk, now, [1, k, k, k, 1]);
    t.ok(rr.dealt.filter((x) => x.seed === seeds[1]).length === 4 && rk.daily[day].outcomes[1] === 1 && rk.daily[day].answered === 8 && rk.daily[day].skip === undefined && !rr.fin.daily.skipped.length,
      what + ' three times: the item comes back each time and is answered (never skipped)');
  }
  const rm = newRecord(PX, T0), rmx = runDaily(E, rm, now, ['s', 'k', 'p', 1]);
  t.ok(rmx.dealt.filter((x) => x.seed === seeds[0]).length === 4 && rm.daily[day].outcomes[0] === 1, 'one device void and two the player chose count as one: the item comes back and is answered');
  // the same items for everyone: a player whose item is skipped sees no other item than a player without voids
  const r4rec = newRecord(PX, T0), r4 = runDaily(E, r4rec, now, []);
  t.eq([...new Set(r1.dealt.map((x) => x.seed))].sort(), r4.dealt.map((x) => x.seed).sort(), 'every item dealt is one of the date\'s eight, as for a player without voids');
  // the skip lasts for one session: an attempt left part-way after a skip deals the item again when it goes on
  const r5rec = newRecord(PX, T0);
  runDaily(E, r5rec, now, [1, 's', 's', 1, 'end']);
  const e5 = r5rec.daily[day];
  t.ok(e5 && e5.partial && e5.answered === 2 && e5.outcomes[1] === null && e5.skip === undefined, 'left part-way after the skip: kept part-way, the skipped item not answered (a part-way result keeps no skip)');
  const r5b = runDaily(E, r5rec, now + 3600e3, [1]);
  t.ok(r5b.plan.daily.resumed && r5b.dealt[0].seed === seeds[1] && !r5rec.daily[day].partial && r5rec.daily[day].answered === 8, 'opened again, it deals the skipped item first and finishes all eight');
  // every item voided twice by the device: the session ends, nothing is stored, and today's attempt stays open
  const r6rec = newRecord(PX, T0), r6 = runDaily(E, r6rec, now, Array(16).fill('s'));
  t.ok(r6.dealt.length === 16 && !r6rec.daily[day] && !r6.fin.daily && !D.status(r6rec, now + 200).done, 'a device that voids every item twice ends the session after 16 items; nothing is stored and the attempt stays open');
  // the skip that ends the attempt writes it through (before finish(): a discarded tab keeps it)
  const r7rec = newRecord(PX, T0), p7 = E.modes.start(r7rec, 'daily', { now });
  for (let i = 0; i < 9; i++) {
    const s = E.modes.next(p7, r7rec, now + i);
    if (s.done) break;
    E.modes.answer(p7, r7rec, s, s.daily.index === 7 ? VOIDS.s : { correct: true, rt: 1000 }, now + i);
  }
  t.ok(r7rec.daily[day] && !r7rec.daily[day].partial && r7rec.daily[day].answered === 7 && JSON.stringify(r7rec.daily[day].skip) === '[7]' && E.daily.over(p7), 'when the skip of the last item ends the attempt, the stored result is whole before finish()');
  // a practice round keeps the guard and stores nothing
  const before = JSON.stringify(rec.daily[day]), r8 = runDaily(E, rec, now + 7200e3, ['s', 's']);
  t.ok(!r8.plan.daily.scored && r8.dealt.length === 9 && r8.dealt[2].seed === seeds[1] && JSON.stringify(rec.daily[day]) === before, 'a practice round skips the same way and stores nothing');
}

/* ============================================================ the same items as 1.2.0 (v1.3) */

// A player on 1.2.0 and one on this version must never disagree about a Daily silently: the items come from the live
// generators of the epoch's frozen pool, so an exercise of that pool whose items change for a given seed deals other
// items under the same Daily number. Version 1.3 changes Reckon (versions 3 and 4: screen-dependent), Missing View
// (version 4: a DAT-style format) and adds Steer (screen-dependent), none of which an epoch's pool holds, and changes
// Central Point (version 2: weighted targets), which epoch 2's pool holds: for it the release begins epoch 3 from its
// own release day (below), and epoch 2's dates stay archive play with version 2's items. Every other item must stay 1.2.0's, item by item
// (tests/node/fixtures/seeded-1.2.mjs). When this fails because another exercise of the pool changed on purpose, list it
// in CHANGED with its new version and begin an epoch from the release day (js/engine/daily.js, ENGINE.md §24).
// v1.4: Rotate version 2 (role-blind options; DECISIONS 18 Dec): epoch 4 from the 1.4 release day, below
const CHANGED = { centralpoint: 2, rotate: 2 }; // exercises of the pool whose items changed since 1.2.0: id → their version now
// v1.4, changed on purpose (DECISIONS 18 Dec, def.excludes: cells no fair item fills are dealt nowhere): the Daily, on every
// epoch's days, and the Climb leave out Spin's ordinary pick form and some of Rotate's settings. Spin's generator is the one
// of 1.2.0 (still version 1), so it is no exercise for CHANGED. Two copies of the app show that the left-out cells are the
// only difference: with them put back (withAll), every item of an unchanged exercise is 1.2.0's; without them, an item
// changes only where that copy's cell is a left-out one, and the item dealt in its place has its exercise and its seed.
function withAll(t) { const PX = t.context().PX; PX.ex.excluded = () => false; return PX; }
// now: the item dealt; was: the same slot with the left-out cells put back. 'same', 'moved' (as described) or null (neither).
function dealtFor(PX, now, was) {
  const def = PX.ex.get(was.exId);
  if (now.exId !== was.exId || now.seed !== was.seed || PX.ex.excluded(def, now.params)) return null;
  const key = (x) => PX.ex.paramsKey(x.params);
  return PX.ex.excluded(def, was.params) ? (key(now) !== key(was) ? 'moved' : null) : key(now) === key(was) ? 'same' : null;
}
// v1.3: dims and variant names a version appends (at their first, 1.2.0 meaning) are left out of the params hashed, so
// an item 1.2.0 dealt with fewer keys still matches; a dealt item at another value keeps its keys and differs
const ADDED = { orient: { view: 0, variant: 'map' } };
function params12(exId, p) {
  const add = ADDED[exId];
  if (!add || !Object.keys(add).every((k) => p[k] === add[k])) return p;
  const out = {};
  Object.keys(p).forEach((k) => { if (!(k in add)) out[k] = p[k]; });
  return out;
}
const itemDigest = (PX, x) => PX.rng.hash('px-seeded-item', JSON.stringify([x.exId, params12(x.exId, x.params), x.seed, PX.ex.get(x.exId).generate(PX.rng(x.seed), x.params)]));
function testSameAs12(t) {
  t.section('daily: the Daily and the Climb deal 1.2.0\'s items for every exercise that did not change');
  const PX = t.context().PX, E = PX.engine, A = withAll(t), AE = A.engine;
  const pools = E.config.daily2.epochs.map((ep) => ep.pool);
  t.ok(pools.every((pool) => pool.every((id) => { const d = PX.ex.get(id); return d && d.role === 'train' && !d.perDisplay && d.pat !== true; })), 'every epoch\'s pool holds training exercises only: no screen-dependent exercise, DAT-style format or Spatial Check task');
  t.ok(['reckon', 'patviews', 'cubematch', 'steer'].every((id) => pools.every((pool) => pool.indexOf(id) < 0)), 'Reckon, Missing View, Cube Match and Steer are in no pool');
  // the pool's versions: as 1.2.0's, but for the exercises listed in CHANGED (and those must have changed)
  const vOff = Object.keys(VERSIONS_12).filter((id) => { const v = PX.ex.get(id).version || 1; return CHANGED[id] === undefined ? v !== VERSIONS_12[id] : v !== CHANGED[id] || v === VERSIONS_12[id]; });
  t.eq(vOff, [], 'the pool\'s versions are 1.2.0\'s except ' + Object.keys(CHANGED).map((id) => id + ' ' + VERSIONS_12[id] + ' → ' + CHANGED[id]).join(', '));
  // what the left-out cells change, over every slot and rung compared below
  const moved = {}, movedOff = [];
  let kept = 0;
  const against = (where, now, was) => {
    const r = dealtFor(PX, now, was);
    if (r === 'same') kept++; else if (r === 'moved') moved[was.exId] = (moved[was.exId] || 0) + 1; else movedOff.push(where + ' ' + was.exId);
  };
  // the Daily, item by item: the same exercise in every slot; the same item unless its exercise changed
  let slots = 0, same = 0, changed = 0;
  const dOff = [], dSlot = [];
  DAILY_12.forEach(([day, want]) => { const now = E.daily.items(day); AE.daily.items(day).forEach((x, i) => {
    slots++;
    against(day + '#' + (i + 1), now[i], x);
    if (x.exId !== want[i][0]) { dSlot.push(day + '#' + (i + 1)); return; }
    if (CHANGED[x.exId] !== undefined) { if (itemDigest(A, x) !== want[i][1]) changed++; return; }
    if (itemDigest(A, x) === want[i][1]) same++; else dOff.push(day + '#' + (i + 1) + ' ' + x.exId);
  }); });
  t.eq(dSlot, [], `every Daily slot holds 1.2.0's exercise (${slots} items on ${DAILY_12.length} dates from ${DAILY_12[0][0]})`);
  // epoch 1's dates (v1.1's rule; review RV-code-1.3 M1: Orient's map, frozen with no variants, not its 3D board); the
  // changed exercises (v1.4: Rotate) hold 1.2.0's slots with other items there too (archive play)
  const e1Off = [];
  let e1n = 0, e1Changed = 0;
  DAILY_12_E1.forEach(([day, want]) => { const now = E.daily.items(day); AE.daily.items(day).forEach((x, i) => {
    e1n++;
    against(day + '#' + (i + 1), now[i], x);
    if (x.exId !== want[i][0]) { e1Off.push(day + '#' + (i + 1) + ' ' + x.exId); return; }
    if (CHANGED[x.exId] !== undefined) { if (itemDigest(A, x) !== want[i][1]) e1Changed++; return; }
    if (itemDigest(A, x) !== want[i][1]) e1Off.push(day + '#' + (i + 1) + ' ' + x.exId);
  }); });
  t.eq(e1Off, [], `with the left-out cells put back, every epoch-1 Daily item of an unchanged exercise is 1.2.0's, every slot 1.2.0's exercise (${e1n} items on ${DAILY_12_E1.length} dates from ${DAILY_12_E1[0][0]}; ${e1Changed} Rotate items differ)`);
  t.eq(dOff, [], `with the left-out cells put back, every Daily item of an unchanged exercise is 1.2.0's (${same} items)`);
  t.ok(changed > 0, `the items of the changed exercises do differ (${changed} Central Point and Rotate items: archive play under epochs 2 and 3, epochs 3 and 4 from their release days)`);
  // the Climb, rung by rung (no miss and one miss)
  let cSame = 0, cChanged = 0;
  const cOff = [], cSlot = [];
  CLIMB_12.forEach(([wk, a, want]) => {
    let k = 0;
    for (let r = 1; r <= 20; r++) for (const m of [0, 1]) {
      const x = AE.climb.item(wk, a, r, m), w = want[k++];
      against(wk + ' ' + a + ' rung ' + r + '/' + m, E.climb.item(wk, a, r, m), x);
      if (x.exId !== w[0]) { cSlot.push(wk + ' ' + a + ' rung ' + r + '/' + m); continue; }
      if (CHANGED[x.exId] !== undefined) { if (itemDigest(A, x) !== w[1]) cChanged++; continue; }
      if (itemDigest(A, x) === w[1]) cSame++; else cOff.push(wk + ' ' + a + ' rung ' + r + '/' + m + ' ' + x.exId);
    }
  });
  t.eq(cSlot, [], `every Climb rung holds 1.2.0's exercise (${CLIMB_12.length} runs from ${CLIMB_12[0][0]}, 40 items each)`);
  t.eq(cOff, [], `with the left-out cells put back, every Climb item of an unchanged exercise is 1.2.0's (${cSame} items; ${cChanged} Central Point and Rotate items differ)`);
  // v1.4: the cells the exercises leave out are the only difference
  t.eq(movedOff, [], `as the app deals them, an item differs only where its cell is a left-out one: ${kept} the same, ${Object.keys(moved).map((id) => moved[id] + ' of ' + PX.ex.get(id).short).join(' and ')} moved to a dealt setting, with the exercise and seed they had`);
  t.eq(Object.keys(moved).sort(), ['rotate', 'spin'], 'only Rotate\'s and Spin\'s items move');
}

/* ============================================================ epoch 3 (v1.3) */

// Epoch 3 begins epoch 2's rule and pool again on the 1.3 release day (its `from` ships null and is set at release, as
// epoch 2's was), because Central Point version 2 deals other items. From that day the date's results carry epoch 3:
// a result a 1.2 copy stores there (epoch 2) is never scored as epoch 3's ramp, and a part-way one starts again.
function testEpoch3(t) {
  t.section('daily: epoch 3 deals Central Point version 2\'s items from the 1.3 release day');
  const P0 = t.context().PX, eps = P0.engine.config.daily2.epochs, e3 = eps[2];
  t.ok(eps.length >= 3 && e3.n === 3 && e3.ramp === true && JSON.stringify(e3.pool) === JSON.stringify(eps[1].pool), 'epoch 3: the ramp and epoch 2\'s pool');
  t.ok(e3.from === null || /^\d{4}-\d{2}-\d{2}$/.test(e3.from), 'it ships off (null) in test builds and starts on the release day in a release (' + e3.from + ')');
  if (e3.from === null) t.eq(P0.engine.daily.epoch('2027-06-01').n, 2, 'while it is off, every later date stays under epoch 2');
  t.eq(P0.engine.daily.poolFor('2019-05-04').map((d) => d.id), eps[0].pool.filter((id) => P0.ex.get(id)), 'a date before the first epoch (a clock set years back) deals from epoch 1\'s pool, never a newer exercise');
  // switched on from a test date inside the fixture's range
  const START = '2027-01-10', PX = mk(t), E = PX.engine, D = E.daily, U = PX.util;
  const before = U.addDays(START, -1), days = [before, START, U.addDays(START, 7)];
  const off = days.map((d) => JSON.stringify(D.items(d)));
  E.config.daily2.epochs[2].from = START;
  E.config.daily2.epochs.slice(3).forEach((ep) => { ep.from = null; }); // later epochs carry their release days by now
  t.eq(days.map((d) => D.epoch(d).n), [2, 3, 3], 'the day before is epoch 2; from the start day, epoch 3');
  t.eq(days.map((d) => JSON.stringify(D.items(d))), off, 'epoch 3 deals the same items as epoch 2 would on its dates (one rule, one pool): every unchanged exercise\'s item stays 1.2.0\'s');
  t.ok(D.number(START) === D.number(before) + 1 && D.number(days[2]) === D.number(START) + 7, 'the numbers run on across the change (#' + D.number(before) + ', #' + D.number(START) + ')');
  const cp = PX.ex.get('centralpoint'), late = [];
  for (let i = 0; i < 16; i++) D.items(U.addDays(START, i)).forEach((x) => { if (x.exId === 'centralpoint') late.push(x); });
  t.ok(cp.version === 2 && late.length >= 8 && late.every((x) => PX.ex.validParams(cp, x.params) === true && Object.prototype.hasOwnProperty.call(x.params, 'weights') && cp.validate(cp.generate(PX.rng(x.seed), x.params)) === true),
    `its Central Point items are version 2's: valid settings with the Counting dim, valid items (${late.length} in 16 days; ${late.filter((x) => x.params.weights > 0).length} with numbered targets)`);
  // a scored attempt from the start day carries epoch 3; what 1.2 would store there is not epoch 3's
  const day = U.addDays(START, 2), now = at(day, 9), rec = newRecord(PX, T0);
  runDaily(E, rec, now, []);
  const e = rec.daily[day];
  t.ok(e && e.ep === 3 && e.points === 36 && D.onRamp(day, e) && D.history(rec).ramp.n === 1, 'a whole attempt on epoch 3 is stored with epoch 3 and its points, and counts in the points histogram');
  const r2 = newRecord(PX, T0);
  r2.daily[day] = Object.assign({}, e, { ep: 2 });
  const h2 = D.history(r2);
  t.ok(!D.onRamp(day, r2.daily[day]) && h2.ramp.n === 0 && h2.plain.n === 1 && D.status(r2, now).done, 'a result stored under epoch 2 on that date (a 1.2 copy) is not scored as epoch 3\'s ramp: a plain result outside the points histogram');
  const r3 = newRecord(PX, T0);
  r3.daily[day] = Object.assign({}, e, { ep: 2, partial: true, answered: 3, right: 3, points: 6, outcomes: [1, 1, 1, null, null, null, null, null] });
  const p3 = E.modes.start(r3, 'daily', { now });
  t.ok(p3.daily.scored && !p3.daily.resumed && p3.daily.n === 0 && p3.daily.ep === 3, 'a part-way epoch-2 attempt on that date starts again under epoch 3 (its answers were to other items)');
  // the Climb has no epoch of its own: its pool is the Daily's (the epoch of its Monday) and its Central Point rungs are
  // version 2's from the moment this version runs
  const wk = E.climb.week(Date.UTC(2027, 0, 13, 12)), rungs = [];
  for (const a of ['A', 'B', 'C']) for (let r = 1; r <= 20; r++) { const x = E.climb.item(wk, a, r, 0); if (x.exId === 'centralpoint') rungs.push(x); }
  t.ok(JSON.stringify(E.daily.poolFor(wk).map((d) => d.id)) === JSON.stringify(e3.pool) && rungs.length > 0 && rungs.every((x) => PX.ex.validParams(cp, x.params) === true && Object.prototype.hasOwnProperty.call(x.params, 'weights')),
    `the Climb of that week climbs epoch 3's pool, its Central Point rungs version 2's (${rungs.length} rungs in attempts A-C)`);
}

/* ============================================================ epoch 4 (v1.4) */

// Epoch 4 begins epoch 3's rule and pool again on the 1.4 release day (its `from` ships null and is set at release, as
// epoch 3's was), because Rotate version 2 deals other Rotate items (role-blind options; DECISIONS 18 Dec). As with
// epoch 3: a result a 1.3 copy stores on such a date (epoch 3) is never scored as epoch 4's ramp, and a part-way one
// starts again. A Rotate challenge code made by 1.3 (version 1) is refused in plain words by js/ui/share.js.
function testEpoch4(t) {
  t.section('daily: epoch 4 deals Rotate version 2\'s items from the 1.4 release day');
  const P0 = t.context().PX, eps = P0.engine.config.daily2.epochs, e3 = eps[2], e4 = eps[3];
  t.ok(eps.length === 4 && e4 && e4.n === 4 && e4.ramp === true && JSON.stringify(e4.pool) === JSON.stringify(e3.pool) && JSON.stringify(e4.variants) === JSON.stringify(e3.variants),
    'epoch 4: the ramp, epoch 3\'s pool and its frozen variants');
  // (Spin's ordinary pick form is dealt on no epoch's days: def.excludes, above; no epoch freezes Spin's variants)
  t.ok(eps.every((ep) => !('spin' in ep.variants) && !('rotate' in ep.variants)), 'no epoch keeps a form of Spin or Rotate that the exercise no longer deals');
  t.ok(e4.from === null || (/^\d{4}-\d{2}-\d{2}$/.test(e4.from) && e4.from > e3.from), 'it ships off (null) in test builds and starts on the release day in a release (' + e4.from + ')');
  if (e4.from === null) t.eq(P0.engine.daily.epoch('2027-06-01').n, 3, 'while it is off, every later date stays under epoch 3');
  const START = '2027-01-24', PX = mk(t), E = PX.engine, D = E.daily, U = PX.util;
  const before = U.addDays(START, -1), days = [before, START, U.addDays(START, 7)];
  const off = days.map((d) => JSON.stringify(D.items(d)));
  E.config.daily2.epochs[3].from = START;
  t.eq(days.map((d) => D.epoch(d).n), [3, 4, 4], 'the day before is epoch 3; from the start day, epoch 4');
  t.eq(days.map((d) => JSON.stringify(D.items(d))), off, 'epoch 4 deals the same items as epoch 3 would on its dates (one rule, one pool)');
  t.ok(D.number(START) === D.number(before) + 1, 'the numbers run on across the change (#' + D.number(before) + ', #' + D.number(START) + ')');
  const rot = PX.ex.get('rotate'), late = [];
  for (let i = 0; i < 28; i++) D.items(U.addDays(START, i)).forEach((x) => { if (x.exId === 'rotate') late.push(x); });
  t.ok(rot.version === 2 && late.length >= 4 && late.every((x) => { const it = rot.generate(PX.rng(x.seed), x.params); return PX.ex.validParams(rot, x.params) === true && it.v === 2 && rot.validate(it) === true; }),
    `its Rotate items are version 2's: valid settings, valid items (${late.length} in 28 days)`);
  const day = U.addDays(START, 2), now = at(day, 9), rec = newRecord(PX, T0);
  runDaily(E, rec, now, []);
  const e = rec.daily[day];
  t.ok(e && e.ep === 4 && e.points === 36 && D.onRamp(day, e) && D.history(rec).ramp.n === 1, 'a whole attempt on epoch 4 is stored with epoch 4 and its points, and counts in the points histogram');
  const r2 = newRecord(PX, T0);
  r2.daily[day] = Object.assign({}, e, { ep: 3 });
  const h2 = D.history(r2);
  t.ok(!D.onRamp(day, r2.daily[day]) && h2.ramp.n === 0 && h2.plain.n === 1 && D.status(r2, now).done, 'a result stored under epoch 3 on that date (a 1.3 copy) is not scored as epoch 4\'s ramp: a plain result outside the points histogram');
  const r3 = newRecord(PX, T0);
  r3.daily[day] = Object.assign({}, e, { ep: 3, partial: true, answered: 3, right: 3, points: 6, outcomes: [1, 1, 1, null, null, null, null, null] });
  const p3 = E.modes.start(r3, 'daily', { now });
  t.ok(p3.daily.scored && !p3.daily.resumed && p3.daily.n === 0 && p3.daily.ep === 4, 'a part-way epoch-3 attempt on that date starts again under epoch 4 (its answers were to other items)');
  const wk = E.climb.week(Date.UTC(2027, 0, 27, 12)), rungs = [];
  for (const a of ['A', 'B', 'C']) for (let r = 1; r <= 20; r++) { const x = E.climb.item(wk, a, r, 0); if (x.exId === 'rotate') rungs.push(x); }
  t.ok(JSON.stringify(E.daily.poolFor(wk).map((d) => d.id)) === JSON.stringify(e4.pool) && rungs.length > 0 && rungs.every((x) => rot.generate(PX.rng(x.seed), x.params).v === 2),
    `the Climb of that week climbs epoch 4's pool, its Rotate rungs version 2's (${rungs.length} rungs in attempts A-C)`);
}

/* ============================================================ the hook leaves other records alone */

function testOthers(t) {
  t.section('daily: the upgrade leaves everything else alone');
  const e = env(t), PX = e.PX, S = PX.core.store;
  const raw = { v: 2, created: T0, updated: T0, daily: { '2026-11-17': { n: 8, right: 6 }, '2026-11-16': { n: 8, answered: 8, right: 5, outcomes: [1, 1, 0, 1, 0, 1, 0, 1], seeds: [1, 2, 3, 4, 5, 6, 7, 8] }, junk: 5 } };
  const g = S.guard(copy(raw));
  t.eq(g.daily['2026-11-17'], { n: 8, right: 6 }, 'a result without outcomes (Parallax 1.0) is left as it is');
  t.eq(g.daily['2026-11-16'].seeds, PX.engine.daily.daySeeds('2026-11-16'), 'broken seeds are dropped and named again where every item was dealt');
  t.ok(!('junk' in g.daily), 'the store\'s own repair still drops a key that is not a date');
  t.eq(S.guard({ v: 4, created: T0, updated: T0 }).daily, {}, 'a record without Dailies gets none');
}

export async function run(t) {
  testSeeds(t);
  testResume(t);
  testSaves(t);
  testMidDaily(t);
  testWriteThrough(t);
  testWriteThroughStore(t);
  testVoidGuard(t);
  testSameAs12(t);
  testEpoch3(t);
  testEpoch4(t);
  testOthers(t);
}
