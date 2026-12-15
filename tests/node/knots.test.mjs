/* EX-13 Knots: knot mathematics against known values, generator, validator, scorer, difficulty,
   shortcut solvers per variant, show-me replay, fallback, timing and learn data (ARCHITECTURE §12,
   PLAN M4, docs/research/v1.1/R2-knots.md). Run through tests/node/run.mjs.
   PX_REPORT=1 prints the numbers; PX_TEST_ITEMS=<n> sets the items per variant (default 10 000).
   v1.2 O33 (W3-phones): the item checks of tie and link (10 000 items each, their shortcut solvers and show-me
   replays) run from tests/node/knots-b.test.mjs through runPart, so that no file holds up a CI shard; this file
   keeps everything else and pull and untie. Together they check the same items as before. */
import { MANIFEST, deepDiff } from './run.mjs';
import { performance } from 'node:perf_hooks';

const FILES = [...MANIFEST, 'js/ex/knots/gen.js', 'js/ex/knots/learn.js'];
const PER_VARIANT = +(process.env.PX_TEST_ITEMS || 10000);
const REPORT = !!process.env.PX_REPORT;
const procMs = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const pct = (x) => (100 * x).toFixed(1) + ' %';

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('knots');
  t.section('knots: definition');
  t.ok(def, 'knots is registered');
  if (!def) return;
  const H = def.lib;
  t.eq([def.id, def.version, def.code, def.abilities, def.cell, def.role, def.answer], ['knots', 1, 'EX-13', ['Vz'], 'intrinsic-dynamic', 'train', 'yesno'], 'id, version, code, abilities, cell, role, answer');
  t.eq(def.variants, ALL_VARIANTS, 'variants (v1.3: the newer ones appended, so older params codes keep their meaning)');
  // v1.3 (P3-K): ring joins Train, Path and Today (three rings stays an explicit pick: its rope level changes nothing);
  // the Daily and the Climb keep 1.2's four through their epochs' frozen lists (js/engine/daily.js;
  // tests/node/daily.test.mjs compares their items with 1.2.0's item by item)
  t.eq(def.trainVariants, ['pull', 'untie', 'tie', 'link', 'ring'], 'trainVariants: the four of 1.2 and ring');
  const ep = PX.engine && PX.engine.config && PX.engine.config.daily2 ? PX.engine.config.daily2.epochs : null;
  if (ep) t.ok(ep.every((e) => !e.pool || e.pool.indexOf('knots') < 0 || JSON.stringify((e.variants || {}).knots) === JSON.stringify(['pull', 'untie', 'tie', 'link'])), 'every Daily epoch freezes Knots\' automatic variants to 1.2\'s four');
  // three rings are the same at every rope level, so their difficulty does not move with it
  t.ok([0, 5, 9].every((r) => def.difficulty({ rope: r, spacing: 1, variant: 'rings' }) === def.difficulty({ rope: 0, spacing: 1, variant: 'rings' })), 'three rings: the same difficulty at every rope level');
  t.eq(def.dims.map((d) => [d.key, d.levels.length, d.step]), [['rope', 10, 0.40], ['spacing', 3, 0.25]], 'dims: rope (10 rungs, 0.40) × spacing (3 levels, 0.25)');
  t.eq(def.variants.map((v) => def.chance({ variant: v })), CHANCES, 'chance by variant');
  const all = PX.ex.enumerate(def);
  t.eq(all.length, 30 * ALL_VARIANTS.length, 'every combination is enumerated');
  const lo = PX.ex.minDifficulty(def), hi = PX.ex.maxDifficulty(def);
  t.ok(hi - lo >= 4, `difficulty spans at least 4 logits (${lo.toFixed(2)} … ${hi.toFixed(2)})`);
  // the range of 1.1 and 1.2 (js/engine/rebase.js V11), so stored levels need no re-basing and the Daily's aims hold
  t.ok(Math.abs(lo + 1.75) < 1e-9 && Math.abs(hi - 3.35) < 1e-9, `the range is still −1.75 … 3.35 (${lo.toFixed(2)} … ${hi.toFixed(2)})`);
  // the items of 1.2's variants are 1.2's (an item's digest over every level, as tests/node/fixtures/seeded-1.2.mjs
  // digests the Daily's): one seed per combination
  {
    const dig = PX.rng.hash('knots-12', JSON.stringify(all.filter((p) => ['pull', 'untie', 'tie', 'link'].includes(p.variant)).map((p, i) => def.generate(PX.rng(PX.rng.hash('k12', i)), p))));
    t.eq(dig, ITEMS_12, 'the items of pull, untie, tie and link are those of 1.2 (one per combination)');
  }
  const easiest = all.reduce((a, p) => (def.difficulty(p) < def.difficulty(a) ? p : a));
  const g = def.chance(easiest), pB = g + (1 - g - 0.03) / (1 + Math.exp(def.difficulty(easiest)));
  t.ok(pB > 0.87 && pB < 0.93, `the easiest item is about 90 % right at θ = 0 (${(100 * pB).toFixed(1)} %, ${easiest.variant})`);
  t.eq(easiest, { rope: 0, spacing: 0, variant: 'pull' }, 'the easiest item: pull, 5 crossings, open spacing');
  const hardest = all.reduce((a, p) => (def.difficulty(p) > def.difficulty(a) ? p : a));
  t.eq(hardest, { rope: 9, spacing: 2, variant: 'link' }, 'the hardest item: link, top rung, tight spacing');

  knownValues(t, PX, H);
  seamPin(t, PX, def, H);
  moveChecks(t, PX, H);
  const pools = itemChecks(t, PX, def, H, all, PART_A);
  fallbackAndTiming(t, PX, def, H, all, hardest);
  shortcuts(t, H, pools);
  replays(t, H, pools);
  testLearn(t, PX, def, H);
  tubeChecks(t, PX, def, H);
  clipChecks(t, PX, def, H);
}

/* ---------- v1.3 (P3-K): the pull-tight clips of the Watch (R3 §3.4; learn.js clips, tools/knots-clips.mjs) ---------- */

// The smallest distance between segments of a bead chain that share no bead (|i − j| ≥ 2).
function chainClearance(p) {
  let m = Infinity;
  const near = (p1, p2, q1, q2) => {
    const d1 = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]], d2 = [q2[0] - q1[0], q2[1] - q1[1], q2[2] - q1[2]], r = [p1[0] - q1[0], p1[1] - q1[1], p1[2] - q1[2]];
    const a = d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2], e = d2[0] * d2[0] + d2[1] * d2[1] + d2[2] * d2[2], b = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
    const c = d1[0] * r[0] + d1[1] * r[1] + d1[2] * r[2], f = d2[0] * r[0] + d2[1] * r[1] + d2[2] * r[2], den = a * e - b * b;
    let sp = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, tp = (b * sp + f) / e;
    if (tp < 0) { tp = 0; sp = Math.min(1, Math.max(0, -c / a)); } else if (tp > 1) { tp = 1; sp = Math.min(1, Math.max(0, (b - c) / a)); }
    return Math.hypot(p1[0] + d1[0] * sp - q1[0] - d2[0] * tp, p1[1] + d1[1] * sp - q1[1] - d2[1] * tp, p1[2] + d1[2] * sp - q1[2] - d2[2] * tp);
  };
  for (let i = 0; i + 1 < p.length; i++) for (let j = i + 2; j + 1 < p.length; j++) m = Math.min(m, near(p[i], p[i + 1], p[j], p[j + 1]));
  return m;
}
function clipChecks(t, PX, def, H) {
  t.section('knots: pull-tight clips');
  const L = PX.ex.learn('knots'), C = L.clips || {}, d = L.demo.find((x) => x.params.variant === 'pull');
  t.ok(C.knot && C.copy, 'two clips: the Watch rope (a knot) and its minimal-pair copy');
  if (!C.knot || !C.copy) return;
  const it = def.generate(PX.rng(d.seed), d.params), cv = H.curvesOf(it), dg = H.diagramOf(cv, it.over);
  const copyOver = it.over.slice(); copyOver[C.copy.crossing] = !copyOver[C.copy.crossing];
  const want = { knot: H.jones(dg.D), copy: H.jones(H.diagramOf(cv, copyOver).D) };
  t.ok(!H.pIsOne(want.knot) && H.pIsOne(want.copy), `the Watch rope is a knot (V = ${H.tText(want.knot)}) and the copy with crossing ${C.copy.crossing} switched is not`);
  for (const name of ['knot', 'copy']) {
    const c = C[name], F = c.frames, n = F.length;
    t.ok(c.seed === d.seed && JSON.stringify(c.params) === JSON.stringify(d.params) && n >= 4 && F.every((f) => f.length === F[0].length), `${name}: made from the pull Watch demo (seed ${d.seed}); ${n} keyframes of ${F[0].length} beads`);
    // the first keyframe, seen from straight above, is the demo's own drawing (the same diagram)
    const P0 = H.project({ p: H.clipBeads(c, 0), closed: false }, { yaw: 0, pitch: 0 });
    t.ok(H.sameDiagram(H.polyCrossings([P0]).D, H.diagramOf(cv, name === 'knot' ? it.over : copyOver).D), `${name}: it starts as the Watch's own rope${name === 'copy' ? ' with the crossing switched' : ''}`);
    // the knot at every keyframe, as drawn (the clip's camera): the start's Jones polynomial
    let bad = 0, firstBad = null;
    for (let i = 0; i < n; i++) {
      const D = H.polyCrossings([H.clipPoly(c, i / (n - 1))]).D;
      if (D.live > 16 || !H.peq(H.jones(D), want[name])) { bad++; firstBad = firstBad || `keyframe ${i}`; }
    }
    t.eq(bad, 0, `${name}: every keyframe, as drawn, is still ${name === 'knot' ? 'the knot (its Jones polynomial)' : 'no knot (V = 1)'}` + (bad ? ` (${firstBad})` : ''));
    // between keyframes the motion is linear: at 32 steps from one to the next, every bead moves less than half the
    // clearance between segments that share no bead (R2 §4.6), which stays at least one plate unit: no strand passes
    let worst = Infinity, broke = 0;
    for (let i = 0; i + 1 < n; i++) {
      for (let s2 = 0; s2 < 32; s2++) {
        const A = H.clipBeads(c, (i + s2 / 32) / (n - 1)), B = H.clipBeads(c, (i + (s2 + 1) / 32) / (n - 1)), cl = chainClearance(A);
        let mv = 0;
        for (let j = 0; j < A.length; j++) mv = Math.max(mv, Math.hypot(B[j][0] - A[j][0], B[j][1] - A[j][1], B[j][2] - A[j][2]));
        worst = Math.min(worst, cl);
        if (!(mv < cl / 2) || cl < 1) broke++;
      }
    }
    t.eq(broke, 0, `${name}: between keyframes no bead moves half the clearance in a step (${32 * (n - 1)} steps; smallest clearance ${worst.toFixed(2)})`);
    const last = H.clipBeads(c, 1), span = Math.hypot(last[last.length - 1][0] - last[0][0], last[last.length - 1][1] - last[0][1], last[last.length - 1][2] - last[0][2]);
    let len = 0;
    for (let j = 1; j < last.length; j++) len += Math.hypot(last[j][0] - last[j - 1][0], last[j][1] - last[j - 1][1], last[j][2] - last[j - 1][2]);
    const ends = H.polyCrossings([H.clipPoly(c, 1)]).list.length;
    if (name === 'copy') t.ok(span > 0.7 * len && ends === 0, `copy: at the end the rope has fallen open, drawn taut (its ends ${(100 * span / len).toFixed(0)} % of its length apart, ${ends} crossings)`);
    else t.ok(span < 0.9 * len && ends >= 3, `knot: at the end a tight knot remains (${ends} crossings; ends ${(100 * span / len).toFixed(0)} % of its length apart)`);
  }
}

