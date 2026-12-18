/* Elite levels, the engine (Parallax 1.4; docs/dev/v1.4/ELITE.md; js/engine/elite.js and its joins in estimator.js,
   select.js, plateau.js and game.js), with the real Rotate and Spin. The items themselves: elite-items.test.mjs.
   - the module: the pick hook 'elite.pick' at order 88 (before Your Train mix's forms and dims.scoped, the last), the
     engine field, the events kind, its own merge; pure; malformed ladders refused
   - the switch: off by default, one event row per change, only exercises with a ladder; the repair, the two-tab
     merge, a reload, a backup and the community export (the 'elite' field and the 'eliteCodes' header)
   - levels: switch off, the shown level keeps today's shape in 1–100; switch on, past 100 on the same scale ("100 + n",
     settings naming the elite levels), never the timed (Speed) rating; Reach counts at most 100 an exercise
   - the offer: level ≥ 95 with the range's low end ≥ 90 and the switch off; Not now (or a shown offer) for 4 weeks;
     Don't ask again for good
   - dealing: switch off, or on below the gate, deals exactly what it dealt; on at the top, about two target items in
     three are elite (stretch items too), never a warm-up, easier, closing or fluency item; never Path, Speed,
     Threshold, Free play's fixed settings, the Daily, the Climb or the Spatial Check (Free play's adaptive items do);
     elite rows log codes past the ordinary ones and are rated on the elite item's own difficulty
   - simulated strong players (a fixed ability inside the elite band): switch on, the level climbs past 100 and success
     on elite items stays near its target; off, success at the top runs well above it (the ceiling)
   - the plateau: a flat stretch at the top with the switch off is a ceiling event that offers the elite levels; on,
     the detector reads the elite rows and handles the stretch as an ordinary plateau */
import fs from 'node:fs';
import path from 'node:path';
import { SharedStorage } from './run.mjs';
import { newRecord, playSession } from './fixtures/learner.mjs';

const DAY = 86400000;
const T0 = Date.UTC(2026, 11, 18, 9, 0, 0);
const clone = (x) => JSON.parse(JSON.stringify(x));
const sig = (x) => 1 / (1 + Math.exp(-x));
const mean = (a, f) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : NaN);
const NEVER_ELITE = ['warmup', 'easy', 'last', 'fluency'];

export async function run(t) {
  const c = t.context();
  t.ok(!c.loadErrors.length, 'every pure file loads: ' + c.loadErrors.slice(0, 2).join(' | '));
  moduleChecks(t, c.PX);
  record(t, t.context().PX);
  levels(t, t.context().PX);
  offer(t, t.context().PX);
  dealing(t);
  otherModes(t);
  strong(t);
  plateau(t);
  persist(t);
}

/* ---------- helpers ---------- */

// The rating whose shown level is `level` (with the switch's scale when elite).
function muAt(PX, id, level, elite) {
  const E = PX.engine, def = PX.ex.get(id);
  let lo = -10, hi = 15;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if (E.est.level(def, { mu: m, sd: 0.3, n: 100 }, { settings: false, elite: !!elite }).exact < level) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}
// A record with ratings at `level` on the given exercises (switches on when `on`).
// on: the switch on, with `answers` rated elite answers in (default: config.elite.minAnswers, so levels show past 100)
function topRecord(PX, ids, level, on, answers) {
  const rec = newRecord(PX, T0 - 400 * DAY);
  for (const id of ids) {
    rec.ex[id] = { mu: muAt(PX, id, level, true), sd: 0.3, n: 400, nRight: 320, last: T0 - DAY, seen: {}, best: {}, hist: [] };
    if (on) {
      PX.engine.elite.set(rec, id, true, T0 - DAY, 'page');
      rec.elite[id].n = answers === undefined ? PX.engine.config.elite.minAnswers : answers;
    }
  }
  return rec;
}
// Answers from a fixed true ability per exercise (lapses 3 %), seeded.
function answerer(PX, seed, thetaOf) {
  const rng = PX.rng(PX.rng.hash('elite-test-answers', seed));
  return (def, step) => {
    const g = def.chance(step.params), b = def.difficulty(step.params), th = thetaOf(def);
    return { correct: rng.chance(0.97 * (g + (1 - g) * sig(th - b)) + 0.03 * g), rt: 4000 };
  };
}
function sessions(PX, rec, mode, n, respond, opts = {}) {
  const out = [];
  for (let d = 0; d < n; d++) {
    const o = Object.assign({ now: T0 + d * DAY + 3600000, minutes: 10, display: 'large' }, opts);
    const r = playSession(PX, rec, null, mode, o, d, { respond });
    for (const s of r.steps) out.push({ d, step: s.step, res: s.res, out: s.out });
    if (r.deadEnd) out.deadEnd = r.deadEnd;
  }
  return out;
}
const only = (id) => (def) => def.id === id;
const sig4 = (s) => [s.step.exId, s.step.key, s.step.seed, s.step.kind].join('|');

