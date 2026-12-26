/* "Your Train mix" (v1.3; docs/dev/v1.3/MIX.md; js/engine/trainmix.js, its joins in schedule.js, modes.js, bets.js
   and plateau.js). With the real exercises:
   - a record without the setting (or with an empty one) deals exactly as the 1.3.0 release candidate did: the
     first 200 Train picks of four fixed simulated players (fixtures/mix-baseline.json, written on the release
     candidate before the mix existed; fixtures/mix-picks.mjs). Since 1.4 some settings are dealt nowhere
     (def.excludes): with them put back the picks are still the candidate's, so they are the only change;
   - the gate: Train, Today's plan (a Train plan), the beginner order, Path without a chosen exercise and the mode
     suggestions never deal a switched-off exercise over many sessions; explicit picks (a pin, "Train this
     exercise", a chosen Path, Free play) still do; the Daily, the Climb and the Spatial Check deal what they dealt;
   - the forms: Knots' ring and Orient's 3D board switched off are never dealt in Train or Path (not by a run, the
     look layer, a plateau change or an earlier pick hook's filter), Free play still deals them;
   - the guard (at least three on, the DAT-style focus counted), and rest days or a test pause that leave fewer:
     Train runs with what is left;
   - the DAT-style formats and the focus as one setting (js/ui/overlap.js loaded: the focus keeps its history);
   - the events ('mix' rows), the stored value's repair, a reload, a backup and the community export. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, MANIFEST, SharedStorage, wrapSource } from './run.mjs';
import { newRecord, Learner, playSession } from './fixtures/learner.mjs';
import { picks, SCENARIOS, T0 } from './fixtures/mix-picks.mjs';

const DAY = 86400000;
const PATS = ['openings', 'patviews', 'angles', 'patfold', 'cubes', 'form'];
const variantOf = (key) => (/variant=(\w+)/.exec(key) || [])[1] || null;
const clone = (x) => JSON.parse(JSON.stringify(x));

export async function run(t) {
  const c = t.context();
  t.ok(!c.loadErrors.length, 'every pure file loads: ' + c.loadErrors.slice(0, 2).join(' | '));
  const PX = c.PX;
  t.ok(!!PX.engine.trainmix, 'PX.engine.trainmix is loaded');
  baseline(t);
  gate(t, PX);
  explicit(t, PX);
  shared(t);
  forms(t);
  guard(t, PX);
  focus(t);
  events(t, PX);
  persist(t);
}

/* ---------- no setting: the release candidate's picks ---------- */

function baseline(t) {
  t.section('no mix setting: the picks of 1.3.0 RC');
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/node/fixtures/mix-baseline.json'), 'utf8'));
  // v1.4, changed on purpose (DECISIONS 18 Dec, def.excludes): the cells no fair item fills, some of Rotate's settings and
  // Spin's ordinary pick form, are dealt nowhere. withAll puts them back (PX.ex.excluded is the one place that names them).
  // v1.4.2, changed on purpose (docs/dev/v1.4/HARD.md A): an exercise's first answers move its rating faster. app() is the
  // app with that switched off (config.start.on), so everything else still deals what the candidate dealt.
  const app = () => { const PX = t.context().PX; PX.engine.configure({ start: { on: false } }); return PX; };
  const withAll = () => { const PX = app(); PX.ex.excluded = () => false; return PX; };
  const SETTINGS = [['', null], ['with the setting stored as null', (r) => { r.settings.trainMix = null; }], ['with an empty mix', (r) => { r.settings.trainMix = { off: [], forms: [] }; }]];
  const PX = t.context().PX;
  const paramsOf = (key) => Object.fromEntries(key.split(',').map((x) => x.split('=')).map(([k, v]) => [k, /^\d+$/.test(v) ? +v : v]));
  const leftOut = (x) => PX.ex.excluded(PX.ex.get(x[0]), paramsOf(x[1]));
  let met = 0;
  for (const name of Object.keys(SCENARIOS)) {
    for (const [what, m] of SETTINGS) t.eq(picks(withAll(), name, 200, m), base[name], `${name}: the first 200 Train picks are those of the release candidate${what ? ', ' + what : ''} (the settings 1.4 leaves out put back)`);
    // as the app deals: the candidate's picks up to its first left-out one, and none of those
    const first = base[name].findIndex(leftOut), n = first < 0 ? 200 : first, now = picks(app(), name, 200, null);
    if (first >= 0) met++;
    t.eq(now.slice(0, n), base[name].slice(0, n), `${name}: as the app deals them, the same picks ${first < 0 ? 'throughout (the candidate dealt none of the settings left out)' : 'up to the candidate\'s first left-out setting (pick ' + (first + 1) + ')'}`);
    t.ok(now.length === 200 && !now.some(leftOut), `${name}: none of its 200 picks is a left-out setting`);
    for (const [what, m] of SETTINGS.slice(1)) t.eq(picks(app(), name, 200, m), now, `${name}: the same picks ${what}`);
  }
  t.ok(met >= 2, `the candidate's picks held left-out settings in ${met} of ${Object.keys(SCENARIOS).length} players`);
  // the scenarios reach what the switches change, so "unchanged" means something
  const all = [].concat(...Object.values(base));
  t.ok(all.some((x) => x[0] === 'knots' && variantOf(x[1]) === 'ring'), 'the baseline holds ring items');
  t.ok(all.some((x) => x[0] === 'orient' && variantOf(x[1]) === 'scene' && x[4] === 'look'), 'the baseline holds 3D board items of the look layer');
  t.ok(all.some((x) => PATS.includes(x[0])), 'the baseline holds DAT-style formats (the focus on)');
}

