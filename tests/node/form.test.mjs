/* EX-19 Form (DAT-style format): solids, nets that fold back (closure), symmetry groups, generator, validator, scorer,
   shortcut solvers, timing, learn data. Run through tests/node/run.mjs (filter: form). */
import { performance } from 'node:perf_hooks';
import { checkSessions } from './patviews.test.mjs';
import { MANIFEST } from './run.mjs';

const FILES = [...MANIFEST, 'js/ex/form/gen.js', 'js/ex/form/learn.js'];
const N_ITEMS = +(process.env.PX_TEST_ITEMS || 10080); // 60 per combination (168 in version 3)
const CHANCE = 0.25, LIMIT = CHANCE + 0.10;

export async function run(t) {
  const PX = t.context({ files: FILES }).PX, def = PX.ex.get('form');
  t.section('form: definition');
  t.ok(def, 'form is defined');
  if (!def) return;
  const L = def.lib;
  testDefinition(t, PX, def);
  testModel(t, PX, L);
  const pool = testPool(t, PX, def, L);
  testItems(t, PX, def, L, pool);
  testShortcuts(t, PX, def, L, pool);
  testTampering(t, PX, def, L, pool);
  testFallback(t, PX, def, L);
  testTiming(t, PX, def);
  testLearn(t, PX, def);
  testTutorialRepeat(t, PX, def, 'form');
  testSession(t);
}

const sig = (x) => 1 / (1 + Math.exp(-x));
// A face's shape, turn and flip ignored: corner count, sorted sides, sorted diagonals (own code, not the generator's).
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function shapeOfPts(P) {
  const n = P.length, s = [], d = [];
  for (let i = 0; i < n; i++) { s.push(dist3(P[i], P[(i + 1) % n])); for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) d.push(dist3(P[i], P[j])); }
  return n + ':' + s.sort((x, y) => x - y).map((x) => x.toFixed(2)).join(',') + '/' + d.sort((x, y) => x - y).map((x) => x.toFixed(2)).join(',');
}
const shapeOf = (S, f) => shapeOfPts(S.faces[f].map((v) => S.verts[v]));
const pRight = (theta, b, g = CHANCE) => g + (1 - g - 0.03) * sig(theta - b);
const pk = (p) => `${p.solid}${p.marks}${p.view}${p.foil}`;

function testDefinition(t, PX, def) {
  t.eq([def.id, def.version, def.code, def.abilities, def.role, def.answer, def.nOptions, def.pat],
    ['form', 5, 'EX-19', ['Vz'], 'train', 'choice', 4, true], 'definition fields (a PAT-format exercise; version 3: the test\'s kinds of item; version 4: one camera height per item; version 5: the marking of the solid in other proportions at foil level 0)');
  t.eq(def.dims.map((d) => [d.key, d.levels.length]), [['solid', 4], ['marks', 7], ['view', 3], ['foil', 2]], 'dims');
  t.eq(def.dims[0].levels[3], 'L-, T- and U-prisms', 'a fourth solid level: the non-convex prisms (O51)');
  t.eq(def.dims[3].levels, ['clear', 'close'], 'foils: clear (another kind, a size well off, or the marks) or close (the pattern\'s kind in every option); no level names marks, which the plain kind lacks');
  t.eq(def.starter, { dim: 'marks', levels: 1 }, 'the starter band is the first level of marks');
  t.eq(def.dims[1].levels, ['one shaded (starter)', 'plain', 'shaded faces', 'shaded, apart in the pattern', 'shaded and half', 'two shaded and half', 'shaded and two halves'], 'marks: the starter band, then the test\'s kinds (plain, shaded, shaded apart in the pattern: the net distance; partial shading last)');
  t.eq(def.dims[1].at, [-1.5, -0.9, -0.4, -0.15, 0, 0.6, 1.2], 'marks: the band, plain, shaded and shaded apart in front, the half marks at their 1.1 difficulty (step 0.6)');
  // test-range tags describe format features only (note D1 §6.0)
  t.eq(def.testRange && def.testRange.dims, { solid: ['test', 'test', 'test', 'test'], marks: ['below', 'test', 'test', 'test', 'beyond', 'beyond', 'beyond'], view: ['test', 'test', 'test'], foil: ['test', 'test'] }, 'test range (CONTRACT-v1.2 W3): the band below the test, half marks beyond it (prep sources only), the rest in it');
  t.eq([PX.ex.rangeTag(def, { solid: 0, marks: 0, view: 0, foil: 0 }), PX.ex.rangeTag(def, { solid: 3, marks: 3, view: 2, foil: 1 }), PX.ex.rangeTag(def, { solid: 0, marks: 4, view: 0, foil: 0 }), def.lib.rangeOf({ solid: 2, marks: 1, view: 1, foil: 0 })], ['below', 'test', 'beyond', 'test'], 'an item\'s range, from the registry\'s rule');
  t.ok(Object.values(def.testRange.notes || {}).every((x) => typeof x === 'string' && x.length <= 240 && !/score|predict|harder than|easier than|DAT/i.test(x)), 'range notes describe format features only (no score, forecast or difficulty claim; no mark named)');
  const lo = PX.ex.minDifficulty(def), hi = PX.ex.maxDifficulty(def);
  t.ok(Math.abs(lo + 3.7) < 1e-9, `the floor moves to −3.7 (${lo.toFixed(2)}; note D2 §3.5)`);
  t.ok(hi - lo >= 4 - 1e-9, `difficulty spans at least 4 logits (${(hi - lo).toFixed(2)})`);
  const old0 = PX.ex.difficulty(def, { solid: 0, marks: 4, view: 0, foil: 0 });
  t.ok(Math.abs(old0 + 2.2) < 1e-9 && pRight(0, old0) >= 0.88 && pRight(0, old0) <= 0.93, `a beginner at θ = 0 gets the pre-1.2 floor about 90 % right (${pRight(0, old0).toFixed(3)}), the starter band ${pRight(0, lo).toFixed(3)}`);
}

/* ------------------------------------------------------------------ the model */