/* ---------- v1.3 (P3-K): tubes, the SVG renderer's model (R3 §3.3, §3.6) ---------- */

function tubeChecks(t, PX, def, H) {
  t.section('knots: tubes');
  // the camera: no turn is the plate itself; a quarter yaw takes the plate's x into depth; turns keep lengths
  const id = H.camera({ yaw: 0, pitch: 0 }), q = id([10, 20, 30]);
  t.ok(Math.abs(q[0] - 10) < 1e-9 && Math.abs(q[1] - 20) < 1e-9 && Math.abs(q[2] - 30) < 1e-9, 'a camera with no turn leaves points where they are');
  const yaw = H.camera({ yaw: 90, pitch: 0 }), q2 = yaw([260, 160, 0]);
  t.ok(Math.abs(q2[0] - 160) < 1e-9 && Math.abs(Math.abs(q2[2]) - 100) < 1e-9, `a quarter turn of yaw takes the plate's x into depth (${q2.map((v) => v.toFixed(2))})`);
  const any = H.camera({ yaw: 37, pitch: -24 }), a1 = any([0, 0, 0]), a2 = any([30, 40, 120]);
  t.ok(Math.abs(Math.hypot(a2[0] - a1[0], a2[1] - a1[1], a2[2] - a1[2]) - Math.hypot(30, 40, 120)) < 1e-9, 'a turn keeps lengths');
  // every variant's items lifted to tubes (the tube look): the drawing gives back the item's own diagram, and it
  // passes the tube checks (crossings at 35° or more, a depth gap of three radii, no third strand near a crossing)
  let n = 0, same = 0, legible = 0, first = null;
  for (const v of def.variants.filter((x) => x !== 'mirror')) { // mirror's pictures are tubes by construction (mirrorChecks)
    for (let s = 0; s < 100; s++) {
      const p = { rope: s % 10, spacing: s % 3, variant: v }, it = def.generate(PX.rng(PX.rng.hash('knots-tubes', v, s)), p);
      const cv = H.curvesOf(it), T = H.tubesOf(cv, it.over), dg = H.diagramOf(cv, it.over);
      n++;
      if (T && H.sameDiagram(H.polyCrossings(T).D, dg.D)) same++; else first = first || `${v} seed ${s}: another diagram`;
      const L = T ? H.tubeLegible(T) : 'no tubes';
      if (typeof L !== 'string') legible++; else first = first || `${v} seed ${s}: ${L}`;
    }
  }
  t.eq(same, n, `the tube look draws every item's own diagram (${n} items, every variant but mirror)` + (same < n ? ` (${first})` : ''));
  t.eq(legible, n, `the tube look passes the tube checks on every item (${n})` + (legible < n ? ` (${first})` : ''));
  // the checks themselves: strands level in depth, a flat crossing and a third strand are each refused
  const it = def.generate(PX.rng(5), { rope: 2, spacing: 0, variant: 'pull' }), T = H.tubesOf(H.curvesOf(it), it.over);
  const flatZ = T.map((P) => ({ x: P.x, y: P.y, z: P.z.map((z) => z / 4), closed: P.closed }));
  t.ok(/depth/.test(String(H.tubeLegible(flatZ))), `strands too close in depth at a crossing are refused (${H.tubeLegible(flatZ)})`);
  const shallow = { x: [40, 280], y: [150, 170], z: [20, 20], closed: false }, other = { x: [40, 280], y: [170, 150], z: [0, 0], closed: false };
  t.ok(/flat/.test(String(H.tubeLegible([shallow, other]))), `a crossing flatter than 35° is refused (${H.tubeLegible([shallow, other])})`);
  const tri = [{ x: [60, 260], y: [160, 160], z: [20, 20], closed: false }, { x: [160, 160], y: [60, 260], z: [0, 0], closed: false }, { x: [150, 150], y: [60, 260], z: [-20, -20], closed: false }];
  t.ok(/third strand|apart|flat/.test(String(H.tubeLegible(tri))), `a third strand beside a crossing is refused (${H.tubeLegible(tri)})`);
}

// O33: the variants whose items this file checks; knots-b.test.mjs checks PART_B, knots-c.test.mjs (v1.3) PART_C
export const PART_A = ['pull', 'untie'], PART_B = ['tie', 'link'], PART_C = ['ring', 'rings'], PART_D = ['mirror'];
const ALL_VARIANTS = ['pull', 'untie', 'tie', 'link', 'ring', 'rings', 'mirror'];
const CHANCES = [0.5, 0.25, 0.25, 0.5, 0.5, 1 / 3, 1 / 6];
// v1.3 (P3-K): the digest of one item per combination of 1.2's variants, recorded from js/ex/knots/ as released in
// 1.2.0 (8e5ef43; unchanged up to 91abf47), before the new variants were appended
const ITEMS_12 = 2904924849;
// The item checks, shortcut solvers and show-me replays of some variants, in a context of their own.
export async function runPart(t, variants) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('knots');
  t.section('knots: ' + variants.join(' and ') + ' (part)');
  t.ok(def, 'knots is registered');
  if (!def) return;
  t.ok(variants.every((v) => def.variants.indexOf(v) >= 0), `the variants exist (${variants.join(', ')})`);
  t.eq([...PART_A, ...PART_B, ...PART_C, ...PART_D].sort(), [...def.variants].sort(), 'the four parts check every variant once');
  const pools = itemChecks(t, PX, def, def.lib, PX.ex.enumerate(def), variants);
  shortcuts(t, def.lib, pools);
  replays(t, def.lib, pools);
  if (pools.mirror) mirrorChecks(t, PX, def, def.lib, pools.mirror.items);
}

/* ---------- knot mathematics against published values ---------- */

// PD codes in the KnotTheory convention (X[a, b, c, d]: a the incoming under-strand, then
// counter-clockwise); the values are mathematical facts (Rolfsen table via the Knot Atlas).
const PDS = {
  '3_1': { pd: [[1, 4, 2, 5], [3, 6, 4, 1], [5, 2, 6, 3]], det: 3, V: { '-1': 1, '-3': 1, '-4': -1 } },
  '4_1': { pd: [[4, 2, 5, 1], [8, 6, 1, 5], [6, 3, 7, 4], [2, 7, 3, 8]], det: 5, V: { 2: 1, 1: -1, 0: 1, '-1': -1, '-2': 1 } },
  '5_1': { pd: [[1, 6, 2, 7], [3, 8, 4, 9], [5, 10, 6, 1], [7, 2, 8, 3], [9, 4, 10, 5]], det: 5, V: { '-2': 1, '-4': 1, '-5': -1, '-6': 1, '-7': -1 } },
  '5_2': { pd: [[1, 4, 2, 5], [3, 8, 4, 9], [5, 10, 6, 1], [9, 6, 10, 7], [7, 2, 8, 3]], det: 7, V: { '-1': 1, '-2': -1, '-3': 2, '-4': -1, '-5': 1, '-6': -1 } },
};
// A slot diagram straight from a PD code: each label joins its two slots; the over-strand comes in
// at slot 1 when the label at slot 3 follows the one at slot 1, else at slot 3.
function fromPD(list) {
  const n = list.length, N = 2 * n;
  const D = { n, link: new Int32Array(4 * n), oin: new Int8Array(n), cu: new Int8Array(n), co: new Int8Array(n), id: new Int32Array(n), alive: new Uint8Array(n).fill(1), live: n, free: 0, cl: -1 };
  const occ = {};
  list.forEach((X, x) => { D.id[x] = x; X.forEach((L, s) => { (occ[L] = occ[L] || []).push(4 * x + s); }); });
  for (const L in occ) { const [a, b] = occ[L]; D.link[a] = b; D.link[b] = a; }
  const nx = (a) => (a % N) + 1;
  list.forEach(([, b, , d], x) => { D.oin[x] = d === nx(b) ? 1 : 3; });
  return D;
}
// V (a polynomial in A) as { exponent of t: coefficient }, t = A^−4.
function tMap(V) {
  const m = {};
  V.c.forEach((c, k) => { if (c) m[String(-(V.lo + k) / 4)] = c; });
  return m;
}
const sameMap = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const mirrorMap = (a) => Object.fromEntries(Object.entries(a).map(([e, c]) => [String(-e), c]));
const RIGHT_TREFOIL = { 1: 1, 3: 1, 4: -1 };