/* ---------- the gate ---------- */

function days(PX, rec, seed, n, opts = {}) {
  const learner = new Learner(PX, seed), steps = [], plans = [];
  for (let d = 0; d < n; d++) {
    const r = playSession(PX, rec, learner, opts.mode || 'train', Object.assign({ now: T0 + d * DAY + 3600000, minutes: 10, display: 'large' }, opts.o || {}), d);
    steps.push(...r.steps.map((x) => x.step));
    plans.push(r.plan);
  }
  return { steps, plans };
}

function gate(t, PX) {
  t.section('the gate: automatic choices');
  const E = PX.engine, SCH = E.schedule, C = E.config, X = E.trainmix;
  const OFF = ['rotate', 'fold', 'knots', 'track'];
  const rec = newRecord(PX, T0);
  rec.settings.trainMix = { off: OFF.slice(), forms: [] };
  t.ok(OFF.every((id) => !SCH.auto(rec, PX.ex.get(id), T0)) && SCH.auto(rec, PX.ex.get('spin'), T0), 'schedule.auto leaves the switched-off exercises out, and only them');
  // the beginner order: a new player starts with the order's first exercises that are on
  const first = C.session.beginner.filter((id) => !OFF.includes(id) && !PX.ex.get(id).pat).slice(0, 3);
  t.eq(SCH.choose(rec, {}, T0).exs, first, `a new player's first session skips them in the beginner order (${first})`);
  // Train over many sessions (also Today's plan: a Train plan on a copy of the record)
  const run = days(PX, rec, 21, 14);
  const dealt = new Set(run.steps.map((s) => s.exId));
  t.ok(run.steps.length > 500 && OFF.every((id) => !dealt.has(id)), `14 days of Train: ${run.steps.length} items, none of ${OFF} (dealt: ${[...dealt]})`);
  t.ok(run.plans.every((p) => p.exs.every((id) => !OFF.includes(id))), 'every Train plan leaves them out');
  let planOk = true;
  for (let k = 0; k < 20; k++) {
    const p = E.modes.start(clone(rec), 'train', { now: T0 + (14 + k) * DAY, display: 'large' });
    if (p.exs.some((id) => OFF.includes(id))) planOk = false;
    const one = E.modes.start(clone(rec), 'train', { now: T0 + (14 + k) * DAY, minutes: 5, count: 1 });
    if (one.exs.some((id) => OFF.includes(id))) planOk = false;
  }
  t.ok(planOk, 'Today\'s plans over 20 days (full and the rest of a day) never hold them');
  // Path without a chosen exercise: the most recent Path exercise is switched off
  const rp = newRecord(PX, T0);
  E.path.state(rp, 'fold').lastAt = T0 - 1000;
  t.eq(E.modes.start(clone(rp), 'path', { now: T0, minutes: 5 }).exs, ['fold'], 'Path without a pick takes the most recent Path exercise …');
  rp.settings.trainMix = { off: ['fold'], forms: [] };
  const pp = E.modes.start(clone(rp), 'path', { now: T0, minutes: 5 }).exs;
  t.ok(pp.length === 1 && pp[0] !== 'fold', `… and another one once it is switched off (${pp})`);
  // mode suggestions
  const rs = newRecord(PX, T0);
  days(PX, rs, 22, 2);
  const s1 = E.modes.suggest(rs, T0 + 3 * DAY);
  t.ok(!!s1, `a suggestion after two days (${s1 && s1.key})`);
  if (s1) {
    X.set(rs, [s1.exId], false, T0 + 3 * DAY, 'settings');
    const s2 = E.modes.suggest(rs, T0 + 3 * DAY);
    t.ok(!s2 || s2.exId !== s1.exId, `switched off, ${s1.exId} is not suggested any more (${s2 && s2.key})`);
  }
  // the DAT-style focus on, one format switched off: never chosen, never the rule's format
  const rf = newRecord(PX, T0, { patFocus: true });
  rf.settings.trainMix = { off: ['form', 'openings'], forms: [] };
  const rfRun = days(PX, rf, 23, 10);
  const pats = new Set(rfRun.steps.map((s) => s.exId).filter((id) => PATS.includes(id)));
  t.ok(pats.size >= 3 && !pats.has('form') && !pats.has('openings'), `focus on, Form and Openings off: 10 days deal ${[...pats]}`);
  t.ok(rfRun.plans.every((p) => p.patPick !== 'form' && p.patPick !== 'openings'), 'the focus\'s own rule never puts a switched-off format in');
  t.eq(SCH.beginOrder(rf).slice(0, 6), C.session.patOrder, 'the beginner order itself is unchanged (choose() skips what is off)');
}