/* ---------- the module ---------- */

function moduleChecks(t, PX) {
  t.section('the module');
  const E = PX.engine, EL = E.elite;
  t.eq(EL.ids().slice().sort(), ['form', 'rotate', 'spin'], 'Rotate, Spin and Form have elite levels');
  t.eq([EL.info(PX.ex.get('rotate')).n, EL.info(PX.ex.get('spin')).n, EL.info(PX.ex.get('form')).n], [5, 3, 6], 'Rotate five elite levels, Spin three, Form six (its items: elite-form.test.mjs)');
  const hooks = E.modes.hooks('pick'), at = (id) => hooks.findIndex((h) => h.id === id);
  t.ok(at('elite.pick') >= 0 && hooks[at('elite.pick')].order === 88, 'the pick hook elite.pick, order 88');
  t.ok(at('elite.pick') < at('trainmix.forms') && at('trainmix.forms') < at('dims.scoped') && at('dims.scoped') === hooks.length - 1,
    "after the kinds and filters, before Your Train mix's forms and dims.scoped (the last)");
  t.ok(E.fields().some((f) => f.key === 'elite') && 'elite' in E.events.kinds() && E.merge.registered().includes('elite'),
    'an engine field, an events kind, its own two-tab merge');
  const src = fs.readFileSync(path.join(t.root, 'js/engine/elite.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  t.ok(!/Date\.now|new Date|Math\.random|localStorage|document\./.test(src), 'pure: no clock, storage, DOM or Math.random');
  const def = { id: 'xx', dims: [{ key: 'a', levels: [0, 1, 2] }], extraParams: ['elite'], variants: ['p', 'q'] };
  const good = { base: { a: 2 }, levels: [{ key: 'k', label: 'K', step: 0.3 }, { key: 'm', label: 'M', step: 0.2, variants: ['q'] }] };
  const P = (el, extra) => EL.problem(Object.assign({}, def, extra || {}, { elite: el }));
  t.eq(P(good), null, 'a well-formed ladder');
  const bad = [
    [P(good, { extraParams: [] }), 'no "elite" extra param'], [P({ ...good, base: { a: 3 } }), 'a base outside its dim'],
    [P({ ...good, base: { z: 0 } }), 'a base on no dim'], [P({ ...good, levels: [] }), 'no levels'],
    [P({ ...good, levels: [{ key: 'k', label: 'K', step: 0 }] }), 'a step of 0'],
    [P({ ...good, levels: [{ key: 'k', label: 'K', step: 0.1 }, { key: 'k', label: 'L', step: 0.1 }] }), 'a repeated key'],
    [P({ ...good, levels: [{ key: 'k', label: '', step: 0.1 }] }), 'no label'],
    [P({ ...good, levels: [{ key: 'k', label: 'K', step: 0.1, variants: ['r'] }] }), 'a variant the exercise has not'],
  ];
  t.ok(bad.every(([p]) => typeof p === 'string'), 'malformed ladders are refused: ' + bad.filter(([p]) => typeof p !== 'string').map((x) => x[1]).join(', '));
  t.eq([EL.levelIn({ elite: 2 }), EL.levelIn({ elite: 0 }), EL.levelIn({}), EL.levelIn(null), EL.levelIn({ elite: 1.5 })], [2, 0, 0, 0, 0], 'levelIn');
}

/* ---------- the switch and the record ---------- */

function record(t, PX) {
  t.section('the switch and the record');
  const E = PX.engine, EL = E.elite, rec = newRecord(PX, T0);
  t.eq(clone(rec.elite), {}, 'a new record: no switch on');
  t.ok(!EL.on(rec, 'rotate') && !EL.state(rec, 'rotate').on, 'off by default');
  const a = EL.set(rec, 'rotate', true, T0, 'page'), b = EL.set(rec, 'rotate', true, T0 + 1, 'page');
  t.ok(a.ok && a.changed && a.event && b.ok && !b.changed && !b.event, 'switching on changes once; again changes nothing');
  t.ok(EL.on(rec, 'rotate') && EL.on(rec, PX.ex.get('rotate')) && !EL.on(rec, 'spin'), 'per exercise');
  EL.set(rec, 'rotate', false, T0 + 2000, 'offer');
  t.ok(!EL.on(rec, 'rotate') && EL.state(rec, 'rotate').t === T0 + 2000, 'off again, with its time');
  t.eq(EL.set(rec, 'track', true, T0).why, 'none', 'an exercise without a ladder has no switch');
  t.ok(!EL.on(rec, 'form') && EL.available(PX.ex.get('form')) && !EL.on(rec, 'fold') && !EL.available(PX.ex.get('fold')), 'Form\'s switch is off by default too; Fold has none');
  const rows = E.events.list(rec, { kind: 'elite' }).map((e) => [e.t - T0, e.exId, e.data.on ? 1 : 0, e.data.via]);
  t.eq(rows, [[0, 'rotate', 1, 'page'], [2000, 'rotate', 0, 'offer']], 'one event row per change (on, via)');
  EL.set(rec, 'spin', true, T0 + 3000, 'Bad Token!');
  t.eq(E.events.list(rec, { kind: 'elite', exId: 'spin' })[0].data.via, 'page', 'an unknown via reads as page');
  // the repair
  t.eq(EL.fix({ rotate: { on: true, t: 5.4, offered: 3, later: 9, never: true }, Bad: { on: 1 }, spin: 'x', track: { on: 2, t: -1 } }),
    { rotate: { on: 1, t: 5, offered: 3, later: 9, never: 1 }, track: { on: 0, t: null } }, 'fix: ids and fields kept, anything else dropped');
  t.eq([EL.fix(null), EL.fix([1]), EL.fix('x')], [undefined, undefined, undefined], 'fix: junk is no value (the default comes back)');
  // two tabs
  const m = EL.merge({ rotate: { on: 1, t: 10, offered: 5, later: 50 }, spin: { on: 0, t: 1, never: 1 } },
    { rotate: { on: 0, t: 20, offered: 7, later: 40 }, spin: { on: 1, t: 2 } });
  t.eq(m, { rotate: { on: 0, t: 20, offered: 5, later: 50 }, spin: { on: 1, t: 2, never: 1 } }, 'merge: the later switch, the first offer, the later Not now, Don\'t ask again from either');
  // fix round 2: n, the rated elite answers: kept by the repair (whole counts only), the larger in a merge
  t.eq(EL.fix({ rotate: { on: 1, t: 1, n: 12 }, spin: { on: 1, t: 1, n: -3 }, form: { on: 0, t: 1, n: 2.5 } }), { form: { on: 0, t: 1 }, rotate: { on: 1, t: 1, n: 12 }, spin: { on: 1, t: 1 } }, 'the repair keeps n as a whole count');
  t.eq(EL.merge({ rotate: { on: 1, t: 5, n: 14 } }, { rotate: { on: 1, t: 9, n: 30 } }).rotate.n, 30, 'merge: the larger n');
  const hk = newRecord(PX, T0), step = (elite, ex = 'rotate') => ({ exId: ex, params: elite ? { angle: 3, elite } : { angle: 3 } });
  EL._.countHook({}, hk, step(2), {}, { rated: true });
  EL._.countHook({}, hk, step(0), {}, { rated: true });
  EL._.countHook({}, hk, step(1), {}, { rated: false });
  EL._.countHook({}, hk, step(1, 'fold'), {}, { rated: true });
  t.eq(clone(hk.elite), { rotate: { on: 0, t: null, n: 1 } }, 'the answer hook counts rated elite answers only');
  // fix round 3: a session's elite items for the summary's line (answered ones; rated only in Train)
  const cnt = PX.ex.count(PX.ex.get('rotate')), row = (code, oc, kind = 'target', exId = 'rotate') => ({ exId, code, oc, kind });
  const log = [row(cnt + 3, 1), row(cnt * 2 + 5, 0), row(5, 1), row(cnt + 7, 2), row(cnt + 9, 3), row(cnt + 1, 1, 'target', 'spin')];
  t.eq([EL.sessionCounts({ mode: 'train', log }, 'rotate'), EL.sessionCounts({ mode: 'free', log }, 'rotate'), EL.sessionCounts({ mode: 'train', log: [] }, 'fold'), EL.sessionCounts(null, 'rotate')],
    [{ items: 2, rated: 2 }, { items: 2, rated: 0 }, { items: 0, rated: 0 }, { items: 0, rated: 0 }], 'sessionCounts: answered elite items (voided and ordinary ones left out), rated only in Train');
  const r1 = newRecord(PX, T0), r2 = newRecord(PX, T0);
  EL.set(r1, 'rotate', true, T0 + 10, 'page');
  EL.set(r2, 'spin', true, T0 + 20, 'page');
  r2.updated = T0 + 30;
  t.eq(clone(E.merge(r1, r2).elite), { rotate: { on: 1, t: T0 + 10 }, spin: { on: 1, t: T0 + 20 } }, 'E.merge joins both tabs\' switches');
}

/* ---------- levels ---------- */

function levels(t, PX) {
  t.section('levels');
  const E = PX.engine, EL = E.elite;
  for (const id of ['rotate', 'spin']) {
    const def = PX.ex.get(id), top = EL.topLevel(def);
    const off = topRecord(PX, [id], 115, false), on = topRecord(PX, [id], 115, true);
    const so = E.est.shown(off, def), sn = E.est.shown(on, def);
    t.ok(so.level === 100 && !('elite' in so) && so.settings && !so.settings.elite, `${id}: switch off, the level stops at 100 with today's shape`);
    t.ok(sn.level === 115 && sn.elite === true && sn.settings.elite && sn.settings.elite.e >= 1, `${id}: switch on, ${EL.fmt(sn.level)} with an elite setting (level ${sn.settings.elite.e})`);
    t.eq(sn.settings.elite.names, EL.names(def, sn.settings.elite.e), `${id}: the settings name the elite levels up to it`);
    // fix round 2: the settings say what is new there (one entry, plain words), never the free dims (a lower angle)
    const I = EL.info(def), d0 = sn.settings.dims;
    t.ok(d0.length === 1 && d0[0].key === 'elite' && d0[0].of === I.n + 1 && d0[0].value === sn.settings.elite.e &&
      d0[0].text === EL.settingsWords(def, sn.settings.elite.e) && d0[0].text.endsWith(': ' + EL.label(def, I.levels[sn.settings.elite.e - 1])),
      `${id}: the settings at ${EL.fmt(sn.level)} read "${d0[0] && d0[0].text}"`);
    // … and the elite step they name grows with the level, from the first at 100 + 1 to the last at the top
    const lo0 = E.model.range(def).max, hiB = EL.topB(def);
    let prevE = 0, grows = true, firstE = 0, lastE = 0;
    for (let i = 0; i <= 80; i++) { const st = EL.settingsAt(def, lo0 + 1e-6 + (hiB - lo0) * i / 80); if (st.elite.e < prevE) grows = false; prevE = st.elite.e; if (i === 0) firstE = st.elite.e; lastE = st.elite.e; }
    t.ok(grows && firstE === 1 && lastE === I.n, `${id}: the named elite step grows with the level (${firstE} … ${lastE})`);
    // fix round 2 (a fresh player): switched on before any elite answer, the level does not move
    const n0 = topRecord(PX, [id], 115, true, 0), s0 = E.est.shown(n0, def);
    t.ok(s0.level === 100 && !('elite' in s0) && !EL.shows(n0, def) && EL.on(n0, def), `${id}: switched on with no elite answers yet, the level stays at 100 with today's shape`);
    const n9 = topRecord(PX, [id], 115, true, E.config.elite.minAnswers - 1);
    t.ok(E.est.shown(n9, def).level === 100 && EL.shows(topRecord(PX, [id], 115, true), def), `${id}: past 100 from the ${E.config.elite.minAnswers}th rated elite answer`);
    const hi = topRecord(PX, [id], top + 30, true);
    t.ok(E.est.shown(hi, def).level === top, `${id}: the scale ends at the hardest elite item (${EL.fmt(top)})`);
    // below 100 the switch changes nothing but the flag
    const lo = topRecord(PX, [id], 60, false), lo2 = topRecord(PX, [id], 60, true);
    const a = E.est.shown(lo, def), b = E.est.shown(lo2, def);
    t.ok(b.elite === false, `${id}: at level 60 the switch adds only elite: false`);
    delete b.elite;
    t.eq(clone(b), clone(a), `${id}: … and the same level, range and settings`);
    // the timed rating (Speed) never goes past 100
    on.timed = { [id]: { mu: muAt(PX, id, 130, true), sd: 0.3, n: 60, nRight: 40, last: T0, hist: [] } };
    const tm = E.est.shown(on, def, { timed: true });
    t.ok(tm.level <= 100 && !('elite' in tm), `${id}: the timed rating stays in 1–100`);
  }
  t.eq([EL.fmt(100), EL.fmt(100.4), EL.fmt(100.6), EL.fmt(140), EL.fmt(NaN)], ['100', '100', '100 + 1', '100 + 40', '–'], 'fmt');
  // Reach: an elite best block counts as 100
  const rec = topRecord(PX, ['rotate'], 118, true);
  rec.ex.rotate.best = { block: { level: 118, acc: 0.8, n: 10, at: T0 } };
  rec.ex.spin = { mu: 0, sd: 0.5, n: 30, nRight: 20, last: T0, seen: {}, best: { block: { level: 40, acc: 0.8, n: 10, at: T0 } }, hist: [] };
  const parts = E.game.reach(rec).parts, pr = parts.find((p) => p.exId === 'rotate'), ps = parts.find((p) => p.exId === 'spin');
  t.eq([pr.best, ps.best], [100, 40], 'Reach: a best block past 100 counts as 100 (nothing pays for elite levels)');
}

/* ---------- the offer ---------- */

function offer(t, PX) {
  t.section('the offer');
  const E = PX.engine, EL = E.elite, rec = newRecord(PX, T0), O = E.config.elite.offer;
  t.eq([E.config.elite.gate, O.level, O.lo, O.laterDays, E.config.elite.ordinaryShare], [95, 95, 90, 28, 0.3], 'the numbers (ELITE.md)');
  const due = (lv, now = T0) => EL.offerDue(rec, 'rotate', lv, now);
  t.ok(due({ level: 96, lo: 91 }) && due({ level: 95, lo: 90 }), 'due at level 95 or more with the range\'s low end at 90 or more');
  t.ok(!due({ level: 94, lo: 92 }) && !due({ level: 99, lo: 89 }) && !due(null) && !due({ level: 99 }), 'not below, nor with a wide range');
  t.ok(!EL.offerDue(rec, 'track', { level: 99, lo: 97 }, T0), 'never for an exercise without a ladder');
  EL.offerSeen(rec, 'rotate', T0, { level: 96 });
  t.ok(!due({ level: 99, lo: 97 }, T0 + 27 * DAY) && due({ level: 99, lo: 97 }, T0 + 28 * DAY + 1), 'shown once: back no sooner than four weeks later');
  EL.offerSeen(rec, 'rotate', T0 + 29 * DAY, { level: 97 });
  t.eq(EL.state(rec, 'rotate').offered, T0, 'the first showing is kept');
  EL.offerAnswer(rec, 'rotate', 'later', T0 + 30 * DAY);
  t.ok(!due({ level: 99, lo: 97 }, T0 + 57 * DAY) && due({ level: 99, lo: 97 }, T0 + 58 * DAY + 1), 'Not now: four weeks');
  EL.offerAnswer(rec, 'rotate', 'never', T0 + 60 * DAY);
  t.ok(!due({ level: 99, lo: 97 }, T0 + 400 * DAY), "Don't ask again: never");
  EL.set(rec, 'spin', true, T0, 'page');
  t.ok(!EL.offerDue(rec, 'spin', { level: 99, lo: 97 }, T0), 'never once the switch is on');
  t.eq(E.events.list(rec, { kind: 'elite', exId: 'rotate' }).map((e) => e.data.offer), ['shown', 'shown', 'later', 'never'], 'every showing and answer is an event row');
  t.eq(EL.offerAnswer(rec, 'rotate', 'maybe', T0), null, 'an unknown answer writes nothing');
}

/* ---------- dealing in Train and Free play ---------- */

function dealing(t) {
  t.section('dealing: unchanged with the switch off or below the gate');
  for (const id of ['rotate', 'spin']) {
    const play = (on, level, n) => {
      const PX = t.context().PX, rec = topRecord(PX, [id], level, on);
      const th = (d) => muAt(PX, d.id, level + 5, true);
      return sessions(PX, rec, 'train', n, answerer(PX, 7, th), { can: only(id) }).map(sig4);
    };
    const a = play(false, 60, 6), b = play(true, 60, 6);
    t.ok(a.length > 300 && a.join() === b.join(), `${id}: below the gate (level 60) the switch on deals exactly the same ${a.length} items`);
    const PX = t.context().PX, r1 = topRecord(PX, [id], 98, false), r2 = topRecord(PX, [id], 98, false);
    delete r2.elite;
    const respond = (d, s) => ({ correct: (s.seed & 3) !== 0, rt: 4000 });
    const x = sessions(PX, r1, 'train', 3, respond, { can: only(id) }), y = sessions(PX, r2, 'train', 3, respond, { can: only(id) });
    t.ok(x.every((s) => !s.step.params.elite) && x.map(sig4).join() === y.map(sig4).join(), `${id}: at the top with the switch off: no elite item, the same items as a record without the field`);
  }

  t.section('dealing: at the top with the switch on');
  for (const id of ['rotate', 'spin']) {
    const PX = t.context().PX, E = PX.engine, def = PX.ex.get(id), I = E.elite.info(def), max = E.model.range(def).max;
    const rec = topRecord(PX, [id], 115, true);
    const th = muAt(PX, id, 115, true);
    const steps = sessions(PX, rec, 'train', 8, answerer(PX, 11, () => th), { can: only(id) });
    t.ok(!steps.deadEnd && steps.length > 500, `${id}: ${steps.length} items without a dead end`);
    const by = (k) => steps.filter((s) => s.step.kind === k);
    const target = by('target'), share = mean(target, (s) => (s.step.params.elite ? 1 : 0));
    t.ok(share > 0.5 && share < 0.8, `${id}: ${(100 * share).toFixed(0)} % of ${target.length} target items are elite (about one in three stays an ordinary top-band item)`);
    t.ok(mean(by('stretch'), (s) => (s.step.params.elite ? 1 : 0)) > 0.8, `${id}: stretch items are elite`);
    const bad = steps.filter((s) => NEVER_ELITE.includes(s.step.kind) && s.step.params.elite);
    t.ok(bad.length === 0 && NEVER_ELITE.slice(0, 3).every((k) => by(k).length > 0 || k === 'easy'), `${id}: warm-up, easier, closing and fluency items stay ordinary (${NEVER_ELITE.map((k) => k + ' ' + by(k).length).join(', ')})`);
    const el = steps.filter((s) => s.step.params.elite);
    t.ok(el.length > 0 && el.every((s) => s.out.row[3] >= I.count && s.out.row[3] === E.elite.encode(def, s.step.params)), `${id}: elite rows log the code base + count × e (past the ordinary codes)`);
    t.ok(el.every((s) => JSON.stringify(E.elite.decode(def, s.out.row[3])) === JSON.stringify(s.step.params)), `${id}: E.elite.decode reads them back`);
    let refused = 0;
    for (const s of el.slice(0, 50)) { try { PX.ex.decodeParams(def, s.out.row[3]); } catch (e) { refused++; } }
    t.eq(refused, Math.min(50, el.length), `${id}: PX.ex.decodeParams refuses them (every older reader skips the rows)`);
    const rated = el.filter((s) => s.out.rating);
    t.ok(rated.length > 0 && rated.every((s) => s.out.rating.b === s.step.b && def.difficulty(s.step.params) > max), `${id}: rated on the elite item's own difficulty (above the ordinary top)`);
    // fix round 2: the rated elite answers are counted (the level shows past 100 from config.elite.minAnswers on)
    const n0 = E.config.elite.minAnswers;
    t.eq(E.elite.state(rec, id).n, n0 + el.filter((s) => s.out.rated === true).length, `${id}: rec.elite.${id}.n counts the ${el.filter((s) => s.out.rated === true).length} rated elite answers (and no ordinary or voided one)`);
    const levelsSeen = new Set(el.map((s) => s.step.params.elite));
    t.ok(levelsSeen.size === I.n, `${id}: every elite level is dealt (${[...levelsSeen].sort().join(', ')})`);
    // Free play: adaptive items meet the hook, fixed settings never
    const fr = sessions(PX, rec, 'free', 2, answerer(PX, 12, () => th), { exId: id, trials: 40 });
    t.ok(fr.some((s) => s.step.params.elite), `${id}: Free play's adaptive items include elite ones`);
    const fixed = E.elite.candidates(def)[0].params, base = Object.assign({}, fixed);
    delete base.elite;
    const fx = sessions(PX, rec, 'free', 1, answerer(PX, 13, () => th), { exId: id, trials: 20, params: base });
    t.ok(fx.length === 20 && fx.every((s) => !s.step.params.elite), `${id}: Free play with fixed settings stays on them`);
  }
}

/* ---------- the modes that never deal elite items ---------- */

function otherModes(t) {
  t.section('never Path, Speed, Threshold, the Daily, the Climb or the Spatial Check');
  const PX = t.context().PX, E = PX.engine;
  const rec = topRecord(PX, ['rotate', 'spin'], 120, true);
  const respond = answerer(PX, 21, (d) => (d.id === 'rotate' || d.id === 'spin' ? muAt(PX, d.id, 120, true) : 1));
  const runs = [
    ['Path', 'path', { exId: 'rotate' }, true], ['Speed', 'speed', { exId: 'spin' }, true],
    ['Threshold', 'threshold', { protocol: 'spin-deadline' }, true], ['the Daily', 'daily', {}, true],
    ['the Climb', 'climb', { attempt: 'A' }, true], ['the Spatial Check', 'check', {}, false],
  ];
  for (const [name, mode, opts, some] of runs) {
    const steps = sessions(PX, rec, mode, 1, respond, opts);
    const ours = steps.filter((s) => s.step.exId === 'rotate' || s.step.exId === 'spin');
    t.ok((!some || ours.length > 0) && steps.every((s) => !s.step.params.elite && !(s.out && s.out.row && E.elite.available(PX.ex.get(s.step.exId)) && s.out.row[3] >= E.elite.info(PX.ex.get(s.step.exId)).count)),
      `${name}: no elite item (${steps.length} items, ${ours.length} of Rotate or Spin)`);
  }
  // the Climb's ladder is the same for everyone: no record can reach it
  let n = 0, bad = 0;
  for (let w = 0; w < 6; w++) {
    const wk = E.climb.week(T0 + w * 7 * DAY);
    for (const a of ['A', 'B', 'C']) for (let r = 1; r <= 20; r++) { const it = E.climb.item(wk, a, r, 0); n++; if (it && it.params && it.params.elite) bad++; }
  }
  t.ok(n === 360 && bad === 0, `the Climb: ${n} rungs over six weeks, none elite`);
}

/* ---------- simulated strong players ---------- */

function strong(t) {
  t.section('simulated strong players: past 100 with the switch on, success near the target');
  for (const id of ['rotate', 'spin']) {
    const res = {};
    for (const on of [false, true]) {
      const PX = t.context().PX, E = PX.engine, def = PX.ex.get(id);
      const max = E.model.range(def).max, top = E.elite.topB(def);
      // a true ability whose target items lie in the middle of the elite band
      const th = max + (top - max) / 2 + 0.9;
      const rec = topRecord(PX, [id], 96, on);
      const steps = sessions(PX, rec, 'train', 24, answerer(PX, 31, () => th), { can: only(id) });
      const late = steps.filter((s) => s.d >= 12 && s.step.kind === 'target');
      const el = late.filter((s) => s.step.params.elite);
      const blocks = steps.filter((s) => s.d >= 12 && s.out && s.out.blockEnd).map((s) => s.out.blockEnd.after.exact);
      res[on ? 'on' : 'off'] = { lv: E.est.shown(rec, def), late, el, blocks, best: rec.ex[id].best && rec.ex[id].best.block, reach: E.game.reach(rec).parts.find((p) => p.exId === id).best };
    }
    const { on, off } = res, fmt = (x) => (100 * x).toFixed(1) + ' %';
    const gapOn = mean(on.el, (s) => +s.res.correct) - mean(on.el, (s) => s.step.target);
    const gapOff = mean(off.late, (s) => +s.res.correct) - mean(off.late, (s) => s.step.target);
    const avg = mean(on.blocks, (x) => x), avgOff = mean(off.blocks, (x) => x);
    t.ok(on.blocks.length > 50 && avg > 101 && on.lv.elite !== undefined, `${id}: switch on, the level climbs past 100: ${on.blocks.length} late blocks end at ${avg.toFixed(1)} on average ("100 + ${Math.round(avg) - 100}"; now ${on.lv.level})`);
    t.ok(avgOff <= 100 + 1e-9, `${id}: switch off, the same blocks end at ${avgOff.toFixed(1)} at most 100`);
    t.ok(on.el.length > 400 && Math.abs(gapOn) <= 0.06, `${id}: switch on, ${on.el.length} late elite target items right ${fmt(mean(on.el, (s) => +s.res.correct))} against a target of ${fmt(mean(on.el, (s) => s.step.target))}`);
    t.ok(off.lv.level === 100 && gapOff >= 0.05, `${id}: switch off, the same player sits at 100 and gets ${fmt(mean(off.late, (s) => +s.res.correct))} of top items right against ${fmt(mean(off.late, (s) => s.step.target))} (the ceiling)`);
    t.ok(on.best && on.best.level > 100 && on.reach === 100, `${id}: the best block reads ${on.best && on.best.level}, Reach counts 100`);
  }
}

/* ---------- the plateau ---------- */

// A record of `sessions` × `per` rated Rotate answers by a flat true ability `theta`, items near the target picked from
// the ordinary pool (and the elite candidates when `elite`); the rating at `mu`; switch on when `on`.
function world(PX, o) {
  const E = PX.engine, def = PX.ex.get('rotate');
  const pool = E.model.pool(def).concat(o.elite ? E.elite.candidates(def) : []);
  const rng = PX.rng(PX.rng.hash('elite-plateau', o.seed || 1));
  const rec = { v: 3, created: T0 - DAY, settings: {}, ex: {}, sessions: [], trials: [], idx: { ex: [], mode: [] },
    train: { style: 'balanced', variability: 'high', pins: [], stage: {}, sw: {} }, strategies: [], path: {}, ui: {} };
  if (o.on) rec.elite = { rotate: { on: 1, t: T0 - 2 * DAY } };
  const exI = rec.idx.ex.push(def.id + '@' + (def.version || 1)) - 1, modeI = rec.idx.mode.push('train') - 1;
  let t = T0, n = 0, nElite = 0;
  for (let s = 0; s < o.sessions; s++) {
    const start = T0 + s * DAY;
    t = start;
    for (let j = 0; j < o.per; j++) {
      const want = o.theta - 1.0 + rng.normal(0, 0.5);
      let best = pool[0];
      for (const c of pool) if (Math.abs(c.b - want) < Math.abs(best.b - want)) best = c;
      const p = best.g + (1 - best.g - 0.03) * sig(o.theta - best.b);
      t += 8000;
      rec.trials.push([Math.floor(t / 1000), exI, modeI, best.code, rng.int(1, 1e9), rng.chance(p) ? 1 : 0, 6000, null, Math.round(1000 * p), 3, 2, 1]);
      n++;
      if (best.e) nElite++;
    }
    rec.sessions.push({ id: 's' + s, start, end: t + 1000, mode: 'train', trials: o.per, right: 0, exs: [def.id], ended: 'complete', display: 'large' });
  }
  rec.ex.rotate = { mu: o.mu, sd: 0.25, n, nRight: 0, last: t, hist: [] };
  return { rec, def, now: t + 60000, n, nElite };
}
const planFor = (id, n) => ({ mode: 'train', id: 'sx', rated: { [id]: { n, right: 0, rt: [] } }, exs: [id], display: 'large' });

function plateau(t) {
  t.section('the plateau: the ceiling offers elite levels');
  {
    const PX = t.context().PX, P = PX.engine.plateau, mu = muAt(PX, 'rotate', 97);
    const w = world(PX, { sessions: 16, per: 42, theta: mu, mu });
    t.ok(P._.eliteTop(w.rec, w.def, { display: 'large' }), 'at level 97 with the switch off: the top of the ladder');
    const rc = {};
    P.finish(planFor('rotate', 42), w.rec, w.now, rc);
    const ev = rc.plateau.fired;
    t.eq(ev.map((e) => [e.kind, e.change || null, e.detail || null]), [['ceiling', null, { elite: 1 }]], 'a flat stretch there is a ceiling event that offers the elite levels, no settings change');
    const card = P.card(w.rec, w.now + 1000);
    t.ok(card && card.detail && card.detail.elite === 1, "Today's plateau card is that event (it shows the elite offer)");
    t.eq(P._.fixEvent(clone(ev[0])).detail, { elite: 1 }, 'the record\'s repair keeps the offer mark');
    const lowMu = muAt(PX, 'rotate', 70), low = world(PX, { sessions: 16, per: 42, theta: lowMu, mu: lowMu });
    t.ok(!P._.eliteTop(low.rec, low.def, { display: 'large' }), 'at level 70: no elite offer from the plateau');
  }
  {
    const PX = t.context().PX, P = PX.engine.plateau, mu = muAt(PX, 'rotate', 112, true);
    const w = world(PX, { sessions: 16, per: 42, theta: mu, mu, elite: true, on: true });
    const d = P.detect(w.rec, w.def, {}, w.now);
    t.ok(w.nElite > w.n - 640 && d.ready, `switch on: ${w.nElite} of ${w.n} rows are elite and the detector reads them (ready: ${d.ready}, ${d.why || 'evaluated'})`);
    t.ok(!P._.eliteTop(w.rec, w.def, { display: 'large' }), 'switch on: never the elite offer');
    const rc = {};
    P.finish(planFor('rotate', 42), w.rec, w.now, rc);
    t.ok(rc.plateau.fired.every((e) => !(e.detail && e.detail.elite)) && rc.plateau.fired.every((e) => e.kind !== 'ceiling'),
      `a flat stretch inside the elite band is an ordinary plateau (${rc.plateau.fired.map((e) => e.kind + (e.change ? ':' + e.change : '')).join(', ') || 'no event'})`);
  }
}

/* ---------- a reload, a backup, the community export ---------- */

function persist(t) {
  t.section('a reload, a backup, the community export');
  const storage = new SharedStorage();
  const mk = () => {
    const e = t.env({ storage, now: T0 });
    e.PX.engine.fields().forEach((f) => { try { e.PX.core.store.field(f.key, f.def, f.fix); } catch (x) { /* the store's own */ } });
    return e;
  };
  const a = mk(), S = a.PX.core.store;
  t.eq(clone(S.state.elite), {}, 'a new record has the field, empty');
  a.PX.engine.elite.set(S.state, 'rotate', true, T0, 'page');
  a.PX.engine.elite.offerSeen(S.state, 'spin', T0, { level: 96 });
  S.save();
  a.clock.tick(6000);
  const b = mk(), S2 = b.PX.core.store, EL = b.PX.engine.elite;
  t.ok(EL.on(S2.state, 'rotate') && EL.state(S2.state, 'spin').offered === T0, 'a reload keeps the switch and the offer');
  const backup = JSON.parse(S2.exportJSON());
  t.eq(backup.elite, { rotate: { on: 1, t: T0 }, spin: { on: 0, t: null, offered: T0, later: T0 + 28 * DAY } }, 'the backup carries it');
  const P = S2.pooled(), rot = b.PX.ex.get('rotate'), key = b.PX.ex.key(rot);
  t.ok(P.elite && P.elite.rotate.on === 1, 'the community export carries the switches (ids, 0/1 and epoch ms only)');
  t.ok(P.eliteCodes && P.eliteCodes[key] && P.eliteCodes[key].count === b.PX.ex.count(rot) && P.eliteCodes[key].levels.length === 5,
    'its header says how an elite row\'s code reads (code = base + count × e)');
  t.ok(P.events.rows.some((r) => r[1] === 'elite'), 'and the events hold the changes');
  // the trial CSV names an elite row's settings (the values the item showed, then elite=<level>); ordinary rows as before
  const PXb = b.PX, el = PXb.engine.elite.candidates(rot).find((c) => c.e === 5), ord = PXb.engine.model.pool(rot)[0];
  S2.addTrial({ t: T0 + 7000, ex: 'rotate', mode: 'train', code: el.code, seed: 5, outcome: 1, rt: 2100, value: null });
  S2.addTrial({ t: T0 + 8000, ex: 'rotate', mode: 'train', code: ord.code, seed: 6, outcome: 0, rt: 2400, value: null });
  const lines = S2.exportCSV().trim().split('\r\n'), head = lines[0].split(','), col = head.indexOf('params');
  const cell = (k) => lines[lines.length - 2 + k].split(',')[col];
  const ang = rot.dims[0].levels[el.params.angle];
  t.eq(cell(0), `angle=${ang};axis=double-oblique;cubes=16;variant=pick;elite=5`, 'the CSV: an elite row\'s settings as the item showed them, then elite=5');
  const op = ord.params;
  t.eq(cell(1), rot.dims.map((d) => d.key + '=' + d.levels[op[d.key]]).join(';') + ';variant=' + op.variant, 'and an ordinary row as before');
  backup.elite = { rotate: 'broken', Spin: { on: 1 } };
  const imp = S2.importJSON(JSON.stringify(backup));
  t.ok(imp.ok && clone(S2.state.elite) && !EL.on(S2.state, 'rotate') && !('Spin' in S2.state.elite), 'a broken value imports repaired');
}