// A non-convex solid closed and turned outward, by the test's own count (each directed edge once, its
// reverse once; a positive volume from the divergence theorem).
function closedOwn(S) {
  const e = new Map();
  let vol = 0;
  for (const F of S.faces) {
    for (let i = 0; i < F.length; i++) { const k = F[i] + ':' + F[(i + 1) % F.length]; e.set(k, (e.get(k) || 0) + 1); }
    const P = F.map((v) => S.verts[v]);
    for (let i = 1; i + 1 < P.length; i++) { const [a, b, c] = [P[0], P[i], P[i + 1]]; vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
  }
  for (const [k, c] of e) { const [a, b] = k.split(':'); if (c !== 1 || e.get(b + ':' + a) !== 1) return false; }
  return vol > 0;
}

function testModel(t, PX, L) {
  t.section('form: model');
  const r = PX.rng(31), SYM = { box: [4], tri: [2], trap: [2], pyr: [2], frus: [2, 4], house: [2], tet: [1, 3], wedge: [1, 2], bevel: [1, 2], L: [1, 2], T: [2], U: [2] }; // a square frustum has four; a bevelled box as wide as it is tall two; an L with equal arms two
  const ALL = ['box', 'tri', 'trap', 'wedge', 'pyr', 'tet', 'frus', 'house', 'bevel', 'L', 'T', 'U']; // every kind built ('tet' is not used by items)
  const NC = ['L', 'T', 'U'], ncN = {}, ncNets = {};
  t.eq(L.KINDS.flat().sort(), ALL.filter((k) => k !== 'tet').sort(), 'items use every kind with a four-sided face (half marks need one)');
  let n = 0, closed = 0, symOk = 0, solidOk = 0, nets = 0, nConvex = 0, netsConvex = 0, mirrorOk = 0, ownClosed = 0, first = '';
  for (let k = 0; k < 840; k++) {
    const kind = ALL[k % ALL.length], S = L.build(kind, L.randomDims(r, kind)), nc = NC.includes(kind);
    n++;
    if (L.okSolid(S) && (nc ? closedOwn(S) : true)) solidOk++;
    if (nc && closedOwn(S)) ownClosed++;
    const g = L.matchings(S, S).length;
    if (SYM[kind].includes(g)) symOk++; else first = first || `${kind} ${JSON.stringify(S.dims)} has ${g} turns onto itself`;
    const net = L.unfold(r, S);
    if (nc) ncN[kind] = (ncN[kind] || 0) + 1; else nConvex++;
    if (!net) continue;
    nets++;
    if (nc) ncNets[kind] = (ncNets[kind] || 0) + 1; else netsConvex++;
    if (L.validNet({ solid: S, net }) === true) closed++;
    // the mirror image is the same solid (all kinds are mirror-symmetric), so some turn carries one onto the other
    if (L.matchings(S, L.mirrored(S)).length === g) mirrorOk++;
  }
  t.eq(solidOk, n, `every built solid is closed (convex, or for L-, T- and U-prisms closed by the test's own count: each edge met once each way, outward faces) (${n})`);
  t.eq(symOk, n, 'turn groups: box 4, prisms and pyramids 2 (square frustum 4), uneven wedge, bevelled box, three-sided pyramid and uneven L 1, T and U 2' + (first ? ' first: ' + first : ''));
  t.ok(netsConvex >= 0.9 * nConvex, `random spanning trees unfold convex solids without overlap mostly (${netsConvex}/${nConvex})`);
  t.ok(NC.every((k) => (ncNets[k] || 0) >= 0.3 * ncN[k]), `L-, T- and U-prisms: pieces laid one at a time find a pattern often (${NC.map((k) => k + ' ' + (ncNets[k] || 0) + '/' + ncN[k]).join(', ')})`);
  t.eq(closed, nets, 'every unfolded net folds back into its solid (the validator\'s fold)');
  t.eq(mirrorOk, nets, 'mirror images are congruent solids (marks decide chirality)');
  // A box net with a face moved does not close.
  const S = L.build('box', [2, 3, 4]), net = L.unfold(PX.rng(5), S), bad = JSON.parse(JSON.stringify(net));
  bad[bad.length - 1].poly = bad[bad.length - 1].poly.map(([x, y]) => [x + 0.5, y]);
  t.ok(net && L.validNet({ solid: S, net: bad }) !== true, 'a net with a shifted piece is rejected');
}

/* ------------------------------------------------------------------ the pool */

function testPool(t, PX, def, L) {
  t.section('form: pool');
  const combos = PX.ex.enumerate(def);
  t.eq(combos.length, 168, '168 combinations (4 × 7 × 3 × 2)');
  const per = Math.ceil(N_ITEMS / combos.length), items = [];
  let threw = 0, invalid = 0, keyWrong = 0, foilRight = 0, malformed = 0, json = 0, first = null;
  const before = { ...L.stats };
  for (const p of combos) {
    for (let s = 0; s < per; s++) {
      const seed = PX.rng.hash('form-test', pk(p), s);
      let it;
      try { it = def.generate(PX.rng(seed), p); } catch (e) { threw++; first = first || `${pk(p)}#${s} threw ${e.message}`; continue; }
      const v = def.validate(it);
      if (v !== true) { invalid++; first = first || `${pk(p)}#${s}: ${v}`; }
      if (!def.score(it, it.key).correct) keyWrong++;
      for (let i = 0; i < 4; i++) if (i !== it.key && def.score(it, i).correct) foilRight++;
      for (const bad of [null, undefined, -1, 4, '0', 1.5]) if (def.score(it, bad).correct) malformed++;
      const text = JSON.stringify(it);
      if (JSON.stringify(JSON.parse(text)) !== text) json++;
      items.push({ p, s, seed, it });
    }
  }
  const n = items.length;
  t.ok(n >= Math.min(10000, N_ITEMS), `at least 10 000 seeds (${n})`);
  t.eq(threw, 0, 'generate never throws' + (threw ? ` (${first})` : ''));
  t.eq(invalid, 0, 'validate passes on every item' + (invalid ? ` (${first})` : ''));
  t.eq(keyWrong, 0, 'the key scores right');
  t.eq(foilRight, 0, 'every other option scores wrong');
  t.eq(malformed, 0, 'malformed responses score wrong');
  t.eq(json, 0, 'items survive a JSON round trip');
  t.eq(L.stats.errors - before.errors, 0, 'no attempt threw inside generate' + (L.stats.lastError ? ': ' + String(L.stats.lastError).split('\n')[0] : ''));
  t.eq(L.stats.fallbacks - before.fallbacks, 0, 'no item needed the fallback construction');
  console.log(`       form attempts per item ${((L.stats.tries - before.tries) / n).toFixed(2)}`);
  let same = 0, checked = 0;
  for (let i = 0; i < items.length; i += 10) {
    checked++;
    if (JSON.stringify(def.generate(PX.rng(items[i].seed), items[i].p)) === JSON.stringify(items[i].it)) same++;
  }
  t.eq(same, checked, `the same seed gives the same item (${checked} seeds regenerated)`);
  const distinct = new Set(items.map((x) => JSON.stringify([x.it.solid.dims, x.it.marks, x.it.net.map((q) => q.face)])));
  t.ok(distinct.size > 0.6 * n, `items are varied (${distinct.size} distinct of ${n})`);
  return items;
}

// Two faces of the pattern that share a stretch of edge longer than 0.05 other than the fold line between
// a piece and its parent (the test's own check: each edge projected on its longer axis; non-convex pieces
// can meet their parent beyond the fold line).
function cutAlongFace(net) {
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
  for (let i = 0; i < net.length; i++) for (let j = i + 1; j < net.length; j++) {
    const kin = net[i].parent === net[j].face || net[j].parent === net[i].face;
    const A = net[i].poly, B = net[j].poly;
    for (let k = 0; k < A.length; k++) for (let m = 0; m < B.length; m++) {
      const p = A[k], q = A[(k + 1) % A.length], r = B[m], w = B[(m + 1) % B.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (kin && same(p, w) && same(q, r)) continue; // the fold line itself
      if (Math.abs(cr(p, q, r)) / len > 0.01 || Math.abs(cr(p, q, w)) / len > 0.01) continue;
      const ax = Math.abs(q[0] - p[0]) >= Math.abs(q[1] - p[1]) ? 0 : 1;
      const lo = Math.max(Math.min(p[ax], q[ax]), Math.min(r[ax], w[ax])), hi = Math.min(Math.max(p[ax], q[ax]), Math.max(r[ax], w[ax]));
      if ((hi - lo) * len / Math.abs(q[ax] - p[ax]) > 0.05) return true;
    }
  }
  return false;
}

// A pattern that closes round a gap (the test's own flood fill on a fifth-unit grid).
function holeIn(net) {
  const pip = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const xs = net.flatMap((n) => n.poly.map((q) => q[0])), ys = net.flatMap((n) => n.poly.map((q) => q[1]));
  const x0 = Math.min(...xs) - 0.3, y0 = Math.min(...ys) - 0.3, W = Math.ceil((Math.max(...xs) + 0.3 - x0) / 0.2), H = Math.ceil((Math.max(...ys) + 0.3 - y0) / 0.2);
  const g = new Uint8Array(W * H);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) if (net.some((n) => pip(n.poly, x0 + (i + 0.5) * 0.2, y0 + (j + 0.5) * 0.2))) g[i * H + j] = 1;
  const st = [0]; g[0] = 2;
  while (st.length) { const k = st.pop(), i = Math.floor(k / H), j = k % H; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < W && v < H && !g[u * H + v]) { g[u * H + v] = 2; st.push(u * H + v); } } }
  return g.some((x) => x === 0);
}
// On an L-, T- or U-prism, the picture painted in lib.drawOrder (a 64 × 64 grid, later faces over earlier)
// against the validator's rays (lib.shownShare): per face, the share each shows agrees within 0.15.
function paintAgrees(L, o) {
  const Q = L.screenPts(o.solid, o.view), order = L.drawOrder(o.solid, o.view), rays = L.shownShare(o.solid, o.view);
  const pip = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = (Math.max(...xs) - x0) / 64, sy = (Math.max(...ys) - y0) / 64;
  const top = new Int16Array(64 * 64).fill(-1), inside = {};
  for (const f of order) {
    const P = o.solid.faces[f].map((v) => Q[v]);
    inside[f] = 0;
    for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) if (pip(P, x0 + (i + 0.5) * sx, y0 + (j + 0.5) * sy)) { top[i * 64 + j] = f; inside[f]++; }
  }
  const shows = {};
  top.forEach((f) => { if (f >= 0) shows[f] = (shows[f] || 0) + 1; });
  return order.every((f) => inside[f] < 12 || Math.abs((shows[f] || 0) / inside[f] - rays[f]) <= 0.15);
}