function knownValues(t, PX, H) {
  t.section('knots: known values');
  for (const [name, k] of Object.entries(PDS)) {
    const D = fromPD(k.pd), V = tMap(H.jones(D));
    t.eq(H.determinant(D), k.det, `${name}: determinant ${k.det}`);
    t.ok(sameMap(V, k.V) || sameMap(mirrorMap(V), k.V), `${name}: the Jones polynomial up to mirror image (${JSON.stringify(V)})`);
    t.eq(H.faces(D).length, D.n + 2, `${name}: n + 2 faces`);
    t.ok(H.classify(D).knot === true, `${name}: classified as a knot`);
  }
  // 4_1 is amphichiral, 3_1 and 5_2 are not: V(t) = V(1/t) only for 4_1
  const chir = (name) => { const V = H.jones(fromPD(PDS[name].pd)); return !H.peq(V, H.pmirror(V)); };
  t.eq([chir('3_1'), chir('4_1'), chir('5_2')], [true, false, true], 'chirality: 3_1 and 5_2 chiral, 4_1 amphichiral');
  // The hand: a trefoil of writhe +3 (right-handed) has V = t + t³ − t⁴ (from the skein relation).
  const D3 = fromPD(PDS['3_1'].pd), w3 = H.writhe(D3), V3 = tMap(H.jones(D3));
  t.ok(Math.abs(w3) === 3 && sameMap(w3 > 0 ? V3 : mirrorMap(V3), RIGHT_TREFOIL), `the trefoil's polynomial matches its hand (writhe ${w3})`);
  t.ok(H.pIsOne(H.jones(H.switched(fromPD(PDS['3_1'].pd), 0))), 'trefoil with one crossing switched: V = 1');
  t.ok(H.pIsOne(H.jones(H.switched(fromPD(PDS['4_1'].pd), 1))), 'figure-eight with one crossing switched: V = 1');
  t.eq(H.determinant(H.switched(fromPD(PDS['5_1'].pd), 2)), 3, '5_1 with one crossing switched: det 3 (a trefoil)');
  // 5_2: switching a clasp crossing unties it, a twist crossing leaves a trefoil (R2 §3.2)
  const D52 = fromPD(PDS['5_2'].pd), kinds = [];
  for (let x = 0; x < 5; x++) { const S = H.switched(D52, x); kinds.push(H.pIsOne(H.jones(S)) ? 'U' : H.determinant(S) === 3 ? '3' : '?'); }
  t.eq(kinds.slice().sort().join(''), '333UU', `5_2: two crossings untie it, three leave a trefoil (${kinds.join('')})`);
  // Two drawn circles crossing twice: over then under is the Hopf link (linking number ±1, its
  // Jones polynomial unlike the unlink's); over at both comes apart by moves.
  const circle = (cx) => { const q = []; for (let i = 0; i < 12; i++) { const a = 2 * Math.PI * i / 12; q.push([Math.round(cx + 70 * Math.cos(a)), Math.round(160 + 70 * Math.sin(a))]); } return q; };
  const loops = [{ pts: circle(125), closed: true }, { pts: circle(195), closed: true }];
  const hopf = H.diagramOf(loops, [true, false]), split = H.diagramOf(loops, [true, true]);
  if (typeof hopf !== 'string' && typeof split !== 'string') {
    t.eq(hopf.X.length, 2, 'two drawn circles cross twice');
    t.eq(Math.abs(H.linking(hopf.D)), 1, 'over then under: linking number ±1');
    t.ok(!H.peq(H.jones(hopf.D), H.V_UNLINK2) && H.linkKind(hopf.D).kind === 'L', 'over then under: linked (Jones unlike the unlink\'s)');
    const sk = H.linkKind(split.D);
    t.ok(sk && sk.kind === 'U' && H.peq(H.jones(split.D), H.V_UNLINK2), 'over at both: apart, by moves');
  } else t.fail('circles: ' + hopf + ' ' + split);

  // Geometry: a closed trefoil drawn from integer control points; alternating flags.
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = 2 * Math.PI * i / 18;
    pts.push([Math.round(160 + 40 * (Math.sin(a) + 2 * Math.sin(2 * a))), Math.round(160 - 40 * (Math.cos(a) - 2 * Math.cos(2 * a)))]);
  }
  const cv = [{ pts, closed: true }], X = H.crossingsOf(cv).list;
  t.eq(X.length, 3, 'a drawn trefoil outline has 3 crossings');
  const alt = H.diagramOf(cv, [true, false, true]), alt2 = H.diagramOf(cv, [false, true, false]);
  const other = H.diagramOf(cv, [true, true, true]);
  if (typeof alt !== 'string') {
    t.eq(H.determinant(alt.D), 3, 'the drawn alternating trefoil: det 3');
    const w2 = H.writhe(alt.D), Vt = tMap(H.jones(alt.D));
    t.ok(Math.abs(w2) === 3 && sameMap(w2 > 0 ? Vt : mirrorMap(Vt), RIGHT_TREFOIL), `the drawn trefoil's polynomial matches its hand as drawn (writhe ${w2})`);
    t.ok(H.peq(H.jones(alt2.D), H.pmirror(H.jones(alt.D))), 'switching every crossing gives the mirror image (V(1/t))');
    t.ok(H.pIsOne(H.jones(other.D)) && H.classify(other.D).proof === 'moves', 'the same outline with a non-alternating choice is the unknot, by moves');
  } else t.fail('the drawn trefoil: ' + alt);
  // Unknot diagrams: a lone curl, and a scrambled loop (R2 then R1)
  const curl = H.diagramOf([{ pts: [[-60, 160], [-20, 160], [40, 160], [120, 160], [200, 160], [240, 160], [240, 100], [200, 60], [160, 100], [160, 200], [160, 260], [200, 300], [260, 300], [380, 300], [420, 300]], closed: false }], [true]);
  if (typeof curl !== 'string') t.ok(curl.X.length === 1 && H.classify(curl.D).knot === false, 'an open rope with one curl: no knot');
  else t.fail('curl: ' + curl);
}

/* ---------- moves keep the knot ---------- */

// Crossing numbers on a loop start at its first sample (1/16 of interval 0), so a crossing at the
// loop's start point is numbered last on that loop (gen.js header). Three link items (RV-knots
// N4) pin it: a change of the sampler (SUB) cannot silently re-map stored items' flags.
function seamPin(t, PX, def, H) {
  t.section('knots: crossing numbers');
  for (const seed of [3539363287, 3134040709, 2719457981]) {
    const it = def.generate(PX.rng(seed), { rope: 0, spacing: 0, variant: 'link' });
    const X = H.crossingsOf(H.curvesOf(it)).list, m = it.loops[0].length;
    const onA = X.map((x, c) => ({ c, t: x.a[0] === 0 ? x.a[1] : x.b[0] === 0 ? x.b[1] : null })).filter((q) => q.t !== null);
    const last = onA.reduce((a, q) => (q.c > a.c ? q : a));
    t.ok(X.length === 8 && def.validate(it) === true && last.t > m - 1 / 16, `link seed ${seed}: the crossing at loop A's start is numbered last on A (crossing ${last.c} of ${X.length}, at t ${last.t.toFixed(3)} of ${m})`);
  }
}

function moveChecks(t, PX, H) {
  t.section('knots: moves');
  const rng = PX.rng(PX.rng.hash('knots-moves'));
  let r3 = 0, r3Bad = 0, simp = 0, simpBad = 0, sw = 0, swBad = 0, euler = 0, cert = 0, certBad = 0;
  for (let k = 0; k < 120; k++) {
    const dg = H.ropeShadow(rng, H.SPACING[k % 3], 5 + (k % 8), false);
    if (!dg) continue;
    const over = dg.X.map(() => rng.next() < 0.5), D = H.withOver(dg, over).D, V = H.jones(D);
    if (H.faces(D).length !== D.n + 2) euler++;
    for (const f of H.faces(D)) {
      if (!H.isR3(D, f)) continue;
      const E = H.cloneD(D); H.applyR3(E, f); r3++;
      if (!H.peq(H.jones(E), V) || H.faces(E).length !== E.live + 2) r3Bad++;
    }
    const s = H.simplify(D, 2); simp++;
    if (!H.peq(H.jones(s.D), V)) simpBad++;
    // a certificate empties exactly the unknots
    const c = H.classify(D);
    if (c.proof === 'moves') { cert++; if (!H.pIsOne(V)) certBad++; }
    if (c.knot && H.pIsOne(V)) certBad++;
    // switching twice is no switch; switching flips the sign
    const x = rng.int(0, D.n - 1), S1 = H.switched(D, x), S2 = H.switched(S1, x); sw++;
    if (!H.peq(H.jones(S2), V) || H.writhe(S1) !== H.writhe(D) - 2 * (D.oin[x] === 3 ? 1 : -1)) swBad++;
  }
  t.eq(euler, 0, 'every rope diagram has n + 2 faces');
  t.ok(r3 > 20 && r3Bad === 0, `slide-overs (R3) keep the Jones polynomial and the faces (${r3} checked)`);
  t.eq(simpBad, 0, `simplification keeps the Jones polynomial (${simp} ropes)`);
  t.eq(certBad, 0, `move certificates only for unknots, knots never V = 1 (${cert} certificates)`);
  t.eq(swBad, 0, `switching a crossing twice changes nothing; once flips its sign (${sw} checked)`);
}

/* ---------- items: 10 000 per variant ---------- */

function itemChecks(t, PX, def, H, all, only) {
  const pools = {};
  for (const variant of def.variants.filter((v) => !only || only.indexOf(v) >= 0)) {
    t.section(`knots: ${variant} items`);
    const combos = all.filter((p) => p.variant === variant), per = Math.max(1, Math.ceil(PER_VARIANT / combos.length));
    let threw = 0, invalid = 0, keyWrong = 0, otherRight = 0, malformedRight = 0, nonJson = 0, fallbacks = 0, n = 0, firstBad = null;
    const items = [], cpu = [], keys = [0, 0, 0, 0, 0, 0];  // choice keys by place (untie, tie: 4; rings: 3); mirror: the six pairs
    let yes = 0;
    for (let ci = 0; ci < combos.length; ci++) {
      for (let s = 0; s < per; s++) {
        const seed = PX.rng.hash('knots-test', variant, ci, s);
        let item, c0 = procMs();
        try { item = def.generate(PX.rng(seed), combos[ci]); } catch (e) { threw++; firstBad = firstBad || `throw ${JSON.stringify(combos[ci])}: ${e.message}`; continue; }
        cpu.push(procMs() - c0);
        n++;
        if (item.fallback) fallbacks++;
        const v = def.validate(item);
        if (v !== true) { invalid++; firstBad = firstBad || `${JSON.stringify(combos[ci])} seed ${seed}: ${v}`; continue; }
        if (!def.score(item, item.key).correct) keyWrong++;
        if (item.answer === 'yesno') { if (def.score(item, !item.key).correct) otherRight++; yes += item.key ? 1 : 0; }
        else if (item.answer === 'multi') { // v1.3 mirror: pick two of four; the key in either order is right, every other pair wrong
          if (!def.score(item, [item.key[1], item.key[0]]).correct) keyWrong++;
          PAIRS4.forEach((pr, pi) => { const isKey = pr[0] === item.key[0] && pr[1] === item.key[1]; if (isKey) keys[pi]++; else if (def.score(item, pr).correct) otherRight++; });
        } else { for (let i = 0; i < item.nOptions; i++) if (i !== item.key && def.score(item, i).correct) otherRight++; keys[item.key]++; }
        if (n % 40 === 0) {
          const extra = item.answer === 'multi' ? [[item.key[0]], [item.key[0], item.key[0]], [...item.key, 3], [item.key[0], 4], [String(item.key[0]), item.key[1]], item.key[0]] : [];
          for (const r of [-1, 4, 0.5, '1', null, undefined, NaN, [item.key], {}, item.answer === 'yesno' ? 1 : true, ...extra]) {
            let res;
            try { res = def.score(item, r); } catch (e) { res = { correct: true }; }
            if (!res || res.correct !== false) malformedRight++;
          }
          if (deepDiff(JSON.parse(JSON.stringify(item)), item) !== null) nonJson++;
        }
        items.push({ seed, params: combos[ci], item });
      }
    }
    t.eq(threw, 0, 'generate never throws' + (threw ? ` (${firstBad})` : ''));
    t.ok(n >= Math.min(10000, PER_VARIANT), `at least ${Math.min(10000, PER_VARIANT)} items (${n})`);
    t.eq(invalid, 0, 'validate passes on every item' + (invalid ? ` (${firstBad})` : ''));
    t.eq(keyWrong, 0, 'the key scores right');
    t.eq(otherRight, 0, 'every other response scores wrong');
    t.eq(malformedRight, 0, 'malformed responses score wrong and never throw');
    t.eq(nonJson, 0, 'items survive JSON round trips');
    t.ok(fallbacks <= Math.ceil(n / 1000), `fallbacks at most 1 in 1 000 (${fallbacks})`);
    if (variant === 'pull' || variant === 'link' || variant === 'ring') {
      const r = yes / items.length, tol = Math.max(0.02, 3 * Math.sqrt(0.25 / items.length));
      t.ok(Math.abs(r - 0.5) < tol, `${variant}: yes and no are balanced (${pct(r)} ${variant === 'pull' ? 'knots' : variant === 'ring' ? 'caught' : 'linked'})`);
    } else {
      const m = variant === 'rings' ? 3 : variant === 'mirror' ? 6 : 4, ks = keys.slice(0, m), tot = ks.reduce((a, b) => a + b, 0), worst = Math.max(...ks.map((k) => Math.abs(k / tot - 1 / m)));
      t.ok(worst < Math.max(0.03, 4 * Math.sqrt((1 / m) * (1 - 1 / m) / tot)), `${variant}: keys spread over the ${m === 3 ? 'three rings' : m === 6 ? 'six pairs of pictures' : 'four tags'} (${ks.join(', ')})`);
    }
    // a moved key is always caught by the validator
    let caught = 0, tried = 0;
    for (const x of items.slice(0, 300)) {
      const bad = JSON.parse(JSON.stringify(x.item));
      if (bad.answer === 'multi') { const off = [0, 1, 2, 3].filter((i) => bad.key.indexOf(i) < 0); bad.key = [bad.key[0], off[x.seed % 2]].sort((a, b) => a - b); }
      else bad.key = bad.answer === 'yesno' ? !bad.key : (bad.key + 1) % bad.nOptions;
      tried++;
      if (def.validate(bad) !== true) caught++;
    }
    t.eq(caught, tried, 'a changed key is always rejected');
    // the validator follows the geometry and flags, not the bookkeeping: switch one crossing; when
    // that changes what the rope is, the item must be rejected
    let changed = 0, caught2 = 0;
    for (const x of items.slice(0, 120)) {
      if (!x.item.over) { // v1.3 mirror: one picture turned into its mirror image (or back) is always rejected
        const bad = JSON.parse(JSON.stringify(x.item)), o = bad.options[(x.seed >>> 3) % 4];
        o.flip = 1 - o.flip; changed++;
        if (def.validate(bad) !== true) caught2++;
        continue;
      }
      const bad = JSON.parse(JSON.stringify(x.item)), c = (x.seed >>> 3) % bad.over.length;
      bad.over[c] = !bad.over[c];
      const dg = H.diagramOf(H.curvesOf(bad), bad.over);
      if (typeof dg === 'string') continue;
      const truth = variant === 'link' || variant === 'ring' ? (H.linkKind(dg.D) || {}).kind === 'L' : variant === 'pull' ? H.classify(dg.D).knot : null;
      if (truth === null || truth === bad.key) continue;
      changed++;
      if (def.validate(bad) !== true) caught2++;
    }
    if (variant === 'pull' || variant === 'link' || variant === 'ring') t.eq(caught2, changed, `a switched crossing that changes the answer is always rejected (${changed} cases)`);
    if (variant === 'mirror') t.eq(caught2, changed, `a picture turned into its mirror image is always rejected (${changed} cases)`);
    // determinism, here and in a freshly loaded context
    let diff = 0, firstDiff = null;
    for (const x of items.filter((_, i) => i % 50 === 0)) {
      const d = deepDiff(def.generate(PX.rng(x.seed), x.params), x.item);
      if (d) { diff++; firstDiff = firstDiff || d; }
    }
    t.eq(diff, 0, 'the same seed gives the same item' + (firstDiff ? `: ${firstDiff}` : ''));
    const other = t.context({ files: FILES }).PX.ex.get('knots');
    let diff2 = 0;
    for (const x of items.filter((_, i) => i % 200 === 0)) if (deepDiff(other.generate(PX.rng(x.seed), x.params), x.item)) diff2++;
    t.eq(diff2, 0, 'the same items in a freshly loaded context');
    cpu.sort((a, b) => a - b);
    const p50 = cpu[cpu.length >> 1], p95 = cpu[Math.floor(cpu.length * 0.95)];
    if (REPORT) console.log(`       knots ${variant}: ${n} items, CPU per item p50 ${p50.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${cpu[cpu.length - 1].toFixed(1)} ms; fallbacks ${fallbacks}`);
    pools[variant] = { items, p50, p95 };
  }
  return pools;
}

