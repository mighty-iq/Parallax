/* EX-20 Central Point: definition, generator, independent validator, scorer, shortcut solvers, timing,
   tutorial items, the grading model's helpers and the learn data (ARCHITECTURE.md §5, §12;
   docs/research/v1.2/C1-central-point.md §3–§5; PLAN.md milestone 8).
   Items per rated cell: PX_TEST_ITEMS (default 10 000) in the quick form, a tenth in the exact form; the
   weighted cells (version 2, v1.3: weights levels 1 and 2) half as many (5 000 quick, 500 exact per cell:
   165 000 weighted items in all).
   The shortcut table (C1 §4) is printed per cell: first-order picks (excluded by construction), the
   second-order guesses bounded at chance + 10 points, and partial skill reported, not bounded (PLAN.md
   Defaults: "nudge the average towards the group" is a scoped exception, monitored per level). On weighted
   cells the picks count each target as often as its number, the same picks without the numbers, the heaviest
   ring and the best spot without the numbers are excluded too, and the table adds the guesses next to the
   plain average and next to the best spot without the numbers (bounded), the no-numbers spot moved 1–3
   half-steps towards the heaviest ring and an observer who ignores the numbers (reported). */
import { performance } from 'node:perf_hooks';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const BASE = ['js/core/px.js', 'js/core/util.js', 'js/core/rng.js', 'js/core/bus.js', 'js/ex/registry.js', 'js/ex/centralpoint/gen.js'];
const N = 13, NP = 169, F = 2;
const pct = (x, d = 1) => (100 * x).toFixed(d);
const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const idxOf = (x, z) => z * N + x;
const xzOf = (q) => [q % N, Math.floor(q / N)];
const clampN = (v) => Math.max(0, Math.min(N - 1, v));
const snap1 = (x, z) => idxOf(clampN(Math.round(x)), clampN(Math.round(z)));
function ring(q, r) {
  const [x, z] = xzOf(q), out = [];
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const X = x + dx, Z = z + dz;
    if (X >= 0 && Z >= 0 && X < N && Z < N) out.push(idxOf(X, Z));
  }
  return out;
}
function cpuP95(fn, n) {
  const cpu = [];
  for (let i = 0; i < n; i++) { const c0 = process.cpuUsage(); fn(i); const c1 = process.cpuUsage(c0); cpu.push((c1.user + c1.system) / 1000); }
  cpu.sort((a, b) => a - b);
  return cpu[Math.floor(n * 0.95)];
}
// Guesses that read only the targets (C1 §4.1), each a single answer point. W: the targets' numbers (v1.3;
// absent: every target once); every guess counts a target as often as its number.
const wt = (W, j) => (W ? W[j] : 1);
function meanOf(T, W) { let x = 0, z = 0, s = 0; T.forEach((t, j) => { x += wt(W, j) * t[0]; z += wt(W, j) * t[1]; s += wt(W, j); }); return [x / s, z / s]; }
function denseCentre(T, r, W) {
  let best = null;
  T.forEach((t) => {
    const mem = [], ws = [];
    T.forEach((o, j) => { if (hyp(t, o) <= r + 1e-9) { mem.push(o); ws.push(wt(W, j)); } });
    const n = ws.reduce((a, c) => a + c, 0), s = mem.reduce((a, o, u) => a + ws[u] * hyp(t, o), 0);
    if (!best || n > best.n || (n === best.n && s < best.s - 1e-9)) best = { n, s, c: meanOf(mem, ws) };
  });
  return best.c;
}
// the best spot without the numbers: on a target when the others' pulls on it sum to at most 1, else Weiszfeld
function plainSpot(L, T) {
  for (let j = 0; j < T.length; j++) {
    let px = 0, pz = 0;
    T.forEach((o, i) => { if (i !== j) { const d = hyp(o, T[j]); px += (o[0] - T[j][0]) / d; pz += (o[1] - T[j][1]) / d; } });
    if (Math.hypot(px, pz) <= 1 + 1e-9) return T[j].slice();
  }
  return L.weiszfeld(T, 50000, 1e-14);
}
// Four of the targets surround an empty dot (each one dot from it, the dot strictly inside their outline)
// and the fifth lies at least 4 dots from that dot.
function aroundGap(T) {
  for (let i = 0; i < T.length; i++) {
    const g = T.filter((_, j) => j !== i);
    for (let cx = 0; cx <= 12; cx += 2) for (let cy = 0; cy <= 12; cy += 2) {
      const c = [cx, cy];
      if (g.some((t) => Math.max(Math.abs(t[0] - cx), Math.abs(t[1] - cy)) !== 2)) continue;
      const ang = g.map((t) => Math.atan2(t[1] - cy, t[0] - cx)).sort((u, v) => u - v);
      const gaps = ang.map((u, k) => (k + 1 < ang.length ? ang[k + 1] : ang[0] + 2 * Math.PI) - u);
      if (Math.max(...gaps) < Math.PI - 1e-9 && hyp(T[i], c) >= 8) return true;
    }
  }
  return false;
}
// The crossing of the two lines that join opposite corners of four targets (in order round their centre).
function crossOfOpposites(T) {
  const c = meanOf(T), H = T.slice().sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  const [p1, p3, p2, p4] = H, d = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
  if (Math.abs(d) < 1e-12) return null;
  const a = p1[0] * p2[1] - p1[1] * p2[0], b = p3[0] * p4[1] - p3[1] * p4[0];
  return [(a * (p3[0] - p4[0]) - (p1[0] - p2[0]) * b) / d, (a * (p3[1] - p4[1]) - (p1[1] - p2[1]) * b) / d];
}
function farthestFromMean(T, W) { const m = meanOf(T, W); let f = T[0]; for (const t of T) if (hyp(t, m) > hyp(f, m)) f = t; return f; }
// RV-items L3, partial skill (reported, not bounded): half-way between the most central target (the one
// with the least total distance to the others) and the average; and the average with each target weighted
// by 1/d² (d its distance from the average, at least half a dot), which shrugs off far targets.
function medoidAverageMid(T, W) {
  let best = T[0], bs = Infinity;
  for (const t of T) { const s = T.reduce((a, o, j) => a + wt(W, j) * hyp(t, o), 0); if (s < bs - 1e-9) { bs = s; best = t; } }
  const m = meanOf(T, W);
  return [(best[0] + m[0]) / 2, (best[1] + m[1]) / 2];
}
function invSquareAverage(T, W) {
  const m = meanOf(T, W); let x = 0, z = 0, w = 0;
  T.forEach((t, j) => { const d = Math.max(1, hyp(t, m)), k = wt(W, j) / (d * d); x += k * t[0]; z += k * t[1]; w += k; });
  return [x / w, z / w];
}
function oneWeiszfeldStep(T, W) {
  const m = meanOf(T, W); let x = 0, z = 0, w = 0;
  T.forEach((t, j) => { const d = Math.max(1e-9, hyp(t, m)); x += wt(W, j) * t[0] / d; z += wt(W, j) * t[1] / d; w += wt(W, j) / d; });
  return [x / w, z / w];
}

