/* 1.4.2 (docs/dev/v1.4/HARD.md): the faster climb, Hard mode and elite that shows up, on the real exercises.
   - what did not change: a settled player in Normal or Relaxed, no elite switch on, is dealt exactly what 1.4.1 dealt
     (fixtures/hard-141.json, written with 1.4.1's engine by fixtures/hard-lib.mjs)
   - the faster climb: big steps until the second miss or the 30th answer, a new exercise's start from the others or from
     the other screen class, its first item still an easy one; Speed's rating, check tasks and config.start.on = false as
     before; simulated strong players reach their level in a fraction of the answers, weak ones meet hardly more hard items
   - Hard: one warm-up, no easy items, stretch items further out, success at its target, bests as reachable as in Normal,
     the style kept with the session and logged as an event; the Daily, the Climb and the Spatial Check deal the same
   - elite: the gate by style, a slot in every second session, never a pinned or a DAT-style format's slot, "Play elite now"
     with elite target items from the first, the offer in Hard */
import fs from 'node:fs';
import { SharedStorage } from './run.mjs';
import { newRecord, playSession } from './fixtures/learner.mjs';
import { FIXTURE, digests, settledRecord } from './fixtures/hard-lib.mjs';

const DAY = 86400000, T0 = Date.UTC(2026, 11, 26, 9, 0, 0);
const sig = (x) => 1 / (1 + Math.exp(-x));
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const clone = (x) => JSON.parse(JSON.stringify(x));

// The rating whose level is L on the exercise (past 100 allowed).
function muAt(PX, def, L) {
  const E = PX.engine, r = E.model.range(def), g = E.model.refChance(def);
  let lo = -14, hi = 18;
  for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (1 + 99 * ((E.est.bRef(def, m) - r.min) / (r.max - r.min)) < L) lo = m; else hi = m; }
  void g;
  return (lo + hi) / 2;
}
function rated(PX, rec, id, L, o = {}) {
  const def = PX.ex.get(id), n = o.n === undefined ? 200 : o.n;
  rec.ex[id] = Object.assign({ mu: muAt(PX, def, L), sd: o.sd || 0.3, n, nRight: Math.round(0.8 * n), last: o.last === undefined ? T0 - 3 * DAY : o.last, snap: [] }, { seen: {}, best: {}, hist: [] });
  return rec.ex[id];
}
// Answers of a fixed ability per exercise (levels L[id], else L.all), slips 3 %.
function answers(PX, seed, L, slips = 0.03) {
  const r = PX.rng(PX.rng.hash('hard-test', seed)), th = {};
  return (def, step) => {
    if (th[def.id] === undefined) th[def.id] = muAt(PX, def, L[def.id] === undefined ? L.all : L[def.id]);
    const g = def.chance(step.params), k = sig(th[def.id] - def.difficulty(step.params));
    return { correct: r.chance((1 - slips) * (g + (1 - g) * k) + slips * g), rt: 3000, k };
  };
}
const kinds = (steps) => { const o = {}; steps.forEach((x) => { o[x.step.kind] = (o[x.step.kind] || 0) + 1; }); return o; };

export async function run(t) {
  const c = t.context();
  t.ok(!c.loadErrors.length, 'every pure file loads: ' + c.loadErrors.slice(0, 2).join(' | '));
  unchanged(t, c.PX);
  numbers(t, c.PX);
  climb(t, t.context().PX);
  hard(t, t.context().PX);
  fixed(t, t.context().PX);
  elite(t, t.context().PX);
  now(t, t.context().PX);
  sims(t);
  persist(t);
}

/* ---------- what did not change ---------- */

function unchanged(t, PX) {
  t.section('Normal and Relaxed deal what 1.4.1 dealt');
  const was = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')), is = digests(PX);
  for (const id of Object.keys(was)) t.eq(is[id], was[id], `${id}: ${was[id].n} answers of settled players, item for item (items, seeds, kinds, targets, levels, bests)`);
}

/* ---------- the numbers ---------- */

function numbers(t, PX) {
  t.section('targets by style');
  const M = PX.engine.model, C = PX.engine.config, K = (kind, k, g) => M.kindTarget(kind, k, g);
  t.eq([M.isHard('stretch'), M.isHard('balanced'), M.isHard('comfortable'), M.isHard(undefined)], [true, false, false, false], 'the style stretch is Hard mode');
  for (const [s, st, early] of [['comfortable', 0.5, 0.65], ['balanced', 0.5, 0.65], ['stretch', 0.4, 0.5]]) {
    const k = M.styleK(s);
    t.eq([K('stretch', k, 0), K('stretch1', k, 0)], [st, early], `${s}: a stretch item at ${st} above chance, an early one at ${early}`);
    t.eq(K('stretch', k, 0.25), M.target(0.25, st), `${s}: the same above a guess of one in four`);
  }
  t.eq(['comfortable', 'balanced', 'stretch'].map((s) => M.reachK(M.styleK(s))), [C.levelRef, C.levelRef, 0.6], 'a block of ten counts for a best at the level reference, in Hard at 0.60');
  t.eq([0.55, 0.7, 0.85].map((k) => Math.round(100 * M.target(0.25, k) + 1e-6)), [66, 78, 89], 'four options: 66, 78 and 89 % right');
  // a plateau change that aims higher moves the target, not the stretch gap (engine reviews of 1.4.2, P2)
  t.eq([M.kindTarget('stretch', 0.55, 0.25, 0.7), M.kindTarget('stretch1', 0.55, 0.25, 0.7), M.kindTarget('target', 0.55, 0.25, 0.7)].map((x) => +x.toFixed(4)), [0.625, 0.7375, 0.6625], 'aiming higher in Normal: stretch items at 0.50 above chance as in 1.4.1');
  t.near(M.timedK(), 0.7, 1e-12, 'every deadline settles at 0.70 above chance');
}