function fallbackAndTiming(t, PX, def, H, all, hardest) {
  t.section('knots: fallback and timing');
  let bad = 0, first = null;
  for (const params of all) {
    const it = H.fallback(H.norm(params)), v = it ? def.validate(it) : 'no item';
    if (!it || it.fallback !== true || v !== true || it.variant !== params.variant) { bad++; first = first || `${JSON.stringify(params)}: ${v}`; }
  }
  t.eq(bad, 0, 'the fallback construction is valid for every params combination' + (first ? ` (${first})` : ''));
  for (let s = 0; s < 20; s++) def.generate(PX.rng(PX.rng.hash('warm', s)), hardest);
  const q = (a, f) => [...a].sort((x, y) => x - y)[Math.floor(f * (a.length - 1))];
  let p95 = Infinity, p50 = Infinity, wall95 = 0;
  for (let round = 0; round < 3; round++) {
    const cpu = [], wall = [];
    for (let s = 0; s < 120; s++) {
      const c0 = procMs(), t0 = performance.now();
      def.generate(PX.rng(PX.rng.hash('time', round, s)), hardest);
      wall.push(performance.now() - t0);
      cpu.push(procMs() - c0);
    }
    if (q(cpu, 0.95) < p95) { p95 = q(cpu, 0.95); p50 = q(cpu, 0.5); wall95 = q(wall, 0.95); }
  }
  t.ok(p95 < 20, `generation p95 at the hardest level under 20 ms (CPU p50 ${p50.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms; wall p95 ${wall95.toFixed(2)} ms)`);
  if (REPORT) console.log(`       knots timing at the hardest level (${JSON.stringify(hardest)}): CPU p50 ${p50.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms`);
}

/* ---------- shortcut solvers (CLAUDE.md rule 5: ≤ chance + 10 points) ---------- */

// The best single threshold, either direction, for a yes/no key.
function bestThreshold(values, keys) {
  const v = values.map((x, i) => [x, keys[i]]).sort((a, b) => a[0] - b[0]), N = v.length, totY = v.filter((x) => x[1]).length;
  let best = Math.max(totY, N - totY) / N, yBelow = 0;
  for (let i = 0; i < N; i++) {
    if (v[i][1]) yBelow++;
    if (i + 1 < N && v[i + 1][0] === v[i][0]) continue;
    const acc = (N - (i + 1) - (totY - yBelow) + yBelow) / N;
    best = Math.max(best, acc, 1 - acc);
  }
  return best;
}
// Expected accuracy of "pick the best-scoring option" with ties broken at random.
function pickBest(scores, key) {
  const best = Math.max(...scores), ties = scores.filter((s) => Math.abs(s - best) < 1e-9).length;
  return Math.abs(scores[key] - best) < 1e-9 ? 1 / ties : 0;
}
function plateStats(H, item) {
  let len = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const cv of H.curvesOf(item)) {
    const s = H.sampleCurve(cv);
    for (let j = 1; j < s.m; j++) {
      const a = [s.x[j - 1], s.y[j - 1]], b = [s.x[j], s.y[j]];
      if (Math.min(a[0], a[1], b[0], b[1]) < 0 || Math.max(a[0], a[1], b[0], b[1]) > 320) continue;
      len += Math.hypot(b[0] - a[0], b[1] - a[1]);
      x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1]);
    }
  }
  return { len, aspect: (x1 - x0) / Math.max(1, y1 - y0) };
}

// The strand on top at each crossing of a rope: its length from the passage underneath before
// that crossing to the passage underneath after it (the rope's ends where there is none), on the
// sampled curve.
function overStrands(dg) {
  const S = dg.S[0], a = [0];
  for (let j = 1; j < S.m; j++) a.push(a[j - 1] + Math.hypot(S.x[j] - S.x[j - 1], S.y[j] - S.y[j - 1]));
  const at = (t) => { const T = H_sampleIndex(S, t); return a[T]; }, total = a[S.m - 1], cp = dg.comps[0], out = {};
  cp.forEach((p, i) => {
    if (!p.over) return;
    let lo = 0, hi = total;
    for (let j = i - 1; j >= 0; j--) if (!cp[j].over) { lo = at(cp[j].t); break; }
    for (let j = i + 1; j < cp.length; j++) if (!cp[j].over) { hi = at(cp[j].t); break; }
    out[p.c] = hi - lo;
  });
  return out;
}
// The sample index nearest a passage's curve parameter t (samples sit at i + (k + 0.5) / SUB).
function H_sampleIndex(S, t) {
  let lo = 0, hi = S.m - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (S.t[mid] < t) lo = mid + 1; else hi = mid; }
  return lo;
}

