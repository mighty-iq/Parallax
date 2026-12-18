/* Parallax Online, the app's pure part (js/engine/online.js; docs/dev/v1.4/ONLINE.md "App", requests.md items 1–4):
   the record field's repair; the responses kept by the answer hook while a Daily, a Climb and an online challenge are
   played through the engine, and the results built from them, re-scored here by the server's own verify job
   (tools/online-verify.mjs) as it will re-score them; the queue's date windows (as the server's); rank words; the
   donation trim; the Home card's rule; the two-tab merge; the profile snapshot (accepted by the server's validation);
   the store's secret rule (the session token is never in a backup, whatever device details say, nor in the community
   export); and the privacy notice in the app against docs/privacy.md.
   The review round of 18 Dec (docs/dev/reviews/RV-online-1.4.md, RV-code-1.4.md): the sign-in's nonce (kept 10
   minutes; js/core/net.js makes it and its SHA-256, and puts the hash in the start address), the sharing consent and
   the sign-out slot in the field, a result that ends with "Post my results" off kept on the device (never queued), the
   answers of a signed-out player kept outside the record, onlineAsk (the invitations' answers), a field with no
   default (a record that never went online is exactly as before), and the notice's choices word for word. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto, createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { newRecord } from './fixtures/learner.mjs';

const T0 = Date.UTC(2026, 11, 17, 10, 0, 0); // a ramp date of Daily epoch 3
const copy = (x) => JSON.parse(JSON.stringify(x));

export async function run(t) {
  const V = await import(pathToFileURL(path.join(t.root, 'tools/online-verify.mjs')).href);
  const VAL = await import(pathToFileURL(path.join(t.root, 'server/src/validate.js')).href);
  testFix(t);
  testPending(t);
  testClamp(t);
  testWords(t);
  testDaily(t, V, VAL);
  testKept(t, V);
  testClimb(t, V, VAL);
  testChallenge(t, V, VAL);
  testPrune(t);
  testTrim(t);
  testHome(t);
  testAsk(t);
  testMerge(t);
  testSnapshot(t, VAL);
  testSecret(t);
  await testNet(t);
  testPrivacy(t);
}

function ctx(t) {
  const c = t.context();
  if (c.loadErrors && c.loadErrors.length) throw new Error('load errors: ' + c.loadErrors.join('; '));
  const PX = c.PX || c.window.PX, E = PX.engine;
  if (!E.modes.hooks('answer').some((h) => h.id === 'online.capture')) E.modes.hook('answer', E.online.capture, { id: 'online.capture', order: 90 });
  return PX;
}
function record(PX) { const rec = newRecord(PX, T0); rec.online = PX.engine.online.blank(); return rec; }
function gen(PX, def, seed, params) { try { return def.generate(PX.rng(seed >>> 0), params); } catch (e) { return null; } }

/* ---------- the field ---------- */

function testFix(t) {
  t.section('the record field');
  const PX = ctx(t), O = PX.engine.online, b = O.blank();
  t.eq(O.fix(null), b, 'garbage repairs to the blank field');
  t.eq(O.fix({ token: 'x'.repeat(43) }).token, null, 'a token without a player is dropped');
  const good = { v: 1, at: 5, token: 'A'.repeat(43), player: { id: 'p1a2b3', nickname: 'Mira', publicProfile: true, postResults: true, donate: false, admin: false },
    ret: { route: 'c/abc', at: 4 }, pending: { nonce: 'ab'.repeat(32), t: 3 }, consent: { pid: 'p1a2b3', publicProfile: true, donate: false }, bye: 'B'.repeat(43),
    daily: { '2026-12-17': { ep: 3, r: { 2200000000: [1, 2], 2300000000: { x: 1, y: 2 } }, ok: { 2200000000: 1, 2300000000: 0 } } },
    climb: { '2026-12-14': { A: [[1, 0, 2, 1], [2, 0, true, 0]] } }, play: null, chal: {}, queue: [], sent: { 'daily:2026-12-16': { at: 1, status: 'posted' } }, snap: '2026-12-17', gift: '2026-12-14',
    clamp: { day: '2026-12-17', list: [{ field: 'dailyDays', sent: 40, shown: 26, why: 'growth' }] } };
  t.eq(O.fix(copy(good)), good, 'a valid field is kept as it is');
  const bad = O.fix({ token: 'A'.repeat(43), player: { id: 'p1' }, daily: { x: {}, '2026-12-17': { r: { 5: () => 1, 6: 'text' }, ok: { 5: 2, 6: 1 } } }, queue: [{ kind: 'nope' }, 7], home: 'later' });
  t.ok(bad.daily['2026-12-17'].r[6] === null && !('5' in bad.daily['2026-12-17'].ok) && !('x' in bad.daily), 'responses of unknown shape are kept as null, unknown keys and marks dropped');
  t.ok(bad.queue.length === 0 && !('home' in bad), 'a broken queue entry is dropped; the Home answer lives in onlineAsk now');
  const odd = O.fix({ pending: { nonce: 'AB'.repeat(32), t: 1 }, consent: { pid: 'P 1', donate: true }, bye: 'short' });
  t.ok(odd.pending === null && odd.consent === null && odd.bye === null, 'a nonce that is not 64 lowercase hex, a consent without a player id and a broken token are dropped');
  t.eq(O.fix({ pending: { nonce: 'f'.repeat(64), t: 9 } }).pending, { nonce: 'f'.repeat(64), t: 9 }, 'a pending sign-in is kept');
  t.ok(O.responseOk(null) && O.responseOk(true) && O.responseOk(3) && O.responseOk([1, 2]) && O.responseOk({ x: 1, z: 2 }) && !O.responseOk('a') && !O.responseOk({ X: 1 }) && !O.responseOk(new Array(33).fill(1)),
    'responses: the shapes the server takes');
}

