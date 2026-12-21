/* 1.4 (DECISIONS 18 Dec, lead, on RK's Rotate 2 report): def.excludes(params), the cells an exercise never deals.
   Rotate 2 leaves out its pick form about the horizontal axis and at 160–180° about the vertical axis (cube form and
   kinds) and branched blocks' same-or-mirror form at 20° about the horizontal axis; Spin leaves out its ordinary pick
   form (its elite five-option picks stay). Run: node tests/node/run.mjs excludes
   1. the definitions: the cells each leaves out; count, codes, the pool and its reference guessing rate (the level
      scale) unchanged; no elite candidate left out
   2. item choice: select.pick never returns an excluded cell, with or without a filter (a filter only excluded cells
      pass gives null, and the modes take another variant); select.fixed moves excluded settings to the nearest dealt
   3. every mode, played by simulated learners on Rotate and on Spin: Train, Path, Speed, Threshold and Free play's
      adaptive items deal no excluded cell and never stall; Train's runs of Spin's pick form give same-or-mirror items
   4. the Daily (epochs 1–4) and the Climb deal no excluded cell; a day of epochs 1–3 keeps its exercises
   5. challenge codes: an excluded cell's code is refused in plain words; create() never writes one */
import fs from 'node:fs';
import path from 'node:path';
import { MANIFEST, createContext, wrapSource } from './run.mjs';
import { Learner, newRecord, playSession } from './fixtures/learner.mjs';

const FILES = [...MANIFEST, 'js/ex/rotate/gen.js', 'js/ex/rotate/learn.js', 'js/ex/spin/gen.js', 'js/ex/spin/learn.js'];
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0); // a Monday
const DAY = 86400000;

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  definitions(t, PX);
  choice(t, PX);
  modes(t, PX);
  dailyClimb(t, PX);
  codes(t);
}

function definitions(t, PX) {
  t.section('excludes: the definitions');
  const X = PX.ex, M = PX.engine.model, rot = X.get('rotate'), spin = X.get('spin');
  t.ok(typeof rot.excludes === 'function' && typeof spin.excludes === 'function', 'Rotate and Spin declare excludes');
  const out = rot.lib.ANGLES ? X.enumerate(rot).filter((p) => X.excluded(rot, p)) : [];
  const pickOut = out.filter((p) => rot.lib.isPickV(p.variant)), brOut = out.filter((p) => p.variant === 'branched');
  t.eq([out.length, pickOut.length, brOut.length], [180, 176, 4], 'Rotate leaves out 176 pick cells (every pick form about the horizontal axis, and at 160–180° about the vertical) and 4 branched same-or-mirror cells (20°, horizontal)');
  t.ok(pickOut.every((p) => p.axis === 1 || (p.axis === 0 && p.angle >= 7)) && brOut.every((p) => p.angle === 0 && p.axis === 1), 'exactly those cells');
  t.ok(out.every((p) => rot.lib.excluded(p)) && X.enumerate(rot).every((p) => X.excluded(rot, p) === rot.lib.excluded(p)), 'def.excludes is lib.excluded');
  const sOut = X.enumerate(spin).filter((p) => X.excluded(spin, p));
  t.ok(sOut.length === X.count(spin) / 2 && sOut.every((p) => p.variant === 'pick'), `Spin leaves out its ordinary pick form (${sOut.length} cells)`);
  for (const def of [rot, spin]) {
    t.eq(M.pool(def).length, X.count(def), `${def.short}: the pool keeps every cell (codes, the kinds' twins and the level scale use them all)`);
    const gs = X.enumerate(def).map((p) => def.chance(p)).sort((a, b) => a - b), n = gs.length, med = n % 2 ? gs[(n - 1) / 2] : (gs[n / 2 - 1] + gs[n / 2]) / 2;
    t.near(M.refChance(def), med, 1e-12, `${def.short}: the reference guessing rate is the median over every cell, as before (${M.refChance(def).toFixed(3)})`);
    const el = PX.engine.elite.candidates(def);
    t.ok(el.length > 0 && el.every((c) => !X.excluded(def, c.params)), `${def.short}: no elite candidate is left out (${el.length})`);
  }
  t.ok(PX.engine.elite.candidates(spin).some((c) => c.params.variant === 'pick' && c.e === 3), 'elite Spin keeps its five-option picks');
}

