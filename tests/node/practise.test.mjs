/* Practice on Spatial Check tasks (v1.3 part 1, item 2; DECISIONS 1 Dec; docs/dev/v1.3/PART1.md, B1):
   config measure.practise (seven tasks; not Word Links, not Balance); the mark rec.practised (set once, never removed:
   an engine field with a repair that keeps practisable tasks' marks only, a two-tab merge that keeps every mark with
   its earlier time, kept by backups and imports, pooled as is with no local day key; a mark on any other task counts
   for nothing); mode 'probe' (no session without the mark; rated items with the
   task's own rating, inside the cells the Check uses; no hook acts on it); the measurement (the trend input leaves a
   practised task out, so the meter, the combined result and the rungs read untrained tasks only; the report gives it
   apart and names rungs with no untrained task; its check items aim at its practice rating); the learn data (a short
   Try at the worked example's settings). Training material never takes a reserved format: tests/node/formats.test.mjs. */
import { MANIFEST } from './run.mjs';
import { Learner, newRecord, playSession } from './fixtures/learner.mjs';

const DAY = 86400000, HOUR = 3600000;
const T0 = Date.UTC(2026, 11, 1, 18, 0, 0);
const PRACTISABLE = ['otherway', 'cubematch', 'viewmatch', 'patterns', 'mechanisms', 'motiongraphs', 'level'];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function run(t) {
  list(t);
  marks(t);
  field(t);
  mode(t);
  measurement(t);
  learn(t);
}

/* ---------- which tasks ---------- */

function list(t) {
  t.section('practice on check tasks: the list');
  const PX = t.context({}).PX, A = PX.engine.assess;
  t.eq(PX.engine.config.measure.practise, PRACTISABLE, 'config measure.practise: the seven check tasks, in the ladder order');
  t.ok(PRACTISABLE.every((id) => A.practisable(id) && PX.ex.get(id).role === 'probe'), 'each one is a probe that may be practised');
  t.ok(!A.practisable('wordlinks') && !A.practisable('balance'), 'Word Links (the control) and Balance (a Lab check) may not');
  t.ok(PX.ex.list('train').every((d) => !A.practisable(d.id)) && !A.practisable('nope'), 'no training exercise, no unknown id');
}

/* ---------- the mark ---------- */

function marks(t) {
  t.section('practice on check tasks: the mark');
  const PX = t.context({}).PX, A = PX.engine.assess, rec = newRecord(PX, T0);
  t.eq(rec.practised, {}, 'a new record holds no mark');
  t.ok(!A.isPractised(rec, 'cubematch'), 'nothing is practised');
  const m = A.practise(rec, 'cubematch', T0 + HOUR);
  t.eq(m, { at: T0 + HOUR, v: PX.ex.get('cubematch').version }, 'practise() stores the time and the probe version');
  t.ok(A.isPractised(rec, 'cubematch') && rec.practised.cubematch === m, 'the task is practised');
  t.eq(A.practise(rec, 'cubematch', T0 + 2 * HOUR), m, 'a second mark keeps the first time');
  t.eq(A.practise(rec, 'wordlinks', T0), null, 'Word Links is never marked');
  t.eq(A.practise(rec, 'balance', T0), null, 'nor Balance');
  t.eq(A.practise(rec, 'rotate', T0), null, 'nor a training exercise');
  t.eq(A.practise(rec, 'viewmatch'), null, 'nor without a time');
  t.eq(Object.keys(rec.practised), ['cubematch'], 'only the one mark');
}

/* ---------- the record field: repair, two tabs, backups, the pooled export ---------- */