/* ---------- the faster climb ---------- */

function climb(t, PX) {
  t.section('the faster climb');
  const E = PX.engine, S = E.config.start, fold = PX.ex.get('fold'), fresh = () => newRecord(PX, T0), prior = E.est.prior(fold);
  // steps: from a belief at least 1.4 wide until the second miss, or the 30th answer
  const rec = fresh(), item = { b: prior.mu, g: 0.25 }, sds = [];
  const answer = (r, ok, o = {}) => { const st = E.est.get(r, fold, {}); const d = E.est.drift(st, 1, 0).sd; E.est.rate(r, fold, { }, ok, T0, Object.assign({ b: item.b, g: item.g }, o)); return { was: st, d, is: E.est.get(r, fold, {}) }; };
  let same = true;
  [1, 1, 0, 1, 1, 1, 0, 1, 1].forEach((ok, i) => {
    const x = answer(rec, !!ok), wide = x.was.n - x.was.nRight <= S.misses, from = wide ? Math.max(x.d, S.sd) : x.d;
    const p = E.est.post(x.was.mu, from, item.b, item.g, !!ok);
    if (Math.abs(p.mu - x.is.mu) > 1e-9 || Math.abs(p.sd - x.is.sd) > 1e-9) same = false;
    sds.push(+x.is.sd.toFixed(2));
  });
  t.ok(same, `every answer updates from a belief at least ${S.sd} wide while there is at most one miss, from its own after the second (spread ${sds.join(' ')})`);
  t.ok(sds[2] < 1.4 && sds[8] < sds[5], 'the stored spread is the update\'s own: it narrows once the second miss is in');
  t.eq([[5, 5], [6, 5], [7, 5], [29, 29], [30, 30], [0, 0]].map(([n, r]) => E.est.climbing(fold, { n, nRight: r }, {})), [true, true, false, true, false, true], 'climbing: at most one miss and under 30 answers');
  t.eq([E.est.climbing(fold, { n: 3, nRight: 3 }, { timed: true }), E.est.climbing(PX.ex.get('patterns'), { n: 3, nRight: 3 }, {})], [false, false], 'never Speed\'s rating nor a check task');
  // the start: the plain prior for a newcomer, near the others for a player
  const so = (r, d, o) => E.est.startOf(r, d, o || {});
  t.eq(so(fresh(), fold), { mu: prior.mu, sd: prior.sd, from: 'prior' }, 'a newcomer starts on the plain prior');
  const two = fresh(); rated(PX, two, 'nets', 80); rated(PX, two, 'spin', 80); rated(PX, two, 'views', 80, { n: 19 });
  t.eq(so(two, fold).from, 'prior', 'two exercises with 20 answers and one with 19 are not enough');
  const st3 = fresh(); rated(PX, st3, 'nets', 80); rated(PX, st3, 'spin', 80); rated(PX, st3, 'hidden', 80);
  const s3 = so(st3, fold), lv = (def, mu) => E.est.level(def, { mu, sd: 0.3, n: 50 }, { settings: false }).exact;
  t.ok(s3.from === 'others' && s3.sd === S.sd && lv(fold, s3.mu) > 55 && lv(fold, s3.mu) < 72, `three at level 80: Fold starts at level ${lv(fold, s3.mu).toFixed(0)}`);
  const weak = fresh(); ['nets', 'spin', 'hidden', 'views'].forEach((id) => rated(PX, weak, id, 3));
  t.eq(so(weak, fold).from, 'prior', 'never below the plain prior');
  const track = PX.ex.get('track'), wideRange = so(st3, track), hts = ['nets', 'spin', 'hidden'].map((id) => st3.ex[id].mu - E.model.range(PX.ex.get(id)).min);
  t.near(wideRange.mu, E.model.range(track).min + mean(hts) - S.marginB, 1e-9, 'an exercise with a much wider range (Track) starts by height above its easiest item, not by its share of the range');
  // the other screen class
  const scr = fresh(); rated(PX, scr, 'track', 60); scr.ex.track.small = undefined;
  const sd = so(scr, track, { display: 'small' });
  t.near(sd.mu, scr.ex.track.mu - S.display, 1e-9, 'an exercise rated per screen class starts half a logit below the other class');
  t.eq([sd.from, so(st3, fold, { timed: true }).from, so(st3, PX.ex.get('patterns'), {}).from], ['display', 'prior', 'prior'], 'Speed\'s rating and check tasks start on the plain prior');
  // the first item is still an easy one; the first answer then starts from the others
  const r1 = clone(st3), p = playSession(PX, r1, null, 'train', { now: T0, minutes: 5, display: 'large', pin: 'fold', count: 1 }, 0, { respond: answers(PX, 1, { all: 80 }) });
  const f = p.steps[0].step, before = lv(fold, prior.mu);
  t.ok(f.b <= E.model.range(fold).min + 1 && before < 5 && lv(fold, E.est.get(r1, fold, {}).mu) > 50, `a strong player's first Fold item is an easy one (difficulty ${f.b.toFixed(2)}); after ${p.steps.length} items the level is ${lv(fold, r1.ex.fold.mu).toFixed(0)}`);
  const miss = clone(st3); E.est.rate(miss, fold, {}, false, T0, { b: E.model.range(fold).min, g: 0.25 });
  const hit = clone(st3); E.est.rate(hit, fold, {}, true, T0, { b: E.model.range(fold).min, g: 0.25 });
  t.ok(miss.ex.fold.mu < s3.mu - 0.5 && hit.ex.fold.mu >= s3.mu - 1e-9, `a miss on that first item counts against the start (level ${lv(fold, miss.ex.fold.mu).toFixed(0)}), a right answer keeps it`);
  // off: the rating of 1.4.1
  const off = t.context().PX; off.engine.configure({ start: { on: false } });
  const ro = newRecord(off, T0), fo = off.ex.get('fold'); let m = { mu: prior.mu, sd: prior.sd }, eq = true;
  [1, 1, 1, 0, 1].forEach((ok) => { off.engine.est.rate(ro, fo, {}, !!ok, T0, { b: -1, g: 0.25 }); m = off.engine.est.post(m.mu, off.engine.est.drift(m, 1, 0).sd, -1, 0.25, !!ok); if (Math.abs(m.mu - ro.ex.fold.mu) > 1e-9) eq = false; });
  t.ok(eq, 'config.start.on = false: the rating of 1.4.1');
}