function shortcuts(t, H, pools) {
  t.section('knots: shortcut solvers');
  const lines = [];
  // pull: every cheap count, best threshold ≤ 60 %
  if (pools.pull) {
    const its = pools.pull.items.map((x) => x.item), keys = its.map((it) => it.key), F = its.map((it) => {
      const dg = H.diagramOf(H.curvesOf(it), it.over), f = H.ropeFeatures(dg), ps = plateStats(H, it);
      return Object.assign(f, { altFrac: f.alt / Math.max(1, 2 * f.n - 1), aw: Math.abs(f.writhe), r12: f.r1 + f.r2, len: ps.len, aspect: ps.aspect });
    });
    const feats = { crossings: 'n', alternations: 'alt', 'alternations (closed)': 'altClosed', 'alternation share': 'altFrac', '|writhe|': 'aw', writhe: 'writhe', curls: 'r1', 'loops on top': 'r2', 'curls + loops': 'r12', bigons: 'bigons', 'slide-over triangles': 'r3', 'rope length': 'len', 'aspect': 'aspect' };
    const res = [];
    for (const [name, k] of Object.entries(feats)) {
      const acc = bestThreshold(F.map((f) => f[k]), keys);
      t.ok(acc <= 0.6, `pull: "${name}" decides ≤ 60 % (${pct(acc)})`);
      res.push(`${name} ${pct(acc)}`);
    }
    const mono = F.filter((f, i) => f.mono === !keys[i]).length / F.length;
    const monoGuess = F.reduce((a, f, i) => a + (f.mono ? (keys[i] ? 0 : 1) : 0.5), 0) / F.length;
    t.ok(mono <= 0.6 && monoGuess <= 0.6, `pull: "descending from an end ⇒ no knot" ≤ 60 % (${pct(mono)}; with guessing ${pct(monoGuess)})`);
    lines.push('pull: ' + res.join(', ') + `, descending ${pct(mono)}`);
  }
  // untie / tie: per option, max / min / odd one out / most like the others, ≤ 35 %
  for (const variant of ['untie', 'tie'].filter((v) => pools[v])) {
    const acc = {}, add = (k, v) => { acc[k] = (acc[k] || 0) + v; };
    const its = pools[variant].items.map((x) => x.item);
    for (const it of its) {
      const dg = H.diagramOf(H.curvesOf(it), it.over), fc = H.shadowFacts(dg);
      const fs = it.tags.map((c) => H.switchFeatures(dg, fc, it.over, c));
      const vis = it.tags.map((c) => { const o = it.over.slice(); o[c] = !o[c]; const f = H.ropeFeatures(H.withOver(dg, o)); return f.r1 + f.r2; });
      const feats = {
        'switch makes a loop slide off': fs.map((f) => f[0]), 'twist region': fs.map((f) => f[1]),
        'change in alternations': fs.map((f) => f[2]), 'change in alternations (closed)': fs.map((f) => f[3]),
        'visible moves after the switch': vis, 'distance from the centre': it.tags.map((c) => Math.hypot(dg.X[c].x - 160, dg.X[c].y - 160)),
        handedness: it.tags.map((c) => (dg.D.oin[c] === 3 ? 1 : -1)), 'crossing angle': it.tags.map((c) => Math.round(dg.X[c].sin * 100)),
      };
      for (const [name, v] of Object.entries(feats)) {
        add(name + ': most', pickBest(v, it.key)); add(name + ': least', pickBest(v.map((x) => -x), it.key));
        add(name + ': odd one out', pickBest(v.map((x) => -v.filter((y) => Math.abs(y - x) < 1e-9).length), it.key));
        add(name + ': most like the others', pickBest(v.map((x) => v.filter((y) => Math.abs(y - x) < 1e-9).length), it.key));
      }
    }
    const worst = Object.entries(acc).map(([k, v]) => [k, v / its.length]).sort((a, b) => b[1] - a[1]);
    for (const [k, v] of worst) t.ok(v <= 0.35, `${variant}: "${k}" ≤ 35 % (${pct(v)})`);
    lines.push(`${variant}: worst ` + worst.slice(0, 4).map(([k, v]) => `${k} ${pct(v)}`).join(', '));
    // per rope rung: the tag nearest the plate's centre (or farthest), and the tag on the shortest
    // (or longest) strand on top (from the passage underneath before it to the one after it; the
    // rope's ends where there is none), each ≤ 35 % on every rung (RV-knots F5)
    const rung = {};
    for (const x of pools[variant].items) {
      const it = x.item, dg = H.diagramOf(H.curvesOf(it), it.over), ol = overStrands(dg);
      const dc = it.tags.map((c) => Math.hypot(dg.X[c].x - 160, dg.X[c].y - 160)), oa = it.tags.map((c) => ol[c]);
      const r = rung[x.params.rope] = rung[x.params.rope] || { n: 0, near: 0, far: 0, short: 0, long: 0 };
      r.n++;
      r.near += pickBest(dc.map((v) => -v), it.key); r.far += pickBest(dc, it.key);
      r.short += pickBest(oa.map((v) => -v), it.key); r.long += pickBest(oa, it.key);
    }
    let worstRung = [0, ''];
    for (const [k, r] of Object.entries(rung)) {
      for (const cue of ['near', 'far', 'short', 'long']) {
        const v = r[cue] / r.n;
        if (v > worstRung[0]) worstRung = [v, `rung ${k} ${cue}`];
        t.ok(v <= 0.35, `${variant}, rope rung ${k}: "${{ near: 'nearest the centre', far: 'farthest from the centre', short: 'shortest strand on top', long: 'longest strand on top' }[cue]}" ≤ 35 % (${pct(v)} of ${r.n})`);
      }
    }
    lines.push(`${variant} per rung: worst ${worstRung[1]} ${pct(worstRung[0])}`);
  }
  // link: parity of A-over-B crossings (sound when odd), loops wholly on top, cheap counts
  if (pools.link) {
    const its = pools.link.items.map((x) => x.item), keys = its.map((it) => it.key);
    let odd = 0, layered = 0, parity = 0, signed = 0;
    const alts = [], aw = [], r2 = [];
    for (const it of its) {
      const dg = H.diagramOf(H.curvesOf(it), it.over), fc = H.linkFacts(dg), sg = H.linkSig(fc, it.over);
      const a = sg.a, inter = fc.inter.filter(Boolean).length;
      if (a % 2) odd++;
      if (a === 0 || a === inter) layered++;
      parity += a % 2 ? (it.key ? 1 : 0) : 0.5;
      signed += (H.linking(dg.D) !== 0) === it.key ? 1 : 0;
      const parts = sg.key.split('|');
      alts.push(parts[1].split(',').map(Number)); aw.push(Math.abs(+parts[2])); r2.push(+parts[3]);
    }
    t.eq(layered, 0, 'link: no item has one loop wholly on top');
    t.ok(odd / its.length <= 0.2 * 0.5 + 1e-9 || odd === 0, `link: at most 20 % of linked items have an odd A-over-B count (${odd} of ${its.length} items)`);
    t.ok(parity / its.length <= 0.6, `link: "odd A-over-B count ⇒ linked" ≤ 60 % (${pct(parity / its.length)})`);
    const accA = bestThreshold(alts.map((x) => x[0]), keys), accB = bestThreshold(alts.map((x) => x[1]), keys);
    const accW = bestThreshold(aw, keys), accR = bestThreshold(r2, keys);
    t.ok(accA <= 0.6 && accB <= 0.6, `link: alternations round each loop ≤ 60 % (${pct(accA)}, ${pct(accB)})`);
    t.ok(accW <= 0.6, `link: |writhe| ≤ 60 % (${pct(accW)})`);
    t.ok(accR <= 0.6, `link: visible slides ≤ 60 % (${pct(accR)})`);
    lines.push(`link: parity ${pct(parity / its.length)}, alternations ${pct(accA)}/${pct(accB)}, |writhe| ${pct(accW)}, slides ${pct(accR)}, signed count (a strategy, reported) ${pct(signed / its.length)}`);
  }
  // v1.3 ring (R3 §3.1): the link variant's tells (parity of rope-over-ring crossings, the rope wholly on top or
  // under, alternations, |writhe|, visible slides) and the rope's own (its length on the plate, the ring's size, the
  // rope over the ring at its first meeting, the rope's own crossings descending from an end), each ≤ 60 % with the
  // best threshold, overall and on every rope rung and spacing level (rule 5 per level: the new variants are explicit
  // picks, outside tests/node/shortcut-levels.test.mjs, which deals trainVariants only)
  if (pools.ring) {
    const xs = pools.ring.items, keys = xs.map((x) => x.item.key);
    let odd = 0, layered = 0, signed = 0;
    const cues = {};
    const put = (k, v) => { (cues[k] = cues[k] || []).push(v); };
    for (const x of xs) {
      const c = ringCues(H, x.item);
      if (c.a % 2) odd++;
      if (c.layered) layered++;
      signed += (c.lk !== 0) === x.item.key ? 1 : 0;
      for (const [k, v] of Object.entries(c.scores)) put(k, v);
    }
    t.eq(layered, 0, 'ring: no item has the rope wholly on top of the ring or under it');
    t.eq(odd, 0, 'ring: no item has an odd rope-over-ring count (odd ⇒ caught is sound)');
    const res = [];
    for (const [k, v] of Object.entries(cues)) {
      const acc = bestThreshold(v, keys);
      t.ok(acc <= 0.6, `ring: "${k}" decides ≤ 60 % (${pct(acc)})`);
      res.push(`${k} ${pct(acc)}`);
      let worst = [0, ''];
      for (const dim of ['rope', 'spacing']) {
        const lv = {};
        xs.forEach((x, i) => { const l = x.params[dim]; (lv[l] = lv[l] || { s: [], y: [] }).s.push(v[i]); lv[l].y.push(keys[i]); });
        for (const [l, g] of Object.entries(lv)) { const a2 = bestThreshold(g.s, g.y); if (a2 > worst[0]) worst = [a2, `${dim} ${l} (${g.s.length} items)`]; }
      }
      t.ok(worst[0] <= 0.6, `ring: "${k}" ≤ 60 % at every rope rung and spacing level (worst ${worst[1]} ${pct(worst[0])})`);
    }
    lines.push('ring: ' + res.join(', ') + `, signed count (a strategy, reported) ${pct(signed / xs.length)}`);
  }
  // v1.3 rings (R3 §3.2): per ring, the cheap cues (position, size, shape, crossing counts, over-under changes) each
  // pick the key ≤ chance + 10 (1/3 + 0.10), overall and on every rope rung and spacing level, as most, least, odd one
  // out and most like the others; the analytic routes are reported: the signed count round each ring (its writhe,
  // which is twice the sum of its linking numbers), and the visible slide-off (a move between two rings, which only a
  // pair that comes apart can show; proposed DECISIONS line in docs/dev/progress/P3-K.md)
  if (pools.rings) {
    const xs = pools.rings.items, n = xs.length, acc = {}, add = (k, v) => { acc[k] = (acc[k] || 0) + v; };
    const lvl = {}, addL = (k, key, v) => { const q = (lvl[k] = lvl[k] || {}); q[key] = q[key] || { n: 0, hit: 0 }; q[key].n++; q[key].hit += v; };
    let slide = 0, signed = 0, visible = 0;
    for (const x of xs) {
      const it = x.item, c = ringsCues(H, it);
      for (const [name, v] of Object.entries(c.scores)) {
        const cnt = (y) => v.filter((z) => Math.abs(z - y) < 1e-9).length;
        const rules = { most: pickBest(v, it.key), least: pickBest(v.map((y) => -y), it.key), 'odd one out': pickBest(v.map((y) => -cnt(y)), it.key), 'most like the others': pickBest(v.map((y) => cnt(y)), it.key) };
        for (const [r, h] of Object.entries(rules)) {
          add(`${name}: ${r}`, h);
          addL(`${name}: ${r}`, 'rope ' + x.params.rope, h); addL(`${name}: ${r}`, 'spacing ' + x.params.spacing, h);
        }
      }
      slide += c.slides.some((q) => q > 0) ? pickBest(c.slides, it.key) : 1 / 3;
      if (c.slides.some((q) => q > 0)) visible++;
      signed += pickBest(c.writhe.map((w) => -c.writhe.filter((z) => z === w).length), it.key);
    }
    const bound = 1 / 3 + 0.10;
    const worst = Object.entries(acc).map(([k, v]) => [k, v / n]).sort((a, b) => b[1] - a[1]);
    for (const [k, v] of worst) {
      t.ok(v <= bound, `rings: "${k}" ≤ 43.3 % (${pct(v)})`);
      const per = Object.entries(lvl[k]).filter(([, q]) => q.n >= 200).map(([lv, q]) => [lv, q.hit / q.n, q.n]).sort((a, b) => b[1] - a[1]);
      if (per.length) t.ok(per[0][1] <= bound + 2 * Math.sqrt(bound * (1 - bound) / per[0][2]), `rings: "${k}" within chance + 10 on every rope rung and spacing level (worst ${per[0][0]} ${pct(per[0][1])} of ${per[0][2]}; two standard errors allowed, as tests/node/shortcut-levels.test.mjs does)`);
    }
    lines.push(`rings: worst ${worst.slice(0, 4).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}; reported: a visible slide-off in ${pct(visible / n)} of items (its pair's third ring ${pct(slide / n)}), the signed count round each ring, odd one out ${pct(signed / n)}`);
  }
  if (REPORT) lines.forEach((l) => console.log('       knots ' + l));
}
// The cheap cues of a three-ring item, per ring (v1.3): position, size, shape, crossings and over-under changes; and
// the routes reported, not bounded: each ring's signed count (writhe) and the visible slide-offs of the other two.
function ringsCues(H, it) {
  const dg = H.diagramOf(H.curvesOf(it), it.over), S = dg.S;
  const cen = S.map((q) => { let x = 0, y = 0; for (let i = 0; i < q.m; i++) { x += q.x[i]; y += q.y[i]; } return [x / q.m, y / q.m]; });
  const len = S.map((q) => { let l = 0; for (let i = 0; i < q.m; i++) { const j = (i + 1) % q.m; l += Math.hypot(q.x[j] - q.x[i], q.y[j] - q.y[i]); } return l; });
  const area = H.ringAreas(it.loops);
  const rect = it.loops.map((pts) => { const X = pts.map((q) => q[0]), Y = pts.map((q) => q[1]); const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); return pts.every((q) => q[0] === x0 || q[0] === x1 || q[1] === y0 || q[1] === y1) ? 1 : 0; });
  const ax = Math.max(...cen.map((c) => c[0])) - Math.min(...cen.map((c) => c[0])) >= Math.max(...cen.map((c) => c[1])) - Math.min(...cen.map((c) => c[1])) ? 0 : 1;
  const sorted = cen.map((c) => c[ax]).sort((a, b) => a - b);
  const cross = [0, 0, 0], ontop = [0, 0, 0], writhe = [0, 0, 0];
  dg.X.forEach((x, c) => {
    const i = x.a[0], j = x.b[0], sg = dg.D.oin[c] === 3 ? 1 : -1;
    cross[i]++; cross[j]++; ontop[it.over[c] ? i : j]++; writhe[i] += sg; writhe[j] += sg;
  });
  const f = H.ringsFacts(dg, it.over);
  return {
    scores: {
      'distance from the centre': cen.map((c) => Math.hypot(c[0] - 160, c[1] - 160)), 'drawn between the other two': cen.map((c) => (Math.abs(c[ax] - sorted[1]) < 1e-9 ? 1 : 0)),
      area, length: len, 'a rectangle': rect, crossings: cross, 'crossings on top': ontop, 'over-under changes round it': f.alts,
    },
    writhe: writhe.map(Math.abs), slides: f.slide,
  };
}
// The cheap counts of a ring item (v1.3): those of a link (linkSig) and the rope's own.
function ringCues(H, it) {
  const dg = H.diagramOf(H.curvesOf(it), it.over), fc = H.linkFacts(dg), sg = H.linkSig(fc, it.over), parts = sg.key.split('|');
  const alts = parts[1].split(',').map(Number), inter = fc.inter.filter(Boolean).length, ps = plateStats(H, { pts: it.pts });
  const xr = it.ring.map((q) => q[0]), yr = it.ring.map((q) => q[1]);
  const first = dg.comps[0].find((p) => fc.inter[p.c]);
  // the rope's own crossings, each at its first meeting along the rope: all over or all under is "descending"
  const selfFirst = dg.comps[0].filter((p) => !fc.inter[p.c] && p.first), own = { mono: selfFirst.length > 0 && (selfFirst.every((p) => p.over) || selfFirst.every((p) => !p.over)) };
  return {
    a: sg.a, layered: sg.a === 0 || sg.a === inter, lk: H.linking(dg.D),
    scores: {
      'alternations along the rope': alts[0], 'alternations round the ring': alts[1], '|writhe|': Math.abs(+parts[2]), 'visible slides': +parts[3],
      'rope length on the plate': ps.len, 'ring size': (Math.max(...xr) - Math.min(...xr)) * (Math.max(...yr) - Math.min(...yr)),
      'rope over the ring at the first meeting': first && first.over ? 1 : 0, 'the rope\'s own crossings descend from an end': own.mono ? 1 : 0,
    },
  };
}