function explicit(t, PX) {
  t.section('explicit picks are never filtered');
  const E = PX.engine;
  const rec = newRecord(PX, T0);
  rec.settings.trainMix = { off: ['rotate', 'orient'], forms: [] };
  t.eq(E.modes.start(clone(rec), 'train', { now: T0, pin: 'rotate', minutes: 5 }).exs[0], 'rotate', '"Train, with Rotate as focus" (a pin) still opens with Rotate');
  const rp = clone(rec);
  rp.train.pins = ['rotate'];
  t.eq(E.schedule.choose(rp, {}, T0).roles.focus, 'rotate', 'a stored pin is the focus');
  t.eq(E.modes.start(clone(rec), 'path', { now: T0, exId: 'orient', minutes: 5 }).exs, ['orient'], 'a chosen Path runs');
  const fp = E.modes.start(clone(rec), 'free', { now: T0, exId: 'rotate', trials: 5 });
  t.ok(!fp.unavailable && fp.exs[0] === 'rotate', 'Free play runs');
  const pr = days(PX, clone(rec), 24, 1, { o: { pin: 'orient' } });
  t.ok(pr.steps.some((s) => s.exId === 'orient'), 'a pinned Train session deals the pinned exercise');
}

// The Daily, the Climb and the Spatial Check deal the same items with and without a mix.
function shared(t) {
  t.section('the Daily, the Climb and the Spatial Check ignore the mix');
  const play = (mode, mix, o = {}) => {
    const PX = t.context().PX, rec = newRecord(PX, T0);
    if (mix) rec.settings.trainMix = mix;
    const r = playSession(PX, rec, new Learner(PX, 31), mode, Object.assign({ now: T0 + DAY, display: 'large' }, o), 1);
    return { steps: r.steps.map((x) => [x.step.exId, x.step.key, x.step.seed]), un: r.plan.unavailable || null };
  };
  const MIX = { off: ['rotate', 'fold', 'nets', 'slice', 'views', 'knots', 'spin', 'hidden', 'span', 'track', 'orient', 'homing', 'reckon', 'steer', 'centralpoint'], forms: ['knots:ring', 'orient:scene'] };
  for (const mode of ['daily', 'climb', 'check']) {
    const a = play(mode, null), b = play(mode, MIX);
    t.ok(!a.un && a.steps.length > 0, `${mode}: a session runs (${a.steps.length} items${a.un ? ', ' + a.un : ''})`);
    t.eq(b.steps, a.steps, `${mode}: the same items with fifteen exercises and both forms switched off`);
  }
}