/* ---------- Hard mode ---------- */

function hard(t, PX) {
  t.section('Hard mode');
  const E = PX.engine, SCH = E.schedule, M = E.model;
  const play = (style, seed, n = 14, o = {}) => {
    const rec = settledRecord(PX, seed, style), L = {};
    PX.ex.list('train').forEach((d) => { L[d.id] = Math.max(8, Math.min(75, 1 + 99 * ((E.est.bRef(d, (rec.ex[d.id].small || rec.ex[d.id]).mu) - M.range(d).min) / (M.range(d).max - M.range(d).min)))); });
    const out = [], respond = answers(PX, 'h' + seed, L);
    PX.ex.list('train').forEach((d) => { const mu = muAt(PX, d, L[d.id]); rec.ex[d.id].mu = mu; if (rec.ex[d.id].small) rec.ex[d.id].small.mu = mu; });
    for (let s = 0; s < n; s++) out.push(playSession(PX, rec, null, 'train', Object.assign({ now: T0 + s * DAY, minutes: 12, display: 'small' }, o), s, { respond }));
    return { rec, ps: out, steps: [].concat(...out.map((p) => p.steps)) };
  };
  const H = play('stretch', 11), N = play('balanced', 11), kh = kinds(H.steps), kn = kinds(N.steps);
  t.eq([kh.easy || 0, kn.easy > 0], [0, true], `no easy items in Hard (${JSON.stringify(kh)}); Normal has them (${JSON.stringify(kn)})`);
  t.ok(H.ps.every((p) => p.steps.filter((x) => x.step.kind === 'warmup').length === 1) && N.ps.every((p) => p.steps.filter((x) => x.step.kind === 'warmup').length === 2), 'one warm-up opens a Hard session, two a Normal one');
  t.ok((kh.fluency || 0) > 0, `where Speed is open the deck still holds its timed item (${kh.fluency})`);
  const four = (steps) => steps.filter((x) => x.step.kind === 'target' && x.step.g === 0.25), rate = (a) => mean(a.map((x) => +x.res.correct));
  const rh = rate(four(H.steps)), rn = rate(four(N.steps));
  t.ok(rh > 0.6 && rh < 0.72 && rn > 0.72 && rn < 0.84, `four options, target items: ${(100 * rh).toFixed(0)} % right in Hard (n ${four(H.steps).length}), ${(100 * rn).toFixed(0)} % in Normal`);
  t.ok(H.steps.every((x) => x.step.stage >= 3), 'mixed from the start: every run at interleaving stage 3 or later');
  // Hard only reads the stored stage as 3 or more: nothing of it stays behind in Normal (review B, B6)
  const stages = (style) => { const r = settledRecord(PX, 14, style); r.train.stage = {}; const def = PX.ex.get('fold'); return [0, 1, 2, 3].map(() => [SCH.stageUp(r, def, style, { display: 'small' }), r.train.stage.fold]); };
  t.eq([stages('balanced'), stages('stretch')], [[[2, 2], [3, 3], [4, 4], [5, 5]], [[0, 2], [0, 3], [4, 4], [5, 5]]], 'a stage up raises the stored stage by one in both; Hard says so once it is past 3');
  const back = (style, stored) => { const r = settledRecord(PX, 15, style); r.train.stage = { fold: stored }; let b = null; for (let i = 0; i < E.config.stages.switchWindow; i++) b = SCH.switchNote(r, 'fold', false, 0.8, style); return [b, r.train.stage.fold]; };
  t.eq([back('stretch', 2), back('stretch', 4), back('balanced', 2), back('balanced', 1)], [[false, 2], [true, 3], [true, 1], [false, 1]], 'a step back only where it changes the stage in force');
  // bests stay reachable: the share of whole blocks that count
  const share = (R) => { const b = [].concat(...R.ps.map((p) => Object.values(p.plan.blocks).flat())); return { n: b.length, k: mean(b.map((x) => +x.reached)) }; };
  const sh = share(H), sn = share(N);
  t.ok(sh.n > 40 && sh.k > 0.67 * sn.k && sh.k < 1.6 * sn.k, `blocks of ten that count for a best: ${(100 * sh.k).toFixed(0)} % in Hard, ${(100 * sn.k).toFixed(0)} % in Normal`);
  // the session keeps the style, the change is an event
  t.ok(H.rec.sessions.every((s) => s.style === 'stretch') && N.rec.sessions.every((s) => s.style === undefined), 'a session keeps its style when it is not Normal');
  const rec = newRecord(PX, T0);
  t.eq(SCH.style(rec), 'balanced', 'Normal by default');
  t.eq([SCH.setStyle(rec, 'nonsense', T0).ok, SCH.setStyle(rec, 'balanced', T0), rec.events.rows.length], [false, { ok: true, changed: false, event: null }, 0], 'an unknown style is refused, the same one changes nothing');
  const r = SCH.setStyle(rec, 'stretch', T0, 'today');
  t.eq([r.changed, rec.train.style, E.events.list(rec, { kind: 'style' }).map((e) => e.data)], [true, 'stretch', [{ to: 'stretch', from: 'balanced', via: 'today' }]], 'a change is stored and logged');
  // Speed's level falls with its deadline, so Speed and Train's timed items keep Normal's target in every style (S1)
  const sp = (style) => { const r = settledRecord(PX, 13, style), p = playSession(PX, r, null, 'speed', { now: T0, minutes: 5, display: 'small', exId: 'spin' }, 0, { respond: answers(PX, 6, { all: 55 }) });
    return { rows: p.steps.map((x) => [x.step.key, x.step.deadlineMs, x.step.target, x.step.kind]), k: p.plan.k, style: r.sessions[0].style }; };
  const sN = sp('balanced'), sH = sp('stretch'), sR = sp('comfortable');
  t.ok(sH.rows.length > 20 && sH.k === 0.7 && sH.style === undefined && JSON.stringify(sH.rows) === JSON.stringify(sN.rows) && JSON.stringify(sR.rows) === JSON.stringify(sN.rows), `Speed deals the same items and deadlines in every style (${sH.rows.length} items)`);
  const flu = H.steps.filter((x) => x.step.kind === 'fluency');
  t.ok(flu.length > 0 && flu.every((x) => Math.abs(x.step.target - M.target(x.step.g, 0.7)) < 1e-9 && Math.abs(x.out.fluency.target - M.target(x.step.g, 0.7)) < 1e-9), `and Hard's timed items in Train aim at it too (${flu.length})`);
  // Path keeps its rule; practice on a check task has no easy items either
  const rp = settledRecord(PX, 12, 'stretch'), pp = playSession(PX, rp, null, 'path', { now: T0, minutes: 8, display: 'large', exId: 'fold' }, 0, { respond: answers(PX, 5, { all: 60 }) });
  t.ok(pp.steps.length > 20 && !kinds(pp.steps).easy && pp.fin.path && pp.fin.path.exId === 'fold', `Path in Hard: ${pp.steps.length} items of its stages, none easy`);
}

