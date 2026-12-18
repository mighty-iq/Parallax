/* Rotate's figure kinds in sessions (1.4 part C; docs/dev/v1.4/VARIETY.md; js/engine/trainmix.js kindsHook). With the
   real exercises and simulated learners:
   - the gate: no kind in Train or adaptive Free play before 60 rated Rotate answers with σ ≤ 0.45;
   - after it, about one in four of Rotate's deck items in Train (target, easier, stretch) is a kind item, never a
     warm-up, the closing item or a fluency item; a kind item keeps the run's answer format, its row logs the kind's
     code (decoded back to the kind's variant) and its predicted difficulty is its cube twin's;
   - a kind switched off in Your Train mix never comes in Train, while Free play's adaptive items still deal it at the
     share and otherwise keep to the cube forms;
   - Path, the Daily and the Climb never deal a kind. */
import { newRecord, Learner, playSession } from './fixtures/learner.mjs';

const DAY = 86400000;
const T0 = Date.UTC(2026, 11, 1, 9, 0, 0);

export async function run(t) {
  const PX = t.context().PX, E = PX.engine, def = PX.ex.get('rotate'), L = def.lib;
  t.ok(def && Array.isArray(def.kinds) && def.kinds.length > 0, 'rotate declares figure kinds');
  t.ok(E.modes.hooks('pick').some((h) => h.id === 'trainmix.kinds' && h.order === 87), 'the kinds hook runs at order 87 (after dims, plateau and bets; before elite, the mix forms and dims.scoped)');
  const C = E.config.kinds;
  t.eq([C.share, C.after, C.sd], [0.25, 60, 0.45], 'config kinds: share 0.25, after 60 answers with σ ≤ 0.45');
  const kindVar = (v) => !!L.KIND_OF[v];

  // a learner who trains Rotate (pinned) day after day
  const rec = newRecord(PX, T0, { betTrials: false });
  const learner = new Learner(PX, 41);
  const rows = [], early = [];
  let day = 0, gateDay = null;
  const open = () => { const st = E.est.get(rec, def, { display: 'large' }); return st.n >= C.after && st.sd <= C.sd; };
  for (; day < 40; day++) {
    const before = open();
    if (before && gateDay === null) gateDay = day;
    const r = playSession(PX, rec, learner, 'train', { now: T0 + day * DAY, minutes: 20, display: 'large', pin: 'rotate' }, day);
    // a session the gate opened in counts for neither side
    for (const x of r.steps) if (x.step.exId === 'rotate') { if (before) rows.push(x); else if (!open()) early.push(x); }
    if (rows.length >= 900) break;
  }
  t.ok(gateDay !== null && gateDay > 0, `the gate opens after the first sessions (day ${gateDay})`);
  t.eq(early.filter((x) => kindVar(x.step.params.variant)).length, 0, `before the gate: no kind item in ${early.length} Rotate items of Train`);
  const deck = rows.filter((x) => ['target', 'easy', 'stretch', 'weak'].includes(x.step.kind));
  const kinds = rows.filter((x) => kindVar(x.step.params.variant));
  const share = kinds.length / Math.max(1, deck.length);
  t.ok(rows.length >= 300, `enough Rotate items after the gate (${rows.length})`);
  t.near(share, 0.25, 0.06, `about one in four of the deck's Rotate items is a kind item (${kinds.length} of ${deck.length}: ${(100 * share).toFixed(1)} %)`);
  t.ok(kinds.every((x) => ['target', 'easy', 'stretch', 'weak', 'stretch1', 'lead', 'drill'].includes(x.step.kind)), 'kind items only among deck items (never warm-ups, closing or fluency items)');
  t.ok(rows.filter((x) => ['warmup', 'last', 'fluency'].includes(x.step.kind)).every((x) => !kindVar(x.step.params.variant)), 'warm-ups, closing and fluency items stay cube items');
  // the row: its code is the kind variant's (the per-trial log of the kind), decoded back
  let codes = true, format = true, twin = true;
  const byKind = {};
  for (const x of kinds) {
    const p = PX.ex.decodeParams(def, x.out.row[E.log.COL.code]);
    if (p.variant !== x.step.params.variant) codes = false;
    byKind[L.kindOf(p.variant)] = (byKind[L.kindOf(p.variant)] || 0) + 1;
    const tw = Object.assign({}, x.step.params, { variant: L.baseOf(x.step.params.variant) });
    if (def.difficulty(tw) !== def.difficulty(x.step.params) || def.chance(tw) !== x.step.g) twin = false;
    if (x.step.newRun === false && x.step.stage === undefined) format = false;
  }
  t.ok(kinds.length > 0 && codes, 'each kind item\'s row logs the kind variant\'s code (pooled exports see the kind)');
  t.ok(twin, 'a kind item has its cube twin\'s difficulty and guessing rate');
  t.ok(def.kinds.every((k) => byKind[k.id] > 0), 'every kind comes up: ' + JSON.stringify(byKind));
  // the run's answer format: consecutive items of one Rotate run share the base variant
  let runOk = true;
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1].step, b = rows[i].step;
    // stage 1 runs keep one variant (schedule.nextRun); later stages mix the cube forms
    if (a.sessionId === b.sessionId && !b.newRun && a.i + 1 === b.i && b.stage === 1 && a.stage === 1 && L.baseOf(a.params.variant) !== L.baseOf(b.params.variant)) runOk = false;
  }
  t.ok(runOk, 'a kind item keeps its run\'s answer format (same or mirror, or pick) where a run keeps one');

  // switched off in Your Train mix: never in Train; Free play still deals it at the share
  const off = def.kinds[0];
  const res = E.trainmix.setForm(rec, 'rotate', off.id, false, T0 + (day + 1) * DAY, 'settings');
  t.ok(res.ok && res.changed && !E.trainmix.formOn(rec, 'rotate', off.id) && E.trainmix.formsOff(rec, def).includes(off.of.pick), `${off.id} switched off: both its variants are off`);
  const after = [];
  for (let d = day + 1; d < day + 6; d++) {
    const r = playSession(PX, rec, learner, 'train', { now: T0 + d * DAY, minutes: 20, display: 'large', pin: 'rotate' }, d);
    for (const x of r.steps) if (x.step.exId === 'rotate') after.push(x);
  }
  t.eq(after.filter((x) => L.kindOf(x.step.params.variant) === off.id).length, 0, `${off.id} off: none of ${after.length} Rotate items in Train is one`);
  const free = [];
  for (let d = day + 6; d < day + 12; d++) {
    const r = playSession(PX, rec, learner, 'free', { now: T0 + d * DAY, exId: 'rotate', trials: 40, display: 'large' }, d);
    for (const x of r.steps) free.push(x);
  }
  const fk = free.filter((x) => kindVar(x.step.params.variant));
  t.near(fk.length / free.length, 0.25, 0.08, `adaptive Free play deals kinds at the share (${fk.length} of ${free.length}), switched-off ones too (${fk.filter((x) => L.kindOf(x.step.params.variant) === off.id).length} ${off.id})`);
  t.ok(free.every((x) => kindVar(x.step.params.variant) || ['samediff', 'pick'].includes(x.step.params.variant)), 'Free play\'s other adaptive items keep to the cube forms');
  // before the gate Free play keeps to the cube forms too
  const rec2 = newRecord(PX, T0, {});
  const r2 = playSession(PX, rec2, new Learner(PX, 42), 'free', { now: T0, exId: 'rotate', trials: 40, display: 'large' }, 0);
  t.eq(r2.steps.filter((x) => kindVar(x.step.params.variant)).length, 0, 'adaptive Free play before the gate: cube forms only');

  // Path, the Daily and the Climb deal no kind
  const path = playSession(PX, rec, learner, 'path', { now: T0 + (day + 13) * DAY, exId: 'rotate', minutes: 20, display: 'large' }, day + 13);
  t.ok(path.steps.length > 0 && path.steps.every((x) => !kindVar(x.step.params.variant)), `Path deals no kind (${path.steps.length} items)`);
  let daily = 0, dailyKinds = 0;
  for (let d = 0; d < 20; d++) {
    const r = playSession(PX, rec, learner, 'daily', { now: Date.UTC(2026, 11, 20 + d, 12), display: 'large' }, day + 14 + d);
    for (const x of r.steps) if (x.step.exId === 'rotate') { daily++; if (kindVar(x.step.params.variant)) dailyKinds++; }
  }
  t.ok(daily > 0 && dailyKinds === 0, `the Daily deals no kind (${daily} Rotate items over 20 days)`);
  let climb = 0, climbKinds = 0;
  for (let w = 0; w < 8; w++) {
    const wk = E.climb.week(Date.UTC(2026, 11, 21 + 7 * w, 12));
    for (let a = 0; a < 3; a++) for (let rung = 1; rung <= 20; rung++) for (let m = 0; m < 2; m++) {
      const it = E.climb.item(wk, a, rung, m, null);
      if (it && it.exId === 'rotate') { climb++; if (kindVar(it.params.variant)) climbKinds++; }
    }
  }
  t.ok(climb > 0 && climbKinds === 0, `the Climb deals no kind (${climb} Rotate rungs over 8 weeks)`);
}