/* ---------- the forms ---------- */

function forms(t) {
  t.section('forms: Knots\' ring and Orient\'s 3D board');
  const off = (forms) => (r) => { r.settings.trainMix = { off: [], forms }; };
  const kn = picks(t.context().PX, 'knots', 400, off(['knots:ring']));
  const kv = new Set(kn.filter((x) => x[0] === 'knots').map((x) => variantOf(x[1])));
  t.ok(kn.filter((x) => x[0] === 'knots').length > 80 && !kv.has('ring') && kv.size >= 3, `ring off: Train with Knots as focus deals ${[...kv]}, never the ring`);
  const or = picks(t.context().PX, 'orient', 400, off(['orient:scene']));
  const ov = or.filter((x) => x[0] === 'orient');
  t.ok(ov.length > 80 && ov.every((x) => variantOf(x[1]) !== 'scene') && or.every((x) => x[4] !== 'look'), `board off: ${ov.length} Orient items, no board and no look-layer step (the bet trials left: every add-on runs)`);
  const both = picks(t.context().PX, 'orient', 200, off(['knots:ring']));
  t.ok(both.some((x) => x[4] === 'look'), 'the ring switched off leaves the board alone');

  const PX = t.context().PX, E = PX.engine;
  // Path on the exercise (a chosen Path: the forms are still automatic)
  const rk = newRecord(PX, T0);
  rk.settings.trainMix = { off: [], forms: ['knots:ring'] };
  const pk = days(PX, rk, 41, 6, { mode: 'path', o: { exId: 'knots' } }).steps;
  t.ok(pk.length > 100 && pk.every((s) => s.params.variant !== 'ring'), `a chosen Path on Knots: ${pk.length} items, no ring`);
  const ro = newRecord(PX, T0, { betTrials: false });
  ro.settings.trainMix = { off: [], forms: ['orient:scene'] };
  const po = days(PX, ro, 42, 6, { mode: 'path', o: { exId: 'orient' } }).steps;
  t.ok(po.length > 100 && po.every((s) => s.params.variant !== 'scene' && s.layer !== 'look'), `a chosen Path on Orient: ${po.length} items, no board`);
  const ro2 = newRecord(PX, T0, { betTrials: false });
  t.ok(days(PX, ro2, 42, 6, { mode: 'path', o: { exId: 'orient' } }).steps.some((s) => s.params.variant === 'scene'), '… where the same Path without the switch deals the board');
  // Free play still offers both
  const fk = days(PX, clone(rk), 43, 1, { mode: 'free', o: { exId: 'knots', trials: 6, params: { rope: 0, spacing: 0, variant: 'ring' } } }).steps;
  t.ok(fk.length === 6 && fk.every((s) => s.params.variant === 'ring'), 'Free play deals the ring when picked');
  const fo = days(PX, clone(ro), 44, 1, { mode: 'free', o: { exId: 'orient', trials: 6, params: { shift: 0, objects: 0, tolerance: 0, view: 0, variant: 'scene' } } }).steps;
  t.ok(fo.length === 6 && fo.every((s) => s.params.variant === 'scene'), 'Free play deals the board when picked');
  // a run never opens on the ring (schedule's lruVariant), the filters keep it out (modes' autoFilter)
  const def = PX.ex.get('knots');
  const lr = newRecord(PX, T0);
  E.est.exEntry(lr, 'knots').lru = { 'variant=pull': 9, 'variant=untie': 8, 'variant=tie': 7, 'variant=link': 6 };
  const plan = { exs: ['knots'], quota: { knots: 20 }, count: {}, stage: { knots: 1 }, run: null, rng: PX.rng(5) };
  t.eq(E.schedule.nextRun(Object.assign({}, plan), lr).variant, 'ring', 'a stage-1 run opens on the least used variant: the ring …');
  lr.settings.trainMix = { off: [], forms: ['knots:ring'] };
  t.eq(E.schedule.nextRun(Object.assign({}, plan), lr).variant, 'link', '… and on the next least used once the ring is off');
  const f = E.modes._.autoFilter(def, null, lr), ring = E.model.pool(def).filter((c) => c.params.variant === 'ring');
  t.ok(!!f && ring.length > 0 && ring.every((c) => !f(c)), 'Train\'s and Path\'s filter (with the record) leaves every ring item out');
  const f0 = E.modes._.autoFilter(def, null), f1 = E.modes._.autoFilter(def, null, newRecord(PX, T0));
  t.ok(E.model.pool(def).every((cc) => f0(cc) === f1(cc)), 'without a setting the filter passes exactly the items it passed before');
  // a plateau change never names a switched-off form
  t.eq(E.plateau.signals(newRecord(PX, T0), def, null, T0).otherwise.detail.variant, 'ring', 'a plateau change may name the ring …');
  t.eq(E.plateau.signals(lr, def, null, T0).otherwise.detail.variant, 'link', '… but not once it is switched off');
  // the forms' pick hook (order 89) holds the line whatever an earlier hook sets
  const offHook = E.modes.hook('pick', (p, r, d, o) => { if (d.id === 'knots') o.filter = (cc) => cc.params.variant === 'ring'; return null; }, { id: 'test.mix-ring', order: 50 });
  try {
    const forced = days(PX, newRecord(PX, T0), 45, 1, { o: { pin: 'knots' } }).steps.filter((s) => s.exId === 'knots');
    t.ok(forced.length > 10 && forced.every((s) => s.params.variant === 'ring'), 'a test hook that forces the ring is obeyed without the switch …');
    const r2 = newRecord(PX, T0);
    r2.settings.trainMix = { off: [], forms: ['knots:ring'] };
    const held = days(PX, r2, 45, 1, { o: { pin: 'knots' } }).steps.filter((s) => s.exId === 'knots');
    t.ok(held.length > 10 && held.every((s) => s.params.variant !== 'ring'), `… and overruled with it (${held.length} Knots items, no ring)`);
  } finally { offHook(); }
}