export async function run(t) {
  const hasLearn = existsSync(path.join(t.root, 'js/ex/centralpoint/learn.js'));
  const ctx = t.context({ files: hasLearn ? [...BASE, 'js/ex/centralpoint/learn.js'] : BASE });
  const PX = ctx.PX, X = PX.ex, def = X.get('centralpoint');
  t.section('centralpoint: definition');
  t.eq(ctx.loadErrors, [], 'gen.js (and learn.js) load without errors');
  if (!t.ok(def, 'centralpoint is defined')) return;
  const L = def.lib;
  t.eq([def.code, def.version, def.abilities, def.cell, def.role, def.answer, def.perDisplay, def.bet], ['EX-20', 2, ['LE', 'Vz'], 'extrinsic-static', 'train', 'point', false, 'calibrate'], 'code, version (2: weighted targets, v1.3), abilities, cell, role, answer (point), perDisplay, bet');
  t.eq([def.trainVariants, def.pace && def.pace.variants, typeof def.roundScore], [['quick'], ['quick'], 'function'], 'automatic choices use the quick form only; it carries the pace deadline and a round score (CONTRACT-v1.2 A, E)');
  t.ok(def.pace.minMs <= def.pace.startMs && def.pace.startMs <= def.pace.maxMs && def.pace.target === 0.85, `pace: start ${def.pace.startMs} ms, ${def.pace.minMs}–${def.pace.maxMs} ms, 85 % in time, step ${def.pace.step}`);
  t.eq([def.name, def.short, def.variants, def.extraParams], ['Central Point', 'Central Point', ['quick', 'exact'], ['task']], 'name, variants quick (first: the default) and exact, task as an extra param');
  t.eq(def.dims.map((d) => [d.key, d.levels]), [['targets', [4, 5, 6, 7, 8]], ['band', [1, 0.5, 0.25]], ['weights', ['each target once', 'two targets twice', 'one target twice and one three times']]],
    'dims: targets 4–8 × band 1 / 0.5 / 0.25 % × counting (each once; two twice; one twice and one three times): 45 cells');
  t.eq([L.DOTS, L.N, L.BANDS, L.TRAP, L.GAP, L.WEXTRA], [7, 13, [0.01, 0.005, 0.0025], 1, 1, [null, [2, 2], [2, 3]]], 'a 7 × 7 dot board, 13 × 13 answers, the bands as shares, trap 1 dot, the numbers move the best spot at least 1 dot');
  let modelOk = true;
  for (const p of X.enumerate(def)) {
    const want = 0.25 * p.targets + 0.6 * p.band + 0.6 * p.weights + (p.variant === 'exact' ? -0.6 : 0);
    if (Math.abs(def.difficulty(p) - want) > 1e-12) modelOk = false;
  }
  t.ok(modelOk, 'difficulty: 0 + 0.25 per extra target + 0.6 per band level + 0.6 per counting level, exact 0.6 easier (provisional, C1 §3.2; the counting step as the band\'s)');
  t.ok(Math.abs(X.minDifficulty(def) + 0.6) < 1e-12 && Math.abs(X.maxDifficulty(def) - 3.4) < 1e-12, `range −0.6 to 3.4 (${X.minDifficulty(def)} to ${X.maxDifficulty(def)}); 3.4 logits per form (version 1: 2.2), short of 4 (logged as provisional)`);
  t.ok([0, 1, 2].every((w) => [0, 1, 2].every((b) => def.chance({ band: b, targets: 0, weights: w }) === L.CHANCE_W[w][b])) && L.CHANCE_W[0] === L.CHANCE,
    'chance by counting level and band: ' + L.CHANCE_W.map((r) => r.map((c) => pct(c, 2)).join(' / ')).join(' · ') + ' %');
  t.ok(X.validParams(def, { variant: 'quick', targets: 0, band: 0, weights: 2 }) === true && typeof X.validParams(def, { variant: 'quick', targets: 0, band: 0, weights: 3 }) === 'string', 'the counting level is a dim (0–2)');
  { // version 2's level 0 is version 1: the digest of 1,360 items (the 15 cells × 2 forms × 40 seeds, the tutorial tasks
    // × 2 forms × 20 seeds), recorded from version 1's gen.js (commit 9ffe7b6) before the weights were added
    let h = 0, n = 0;
    for (const variant of ['quick', 'exact']) for (let ti = 0; ti < 5; ti++) for (let b = 0; b < 3; b++) for (let s = 0; s < 40; s++) {
      h = PX.rng.hash('cp-digest', h, JSON.stringify(def.generate(PX.rng(PX.rng.hash('centralpoint-v1', variant, ti, b, s)), { variant, targets: ti, band: b }))); n++;
    }
    for (const task of ['watch', 'kite', 'group', 'loose']) for (const variant of ['quick', 'exact']) for (let s = 0; s < 20; s++) {
      h = PX.rng.hash('cp-digest', h, JSON.stringify(def.generate(PX.rng(PX.rng.hash('centralpoint-v1-task', task, variant, s)), { variant, task }))); n++;
    }
    t.eq([n, h], [1360, 1302822887], 'items without numbers are bit-identical to version 1\'s for the same seed and settings (digest of 1,360 items)');
  }
  t.ok(X.enumerate(def).every((p) => Number.isFinite(def.estMs(p)) && def.estMs(p) >= 5000) && def.timeLimit({}) === null, 'estMs for every cell; no params-based time limit (the quick deadline is per player)');
  t.eq(X.validParams(def, { variant: 'quick', targets: 0, band: 0, weights: 0, task: 'watch' }), true, 'a tutorial task is a valid extra param');

  /* ---------------------------------------------------------------- rated items */
  const ITEMS = Number(process.env.PX_TEST_ITEMS) > 0 ? Number(process.env.PX_TEST_ITEMS) : 10000;
  t.section(`centralpoint: ${ITEMS} items per rated cell (quick), ${Math.ceil(ITEMS / 10)} (exact); with numbers ${Math.ceil(ITEMS / 2)} and ${Math.ceil(ITEMS / 20)}`);
  const rows = [], timing = [];
  let thrown = 0, invalid = 0, firstInvalid = null, keyWrong = 0, jsonBad = 0, detBad = 0, fallbacks = 0, scoreDisagree = 0, outsideRight = 0;
  let v2Missing = 0, v2KeyOff = 0, creditBad = 0, firstPickHits = 0, pickDisagree = 0, wrongForm = 0, wShape = 0, wGapLow = 0, nWeighted = 0;
  for (const variant of ['quick', 'exact']) for (let w = 0; w < 3; w++) for (let b = 0; b < 3; b++) for (let ti = 0; ti < 5; ti++) {
    const p = { variant, targets: ti, band: b, weights: w }, band = L.BANDS[b], k = L.TARGETS[ti];
    const n = Math.ceil((variant === 'quick' ? ITEMS : ITEMS / 10) / (w ? 2 : 1));
    const z = { chance: 0, bandPts: 0, keyFreq: new Float64Array(NP), nbAvg: 0, ring2: 0, parity: 0, betweenKeys: 0, dense15: 0, dense2: 0,
      w1: 0, mid: 0, isq: 0, toward: [0, 0, 0, 0], away: [0, 0, 0, 0], obs03: 0, obs05: 0, obs07: 0, avgUser: 0, crKey: [], fam: {},
      nbPlain: 0, nbNoNum: 0, toHeavy: [0, 0, 0], ign03: 0, ignCredit: 0, half03: 0, gap: [] };
    const cpu = [];
    const obsRng = PX.rng(PX.rng.hash('centralpoint-observers', variant, b, ti, w));
    for (let s = 0; s < n; s++) {
      const seed = w ? PX.rng.hash('centralpoint-test-w', variant, ti, b, w, s) : PX.rng.hash('centralpoint-test', variant, ti, b, s);
      let it;
      const c0 = process.cpuUsage();
      try { it = def.generate(PX.rng(seed), p); } catch (e) { thrown++; continue; }
      const c1 = process.cpuUsage(c0); cpu.push((c1.user + c1.system) / 1000);
      if (it.fallback) fallbacks++;
      if (it.form !== variant) wrongForm++;
      const v = def.validate(it);
      if (v !== true) { invalid++; if (!firstInvalid) firstInvalid = `${variant}/${k}/${band}/w${w}/${s}: ${v}`; continue; }
      // the numbers: none at level 0; at levels 1 and 2 exactly the level's, in the params too
      const W = w ? it.w : null;
      if (w ? !(Array.isArray(it.w) && it.w.filter((x) => x > 1).sort().join() === L.WEXTRA[w].slice().sort().join() && it.params.weights === w) : (it.w !== undefined || it.params.weights !== undefined)) wShape++;
      if (w) nWeighted++;
      const sk = def.score(it, it.key);
      if (!sk.correct) keyWrong++;
      const j = JSON.parse(JSON.stringify(it));
      if (def.validate(j) !== true || JSON.stringify(def.score(j, it.key)) !== JSON.stringify(sk)) jsonBad++;
      if (s % 25 === 0 && JSON.stringify(def.generate(PX.rng(seed), p)) !== JSON.stringify(it)) detBad++;
      // the grading model, once: band membership, and score() on the band and three other points
      const sol = L.solve(it), E = sol.S.map((s2) => s2 / sol.best - 1), inB = (q) => E[q] <= band;
      const others = [];
      for (let u = 0; u < 3; u++) others.push(obsRng.int(0, NP - 1));
      for (const q of sol.band.concat(others)) {
        const r = def.score(it, { x: q % N, y: Math.floor(q / N) });
        if (r.correct !== inB(q)) scoreDisagree++;
        if (Math.abs(r.detail.credit - L.credit(E[q], band)) > 1e-12) creditBad++;
      }
      // the nearest point outside the band scores wrong but keeps most of its credit
      let out = -1;
      for (let q = 0; q < NP; q++) if (!inB(q) && (out < 0 || E[q] < E[out])) out = q;
      const ro = def.score(it, { x: out % N, y: Math.floor(out / N) });
      if (ro.correct) outsideRight++;
      // the correction ratio is logged on every rated item; near 1 at the key
      if (!Number.isFinite(sk.value2)) v2Missing++;
      else { z.crKey.push(sk.value2); if (sk.value2 < 0.3 || sk.value2 > 1.7) v2KeyOff++; }
      // shortcut picks: the validator's (by name) must all miss; the generator's agree with them. With numbers:
      // the picks counting them, the same picks without them, the heaviest ring and the best spot without them
      const T = it.targets, P = L.picks(T, W), fast = L.picksFast(T, L.mean(T, W), W);
      const all = new Set(Object.values(P).flat());
      if (fast.some((q) => !all.has(q)) || [...all].some((q) => fast.indexOf(q) < 0)) pickDisagree++;
      let gU = null;
      if (W) {
        const PU = L.picks(T), fastU = L.picksFast(T, L.mean(T), null), allU = new Set(Object.values(PU).flat());
        if (fastU.some((q) => !allU.has(q)) || [...allU].some((q) => fastU.indexOf(q) < 0)) pickDisagree++;
        gU = plainSpot(L, T);
        const hv = Math.max(...W);
        T.forEach((tt, j) => { if (W[j] === hv) all.add(tt[1] * N + tt[0]); });
        allU.forEach((q) => all.add(q));
        [Math.floor(gU[0] + 0.5 - 1e-9), Math.ceil(gU[0] - 0.5 + 1e-9)].forEach((x) => [Math.floor(gU[1] + 0.5 - 1e-9), Math.ceil(gU[1] - 0.5 + 1e-9)].forEach((y) => all.add(idxOf(clampN(x), clampN(y)))));
        z.gap.push(hyp(gU, it.gm) / F);
        if (hyp(gU, it.gm) / F < L.GAP - 1e-6) wGapLow++;
      }
      if ([...all].some(inB)) firstPickHits++;
      // second-order and partial-skill guesses
      const m = meanOf(T, W), mPick = snap1(m[0], m[1]);
      z.bandPts += sol.band.length; z.chance += sol.band.length / NP;
      for (const q of sol.band) z.keyFreq[q]++;
      const r1 = ring(mPick, 1), r2 = ring(mPick, 2);
      z.nbAvg += r1.filter(inB).length / r1.length;
      z.ring2 += r2.filter(inB).length / r2.length;
      const between = sol.band.filter((q) => (q % N) % 2 || Math.floor(q / N) % 2).length;
      z.parity += between / 120;
      const [kx, kz] = [it.key.x, it.key.y];
      if (kx % 2 || kz % 2) z.betweenKeys++;
      const d15 = denseCentre(T, 3, W), d2 = denseCentre(T, 4, W);
      if (inB(snap1(d15[0], d15[1]))) z.dense15++;
      if (inB(snap1(d2[0], d2[1]))) z.dense2++;
      const w1 = oneWeiszfeldStep(T, W);
      if (inB(snap1(w1[0], w1[1]))) z.w1++;
      const mid = medoidAverageMid(T, W), isq = invSquareAverage(T, W);
      if (inB(snap1(mid[0], mid[1]))) z.mid++;
      if (inB(snap1(isq[0], isq[1]))) z.isq++;
      if (W) {
        // next to the plain average, next to the best spot without the numbers (bounded); that spot moved 1–3
        // half-steps towards the heaviest ring, an observer who ignores the numbers and one who counts them as
        // √w (reported)
        const m0 = meanOf(T), pr = ring(snap1(m0[0], m0[1]), 1), ur = ring(snap1(gU[0], gU[1]), 1);
        z.nbPlain += pr.filter(inB).length / pr.length;
        z.nbNoNum += ur.filter(inB).length / ur.length;
        const hv = W.indexOf(Math.max(...W)), dh = hyp(T[hv], gU) || 1, ux = (T[hv][0] - gU[0]) / dh, uz = (T[hv][1] - gU[1]) / dh;
        for (let sh = 1; sh <= 3; sh++) if (inB(snap1(gU[0] + sh * ux, gU[1] + sh * uz))) z.toHeavy[sh - 1]++;
        const qi = snap1(gU[0] + 0.3 * F * obsRng.normal(), gU[1] + 0.3 * F * obsRng.normal());
        if (inB(qi)) z.ign03++;
        z.ignCredit += L.credit(Math.max(0, E[qi]), band);
        const hs = L.weiszfeld(T, 50000, 1e-13, W.map(Math.sqrt));
        if (inB(snap1(hs[0] + 0.3 * F * obsRng.normal(), hs[1] + 0.3 * F * obsRng.normal()))) z.half03++;
      }
      const dc = denseCentre(T, 2, W), far = farthestFromMean(T, W), dd = hyp(dc, m), fd = hyp(far, m);
      for (let sh = 1; sh <= 4; sh++) {
        const tw = dd < 1e-9 ? mPick : snap1(m[0] + sh * (dc[0] - m[0]) / dd, m[1] + sh * (dc[1] - m[1]) / dd);
        const aw = fd < 1e-9 ? mPick : snap1(m[0] - sh * (far[0] - m[0]) / fd, m[1] - sh * (far[1] - m[1]) / fd);
        if (inB(tw)) z.toward[sh - 1]++;
        if (inB(aw)) z.away[sh - 1]++;
      }
      const g = it.gm;
      if (inB(snap1(g[0] + 0.3 * F * obsRng.normal(), g[1] + 0.3 * F * obsRng.normal()))) z.obs03++;
      if (inB(snap1(g[0] + 0.5 * F * obsRng.normal(), g[1] + 0.5 * F * obsRng.normal()))) z.obs05++;
      if (inB(snap1(m[0] + 0.3 * F * obsRng.normal(), m[1] + 0.3 * F * obsRng.normal()))) z.avgUser++;
      // a 0.7-dot observer: about the median pooling noise of the largest clusters in Morgan & Glennerster
      // 1991 (a third of the targets' spread; C1 addendum A3–A4, the R-reader's request)
      if (inB(snap1(g[0] + 0.7 * F * obsRng.normal(), g[1] + 0.7 * F * obsRng.normal()))) z.obs07++;
      z.fam[it.fam] = (z.fam[it.fam] || 0) + 1;
    }
    cpu.sort((a, c) => a - c);
    const p95 = cpu[Math.floor(cpu.length * 0.95)], mean = cpu.reduce((a, c) => a + c, 0) / cpu.length;
    timing.push({ variant, k, band, w, p95, mean, max: cpu[cpu.length - 1] });
    const ch = z.chance / n;
    z.gap.sort((a, c) => a - c);
    rows.push({
      variant, k, band, w, n, chance: ch, bandPts: z.bandPts / n, fixed: Math.max(...z.keyFreq) / n, nbAvg: z.nbAvg / n, ring2: z.ring2 / n,
      parity: z.parity / n, between: z.betweenKeys / n, dense15: z.dense15 / n, dense2: z.dense2 / n, w1: z.w1 / n, mid: z.mid / n, isq: z.isq / n,
      toward: z.toward.map((c) => c / n), away: z.away.map((c) => c / n), obs03: z.obs03 / n, obs05: z.obs05 / n, obs07: z.obs07 / n, avgUser: z.avgUser / n,
      crKey: z.crKey.sort((a, c) => a - c)[Math.floor(z.crKey.length / 2)], fam: z.fam,
      nbPlain: z.nbPlain / n, nbNoNum: z.nbNoNum / n, toHeavy: z.toHeavy.map((c) => c / n), ign03: z.ign03 / n, ignCredit: z.ignCredit / n, half03: z.half03 / n,
      gapMed: z.gap.length ? z.gap[Math.floor(z.gap.length / 2)] : 0,
    });
  }
  t.eq(thrown, 0, 'generate never throws');
  t.ok(invalid === 0, `every item validates (${invalid} invalid${firstInvalid ? '; first: ' + firstInvalid : ''})`);
  t.eq(fallbacks, 0, 'no fallback items at these seeds');
  t.eq(wrongForm, 0, 'item.form is the variant');
  t.eq(keyWrong, 0, 'the key scores right');
  t.eq(jsonBad, 0, 'items survive a JSON round trip (validate and score alike)');
  t.eq(detBad, 0, 'generation is deterministic (every 25th seed regenerated)');
  t.eq(scoreDisagree, 0, 'score() agrees with the band on every band point and three other points per item');
  t.eq(outsideRight, 0, 'the nearest point outside the band scores wrong');
  t.eq(creditBad, 0, 'detail.credit = 1 in the band, falling to 0 at four times the band');
  t.eq(firstPickHits, 0, 'none of the eleven shortcut picks (ties and half steps counted both ways) lies in the band; with numbers, nor the same picks without them, the heaviest ring or the best spot without them');
  t.eq(pickDisagree, 0, "the generator's picks and the validator's (other algorithms) are the same points, with and without the numbers");
  t.eq(v2Missing, 0, 'the correction ratio (value2) is logged on every rated item');
  t.eq(v2KeyOff, 0, 'value2 at the key lies within 0.3–1.7 (the key sits within a dot of the best spot, the trap is at least a dot)');
  t.ok(nWeighted > 0 && wShape === 0, `${nWeighted} items with numbers carry exactly their level's numbers (two 2s; a 2 and a 3) and none without (${wShape} off)`);
  if (ITEMS >= 10000) t.ok(nWeighted >= 10000, `at least 10 000 items with numbers (${nWeighted})`);
  t.eq(wGapLow, 0, 'with numbers, the best spot without them lies at least 1 dot away (the test\'s own solver)');

  t.section('centralpoint: chance and the shortcut table (hit rates in %; bounds asserted from 2 000 items per cell)');
  console.log('    cell (form targets band counting) | n | band pts | chance | fixed | next to avg | ring 2 | between dots | dense 1.5 / 2 dots | 1 Weiszfeld step | central target↔avg mid | 1/d² avg | avg→group 1–4 half-steps | avg away from far 1–4 | observer 0.3 / 0.5 / 0.7 | avg user | value2 at key (median) | keys between dots');
  console.log('      with numbers, also: next to the plain average | next to the spot without numbers | that spot 1–3 half-steps towards the heaviest ring | ignoring the numbers (0.3 dots): right, mean credit | counting them as √w (0.3 dots) | gap (median dots)');
  for (const r of rows) {
    console.log(`    ${r.variant} ${r.k} ${r.band * 100}% w${r.w} | ${r.n} | ${r.bandPts.toFixed(2)} | ${pct(r.chance, 2)} | ${pct(r.fixed)} | ${pct(r.nbAvg)} | ${pct(r.ring2)} | ${pct(r.parity, 2)} | ${pct(r.dense15)} / ${pct(r.dense2)} | ${pct(r.w1)} | ${pct(r.mid)} | ${pct(r.isq)} | ${r.toward.map((x) => pct(x, 0)).join('/')} | ${r.away.map((x) => pct(x, 0)).join('/')} | ${pct(r.obs03, 0)} / ${pct(r.obs05, 0)} / ${pct(r.obs07, 0)} | ${pct(r.avgUser)} | ${r.crKey.toFixed(2)} | ${pct(r.between, 0)}` +
      (r.w ? ` || ${pct(r.nbPlain)} | ${pct(r.nbNoNum)} | ${r.toHeavy.map((x) => pct(x, 0)).join('/')} | ${pct(r.ign03)}, ${r.ignCredit.toFixed(2)} | ${pct(r.half03)} | ${r.gapMed.toFixed(2)}` : ''));
  }
  for (const r of rows.filter((x) => x.variant === 'quick')) {
    const lim = r.chance + 0.10, cell = `${r.k} targets, ${r.band * 100} %, counting ${r.w}`, stored = L.CHANCE_W[r.w][L.BANDS.indexOf(r.band)];
    if (r.n >= 2000) t.ok(Math.abs(r.chance - stored) <= 0.003, `${cell}: chance ${pct(r.chance, 2)} % is within 0.3 points of the stored ${pct(stored, 2)} %`);
    const bounded = { fixed: r.fixed, 'next to the average': r.nbAvg, 'ring 2 round the average': r.ring2, 'a point between dots': r.parity, 'dense group, 1.5 dots': r.dense15, 'dense group, 2 dots': r.dense2 };
    if (r.w) { bounded['next to the plain average'] = r.nbPlain; bounded['next to the best spot without the numbers'] = r.nbNoNum; }
    const over = Object.entries(bounded).filter(([, v]) => v > lim);
    if (r.n >= 2000) t.ok(over.length === 0, `${cell}: second-order guesses within chance + 10 (${over.length ? over.map(([k2, v]) => k2 + ' ' + pct(v)).join(', ') : 'worst ' + pct(Math.max(...Object.values(bounded))) + ' %'})`);
    // the numbers matter: an observer who ignores them (0.3 dots of scatter round the plain best spot) is right
    // at most 5 % of the time and earns a mean credit under 0.15 (Quick's partial credit reads the weighted total)
    if (r.w && r.n >= 2000) t.ok(r.ign03 <= 0.05 && r.ignCredit < 0.15, `${cell}: ignoring the numbers is right ${pct(r.ign03)} % of the time, mean credit ${r.ignCredit.toFixed(2)}`);
  }
  const fams = rows.filter((r) => r.variant === 'quick').map((r) => Object.keys(r.fam).length);
  t.ok(fams.every((c) => c === 3), 'every rated cell draws on all three layout families');

  t.section('centralpoint: generation time (CPU, ms per item)');
  for (const r of timing.filter((x) => x.variant === 'quick')) console.log(`    ${r.k} targets, ${r.band * 100} %, counting ${r.w}: mean ${r.mean.toFixed(2)}, p95 ${r.p95.toFixed(2)} (a phone at 4× slower: ${(4 * r.p95).toFixed(1)}), max ${r.max.toFixed(1)}`);
  const worst = timing.filter((x) => x.variant === 'quick').reduce((a, c) => (c.p95 > a.p95 ? c : a));
  t.ok(worst.p95 < 20, `p95 CPU time under 20 ms in every cell (slowest: ${worst.k} targets at ${worst.band * 100} %, counting ${worst.w}, ${worst.p95.toFixed(2)} ms; about ${(4 * worst.p95).toFixed(0)} ms on a phone 4× slower)`);

  /* ---------------------------------------------------------------- tutorial items */
  t.section('centralpoint: tutorial tasks (2 % band, never rated)');
  for (const task of ['watch', 'kite', 'group', 'loose']) for (const variant of ['quick', 'exact']) {
    let bad = 0, first = null, kiteOff = 0, trapLow = 0, dl = 0, dlOff = 0;
    for (let s = 0; s < 400; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('centralpoint-task', task, variant, s)), { variant, task });
      const v = def.validate(it);
      if (v !== true || it.fallback || it.task !== task || it.band !== 0.02) { bad++; first = first || String(v); continue; }
      if (task === 'kite') {
        // the diagonals cross on a dot, and that dot is the best spot and the key
        if (Math.abs(it.gm[0] - it.key.x) > 1e-6 || Math.abs(it.gm[1] - it.key.y) > 1e-6 || it.key.x % 2 || it.key.y % 2) kiteOff++;
      }
      const m = meanOf(it.targets);
      if ((task === 'watch' || task === 'group') && hyp(m, it.gm) / F < (task === 'watch' ? 0.75 : 1)) trapLow++;
      if ((task === 'watch' || task === 'group') && !aroundGap(it.targets)) trapLow++;
      if (it.deadlineMs) { dl++; if (it.deadlineMs !== L.PACE.maxMs) dlOff++; }
    }
    t.ok(bad === 0, `${task} (${variant}): 400 valid, regular items${first ? ' (first problem: ' + first + ')' : ''}`);
    if (task === 'kite') t.eq(kiteOff, 0, `kite (${variant}): the best spot is the dot where the diagonals cross`);
    if (task === 'watch' || task === 'group') t.eq(trapLow, 0, `${task} (${variant}): four targets round an empty dot and a far one; the average lies at least ${task === 'watch' ? '¾ dot' : '1 dot'} from the best spot`);
    t.eq([dl, dlOff], [task === 'loose' && variant === 'quick' ? 400 : 0, 0], `${task} (${variant}): a 30 s deadline (the pace's longest) only on the last Try item of the quick form`);
  }

  t.section('centralpoint: fallbacks');
  let fbBad = 0;
  for (const p of X.enumerate(def)) { const f = L.fallbackFor(p); if (f.fallback !== true || def.validate(f) !== true || !def.score(f, f.key).correct) fbBad++; }
  for (const task of ['watch', 'kite', 'group', 'loose']) { const f = L.fallbackFor({ task }); if (f.fallback !== true || def.validate(f) !== true) fbBad++; }
  t.eq(fbBad, 0, 'a valid fallback item exists for every cell (' + X.enumerate(def).length + ', numbers included) and task, marked fallback');
  t.ok(['watch', 'kite', 'group', 'loose'].every((task) => { const it = def.generate(PX.rng(9), { variant: 'quick', task, weights: 2 }); return it.w === undefined && it.params.weights === undefined && def.validate(it) === true; }),
    'tutorial items never carry numbers, whatever the counting level asked');

  /* ---------------------------------------------------------------- the validator catches broken items */
  t.section('centralpoint: validator');
  const base = def.generate(PX.rng(77), { variant: 'quick', targets: 2, band: 0 });
  const sol0 = L.solve(base), E0 = sol0.S.map((s) => s / sol0.best - 1);
  const mutate = (fn) => { const c = JSON.parse(JSON.stringify(base)); fn(c); return c; };
  let notBest = -1;
  for (let q = 0; q < NP; q++) if (E0[q] > 0.001 && E0[q] <= 0.05) { notBest = q; break; }
  const cases = {
    'a key that is not the best point': mutate((c) => { c.key = { x: notBest % N, y: Math.floor(notBest / N) }; }),
    'a target off the dots': mutate((c) => { c.targets[0] = [c.targets[0][0] + 1, c.targets[0][1]]; }),
    'two targets on one dot': mutate((c) => { c.targets[1] = c.targets[0].slice(); }),
    'a missing target': mutate((c) => { c.targets.pop(); }),
    'a band that does not match the level': mutate((c) => { c.band = 0.02; }),
    'a stored best spot that is off': mutate((c) => { c.gm = [c.gm[0] + 0.5, c.gm[1]]; }),
    'a target moved into the band': mutate((c) => { c.targets[0] = [c.key.x - (c.key.x % 2), c.key.y - (c.key.y % 2)]; }),
    'the wrong form': mutate((c) => { c.form = 'exact'; }),
    'a deadline on a rated item': mutate((c) => { c.deadlineMs = 5000; }),
    'collinear targets': mutate((c) => { c.targets = [[0, 0], [2, 2], [4, 4], [6, 6], [8, 8], [10, 10]]; }),
    'not an item': null,
  };
  for (const [name, c] of Object.entries(cases)) t.ok(typeof def.validate(c) === 'string', `validate rejects ${name}`);
  // the trap rule and the shortcut rule, on layouts built to break them
  const flatTrap = { ...base, targets: [[2, 2], [10, 2], [2, 10], [10, 10], [4, 6], [8, 6]] };
  { const s2 = L.solve(flatTrap); flatTrap.key = { x: s2.key % N, y: Math.floor(s2.key / N) }; flatTrap.gm = L.weiszfeld(flatTrap.targets, 50000, 1e-13); }
  t.ok(/trap|band|shortcut/.test(String(def.validate(flatTrap))), 'validate rejects a symmetric layout (no trap; the grid centre and the average are the answer)');
  // v1.3: the numbers
  const wb = def.generate(PX.rng(77), { variant: 'quick', targets: 2, band: 0, weights: 2 });
  t.ok(def.validate(wb) === true && Array.isArray(wb.w) && !wb.fallback, 'a weighted item validates');
  const wmut = (fn) => { const c = JSON.parse(JSON.stringify(wb)); fn(c); return c; };
  const wcases = {
    'numbers on an item without them': mutate((c) => { c.w = c.targets.map(() => 1); }),
    'an item without its numbers': wmut((c) => { delete c.w; }),
    'the wrong numbers for the level': wmut((c) => { c.w = c.w.map((x) => (x === 3 ? 2 : x)); }),
    'a number too few': wmut((c) => { c.w.pop(); }),
    'numbers moved to other targets': wmut((c) => { c.w = c.w.slice().reverse(); }),
    'a counting level on a tutorial item': mutate((c) => { c.params = { ...c.params, task: 'loose', weights: 1 }; }),
  };
  for (const [name, c] of Object.entries(wcases)) t.ok(typeof def.validate(c) === 'string', `validate rejects ${name} (${String(def.validate(c)).slice(0, 60)})`);
  { // the gap: the same layout with numbers placed where they barely move the best spot is rejected
    let caught = 0, tried = 0;
    for (let s = 0; s < 400 && tried < 40; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('cp-gap', s)), { variant: 'quick', targets: 3, band: 0, weights: 1 });
      for (let i = 0; i < it.targets.length; i++) for (let j = i + 1; j < it.targets.length; j++) {
        const W2 = it.targets.map((_, u) => (u === i || u === j ? 2 : 1));
        if (W2.join() === it.w.join()) continue;
        const g2 = L.weiszfeld(it.targets, 50000, 1e-14, W2), gu = plainSpot(L, it.targets);
        if (hyp(g2, gu) / F >= 0.95) continue;
        const c = JSON.parse(JSON.stringify(it)), s2 = L.solve({ ...c, w: W2 });
        c.w = W2; c.key = { x: s2.key % N, y: Math.floor(s2.key / N) }; c.gm = [Math.round(g2[0] * 1e6) / 1e6, Math.round(g2[1] * 1e6) / 1e6];
        tried++;
        if (/numbers move the best spot only|trap|band|shortcut|target/.test(String(def.validate(c)))) caught++;
      }
    }
    t.ok(tried >= 20 && caught === tried, `numbers that move the best spot less than a dot are rejected (${caught} of ${tried})`);
  }

  /* ---------------------------------------------------------------- scorer */
  t.section('centralpoint: scorer');
  for (const r of [null, undefined, 3, 'x', [], {}, { x: 1.5, y: 2 }, { x: -1, y: 0 }, { x: 13, y: 0 }, { x: 4 }, { x: '4', y: '4' }, { x: NaN, y: 1 }, { x: 4, z: 4 }]) {
    t.eq(def.score(base, r).correct, false, `malformed response ${JSON.stringify(r)} scores wrong`);
  }
  t.eq(def.score(null, base.key).correct, false, 'a missing item scores wrong');
  const sk = def.score(base, base.key);
  t.ok(sk.value === 0 && sk.detail.credit === 1 && Math.abs(sk.detail.total - sol0.best / 2) < 1e-12, 'the key: excess 0, credit 1, totals in dots');
  const m0 = L.mean(base.targets);
  t.ok(Math.abs(L.correction(base, m0[0], m0[1])) < 1e-12 && Math.abs(L.correction(base, base.gm[0], base.gm[1]) - 1) < 1e-12, 'the correction ratio is 0 at the average and 1 at the best spot');
  t.ok(L.credit(0.01, 0.01) === 1 && Math.abs(L.credit(0.025, 0.01) - 0.5) < 1e-12 && L.credit(0.04, 0.01) === 0 && L.credit(0.2, 0.01) === 0, 'credit: 1 at the band, ½ at 2.5 bands, 0 from 4 bands on');

  /* ---------------------------------------------------------------- the model's helpers */
  t.section('centralpoint: model helpers (pulls, contours, quick deadline, round score)');
  let pullOff = 0, contourOff = 0;
  for (let s = 0; s < 300; s++) {
    const it = def.generate(PX.rng(PX.rng.hash('centralpoint-helpers', s)), { targets: s % 5, band: s % 3 });
    const pu = L.pulls(it.targets, it.gm[0], it.gm[1]);
    if (Math.hypot(pu.sum[0], pu.sum[1]) > 1e-5 || pu.u.some((u) => !u || Math.abs(Math.hypot(u[0], u[1]) - 1) > 1e-12)) pullOff++;
    const sol = L.solve(it), lvl = sol.best * (1 + it.band);
    for (const pt of L.contour(it.targets, it.gm, lvl, 36)) if (Math.abs(L.total(it.targets, pt[0], pt[1]) - lvl) > 1e-6) contourOff++;
  }
  t.eq(pullOff, 0, 'at the best spot the equal pulls cancel (|sum| < 1e-5), each a unit vector');
  t.eq(contourOff, 0, 'contour points lie on their level line');
  { // v1.3: with numbers the pulls are as strong as the numbers and cancel at the weighted best spot, the unweighted
    // pulls do not; the totals, contours, the score's totals and the correction ratio count each ring that often
    let wOff = 0, plainCancel = 0, wContour = 0, wScore = 0, wCorr = 0, n = 0;
    for (let s = 0; s < 300; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('centralpoint-helpers-w', s)), { targets: s % 5, band: s % 3, weights: 1 + (s % 2) });
      if (it.fallback) continue;
      n++;
      const W = L.weightsOf(it), pu = L.pulls(it.targets, it.gm[0], it.gm[1], W), pp = L.pulls(it.targets, it.gm[0], it.gm[1]);
      if (Math.hypot(pu.sum[0], pu.sum[1]) > 1e-5) wOff++;
      if (Math.hypot(pp.sum[0], pp.sum[1]) < 0.05) plainCancel++;
      const sol = L.solve(it), lvl = sol.best * (1 + it.band);
      for (const pt of L.contour(it.targets, it.gm, lvl, 24, W)) if (Math.abs(L.total(it.targets, pt[0], pt[1], W) - lvl) > 1e-6) wContour++;
      const want = it.targets.reduce((a, t2, j) => a + W[j] * Math.hypot(it.key.x - t2[0], it.key.y - t2[1]), 0) / F;
      if (Math.abs(def.score(it, it.key).detail.total - want) > 1e-9) wScore++;
      const wm = L.mean(it.targets, W);
      if (Math.abs(L.correction(it, wm[0], wm[1])) > 1e-9 || Math.abs(L.correction(it, it.gm[0], it.gm[1]) - 1) > 1e-9) wCorr++;
    }
    t.ok(n >= 290 && wOff === 0 && plainCancel === 0, `with numbers: the weighted pulls cancel at the best spot on all ${n} items; the plain pulls never do (${plainCancel})`);
    t.eq([wContour, wScore, wCorr], [0, 0, 0], 'with numbers: contours lie on the weighted level line, the score\'s totals count each ring as often as its number, and value2 runs from the weighted average (0) to the best spot (1)');
  }
  { // the four-target tip ("join each one to the target across from it; the best spot is where the two
    // lines cross") holds on every rated 4-target item: no target lies in the band, so the four are in
    // convex position, and there the best spot is where the lines joining opposite corners cross
    let off = 0, n4 = 0;
    for (const variant of ['quick', 'exact']) for (let b = 0; b < 3; b++) for (let s = 0; s < 200; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('centralpoint-four', variant, b, s)), { variant, targets: 0, band: b });
      if (it.fallback) continue;
      n4++;
      const x = crossOfOpposites(it.targets);
      if (!x || hyp(x, it.gm) > 1e-4) off++;
    }
    t.ok(n4 >= 1000 && off === 0, `4 targets: the best spot is where the lines joining opposite targets cross (${n4 - off} of ${n4} items)`);
  }
  { // the engine's staircase rule (js/engine/pace.js) with these numbers settles near 85 % in time for a
    // player with a lognormal pace (median 4 s)
    const pc = def.pace, r = PX.rng(5); let x = Math.log10(pc.startMs), inT = 0, n2 = 0;
    for (let i = 0; i < 6000; i++) {
      const ms = Math.min(pc.maxMs, Math.max(pc.minMs, Math.round(10 ** x))), ok = 4000 * Math.exp(0.35 * r.normal()) <= ms;
      if (i >= 1000) { n2++; if (ok) inT++; }
      x = Math.log10(ms) + (ok ? -pc.step : pc.step * pc.target / (1 - pc.target));
    }
    t.ok(Math.abs(inT / n2 - pc.target) < 0.03, `the pace staircase settles near ${pct(pc.target, 0)} % in time (${pct(inT / n2)} %)`);
  }
  const res = (cr) => ({ correct: cr === 1, credit: cr, detail: { credit: cr } });
  const R = def.roundScore;
  t.ok(R(base, res(1), { rtMs: 0, deadlineMs: 10000 }) === 100 && R(base, res(1), { rtMs: 10000, deadlineMs: 10000 }) === 50 && R(base, res(0.5), { rtMs: 5000, deadlineMs: 10000 }) === 38,
    'round score: closeness × pace (1 at once, ½ at the deadline)');
  t.ok(R(base, res(0.8), { timeout: true, deadlineMs: 10000 }) === 20 && R(base, res(0), { rtMs: 100, deadlineMs: 10000 }) === 0 && R(base, res(0.8), { rtMs: 3000 }) === 80 && R(base, {}, {}) === 0 && R(base, { detail: { credit: 1 } }, null) === 100,
    'a marker left at the deadline earns a quarter of its closeness, no credit earns 0, untimed items earn their closeness');
  t.ok(R(base, def.score(base, base.key), { rtMs: 2000, deadlineMs: 8000 }) === 88, 'the round score reads the credit of a real score() result');

  /* ---------------------------------------------------------------- learn data and the view's rule on the average */
  if (hasLearn) checkLearnCP(t, PX, def);
  const viewFile = path.join(t.root, 'js/ex/centralpoint/view.js');
  if (existsSync(viewFile)) {
    t.section('centralpoint: the average is drawn only in the tutorial Watch (PLAN.md Defaults)');
    const src = readFileSync(viewFile, 'utf8');
    const a = src.indexOf('/* WATCH-ONLY: the average */'), b = src.indexOf('/* END WATCH-ONLY */');
    const outside = a >= 0 && b > a ? src.slice(0, a) + src.slice(b) : src;
    t.ok(a >= 0 && b > a, 'view.js marks its one Watch-only block');
    t.ok(!/\.mean\(|meanOf|average(Pos|Point|Mark)/.test(outside), 'outside that block the view never computes or marks the average position');
  }
}