/* ---------- show me: the simplifier replayed on the drawn rope ---------- */

function replays(t, H, pools) {
  t.section('knots: show me');
  const lines = [];
  // About 1 000 items per variant, every step: the frame each step ends on has the item's Jones
  // polynomial (and, for links, its linking number), so no step changes the knot or link; three
  // frames inside each move have no strand level with another and keep the determinant (knots) or
  // the linking number (links); the first frame is the item; a knot (a linked pair, the tied rope)
  // is still one at the end, and "apart" ends really come apart. The frames sit at k = 0.2731,
  // 0.5137 and 0.7713: a strand that slides across a parallel one lies exactly along it for one
  // instant (k = ½ when it starts and ends as far on either side), where the drawing has no
  // well-defined crossings; that instant is a projection, not a pass-through, so it is not sampled.
  for (const variant of ['pull', 'untie', 'tie', 'link', 'ring'].filter((v) => pools[v])) {
    const items = pools[variant].items, every = Math.max(1, Math.floor(items.length / 1000));
    const link = variant === 'link' || variant === 'ring'; // v1.3: a rope through a ring replays as a link
    const sig = (D) => H.tText(H.jones(D)) + (link ? ' lk ' + H.linking(D) : '');
    let n = 0, reached = 0, finished = 0, steps = 0, badStep = 0, badFrame = 0, firstFrame = 0, wrongEnd = 0, r3 = 0, under = 0, first = null;
    for (let i = 0; i < items.length; i += every) {
      const x = items[i], it = x.item, cv = H.curvesOf(it);
      let over = it.over, apart;
      if (variant === 'pull' || link) apart = !it.key;
      else { over = it.over.slice(); over[it.tags[it.key]] = !over[it.tags[it.key]]; apart = variant === 'untie'; }
      const R = H.replay(cv, over, { split: link && apart });
      n++;
      const want = sig(H.diagramOf(cv, over).D);
      if (sig(H.polyCrossings(R.steps.length ? R.steps[0].before : R.polys).D) !== want) { firstFrame++; first = first || `${variant} seed ${x.seed}: first frame`; }
      R.steps.forEach((st, k) => {
        steps++;
        if (st.t === 'R3') { r3++; if (st.under) under++; }
        if (sig(H.polyCrossings(st.after).D) !== want) { badStep++; first = first || `${variant} seed ${x.seed}: step ${k} (${st.t})`; }
        const D0 = H.polyCrossings(st.before).D, det0 = link ? 0 : H.determinant(D0), lk0 = link ? H.linking(D0) : 0;
        for (const q of [0.2731, 0.5137, 0.7713]) {
          let D = null;
          try { D = H.polyCrossings(H.morph(st, q)).D; } catch (e) { D = null; }
          if (!D || (link ? H.linking(D) !== lk0 : H.determinant(D) !== det0)) { badFrame++; first = first || `${variant} seed ${x.seed}: step ${k} (${st.t}) at k = ${q}`; }
        }
      });
      if (!R.broken) finished++;
      if (apart) { if (R.reached) reached++; }
      else {
        reached++;
        const still = link ? (H.linkKind(R.end.D) || {}).kind === 'L' || H.linking(R.end.D) !== 0 : R.end.D.live > 0 && H.classify(R.end.D).knot === true;
        if (!still) { wrongEnd++; first = first || `${variant} seed ${x.seed}: end`; }
      }
    }
    t.ok(n >= Math.min(900, Math.floor(PER_VARIANT / every)), `${variant}: ${n} show-me replays checked step by step`);
    t.eq(firstFrame, 0, `${variant}: show me starts on the item itself` + (first && firstFrame ? ` (${first})` : ''));
    t.eq(badStep, 0, `${variant}: no step of show me changes the knot or link (${steps} steps, Jones${link ? ' and linking number' : ''})` + (first && badStep ? ` (${first})` : ''));
    t.eq(badFrame, 0, `${variant}: no frame inside a move passes a strand through another (${3 * steps} frames)` + (first && badFrame ? ` (${first})` : ''));
    t.eq(wrongEnd, 0, `${variant}: show me never ends a knot (or linked loops) as something else` + (first && wrongEnd ? ` (${first})` : ''));
    t.ok(reached / n >= 0.85, `${variant}: show me plays to the end for most items (${reached} of ${n})`);
    lines.push(`${variant} ${reached}/${n} reach the end (${finished} without a stop), ${(steps / Math.max(1, n)).toFixed(1)} moves each, slide-overs ${r3} (${under} under)`);
  }
  // v1.3 rings: show me cuts the key ring and replays the two left (lib.ringsCut, lib.replay with split): every step
  // keeps that pair's Jones polynomial and linking number, no frame passes a strand through another, and the pair comes
  // apart for most items; cutting either other ring leaves a pair whose linking number is not 0 (they hold)
  if (pools.rings) {
    const items = pools.rings.items, every = Math.max(1, Math.floor(items.length / 1000));
    const sig = (D) => H.tText(H.jones(D)) + ' lk ' + H.linking(D);
    let n = 0, reached = 0, steps = 0, badStep = 0, badFrame = 0, firstFrame = 0, holds = 0, holdsBad = 0, first = null;
    for (let i = 0; i < items.length; i += every) {
      const x = items[i], it = x.item, cut = H.ringsCut(it, it.key);
      n++;
      if (!cut) { firstFrame++; first = first || `rings seed ${x.seed}: no cut`; continue; }
      const R = H.replay(cut.curves, cut.over, { split: true }), want = sig(H.diagramOf(cut.curves, cut.over).D);
      if (sig(H.polyCrossings(R.steps.length ? R.steps[0].before : R.polys).D) !== want) { firstFrame++; first = first || `rings seed ${x.seed}: first frame`; }
      R.steps.forEach((st, k) => {
        steps++;
        if (sig(H.polyCrossings(st.after).D) !== want) { badStep++; first = first || `rings seed ${x.seed}: step ${k}`; }
        const lk0 = H.linking(H.polyCrossings(st.before).D);
        for (const q of [0.2731, 0.5137, 0.7713]) {
          let D = null;
          try { D = H.polyCrossings(H.morph(st, q)).D; } catch (e) { D = null; }
          if (!D || H.linking(D) !== lk0) { badFrame++; first = first || `rings seed ${x.seed}: step ${k} at ${q}`; }
        }
      });
      if (R.reached) reached++;
      for (const k of [0, 1, 2].filter((r) => r !== it.key)) {
        const c2 = H.ringsCut(it, k), d2 = c2 && H.diagramOf(c2.curves, c2.over);
        holds++;
        if (!d2 || typeof d2 === 'string' || H.linking(d2.D) === 0) holdsBad++;
      }
    }
    t.ok(n >= Math.min(900, Math.floor(PER_VARIANT / every)), `rings: ${n} show-me replays checked step by step`);
    t.eq(firstFrame, 0, 'rings: show me starts on the two rings left by the cut' + (first && firstFrame ? ` (${first})` : ''));
    t.eq(badStep, 0, `rings: no step of show me changes the pair (${steps} steps, Jones and linking number)` + (first && badStep ? ` (${first})` : ''));
    t.eq(badFrame, 0, `rings: no frame inside a move passes a strand through another (${3 * steps} frames)` + (first && badFrame ? ` (${first})` : ''));
    t.eq(holdsBad, 0, `rings: cutting either other ring leaves a pair that winds round each other (linking number ≠ 0; ${holds} cuts)`);
    t.ok(reached / n >= 0.85, `rings: show me plays to the end for most items (${reached} of ${n})`);
    lines.push(`rings ${reached}/${n} come apart, ${(steps / Math.max(1, n)).toFixed(1)} moves each`);
  }
  if (REPORT) console.log('       knots show me: ' + lines.join('; '));
}

/* ---------- v1.3 mirror (experimental; R3 §3.5): pictures, proofs, show me and cheap cues ---------- */

const PAIRS4 = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
// A picture's outline, ignoring over and under: the farthest drawn point from its centre in each of 72 directions.
function outline(P) {
  const n = P.x.length, cx = P.x.reduce((a, b) => a + b, 0) / n, cy = P.y.reduce((a, b) => a + b, 0) / n, r = new Array(72).fill(0);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) { // the segment's points, so no direction is left empty
      const j = (i + 1) % n, x = P.x[i] + (P.x[j] - P.x[i]) * k / 4 - cx, y = P.y[i] + (P.y[j] - P.y[i]) * k / 4 - cy;
      const b = Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 72) % 72;
      r[b] = Math.max(r[b], Math.hypot(x, y));
    }
  }
  return r;
}
// The distance between two outlines under the best turn (and, with mirror, the best turn of either's mirror image).
function outlineDist(a, b, mirror) {
  let best = Infinity;
  const cands = mirror ? [b, b.map((_, i) => b[(72 - i) % 72])] : [b];
  for (const c of cands) for (let s = 0; s < 72; s++) { let d = 0; for (let i = 0; i < 72; i++) { const e = a[i] - c[(i + s) % 72]; d += e * e; } best = Math.min(best, d); }
  return best;
}
// The pair a rule picks: the two lowest scores (ties broken towards the lower letters).
function lowPair(sc) { const o = [0, 1, 2, 3].sort((i, j) => sc[i] - sc[j] || i - j); return [o[0], o[1]].sort((a, b) => a - b); }
const samePair = (a, b) => a[0] === b[0] && a[1] === b[1];