/* ---------- what stays the same for everyone ---------- */

function fixed(t, PX) {
  t.section('the Daily, the Climb and the Spatial Check ignore the style');
  const E = PX.engine;
  const items = (style, mode, o) => {
    const rec = settledRecord(PX, 21, style); let now = T0; const plan = E.modes.start(rec, mode, Object.assign({ now, display: 'large' }, o || {})), out = [];
    if (plan.unavailable) return plan.unavailable;
    for (let i = 0; i < 90; i++) { const s = E.modes.next(plan, rec, now); if (s.done) break; now += 5000; out.push([s.exId, s.key, s.seed, s.kind].join('|')); E.modes.answer(plan, rec, s, { correct: i % 7 !== 6, rt: 3000 }, now); }
    return out;
  };
  for (const mode of ['daily', 'check'].concat(E.modes.MODES.climb ? ['climb'] : [])) {
    const a = items('balanced', mode), b = items('stretch', mode);
    t.ok(Array.isArray(a) && a.length >= 8, `${mode}: ${Array.isArray(a) ? a.length + ' items' : a}`);
    t.eq(b, a, `${mode}: the same items in Hard`);
  }
  // a threshold is compared over months: its success level never follows the style
  const p = (style, id) => { const plan = E.modes.start(settledRecord(PX, 22, style), 'threshold', { now: T0, protocol: id, display: 'large' }); return plan.unavailable || +plan.sc.p.toFixed(4); };
  for (const [id, at] of [['track', 0.7], ['spin-deadline', 0.85]]) t.ok(p('balanced', id) === p('stretch', id) && Math.abs(p('stretch', id) - at) < 0.01, `Threshold ${id}: settles at ${p('balanced', id)} right in Normal and in Hard`);
}

/* ---------- elite that shows up ---------- */