function testItems(t, PX, def, L, pool) {
  t.section('form: items');
  const ranks = [0, 0, 0, 0], kinds = {}, solids = {};
  let lvl = 0, marksOk = 0, viewOk = 0, shapeOk = 0, nShape = 0, noCube = 0, seen3 = 0, congruentOk = 0, nFoil = 0;
  let nBand = 0, band2x2 = 0, bandOff = 0, bandKinds = 0;
  let nPlain = 0, plainOk = 0, nShaded = 0, shadedOk = 0, shadedOther = 0, shadedFoils = 0, nLines = 0, linesOk = 0, dashedTouch = 0;
  let nJoined = 0, joinedOk = 0, nApart = 0, apartOk = 0, apartTwo = 0;
  let nNC = 0, noHole = 0, nPaint = 0, paintOk = 0, ncMarks = 0, ncMarksOk = 0;
  // version 4 (a player's screenshot and a fresh player, 15 Dec): one camera per item; wherever wrong-size solids are
  // dealt, isometric where the solid allows it, and no solid of other sizes drawn nearer the pattern's proportions
  // than the right one (own computation: extents along the solid's axes, each times its drawn length)
  const drawnLogs = (o) => {
    const V = L.VIEWS[o.view.el || 0], h = Math.hypot(V[0], V[2]), R = [V[2] / h, 0, -V[0] / h], U = [R[1] * V[2] - R[2] * V[1], R[2] * V[0] - R[0] * V[2], R[0] * V[1] - R[1] * V[0]];
    const M = L.viewMatrix(o.view), ext = [0, 1, 2].map((i) => Math.max(...o.solid.verts.map((q) => q[i])) - Math.min(...o.solid.verts.map((q) => q[i])));
    const l = [0, 1, 2].map((i) => { const w = [M[i], M[3 + i], M[6 + i]]; return Math.log(ext[i] * Math.hypot(w[0] * R[0] + w[1] * R[1] + w[2] * R[2], w[0] * U[0] + w[1] * U[1] + w[2] * U[2])); });
    const a = (l[0] + l[1] + l[2]) / 3; return l.map((x) => x - a);
  };
  const trueLogs = (S) => { const l = [0, 1, 2].map((i) => Math.log(Math.max(...S.verts.map((q) => q[i])) - Math.min(...S.verts.map((q) => q[i])))), a = (l[0] + l[1] + l[2]) / 3; return l.map((x) => x - a); };
  const off = (o, T) => drawnLogs(o).reduce((t, x, i) => t + Math.abs(x - T[i]), 0);
  let oneHeight = 0, nSizeLvl = 0, isoOk = 0, nIso = 0, nFree = 0, high60 = 0, freeNoIso = 0, nearer = 0;
  for (const { p, it } of pool) {
    const els = new Set(it.options.map((o) => o.view.el));
    if (els.size === 1) oneHeight++;
    if (p.marks <= 1 || p.foil === 0) {
      nSizeLvl++;
      if (els.has(L.ISO)) nIso++;
      if (els.size === 1 && (els.has(L.ISO) ? it.options.every((o) => o.view.yaw % 3 === 0) : !L.anyView(null, it.solid, null, p.view, L.ISO))) isoOk++;
      const T = trueLogs(it.solid), k = off(it.options[it.key], T);
      // a solid of other sizes and other proportions: drawn farther from the pattern's than the right one by 0.1, or by
      // half its own difference when that is less (internal sizes only, such as an arm's width, leave proportions alone)
      const tOff = (S2) => { const c = trueLogs(S2); return c.reduce((t2, x, i) => t2 + Math.abs(x - T[i]), 0); };
      if (it.options.some((o, i) => { if (i === it.key || o.solid.kind !== it.solid.kind || o.solid.dims.join() === it.solid.dims.join()) return false; const t2 = tOff(o.solid); return t2 > 1e-6 && off(o, T) < k + Math.min(0.1, t2 / 2) - 1e-6; })) nearer++;
    } else { nFree++; if (els.has(1)) high60++; if (els.has(L.ISO)) freeNoIso++; }
    if (p.solid === 3) { // L-, T- and U-prisms (version 3, O51)
      nNC++;
      if (!holeIn(it.net)) noHole++;
      it.options.forEach((o) => {
        const sh = L.shownShare(o.solid, o.view), c = L.facing(o.solid, o.view);
        o.marks.forEach((m, g) => { if (m && c[g] > 0) { ncMarks++; if (sh[g] <= 0.1 || sh[g] >= 0.85) ncMarksOk++; } });
        if (nPaint < 1200) { nPaint++; if (paintAgrees(L, o)) paintOk++; }
      });
    }
    ranks[it.key]++;
    // fold lines drawn plain from the plain kind on: every line inside the pattern must fold (own check)
    if (p.marks >= 1) { nLines++; if (!cutAlongFace(it.net)) linesOk++; } else if (cutAlongFace(it.net)) dashedTouch++;
    solids[it.solid.kind] = (solids[it.solid.kind] || 0) + 1;
    if (L.KINDS[p.solid].includes(it.solid.kind)) lvl++;
    const m = it.marks, ones = m.filter((x) => x === 1).length, halves = m.filter((x) => typeof x === 'object').length;
    const want = [[1, 0], [0, 0], [2, 0], [2, 0], [1, 1], [2, 1], [1, 2]][p.marks];
    if (ones === want[0] && halves === want[1]) marksOk++;
    if (p.marks === 0) { // the starter band (note D2 §3.5)
      nBand++;
      if (p.solid > 0 || ['box', 'tri'].includes(it.solid.kind)) bandKinds++;
      // a 2 × 2 of right or wrong size and right or wrong shaded face shape
      const sz = it.options.map((o) => o.solid.dims.join() === it.solid.dims.join()), shadeKey = (o) => shapeOf(o.solid, o.marks.indexOf(1));
      const keyShade = shadeKey(it.options[it.key]), stretched = it.options.filter((o, i) => !sz[i]);
      const cls = it.options.map((o, i) => (sz[i] ? 'S' : 'W') + (i === it.key || (sz[i] ? false : stretched.length === 2 && JSON.stringify(o.marks) === JSON.stringify(it.marks)) ? 'k' : 'm'));
      if (JSON.stringify(cls.slice().sort()) === JSON.stringify(['Sk', 'Sm', 'Wk', 'Wm']) && stretched.length === 2 && stretched[0].solid.dims.join() === stretched[1].solid.dims.join()
        && it.options.filter((o, i) => sz[i] && i !== it.key).every((o) => shadeKey(o) !== keyShade)) band2x2++;
      // v1.2 (fresh-player run, 19 Nov): the larger size over the smaller, 2 to 2.5 times (foil 0), 1.5 to under 2 (foil 1)
      if (stretched.every((o) => { const r = o.solid.dims.map((x, j) => Math.max(x, it.solid.dims[j]) / Math.min(x, it.solid.dims[j])).filter((x) => x > 1 + 1e-9); return r.length === 1 && (p.foil === 0 ? r[0] >= 2 - 1e-9 && r[0] <= 2.5 + 1e-9 : r[0] >= 1.5 - 1e-9 && r[0] < 2 - 1e-9) && o.solid.dims.every((x) => x <= 5); })) bandOff++;
      it.options.forEach((o, i) => { if (i !== it.key) kinds[o.kind] = (kinds[o.kind] || 0) + 1; });
      if (it.options.every((o) => L.TILT_SETS[p.view].includes(o.view.tilt))) viewOk++;
      if (!(it.solid.kind === 'box' && new Set(it.solid.dims).size < 3)) noCube++;
      if (it.options.every((o) => L.seenFaces(o.solid, o.view).length >= 2)) seen3++;
      continue;
    }
    if (p.marks === 1) { // plain (version 3): no marks; foil 0 two kinds, two of each (each pair one length apart by half again or more); foil 1 three of the kind, 1–2 lengths a quarter off
      nPlain++;
      const offs = it.options.map((o, i) => (i === it.key ? null : o.solid.kind !== it.solid.kind ? 'other' : o.solid.dims.map((x, j) => Math.abs(x - it.solid.dims[j]) / it.solid.dims[j]).filter((x) => x > 1e-9)));
      const foils = offs.filter((x) => x !== null), same = foils.filter((x) => x !== 'other');
      const noMarks = it.marks.every((x) => !x) && it.options.every((o) => o.marks.every((x) => !x));
      const oth = it.options.filter((o) => o.solid.kind !== it.solid.kind).map((o) => o.solid);
      const ratios = oth.length === 2 && oth[0].kind === oth[1].kind ? oth[0].dims.map((x, j) => Math.max(x, oth[1].dims[j]) / Math.min(x, oth[1].dims[j])).filter((r) => r > 1 + 1e-9) : [];
      const ok = p.foil === 0 ? same.length === 1 && same[0].length === 1 && same[0][0] >= 0.5 - 1e-9 && ratios.length === 1 && ratios[0] >= 1.5 - 1e-9
        : same.length === 3 && same.every((d) => d.length >= 1 && d.length <= 2 && Math.min(...d) >= 0.25 - 1e-9);
      if (noMarks && ok && new Set(it.options.map((o) => o.solid.kind + o.solid.dims.join())).size === 4) plainOk++;
      if (it.options.every((o) => L.TILT_SETS[p.view].includes(o.view.tilt))) viewOk++;
      if (!(it.solid.kind === 'box' && new Set(it.solid.dims).size < 3)) noCube++;
      if (it.options.every((o) => L.seenFaces(o.solid, o.view).length >= 2)) seen3++;
      it.options.forEach((o, i) => { if (i !== it.key) kinds[o.kind] = (kinds[o.kind] || 0) + 1; });
      continue;
    }
    if (p.marks === 2 || p.marks === 3) { // shaded (version 3): two whole shades everywhere; foil 1 the pattern's own solid in every option, foil 0 one in other proportions
      nShaded++;
      // the net distance (own code): faces sharing an edge from the corner lists; pieces joined in the pattern
      const edges = (S) => { const e = new Map(), out = new Set(); S.faces.forEach((F, f) => F.forEach((a, i) => { const b = F[(i + 1) % F.length], k = Math.min(a, b) + '-' + Math.max(a, b); if (e.has(k)) out.add(Math.min(e.get(k), f) + ',' + Math.max(e.get(k), f)); else e.set(k, f); })); return out; };
      const two = (mk) => mk.map((x, g) => (x === 1 ? g : -1)).filter((g) => g >= 0), pk0 = two(m).join(',');
      const meet = edges(it.solid).has(pk0), joined = it.net.some((n) => n.parent >= 0 && Math.min(n.face, n.parent) + ',' + Math.max(n.face, n.parent) === pk0);
      if (p.marks === 2) { nJoined++; if (!meet || joined) joinedOk++; }
      else {
        nApart++;
        const seenIn = (o) => new Set(L.seenFaces(o.solid, o.view));
        const keySees = two(it.options[it.key].marks).every((g) => seenIn(it.options[it.key]).has(g));
        const lure = it.options.some((o, i) => { if (i === it.key) return false; const q = two(o.marks).filter((g) => seenIn(o).has(g)); return q.length < 2 || !edges(o.solid).has(q.join(',')); });
        // the other wrong solids show both shades meeting, as the right one does
        const others = it.options.filter((o, i) => i !== it.key && (() => { const q = two(o.marks).filter((g) => seenIn(o).has(g)); return q.length === 2 && edges(o.solid).has(q.join(',')); })()).length;
        if (others === 2) apartTwo++;
        if (meet && !joined && keySees && lure) apartOk++;
      }
      const twoWhole = (mk) => mk.filter((x) => x === 1).length === 2 && !mk.some((x) => x && typeof x === 'object');
      const sameSolid = it.options.map((o) => o.solid.kind === it.solid.kind && o.solid.dims.join() === it.solid.dims.join());
      const nOther = sameSolid.filter((x) => !x).length;
      if (twoWhole(m) && it.options.every((o) => twoWhole(o.marks)) && nOther === (p.foil === 0 ? 1 : 0) && it.options.every((o) => o.solid.kind === it.solid.kind)) shadedOk++;
      // a foil's shade on a face of another shape (allowed here; the shaded face's shape tells it, DECISIONS)
      const tl = (S, mk) => JSON.stringify(mk.map((x, f) => (x ? shapeOf(S, f) : '')).filter(Boolean).sort());
      it.options.forEach((o, i) => { if (i !== it.key && sameSolid[i]) { shadedFoils++; if (tl(o.solid, o.marks) !== tl(it.solid, m)) shadedOther++; } });
      if (it.options.every((o) => L.TILT_SETS[p.view].includes(o.view.tilt))) viewOk++;
      if (!(it.solid.kind === 'box' && new Set(it.solid.dims).size < 3)) noCube++;
      if (it.options.every((o) => L.seenFaces(o.solid, o.view).length >= 2)) seen3++;
      const sh = it.options.filter((o) => o.kind === 'shape').length;
      if (p.foil === 0) { nShape++; if (sh === 1) shapeOk++; } else if (sh === 0) shapeOk++;
      it.options.forEach((o, i) => { if (i !== it.key) kinds[o.kind] = (kinds[o.kind] || 0) + 1; });
      continue;
    }
    // Partial shading: foils move marks only to congruent faces (R3 §8.6): per face shape, as many shaded
    // and half-shaded faces as in the pattern; the proportion foil carries the pattern's own marks or, since version 5, those of a
    // wrong solid of the set.
    const tally = (S, mk) => { const o = {}; mk.forEach((x, f) => { if (x) { const k = shapeOf(S, f) + (typeof x === 'object' ? '#h' : '#f'); o[k] = (o[k] || 0) + 1; } }); return JSON.stringify(Object.entries(o).sort()); };
    const kt = tally(it.solid, m);
    it.options.forEach((o, i) => {
      if (i === it.key) return;
      nFoil++;
      const twinOk = (mk) => [m].concat(it.options.filter((q, j) => j !== it.key && q.kind !== 'shape').map((q) => q.marks)).some((x) => JSON.stringify(x) === JSON.stringify(mk));
      if (o.kind === 'shape' ? twinOk(o.marks) : tally(o.solid, o.marks) === kt && JSON.stringify(o.solid.verts) === JSON.stringify(it.solid.verts)) congruentOk++;
    });
    if (it.options.every((o) => L.TILT_SETS[p.view].includes(o.view.tilt))) viewOk++;
    if (!(it.solid.kind === 'box' && new Set(it.solid.dims).size < 3)) noCube++;
    if (it.options.every((o) => L.seenFaces(o.solid, o.view).length >= 2)) seen3++;
    const sh = it.options.filter((o) => o.kind === 'shape').length;
    if (p.foil === 0) { nShape++; if (sh === 1) shapeOk++; } else if (sh === 0) shapeOk++;
    it.options.forEach((o, i) => { if (i !== it.key) kinds[o.kind] = (kinds[o.kind] || 0) + 1; });
  }
  const N = pool.length;
  t.eq(oneHeight, N, 'every picture of an item is seen from one camera height (version 4: the pictures compare sizes)');
  t.eq(isoOk, nSizeLvl, `where wrong-size solids are dealt (the starter band, the plain kind, marked kinds at foil 0) every picture is isometric, at quarter turns, unless the solid has no clear isometric picture at the level (${nIso} of ${nSizeLvl} items isometric)`);
  t.eq(nearer, 0, `there, no solid of other sizes and proportions is drawn as near the pattern's proportions as the right one (by 0.1, or half its own difference; centred log extents as drawn; ${nSizeLvl} items)`);
  t.ok(nFree > 1000 && freeNoIso === 0 && high60 / nFree > 0.35 && high60 / nFree < 0.65, `marked kinds at foil 1: 35° or 60° per item, never isometric (60° in ${(100 * high60 / nFree).toFixed(1)} % of ${nFree})`);
  t.ok(nNC >= 1000 && noHole === nNC, `L-, T- and U-prisms: no pattern closes round a gap (${noHole}/${nNC})`);
  t.eq(ncMarksOk, ncMarks, `L-, T- and U-prisms: a mark on a face turned toward the viewer shows wholly or not at all (the validator's rays; ${ncMarks} marks)`);
  t.eq(paintOk, nPaint, `L-, T- and U-prisms: faces painted in lib.drawOrder show what rays from each face find (${nPaint} pictures)`);
  t.eq(linesOk, nLines, `with plain fold lines no cut edge lies along another face, so every line inside the pattern folds (${linesOk}/${nLines})`);
  console.log(`       form starter-band patterns (dashed folds) with a cut along another face: ${dashedTouch} of ${nBand}`);
  t.eq(lvl, N, 'the solid is of the level\'s kinds');
  t.eq(marksOk, N, 'marks as the level says (starter: one shaded; plain: none; shaded: two; shaded + half; two shaded + half; shaded + two halves)');
  t.eq(congruentOk, nFoil, `with half marks, mark foils move marks only to congruent faces; proportion foils carry the pattern's marks or a wrong solid's of the set (${nFoil} foils)`);
  t.ok(nPlain >= 1400 && plainOk === nPlain, `plain: no marks; foil 0 two kinds, two of each, each pair one length apart by half again or more; foil 1 three of the kind with one or two lengths a quarter off; four different solids (${plainOk}/${nPlain})`);
  t.ok(nJoined >= 1000 && joinedOk === nJoined, `shaded faces: two shades that meet on the solid are joined by a fold line in the pattern (${joinedOk}/${nJoined})`);
  t.ok(nApart >= 1000 && apartOk === nApart, `shaded, apart in the pattern (the net distance): the shades meet on the solid, lie on pieces not joined in the pattern, both show on the right solid, and one wrong solid shows shades that do not meet (the net-adjacency lure) (${apartOk}/${nApart})`);
  t.eq(apartTwo, nApart, 'apart: besides the lure, both wrong solids show both shades meeting, as the right one does (the marks a picture shows never single it out)');
  t.ok(nShaded >= 1400 && shadedOk === nShaded, `shaded: two whole shades on the pattern and every option; foil 1 the pattern's own solid four times, foil 0 one in other proportions (${shadedOk}/${nShaded})`);
  console.log(`       form shaded foils with a shade on a face of another shape: ${shadedOther} of ${shadedFoils}`);
  t.eq(viewOk, N, 'every picture turns the solid as the level says');
  t.eq(noCube, N, 'no box is a cube (oriented marks on cubes belong to the Cube Match probe)');
  t.eq(shapeOk, N - nBand - nPlain, 'marked kinds above the band, foil level 0: exactly one proportion foil; level 1: none');
  t.ok(nBand >= 1400, `starter band items (${nBand})`);
  t.eq(bandKinds, nBand, 'starter band, easiest solids: boxes and triangular prisms only');
  t.eq(band2x2, nBand, 'starter band: a 2 × 2 of right or wrong size and right or wrong shaded face (one mark foil with the shade on a face of another shape; one stretched solid twice)');
  t.eq(bandOff, nBand, 'starter band: a wrong size changes one length, twice to 2.5 times or half (foil level 0), one and a half to under twice (foil level 1)');
  t.eq(seen3, N, 'every picture shows at least two faces clearly (three where the solid allows it)');
  t.ok(ranks.every((r) => r / N > 0.22 && r / N < 0.28), `the key's place is spread (${ranks.map((r) => (r / N * 100).toFixed(0) + '%').join(' ')})`);
  t.ok(kinds.mirror > 0, `mirror foils occur ${JSON.stringify(kinds)}`);
  console.log(`       form solids ${JSON.stringify(solids)}, foil kinds ${JSON.stringify(kinds)}`);
}