function choice(t, PX) {
  t.section('excludes: item choice');
  const X = PX.ex, S = PX.engine.select, M = PX.engine.model;
  let bad = 0, n = 0, nulls = 0;
  for (const id of ['rotate', 'spin']) {
    const def = X.get(id), r = M.range(def);
    for (let i = 0; i <= 40; i++) {
      const st = { mu: r.min - 1 + (r.max - r.min + 2) * i / 40, sd: 0.4, n: 50 };
      for (const kind of ['target', 'easy', 'stretch', 'warmup']) {
        const c = S.pick(def, st, { kind });
        n++;
        if (!c) nulls++;
        else if (X.excluded(def, c.params)) bad++;
        // a run's filter only excluded cells pass (Spin's pick form; Rotate's pick form about the horizontal axis)
        const pickOnly = S.pick(def, st, { kind, filter: (x) => x.params.variant === 'pick' && (id === 'spin' || x.params.axis === 1) });
        if (pickOnly) bad++;
      }
    }
  }
  t.eq([bad, nulls], [0, 0], `select.pick never returns an excluded cell and always finds one (${n} picks over the range); with a filter only excluded cells pass, null`);
  const rot = X.get('rotate'), spin = X.get('spin'), st = { mu: 0, sd: 0.5, n: 30 };
  const f = S.fixed(rot, st, { angle: 3, axis: 1, cubes: 2, variant: 'pick' });
  t.ok(f && !X.excluded(rot, f.params) && f.params.variant === 'pick' && f.params.angle === 3 && f.params.cubes === 2 && f.params.axis !== 1, `select.fixed: an excluded Rotate setting moves to the nearest dealt one of its form (${X.paramsKey(f.params)})`);
  const g = S.fixed(spin, st, { angle: 4, cells: 1, variant: 'pick' });
  t.ok(g && g.params.variant === 'samediff' && g.params.angle === 4 && g.params.cells === 1, `select.fixed: Spin's ordinary pick form gives its same-or-mirror twin (${X.paramsKey(g.params)})`);
  const h = S.fixed(rot, st, { angle: 3, axis: 0, cubes: 2, variant: 'pick' });
  t.ok(h && X.paramsKey(h.params) === X.paramsKey({ angle: 3, axis: 0, cubes: 2, variant: 'pick' }), 'select.fixed: dealt settings stay as they are');
}

function modes(t, PX) {
  t.section('excludes: every mode');
  const X = PX.ex;
  let bad = 0, served = {}, dead = [];
  const spinTrain = { samediff: 0, pick: 0 };
  const count = (label, r) => {
    if (r.deadEnd) dead.push(label + ': ' + r.deadEnd);
    for (const s of r.steps) {
      const def = X.get(s.step.exId);
      served[label] = (served[label] || 0) + 1;
      if (def && X.excluded(def, s.step.params)) bad++;
      if (label.startsWith('train') && s.step.exId === 'spin' && !s.step.params.elite) spinTrain[s.step.params.variant]++;
    }
  };
  ['rotate', 'spin'].forEach((id, k) => {
    const rec = newRecord(PX, T0), L = new Learner(PX, 900 + k);
    let d = 0;
    for (; d < 6; d++) count('train ' + id, playSession(PX, rec, L, 'train', { now: T0 + d * DAY, pin: id }, d)); // a settled level first (Speed opens)
    count('path ' + id, playSession(PX, rec, L, 'path', { now: T0 + d * DAY, exId: id }, d)); d++;
    count('speed ' + id, playSession(PX, rec, L, 'speed', { now: T0 + d * DAY, exId: id }, d)); d++;
    // a Speed run of the pick form (Spin's is never dealt: its items fall back to another form quietly)
    count('speed pick ' + id, playSession(PX, rec, L, 'speed', { now: T0 + d * DAY, exId: id, variant: 'pick' }, d)); d++;
    if (id === 'spin') { count('threshold spin', playSession(PX, rec, L, 'threshold', { now: T0 + d * DAY, protocol: 'spin-deadline' }, d)); d++; }
    count('free ' + id, playSession(PX, rec, L, 'free', { now: T0 + d * DAY, exId: id, trials: 30 }, d));
  });
  const labels = ['train rotate', 'path rotate', 'speed rotate', 'speed pick rotate', 'free rotate', 'train spin', 'path spin', 'speed spin', 'speed pick spin', 'threshold spin', 'free spin'];
  t.ok(labels.every((l) => served[l] > 0), 'every mode serves items: ' + labels.map((l) => l + ' ' + (served[l] || 0)).join(', '));
  t.eq(bad, 0, 'no mode deals an excluded cell (Train, Path, Speed, Threshold and Free play\'s adaptive items)');
  t.eq(dead, [], 'no session stalls');
  t.ok(spinTrain.samediff > 20 && spinTrain.pick === 0, `Train's Spin items are same-or-mirror (${spinTrain.samediff}); a run of its pick form falls back to them quietly`);
}