function elite(t, PX) {
  t.section('elite: the gate and the regular slot');
  const E = PX.engine, X = E.elite, SCH = E.schedule, F = E.config.elite;
  const rec = settledRecord(PX, 31);
  t.eq([X.gate(rec), X.gate(rec, 'stretch'), X.gate(rec, 'comfortable')], [95, 80, 95], 'elite items join at level 95, in Hard at 80');
  rec.train.style = 'stretch';
  t.eq(X.gate(rec), 80, 'the record\'s style decides');
  // the offer
  const at = (lv, lo) => X.offerDue(rec, 'rotate', { level: lv, lo }, T0);
  t.eq([at(80, 75), at(80, 74), at(79, 75)], [true, false, false], 'the offer in Hard: level 80 with the low end at 75');
  rec.train.style = 'balanced';
  t.eq([at(94, 90), at(95, 90), at(95, 89)], [false, true, false], 'in Normal as before: 95 and 90');
  // dealing at the gate, by style
  const deal = (style, L, on) => {
    const r = settledRecord(PX, 32, style); rated(PX, r, 'rotate', L); if (on) X.set(r, 'rotate', true, T0, 'page');
    const p = playSession(PX, r, null, 'train', { now: T0, minutes: 10, display: 'small', pin: 'rotate', count: 1 }, 0, { respond: (def, s) => ({ correct: s.i % 3 !== 0, rt: 3000 }) });
    return p.steps.slice(0, 12).filter((x) => x.step.params.elite > 0).length;
  };
  t.eq([deal('balanced', 85, true), deal('stretch', 85, false)], [0, 0], 'level 85: none in Normal, none with the switch off');
  t.ok(deal('stretch', 85, true) > 0, `level 85 with the switch on in Hard: elite items among the first twelve (${deal('stretch', 85, true)})`);
  // waiting: switched on and not in the last Train session, the longest rested first
  const w = settledRecord(PX, 33); t.eq(X.waiting(w), [], 'nothing waits with every switch off');
  rated(PX, w, 'rotate', 70, { last: T0 - 2 * DAY }); rated(PX, w, 'spin', 70, { last: T0 - 5 * DAY });
  X.set(w, 'rotate', true, T0, 'page'); X.set(w, 'spin', true, T0, 'page');
  t.eq(X.waiting(w), ['spin', 'rotate'], 'the longest rested first');
  w.sessions = [{ id: 'a', start: T0 - DAY, mode: 'train', exs: ['spin', 'fold'] }, { id: 'b', start: T0 - DAY / 2, mode: 'daily', exs: ['rotate'] }];
  t.eq(X.waiting(w), ['rotate'], 'an exercise of the last Train session does not wait; a Daily is no Train session');
  // sessions over weeks
  const over = (on, sessions, o = {}) => {
    const r = settledRecord(PX, 34, o.style); (o.pre || (() => {}))(r); on.forEach((id) => X.set(r, id, true, T0, 'page'));
    const L = { all: 60 }, respond = answers(PX, 7, L), rows = [];
    for (let s = 0; s < sessions; s++) { const p = playSession(PX, r, null, 'train', Object.assign({ now: T0 + s * 1.4 * DAY, minutes: 8, display: 'small' }, o.opts || {}), s, { respond }); rows.push({ exs: p.plan.exs, pick: p.plan.elitePick, roles: p.plan.roles, n: p.steps.filter((x) => on.includes(x.step.exId)).length }); }
    return rows;
  };
  const none = over([], 20), one = over(['rotate'], 20), two = over(['rotate', 'spin'], 20), has = (rows, id) => rows.filter((x) => x.exs.includes(id)).length;
  t.ok(none.every((x) => x.pick === null), `no switch on: no slot is taken (Rotate in ${has(none, 'rotate')} of 20)`);
  t.ok(has(one, 'rotate') >= 10 && one.every((x, i) => i === 0 || x.exs.includes('rotate') || one[i - 1].exs.includes('rotate')), `Rotate switched on: in at least every second session (${has(one, 'rotate')} of 20)`);
  t.ok(two.every((x) => x.exs.includes('rotate') || x.exs.includes('spin')) && has(two, 'rotate') >= 8 && has(two, 'spin') >= 8, `Rotate and Spin on: one of them in every session (${has(two, 'rotate')} and ${has(two, 'spin')} of 20)`);
  t.ok(one.every((x) => x.exs.length === 3 && new Set(x.exs).size === 3 && Object.values(x.roles).length === 3), 'three different exercises, each with its role');
  t.ok(one.filter((x) => x.pick).every((x) => x.n >= 8), `the slot is a real share of the session (${one.filter((x) => x.pick).map((x) => x.n).slice(0, 6)} items)`);
  // the pinned slot, the DAT-style format's, a one-exercise plan and the player's Train mix come first
  const pin = over(['rotate'], 6, { opts: { pin: 'fold' } });
  t.ok(pin.every((x) => x.exs[0] === 'fold' && x.roles.focus === 'fold'), 'a pinned exercise keeps its slot');
  const pat = over(['rotate'], 10, { pre: (r) => { r.settings.patFocus = true; } });
  t.ok(pat.every((x) => x.exs.some((id) => PX.ex.get(id).pat)) && has(pat, 'rotate') >= 5, `with the DAT-style focus every session still holds a format, and Rotate comes (${has(pat, 'rotate')} of 10)`);
  // a pin, the DAT-style focus and two switches: the last free slot is elite's at most every second session (E2)
  const tight = over(['rotate', 'spin'], 16, { opts: { pin: 'fold' }, pre: (r) => { r.settings.patFocus = true; } });
  const others = new Set([].concat(...tight.map((x) => x.exs)).filter((id) => !['fold', 'rotate', 'spin'].includes(id) && !PX.ex.get(id).pat));
  t.ok(tight.every((x, i) => i === 0 || !(x.pick && tight[i - 1].pick)) && others.size >= 5 && has(tight, 'rotate') >= 3 && has(tight, 'spin') >= 3, `one free slot: elite in ${tight.filter((x) => x.pick).length} of 16 sessions, ${others.size} other exercises come too`);
  // Rotate's figure kinds leave the elite band alone from the gate of the style (E1); the plateau's ceiling follows it too (P1)
  const band = (style, L) => {
    const r = settledRecord(PX, 35, style); rated(PX, r, 'rotate', L); X.set(r, 'rotate', true, T0, 'page');
    let n = 0, kind = 0, el = 0;
    for (let s = 0; s < 4; s++) {
      Object.assign(r.ex.rotate, { mu: muAt(PX, PX.ex.get('rotate'), L), sd: 0.3 });
      playSession(PX, r, null, 'train', { now: T0 + s * DAY, minutes: 10, display: 'small', pin: 'rotate', count: 1 }, s, { respond: answers(PX, 40 + s, { all: L }) }).steps.forEach((x) => {
        if (x.step.kind !== 'target' && x.step.kind !== 'stretch') return;
        n++; if (/tubes|branched|balls/.test(String(x.step.params.variant))) kind++; if (x.step.params.elite > 0) el++; });
    }
    return { n, kind: kind / n, el: el / n };
  };
  const bH = band('stretch', 86), bN = band('balanced', 86);
  t.ok(bH.n > 60 && bH.kind < 0.06 && bH.el > 0.5, `Hard at level 86: ${(100 * bH.el).toFixed(0)} % of target and stretch items elite, figure kinds only where the rating dips under 80 on the way (${(100 * bH.kind).toFixed(0)} %)`);
  t.ok(bN.kind > 0.1 && bN.el < 0.1, `Normal at 86: figure kinds as before (${(100 * bN.kind).toFixed(0)} %), elite items only where the rating climbs past 95 on the way (${(100 * bN.el).toFixed(0)} %)`);
  const top = (style, L) => { const r = settledRecord(PX, 36, style); rated(PX, r, 'rotate', L); return E.plateau._.eliteTop(r, PX.ex.get('rotate'), { display: 'small' }); };
  t.eq([top('stretch', 85), top('balanced', 85), top('balanced', 96), top('stretch', 78)], [true, false, true, false], 'a stall at the top offers elite levels from 80 in Hard, from 95 in Normal');
  // the focus's only format keeps its slot, however it came into the session (E5): players new to the formats, many weeks
  let bare = 0, all = 0;
  for (let q = 0; q < 3; q++) {
    const r = settledRecord(PX, 60 + q); r.settings.patFocus = true; PX.ex.list('train').filter((d) => d.pat).forEach((d) => { delete r.ex[d.id]; });
    X.set(r, 'rotate', true, T0, 'page'); X.set(r, 'spin', true, T0, 'page');
    for (let s = 0; s < 14; s++) { const p = playSession(PX, r, null, 'train', { now: T0 + s * 1.4 * DAY, minutes: 6, display: 'small' }, s, { respond: answers(PX, 70 + q, { all: 45 }) }); all++; if (!p.plan.exs.some((id) => PX.ex.get(id).pat)) bare++; }
  }
  t.eq(bare, 0, `with the DAT-style focus and two switches on, each of ${all} sessions holds a format`);
  t.ok(over(['rotate'], 4, { opts: { count: 1 } }).every((x) => x.exs.length === 1 && x.pick === null), 'a plan of one exercise is left alone');
  t.eq(has(over(['rotate'], 8, { pre: (r) => { r.settings.trainMix = { off: ['rotate'], forms: [] }; } }), 'rotate'), 0, 'an exercise the player switched out of the mix stays out');
  t.eq(has(over(['form'], 8), 'form'), 0, 'Form comes only with the DAT-style focus, as before');
  void SCH; void F;
}