/* ---------- the guard ---------- */

function guard(t, PX) {
  t.section('the guard: at least three on');
  const X = PX.engine.trainmix, SCH = PX.engine.schedule;
  const train = PX.ex.list('train'), plain = train.filter((d) => !d.pat).map((d) => d.id);
  t.eq(X.MIN, 3, 'MIN is 3');
  const rec = newRecord(PX, T0);
  t.eq(X.count(rec), plain.length, `a new record: the ${plain.length} exercises that are not DAT-style are on`);
  t.eq(X.count(newRecord(PX, T0, { patFocus: true })), train.length, `the focus on: all ${train.length}`);
  t.ok(X.set(rec, plain.slice(3), false, T0, 'settings').ok && X.count(rec) === 3, 'switching off all but three works');
  const g = X.guard(rec);
  t.eq([g.n, g.locked], [3, plain.slice(0, 3)], 'the guard locks the last three');
  const no = X.set(rec, [plain[0]], false, T0, 'settings');
  t.eq([no.ok, no.why, X.count(rec)], [false, 'min', 3], 'a fourth switch off is refused and nothing changes');
  t.ok(!X.can(rec, plain.slice(0, 2), false) && X.can(rec, [plain[5]], true), 'can(): an All off that would leave fewer cannot; switching on always can');
  // the focus counts: six formats on, then three of them
  const rf = newRecord(PX, T0, { patFocus: true });
  t.ok(X.set(rf, plain, false, T0).ok && X.count(rf) === 6, 'focus on: every other exercise off leaves the six formats');
  t.ok(X.set(rf, PATS.slice(0, 3), false, T0).ok && X.count(rf) === 3, '… three formats off: three left');
  t.eq(X.set(rf, [PATS[3]], false, T0).why, 'min', '… the next one is refused');
  t.eq(X.guard(rf).locked, PATS.slice(3), 'the three formats left are locked');
  // rest days or a test pause leave fewer: Train runs with what is left
  const rr = newRecord(PX, T0);
  X.set(rr, plain.slice(3), false, T0);
  rr.settings.testPause = { ids: plain.slice(0, 2), until: PX.engine.day(T0 + 5 * DAY) };
  const ch = SCH.choose(rr, {}, T0);
  t.eq(ch.exs, [plain[2]], `three on, two paused before a test: Train runs with the one left (${ch.exs})`);
  const pl = PX.engine.modes.start(clone(rr), 'train', { now: T0, minutes: 5 });
  t.ok(!pl.unavailable && pl.exs.length === 1, 'and its plan runs');
  t.eq(X.guard(rr).n, 3, 'the guard counts the switches, not the pause');
}