/* ---------- the sign-in this device started (RV-online-1.4 H1) ---------- */

function testPending(t) {
  t.section('the pending sign-in');
  const O = ctx(t).engine.online, p = { nonce: '0'.repeat(64), t: T0 };
  t.ok(O.PENDING_MS === 10 * 60000, 'a sign-in started here is good for 10 minutes');
  t.ok(O.pendingOk(p, T0 + 1000) && O.pendingOk(p, T0 + O.PENDING_MS), 'within 10 minutes: good');
  t.ok(!O.pendingOk(p, T0 + O.PENDING_MS + 1), 'after 10 minutes: no longer');
  t.ok(!O.pendingOk(null, T0) && !O.pendingOk({ nonce: 'x', t: T0 }, T0), 'none, or a broken one: no sign-in to finish');
  t.ok(!O.pendingOk({ nonce: '0'.repeat(64), t: T0 + 5 * 60000 }, T0), 'a time well ahead of the clock is not trusted');
  const o = O.blank();
  o.pending = { nonce: '1'.repeat(64), t: T0 - 2 * 86400000 };
  O.prune(o, T0);
  t.eq(o.pending, null, 'a stale one leaves the record');
}

/* ---------- a snapshot's held-back counts (POST /me/snapshot `clamped`, RV-online-1.4 re-check N2) ---------- */

function testClamp(t) {
  t.section('held-back snapshot counts');
  const O = ctx(t).engine.online;
  t.eq(O.clampLine([{ field: 'dailyDays', sent: 40, shown: 26, why: 'growth' }]),
    'Your profile shows 26 Daily days for now (your record: 40); after a merge or an imported backup it catches up as days pass.', 'one count catching up (the Worker’s suggested line)');
  t.eq(O.clampLine([{ field: 'dailyDays', sent: 400, shown: 31, why: 'limit' }, { field: 'climbBest', sent: 25, shown: 20, why: 'limit' }]),
    'Your profile shows 31 Daily days and a best Climb of height 20 for now (your record: 400 and height 25); those are the most Parallax can count by now.', 'two counts past what the app can make');
  t.eq(O.clampLine([{ field: 'weeksAtGoal', sent: 9, shown: 1, why: 'growth' }, { field: 'atlas', sent: 3, shown: 2, why: 'limit' }]),
    'Your profile shows 1 week at your goal and 2 Atlas tiles for now (your record: 9 and 3); after a merge or an imported backup they catch up as days pass.', 'singular words; growth wins the closing words');
  t.eq(O.clampLine([]), '', 'nothing held back: no line');
  t.eq(O.fixClamp({ day: '2026-12-18', list: [{ field: 'nope', sent: 1, shown: 0, why: 'growth' }] }), null, 'unknown fields are dropped (and an empty list is no clamp)');
  t.eq(O.fixClamp({ day: 'today', list: [{ field: 'atlas', sent: 3, shown: 2, why: 'limit' }] }), null, 'a clamp needs its UTC day');
}

/* ---------- words ---------- */