/* ---------- Play elite now ---------- */

function now(t, PX) {
  t.section('Play elite now');
  const E = PX.engine, X = E.elite, F = E.config.elite;
  const at = (L, on = true, o = {}) => { const r = settledRecord(PX, 41, o.style); if (L === null) delete r.ex.rotate; else rated(PX, r, 'rotate', L); if (on) X.set(r, 'rotate', true, T0, 'page'); return r; };
  const N = (r, id = 'rotate') => { const x = X.now(r, id, {}); return x ? [x.can, x.at, x.rated] : null; };
  t.eq([N(at(98)), N(at(72)), N(at(50)), N(at(98, false)), N(at(null)), N(at(85, true, { style: 'stretch' }))], [[true, true, true], [true, false, true], [false, false, true], [false, true, true], [false, false, false], [true, true, true]],
    `offered from level ${F.now.floor} with the switch on; at the gate from 95 (80 in Hard)`);
  t.eq(N(at(98), 'fold'), null, 'nothing for an exercise without elite levels');
  t.eq(['rotate', 'spin', 'form'].map((id) => X.now(at(98), id, {}).floor), [60, 60, 70], 'from level 60, in Form from 70, where its easiest elite item is as near');
  t.eq(E.modes.start(at(50), 'train', { now: T0, pin: 'rotate', count: 1, elite: true, minutes: 5 }).eliteNow, null, 'below that a session asked for by its address is an ordinary one');
  t.eq([N(at(59.7)), N(at(94.7)), X.now(at(59.7), 'rotate', {}).level], [[true, false, true], [true, true, true], 60], 'the level as the page shows it decides (59.7 reads 60)');
  const lab = at(98); E.lab.enroll(lab, T0); // the self-experiment: a phase trains one group of exercises
  const phase = E.lab.phase(lab, T0), inPhase = phase.cluster ? phase.cluster.indexOf('rotate') >= 0 : true, x1 = X.now(lab, 'rotate', { now: T0 });
  t.ok(x1.lab === !inPhase && x1.can === inPhase, `a Lab phase without Rotate holds the button back (${phase.clusterName}: ${JSON.stringify(x1.can)})`);
  const play = (L, o = {}) => { const r = at(L, o.on !== false, o); const p = playSession(PX, r, null, 'train', Object.assign({ now: T0, minutes: F.now.minutes, display: 'small', pin: 'rotate', count: 1, elite: true }, o.opts || {}), 0, { respond: answers(PX, 'n' + L, { all: L }) }); return { r, p }; };
  const share = (p, kind = 'target') => { const a = p.steps.filter((x) => x.step.kind === kind); return { n: a.length, k: mean(a.map((x) => +(x.step.params.elite > 0))) }; };
  const top = [], below = [], first = [];
  for (let q = 0; q < 6; q++) { const a = play(97 + q), b = play(70 + q); top.push(share(a.p)); below.push(share(b.p)); first.push(a.p.steps.slice(0, 10).filter((x) => x.step.params.elite > 0).length);
    if (q === 0) {
      t.ok(a.p.plan.eliteNow === 'rotate' && a.p.plan.exs.length === 1 && a.p.steps.every((x) => x.step.exId === 'rotate'), 'the exercise alone');
      t.ok(a.p.steps.every((x) => ['warmup', 'target', 'easy', 'stretch', 'stretch1', 'last'].includes(x.step.kind)), `no leading or fluency items (${JSON.stringify(kinds(a.p.steps))})`);
      t.ok(a.p.steps.filter((x) => ['warmup', 'easy', 'last'].includes(x.step.kind)).every((x) => !(x.step.params.elite > 0)) && a.p.steps.filter((x) => x.step.kind === 'stretch').every((x) => x.step.params.elite > 0), 'warm-ups and easier items are ordinary, stretch items elite');
      t.ok(a.r.sessions[0].elite === true && a.r.elite.rotate.n === a.p.steps.filter((x) => x.step.params.elite > 0 && x.out.rated).length && a.r.elite.rotate.n >= F.minAnswers, `its answers are rated and count (${a.r.elite.rotate.n} elite answers), the session says so`);
      t.ok(a.p.steps.every((x) => PX.ex.validParams(PX.ex.get('rotate'), x.step.params) === true && !PX.ex.excluded(PX.ex.get('rotate'), x.step.params)), 'every item is one the exercise deals');
    } }
  const w = (a) => a.reduce((s, x) => s + x.n * x.k, 0) / a.reduce((s, x) => s + x.n, 0);
  t.ok(w(top) > 0.78 && w(top) < 0.93, `at the gate ${(100 * w(top)).toFixed(0)} % of target items are elite (six in seven)`);
  t.ok(w(below) > 0.38 && w(below) < 0.62, `below it ${(100 * w(below)).toFixed(0)} % (every second)`);
  t.ok(Math.min(...first) >= 4, `elite from the start: ${first} among the first ten items`);
  t.eq(play(98, { on: false }).p.plan.eliteNow, null, 'nothing without the switch');
  t.eq([play(98, { opts: { elite: undefined } }).p.plan.eliteNow, E.modes.start(at(98), 'free', { now: T0, exId: 'rotate', elite: true, minutes: 5 }).eliteNow], [null, undefined], 'only when asked for, and only in Train');
  // figure kinds switched off in Your Train mix take nothing from it (E4: below the gate no elite item came at all)
  const mixed = [];
  for (let q = 0; q < 4; q++) { const r = at(72 + 2 * q); r.settings.trainMix = { off: [], forms: ['rotate:tubes'] };
    mixed.push(share(playSession(PX, r, null, 'train', { now: T0, minutes: F.now.minutes, display: 'small', pin: 'rotate', count: 1, elite: true }, 0, { respond: answers(PX, 'm' + q, { all: 75 }) }))); }
  t.ok(w(mixed) > 0.38 && w(mixed) < 0.65, `with a figure kind switched off ${(100 * w(mixed)).toFixed(0)} % are still elite`);
  // Spin and Form too
  for (const id of ['spin', 'form']) {
    const r = settledRecord(PX, 42); rated(PX, r, id, 98); X.set(r, id, true, T0, 'page');
    const p = playSession(PX, r, null, 'train', { now: T0, minutes: 10, display: 'small', pin: id, count: 1, elite: true }, 0, { respond: answers(PX, id, { all: 98 }) });
    t.ok(share(p).k > 0.6 && p.steps.every((x) => PX.ex.validParams(PX.ex.get(id), x.step.params) === true && !PX.ex.excluded(PX.ex.get(id), x.step.params)), `${id}: ${(100 * share(p).k).toFixed(0)} % of ${share(p).n} target items elite`);
  }
}

