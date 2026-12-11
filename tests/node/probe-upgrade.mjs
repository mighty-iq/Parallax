/* A probe upgrade on a record from 1.2, with the real probes (v1.3, F-probes; shared by level.test.mjs and
   wordlinks.test.mjs). The convention (DECISIONS 18–19 Nov): a probe upgrade switches to its new version for every
   record; each version is its own probe in the trend model (its own level and familiarity, folded into the
   composite once), the earlier version's range stays in def.past, and a new version counts as new (two easy items
   and its worked example first). This plays a B1 whose bookkeeping is relabelled as version 1 (what a 1.2 copy left:
   the trial rows' exercise index 'id@1' and the entry's pv), then a B2 on the current version, and checks that the
   versions never mix: the plan, the stored entries, the trend model's input and fit, the rows each version's
   repeat guard reads, and (Level) a practice mark made on version 1. */
import { newRecord } from './fixtures/learner.mjs';

const DAY = 86400000;
const T0 = Date.UTC(2026, 10, 2, 18, 0, 0);

function playCheck(PX, rec, kind, at, right) {
  const E = PX.engine, A = E.assess;
  const plan = E.modes.start(rec, 'check', { now: at, kind, optional: true }), shown = {}, past = {}, steps = [];
  let i = 0;
  for (; i < 120; i++) {
    const st = E.modes.next(plan, rec, at + i * 9000);
    if (!st || st.done) break;
    const def = PX.ex.get(st.exId);
    // as js/ui/measure.js draws it: no stem this run or this version's last rows showed
    const item = A.freshItem(rec, def, st, shown[def.id] || (shown[def.id] = {}), past[def.id] || (past[def.id] = {}));
    steps.push({ st, item, def });
    E.modes.answer(plan, rec, st, { correct: right(i), rt: 4000, value: 0 }, at + i * 9000 + 4000);
  }
  E.modes.finish(plan, rec, at + i * 9000);
  return { plan, steps };
}

export function probeUpgrade(t, PX, id) {
  t.section(id + ': the upgrade from version 1 on a record from 1.2');
  const E = PX.engine, A = E.assess, def = PX.ex.get(id), v = def.version, key1 = id + '@1', keyV = id + '@' + v;
  t.ok(v >= 2 && def.past && def.past[1] && Number.isFinite(def.past[1].min) && Number.isFinite(def.past[1].max), `${id}: version ${v}, with version 1's range in def.past`);
  const rec = newRecord(PX, T0 - DAY);
  const b1 = playCheck(PX, rec, 'B1', T0, (i) => i % 3 !== 1);
  const n1 = b1.steps.filter((s) => s.st.exId === id).length, ix = rec.idx.ex.indexOf(keyV);
  t.ok(n1 >= 5 && ix >= 0 && rec.assess.length === 1 && rec.assess[0].pv[id] === v, `${id}: the B1 holds ${n1} of its items`);
  // what a 1.2 copy left: its rows index the exercise as version 1, and the entry's probe version is 1
  rec.idx.ex[ix] = key1;
  rec.assess[0].pv[id] = 1;
  if (id === 'level' && A.practisable(id)) A.practise(rec, id, T0 + 2 * 3600000);
  const mark = rec.practised && rec.practised[id];
  if (mark) mark.v = 1; // practised on version 1

  const b2 = playCheck(PX, rec, 'B2', T0 + 1.5 * DAY, (i) => i % 2 === 0);
  const pr = b2.plan.check.probes.find((p) => p.id === id), mine = b2.steps.filter((s) => s.st.exId === id);
  t.ok(pr && pr.v === v && pr.fresh === true && pr.easy === 2, `${id}: version ${v} counts as new in the next check (two easy items first)`);
  t.ok(mine.length >= 5 && !!mine[0].st.probe.example, `${id}: its worked example comes before its first item`);
  t.ok(mine.every((s) => s.def.validate(s.item) === true && s.def.version === v), `${id}: every item of the B2 is a valid version-${v} item`);
  t.ok(Math.abs(mine[0].st.target - E.model.target(mine[0].st.g, 0.85)) < 1e-12, `${id}: its first item aims at g + (1 − g)·0.85`);
  t.eq([rec.assess[0].pv[id], rec.assess[1].pv[id]], [1, v], `${id}: each entry keeps its own probe version`);
  t.ok(rec.idx.ex.indexOf(key1) >= 0 && rec.idx.ex.indexOf(keyV) >= 0 && rec.idx.ex.indexOf(key1) !== rec.idx.ex.indexOf(keyV), `${id}: the trial log indexes the two versions apart`);

  // the rows each version's repeat guard reads: only its own (js/engine/assess.js pastSeeds through E.log.scan)
  const byVer = {};
  E.log.scan(rec, (row, ex, mode, ver) => { if (ex === id && mode === 'check') byVer[ver] = (byVer[ver] || 0) + 1; });
  t.eq(byVer, { 1: n1, [v]: mine.length }, `${id}: check rows by version (${JSON.stringify(byVer)})`);

  // the trend model's input and fit: two probes, never one
  const inp = A.trendInput(rec), keysAt = (o) => o.blocks.map((b) => b.probe).filter((k) => k.startsWith(id + '@'));
  if (mark) {
    t.ok(A.isPractised(rec, id), `${id}: a practice mark made on version 1 stays (marked for good)`);
    t.ok(inp.occasions.every((o) => keysAt(o).length === 0), `${id}: practised, it stays out of the trend input in both versions`);
    const ap = A.apart(rec).find((x) => x.id === id);
    t.ok(ap && ap.v === 1 && ap.readings === 1, `${id}: the report apart reads version ${v}'s readings only (${ap && ap.readings} of 2 entries)`);
    delete rec.practised[id]; // the rest of the checks as for an unpractised record
  }
  const inp2 = A.trendInput(rec);
  t.eq(inp2.occasions.map(keysAt), [[key1], [keyV]], `${id}: the B1 under ${key1}, the B2 under ${keyV}`);
  const mid = (r) => (r.min + r.max) / 2, rg = E.model.range(def);
  t.near(inp2.centers[key1], mid(def.past[1]), 1e-9, `${id}: version 1 centred on its own range (def.past)`);
  t.near(inp2.centers[keyV], mid(rg), 1e-9, `${id}: version ${v} centred on its range`);
  const fit = A.fit(rec);
  t.ok(fit && fit.ok && fit.probes.includes(key1) && fit.probes.includes(keyV), `${id}: the trend model fits the two versions as two probes`);
  const json = JSON.parse(JSON.stringify(rec));
  t.eq(A.trendInput(json).occasions.map(keysAt), [[key1], [keyV]], `${id}: the same after a JSON round trip (a backup)`);
}