/* ---------- the DAT-style formats and the focus: one setting ---------- */

function focus(t) {
  t.section('the DAT-style formats and the focus: one setting');
  const c = t.context();
  c.run(wrapSource(fs.readFileSync(path.join(ROOT, 'js/ui/overlap.js'), 'utf8')));
  const PX = c.PX, X = PX.engine.trainmix, O = PX.ui.overlap;
  t.ok(!!O && typeof O.setFocus === 'function', 'overlap.js loads');
  const onPats = (r) => PATS.filter((id) => X.on(r, id));
  const rec = newRecord(PX, T0);
  t.eq(onPats(rec), [], 'focus off: no format is on');
  let r = X.set(rec, ['form'], true, T0, 'settings');
  t.ok(r.ok && r.focus === true && rec.settings.patFocus === true, 'turning Form on turns the focus on');
  t.eq(onPats(rec), ['form'], '… and only Form is on: the others stay as they were shown');
  t.eq(clone(rec.hygiene.focus), [[Math.floor(T0 / 1000), 1]], 'the focus keeps its history entry (overlap.js setFocus)');
  t.ok(PX.engine.schedule.auto(rec, PX.ex.get('form'), T0) && !PX.engine.schedule.auto(rec, PX.ex.get('cubes'), T0), 'schedule.auto agrees');
  r = X.set(rec, ['form'], false, T0 + 1000, 'settings');
  t.ok(r.ok && r.focus === false && rec.settings.patFocus === false && onPats(rec).length === 0, 'turning the last format off turns the focus off');
  t.eq(clone(rec.hygiene.focus).map((e) => e[1]), [1, 0], '… with its history entry');
  // the focus's own switch after every format was switched off: all six on
  O.setFocus(rec, true, T0 + 2000);
  t.eq(onPats(rec), PATS, 'the focus\'s own switch then turns all six on');
  // the focus's own switch keeps the per-format choice
  X.set(rec, ['cubes'], false, T0 + 3000);
  t.eq(onPats(rec), PATS.filter((id) => id !== 'cubes'), 'one format off: five on');
  O.setFocus(rec, false, T0 + 4000);
  t.eq(onPats(rec), [], 'the focus switched off: none');
  O.setFocus(rec, true, T0 + 5000);
  t.eq(onPats(rec), PATS.filter((id) => id !== 'cubes'), 'switched on again: the same five, Painted Cubes still off');
  // the group's All on and All off
  const rg = newRecord(PX, T0);
  t.ok(X.set(rg, PATS, true, T0).focus === true && onPats(rg).length === 6, 'All on with the focus off: the focus on, all six on');
  t.ok(X.set(rg, PATS, false, T0).focus === false && onPats(rg).length === 0 && rg.settings.patFocus === false, 'All off: the focus off');
  // a focus switch made elsewhere is logged as a mix event
  const re = newRecord(PX, T0);
  re.settings.trainMix = { off: ['angles'], forms: [] };
  O.setFocus(re, true, T0);
  const ev = X.focusEvent(re, false, T0, 'focus');
  t.ok(!!ev, 'a focus switch made elsewhere gives an event');
  t.eq(ev && ev[3], { off: [], on: PATS.filter((id) => id !== 'angles'), n: 23, src: 'focus' }, '… naming the formats it turned on (Angles stays off)');
  t.eq(X.focusEvent(re, true, T0, 'focus'), null, 'no event when the focus did not change');
}

/* ---------- events and the stored value ---------- */