function field(t) {
  t.section('practice on check tasks: the record field');
  const PX = t.context({}).PX, E = PX.engine, A = E.assess;
  const f = E.fields().filter((x) => x.key === 'practised')[0];
  t.ok(!!f, 'an engine-owned field, practised');
  t.eq(f.def(), {}, 'its default is empty');
  t.eq(f.fix('junk'), undefined, 'junk is refused (the default comes back)');
  t.eq(f.fix({ cubematch: { at: T0, v: 2 }, viewmatch: { at: 'x' }, 'Not An Id': { at: T0 }, otherway: 5 }),
    { cubematch: { at: T0, v: 2 } }, 'the repair keeps every well-formed mark and drops the rest');
  t.eq(f.fix({ level: { at: T0 }, wordlinks: { at: T0 }, balance: { at: T0 }, rotate: { at: T0 }, later: { at: T0 + 1 } }), { level: { at: T0 } },
    'and only a practisable task\'s: never Word Links, Balance, a training exercise or an id this version does not know (review L5)');
  t.eq(f.fix({ cubematch: { at: T0, v: 'x' } }), { cubematch: { at: T0 } }, 'a version that is not a number is dropped, the mark kept');
  A.wire();
  t.ok(E.merge.registered().includes('practised'), 'two tabs merge it with its own rule');
  const merged = E.merge({ ...newRecord(PX, T0), updated: T0 + 5, practised: { cubematch: { at: T0 + 10, v: 2 }, level: { at: T0 + 30, v: 1 }, wordlinks: { at: T0 } } },
    { ...newRecord(PX, T0), updated: T0 + 9, practised: { cubematch: { at: T0 + 5, v: 2 }, otherway: { at: T0 + 20, v: 2 } } });
  t.eq(merged.practised, { cubematch: { at: T0 + 5, v: 2 }, level: { at: T0 + 30, v: 1 }, otherway: { at: T0 + 20, v: 2 } },
    'every mark either tab holds, each with the earlier time (a Word Links mark is not one)');
  const rw = { ...newRecord(PX, T0), practised: { wordlinks: { at: 1 }, balance: { at: 1 }, rotate: { at: 1 } } };
  t.ok(!A.isPractised(rw, 'wordlinks') && !A.isPractised(rw, 'balance') && !A.isPractised(rw, 'rotate'), 'a mark on a task that may not be practised counts for nothing');

  t.section('practice on check tasks: backups and the pooled export');
  const X = t.env({ now: T0 }), S = X.PX.core.store;
  X.PX.engine.fields().forEach((g) => S.field(g.key, g.def, g.fix));
  const s = S.state;
  t.eq(s.practised, {}, 'a fresh record in the store holds no mark');
  X.PX.engine.assess.practise(s, 'cubematch', T0 + HOUR);
  S.save();
  X.clock.tick(5000);
  const raw = JSON.parse(X.storage.get('parallax.v1'));
  t.eq(raw.practised, { cubematch: { at: T0 + HOUR, v: X.PX.ex.get('cubematch').version } }, 'saved with the record');
  const backup = S.exportJSON();
  t.eq(JSON.parse(backup).practised, raw.practised, 'the backup keeps it');
  const P = S.pooled();
  t.eq(P.practised, raw.practised, 'the pooled export carries it as it is (probe ids, epoch ms, versions)');
  t.ok(!Object.keys(P.practised).some((k) => DAY_RE.test(k)) && !JSON.stringify(P.practised).match(/"\d{4}-\d{2}-\d{2}"/), 'with no local day key or date');
  const Y = t.env({ now: T0 + DAY }), S2 = Y.PX.core.store;
  Y.PX.engine.fields().forEach((g) => S2.field(g.key, g.def, g.fix));
  const imp = S2.importJSON(backup);
  t.ok(imp.ok && Y.PX.engine.assess.isPractised(S2.state, 'cubematch'), 'an import of the backup keeps the mark');
  // an edited backup that marks Word Links (the control): the import keeps the real mark and drops that one
  const edited = JSON.parse(backup);
  edited.practised.wordlinks = { at: T0 + HOUR, v: 1 };
  const Z = t.env({ now: T0 + DAY }), S3 = Z.PX.core.store;
  Z.PX.engine.fields().forEach((g) => S3.field(g.key, g.def, g.fix));
  const imp2 = S3.importJSON(JSON.stringify(edited));
  t.ok(imp2.ok && Z.PX.engine.assess.isPractised(S3.state, 'cubematch') && !Z.PX.engine.assess.isPractised(S3.state, 'wordlinks'), 'an edited backup cannot mark Word Links');
  t.eq(Object.keys(S3.state.practised), ['cubematch'], 'the import drops that mark');
}

/* ---------- mode probe ---------- */