function testWords(t) {
  t.section('rank words');
  const O = ctx(t).engine.online;
  t.eq([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111, 112].map(O.ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th', '112th'], 'ordinals');
  const hist = [{ score: 36, misses: 0, n: 2 }, { score: 30, misses: 0, n: 9 }, { score: 28, misses: 0, n: 3 }, { score: 10, misses: 0, n: 20 }];
  t.eq(O.rankOf(hist, 28, 0), { rank: 12, better: 11, same: 3 }, 'competition ranks: 1 + the entries strictly better');
  t.eq(O.boardLine('daily', { total: 34, scores: hist }, 28, 0, { right: 6, n: 8 }), '34 played today; your 28 points (6 of 8 right) would share 12th.', 'the ONLINE.md line, with points');
  t.eq(O.boardLine('daily', { total: 34, scores: hist }, 29, 0, null), '34 played today; your 29 points would be 12th.', 'a score nobody has: "be", not "share"');
  t.ok(/would be the first/.test(O.boardLine('climb', { total: 0, scores: [] }, 4, 2)), 'an empty board');
  const ch = [{ score: 20, misses: 0, n: 1 }, { score: 20, misses: 1, n: 1 }, { score: 12, misses: 2, n: 4 }];
  t.eq(O.rankOf(ch, 20, 1).rank, 2, 'the Climb: height, then fewer misses');
  t.eq(O.boardLine('climb', { total: 6, scores: ch }, 12, 2), '6 climbers this week; your height 12 would share 3rd.', 'the Climb line');
  t.eq(O.placeLine('daily', { shown: true, rank: 12, shared: true }, 34), 'You share 12th of 34 today.', 'a posted place');
  t.eq(O.placeLine('climb', { shown: true, rank: 1, shared: false }, 1), 'You are 1st of 1 this week.', 'a posted Climb place');
}

/* ---------- the Daily: kept responses, the result, the verify job ---------- */

function playDaily(PX, rec, now, p, opts = {}) {
  const E = PX.engine, V = opts.V, plan = E.modes.start(rec, 'daily', { now, can: opts.can });
  let i = 0;
  for (let g = 0; g < 40; g++) {
    const s = E.modes.next(plan, rec, now + g * 1000);
    if (s.done || (opts.stopAfter && i >= opts.stopAfter)) break;
    const def = PX.ex.get(s.exId), item = gen(PX, def, s.seed, s.params), good = ((i * 7919 + 13) % 100) / 100 < p;
    const response = V.responseFor(def, item, good);
    const correct = !!def.score(item, response).correct;
    if (opts.void && i === 1 && !opts.voided) { opts.voided = true; E.modes.answer(plan, rec, s, { correct: false, outcome: 'stutter', voided: true, voidReason: 'stutter', response: null }, now + g * 1000); continue; }
    E.modes.answer(plan, rec, s, { correct, rt: 1500, response }, now + g * 1000);
    i++;
  }
  const res = E.modes.finish(plan, rec, now + 99000, { activeMs: 60000 });
  return { plan, res };
}
function testDaily(t, V, VAL) {
  t.section('the Daily');
  const PX = ctx(t), E = PX.engine, O = E.online, rec = record(PX), day = E.daily.day(T0);
  const { plan, res } = playDaily(PX, rec, T0, 0.7, { V, void: true });
  const D = plan.daily, q = copy(rec.online.queue[0]);
  t.ok(res.daily && !res.daily.partial && res.daily.scored, 'a whole scored attempt');
  t.ok(rec.online.queue.length === 1 && q.kind === 'daily' && q.key === day, 'it is queued once it is whole');
  t.eq(q.detail.items.map((x) => x.s), D.items.map((x) => x.seed), 'every dealt item in the date’s order, by its seed');
  t.ok(q.detail.ep === D.ep && q.detail.right === D.right && q.score === D.points, 'ep, right and the points (requests.md item 1)');
  t.ok(q.detail.items.every((x) => x.r !== null), 'every answered item keeps its response (a voided one came back and was answered)');
  const v = VAL.resultBody({ kind: 'daily', key: q.key, score: q.score, detail: q.detail, appVersion: '1.4.0' }, T0);
  t.ok(v.ok, 'the server’s validation takes it: ' + (v.message || ''));
  t.eq(V.verifyDaily(PX, { key: q.key, score: q.score, detail: q.detail }).status, 'ok', 'the verify job re-scores it as posted');
  const tamper = copy(q);
  tamper.score += 1;
  t.eq(V.verifyDaily(PX, { key: tamper.key, score: tamper.score, detail: tamper.detail }).status, 'flagged', 'a changed score is flagged (the check is real)');
  // a practice replay keeps nothing; an attempt left part-way is not queued, and goes on by seed later
  const r2 = record(PX);
  playDaily(PX, r2, T0, 0.5, { V, stopAfter: 3 });
  t.ok(r2.online.queue.length === 0 && Object.keys(r2.online.daily[day].ok).length === 3, 'part-way: three answers kept, nothing queued');
  playDaily(PX, r2, T0 + 3600e3, 0.5, { V });
  const q2 = r2.online.queue[0];
  t.ok(q2 && q2.detail.items.length === 8 && V.verifyDaily(PX, { key: q2.key, score: q2.score, detail: q2.detail }).status === 'ok', 'the attempt goes on and is queued whole: verify ok');
  playDaily(PX, r2, T0 + 7200e3, 0.9, { V });
  t.eq(r2.online.queue.length, 1, 'a practice round after it adds nothing');
  // answered partly on another device: the kept answers do not add up, so it is marked, never posted
  const r3 = record(PX);
  playDaily(PX, r3, T0, 0.5, { V, stopAfter: 2 });
  r3.online.daily = {};
  playDaily(PX, r3, T0 + 3600e3, 0.5, { V });
  t.ok(r3.online.queue.length === 0 && r3.online.sent['daily:' + day] && r3.online.sent['daily:' + day].status === 'other-device', 'answers missing here: marked other-device, not queued');
  // a device that cannot show one exercise posts the items it dealt
  const gone = E.daily.items(day)[3].exId, r4 = record(PX);
  playDaily(PX, r4, T0, 0.6, { V, can: (d) => d.id !== gone });
  const q4 = r4.online.queue[0];
  t.ok(q4 && q4.detail.items.length < 8 && V.verifyDaily(PX, { key: q4.key, score: q4.score, detail: q4.detail }).status === 'ok', 'fewer items dealt: verify ok');
}

/* ---------- "Post my results" off (M5) and a signed-out player's answers (RV-code L2) ---------- */

function testKept(t, V) {
  t.section('posting off; answers kept outside the record');
  const PX = ctx(t), E = PX.engine, O = E.online, day = E.daily.day(T0);
  const rec = record(PX);
  rec.online.token = 'A'.repeat(43);
  rec.online.player = { id: 'p1a2b3', nickname: 'Mira', publicProfile: false, postResults: false, donate: false, admin: false };
  playDaily(PX, rec, T0, 0.7, { V });
  t.ok(rec.online.queue.length === 0 && rec.online.sent['daily:' + day] && rec.online.sent['daily:' + day].status === 'kept',
    'signed in with Post my results off: the Daily ends kept on this device, never queued');
  const wk = E.climb.week(T0);
  playClimb(PX, rec, T0, 0.8, { V });
  t.ok(rec.online.queue.length === 0 && rec.online.sent['climb:' + wk + ':A'].status === 'kept', 'the Climb too');
  // signed out: the hook writes into the block it is given (js/ui/online.js keeps it in memory), the record stays as it was
  const r2 = newRecord(PX, T0), mem = O.blank();
  const off = E.modes.hook('answer', (plan, r, step, result, out, now) => { if (r === r2) O.capture(plan, r, step, result, out, now, mem); }, { id: 'online.capture.mem', order: 91 });
  try { playDaily(PX, r2, T0, 0.7, { V }); } finally { off(); }
  t.ok(!('online' in r2) && mem.queue.length === 1 && mem.queue[0].key === day, 'signed out: the Daily is queued in the given block, and the record has no online block');
  t.eq(V.verifyDaily(PX, { key: mem.queue[0].key, score: mem.queue[0].score, detail: mem.queue[0].detail }).status, 'ok', 'that result re-scores as ok');
  const merged = O.merge(mem, O.blank(), { newer: 'mine' });
  t.ok(merged.queue.length === 1 && Object.keys(merged.daily[day].ok).length === 8, 'a sign-in that starts takes the answers kept in memory into the block');
}

/* ---------- the Climb ---------- */

function playClimb(PX, rec, now, p, opts = {}) {
  const E = PX.engine, V = opts.V, plan = E.modes.start(rec, 'climb', { now, can: opts.can, attempt: opts.attempt });
  for (let g = 0; g < 60; g++) {
    const s = E.modes.next(plan, rec, now + g * 1000);
    if (s.done || (opts.stopAfter && g >= opts.stopAfter)) break;
    const def = PX.ex.get(s.exId), item = gen(PX, def, s.seed, s.params), good = ((g * 104729 + 7) % 100) / 100 < p;
    const response = V.responseFor(def, item, good);
    E.modes.answer(plan, rec, s, { correct: !!def.score(item, response).correct, rt: 1500, response }, now + g * 1000);
  }
  const res = E.modes.finish(plan, rec, now + 99000, { activeMs: 60000 });
  return { plan, res };
}
function testClimb(t, V, VAL) {
  t.section('the Climb');
  const PX = ctx(t), E = PX.engine, rec = record(PX), wk = E.climb.week(T0);
  const { res } = playClimb(PX, rec, T0, 0.8, { V });
  const q = copy(rec.online.queue.find((x) => x.kind === 'climb') || null);
  t.ok(res.climb && res.climb.complete && q && q.key === wk && q.attempt === 'A', 'a finished run is queued under its week and attempt');
  t.ok(q.score === res.climb.height && q.misses === res.climb.misses && q.detail.steps.length === q.score + q.misses, 'height, misses and every answered step');
  t.ok(VAL.resultBody({ kind: 'climb', key: q.key, score: q.score, detail: q.detail, appVersion: '1.4.0' }, T0).ok, 'the server’s validation takes it');
  t.eq(V.verifyClimb(PX, { key: q.key, attempt: q.attempt, score: q.score, misses: q.misses, detail: q.detail }).status, 'ok', 'the verify job replays it rung by rung');
  // a device without WebGL cannot show any of the pool's 3D exercises (js/ui/play.js canRun): it says so, all of them
  // (RV-online-1.4 M3: the verify job takes no other list), and the replay deals the same rungs
  const gl = V.climbCannot(PX, wk), r2 = record(PX);
  playClimb(PX, r2, T0, 0.8, { V, can: (d) => !gl.includes(d.id) });
  const q2 = r2.online.queue[0];
  t.ok(gl.length > 0 && q2 && JSON.stringify(q2.detail.cannot) === JSON.stringify(gl) && V.verifyClimb(PX, { key: q2.key, attempt: q2.attempt, score: q2.score, misses: q2.misses, detail: q2.detail }).status === 'ok',
    'a device without WebGL lists every 3D exercise of the pool (cannot: ' + gl.join(', ') + '), and the replay takes the same rungs: ok');
  const pick = { ...copy(q2.detail), cannot: [gl[0]] };
  t.eq(V.verifyClimb(PX, { key: q2.key, attempt: q2.attempt, score: q2.score, misses: q2.misses, detail: pick }).status, 'flagged', 'a hand-picked cannot list is flagged (the check is real)');
  const r3 = record(PX);
  playClimb(PX, r3, T0, 0.9, { V, stopAfter: 4 });
  t.ok(r3.online.queue.length === 0 && r3.online.climb[wk].A.length === 4, 'a run left part-way: kept, not queued');
  playClimb(PX, r3, T0 + 3600e3, 0.6, { V });
  const q3 = r3.online.queue[0];
  t.ok(q3 && V.verifyClimb(PX, { key: q3.key, attempt: q3.attempt, score: q3.score, misses: q3.misses, detail: q3.detail }).status === 'ok', 'it goes on and is queued whole: verify ok');
  const r4 = record(PX);
  for (const a of ['A', 'B', 'C']) playClimb(PX, r4, T0 + a.charCodeAt(0) * 1000, 0.5, { V });
  playClimb(PX, r4, T0 + 900000, 0.5, { V });
  t.eq(r4.online.queue.map((x) => x.attempt), ['A', 'B', 'C'], 'three attempts queued; a practice run after them is not');
}

/* ---------- an online challenge ---------- */

function testChallenge(t, V) {
  t.section('an online challenge');
  const PX = ctx(t), E = PX.engine, O = E.online, rec = record(PX), def = PX.ex.get('rotate');
  const params = {};
  def.dims.forEach((d) => { params[d.key] = Math.min(1, d.levels.length - 1); });
  if (def.variants) params.variant = def.variants[0];
  const spec = { exId: 'rotate', params, seed: 123456789, n: 8 };
  spec.code = V.encodeChallenge(PX, spec); // a real code (the verify job deals the items the code says: RV-online-1.4 M2)
  rec.online.play = { id: 'chal123', seed: spec.seed, n: spec.n, at: T0 };
  const seeds = O.challengeSeeds(spec.seed, spec.n), plan = E.modes.start(rec, 'free', { now: T0, exId: 'rotate', params, trials: 8 });
  let answered = 0;
  for (let g = 0; g < 20 && answered < 8; g++) {
    const s = E.modes.next(plan, rec, T0 + g);
    if (s.done) break;
    s.seed = seeds[answered]; // as js/ui/play.js deals a challenge
    const item = gen(PX, def, s.seed, s.params), response = V.responseFor(def, item, g % 3 !== 0);
    E.modes.answer(plan, rec, s, { correct: !!def.score(item, response).correct, rt: 900, response }, T0 + g);
    answered++;
  }
  const q = copy(O.challengeResult(rec.online, '1.4.0', T0));
  t.ok(q.kind === 'challenge' && q.key === 'chal123' && q.detail.items.length === 8, 'the result names the challenge and its items');
  t.eq(V.verifyChallenge(PX, { spec: JSON.stringify(spec), detail: q.detail, score: q.score }).status, 'ok', 'the verify job re-scores it');
  t.ok(O.enqueue(rec.online, O.challengeResult(rec.online, '1.4.0', T0)) && !O.enqueue(rec.online, O.challengeResult(rec.online, '1.4.0', T0)), 'queued once');
}

/* ---------- the queue's windows ---------- */

function testPrune(t) {
  t.section('the queue');
  const O = ctx(t).engine.online, o = O.blank(), DAY = 86400000;
  const now = Date.UTC(2026, 11, 17, 23, 0);
  o.queue = [{ kind: 'daily', key: '2026-12-16', score: 1, detail: {} }, { kind: 'daily', key: '2026-12-15', score: 1, detail: {} },
    { kind: 'climb', key: '2026-12-14', attempt: 'A', score: 1, detail: {} }, { kind: 'climb', key: '2026-12-07', attempt: 'A', score: 1, detail: {} },
    { kind: 'challenge', key: 'old1', score: 1, detail: {}, at: now - 16 * DAY }, { kind: 'challenge', key: 'new1', score: 1, detail: {}, at: now - DAY }];
  O.prune(o, now);
  t.eq(o.queue.map(O.nameOf), ['daily:2026-12-16', 'climb:2026-12-14:A', 'challenge:new1'], 'only results the server would still take (a day either way; this week; 15 days)');
  t.ok(O.dates.dailyOpen('2026-12-18', now) && !O.dates.dailyOpen('2026-12-19', now), 'a local date a day ahead of UTC is open');
  t.ok(O.dates.climbOpen('2026-12-21', Date.UTC(2026, 11, 20, 23)) && O.dates.climbOpen('2026-12-14', Date.UTC(2026, 11, 21, 12)) && !O.dates.climbOpen('2026-12-14', Date.UTC(2026, 11, 22, 12)),
    'a Climb week: from a day before its Monday to a day after its Sunday');
  for (let i = 0; i < 50; i++) O.markSent(o, 'daily:2026-11-' + String(1 + (i % 28)).padStart(2, '0') + (i >= 28 ? '' : ''), { at: i, status: 'posted' });
  t.ok(Object.keys(o.sent).length <= 40, 'marks are capped');
}

/* ---------- the donation ---------- */

function testTrim(t) {
  t.section('the data donation');
  const O = ctx(t).engine.online;
  const rows = Array.from({ length: 20000 }, (_, i) => [1797000000 + i, 3, 1, 1234, 2147483648 + i, i % 2, 1500, null, 600, 2, 1, 2, null, 0, 0, 1, 1, 0]);
  const pooled = { format: 'parallax-pooled', formatVersion: 2, app: '1.4.0', trials: rows, nickname: 'Mira', device: { ua: 'x' }, sessions: [] };
  const r = O.trim(pooled, 512 * 1024), size = O.bytes(JSON.stringify({ data: r.data }));
  t.ok(size <= 512 * 1024 && r.kept < 20000 && r.kept > 1000, 'at most 512 KB: ' + size + ' bytes, ' + r.kept + ' of 20000 trials');
  t.eq(r.data.trials[r.data.trials.length - 1], rows[rows.length - 1], 'the newest answers are the ones kept');
  t.ok(!('nickname' in r.data) && !('device' in r.data) && r.data.donated.of === 20000, 'no nickname, no device facts; the cut is noted');
  t.eq(O.trim({ format: 'parallax-pooled', trials: rows.slice(0, 10) }, 512 * 1024).kept, 10, 'a small export goes whole');
  t.eq(O.bytes('aé€😀'), 1 + 2 + 3 + 4, 'bytes are counted as UTF-8');
}

/* ---------- invitations ---------- */

function testHome(t) {
  t.section('the Home card');
  const PX = ctx(t), O = PX.engine.online, rec = record(PX);
  t.ok(!O.homeDue(rec, T0, true), 'not before a first session (the two-minute start stays clean)');
  rec.sessions.push({ id: 's1', start: T0, end: T0 + 60000, mode: 'check', trials: 20 });
  t.ok(!O.homeDue(rec, T0, true), 'a Spatial Check is not a session for it');
  rec.sessions.push({ id: 's2', start: T0, end: T0 + 60000, mode: 'train', trials: 12 });
  t.ok(O.homeDue(rec, T0, true), 'after a first training session');
  t.ok(!O.homeDue(rec, T0, false), 'never with invitations off');
  delete rec.online;
  t.ok(O.homeDue(rec, T0, true), 'a record that never went online (no online block) gets it too');
  rec.onlineAsk = { at: T0, home: 'later' };
  t.ok(!O.homeDue(rec, T0, true), 'Later ends it (once)');
  rec.onlineAsk = { at: T0, off: true };
  t.ok(!O.homeDue(rec, T0, true), 'Don’t ask again ends it');
  delete rec.onlineAsk;
  rec.online = O.blank(); rec.online.token = 'A'.repeat(43);
  t.ok(!O.homeDue(rec, T0, true), 'never signed in');
}

function testAsk(t) {
  t.section('onlineAsk (the invitations’ answers)');
  const O = ctx(t).engine.online;
  t.eq(O.fixAsk(undefined), undefined, 'none given: no field');
  t.eq(O.fixAsk({ at: 5 }), undefined, 'a field with no answer left leaves the record');
  t.eq(O.fixAsk({ at: 5, off: true, home: 'later', extra: 1 }), { at: 5, off: true, home: 'later' }, 'the answers, nothing else');
  t.eq(O.fixAsk({ at: 5, off: 'yes', home: 'maybe' }), undefined, 'unknown answers are dropped');
  t.eq(O.mergeAsk(undefined, { at: 3, off: true }), { at: 3, off: true }, 'two tabs: an answer in either is kept');
  t.eq(O.mergeAsk({ at: 9, home: 'later' }, { at: 3, off: true }), { at: 9, home: 'later' }, 'two answers: the later one');
  t.eq(O.mergeAsk(undefined, undefined), undefined, 'none in either: no field');
}

/* ---------- two tabs ---------- */

function testMerge(t) {
  t.section('two tabs');
  const O = ctx(t).engine.online, a = O.blank(), b = O.blank();
  a.at = 10; a.token = 'A'.repeat(43); a.player = { id: 'p1', nickname: 'Mira', publicProfile: false, postResults: true, donate: false, admin: false };
  b.at = 20; // signed out later in the other tab
  a.daily['2026-12-17'] = { ep: 3, r: { 2200000001: 1 }, ok: { 2200000001: 1 } };
  b.daily['2026-12-17'] = { ep: 3, r: { 2200000002: 0 }, ok: { 2200000002: 0 } };
  a.queue = [{ kind: 'daily', key: '2026-12-16', attempt: '', score: 3, misses: 0, detail: {}, app: '1.4.0', at: 1 }];
  b.sent['climb:2026-12-14:A'] = { at: 5, status: 'posted' };
  b.queue = [{ kind: 'climb', key: '2026-12-14', attempt: 'A', score: 3, misses: 2, detail: {}, app: '1.4.0', at: 2 }];
  a.pending = { nonce: 'a'.repeat(64), t: 30 }; b.pending = { nonce: 'b'.repeat(64), t: 40 };
  b.bye = 'C'.repeat(43);
  const m = O.merge(a, b, { newer: 'mine' });
  t.ok(m.token === null && m.player === null && m.at === 20, 'the account from its latest change (a sign-out wins over an older sign-in)');
  t.eq(Object.keys(m.daily['2026-12-17'].ok).sort(), ['2200000001', '2200000002'], 'kept responses from both tabs');
  t.eq(m.queue.map(O.nameOf), ['daily:2026-12-16'], 'queues joined, a result one tab posted is not posted again');
  t.ok(m.pending.nonce === 'b'.repeat(64) && m.bye === 'C'.repeat(43), 'the sign-in started last; a sign-out still to finish');
  t.eq(O.merge(undefined, undefined, { newer: 'mine' }), undefined, 'neither tab went online: no block');
  const only = O.blank();
  only.at = 3; only.token = 'D'.repeat(43); only.player = { id: 'p2', nickname: null, publicProfile: false, postResults: true, donate: false, admin: false };
  only.consent = { pid: 'p2', publicProfile: true, donate: false };
  const m2 = O.merge(copy(only), undefined, { newer: 'mine' });
  t.ok(m2 && m2.token === 'D'.repeat(43) && m2.consent.pid === 'p2', 'one tab went online: its block, account and consent, whichever tab is newer');
  const other = O.blank();
  other.at = 1; other.consent = { pid: 'p9', publicProfile: true, donate: true };
  const m3 = O.merge(copy(only), other, { newer: 'mine' });
  t.ok(m3.consent && m3.consent.pid === 'p2', 'the consent kept is the one for the merged account’s player');
}

/* ---------- the profile snapshot ---------- */

function testSnapshot(t, VAL) {
  t.section('the profile snapshot');
  const PX = ctx(t), E = PX.engine, rec = record(PX);
  rec.game = rec.game || {};
  const def = PX.ex.get('rotate');
  rec.ex.rotate = { ...E.est.get(rec, def, {}, T0), mu: 0.4, sd: 0.6, n: 40, nRight: 30, last: T0 };
  rec.achievements = { firstSession: '2026-12-17' };
  const s = E.online.snapshot(rec, T0);
  t.ok(s.abilities && s.abilities.Vz && s.abilities.Vz.lo <= s.abilities.Vz.level && s.abilities.Vz.level <= s.abilities.Vz.hi, 'levels by ability with ranges: ' + JSON.stringify(s.abilities));
  t.ok(!('VB' in (s.abilities || {})), 'never the verbal control');
  t.eq(s.achievements, ['firstSession'], 'achievement ids');
  const v = VAL.snapshot(copy(s));
  t.ok(v.ok, 'the server takes it: ' + (v.message || ''));
  t.ok(!JSON.stringify(s).match(/assess|check|probe/i), 'no Spatial Check number in it (rule 10)');
}

/* ---------- the store: the session token is never exported ---------- */

function testSecret(t) {
  t.section('the store: secret');
  const e = t.env({ now: T0 }), PX = e.PX, S = PX.core.store;
  S.field('online', () => ({ token: null }), (x) => (x && typeof x === 'object' ? x : undefined));
  S.exportRule('online', { secret: true, pooled: false });
  S.state.online = { token: 'T'.repeat(43) };
  S.state.settings.exportDevice = true;
  t.ok(!S.exportJSON().includes('T'.repeat(43)) && !S.exportJSON({ device: true }).includes('"online"'), 'never in a backup, with device details on or off');
  t.ok(!('online' in S.pooled({ device: true, nickname: true })), 'never in the community export');
  const log = [];
  S.guard(JSON.parse(S.exportJSON()), log);
  t.ok(!log.includes('online'), 'a backup without it is no repair');
  // registered as js/ui/online.js registers it (RV-code-1.4 L1 and L2): everywhere, with no default
  const e2 = t.env({ now: T0 }), S2 = e2.PX.core.store;
  const before = JSON.stringify(S2.state);
  S2.field('online', () => undefined, (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : undefined));
  S2.exportRule('online', { secret: true, pooled: false });
  S2.field('onlineAsk', () => undefined, (x) => (x && x.off === true ? { at: x.at || 0, off: true } : undefined));
  S2.exportRule('onlineAsk', { pooled: false });
  t.eq(JSON.stringify(S2.state), before, 'a record that never went online stays exactly as it was (no block, no answers)');
  const log2 = [];
  const g = S2.guard(JSON.parse(before), log2);
  t.ok(!log2.length && JSON.stringify(g) === before, 'loading it again: no repair, nothing added');
  S2.state.online = { token: 'T'.repeat(43) };
  S2.state.onlineAsk = { at: 1, off: true };
  const bk = S2.exportJSON({ device: true });
  t.ok(!bk.includes('T'.repeat(43)) && JSON.parse(bk).onlineAsk.off === true, 'a backup: never the block (the token), always the invitations’ answers');
  t.ok(!('onlineAsk' in S2.pooled({ device: true, nickname: true })), 'the community export carries neither');
}

/* ---------- js/core/net.js: where online runs, the nonce, its SHA-256, the start address ---------- */

function netOf(t, o) {
  const sb = { console, Uint8Array, Promise };
  sb.window = sb; sb.self = sb; sb.top = sb;
  sb.location = { origin: o.origin, protocol: o.origin.slice(0, o.origin.indexOf(':') + 1), pathname: o.path || '/Parallax/' };
  sb.document = { querySelector: () => (o.single ? null : {}), body: null };
  if (o.crypto !== false) sb.crypto = webcrypto;
  if (o.test) sb.PX_ONLINE_TEST = { base: o.test };
  vm.createContext(sb);
  for (const f of ['js/core/px.js', 'js/core/net.js']) vm.runInContext(fs.readFileSync(path.join(t.root, f), 'utf8'), sb, { filename: f });
  return sb.PX.core.net;
}
async function testNet(t) {
  t.section('js/core/net.js');
  const base = 'http://127.0.0.1:8787', N = netOf(t, { origin: 'http://127.0.0.1:5000', path: '/Parallax/index.html', test: base });
  t.ok(N.where().on === true && N.where().why === 'ok', 'a local test origin with the switch: online runs');
  const n1 = N.nonce(), n2 = N.nonce();
  t.ok(/^[0-9a-f]{64}$/.test(n1) && n1 !== n2, 'a nonce: 32 random bytes as 64 lowercase hex, a new one each time');
  const nh = await N.sha256Hex(n1);
  t.eq(nh, createHash('sha256').update(n1, 'utf8').digest('hex'), 'its SHA-256 as 64 lowercase hex, as any SHA-256 gives it');
  const u = new URL(N.signInUrl(nh));
  t.ok(u.origin === base && u.pathname === '/v1/auth/discord/start', 'the start address is on the Worker');
  t.ok(u.searchParams.get('nh') === nh && u.searchParams.get('ret') === '/Parallax/index.html', 'it carries nh and ret (this page’s path)');
  t.ok(!u.searchParams.get('nonce') && !u.search.includes(n1), 'never the nonce itself');
  t.eq(N.signInUrl('nothex'), null, 'no start address without a proper hash');
  const N2 = netOf(t, { origin: 'http://127.0.0.1:5000', test: base, crypto: false });
  t.ok(N2.where().on === false && N2.where().why === 'browser' && N2.nonce() === null, 'without WebCrypto online stays off (and shows nothing)');
  const N3 = netOf(t, { origin: 'https://example.org', test: base });
  t.ok(N3.where().on === false && N3.where().why === 'origin', 'another origin: off (the website line)');
  const N4 = netOf(t, { origin: 'https://mighty-iq.github.io' });
  t.ok(N4.where().why === 'no-address' && N4.signInUrl('a'.repeat(64)) === null, 'the live origin with no Worker address yet: nothing');
}

/* ---------- the privacy notice in the app ---------- */

function testPrivacy(t) {
  t.section('the privacy notice');
  const doc = fs.readFileSync(path.join(t.root, 'docs/privacy.md'), 'utf8'), src = fs.readFileSync(path.join(t.root, 'js/ui/online.js'), 'utf8');
  const docHeads = [...doc.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim()).filter((x) => x !== 'Changes');
  const block = src.slice(src.indexOf('var PRIVACY = ['), src.indexOf('function privacy()'));
  const appHeads = [...block.matchAll(/^\s{4}\['([^']+)', \[/gm)].map((m) => m[1]);
  t.eq(appHeads, docHeads, 'the app’s notice has docs/privacy.md’s sections, in its order');
  t.ok(/IP address/.test(block) && /Spatial Check results never go online/.test(block) && /not legal advice/.test(block) && /minimum age/.test(block), 'the key lines are in the app');
  // "Your choices", word for word (M5: the Settings line on Post my results says what the notice says)
  const postOff = (/var POST_OFF = '([^']+)';/.exec(src) || [])[1] || '';
  const app = block.replace(/'Post my results off: ' \+ POST_OFF/, () => JSON.stringify('Post my results off: ' + postOff)).replace(/’/g, '\'');
  const lines = (head) => {
    const sec = doc.slice(doc.indexOf('## ' + head), doc.indexOf('\n## ', doc.indexOf('## ' + head) + 3));
    return sec.split('\n').slice(1).join('\n').split(/\n(?=- )|\n\n/).map((x) => x.replace(/^- /, '').replace(/\*\*/g, '').replace(/\s*\n\s*/g, ' ').replace(/’/g, '\'').trim()).filter(Boolean);
  };
  const choices = lines('Your choices'), fair = lines('Fair play');
  t.ok(choices.length >= 5 && fair.length >= 1, 'the notice lists the choices (' + choices.length + ') and says how fair play works');
  const missing = (ls) => ls.filter((l) => !app.includes(l.replace(/"/g, '\\"')) && !app.includes(l));
  t.eq(missing(choices), [], 'every choice of docs/privacy.md is in the app word for word');
  t.eq(missing(fair), [], 'docs/privacy.md’s Fair play is in the app word for word');
  const hint = (/var POST_HINT = '([^']+)' \+ POST_OFF/.exec(src) || [])[1] || '';
  t.ok(hint.endsWith('Off: ') && postOff.length > 10, 'the Settings line on Post my results ends with the notice’s own words');
}