function mirrorChecks(t, PX, def, H, xs) {
  t.section('knots: mirror pictures, proofs and cues');
  // the pictures: the trefoil (q 3) or the cinquefoil (q 5), in either handedness, as the published Jones values say;
  // the reference and the key's pictures one handedness, the others the other (the proof's bookkeeping)
  const V31 = PDS['3_1'].V, V51 = PDS['5_1'].V;
  let types = 0, roles = 0, hand = 0, fine = 0, morph = 0, nF = 0, nM = 0, firstBad = null;
  for (let i = 0; i < xs.length; i++) {
    const it = xs[i].item, d0 = H.mirrorDiagram(it.q, it.ref), V = tMap(H.jones(d0.D)), want = it.q === 3 ? V31 : V51;
    if (sameMap(V, want) || sameMap(V, mirrorMap(want))) types++; else firstBad = firstBad || `seed ${xs[i].seed}: V ${JSON.stringify(V)}`;
    if (it.options.every((o, k) => (it.key.indexOf(k) >= 0) === (o.flip === it.ref.flip))) roles++;
    hand += it.ref.flip;
    if (i % 5 === 0) { // the drawing (the same curve at three times the points) is the checked picture
      for (const pic of [it.ref, ...it.options]) {
        nF++;
        const a = H.mirrorDiagram(it.q, pic), P = H.mirrorPoly(it.q, pic, true), L = H.tubeLegible([P]);
        if (typeof L !== 'string' && L.crossings === a.n && H.peq(H.jones(L.D), H.jones(a.D))) fine++; else firstBad = firstBad || `seed ${xs[i].seed}: the drawing differs (${typeof L === 'string' ? L : L.crossings + ' crossings'})`;
      }
      // show me starts on the reference and ends on each of the key's pictures
      for (const k of it.key) {
        nM++;
        const A = H.mirrorMorph(it.q, it.ref, it.options[k], 0), B = H.mirrorMorph(it.q, it.ref, it.options[k], 1);
        const A0 = H.mirrorPoly(it.q, it.ref, true), B0 = H.mirrorPoly(it.q, it.options[k], true);
        const dmax = (P, Q) => Math.max(...P.x.map((x, j) => Math.hypot(x - Q.x[j], P.y[j] - Q.y[j], P.z[j] - Q.z[j])));
        if (dmax(A, A0) < 0.01 && dmax(B, B0) < 0.01) morph++;
      }
    }
  }
  const n = xs.length;
  t.eq(types, n, `every reference is the trefoil or the cinquefoil, as published (Rolfsen table: Jones values)` + (types < n ? ` (${firstBad})` : ''));
  t.eq(roles, n, 'the key\'s two pictures have the reference\'s handedness and the other two the other');
  t.ok(Math.abs(hand / n - 0.5) < Math.max(0.02, 4 * Math.sqrt(0.25 / n)), `either handedness as often (${pct(hand / n)} mirrored)`);
  t.eq(fine, nF, `every picture is drawn as checked: the finer drawing has its crossings and Jones polynomial (${nF} pictures)` + (fine < nF ? ` (${firstBad})` : ''));
  t.eq(morph, nM, `show me starts on the reference and ends on each picture of the key (${nM})`);
  // cheap cues (rule 5): the outline (over and under ignored) cannot tell a knot from its mirror image here: each
  // picks the key's pair ≤ chance + 10 (1/6 + 0.10), overall and on every rope rung and spacing level; the analytic
  // route (the writhe's sign, read crossing by crossing, R2 §7.4) is reported
  const acc = {}, lvl = {}, add = (k, h, x) => {
    acc[k] = (acc[k] || 0) + h;
    for (const key of ['rope ' + x.params.rope, 'spacing ' + x.params.spacing]) { const q = ((lvl[k] = lvl[k] || {})[key] = lvl[k][key] || { n: 0, hit: 0 }); q.n++; q.hit += h; }
  };
  let writhe = 0;
  for (const x of xs) {
    const it = x.item, pics = it.options.map((o) => H.mirrorPoly(it.q, o)), ref = outline(H.mirrorPoly(it.q, it.ref)), outs = pics.map(outline);
    add('outline nearest the reference (turned)', samePair(lowPair(outs.map((o) => outlineDist(ref, o, false))), it.key) ? 1 : 0, x);
    add('outline nearest the reference (turned or mirrored)', samePair(lowPair(outs.map((o) => outlineDist(ref, o, true))), it.key) ? 1 : 0, x);
    add('outline farthest from the reference (turned)', samePair(lowPair(outs.map((o) => -outlineDist(ref, o, false))), it.key) ? 1 : 0, x);
    // stem-blind: the two pictures most alike, and the two least alike
    const pd = PAIRS4.map(([a, b]) => outlineDist(outs[a], outs[b], false));
    add('the two most alike pictures (turned)', samePair(PAIRS4[pd.indexOf(Math.min(...pd))], it.key) ? 1 : 0, x);
    add('the two least alike pictures (turned)', samePair(PAIRS4[pd.indexOf(Math.max(...pd))], it.key) ? 1 : 0, x);
    const wr = (pic) => Math.sign(H.writhe(H.mirrorDiagram(it.q, pic).D)), w0 = wr(it.ref);
    if (samePair(lowPair(it.options.map((o) => (wr(o) === w0 ? 0 : 1))), it.key)) writhe++;
  }
  const bound = 1 / 6 + 0.10, lines = [];
  for (const [k, v] of Object.entries(acc).sort((a, b) => b[1] - a[1])) {
    t.ok(v / n <= bound, `mirror: "${k}" picks the pair ≤ 26.7 % (${pct(v / n)})`);
    const per = Object.entries(lvl[k]).filter(([, q]) => q.n >= 200).map(([lv, q]) => [lv, q.hit / q.n, q.n]).sort((a, b) => b[1] - a[1]);
    if (per.length) t.ok(per[0][1] <= bound + 2 * Math.sqrt(bound * (1 - bound) / per[0][2]), `mirror: "${k}" within chance + 10 on every rope rung and spacing level (worst ${per[0][0]} ${pct(per[0][1])} of ${per[0][2]}; two standard errors allowed)`);
    lines.push(`${k} ${pct(v / n)}`);
  }
  if (REPORT) console.log(`       knots mirror: ${lines.join(', ')}; reported: the writhe's sign as the reference's ${pct(writhe / n)}`);
}

/* ---------- learn data (js/ex/knots/learn.js) ---------- */