function mode(t) {
  t.section('practice on check tasks: mode probe');
  const PX = t.context({}).PX, E = PX.engine, A = E.assess;
  t.ok(E.modes.RATED.probe === true && typeof E.modes.MODES.probe === 'object', 'a rated mode of its own');
  const rec = newRecord(PX, T0);
  const p0 = E.modes.start(rec, 'probe', { now: T0, exId: 'cubematch' });
  t.ok(p0.done && /Library/.test(p0.unavailable), 'no session on a task without the mark (the warning on its page comes first)');
  for (const id of ['wordlinks', 'balance', 'rotate', undefined]) {
    if (id && id !== 'rotate') A.practise(rec, id, T0);
    const p = E.modes.start(rec, 'probe', { now: T0, exId: id });
    t.ok(p.done && typeof p.unavailable === 'string', `no session for ${id || 'no task'}`);
  }
  A.practise(rec, 'viewmatch', T0);
  const L = new Learner(PX, 7);
  const out = playSession(PX, rec, L, 'probe', { now: T0 + HOUR, exId: 'viewmatch', minutes: 6 }, 0);
  const def = PX.ex.get('viewmatch');
  t.ok(!out.deadEnd && out.steps.length >= 10, `a session runs to its end (${out.steps.length} items)`);
  t.ok(out.steps.every((x) => x.step.exId === 'viewmatch' && x.step.feedback === true && x.step.mode === 'probe'), 'every item is the task\'s, with feedback');
  t.ok(out.steps.every((x) => def.checkCell(x.step.params)), 'inside the cells the Check uses (def.checkCell)');
  t.eq(out.steps.slice(0, 2).map((x) => x.step.kind), ['warmup', 'warmup'], 'two warm-ups first');
  const rated = out.steps.filter((x) => x.out.rated).length;
  t.ok(rated === out.steps.length && rec.ex.viewmatch.n === rated, `every answer rates the task's own rating (${rated})`);
  t.ok(out.steps.some((x) => x.out.blockEnd), 'blocks of 10 end with a level note');
  t.eq(out.fin.session.mode, 'probe', 'the session is stored under mode probe');
  t.ok(E.log.names(rec).mode.includes('probe'), 'its rows log mode probe');
  t.ok(E.streak.counts(out.fin.session), 'it counts toward the weekly goal like any practice');
  t.near(A._.hAt(rec, T0, T0 + DAY), 1 - Math.exp(-(out.fin.session.practiceMs / 60000) / E.config.measure.curveMinutes), 1e-9,
    'its minutes count as training for the measurement\'s training curve (exposure for the other tasks)');
  const lv = E.est.level(def, E.est.get(rec, def));
  t.ok(lv.level >= 1 && lv.level <= 100 && lv.lo <= lv.level && lv.level <= lv.hi, `its own level 1-100 with a range (${lv.level}, ${lv.lo}-${lv.hi})`);
  // no hook acts on it: the dims fit, plateaus, bets and the game layer read Train and Path
  t.ok(!rec.ex.viewmatch.dims && !(rec.plateau.list || []).length, 'no person offsets, no plateau events');
  t.ok(!(rec.game && rec.game.atlas && rec.game.atlas.viewmatch), 'no Atlas cells');
  // never in automatic choices
  const avail = E.modes.available(rec, T0 + 2 * HOUR, {});
  t.ok(!avail.free.includes('viewmatch') && !Object.keys(avail.path).includes('viewmatch'), 'not in Today\'s modes');
  const tr = E.modes.start(rec, 'train', { now: T0 + 2 * HOUR, pin: 'viewmatch' });
  t.ok(!tr.exs.includes('viewmatch'), 'Train never takes it, even pinned');
  for (const m of ['path', 'speed', 'free']) {
    const pl = E.modes.start(rec, m, { now: T0 + 2 * HOUR, exId: 'viewmatch' });
    t.ok(pl.done && !(pl.exs || []).includes('viewmatch'), `${m} never takes it`);
  }
  const sg = E.modes.suggest(rec, T0 + 2 * HOUR);
  t.ok(!sg || sg.exId !== 'viewmatch', 'Today never suggests it');
}

/* ---------- the measurement ---------- */