function dailyClimb(t, PX) {
  t.section('excludes: the Daily and the Climb');
  const X = PX.ex, E = PX.engine, D = E.daily, U = PX.util;
  const eps = E.config.daily2.epochs, e4 = eps[3], from4 = e4.from;
  if (e4.from === null) e4.from = '2027-03-01'; // switched on for the test (it ships null)
  let n = 0, bad = 0;
  const starts = ['2026-11-01', '2026-11-27', '2026-12-16', e4.from];
  starts.forEach((day0) => {
    for (let i = 0; i < 60; i++) {
      for (const x of D.items(U.addDays(day0, i))) {
        if (x.exId !== 'rotate' && x.exId !== 'spin') continue;
        n++;
        if (X.excluded(X.get(x.exId), x.params)) bad++;
      }
    }
  });
  t.ok(n > 100 && bad === 0, `no Daily of epochs 1–4 deals an excluded cell (${n} Rotate and Spin items on 240 days)`);
  let cn = 0, cbad = 0;
  for (let w = 0; w < 12; w++) {
    const wk = E.climb.week(Date.UTC(2027, 0, 6 + 7 * w, 12) + (w > 7 ? 60 * DAY : 0));
    for (const a of ['A', 'B', 'C']) for (let r = 1; r <= 20; r++) for (const m of [0, 1]) {
      const x = E.climb.item(wk, a, r, m);
      if (!x || (x.exId !== 'rotate' && x.exId !== 'spin')) continue;
      cn++;
      if (X.excluded(X.get(x.exId), x.params)) cbad++;
    }
  }
  t.ok(cn > 50 && cbad === 0, `no Climb rung deals an excluded cell (${cn} Rotate and Spin rungs in 12 weeks)`);
  e4.from = from4;
}

// js/ui/share.js in a context of its own (as tests/node/online-verify.test.mjs loads it), with Rotate and Spin
function codes(t) {
  t.section('excludes: challenge codes');
  const c = createContext({ files: FILES });
  c.window.document = {};
  c.window.crypto = { getRandomValues: (a) => { a[0] = 2718281828; return a; } }; // create()'s seed (no Math.random here)
  c.PX.ui = c.PX.ui || {};
  c.PX.ui.h = () => null;
  c.run(wrapSource(fs.readFileSync(path.join(t.root, 'js/ui/share.js'), 'utf8')));
  const S = c.PX.ui.share.challenge, X = c.PX.ex;
  const bad = { exId: 'rotate', params: { angle: 3, axis: 1, cubes: 2, variant: 'pick' }, seed: 123456, n: 8 };
  const dec = S.decode(S.encode(bad));
  t.ok(dec.ok === false && /no longer deals/.test(dec.error) && /new code/.test(dec.error), `an excluded Rotate cell's code is refused in plain words ("${dec.error}")`);
  const sp = S.decode(S.encode({ exId: 'spin', params: { angle: 2, cells: 1, variant: 'pick' }, seed: 99, n: 8 }));
  t.ok(sp.ok === false && /no longer deals/.test(sp.error), 'a code for Spin\'s ordinary pick form (made by 1.3) is refused');
  const good = S.decode(S.encode({ exId: 'rotate', params: { angle: 3, axis: 0, cubes: 2, variant: 'pick' }, seed: 7, n: 8 }));
  t.ok(good.ok === true, 'a dealt cell\'s code still plays');
  const made = S.create({ exId: 'rotate', params: { angle: 3, axis: 1, cubes: 2, variant: 'pick' }, n: 8 });
  t.ok(!X.excluded(X.get('rotate'), made.params) && S.decode(made.code).ok === true, `create() writes the nearest dealt cell instead (${X.paramsKey(made.params)})`);
}