/* ------------------------------------------------------------------ shortcut solvers */

const shareOf = (scores, key, high) => {
  const best = high ? Math.max(...scores) : Math.min(...scores);
  return scores[key] === best ? 1 / scores.filter((x) => x === best).length : 0;
};

// Face-shape solvers (no folding; review RV-dat-style-B §1): a seen face's shape decides its mark. "Rough"
// compares shapes with slack: same corner count, longest side within 25 %, every side (as a share of the
// longest) within 0.2.
const sides = (k) => k.split(':')[1].split('/')[0].split(',').map(Number);
const corners = (k) => k.split(':')[0];
function alike(a, b) {
  if (corners(a) !== corners(b)) return false;
  const x = sides(a), y = sides(b), mx = Math.max(...x), my = Math.max(...y);
  if (Math.abs(mx - my) > 0.25 * Math.max(mx, my)) return false;
  return x.every((v, k) => Math.abs(v / mx - y[k] / my) <= 0.2);
}
const mtype = (m) => (!m ? 0 : typeof m === 'object' ? 2 : 1);
function shapeSolvers(L, it) {
  const net = it.net.map((n) => ({ k: shapeOfPts(n.poly.map(([x, y]) => [x, y, 0])), m: mtype(it.marks[n.face]) }));
  const O = it.options.map((o) => {
    const c = L.facing(o.solid, o.view), seen = new Set(L.seenFaces(o.solid, o.view)), faces = o.solid.faces.map((G, g) => ({ g, c: c[g], k: shapeOf(o.solid, g), m: mtype(o.marks[g]) }));
    return { clear: faces.filter((f) => seen.has(f.g)), drawn: faces.filter((f) => f.c > 0) };
  });
  const out = {};
  for (const [name, same] of [['exact', (a, b) => a === b], ['rough', alike]]) {
    // face by face: a clearly seen face whose shape the pattern shows only marked (or only plain) must agree
    const contra = O.map((o) => o.clear.filter((x) => { const s = net.filter((y) => same(y.k, x.k)); if (!s.length) return name === 'exact'; const ty = new Set(s.map((y) => y.m)); return ty.size === 1 && !ty.has(x.m); }).length);
    out[`face by face, shape decides the mark (${name})`] = contra;
    // every drawn mark sits on a face shaped like a pattern face with that mark
    out[`marks on faces shaped like the pattern's marked faces (${name})`] = O.map((o) => (o.drawn.filter((x) => x.m).every((x) => net.some((y) => y.m === x.m && same(y.k, x.k))) ? 0 : 1));
  }
  out['every drawn face shaped like a pattern face'] = O.map((o) => (o.drawn.every((x) => net.some((y) => y.k === x.k)) ? 0 : 1));
  return out;
}