/* ---------- simulated players ---------- */

function sims(t) {
  t.section('simulated players: the first 40 answers of an exercise');
  const cell = (on, center, spread, N, bestSd) => {
    const PX = t.context().PX, E = PX.engine, M = E.model; E.configure({ start: { on } }); if (bestSd) E.configure({ best: { sd: bestSd } });
    const defs = E.config.session.beginner.map((id) => PX.ex.get(id)).filter((d) => d && !d.pat), placed = [], lateLight = [], hardest = [], over = [];
    for (let i = 0; i < N; i++) {
      const r = PX.rng(PX.rng.hash('hard-sim', center, i)), L = {}, rec = newRecord(PX, T0), respond = answers(PX, 's' + center + i, L);
      defs.forEach((d) => { L[d.id] = Math.max(2, Math.min(99, r.normal(center, spread))); });
      defs.forEach((def, q) => {
        let now = T0 + q * DAY, n = 0, at = null; const plan = E.modes.start(rec, 'train', { now, minutes: 30, display: 'small', pin: def.id, count: 1 });
        while (n < 40) {
          const step = E.modes.next(plan, rec, now); if (step.done) break;
          const res = respond(def, step); now += 6000; if (!E.modes.answer(plan, rec, step, res, now).rated) continue;
          n++;
          if (n > 20) lateLight.push(+(res.k > 0.85)); if (n > 5 && n <= 20) hardest.push(+(res.k < 0.25));
          const lv = 1 + 99 * ((E.est.bRef(def, E.est.get(rec, def, { display: 'small' }).mu) - M.range(def).min) / (M.range(def).max - M.range(def).min));
          if (at === null && Math.abs(lv - L[def.id]) < 10) at = n;
        }
        placed.push(at === null ? 41 : at);
        E.modes.finish(plan, rec, now);
        const b = rec.ex[def.id].best.block; if (b) over.push(b.level - L[def.id]);
      });
    }
    placed.sort((a, b) => a - b);
    return { median: placed[placed.length >> 1], light: mean(lateLight), hard: mean(hardest), over: mean(over.map((x) => +(x > 20))), bests: over.length };
  };
  const s0 = cell(false, 80, 12, 8), s1 = cell(true, 80, 12, 8), w0 = cell(false, 12, 8, 8), w1 = cell(true, 12, 8, 8), pc = (x) => (100 * x).toFixed(0) + ' %';
  t.ok(s1.median <= 12 && s0.median > 2.5 * s1.median, `strong players (level about 80) come within ten levels of their own after ${s1.median} answers (median; ${s0.median > 40 ? 'over 40' : s0.median} before)`);
  t.ok(s1.light < 0.35 && s1.light < 0.5 * s0.light, `their answers 21 to 40: ${pc(s1.light)} light items, ${pc(s0.light)} before`);
  t.ok(w1.hard < 0.025 && w1.median <= w0.median + 1, `weak players (level about 12): ${(100 * w1.hard).toFixed(1)} % of answers 6 to 20 far too hard (${(100 * w0.hard).toFixed(1)} % before), placed after ${w1.median}`);
  // a drop in an exercise's second session is judged against the wide range the first one left (C1: 1.7 % of such sessions
  // of a constant player read as a clear drop, 4.2 % against the range after it alone, 0.4 % in 1.4.1)
  const PX2 = t.context().PX, E2 = PX2.engine, half = (x) => Math.max(1, Math.round((x.hi - x.lo) / 2)), wide = [];
  for (let q = 0; q < 4; q++) for (const id of ['rotate', 'fold', 'nets', 'views']) {
    const def = PX2.ex.get(id), rec = newRecord(PX2, T0), respond = answers(PX2, 'c1' + q + id, { all: 40 });
    for (let s = 0; s < 2; s++) {
      let now = T0 + s * 2 * DAY, n = 0; const plan = E2.modes.start(rec, 'train', { now, minutes: 30, display: 'small', pin: id, count: 1 });
      while (n < 14) { const step = E2.modes.next(plan, rec, now); if (step.done) break; now += 6000; if (E2.modes.answer(plan, rec, step, respond(def, step), now).rated) n++; }
      const row = E2.modes.finish(plan, rec, now).summary.per[0];
      if (s === 1) wide.push([half(plan.level0[id]), half(row.level), row.noise, row.clear, Math.abs(row.change)]);
    }
  }
  t.ok(wide.every(([b0, a1, noise, clear, ch]) => noise === (b0 > 1.5 * a1 ? b0 : a1) && clear === ch > noise) && wide.filter(([b0, a1]) => b0 > 1.5 * a1).length >= 3, `the second session's change is judged against the wider range (${wide.filter(([b0, a1]) => b0 > 1.5 * a1).length} of ${wide.length} sessions)`);
  // a best never falls: the big steps must not set one far above the player (engine reviews of 1.4.2, A1 and B1). While
  // the level settles a block counts with its items' level, and the record and the results say so
  const lucky = (n, sd, on) => {
    const PX = t.context().PX, E = PX.engine, rec = newRecord(PX, T0), def = PX.ex.get('spin'); let now = T0, k = 0;
    if (on === false) E.configure({ start: { on } });
    if (n) rec.ex.spin = { mu: muAt(PX, def, 40), sd, n, nRight: Math.round(0.8 * n), last: T0 - DAY, snap: [], seen: {}, best: {}, hist: [] };
    const plan = E.modes.start(rec, 'train', { now, minutes: 30, display: 'small', pin: 'spin', count: 1 });
    while (k < 10) { const step = E.modes.next(plan, rec, now); if (step.done) break; now += 6000; if (E.modes.answer(plan, rec, step, { correct: true, rt: 3000 }, now).rated) k++; }
    const fin = E.modes.finish(plan, rec, now), b = rec.ex.spin.best.block;
    return { shown: plan.blocks.spin[0].level, best: b.level, flag: b.items, row: fin.bests[0], grade: fin.game && fin.game.grades[0] };
  };
  const l0 = lucky(0), l1 = lucky(200, 0.7), l2 = lucky(200, 0.3), l3 = lucky(0, 0, false);
  t.ok(l0.best < l0.shown - 10 && l0.flag === 1 && l0.row.items === true && l0.row.level === l0.best && (!l0.grade || l0.grade.items === true && l0.grade.level === l0.best),
    `ten right on a new exercise: the level reads ${l0.shown}, the best counts the items (${l0.best}) and is marked`);
  t.ok([l1, l2, l3].every((x) => x.best === x.shown && x.flag === undefined && x.row.items === undefined), `a settled player, also with a wide range, and 1.4.1's climb: the best is the level shown (${[l1, l2, l3].map((x) => x.best).join(', ')}), nothing marked`);
  const b0 = cell(false, 45, 12, 8), b1 = cell(true, 45, 12, 8), bx = cell(true, 45, 12, 8, 9);
  t.ok(b1.bests > 80 && b1.over < 0.12 && bx.over > 1.6 * b1.over, `average players (level about 45), personal bests more than 20 levels too high after 40 answers: ${pc(b1.over)} of ${b1.bests} (${pc(b0.over)} in 1.4.1; ${pc(bx.over)} if a block counted with the level shown after it)`);
}