function checkLearnCP(t, PX, def) {
  t.section('centralpoint: learn');
  const L = PX.ex.learn('centralpoint');
  if (!t.ok(L && typeof L === 'object', 'learn data is registered')) return;
  t.ok(typeof L.goal === 'string' && L.goal.length > 10 && L.goal.length <= 120, 'a one-line goal');
  t.ok(L.goals && def.variants.every((v) => typeof L.goals[v] === 'string' && L.goals[v].length <= 140), 'a goal per form');
  t.ok(Array.isArray(L.parts) && L.parts.length >= 3 && L.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  const valid = (p) => PX.ex.validParams(def, p) === true;
  t.ok(Array.isArray(L.demo) && L.demo.length === 2 && L.demo.every((d) => valid(d.params) && d.params.task === 'watch' && Number.isInteger(d.seed) && d.kind === 'watch'), 'a Watch per form (task watch, fixed seeds)');
  for (const d of L.demo) {
    const item = def.generate(PX.rng(d.seed), d.params);
    t.ok(!item.fallback && def.validate(item) === true && item.form === d.params.variant, `the Watch seed ${d.seed} (${d.params.variant}) gives a regular, valid item`);
  }
  t.eq(L.demo[0].seed, L.demo[1].seed, 'both forms watch the same layout');
  const pp = (L.practice || []).map((x) => (x && x.params ? x.params : x));
  t.ok(pp.length === 3 && pp.every(valid), '3 Try items with valid params (CONTRACT-v1.2 D practice entries)');
  t.eq(pp.map((p) => p.task), ['kite', 'group', 'loose'], 'Try: the kite, the group with a far target, a rated-style item');
  for (const x of L.practice) {
    const item = def.generate(PX.rng(x.seed >>> 0), x.params);
    t.ok(Number.isInteger(x.seed) && !item.fallback && def.validate(item) === true, `Try seed ${x.seed} (${x.params.task}) gives a regular, valid item`);
    if (x.tip) t.ok((L.tips || []).some((tip) => tip.id === x.tip), `Try ${x.params.task} names an existing tip (${x.tip})`);
  }
  t.eq(L.practice[0].assist, 'diagonals', 'Try 1 comes with its first step done: the diagonals drawn');
  // the player falls back on the first tip whose trigger fits the item's params (fresh-player test: the
  // four-target tip showed on the five-target Try 3), so every Try entry names its tip and every
  // tutorial item's params name its true number of targets
  t.ok(L.practice.every((x) => typeof x.tip === 'string'), 'every Try item names its own tip');
  const lb = def.lib, trueCount = (p) => lb.TARGETS[p.targets] === lb.TASKS[p.task].k;
  t.ok([...L.demo.map((d) => d.params), ...pp].every(trueCount), 'the Watch and Try params name the true number of targets (' + [...L.demo.map((d) => d.params), ...pp].map((p) => p.task + ' ' + lb.TASKS[p.task].k).join(', ') + ')');
  t.ok((L.strategies || []).some((st) => st.id === L.strategyFirst), 'strategyFirst names one of the cards');
  t.ok(Array.isArray(L.rules) && L.rules.length >= 2 && L.rules.length <= 4 && L.rules.every((r) => r.text && r.fig), 'a rules card of 2–4 rules, each with a picture');
  t.ok(Array.isArray(L.tips) && L.tips.length >= 3, 'just-in-time tips');
  for (const tip of L.tips || []) {
    const tr = tip.when || {};
    const dimOk = !tr.dim || def.dims.some((d) => d.key === tr.dim && (tr.levels || []).every((l) => l >= 0 && l < d.levels.length));
    const varOk = !tr.variant || def.variants.indexOf(tr.variant) >= 0;
    t.ok(tip.id && tip.text && dimOk && varOk && (tr.dim || tr.variant), `tip ${tip.id} has a valid trigger`);
  }
  // v1.3: the numbers are explained the first time a ring carries one (the player shows the first unshown tip
  // that fits, so their tips come first), in How to play and on the strategy cards; the four-target tip names
  // plain rings, since the crossing holds only without numbers
  const tipIds = (L.tips || []).map((x) => x.id);
  t.ok(tipIds[0] === 'weights' && tipIds[1] === 'weights3' && L.tips[0].when.dim === 'weights' && L.tips[0].when.levels.join() === '1,2' && L.tips[1].when.levels.join() === '2',
    'the numbers\' tips come first: weights (levels 1–2), weights3 (level 2)');
  t.ok(/plain rings/.test((L.tips.find((x) => x.id === 'kite') || {}).text || ''), 'the four-target tip says "plain rings" (the crossing holds only without numbers)');
  t.ok((L.parts || []).some((x) => x.id === 'numbers' && /counts that many times/.test(x.text)), 'How to play has a part on the numbers');
  t.ok(/marked 2/.test(L.strategies[0].steps.join(' ')) && /marked 2 counts as two/.test(L.strategies[1].steps.join(' ')), 'Balance the pulls and Count the sides say how a ring marked 2 counts');
  t.ok(['targetAtW', 'lenW', 'whyCountW', 'whyPullsW', 'whyBackW'].every((k) => typeof (L.captions || {})[k] === 'string' && L.captions[k].length), 'the captions for numbered rings exist (screen-reader text, the ×2 length, Why?)');
  t.eq((L.strategies || []).map((s) => [s.id, s.title]), [['imagery', 'Balance the pulls'], ['analytic', 'Count the sides'], ['switch', 'First count, then balance']], 'strategy cards: Balance the pulls, Count the sides, and when to use which');
  t.ok((L.strategies || []).every((s) => s.title && s.text && Array.isArray(s.steps) && s.steps.length >= 2 && s.when), 'every card has a title, a text, steps and when to use it');
  t.ok(/average/i.test(L.strategies[0].text + L.strategies[0].steps.join(' ')), 'the imagery card says in words that the average is not the answer');
  t.ok(typeof L.bridge === 'string' && /whether practice here changes/i.test(L.bridge), 'the "where it is used" line carries its limitation');
  const all = JSON.stringify(L).toLowerCase();
  t.ok(!/\biq\b|smarter|intelligence|brain age|mastered|genius/.test(all), 'no IQ, intelligence or "mastered" claims');
  const viewFile = path.join(t.root, 'js/ex/centralpoint/view.js');
  if (existsSync(viewFile)) {
    const keys = [...new Set([...readFileSync(viewFile, 'utf8').matchAll(/cap\('([a-zA-Z0-9]+)'/g)].map((m) => m[1]))];
    const missing = keys.filter((k) => !(L.captions && typeof L.captions[k] === 'string' && L.captions[k].length));
    t.ok(keys.length > 10 && missing.length === 0, `every caption the view uses exists (${keys.length} keys${missing.length ? '; missing ' + missing.join(', ') : ''})`);
  }
}