// Per item, every shortcut solver's share of the key (ties shared), and whether it is bounded. One
// implementation for this file's pools and for tests/node/shortcut-levels.test.mjs (the export below).
// Reported, not bounded (format methods, DECISIONS): on the starter band and in the shaded kind face shape
// decides a foil whose shade sits on a face of another shape; in the plain kind face shapes and sizes are
// the method itself (Kaplan's first landmark); proportions-only is a partial strategy.
const volumeOf = (S) => { let v = 0; for (const F of S.faces) { const a = S.verts[F[0]]; for (let k = 1; k + 1 < F.length; k++) { const b = S.verts[F[k]], c = S.verts[F[k + 1]]; v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } } return Math.abs(v); };
const sizeGap = (a, b) => (a.kind !== b.kind ? 6 : a.dims.reduce((s, d, i) => s + Math.abs(Math.log(d / b.dims[i])), 0));
function itemScores(L, it, p) {
  const out = {}, key = it.key, lv = p.marks;
  const put = (name, scores, high, info) => { out[name] = { hit: shareOf(scores, key, high), chance: 0.25, info: !!info }; };
  const shapeInfo = lv <= 3; // band, plain, shaded (joined or apart): the shaded (or any) face's shape is the method
  for (const [name, scores] of Object.entries(shapeSolvers(L, it))) put(name, scores, false, shapeInfo);
  if (lv === 0) { // the band's own cheap counts: the shaded face's shape most common, the size most common
    const sk = it.options.map((o) => shapeOf(o.solid, o.marks.indexOf(1))), c1 = {}, c2 = {};
    sk.forEach((k) => { c1[k] = (c1[k] || 0) + 1; });
    it.options.forEach((o) => { const k = o.solid.dims.join(); c2[k] = (c2[k] || 0) + 1; });
    put('the most common shaded-face shape', sk.map((k) => c1[k]), true);
    put('the least common shaded-face shape', sk.map((k) => c1[k]), false);
    put('the most common solid size', it.options.map((o) => c2[o.solid.dims.join()]), true);
  }
  if (lv === 1) { // plain: sizes and kinds read without folding
    const vol = it.options.map((o) => volumeOf(o.solid)), kc = {};
    it.options.forEach((o) => { kc[o.solid.kind] = (kc[o.solid.kind] || 0) + 1; });
    const gaps = it.options.map((a) => it.options.reduce((s, b) => s + sizeGap(a.solid, b.solid), 0));
    put('the largest solid', vol, true);
    put('the smallest solid', vol, false);
    put('most like the others in its sizes', gaps, false);
    put('least like the others in its sizes', gaps, true);
    put('of the most common kind', it.options.map((o) => kc[o.solid.kind]), true);
    put('of the least common kind', it.options.map((o) => kc[o.solid.kind]), false);
  }
  // always the same letter (the lead's check after a fresh player saw five keys in a row at one letter)
  'ABCD'.split('').forEach((c, j) => { out['always ' + c] = { hit: key === j ? 1 : 0, chance: 0.25, info: false }; });
  const F = it.options.map((o) => L.feats(o));
  put('most faces seen', F.map((x) => x.seen), true);
  put('fewest faces seen', F.map((x) => x.seen), false);
  if (lv !== 1) {
    put('most marks seen', F.map((x) => x.marked), true);
    put('fewest marks seen', F.map((x) => x.marked), false);
    const d = (a, b) => Math.abs(a.marked - b.marked) + Math.abs(a.seen - b.seen) + Math.abs(a.halves - b.halves) + (a.shape !== b.shape ? 2 : 0);
    const sum = F.map((a) => F.reduce((t2, b) => t2 + d(a, b), 0));
    put('like the others', sum, false);
    put('odd one out', sum, true);
    const netAdj = L.netTouch(it.net, it.marks);
    put('marks touch only as in the net', it.options.map((o) => L.touchRule(o, netAdj)), true);
    const nm = it.marks.filter((x) => x).length;
    put('as many marks seen as the pattern has', F.map((x) => (x.marked === nm ? 1 : 0)), true);
    if (lv >= 4) put('a half mark seen', F.map((x) => x.halves), true);
    put('proportions only', it.options.map((o) => (o.solid.dims.join() === it.solid.dims.join() ? 1 : 0)), true, true);
  }
  // Marked kinds at foil level 0 (version 5; RV-items-1.4 H2 and M4): the markings compared across the options, faces marked
  // differently counted face by face. Once the odd-sized solid is set aside (proportions only) three options remain, so a rule
  // that chooses among them reads a third by guessing: these are held at a third by the generator and bounded at chance + 10
  // with two standard errors of sampling (tol).
  if (lv >= 2 && p.foil === 0) {
    const O = it.options, mk = (x) => (typeof x === 'object' ? 'h' + x.h : String(x)), md = (a, b) => a.reduce((s, x, i) => s + (mk(x) === mk(b[i]) ? 0 : 1), 0);
    const putT = (name, scores, high) => { out[name] = { hit: shareOf(scores, key, high), chance: 0.25, info: false, tol: true }; };
    const sum4 = O.map((a, i) => O.reduce((s, b, j) => s + (i === j ? 0 : md(a.marks, b.marks)), 0));
    putT('marks most like the others', sum4, false);
    putT('marks least like the others', sum4, true);
    const odd = O.map((o, i) => (o.solid.dims.join() !== it.solid.dims.join() ? i : -1)).filter((i) => i >= 0);
    if (odd.length === 1) {
      const s = odd[0], same = [0, 1, 2, 3].filter((i) => i !== s), among = (c) => (c.includes(key) ? 1 / c.length : 0);
      const twins = same.filter((i) => md(O[i].marks, O[s].marks) === 0), rest = same.filter((i) => !twins.includes(i));
      out['marked like the odd-sized solid'] = { hit: among(twins.length ? twins : same), chance: 0.25, info: false, tol: true };
      out['marked unlike the odd-sized solid'] = { hit: among(rest.length ? rest : same), chance: 0.25, info: false, tol: true };
      const aside = (sc, high) => sc.map((x, i) => (i === s ? (high ? -Infinity : Infinity) : x));
      const sum3 = O.map((a, i) => (i === s ? 0 : same.reduce((t2, j) => t2 + (i === j ? 0 : md(a.marks, O[j].marks)), 0)));
      putT('marks most like the others, odd size aside', aside(sum4, false), false);
      putT('marks least like the others, odd size aside', aside(sum4, true), true);
      putT('marks most like the other two of its size', aside(sum3, false), false);
      putT('marks least like the other two of its size', aside(sum3, true), true);
    }
  }
  return out;
}
// Four pools: the starter band, plain, shaded, and the half-mark levels (partial shading).
function testShortcuts(t, PX, def, L, pool) {
  for (const [name, f] of [['starter band', (x) => x.p.marks === 0], ['plain', (x) => x.p.marks === 1], ['shaded', (x) => x.p.marks === 2 || x.p.marks === 3], ['half marks', (x) => x.p.marks >= 4]]) {
    t.section('form: shortcut solvers, ' + name);
    shortcutPool(t, L, pool.filter(f), name);
  }
  // version 5 (RV-items-1.4 H2): at foil level 0 the solid in other proportions carries the marking of exactly one other option, the
  // right solid's in a third of items (version 4: always the right solid's, so "the one marked like it" found the key every time)
  t.section('form: marked kinds at foil level 0, the marking of the solid in other proportions');
  let n0 = 0, one = 0, toKey = 0;
  for (const { it, p } of pool) {
    if (p.marks < 2 || p.foil !== 0) continue;
    n0++;
    const odd = it.options.findIndex((o) => o.solid.dims.join() !== it.solid.dims.join()), om = JSON.stringify(it.options[odd].marks);
    const tw = it.options.map((o, i) => (i !== odd && JSON.stringify(o.marks) === om ? i : -1)).filter((i) => i >= 0);
    if (tw.length === 1) { one++; if (tw[0] === it.key) toKey++; }
  }
  const q = toKey / Math.max(one, 1), se = Math.sqrt(q * (1 - q) / Math.max(one, 1));
  t.ok(n0 >= 1000 && one === n0, `marked like exactly one other option (${one}/${n0})`);
  t.ok(Math.abs(q - 1 / 3) <= 3 * se, `marked like the right solid in a third of items (${(100 * q).toFixed(1)} %), like a wrong one in the rest`);
}
function shortcutPool(t, L, pool, title) {
  const acc = {}, cnt = {}, info = {}, tol = {}, byFoil = {};
  t.ok(pool.length >= 1400, `${pool.length} items`);
  for (const { it, p } of pool) {
    for (const [name, sc] of Object.entries(itemScores(L, it, p))) {
      acc[name] = (acc[name] || 0) + sc.hit; cnt[name] = (cnt[name] || 0) + 1; info[name] = sc.info; tol[name] = !!sc.tol;
      if (!sc.info) { const k = name + ' @ foil ' + p.foil; byFoil[k] = byFoil[k] || [0, 0, !!sc.tol]; byFoil[k][0] += sc.hit; byFoil[k][1]++; }
    }
  }
  // tol: a rule whose design value is a third (marked kinds, foil level 0), judged at chance + 10 with two standard errors
  const lim = (a, n, tl) => LIMIT + (tl ? 2 * Math.sqrt(a * (1 - a) / n) : 0);
  const line = [];
  for (const name of Object.keys(acc)) {
    const a = acc[name] / cnt[name];
    line.push(`${name}${info[name] ? ' (reported)' : ''} ${(a * 100).toFixed(1)}%${tol[name] ? ` of ${cnt[name]}` : ''}`);
    if (!info[name]) t.ok(a <= lim(a, cnt[name], tol[name]), `shortcut "${name}" ${(a * 100).toFixed(1)} % ≤ chance + 10${tol[name] ? ' (two standard errors allowed: a third by design)' : ''}`);
  }
  console.log(`       form shortcuts (${title}): ` + line.join(', '));
  const over = Object.entries(byFoil).filter(([, v]) => v[0] / v[1] > lim(v[0] / v[1], v[1], v[2])).map(([k, v]) => `${k} ${(v[0] / v[1] * 100).toFixed(1)}%`);
  t.ok(!over.length, 'every bounded solver stays within chance + 10 at each foil level' + (over.length ? ': ' + over.join('; ') : ''));
}