function testLearn(t, PX, def, H) {
  t.section('knots: learn');
  const L = PX.ex.learn('knots');
  t.ok(L && typeof L === 'object', 'learn data is registered');
  if (!L) return;
  t.ok(typeof L.goal === 'string' && L.goal.length > 10 && L.goal.length <= 120, 'a one-line goal');
  t.ok(def.variants.every((v) => typeof (L.goals || {})[v] === 'string' && L.goals[v].length <= 120), 'a one-line goal per variant');
  t.ok(Array.isArray(L.parts) && L.parts.length >= 3 && L.parts.every((p) => p.id && p.label && p.text && (!p.variant || def.variants.includes(p.variant))), 'labelled parts');
  const valid = (p) => PX.ex.validParams(def, p) === true;
  t.ok(Array.isArray(L.demo) && L.demo.length >= 2 && L.demo.every((d) => valid(d.params) && Number.isInteger(d.seed)), 'demo items with valid params');
  const kindOf = (it) => it.fallback ? 'fallback' : it.variant === 'pull' ? (it.key ? 'knot' : 'no-knot') : it.variant === 'link' ? (it.key ? 'linked' : 'apart')
    : it.variant === 'ring' ? (it.key ? 'caught' : 'free') : it.variant;  // rings: 'rings'
  for (const d of L.demo) {
    const it = def.generate(PX.rng(d.seed), d.params);
    t.eq(kindOf(it), d.kind, `demo seed ${d.seed} gives a ${d.kind} item`);
    if (it.variant === 'mirror') { // v1.3: its show me turns the knot into each of the key's pictures (mirrorChecks)
      t.ok(!it.fallback && def.validate(it) === true && it.q === 3 && it.turns === 'flat', `demo seed ${d.seed}: a valid trefoil item turned on the page only`);
      continue;
    }
    let over = it.over;
    if (it.tags) { over = it.over.slice(); over[it.tags[it.key]] = !over[it.tags[it.key]]; }
    const apart = it.variant === 'tie' ? false : it.variant === 'untie' ? true : !it.key;
    const cut = it.variant === 'rings' ? H.ringsCut(it, it.key) : null;   // v1.3: three rings replay the pair left by the cut
    const R = cut ? H.replay(cut.curves, cut.over, { split: true }) : H.replay(H.curvesOf(it), over, { split: (it.variant === 'link' || it.variant === 'ring') && apart });
    t.ok(R && !R.broken && (!(apart || cut) || R.reached), `demo seed ${d.seed}: show me plays to the end`);
  }
  t.ok(def.variants.every((v) => L.demo.some((d) => d.params.variant === v)), 'a demo for every variant');
  // The Watch demo of pull (the first pull demo) is a knot with a minimal pair: one crossing,
  // switched, lets the same outline fall open, and that show me reaches the end (view.js demo).
  {
    const d = L.demo.find((x) => x.params.variant === 'pull'), it = def.generate(PX.rng(d.seed), d.params);
    const dg = H.diagramOf(H.curvesOf(it), it.over);
    let pair = -1;
    for (let c = 0; c < dg.X.length && pair < 0; c++) {
      const o2 = it.over.slice();
      o2[c] = !o2[c];
      const cl = H.classify(H.switched(dg.D, c)), R = H.replay(H.curvesOf(it), o2, {});
      if (cl && !cl.knot && R && R.reached) pair = c;
    }
    t.ok(d.kind === 'knot' && pair >= 0, `the pull Watch demo is a knot with a minimal pair (crossing ${pair})`);
  }
  // entries may be { params, seed } (v1.2), with forVariant (v1.3: that form's own Try, js/ui/play.js practiceFor)
  const entries = (L.practice || []).map((e) => (e && e.params ? e : { params: e })), forms = {};
  entries.forEach((e) => { const k = typeof e.forVariant === 'string' ? e.forVariant : ''; (forms[k] = forms[k] || []).push(e); });
  const pp = (forms[''] || []).map((e) => e.params);
  t.ok(Array.isArray(L.practice) && Object.values(forms).every((f) => f.length >= 3 && f.length <= 5) && entries.every((e) => valid(e.params)), `3–5 practice params per form (${Object.entries(forms).map(([k, f]) => (k || 'every form') + ' ' + f.length).join(', ')})`);
  t.ok(Object.entries(forms).every(([k, f]) => f.every((e, i) => (!k || e.params.variant === k) && (i === 0 || def.difficulty(e.params) >= def.difficulty(f[i - 1].params) - 1e-9))), 'practice items easiest first, a form\'s own Try of that form');
  t.ok(Object.keys(forms).every((k) => !k || L.demo.some((d) => d.params.variant === k)), 'a form with a Try of its own has a Watch of its own (learn.demo)');
  // v1.3 (fresh-player run g11): the pinned Try items are short next steps: Try 2 falls open in at most four moves, Try 3
  // (marked crossings) falls open in at most four once its key is switched; ring's Try 1 comes free in at most three
  // moves and its Try 2 stays caught after one, neither the Watch's own item
  {
    const at = (e) => (Number.isInteger(e.seed) ? def.generate(PX.rng(e.seed), e.params) : null);
    const t2 = at(forms[''][1]), t3 = at(forms[''][2]), R2 = t2 && H.replay(H.curvesOf(t2), t2.over, {});
    t.ok(!!t2 && !t2.fallback && t2.key === false && R2 && R2.reached && R2.steps.length <= 4, `Try 2 (seed ${forms[''][1].seed}) falls open in ${R2 && R2.steps.length} moves`);
    let R3 = null;
    if (t3) { const o3 = t3.over.slice(); o3[t3.tags[t3.key]] = !o3[t3.tags[t3.key]]; R3 = H.replay(H.curvesOf(t3), o3, {}); }
    t.ok(!!t3 && !t3.fallback && t3.variant === 'untie' && R3 && R3.reached && R3.steps.length <= 4, `Try 3 (seed ${forms[''][2].seed}) falls open in ${R3 && R3.steps.length} moves once ${'ABCD'[t3 && t3.key]} is switched`);
    const rd = L.demo.find((x) => x.params.variant === 'ring'), r1 = at(forms.ring[0]), r2 = at(forms.ring[1]);
    const Q1 = r1 && H.replay(H.curvesOf(r1), r1.over, { split: true }), Q2 = r2 && H.replay(H.curvesOf(r2), r2.over, {});
    t.ok(!!r1 && !r1.fallback && r1.key === false && Q1 && Q1.reached && Q1.steps.length <= 3 && forms.ring[0].seed !== rd.seed, `ring's Try 1 (seed ${forms.ring[0].seed}) comes free in ${Q1 && Q1.steps.length} moves`);
    t.ok(!!r2 && !r2.fallback && r2.key === true && Q2 && Q2.steps.length === 1 && forms.ring[1].seed !== rd.seed, `ring's Try 2 (seed ${forms.ring[1].seed}) stays caught after ${Q2 && Q2.steps.length} move`);
  }
  // v1.2 (W3-exfix, fresh-player test g3): Try 1 is no harder than the Watch demo: the same level, no more show-me
  // moves, a rope no longer and no more spread out on the plate
  {
    const d = L.demo.find((x) => x.params.variant === 'pull'), e = forms[''][0];
    const shape = (it) => {
      const R = H.replay(H.curvesOf(it), it.over, {}), dg = H.diagramOf(H.curvesOf(it), it.over), P0 = H.PLATE, pts = it.pts;
      let len = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const inP = (q) => q[0] >= 0 && q[0] <= P0 && q[1] >= 0 && q[1] <= P0;
      for (let i = 1; i < pts.length; i++) if (inP(pts[i]) && inP(pts[i - 1])) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      dg.X.forEach((c) => { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); });
      return { moves: R ? R.steps.length : 99, len, spread: Math.max(x1 - x0, y1 - y0), n: it.n, key: it.key };
    };
    const dI = def.generate(PX.rng(d.seed), d.params), tI = e && e.params && Number.isInteger(e.seed) ? def.generate(PX.rng(e.seed), e.params) : null;
    const a = shape(dI), b2 = tI ? shape(tI) : null;
    t.ok(!!b2 && !tI.fallback && def.validate(tI) === true && def.difficulty(e.params) <= def.difficulty(d.params) + 1e-9 && b2.moves <= a.moves && b2.len <= a.len * 1.05 && b2.spread <= a.spread + 1 && e.seed !== d.seed,
      `Try 1 (seed ${e && e.seed}) is no harder than the demo (seed ${d.seed}): moves ${b2 && b2.moves} vs ${a.moves}, rope ${b2 && Math.round(b2.len)} vs ${Math.round(a.len)}, spread ${b2 && Math.round(b2.spread)} vs ${Math.round(a.spread)}`);
  }
  t.ok(Array.isArray(L.tips) && L.tips.length >= 3, 'just-in-time tips');
  for (const tip of L.tips || []) {
    const tr = tip.when || {};
    const dimOk = !tr.dim || def.dims.some((d) => d.key === tr.dim && (tr.levels || []).length && tr.levels.every((l) => l >= 0 && l < d.levels.length));
    const varOk = !tr.variant || [].concat(tr.variant).every((v) => def.variants.includes(v));
    t.ok(tip.id && tip.text && (tr.dim || tr.variant) && dimOk && varOk, `tip ${tip.id} has a valid trigger`);
  }
  // The tip a Try item shows is the first whose trigger fits (js/ui/play.js tipFor): every practice
  // item gets its own format's tip, so the first marked-crossing item explains the marks.
  const firstTip = (p) => (L.tips || []).find((tip) => {
    const w = tip.when || {};
    const okV = !w.variant || [].concat(w.variant).includes(p.variant), okD = !w.dim || (w.levels || []).includes(p[w.dim]);
    return (w.variant || w.dim) && okV && okD;
  });
  const allP = entries.map((e) => e.params);
  t.ok(allP.every((p) => (firstTip(p) || {}).id === (p.variant === 'pull' ? 'slide-off' : p.variant)), `each Try item's tip fits its format (${allP.map((p) => (firstTip(p) || {}).id).join(', ')})`);
  t.ok(/letter/.test((L.tips.find((x) => x.id === 'untie') || {}).text || ''), 'the untie tip says what the letters are');
  t.eq((L.strategies || []).map((s) => s.id), ['imagery', 'analytic', 'switch'], 'strategy cards: imagery, analytic, when to switch');
  t.ok(L.strategies.every((s) => s.title && s.text && Array.isArray(s.steps) && s.steps.length >= 2 && s.when), 'every card has a title, a text, steps and when to use it');
  const caps = ['gap', 'pair', 'copyNone', 'backToRope', 'marks', 'labelYours', 'labelCopy', 'curl', 'slide', 'slideUnder', 'over', 'under', 'none', 'knot', 'knotCore', 'brokenRope', 'brokenLoops', 'switchKey', 'unties', 'ties', 'stays', 'apart', 'linked', 'linkedZero', 'moves',
    'ringIntro', 'ringFree', 'ringCaught', 'ringCaughtZero', 'brokenRing', // v1.3 ring
    'ringsIntro', 'ringsCut', 'ringsApart', 'brokenRings', 'ringsHold', 'ringsHoldZero', // v1.3 rings
    'pullCopy', 'pullKnot']; // v1.3 the Watch's pull-tight clips
  t.ok(caps.every((k) => typeof (L.captions || {})[k] === 'string' && L.captions[k].length > 5), 'every caption the view plays is there');
  t.ok(typeof L.bridge === 'string' && /not been shown/.test(L.bridge), 'a "where it is used" text with its limitation line');
  const allText = JSON.stringify(L).toLowerCase();
  t.ok(!/\biq\b|smarter|intelligence|brain age|mastered/.test(allText), 'no IQ, intelligence or "mastered" claims (CLAUDE.md rules 2 and 12)');
}

/* v1.2 wave 2 (W2-progress): per-item shortcut scores for tests/node/shortcut-levels.test.mjs (the solvers of
   shortcuts() above, restated per item: pull and link counts as threshold cues fitted per cell there, untie
   and tie as the option each rule picks, ties shared) */
export function shortcutScores(PX, def, it, params) {
  const H = def.lib, p = params || it.params || {}, chance = def.chance(p), out = {};
  const dg = H.diagramOf(H.curvesOf(it), it.over);
  if (p.variant === 'pull') {
    const f = H.ropeFeatures(dg), ps = plateStats(H, it), label = !!it.key;
    Object.assign(f, { altFrac: f.alt / Math.max(1, 2 * f.n - 1), aw: Math.abs(f.writhe), r12: f.r1 + f.r2, len: ps.len, aspect: ps.aspect });
    const feats = { crossings: 'n', alternations: 'alt', 'alternations (closed)': 'altClosed', 'alternation share': 'altFrac', '|writhe|': 'aw', writhe: 'writhe', curls: 'r1', 'loops on top': 'r2', 'curls + loops': 'r12', bigons: 'bigons', 'slide-over triangles': 'r3', 'rope length': 'len', aspect: 'aspect' };
    for (const [name, k] of Object.entries(feats)) out['pull: ' + name] = { score: f[k], label, chance };
    out['pull: descending from an end ⇒ no knot'] = { hit: f.mono === !it.key ? 1 : 0, chance };
    out['pull: descending ⇒ no knot, else a guess'] = { hit: f.mono ? (it.key ? 0 : 1) : 0.5, chance };
    return out;
  }
  if (p.variant === 'untie' || p.variant === 'tie') {
    const fc = H.shadowFacts(dg), fs = it.tags.map((c) => H.switchFeatures(dg, fc, it.over, c));
    const vis = it.tags.map((c) => { const o = it.over.slice(); o[c] = !o[c]; const f = H.ropeFeatures(H.withOver(dg, o)); return f.r1 + f.r2; });
    const dc = it.tags.map((c) => Math.hypot(dg.X[c].x - 160, dg.X[c].y - 160)), ol = overStrands(dg), oa = it.tags.map((c) => ol[c]);
    const feats = {
      'switch makes a loop slide off': fs.map((f) => f[0]), 'twist region': fs.map((f) => f[1]),
      'change in alternations': fs.map((f) => f[2]), 'change in alternations (closed)': fs.map((f) => f[3]),
      'visible moves after the switch': vis, 'distance from the centre': dc,
      handedness: it.tags.map((c) => (dg.D.oin[c] === 3 ? 1 : -1)), 'crossing angle': it.tags.map((c) => Math.round(dg.X[c].sin * 100)),
      'strand on top': oa,
    };
    for (const [name, v] of Object.entries(feats)) {
      const n = (x) => v.filter((y) => Math.abs(y - x) < 1e-9).length;
      out['options: ' + name + ': most'] = { hit: pickBest(v, it.key), chance };
      out['options: ' + name + ': least'] = { hit: pickBest(v.map((x) => -x), it.key), chance };
      out['options: ' + name + ': odd one out'] = { hit: pickBest(v.map((x) => -n(x)), it.key), chance };
      out['options: ' + name + ': most like the others'] = { hit: pickBest(v.map((x) => n(x)), it.key), chance };
    }
    return out;
  }
  if (p.variant === 'ring') { // v1.3 (P3-K): the cues the ring block of shortcuts() bounds
    const c = ringCues(H, it), label = !!it.key;
    out['ring: odd rope-over-ring count ⇒ caught'] = { hit: c.a % 2 ? (it.key ? 1 : 0) : 0.5, chance };
    for (const [name, v] of Object.entries(c.scores)) out['ring: ' + name] = { score: v, label, chance };
    return out;
  }
  if (p.variant === 'rings') { // v1.3 (P3-K): the per-ring cues the rings block of shortcuts() bounds
    const c = ringsCues(H, it);
    for (const [name, v] of Object.entries(c.scores)) {
      const n = (x) => v.filter((y) => Math.abs(y - x) < 1e-9).length;
      out['rings: ' + name + ': most'] = { hit: pickBest(v, it.key), chance };
      out['rings: ' + name + ': least'] = { hit: pickBest(v.map((x) => -x), it.key), chance };
      out['rings: ' + name + ': odd one out'] = { hit: pickBest(v.map((x) => -n(x)), it.key), chance };
      out['rings: ' + name + ': most like the others'] = { hit: pickBest(v.map((x) => n(x)), it.key), chance };
    }
    return out;
  }
  if (p.variant !== 'link') return out;
  const fc = H.linkFacts(dg), sg = H.linkSig(fc, it.over), parts = sg.key.split('|'), alts = parts[1].split(',').map(Number), label = !!it.key;
  out['link: odd A-over-B count ⇒ linked'] = { hit: sg.a % 2 ? (it.key ? 1 : 0) : 0.5, chance };
  out['link: alternations round loop A'] = { score: alts[0], label, chance };
  out['link: alternations round loop B'] = { score: alts[1], label, chance };
  out['link: |writhe|'] = { score: Math.abs(+parts[2]), label, chance };
  out['link: visible slides'] = { score: +parts[3], label, chance };
  return out;
}
export const SHORTCUT_EXEMPT = [];