function measure(PX, rec, L, kind, now) { return playSession(PX, rec, L, 'check', { now, kind }, 0); }
function train(rec, at, minutes = 30) {
  rec.sessions.push({ id: 's' + at, start: at, end: at + minutes * 60000, mode: 'train', trials: 80, right: 60, practiceMs: minutes * 60000, exs: ['fold'], summary: null });
}

function measurement(t) {
  t.section('practice on check tasks: the measurement');
  const PX = t.context({}).PX, E = PX.engine, A = E.assess;
  const L = new Learner(PX, 11, { transfer: 2 });
  const rec = newRecord(PX, T0);
  measure(PX, rec, L, 'B1', T0);
  measure(PX, rec, L, 'B2', T0 + 13 * HOUR);
  for (let d = 1; d <= 9; d += 2) { train(rec, T0 + d * DAY); measure(PX, rec, L, 'block', T0 + d * DAY + HOUR); }
  const now = T0 + 10 * DAY;
  const before = A.report(rec, now), fit0 = A.fit(rec);
  t.eq(before.status, 'trend', 'a trend once trained after two baselines');
  t.ok(before.composite.probes.includes('cubematch') && before.practised.length === 0 && before.emptyRungs.length === 0, 'Cube Match in the combined result before any practice');
  const keys0 = A.trendInput(rec).occasions.flatMap((o) => o.blocks.map((b) => b.probe));
  t.ok(keys0.some((k) => k.startsWith('cubematch@')), 'and in the trend input');
  // a mark on Word Links (written straight into the record, as an edited backup would before its repair) changes nothing
  rec.practised.wordlinks = { at: now };
  const keysW = A.trendInput(rec).occasions.flatMap((o) => o.blocks.map((b) => b.probe));
  t.ok(keys0.some((k) => k.startsWith('wordlinks@')) && keysW.join() === keys0.join(), 'a Word Links mark keeps the control in the trend input (review L5)');
  t.ok(A.fit(rec) === fit0 && A.report(rec, now).practised.length === 0, 'the same fit, and nothing reported apart');
  delete rec.practised.wordlinks;

  A.practise(rec, 'cubematch', now);
  t.ok(A.fit(rec) !== fit0, 'the mark refits (the cache key holds the marks)');
  const keys = A.trendInput(rec).occasions.flatMap((o) => o.blocks.map((b) => b.probe));
  t.ok(!keys.some((k) => k.startsWith('cubematch@')) && keys.some((k) => k.startsWith('viewmatch@')), 'the trend input leaves the practised task out, the others stay');
  const rep = A.report(rec, now), m = A.meter(rec, now);
  t.ok(rep.status === 'trend' && !rep.composite.probes.includes('cubematch') && rep.composite.probes.includes('viewmatch'), `the combined result reads the untrained tasks (${rep.composite.probes})`);
  t.ok(m.rungs.mid && m.rungs.near && m.rungs.far, 'every rung still reads (mid without Cube Match)');
  const ap = rep.practised[0];
  const readings = A.occasions(rec).filter((a) => a.results.cubematch).length;
  t.ok(rep.practised.length === 1 && ap.id === 'cubematch' && ap.at === now && ap.readings === readings && ap.since === 0, `reported apart: ${readings} readings, none since the mark`);
  const f0 = A.occasions(rec).filter((a) => a.results.cubematch)[0].results.cubematch, f1 = A.occasions(rec).filter((a) => a.results.cubematch).slice(-1)[0].results.cubematch;
  t.near(ap.change.mean, f1.theta - f0.theta, 1e-3, 'its change: the latest reading less the first');
  t.near(ap.change.hi - ap.change.lo, 2 * 1.6448536 * Math.sqrt(f0.se * f0.se + f1.se * f1.se), 2e-3, 'with a 90 % range');
  t.ok(!/IQ|percentile|index|norm|brain age/i.test(JSON.stringify(rep.practised)), 'no IQ, percentile, index, norm or brain age');

  // the Check still gives the practised task's items, aimed at its practice rating
  rec.ex.cubematch = { mu: 1.2, sd: 0.5, n: 30, nRight: 22, last: now, seen: {}, best: {}, hist: [] };
  t.near(A._.centerOf(rec, PX.ex.get('cubematch'), A.fit(rec), now), 1.2, 1e-9, 'its check items aim at its practice rating');
  const b = measure(PX, rec, L, 'block', now + DAY);
  const last = A.occasions(rec).slice(-1)[0];
  const hadIt = b.steps.some((x) => x.step.exId === 'cubematch');
  t.ok(!hadIt || (last.results.cubematch && last.items.cubematch.length > 0), 'a check with the practised task still gives and saves its items');
  t.ok(A.report(rec, now + DAY).practised[0].since === (hadIt ? 1 : 0), 'readings since the mark are counted');

  // the Lab crossover's per-task contrast leaves a practised task out too
  {
    const r = newRecord(PX, T0), W = E.config.lab.weeks * 7 * DAY;
    r.lab = { order: 'AB', start: T0, left: null };
    [0, 1, 2].forEach((k) => r.assess.push({ date: new Date(T0 + k * W).toISOString(), form: 'A', kind: k ? 'regular' : 'B1',
      results: { cubematch: { theta: 0.2 * k, se: 0.4, n: 5, right: 3 }, viewmatch: { theta: 0.1 * k, se: 0.4, n: 5, right: 3 } }, pv: { cubematch: 2, viewmatch: 1 } }));
    const c0 = E.lab.changes(r);
    A.practise(r, 'cubematch', T0 + W);
    const c1 = E.lab.changes(r);
    t.ok(Object.keys(c0.contrast).includes('cubematch') && !Object.keys(c1.contrast).includes('cubematch') && Object.keys(c1.contrast).includes('viewmatch'),
      'the Lab crossover leaves a practised task out of its contrasts');
  }

  // a rung with no untrained task, then every task practised
  A.practise(rec, 'otherway', now + DAY);
  const r2 = A.report(rec, now + DAY + HOUR);
  t.eq(r2.emptyRungs, ['near'], 'the near rung has no untrained task');
  t.ok(!r2.meter.rungs.near && r2.meter.rungs.mid && r2.meter.rungs.far, 'it gives no rung result; the others do');
  ['viewmatch', 'patterns', 'mechanisms', 'motiongraphs'].forEach((id) => A.practise(rec, id, now + DAY + HOUR));
  t.ok(A.allPractised(rec), 'every task the meter reads is practised');
  const m3 = A.meter(rec, now + 2 * DAY);
  t.ok(m3.p === null && /practised every task the meter reads/.test(m3.line), `the meter says so (${m3.line})`);
  const r3 = A.report(rec, now + 2 * DAY);
  t.ok(r3.status === 'baseline-done' && /practised every task/.test(r3.lines[0]) && r3.emptyRungs.length === 3 && r3.practised.length === 6, 'and the report');
}