/* ------------------------------------------------------------------ tampering, fallback, timing */

function testTampering(t, PX, def, L, pool) {
  t.section('form: validate rejects broken items');
  const pick = () => pool.filter((_, i) => i % 61 === 0).slice(0, 40).map((x) => JSON.parse(JSON.stringify(x.it)));
  const cases = [
    ['the key index moved', (it) => { it.key = (it.key + 1) % 4; }],
    ['a foil replaced by the key', (it) => { const j = (it.key + 1) % 4; it.options[j] = JSON.parse(JSON.stringify(it.options[it.key])); }],
    ['a net piece shifted', (it) => { const n = it.net[it.net.length - 1]; n.poly = n.poly.map(([x, y]) => [x, y + 0.4]); }],
    ['the solid made a cube', (it) => { it.solid.kind = 'box'; it.solid.dims = [2, 2, 2]; }],
    ['a plain face the key shows clearly made shaded', (it) => { const o = it.options[it.key], c = L.facing(o.solid, o.view), f = o.marks.findIndex((x, g) => !x && c[g] >= L.SEEN); if (f >= 0) o.marks[f] = 1; else it.key = (it.key + 1) % 4; }],
    ['the key\'s half marks turned where they show', (it) => { const o = it.options[it.key], c = L.facing(o.solid, o.view); o.marks = o.marks.map((x, f) => (typeof x === 'object' && c[f] >= L.SEEN ? { h: (x.h + 1) % 4 } : x)); if (!o.marks.some((x, f) => typeof x === 'object' && c[f] >= L.SEEN)) it.key = (it.key + 1) % 4; }],
    ['a fold line drawn where no piece hangs', (it) => { const n = it.net.find((q) => q.parent >= 0); n.parent = it.net.find((q) => q.face !== n.face && q.face !== n.parent).face; }],
  ];
  for (const [name, mod] of cases) {
    const items = pick();
    let rejected = 0;
    items.forEach((it) => { mod(it); if (def.validate(it) !== true) rejected++; });
    t.eq(rejected, items.length, `validate rejects: ${name} (${items.length} items)`);
  }
}

function testFallback(t, PX, def, L) {
  t.section('form: fallback');
  let ok = 0;
  const combos = PX.ex.enumerate(def);
  for (const p of combos) {
    let it = null;
    try { it = L.fallback(L.cleanParams(p)); } catch (e) { it = null; }
    if (it && def.validate(it) === true) ok++;
  }
  t.eq(ok, combos.length, 'the fallback construction gives a valid item at every level');
}

const cpuMs = typeof process.threadCpuUsage === 'function'
  ? () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000; }
  : () => performance.now();