function events(t, PX) {
  t.section('events and the stored value');
  const X = PX.engine.trainmix, EV = PX.engine.events;
  t.eq(EV.kinds().mix, { owner: 'MIX', fields: { off: 'list', on: 'list', n: 'int', src: 'token' } }, 'the events kind "mix"');
  const rec = newRecord(PX, T0);
  X.set(rec, ['views', 'slice'], false, T0, 'settings');
  X.set(rec, ['views'], true, T0 + 1000, 'library');
  X.setForm(rec, 'orient', 'scene', false, T0 + 2000, 'library');
  X.setForm(rec, 'orient', 'scene', false, T0 + 3000, 'library'); // no change: no row
  X.setForm(rec, 'orient', 'scene', true, T0 + 4000, 'settings');
  const rows = EV.list(rec, { kind: 'mix' }).map((e) => [e.t - T0, e.exId, e.data]);
  t.eq(rows, [
    [0, null, { off: ['slice', 'views'], on: [], n: 16, src: 'settings' }],
    [1000, 'views', { off: [], on: ['views'], n: 17, src: 'library' }],
    [2000, 'orient', { off: ['orient:scene'], on: [], n: 17, src: 'library' }],
    [4000, 'orient', { off: [], on: ['orient:scene'], n: 17, src: 'settings' }],
  ], 'every change is one row: the ids and forms switched off and on, how many are on, where');
  t.eq(clone(rec.settings.trainMix), { off: ['slice'], forms: [] }, 'the stored value');
  X.set(rec, ['slice'], true, T0 + 5000);
  t.eq(rec.settings.trainMix, null, 'everything back on: no setting');
  t.eq(EV.fix(clone(rec.events)).rows.filter((r) => r[1] === 'mix').length, 5, 'the rows survive the store\'s repair');
  // the repair
  t.eq(X.fix({ off: ['rotate', 'Bad', 'rotate', 'zz-new'], forms: ['knots:ring', 'knots:pull', 'x'] }), { off: ['rotate', 'zz-new'], forms: ['knots:ring'] }, 'fix: ids kept once (a newer build\'s too), only the forms there are');
  t.eq([X.fix(null), X.fix(undefined), X.fix({ off: [], forms: [] }), X.fix('x'), X.fix([1])], [null, null, null, undefined, undefined], 'fix: empty is null, junk is no setting');
  t.ok(X.set(rec, ['nonexistent'], false, T0).why === 'none' && X.setForm(rec, 'knots', 'pull', false, T0).ok === false, 'unknown exercises and forms change nothing');
}

function persist(t) {
  t.section('a reload, a backup, the community export');
  const storage = new SharedStorage();
  const mk = () => {
    const e = t.env({ files: [...MANIFEST], exercises: false, storage, now: T0 });
    PATS.concat(['rotate', 'fold', 'spin', 'nets']).forEach((id, i) => e.PX.ex.define({
      id, code: 'EX-' + (i + 1), name: id, short: id, abilities: ['Vz'], cell: null, role: 'train', pat: PATS.includes(id), answer: 'choice', nOptions: 4, base: -2,
      dims: [{ key: 'a', label: 'A', levels: [0, 1], step: 0.5 }], chance() { return 0.25; },
      generate(rng, params) { return { ex: id, seed: rng.seed, params, key: 0 }; }, validate() { return true; }, score(item, r) { return { correct: r === item.key }; },
    }));
    // the engine's fields as js/ui/app.js registers them, the setting as js/ui/trainmix.js does
    e.PX.engine.fields().forEach((f) => e.PX.core.store.field(f.key, f.def, f.fix));
    e.PX.core.store.setting('trainMix', { def: null, type: 'json', fix: (v) => e.PX.engine.trainmix.fix(v) });
    return e;
  };
  const a = mk(), S = a.PX.core.store;
  t.eq(S.state.settings.trainMix, null, 'a new record has no mix');
  a.PX.engine.trainmix.set(S.state, ['nets'], false, T0, 'settings');
  S.save();
  a.clock.tick(6000);
  const b = mk(), S2 = b.PX.core.store;
  t.eq(clone(S2.state.settings.trainMix), { off: ['nets'], forms: [] }, 'a reload keeps it');
  const backup = JSON.parse(S2.exportJSON());
  t.eq(backup.settings.trainMix, { off: ['nets'], forms: [] }, 'the backup carries it');
  const pooled = S2.pooled();
  t.ok(!('settings' in pooled) && pooled.events.rows.some((r) => r[1] === 'mix'), 'the community export carries the events, never the setting');
  backup.settings.trainMix = 'broken';
  const imp = S2.importJSON(JSON.stringify(backup));
  t.ok(imp.ok && S2.state.settings.trainMix === null, 'a broken value imports as no mix');
}