/* ---------- learn data ---------- */

function learn(t) {
  t.section('practice on check tasks: the Try');
  const PX = t.context({}).PX;
  for (const id of PRACTISABLE) {
    const def = PX.ex.get(id), L = PX.ex.learn(id), demo = (L.demo || []).map((d) => d.params);
    const tries = L.practice || [];
    const ok = tries.length >= 1 && tries.length <= 3 && tries.every((p) => {
      const full = def.variants && p.variant === undefined ? { ...p, variant: demo[0].variant } : p; // a kind of several: the watched demo's
      return PX.ex.validParams(def, full) === true && demo.some((d) => def.dims.every((dim) => d[dim.key] === full[dim.key]));
    });
    t.ok(ok, `${id}: a short Try (${tries.length}) at a worked example's settings`);
    t.ok(def.variants ? tries.every((p) => p.variant === undefined) && def.cycle === 'variant' : true, `${id}: a task of several kinds leaves the kind to the watched example`);
    const items = tries.map((p, i) => def.generate(PX.rng(PX.rng.hash('px-try', id, i, 0)), def.variants ? { ...p, variant: def.variants[0] } : p));
    t.ok(items.every((it) => def.validate(it) === true), `${id}: its Try items are valid`);
  }
  t.ok(!(PX.ex.learn('wordlinks').practice || []).length && !(PX.ex.learn('balance').practice || []).length, 'Word Links and Balance have no Try');
}