function testTiming(t, PX, def) {
  t.section('form: timing');
  for (const hard of [{ solid: 3, marks: 5, view: 2, foil: 1 }, { solid: 3, marks: 2, view: 2, foil: 0 }, { solid: 3, marks: 1, view: 2, foil: 0 }, { solid: 3, marks: 0, view: 2, foil: 0 }, { solid: 2, marks: 5, view: 2, foil: 1 }]) {
    let best = Infinity; const text = [];
    for (let r = 0; r < 3 && best >= 20; r++) {
      const cpu = [], wall = [];
      for (let s = 0; s < 200; s++) {
        const c0 = cpuMs(), w0 = performance.now();
        def.generate(PX.rng(PX.rng.hash('form-timing', r, s)), hard);
        cpu.push(cpuMs() - c0); wall.push(performance.now() - w0);
      }
      cpu.sort((a, b) => a - b); wall.sort((a, b) => a - b);
      best = Math.min(best, cpu[190]);
      text.push(`${cpu[190].toFixed(1)} (wall ${wall[190].toFixed(1)})`);
    }
    t.ok(best < 20, `generation p95 at ${JSON.stringify(hard)}: ${best.toFixed(1)} ms CPU < 20 ms (rounds: ${text.join(', ')})`);
  }
}

/* ------------------------------------------------------------------ learn data */

const ADA = 'DAT® and Dental Admission Test are marks of the American Dental Association. Parallax is not affiliated with or endorsed by the ADA. Every item is generated by the app; none is taken from the DAT.';