/* ---------- the record ---------- */

function persist(t) {
  t.section('the record: a reload, a backup, the community export');
  const mk = (storage) => { const e = t.env({ storage, now: T0 }); e.PX.engine.fields().forEach((f) => { try { e.PX.core.store.field(f.key, f.def, f.fix); } catch (x) { /* the store's own */ } }); return e; };
  const shared = new SharedStorage(), a = mk(shared), PX = a.PX, S = PX.core.store;
  t.eq(S.state.train.style, 'balanced', 'a new record is Normal');
  PX.engine.schedule.setStyle(S.state, 'stretch', T0, 'settings');
  playSession(PX, S.state, null, 'train', { now: T0, minutes: 3, display: 'small' }, 0, { respond: (def, s) => ({ correct: s.i % 3 !== 0, rt: 3000 }) });
  S.state.sessions[0].elite = true;
  S.save(); a.clock.tick(6000);
  const S2 = mk(shared).PX.core.store, marks = (r) => [r.train.style, r.sessions[0].style, r.sessions[0].elite];
  t.eq(marks(S2.state), ['stretch', 'stretch', true], 'the style and the session\'s marks survive a reload');
  const S3 = mk(new SharedStorage()).PX.core.store, im = S3.importJSON(S2.exportJSON());
  t.eq([im.ok, ...marks(S3.state)], [true, 'stretch', 'stretch', true], 'and a backup');
  const P = S2.pooled();
  t.ok(P.train.style === 'stretch' && P.sessions[0].style === 'stretch' && P.events.rows.some((r) => r[1] === 'style'), 'the community export carries the style, its sessions and the change');
}