function testLearn(t, PX, def) {
  t.section('form: learn');
  const L = PX.ex.learn('form');
  t.ok(L && typeof L === 'object', 'learn data is registered');
  if (!L) return;
  t.ok(typeof L.goal === 'string' && L.goal.length > 10 && L.goal.length <= 120, 'a one-line goal');
  t.ok(Array.isArray(L.parts) && L.parts.length >= 3 && L.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  // the teaching template (CONTRACT-v1.2 D; note D2 §3.0 C, §3.5, §3.9 item 1)
  t.ok(Array.isArray(L.rules) && L.rules.length >= 2 && L.rules.length <= 4 && L.rules.every((r) => typeof r === 'string' && r.length > 20 && r.length <= 140), 'a rules card of 2–4 short rules');
  t.ok((L.strategies || []).some((x) => x.id === L.strategyFirst) && L.strategies.find((x) => x.id === L.strategyFirst).steps.length === 3, `the strategy card before Try 1 exists, with three steps (${L.strategyFirst})`);
  // 1.4 (a fresh player read about 470 words from How to play to the first right answer, about two minutes): what How to play and
  // the rules card take from learn.js stays short, so the path to the first answer reads well under two minutes at 230 words a
  // minute (How to play adds its own lines: the format note, the bet, the keys)
  const words = (s) => (String(s || '').match(/[A-Za-zÀ-ÿ0-9®’'–-]+/g) || []).length;
  const wParts = L.parts.reduce((a, p) => a + words(p.label) + words(p.text), 0), wStrat = (L.strategies || []).reduce((a, s) => a + words(s.title) + words(s.text), 0);
  const wHow = words(L.goal) + wParts + wStrat + words(L.bridge), wRules = L.rules.reduce((a, r) => a + words(r), 0);
  t.ok(words(L.goal) <= 12 && wParts <= 70 && wRules <= 32 && wHow <= 185, `How to play's own words ${wHow} (goal ${words(L.goal)}, parts ${wParts}, ways to solve it ${wStrat}, the bridge with the ADA line ${words(L.bridge)}; at most 185) and the rules card's ${wRules} (at most 32)`);
  // 1.4 elite levels: every elite kind (item.task, gen.js eliteTask) has its goal line, one short line that says what is new
  const ET = ['elite-chain', 'elite-faces', 'elite-compound', 'elite-below'];
  t.ok(L.goals && ET.every((k) => typeof L.goals[k] === 'string' && /^Elite: /.test(L.goals[k]) && L.goals[k].length <= 80) && /from below/.test(L.goals['elite-below']) && Object.keys(L.goals).every((k) => ET.includes(k)),
    'each elite kind has a goal line of its own (from below named), and no other goal replaces the ordinary one');
  t.eq(L.minutes, 3, 'the offer card says about three minutes (the worked example included)');
  const valid = (p) => PX.ex.validParams(def, p) === true;
  t.ok(Array.isArray(L.demo) && L.demo.length === 1 && valid(L.demo[0].params) && Number.isInteger(L.demo[0].seed), 'one demo item with valid params');
  const demoItem = def.generate(PX.rng(L.demo[0].seed), L.demo[0].params);
  t.ok(def.validate(demoItem) === true && !demoItem.fallback && demoItem.solid.kind === 'box', `demo seed ${L.demo[0].seed} gives a valid box`);
  t.ok(PX.ex.difficulty(def, L.demo[0].params) === PX.ex.minDifficulty(def), 'the Watch is at the starter band (the easiest level)');
  t.ok(Array.isArray(L.practice) && L.practice.length === 4 && L.practice.every((e) => e && valid(e.params) && Number.isInteger(e.seed)), 'four Try items, each { params, seed }');
  if (!Array.isArray(L.practice) || L.practice.length !== 4) return;
  const P = L.practice.map((e) => e.params), items = L.practice.map((e) => def.generate(PX.rng(e.seed), e.params));
  // a worked example before the Try item that brings the first new feature (note D2 addendum C change 4):
  // version 3's plain kind (no marks, fold lines drawn plain), on a sister item whose two solids of another
  // kind each show a face the pattern lacks (the ✗ of its second caption)
  const otherSeen = (it) => {
    const keys = new Set(it.solid.faces.map((_, f) => def.lib.shapeKey(it.solid, f)));
    return it.options.filter((o) => o.solid.kind !== it.solid.kind).every((o) => { const c = def.lib.facing(o.solid, o.view); return o.solid.faces.some((_, g) => c[g] >= def.lib.SEEN && !keys.has(def.lib.shapeKey(o.solid, g))); });
  };
  const twoKinds = (it) => it.marks.every((m) => !m) && it.options.filter((o) => o.solid.kind !== it.solid.kind).length === 2;
  const exE = L.practice[2].example, xe = exE && def.generate(PX.rng(exE.seed), L.practice[2].params);
  t.ok(!!xe && Number.isInteger(exE.seed) && exE.seed !== L.practice[2].seed && def.validate(xe) === true && !xe.fallback && twoKinds(xe) && otherSeen(xe) && xe.key !== items[2].key && L.practice.every((e, i) => i === 2 || e.example === undefined),
    `Try 3 (the plain kind) comes after a worked example on a sister item: no marks, two solids of another kind, each showing a face the pattern lacks (seed ${exE && exE.seed})`);
  t.ok(items.every((it) => def.validate(it) === true && !it.fallback), 'every Try item is valid and no fallback');
  t.ok(P[0].marks === 0 && P[1].marks === 0 && items[0].solid.kind === 'box' && items[1].solid.kind !== 'box', 'Try 1 (a box) and Try 2 (a prism) are at the starter band');
  t.eq(P[2], { solid: 0, marks: 1, view: 0, foil: 0, task: 'tutorial' }, 'Try 3 is the plain kind (no marks; fold lines drawn plain)');
  t.ok(P[3].marks === 2 && items[3].marks.filter((m) => m === 1).length === 2, 'Try 4: the shaded kind (two shaded faces)');
  t.eq(L.practice[0].assist, { letters: true }, 'Try 1 has its second step done (the shaded face\'s neighbours numbered)');
  t.ok(L.practice[2].tip === 'plain' && L.practice[3].tip === 'shaded' && !L.practice[2].assist && !L.practice[3].assist, 'Try 3 and Try 4 bring their kinds with their tips');
  t.ok(twoKinds(items[2]) && otherSeen(items[2]), 'Try 3: two solids of another kind (each showing a face the pattern lacks) and one of the pattern\'s kind in other proportions');
  t.ok(['plain', 'shaded', 'apart', 'half', 'two', 'halves'].every((id, j) => { const x = (L.tips || []).find((tp) => tp.id === id); return x && x.when.dim === 'marks' && x.when.levels.join() === String(j + 1); }), 'the kinds\' tips sit at their levels (plain 1, shaded 2, apart 3, the half marks 4–6)');
  const tipIds = new Set((L.tips || []).map((x) => x.id));
  t.ok(L.practice.every((e) => e.tip === undefined || tipIds.has(e.tip)), 'forced tips exist');
  t.eq(new Set(items.map((it) => it.key)).size, 4, `the Try answers sit in four different places (${items.map((it) => it.key + 1).join(', ')})`);
  // every kind of wrong solid in Try appears in the Watch item, except the mirror image, which the band
  // cannot have (one shade has no handedness): Try 3 brings it with its tip and its dotted corner
  const kindsOf = (it) => new Set(it.options.filter((o, i) => i !== it.key).map((o) => o.kind));
  const dk = kindsOf(demoItem), tk = new Set(items.flatMap((it) => [...kindsOf(it)]));
  t.ok([...tk].every((k) => dk.has(k) || k === 'mirror'), `every foil kind in Try (${[...tk].join(', ')}) is in the Watch item (${[...dk].join(', ')}), the mirror image apart`);
  t.ok(items.every((it, i) => !kindsOf(it).has('mirror') || i >= 2), 'mirror images appear only from Try 3 on');
  const ds = P.map((p) => PX.ex.difficulty(def, p));
  t.ok(ds.every((x, i) => i === 0 || x >= ds[i - 1] - 1e-9), `practice goes from easy to harder (${ds.map((x) => x.toFixed(2)).join(', ')})`);
  for (const tip of L.tips || []) {
    const tr = tip.when || {};
    // 1.4: a tip may trigger on an elite level (params.elite, 1 … the ladder's length; js/engine/elite.js) or on an elite solid's kind
    // (params.kind, set on elite items only)
    const eliteOk = tr.dim === 'elite' && def.elite && (tr.levels || []).length > 0 && tr.levels.every((l) => Number.isInteger(l) && l >= 1 && l <= def.elite.levels.length);
    const kindOk = tr.dim === 'kind' && def.extraParams.includes('kind') && (tr.levels || []).length > 0 && tr.levels.every((k) => def.lib.F2_KINDS.concat(def.lib.COMPOUND).includes(k));
    t.ok(tip.id && tip.text && tr.dim && (eliteOk || kindOk || def.dims.some((d) => d.key === tr.dim && (tr.levels || []).every((l) => l >= 0 && l < d.levels.length))), `tip ${tip.id} has a valid trigger`);
  }
  const isElite = (x) => x.when && (x.when.dim === 'elite' || x.when.dim === 'kind'), eliteTips = (L.tips || []).filter(isElite);
  const byLevel = eliteTips.filter((x) => x.when.dim === 'elite'), byKind = eliteTips.filter((x) => x.when.dim === 'kind');
  t.ok(eliteTips.length === 4 && (L.tips || []).slice(0, 4).every(isElite) && [1, 2, 3, 4, 5, 6].every((e) => byLevel.some((x) => x.when.levels.includes(e)))
    && def.lib.F2_KINDS.concat(def.lib.COMPOUND).every((k) => byKind.filter((x) => x.when.levels.includes(k)).length === 1),
    'elite tips come first: every elite level has one (the fold chain, from below) and every elite solid its own (more faces, compound solids; RV-items-1.4 L7)');
  t.ok((L.tips || []).length >= 3, 'just-in-time tips');
  t.eq((L.strategies || []).map((s) => s.id), ['imagery', 'analytic', 'switch'], 'strategy cards: imagery, analytic, when to switch');
  t.ok(L.strategies.every((s) => s.title && s.text && Array.isArray(s.steps) && s.steps.length >= 2 && s.when), 'every card has a title, a text, steps and when to use it');
  const caps = ['sizes', 'landmark', 'landmarkAlone', 'match', 'matchAlone', 'matchOut', 'halfCorner', 'matchHalf', 'exHalf', 'exMirror', 'exMatch', 'plainShape', 'plainShapeAll', 'plainSize', 'plainMatch', 'exLines', 'exOut', 'exOutSizes', 'exPlainMatch', 'whyOther', 'whyOtherAny', 'whyShape', 'whyShapeAny', 'whyMarks', 'whyMirror', 'assist', 'assistHalf'];
  t.ok(caps.every((k) => typeof (L.captions || {})[k] === 'string' && L.captions[k].length > 5), 'every caption the view plays is there');
  const all = JSON.stringify(L);
  t.ok(all.includes(ADA), 'the ADA line sits wherever the DAT is named');
  t.ok(!/\biq\b|smarter|intelligence|brain age|mastered|boost|raise your|score gain|predict/i.test(all), 'no IQ, "mastered", score-gain or prediction claims');
  // RV-claims-1.2 M5: one limit, which the exercise page's pattern knows (so it adds no second one), then the ADA line
  const limits = typeof L.bridge === 'string' ? (L.bridge.match(/not been shown|not been studied|has not measured|only modestly|grades or job|little or no/gi) || []).length : 0;
  t.ok(typeof L.bridge === 'string' && limits === 1 && /not been shown|not been studied|little or no|not established/i.test(L.bridge) && /American Dental Association/.test(L.bridge.slice(-260)), `a "where it is used" line with one limit (${limits}), then the ADA line`);
}

// v1.2 (fresh-player test): no tutorial item comes back as a rated item. Every learn.js item carries
// params.task 'tutorial'; lib.TUTORIAL holds exactly their stems' hashes; rated items at the tutorial's
// settings never have one of those stems, and an item whose first draw is not one is unchanged.
// v1.2 (fresh-player run, 19 Nov: one session dealt the same Missing View item twice): no stem twice in a session
// (the guard and its runs: js/ex/patviews/gen.js, tests/node/patviews.test.mjs). Every Form setting takes it: the
// second solid level's patterns repeat about once in 1,000 pairs of draws at one setting.
function testSession(t) {
  t.section('form: a session never shows a stem twice');
  const PX = t.context({ files: [...FILES, 'js/ex/views/gen.js', 'js/ex/patviews/gen.js'] }).PX, def = PX.ex.get('form'), L = def.lib;
  const all = PX.ex.enumerate(def);
  t.ok(all.every((p) => L.fewStems(p) === (p.solid === 1)), `fewStems (Section forms): wedges and pyramids only (${all.filter((p) => L.fewStems(p)).length} of ${all.length} settings)`);
  t.ok([1, 2, 3, 4, 5].every((s) => L.sigOf(s, all[s * 11]) === L.stemSig(def.generate(PX.rng(s), all[s * 11]))), 'sigOf gives the stem of the item the seed makes');
  const settings = all.filter((p) => p.solid === 1 && p.view === 2 && p.foil === 0 && p.marks <= 2);
  checkSessions(t, PX, def, settings, 10, 'form, the second solid (the fewest stems)', false);
}

function testTutorialRepeat(t, PX, def, id) {
  t.section(id + ': tutorial items do not come back');
  const L = PX.ex.learn(id), lib = def.lib, entries = [];
  (L.demo || []).forEach((d) => entries.push([d.params, d.seed]));
  (L.practice || []).forEach((e) => { entries.push([e.params, e.seed]); if (e.example) entries.push([e.example.params || e.params, e.example.seed]); });
  t.ok(entries.every(([p]) => p && p.task === 'tutorial'), 'every Watch, Try and worked-example item is marked task: tutorial');
  t.ok(def.extraParams.indexOf('task') >= 0, 'task is an extra parameter of the definition');
  const sigs = [...new Set(entries.map(([p, s]) => lib.stemSig(def.generate(PX.rng(s), p))))].sort((a, b) => a - b);
  t.eq([...lib.TUTORIAL].sort((a, b) => a - b), sigs, `lib.TUTORIAL is the tutorial items' stems (${sigs.length})`);
  let n = 0, repeats = 0, guarded = 0, changed = 0;
  const sets = entries.map(([p]) => { const q = Object.assign({}, p); delete q.task; return q; });
  for (const q of sets) for (let s = 1; s <= 300; s++) {
    n++;
    const raw = lib.generateRaw(PX.rng(s), q), it = def.generate(PX.rng(s), q);
    const hit = lib.TUTORIAL.indexOf(lib.stemSig(raw)) >= 0;
    if (hit) guarded++;
    if (lib.TUTORIAL.indexOf(lib.stemSig(it)) >= 0) repeats++;
    if (!hit && (lib.stemSig(it) !== lib.stemSig(raw) || it.key !== raw.key)) changed++;
  }
  t.eq(repeats, 0, `no rated item at the tutorial's settings has a tutorial stem (${n} items; ${guarded} first draws were redrawn)`);
  t.eq(changed, 0, 'an item whose first draw is not a tutorial stem is the same as before');
}

/* v1.2 wave 2 (W2-progress): per-item shortcut scores for tests/node/shortcut-levels.test.mjs */
export function shortcutScores(PX, def, item, params) {
  const out = itemScores(def.lib, item, def.lib.cleanParams(params || item.params));
  for (const k of Object.keys(out)) if (!out[k].info) delete out[k].info;
  return out;
}
// reported without a bound (DECISIONS): face shape at the band, plain and shaded kinds (the method), and
// proportions only (a partial strategy); a name bounded at other levels is judged there
export const SHORTCUT_EXEMPT = ['proportions only'];
