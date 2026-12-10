/* EX-17 Hole Punch: the hole-punching format on Fold's exact paper model (pure; ARCHITECTURE.md §5,
   docs/research/v1.1/R3-dat-pat.md §2.2, §3.4, §8.1).

   The task. A square sheet of 4 × 4 cells is folded two or three times, then punched once
   through every layer. Which of five unfolded sheets shows the holes? Each option is the 4 × 4
   grid of 16 positions with the holes filled; every option has the same number of holes.

   Model. Fold's own model (js/ex/fold/gen.js), run on a 4 × 4 sheet through the export block at
   the end of that file (lib.sheet(4, fn, hooks)): the same fold classes (H straight, C corner,
   D diagonal), the same rule that a flap lands inside the paper (so the paper never leaves the
   original square and is never turned over as a whole), the same punch rule (never on a crease,
   always through whole cells) and the same show-me states. Fold's ids, ratings and items do not
   change: Hole Punch is its own exercise with its own rating.
   Version 4 (v1.3; note D1 §2.4, §6.8) appends a fold type, creases through a row of positions (straight
   folds, at least one that matters on a line through the middle of a row of positions), beyond the test's
   usual range. Fold's model and check keep creases on grid lines, so those items have their own model and
   independent check in this file (hfAttempt, hfCheck), on the same item shape and the same foil choice.

   Two or three folds, as the official rules ask (every item has more than one fold; R3 §2.2), and
   below them the starter band (v1.2; note D2 §3.6): one fold that matters, so two holes, labelled
   "1 (starter)" because it lies outside the format. With one fold the key is {punch, its twin
   across the crease}, so "a hole under the punch" and "symmetric about the crease" cannot both be
   held near chance: crease symmetry is the band's method (taught, reported), at least one foil is
   symmetric about the crease without the punch hole, and the rest share the punch hole.

   Foils. Fold's neighbouring problems (a fold unfolded across a wrong line, two wrong lines, two
   folds in the wrong order, the punch one cell away, mirrors), widened for the small sheet with
   every other line for one unfolding, "the punch at another place" (the true holes of a punch at
   any other cell with as many layers) and its mirrors, and "the answer turned". Five options
   (prep sources describe four or five; R3 §2.2): a fifth leaves room to match both rules above
   when only one fold matters. The four foils are chosen against the cheap rules below, so that
   each lands on the key about one time in five:
   - "a hole under the punch": the key always has one (the bottom layer there never moves), so
     as many foils as possible share it, and at least one;
   - "most symmetric about the first crease" and "most symmetric about any axis of the sheet":
     the key's rank meets a random target, and a fully symmetric key gets as many equally
     symmetric foils as possible, and at least one;
   - "most like the others" / "odd one out" (total Hamming distance): a random target rank.
   With one fold that matters, the two capped rules share the foils (two each at best), so those
   items sit near one in three; the pool stays within chance + 10 points (node test).
   Version 4 (v1.3; RV-items-1.2 H1): the same holds in every full combination but five (node test,
   testEveryCell and SCOPED_CELLS; DECISIONS). Where the holes sit (the punch's colour, one colour,
   distance from the centre, holes side by side, spread), how like the others a sheet is, its nearest
   neighbour and the hole under the punch are held as above; the pool adds one hole one cell off in
   every direction, a key tied at a cue's top or bottom pays for the cheap answer's share there, and an
   attempt whose foils still leave the key at a cue's top or bottom against its target fails with that
   share (standsOut), so other folds and a punch are drawn.

   Crease symmetry is the format's method, not a shortcut (the lead's decision after
   RV-dat-style-A §1; DECISIONS.md): keep the sheets with a hole under the punch, then take the
   one most symmetric about the drawn creases (summed). Prep courses teach it (R3 §3.4) and the
   analytic strategy card describes it; on a 4 × 4 sheet the true holes are often the only sheet
   that passes it, so no choice of foils could hide it. It finds the key in 89 % of items (node
   test, information only): every time when each crease is a mirror line of the key (6 % of
   items), 91 % with an idle fold (57 %), 84 % with a partial flap (37 %: a fold that matters but
   whose crease is only partly a mirror line of the key, as the other folds' unfoldings put holes
   off it). Partial flaps are where it fails, not idle folds (by idle folds 0 / 1 / 2: 87 / 92 /
   84 %), together with the levels that already rate hardest: three folds (83 %) and mixed folds
   (71 %). There the layers have to be tracked, which is the skill the exercise trains.

   Difficulty (hand-set; refit from pooled exports): folds 2–3 (0.9: on a 4 × 4 sheet with one
   punch every fold that matters doubles the holes and adds an unfolding step for each; Fold uses
   0.6 on its 8 × 8 sheet), type half / corner / diagonal / mixed (0.45, Fold's order: diagonal
   folds mixed with straight ones are hardest, Burte et al. 2018), folds that do not matter 0–2
   (−0.45; at most folds − 1). Base −1.85 for two folds that both matter: the easiest item (two
   straight folds, one of them missing the punch) is about 90 % right at θ = 0 with 5 options.
   The range is 2.7 logits, under the usual 4: the format allows at most three folds and one
   punch, so the level scale tops out sooner than Fold's.

   Item: { ex: 'patfold', v: 1, seed, params, key, n: 4, nOptions: 5, holes, folds, punches: [[i, j]],
   options, why, steps } with folds, steps and why exactly as in Fold (cells [column, row], steps[k]
   the state after k folds with outline, holes and faces). validate re-runs Fold's independent
   triangle re-simulation on the item (as a 4 × 4 Fold item; it checks every drawn step too, see
   Fold's checkSteps) and adds the PAT rules (one punch, two or three folds, five options, every
   hole on the 16 positions). */
(function (PX) {
  'use strict';

  var floor = Math.floor, abs = Math.abs, isArray = Array.isArray, isInt = Number.isInteger;
  var INF = Infinity, EPS = 1e-9;
  var SIZE = 4;
  var FOLDS = [1, 2, 3]; // level 0 (v1.2): the starter band, one fold
  // Fold's four types (half: straight folds; corner; diagonal; mixed), then (v1.3, version 4; note D1 §2.4, §6.8) creases
  // through a row of positions: straight folds, at least one of them on a line through the middle of a row of
  // positions (a "half fold" in prep sources), appended so older codes keep their items, beyond the documented test
  // range (rare on the test, by the reports D1 read). The punch never sits on a crease, so no half holes.
  var TYPES = ['half', 'corner', 'diagonal', 'mixed', 'through positions'], HALF = 4;
  var IDLE = [0, 1, 2];
  // dim 'sheets' (version 3; note D1 addendum A.1 row 5): as on the official samples, wrong sheets may
  // have another hole count (a fold not undone, a hole missed, an extra hole or layer), two or three of the
  // four keep the key's count so a full unfold still decides (always two until RV-items-1.2 L2: the key's count
  // was then always the most common); 1.1's "every sheet at the key's count" stays as
  // the harder level, beyond the official samples. Counting the layers under the punch is the format's
  // own method there (reported, DECISIONS); the naive counts stay within chance + 10.
  var SHEETS = ['counts may differ', 'all at the key\'s count'], SHEETS_AT = [-0.4, 0];
  var LEVEL_TAGS = { folds: ['below', 'test', 'test'], type: ['test', 'test', 'test', 'test', 'beyond'], sheets: ['test', 'beyond'] };
  var NOPT = 5;
  var BASE = -1.85, STEP_FOLDS = 0.9, STEP_TYPE = 0.45, STEP_IDLE = -0.45;
  // Creases through positions rate as mixed folds (hand-set, to be refitted from pooled exports: straight creases, but
  // each moves the holes by an odd number of positions and edges the folded paper through positions), so the range
  // and every stored level stay as they were (no re-basing).
  var TYPE_AT = [0, STEP_TYPE, 2 * STEP_TYPE, 3 * STEP_TYPE, 3 * STEP_TYPE];
  // The starter band (v1.2; note D2 §3.6, §3.8): one fold that matters, Δ = −1.3 against two folds that
  // both matter (hand-set, to be refitted from pooled exports), so the floor moves from −2.3 (two folds,
  // one idle) to −3.15. Older combinations keep their exact difficulty.
  var BAND_DELTA = -1.3;
  var AXES = [{ k: 'v', c: SIZE / 2 }, { k: 'h', c: SIZE / 2 }, { k: 'd', c: 0 }, { k: 'a', c: SIZE }];

  function foldLib() {
    var d = PX.ex.get('fold');
    if (!d || !d.lib || typeof d.lib.sheet !== 'function') throw new Error('patfold needs js/ex/fold/gen.js (with its v1.1 export block) loaded first');
    return d.lib;
  }

  function normParams(params) {
    var p = {};
    [['folds', FOLDS], ['type', TYPES], ['idle', IDLE], ['sheets', SHEETS]].forEach(function (d) {
      var v = params ? params[d[0]] : 0;
      p[d[0]] = isInt(v) && v >= 0 && v < d[1].length ? v : 0;
    });
    return p;
  }
  // Fold's params: its folds levels are [1, 2, 3, 4, 5], so 1, 2 and 3 folds are its indices 0, 1 and 2.
  function foldParams(p) { return { folds: p.folds, type: p.type, punches: 0, idle: p.idle }; }
  function idleOf(p) { return Math.min(IDLE[p.idle], FOLDS[p.folds] - 1); }
  // As in Fold: one fold cannot mix, so a one-fold "mixed" item is a diagonal fold and rates as one.
  function difficulty(params) {
    var p = normParams(params), type = p.folds === 0 && p.type === 3 ? 2 : p.type;
    return BASE + (p.folds === 0 ? BAND_DELTA : STEP_FOLDS * (p.folds - 1)) + TYPE_AT[type] + STEP_IDLE * idleOf(p) + SHEETS_AT[p.sheets];
  }
  function rint(r, n) { return floor(r.next() * n); }
  function rankCost(t, lo, hi) { return t < lo ? lo - t : t > hi ? t - hi : 0; }
  // v1.3 (version 4): a key tied at a cue's top or bottom meets every target inside its tie range, but the cheap
  // answer there still picks it 1 time in (ties + 1); where the target asks for another rank that share costs.
  function tieCost(t, rg, nf) {
    return (rg[0] === 0 && rg[1] < nf && t > 0 ? 1 / (rg[1] + 1) : 0) + (rg[1] === nf && rg[0] > 0 && t < nf ? 1 / (nf - rg[0] + 1) : 0);
  }

  /* ---------- the foil hooks (run inside lib.sheet(4, …), so N = 4 there) ---------- */

  var api = null; // the sheet API of the current lib.sheet call
  var bandNow = false; // the attempt in progress is on the starter band (one fold)
  var diffNow = false; // the attempt in progress lets wrong sheets have another hole count (dim 'sheets' 0)
  var checkN = 0; // during check: the options Fold's own check sees (those at the key's count)

  // Widens Fold's pool with neighbouring problems that a 4 × 4 sheet needs: "the punch at another
  // place" (the true holes of a punch at any other cell of the folded paper with as many layers;
  // layersAt lists the original cells lying there) and its mirrors across the sheet's axes, and
  // "the answer turned" (the paper turned a quarter or half turn, which the rules exclude).
  function turnCell(c, q) {
    var i = c[0], j = c[1], m = SIZE - 1;
    return q === 1 ? [m - j, i] : q === 2 ? [m - i, m - j] : [j, m - i];
  }
  function widenPool(ctx, pool) {
    var A = api, size = ctx.key.length, seen = {}, P = ctx.punches[0];
    function add(cells, why) {
      var m = A.maskOf(cells);
      if (!m || A.popcount(m[0]) + A.popcount(m[1]) !== size) return;
      var k = A.maskKey(m);
      if (seen[k]) return;
      seen[k] = true;
      pool.push({ mask: m, why: why });
    }
    seen[A.maskKey(ctx.keyMask)] = true;
    pool.forEach(function (f) { seen[A.maskKey(f.mask)] = true; });
    // Every wrong line for one unfolding (Fold tries parallel lines 1–3 cells away and lines
    // through the crease's middle; a 4 × 4 sheet needs them all to find enough sheets).
    var F = ctx.folds.length, order = [], k, kind, c;
    for (k = F - 1; k >= 0; k--) order.push(k);
    for (k = 0; k < F; k++) {
      for (kind = 0; kind < 4; kind++) {
        var kk = 'vhda'.charAt(kind), lo = kk === 'd' ? -SIZE + 1 : 1, hi = kk === 'a' ? 2 * SIZE - 1 : kk === 'd' ? SIZE - 1 : SIZE - 1;
        for (c = lo; c <= hi; c++) {
          var L0 = ctx.folds[k].line;
          if (L0.k === kk && L0.c === c) continue;
          var alt = {};
          alt[k] = { k: kk, c: c };
          var m = A.unfoldMask([P], ctx.steps, order, size, alt);
          if (m) add(A.maskCells(m), 'fold ' + (k + 1) + ' unfolded across another line');
        }
      }
    }
    for (var j = 0; j < SIZE; j++) {
      for (var i = 0; i < SIZE; i++) {
        if (i === P[0] && j === P[1]) continue;
        var lay = ctx.layersAt([i, j]);
        if (lay.length !== size) continue;
        add(lay, 'the holes of a punch at another place');
        AXES.forEach(function (ax) {
          add(lay.map(function (c) { return A.mirrorCell(ax.k, c[0], c[1]); }), 'the holes of a punch at another place, mirrored');
        });
      }
    }
    for (var q = 1; q <= 3; q++) add(ctx.key.map(function (c) { return turnCell(c, q); }), 'the answer turned');
    // A hole one cell off (any hole but the punch's, so the sheet keeps the hole under the punch). v1.2 (RV-items-1.2
    // H1) moved it along a diagonal only, where every true hole has the punch cell's checkerboard colour (diagonal
    // creases keep a cell's colour), so the colour is kept; v1.3 (version 4) moves it in any of the eight directions
    // for every key: sheets a little farther from the centre or nearer, more or less spread, touching or not, on the
    // punch's colour or not, so the cues on where the holes sit can rank the key anywhere (the folds alone often
    // leave no wrong sheet beyond the key on them)
    ctx.key.forEach(function (c, ci) {
      if (c[0] === P[0] && c[1] === P[1]) return;
      [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nc = [c[0] + d[0], c[1] + d[1]];
        if (nc[0] < 0 || nc[1] < 0 || nc[0] >= SIZE || nc[1] >= SIZE) return;
        add(ctx.key.map(function (x, xi) { return xi === ci ? nc : x; }), 'a hole one cell off');
      });
    });
    if (diffNow) diffPool(ctx, pool, seen);
    return pool;
  }
  // Wrong sheets with another hole count (dim 'sheets' 0), the errors the official explanations name: a
  // fold not unfolded, a hole missed, an extra hole, a layer counted that is not there (the holes
  // reflected across a crease that misses them as well).
  function diffPool(ctx, pool, seen) {
    var A = api, size = ctx.key.length, P = ctx.punches[0], F = ctx.folds.length, k;
    function add(cells, why) {
      var m = A.maskOf(cells);
      if (!m) return;
      var n = A.popcount(m[0]) + A.popcount(m[1]);
      if (n === size || n !== cells.length || n < 1) return;
      var key = A.maskKey(m);
      if (seen[key]) return;
      seen[key] = true;
      pool.push({ mask: m, why: why, diff: true });
    }
    var order = [];
    for (k = F - 1; k >= 0; k--) order.push(k);
    for (k = 0; k < F; k++) {
      var m = A.unfoldMask([P], ctx.steps, order.filter(function (x) { return x !== k; }), 64);
      if (m) add(A.maskCells(m), 'fold ' + (k + 1) + ' not unfolded');
      var L = ctx.folds[k].line, extra = ctx.key.slice();
      ctx.key.forEach(function (c) { var rc = A.reflCell(L, c[0], c[1]); if (rc[0] >= 0 && rc[1] >= 0 && rc[0] < SIZE && rc[1] < SIZE && !extra.some(function (e) { return e[0] === rc[0] && e[1] === rc[1]; })) extra.push(rc); });
      add(extra, 'a layer counted at fold ' + (k + 1) + ' that is not there');
    }
    var r = ctx.r, srcs = [ctx.key].concat(pool.filter(function (f) { return !f.diff; }).slice(0, 6).map(function (f) { return A.maskCells(f.mask); }));
    srcs.forEach(function (src, si) {
      for (var t = 0; t < (si ? 1 : 3); t++) {
        var gone = rint(r, src.length), drop = src.filter(function (_, i) { return i !== gone; });
        if (drop.length === size - 1) add(drop, 'a hole missed');
        var base = src[rint(r, src.length)], d = [[1, 0], [-1, 0], [0, 1], [0, -1]][rint(r, 4)], nc = [base[0] + d[0], base[1] + d[1]];
        if (nc[0] >= 0 && nc[1] >= 0 && nc[0] < SIZE && nc[1] < SIZE && !src.some(function (c) { return c[0] === nc[0] && c[1] === nc[1]; })) add(src.concat([nc]), 'an extra hole');
      }
    });
  }

  // Scores of one hole set for the shortcut heuristics.
  function features(A, m, line1, punchMask) {
    var sa = 0;
    for (var a = 0; a < AXES.length; a++) { var s = A.symMask(m, AXES[a]); if (s > sa) sa = s; }
    return { s1: A.symMask(m, line1), sa: sa, up: (m[0] & punchMask[0]) === punchMask[0] && (m[1] & punchMask[1]) === punchMask[1] ? 1 : 0 };
  }
  // The key's place among the options on a "larger is better" score: [above, above + ties].
  function rankRange(keyV, vals) {
    var above = 0, tie = 0;
    for (var q = 0; q < vals.length; q++) { if (vals[q] > keyV + EPS) above++; else if (abs(vals[q] - keyV) <= EPS) tie++; }
    return [above, above + tie];
  }

  // v1.2 (RV-items-1.2 H1, L2): cues on where the holes sit that need no folding, each held at a random target
  // rank for the key (both directions): the share of holes on the punch cell's checkerboard colour (a crease on
  // a diagonal keeps a cell's colour, so with diagonal folds every true hole has it: there as many foils as
  // possible share it, as the hole under the punch is shared), how one-coloured a sheet is, how far the holes'
  // centre lies from the sheet's centre, how many holes touch side by side, and how far they spread.
  // v1.3 (version 4; RV-items-1.2 H1): the shared colour weighs 30 (10 in 1.2: two foils shared it, so "every hole on
  // the punch's colour" found the key a third of the time with slanted creases), a two-coloured key gets a cap from
  // below (W_FLOOR), a key tied at a cue's top or bottom pays for the cheap answer's share (tieCost), the hole under
  // the punch weighs 40 (20: in items with idle folds, whose wrong unfoldings change nothing, two foils had it), and
  // the random search takes twice as many tries.
  var NCUE = 5, CUE_W = [1.2, 1, 1.2, 1.2, 1], W_COLOUR = 30, W_FLOOR = 12, W_TWIN = 1, W_SYM = 1.5;
  function cueVals(cells, P) {
    var n = cells.length, on = 0, even = 0, cx = 0, cy = 0, adj = 0, x0 = INF, x1 = -INF, y0 = INF, y1 = -INF, has = {};
    cells.forEach(function (c) { has[c[0] + ',' + c[1]] = 1; });
    cells.forEach(function (c) {
      if ((c[0] + c[1]) % 2 === (P[0] + P[1]) % 2) on++;
      if ((c[0] + c[1]) % 2 === 0) even++;
      cx += c[0] + 0.5; cy += c[1] + 0.5;
      if (has[(c[0] + 1) + ',' + c[1]]) adj++;
      if (has[c[0] + ',' + (c[1] + 1)]) adj++;
      if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1];
    });
    var h = SIZE / 2;
    return [on / n, Math.max(even, n - even) / n, Math.round(Math.hypot(cx / n - h, cy / n - h) * 1e6) / 1e6, adj, (x1 - x0) + (y1 - y0)];
  }

  function selectFoils(r, keyCells, keyMask, pool, nf, line1, relaxed, punchMask) {
    var A = api;
    if (pool.length < nf) return null;
    var K = features(A, keyMask, line1, punchMask), P0 = A.maskCells(punchMask)[0], KC = cueVals(keyCells, P0);
    pool.forEach(function (f) {
      var ft = features(A, f.mask, line1, punchMask);
      f.s1 = ft.s1; f.sa = ft.sa; f.up = ft.up;
      f.dk = A.hamming(f.mask, keyMask);
      f.cv = cueVals(A.maskCells(f.mask), P0);
      f.n = A.popcount(f.mask[0]) + A.popcount(f.mask[1]);
    });
    // Random target ranks (0 = the key scores best) for the rank heuristics; capped ones (the key
    // already has the largest possible score: the hole under the punch, full symmetry) want as
    // many ties as possible instead, and at least one: a key that alone has the punch hole or
    // alone is fully symmetric is rejected (the attempt fails and another fold is drawn). Where
    // the capped heuristics compete for the three foils (one fold that matters), a random tilt
    // decides which one gets the extra tie, so neither is favoured over the pool.
    var tc = rint(r, nf + 1), ts1 = rint(r, nf + 1), tsa = rint(r, nf + 1), tilt = rint(r, 2) * 0.6, tmost = rint(r, nf + 1), tfew = rint(r, nf + 1);
    var tq = [], tcc = rint(r, nf + 1), ttw = rint(r, nf + 1);
    for (var qi = 0; qi < NCUE; qi++) tq.push(rint(r, nf + 1));
    // where counts may differ, one or two wrong sheets have another count (v1.2, RV-items-1.2 L2: with always two,
    // the key's count was always the most common one, a third of the time right; one sheet off, three in five)
    var ndWant = diffNow ? (r.next() < 0.6 ? 1 : 2) : 0;
    var nKey = keyCells.length, diffs = pool.filter(function (f) { return f.diff; }).length;
    if (diffNow && (diffs < ndWant || pool.length - diffs < nf - ndWant)) return null;
    var cap1 = K.s1 > 1 - EPS, capA = K.sa > 1 - EPS;
    var wU = 40 + tilt, wS = 20.6 - tilt;
    var best = null, bestCost = INF, n = pool.length, idx = new Array(nf);
    var tries = n <= 9 ? 480 : diffNow ? 1800 : 1200;
    for (var t = 0; t < tries; t++) {
      // nf distinct random pool entries
      for (var q = 0; q < nf; q++) {
        var v, dup;
        do { v = rint(r, n); dup = false; for (var w = 0; w < q; w++) if (idx[w] === v) dup = true; } while (dup);
        idx[q] = v;
      }
      var opt = idx.map(function (i2) { return pool[i2]; });
      var nd = 0;
      for (q = 0; q < nf; q++) if (opt[q].diff) nd++;
      if (nd !== ndWant) continue; // counts may differ: one to three wrong sheets with another count
      // total Hamming distance of every option to the others ("most like the others")
      var tot = [0], near = [INF], q2, w2;
      for (q2 = 0; q2 < nf; q2++) { tot[0] += opt[q2].dk; tot.push(opt[q2].dk); near[0] = Math.min(near[0], opt[q2].dk); near.push(opt[q2].dk); }
      for (q2 = 0; q2 < nf; q2++) for (w2 = q2 + 1; w2 < nf; w2++) { var d = A.hamming(opt[q2].mask, opt[w2].mask); tot[q2 + 1] += d; tot[w2 + 1] += d; if (d < near[q2 + 1]) near[q2 + 1] = d; if (d < near[w2 + 1]) near[w2 + 1] = d; }
      var below = 0, tie = 0;
      for (q2 = 1; q2 <= nf; q2++) { if (tot[q2] < tot[0]) below++; else if (tot[q2] === tot[0]) tie++; }
      var r1 = rankRange(K.s1, opt.map(function (f) { return f.s1; }));
      var ra = rankRange(K.sa, opt.map(function (f) { return f.sa; }));
      var ups = 0;
      for (q2 = 0; q2 < nf; q2++) ups += opt[q2].up;
      if (!ups || (cap1 && !r1[1]) || (capA && !ra[1])) continue;
      if (bandNow && !opt.some(function (f) { return f.s1 > 1 - EPS && !f.up; })) continue; // the band's crease-symmetric sheet without the punch hole
      // The starter band (one fold): the key is the punch and its twin across the crease, so a hole
      // under the punch and symmetry about the crease cannot both be held near chance (each foil has
      // one of them at most). Crease symmetry is the format's method there (DECISIONS, PLAN Defaults):
      // at least one foil is symmetric about the crease without the punch hole, and the rest share
      // the punch hole (note D2 §3.6), so "a hole under the punch" stays near one in four.
      var cnt = diffNow ? (function () {
        var c = opt.map(function (f) { return A.popcount(f.mask[0]) + A.popcount(f.mask[1]); });
        var rm = rankRange(nKey, c), rf = rankRange(-nKey, c.map(function (x) { return -x; }));
        return rankCost(tmost, rm[0], rm[1]) + rankCost(tfew, rf[0], rf[1]);
      })() : 0;
      var cue = 0, cueCap = 0;
      for (var ci = 0; ci < NCUE; ci++) {
        var cv = opt.map(function (f) { return f.cv[ci]; });
        if (ci < 2 && KC[ci] > 1 - EPS) { var same1 = 0; for (q2 = 0; q2 < nf; q2++) if (cv[q2] > 1 - EPS) same1++; cueCap += (ci ? CUE_W[ci] * 4 : W_COLOUR) / (1 + same1); }
        // v1.3 (version 4): a key of two colours in equal parts (a straight half fold's punch and twin) is the least
        // one-coloured a sheet can be, so as many foils as possible are too (a cap from below)
        else if (ci === 1 && KC[1] < 0.5 + EPS) { var same0 = 0; for (q2 = 0; q2 < nf; q2++) if (cv[q2] < 0.5 + EPS) same0++; cueCap += W_FLOOR / (1 + same0); }
        else { var rc = rankRange(KC[ci], cv); cue += CUE_W[ci] * (rankCost(tq[ci], rc[0], rc[1]) + tieCost(tq[ci], rc, nf)); }
      }
      // the sheet with the nearest neighbour ("it has a twin"): the key, a near miss of every foil, had it
      var rtw = rankRange(-near[0], near.slice(1).map(function (x) { return -x; }));
      cue += W_TWIN * rankCost(ttw, rtw[0], rtw[1]);
      if (diffNow) { // how many sheets share each count
        var cs = {}; cs[nKey] = 1;
        for (q2 = 0; q2 < nf; q2++) cs[opt[q2].n] = (cs[opt[q2].n] || 0) + 1;
        var rcc = rankRange(cs[nKey], opt.map(function (f) { return cs[f.n]; }));
        cue += 1.5 * rankCost(tcc, rcc[0], rcc[1]);
      }
      var cost = cueCap + (bandNow ? 0.6 : 1) * cue + cnt + rankCost(tc, below, below + tie)
        + (bandNow ? 0 : cap1 ? wS / (1 + r1[1]) : W_SYM * rankCost(ts1, r1[0], r1[1]))
        + (capA ? wS / (1 + ra[1]) : W_SYM * rankCost(tsa, ra[0], ra[1]))
        + wU / (1 + ups);
      if (cost < bestCost - EPS) { bestCost = cost; best = opt; }
    }
    if (best && !relaxed && standsOut(r, best, KC, tq, tc, ttw)) return null;
    return best;
  }
  // v1.3 (version 4; RV-items-1.2 H1, DECISIONS 22 and 26 Nov): where the pool cannot give the key the rank its
  // random target asked for on a cue that needs no folding, and the miss leaves the key at that cue's top or bottom
  // (alone, or tied with too few foils), the attempt fails with the cheap answer's hit there (1 alone, 1/2 tied
  // with one foil, …) and other folds and a punch are drawn. Such keys come from the folds themselves: two slanted
  // creases through the centre leave the true holes round the centre and on the punch's checkerboard colour, a
  // straight half fold leaves the two holes two-coloured, so the wrong sheets cannot match them. Cues: where the
  // holes sit (the punch's colour, one colour, distance from the centre, holes side by side, spread), how like the
  // others the sheet is, the nearest neighbour, and the hole under the punch (every key has it: its rank is the
  // foils sharing it). Ranks count the options above the key on "larger is better" ([above, above + ties]).
  function standsOut(r, opt, KC, tq, tc, ttw) {
    var A = api, nf = opt.length, h = 0, q, w;
    function miss(t, rg, top, bottom) { // the key at the top or bottom (alone or tied) where the target t asked for another rank
      var hit = 1 / (rg[1] - rg[0] + 1);
      if (hit <= 1 / (nf + 1) + EPS) return; // every option tied: the cheap answer is at chance
      if (top && rg[0] === 0 && t > 0 && hit > h) h = hit;
      if (bottom && rg[1] === nf && t < nf && hit > h) h = hit;
    }
    for (var ci = 0; ci < NCUE; ci++) miss(tq[ci], rankRange(KC[ci], opt.map(function (f) { return f.cv[ci]; })), true, true);
    var tot = [0], near = [INF];
    for (q = 0; q < nf; q++) { tot[0] += opt[q].dk; tot.push(opt[q].dk); near[0] = Math.min(near[0], opt[q].dk); near.push(opt[q].dk); }
    for (q = 0; q < nf; q++) for (w = q + 1; w < nf; w++) { var d = A.hamming(opt[q].mask, opt[w].mask); tot[q + 1] += d; tot[w + 1] += d; if (d < near[q + 1]) near[q + 1] = d; if (d < near[w + 1]) near[w + 1] = d; }
    // "most like the others" ranks the key by the smallest total distance: [below, below + ties] on −tot
    miss(tc, rankRange(-tot[0], tot.slice(1).map(function (x) { return -x; })), true, true);
    miss(ttw, rankRange(-near[0], near.slice(1).map(function (x) { return -x; })), true, false);
    // the hole under the punch has no target of its own: three cue targets summed (uniform again, and no extra
    // draw, so an item with no miss is the same as in version 3)
    var ups = 0;
    for (q = 0; q < nf; q++) ups += opt[q].up;
    miss((tq[0] + tq[2] + tq[4]) % (nf + 1), [0, ups], true, false);
    return h > 0 && r.next() < h;
  }
  var HOOKS = { pool: widenPool, select: selectFoils, nOptions: function () { return checkN || NOPT; } };

  /* ---------- creases through positions (v1.3, version 4: type 4; note D1 §2.4, §6.8) ----------
     Fold's model lays creases on grid lines and its check cuts every cell into four triangles, which a crease
     through the middle of a row of positions would split; so these items have a model of their own here, on the
     same item shape (folds, punches, options, why, steps), drawn by the same view. Every fold is straight (class
     H): a vertical or horizontal line at a multiple of ½ inside the paper's current rectangle, the flap laid on
     top and landing inside the rest (so the folded paper stays a rectangle, never turned over), the flap at least
     two cells; at least one fold that matters runs through a row of positions. Reflections across such lines map
     positions to positions; a position on a crease is folded in half there, and, as in Fold, the punch goes only
     through whole, uncreased layers, so no half holes. Generator: every cell's centre (Fold's own bookkeeping, in
     this file); check: an independent simulation of 8 × 8 half-cell squares (hfCheck). Foils: Fold's kinds of
     mistakes (a crease unfolded across another line, the nearest grid line above all; two creases; two folds in the
     wrong order; the punch one cell away; mirrors), then widenPool and the same selection as every other item. */
  function hfRect(b) { return [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; }
  function hfIsHalf(c) { return abs(c * 2 - Math.round(c * 2)) < EPS && abs(c - Math.round(c)) > EPS; }
  // Affine maps p → m·p + t (signed permutation matrices), as Fold's faces use them.
  var HF_ID = { m: [1, 0, 0, 1], t: [0, 0] };
  function hfRefl(L) { return L.k === 'v' ? { m: [-1, 0, 0, 1], t: [2 * L.c, 0] } : { m: [1, 0, 0, -1], t: [0, 2 * L.c] }; }
  function hfMap(T, p) { var m = T.m; return [m[0] * p[0] + m[1] * p[1] + T.t[0], m[2] * p[0] + m[3] * p[1] + T.t[1]]; }
  function hfCompose(A2, B) { // A2 after B
    var a = A2.m, b = B.m;
    return { m: [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]],
      t: [a[0] * B.t[0] + a[1] * B.t[1] + A2.t[0], a[2] * B.t[0] + a[3] * B.t[1] + A2.t[1]] };
  }
  function hfInvert(T) { var m = T.m, mi = [m[0], m[2], m[1], m[3]]; return { m: mi, t: [-(mi[0] * T.t[0] + mi[1] * T.t[1]), -(mi[2] * T.t[0] + mi[3] * T.t[1])] }; }
  function hfDet(T) { return T.m[0] * T.m[3] - T.m[1] * T.m[2]; }
  function hfBox(P) {
    var b = [INF, INF, -INF, -INF];
    P.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
    return b;
  }

  // The generator's state: each cell's centre (cx, cy), the folds that moved it (mask), a crease through its centre
  // (creased), the paper's rectangle, and the centres after each fold (hist).
  function hfNew() {
    var n = SIZE * SIZE, st = { cx: [], cy: [], mask: [], creased: [], box: [0, 0, SIZE, SIZE], folds: [], hist: [] };
    for (var c = 0; c < n; c++) { st.cx.push((c % SIZE) + 0.5); st.cy.push(floor(c / SIZE) + 0.5); st.mask.push(0); st.creased.push(0); }
    st.hist.push({ cx: st.cx.slice(), cy: st.cy.slice() });
    return st;
  }
  function hfClone(st) {
    return { cx: st.cx.slice(), cy: st.cy.slice(), mask: st.mask.slice(), creased: st.creased.slice(), box: st.box.slice(), folds: st.folds.slice(), hist: st.hist.slice() };
  }
  // Every legal straight fold of the rectangle: a line at a multiple of ½ strictly inside it, either side moving;
  // the flap no wider than the rest (it lands on paper), at least two cells, and holding a cell centre off the
  // crease (a flap that could never be punched is not worth a panel). Weights: the middle fold (centreW), a crease
  // through positions (half, more while none has been drawn), and as in Fold a first fold over the whole shape
  // (first).
  function hfCands(st, centreW, halfW, first) {
    var b = st.box, out = [];
    ['v', 'h'].forEach(function (k) {
      var lo = k === 'v' ? b[0] : b[1], hi = k === 'v' ? b[2] : b[3], len = k === 'v' ? b[3] - b[1] : b[2] - b[0];
      for (var c2 = Math.round(lo * 2) + 1; c2 < Math.round(hi * 2); c2++) {
        var c = c2 / 2;
        for (var s = 0; s < 2; s++) {
          var m = s ? -1 : 1, fw = m > 0 ? hi - c : c - lo, sw = m > 0 ? c - lo : hi - c;
          if (fw > sw + EPS || fw * len < 2 - EPS) continue;
          var holds = false;
          for (var q = 0; q < st.cx.length && !holds; q++) {
            var v = m * ((k === 'v' ? st.cx[q] : st.cy[q]) - c);
            if (v > EPS && !st.creased[q]) holds = true;
          }
          if (!holds) continue;
          var half = c2 % 2 === 1, w = (abs(fw - sw) < EPS ? centreW : 1) * (half ? halfW : 1);
          if (first && abs(fw - sw) < EPS) w *= first;
          out.push({ line: { k: k, c: c }, move: m, half: half, w: w });
        }
      }
    });
    return out;
  }
  function hfApply(st, f, k) {
    var L = f.line, m = f.move, b = st.box;
    for (var q = 0; q < st.cx.length; q++) {
      var x = st.cx[q], y = st.cy[q], v = m * ((L.k === 'v' ? x : y) - L.c);
      if (v > EPS) {
        if (L.k === 'v') st.cx[q] = 2 * L.c - x; else st.cy[q] = 2 * L.c - y;
        st.mask[q] |= 1 << k;
      } else if (abs(v) < EPS) st.creased[q] = 1;
    }
    var prev = b.slice(), sta = b.slice();
    if (L.k === 'v') { if (m > 0) sta[2] = L.c; else sta[0] = L.c; } else if (m > 0) sta[3] = L.c; else sta[1] = L.c;
    var mov = L.k === 'v' ? (m > 0 ? [L.c, b[1], b[2], b[3]] : [b[0], b[1], L.c, b[3]]) : (m > 0 ? [b[0], L.c, b[2], b[3]] : [b[0], b[1], b[2], L.c]);
    st.box = sta;
    st.folds.push({ cls: 'H', line: { k: L.k, c: L.c }, move: m, half: f.half, prev: hfRect(prev), sta: hfRect(sta), mov: hfRect(mov),
      seg: L.k === 'v' ? [[L.c, prev[1]], [L.c, prev[3]]] : [[prev[0], L.c], [prev[2], L.c]] });
    st.hist.push({ cx: st.cx.slice(), cy: st.cy.slice() });
  }
  // Positions of the folded paper that may be punched: the cell wholly inside the rectangle, every layer under it
  // a whole cell with no crease through its centre.
  function hfPunchable(st) {
    var b = st.box, at = {}, out = [];
    for (var q = 0; q < st.cx.length; q++) { var kk = (st.cx[q] - 0.5) + ',' + (st.cy[q] - 0.5); (at[kk] = at[kk] || []).push(q); }
    for (var j = 0; j < SIZE; j++) for (var i = 0; i < SIZE; i++) {
      if (i < b[0] - EPS || i + 1 > b[2] + EPS || j < b[1] - EPS || j + 1 > b[3] + EPS) continue;
      var lay = at[i + ',' + j];
      if (!lay) continue;
      var ok = true, mask = 0;
      lay.forEach(function (q2) { if (st.creased[q2]) ok = false; mask |= st.mask[q2]; });
      if (ok) out.push({ cell: [i, j], layers: lay, mask: mask });
    }
    return out;
  }
  // Folds one by one, depth first with backtracking (at most 150 folds tried); the last state must hold a punch
  // whose layers make exactly `need` folds matter, a crease through positions among them, within `cap` holes.
  function hfChoose(r, F, idle, cap) {
    var g = { r: r, F: F, need: F - idle, cap: cap, budget: 150, centreW: idle > 0 ? 1 : 3 };
    return hfStep(g, hfNew(), 0);
  }
  function hfPunches(g, st) {
    var halfMask = 0;
    st.folds.forEach(function (f, k) { if (f.half) halfMask |= 1 << k; });
    return hfPunchable(st).filter(function (v) { return bitCount(v.mask) === g.need && (v.mask & halfMask) && v.layers.length <= g.cap; });
  }
  function bitCount(x) { var n = 0; while (x) { n += x & 1; x >>>= 1; } return n; }
  function hfStep(g, st, k) {
    if (k === g.F) return hfPunches(g, st).length ? st : null;
    var anyHalf = st.folds.some(function (f) { return f.half; });
    var cands = hfCands(st, g.centreW, anyHalf ? 1.5 : k === g.F - 1 ? 1e6 : 4, k === 0 ? (g.F - g.need ? 0.3 : 6) : 0);
    while (cands.length && g.budget > 0) {
      g.budget--;
      var i = pickWeighted(g.r, cands.map(function (c) { return c.w; })), f = cands.splice(i, 1)[0];
      var ns = hfClone(st);
      hfApply(ns, f, k);
      var res = hfStep(g, ns, k + 1);
      if (res) return res;
    }
    return null;
  }
  function pickWeighted(r, w) {
    var sum = 0, i;
    for (i = 0; i < w.length; i++) sum += w[i];
    var x = r.next() * sum;
    for (i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
    return w.length - 1;
  }
  // The drawn states (Fold's buildSteps and stateOut on this file's maps): faces are the pieces that moved together,
  // each fold's flap on top in reverse layer order; each face lists the punched cells lying on it.
  function hfSteps(folds, keyCells) {
    var lib = foldLib(), faces = [{ src: hfRect([0, 0, SIZE, SIZE]), T: HF_ID, layer: 0, moved: false }], states = [];
    function out(L, outline) {
      var all = {}, list = [];
      var fs = faces.slice().sort(function (a, b) { return a.layer - b.layer; }).map(function (fc) {
        var poly = fc.src.map(function (p) { return hfMap(fc.T, p); }), bx = hfBox(fc.src), holes = [];
        keyCells.forEach(function (c) {
          var cx = c[0] + 0.5, cy = c[1] + 0.5;
          if (!(cx > bx[0] + EPS && cx < bx[2] - EPS && cy > bx[1] + EPS && cy < bx[3] - EPS)) return;
          var p = hfMap(fc.T, [cx, cy]), cell = [p[0] - 0.5, p[1] - 0.5];
          holes.push(cell);
          if (!all[cell.join()]) { all[cell.join()] = 1; list.push(cell); }
        });
        var o = { poly: poly, layer: fc.layer, back: hfDet(fc.T) < 0, moved: !!fc.moved, holes: sortCells(holes) };
        if (fc.moved && L) o.from = poly.map(function (p) { return lib.reflPt(L, p); });
        return o;
      });
      return { outline: outline.map(function (p) { return p.slice(); }), holes: sortCells(list), faces: fs };
    }
    states.push(out(null, hfRect([0, 0, SIZE, SIZE])));
    folds.forEach(function (f) {
      var L = f.line, m = f.move, R = hfRefl(L), top = 0, next = [];
      faces.forEach(function (fc) { if (fc.layer > top) top = fc.layer; });
      faces.forEach(function (fc) {
        var cur = fc.src.map(function (p) { return hfMap(fc.T, p); }), Ti = hfInvert(fc.T);
        var sta = lib.clip(cur, L, -m), mov = lib.clip(cur, L, m);
        if (sta) next.push({ src: sta.map(function (p) { return hfMap(Ti, p); }), T: fc.T, layer: fc.layer, moved: false });
        if (mov) next.push({ src: mov.map(function (p) { return hfMap(Ti, p); }), T: hfCompose(R, fc.T), layer: 2 * top + 1 - fc.layer, moved: true });
      });
      faces = next;
      states.push(out(L, f.sta));
    });
    return states;
  }
  function sortCells(cells) {
    return cells.map(function (c) { return [c[0], c[1]]; }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
  }
  // Fold's mistakes for one punch (its foilPool), on lines at every multiple of ½: one crease unfolded across another
  // straight line (the nearest grid line first among them for a crease through positions), two creases (two random
  // wrong lines each), two folds in the wrong order; then the punch one cell away and the answer mirrored.
  function hfPool(A, ctx) {
    var pool = [], seen = {}, size = ctx.key.length, P = ctx.punches[0], F = ctx.folds.length, order = [], k, k2;
    seen[A.maskKey(ctx.keyMask)] = true;
    function add(m, why) {
      if (!m || A.popcount(m[0]) + A.popcount(m[1]) !== size) return;
      var kk = A.maskKey(m);
      if (seen[kk]) return;
      seen[kk] = true;
      pool.push({ mask: m, why: why });
    }
    for (k = F - 1; k >= 0; k--) order.push(k);
    var alts = ctx.folds.map(function (f) {
      var L = f.line, out = [];
      for (var c2 = 1; c2 < 2 * SIZE; c2++) ['v', 'h'].forEach(function (kk) { if (kk !== L.k || c2 / 2 !== L.c) out.push({ k: kk, c: c2 / 2 }); });
      return out;
    });
    function unfold(alt, ord) { return A.unfoldMask([P], ctx.steps, ord, size, alt); }
    for (k = 0; k < F; k++) alts[k].forEach(function (L2) { var alt = {}; alt[k] = L2; add(unfold(alt, order), 'fold ' + (k + 1) + ' unfolded across another line'); });
    for (k = 0; k < F; k++) for (k2 = k + 1; k2 < F; k2++) {
      for (var t = 0; t < 6; t++) {
        var alt2 = {};
        alt2[k] = alts[k][rint(ctx.r, alts[k].length)]; alt2[k2] = alts[k2][rint(ctx.r, alts[k2].length)];
        add(unfold(alt2, order), 'folds ' + (k + 1) + ' and ' + (k2 + 1) + ' unfolded across other lines');
      }
    }
    for (k = 0; k + 1 < F; k++) {
      var o2 = order.slice(), ia = o2.indexOf(k), ib = o2.indexOf(k + 1);
      o2[ia] = k + 1; o2[ib] = k;
      add(unfold(null, o2), 'folds ' + (k + 1) + ' and ' + (k + 2) + ' unfolded in the wrong order');
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) {
      var lay = ctx.layersAt([P[0] + d[0], P[1] + d[1]]);
      if (lay.length === size) add(A.maskOf(lay), 'punch 1 one cell away');
    });
    var some = pool.slice(0, 12);
    AXES.forEach(function (ax) {
      add(A.maskOf(ctx.key.map(function (c) { return A.mirrorCell(ax.k, c[0], c[1]); })), 'the answer mirrored');
      some.forEach(function (f) { add(A.maskOf(A.maskCells(f.mask).map(function (c) { return A.mirrorCell(ax.k, c[0], c[1]); })), f.why + ', mirrored'); });
    });
    return pool;
  }
  function hfAttempt(A, r, p, relaxed) {
    var F = FOLDS[p.folds], idle = idleOf(p), cap = relaxed ? 16 : Math.min(16, 5 + F);
    var st = hfChoose(r, F, idle, cap);
    if (!st) return null;
    var g = { need: F - idle, cap: cap }, valid = hfPunches(g, st);
    if (!valid.length) return null;
    var pick = valid[rint(r, valid.length)], punches = [pick.cell.slice()];
    var keyCells = sortCells(pick.layers.map(function (q) { return [q % SIZE, floor(q / SIZE)]; })), keyMask = A.maskOf(keyCells);
    // Fold's unfolding steps: where each flap lies right after its fold (img), and whether it is the whole shape
    var steps = st.folds.map(function (f, kk) {
      var img = new Array(SIZE * SIZE), h = st.hist[kk + 1];
      for (var c = 0; c < img.length; c++) img[c] = 0;
      for (var q = 0; q < SIZE * SIZE; q++) if (st.mask[q] & (1 << kk)) img[(h.cy[q] - 0.5) * SIZE + h.cx[q] - 0.5] = 1;
      var a = hfBox(f.mov), b = hfBox(f.sta);
      return { L: f.line, move: f.move, img: img, full: abs((a[2] - a[0]) * (a[3] - a[1]) - (b[2] - b[0]) * (b[3] - b[1])) < EPS };
    });
    var order = [];
    for (var k = F - 1; k >= 0; k--) order.push(k);
    // two bookkeepings must agree: the layers under the punch and the unfolded punch
    var back = A.unfoldMask(punches, steps, order, keyCells.length);
    if (!keyMask || !back || A.maskKey(back) !== A.maskKey(keyMask)) return null;
    var at = {};
    for (var q2 = 0; q2 < SIZE * SIZE; q2++) { var kk3 = (st.cx[q2] - 0.5) + ',' + (st.cy[q2] - 0.5); (at[kk3] = at[kk3] || []).push([q2 % SIZE, floor(q2 / SIZE)]); }
    var ctx = { r: r, folds: st.folds, steps: steps, punches: punches, key: keyCells, keyMask: keyMask, layersAt: function (c) { return at[c[0] + ',' + c[1]] || []; } };
    var pool = widenPool(ctx, hfPool(A, ctx));
    var foils = selectFoils(r, keyCells, keyMask, pool, NOPT - 1, st.folds[0].line, relaxed, A.maskOf(punches));
    if (!foils) return null;
    var matter = pick.mask, opts = [{ cells: keyCells, why: null }].concat(foils.map(function (f) { return { cells: A.maskCells(f.mask), why: f.why }; }));
    var perm = opts.map(function (_, i) { return i; });
    for (var i = perm.length - 1; i > 0; i--) { var j = floor(r.next() * (i + 1)), tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp; }
    return {
      ex: 'patfold', v: 1, seed: 0, params: p, key: perm.indexOf(0), n: SIZE, nOptions: NOPT, holes: keyCells.length,
      folds: st.folds.map(function (f, kk) {
        var gd = f.line.k === 'v' ? [1, 0] : [0, 1];
        return { cls: 'H', line: { k: f.line.k, c: f.line.c }, move: f.move, dir: [-f.move * gd[0] + 0, -f.move * gd[1] + 0], seg: f.seg, matters: !!(matter & (1 << kk)) };
      }),
      punches: punches,
      options: perm.map(function (i2) { return sortCells(opts[i2].cells); }),
      why: perm.map(function (i2) { return opts[i2].why; }),
      steps: hfSteps(st.folds, keyCells),
    };
  }

  /* The independent check of an item with creases through positions: 8 × 8 squares of half a cell, each tracked by
     its centre in quarters of a cell (odd numbers; every crease is an even number there, so no square straddles a
     line and every point test is exact), with its layer (a fold puts the flap on top, in reverse order), side up and
     the folds that moved it. It shares no code with the generator above. Checked: each fold (a straight line at a
     multiple of ½ inside the paper, both sides holding paper, the flap at least two cells and landing on paper, class
     H, its direction), at least one fold that matters through a row of positions, the paper in one piece, the punch
     (its cell wholly on paper, every layer under it a whole square-of-four with no crease through it), the folds that
     matter, the holes (≤ 16; the key exactly equal to them), and every drawn step as Fold's checkStep checks its own:
     outline, faces as unions of whole squares covering each place once per layer, the layer order with its flags,
     arrows, and each face's punched cells. */
  function hfCheck(item) {
    var p = normParams(item.params), F = item.folds.length, n8 = 2 * SIZE, NU = n8 * n8, W = 4 * SIZE, u, k;
    var X = [], Y = [], lay = [], flip = [], mv = [], snaps = [];
    for (u = 0; u < NU; u++) { X.push(2 * (u % n8) + 1); Y.push(2 * floor(u / n8) + 1); lay.push(0); flip.push(0); mv.push(0); }
    snaps.push({ X: X.slice(), Y: Y.slice(), lay: lay.slice(), flip: flip.slice(), moved: mv.map(function () { return 0; }) });
    var halfMatters = false;
    for (k = 0; k < F; k++) {
      var f = item.folds[k], L = f && f.line, tag = 'fold ' + (k + 1) + ': ';
      if (!L || (L.k !== 'v' && L.k !== 'h') || typeof L.c !== 'number' || !isInt(4 * L.c) || (4 * L.c) % 2 !== 0 || L.c <= 0 || L.c >= SIZE) return tag + 'not a straight line at a multiple of ½';
      if (f.move !== 1 && f.move !== -1) return tag + 'move';
      if (f.cls !== 'H') return tag + 'class ' + f.cls + ', a straight fold is H';
      var gd = L.k === 'v' ? [1, 0] : [0, 1];
      if (!isArray(f.dir) || f.dir[0] !== -f.move * gd[0] || f.dir[1] !== -f.move * gd[1]) return tag + 'dir';
      var C4 = 4 * L.c, occ = {}, movPos = {}, nMov = 0, nSta = 0;
      for (u = 0; u < NU; u++) {
        var s = f.move * ((L.k === 'v' ? X[u] : Y[u]) - C4);
        if (s > 0) { nMov++; movPos[X[u] + ',' + Y[u]] = 1; } else { nSta++; occ[X[u] + ',' + Y[u]] = 1; }
      }
      if (!nMov || !nSta) return tag + 'one side holds no paper';
      if (Object.keys(movPos).length < 8) return tag + 'the flap is smaller than 2 cells';
      var top = 0;
      for (u = 0; u < NU; u++) if (lay[u] > top) top = lay[u];
      var moved = mv.map(function () { return 0; });
      for (u = 0; u < NU; u++) {
        if (f.move * ((L.k === 'v' ? X[u] : Y[u]) - C4) < 0) continue;
        var nx = L.k === 'v' ? 2 * C4 - X[u] : X[u], ny = L.k === 'h' ? 2 * C4 - Y[u] : Y[u];
        if (!occ[nx + ',' + ny]) return tag + 'the flap overhangs the paper';
        X[u] = nx; Y[u] = ny; lay[u] = 2 * top + 1 - lay[u]; flip[u] ^= 1; mv[u] |= 1 << k; moved[u] = 1;
      }
      snaps.push({ X: X.slice(), Y: Y.slice(), lay: lay.slice(), flip: flip.slice(), moved: moved });
    }
    // one piece: the final footprint is edge-connected
    var places = {}, keys = [];
    for (u = 0; u < NU; u++) { var pk = X[u] + ',' + Y[u]; if (!places[pk]) { places[pk] = 1; keys.push([X[u], Y[u]]); } }
    var reach = {}, stack = [keys[0]];
    reach[keys[0].join()] = 1;
    while (stack.length) {
      var cur = stack.pop();
      [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(function (d) { var nk = (cur[0] + d[0]) + ',' + (cur[1] + d[1]); if (places[nk] && !reach[nk]) { reach[nk] = 1; stack.push([cur[0] + d[0], cur[1] + d[1]]); } });
    }
    if (Object.keys(reach).length !== keys.length) return 'the folded paper is not one piece';
    // the punch: its four squares on paper; every cell with a square there has all four there, one on each
    var P = item.punches[0];
    if (!isArray(P) || !isInt(P[0]) || !isInt(P[1]) || P[0] < 0 || P[1] < 0 || P[0] >= SIZE || P[1] >= SIZE) return 'punch off the sheet';
    var quad = {};
    [[1, 1], [3, 1], [1, 3], [3, 3]].forEach(function (d) { quad[(4 * P[0] + d[0]) + ',' + (4 * P[1] + d[1])] = 1; });
    var on = {}, byCell = {};
    for (u = 0; u < NU; u++) {
      var key2 = X[u] + ',' + Y[u];
      if (!quad[key2]) continue;
      on[key2] = 1;
      var cell = floor((u % n8) / 2) + ',' + floor(floor(u / n8) / 2);
      (byCell[cell] = byCell[cell] || {})[key2] = (byCell[cell][key2] || 0) + 1;
    }
    if (Object.keys(on).length !== 4) return 'the punch is not wholly on the paper';
    var holes = [];
    for (var cell2 in byCell) {
      var spots = byCell[cell2], ks = Object.keys(spots);
      if (ks.length !== 4 || ks.some(function (z) { return spots[z] !== 1; })) return 'the punch lies on a crease (cell ' + cell2 + ')';
      holes.push(cell2.split(',').map(Number));
    }
    if (!holes.length || holes.length > 16) return 'holes: ' + holes.length;
    // the folds that matter: those that moved a punched cell
    var matter = 0;
    for (u = 0; u < NU; u++) {
      var ci = floor((u % n8) / 2), cj = floor(floor(u / n8) / 2);
      if (holes.some(function (hc) { return hc[0] === ci && hc[1] === cj; })) matter |= mv[u];
    }
    var nm = 0;
    for (k = 0; k < F; k++) {
      var mk = !!(matter & (1 << k));
      if (mk) nm++;
      if (!!item.folds[k].matters !== mk) return 'fold ' + (k + 1) + ': matters flag';
      if (mk && abs(item.folds[k].line.c - Math.round(item.folds[k].line.c)) > EPS) halfMatters = true;
    }
    if (nm !== F - idleOf(p)) return nm + ' folds matter, expected ' + (F - idleOf(p));
    if (!halfMatters) return 'no crease through positions matters';
    var truth = holes.map(function (hc) { return hc.join(); }).sort().join(' ');
    if (item.holes !== holes.length) return 'hole count';
    for (var oi = 0; oi < item.options.length; oi++) {
      var same = item.options[oi].map(function (c) { return c.join(); }).sort().join(' ') === truth;
      if (same !== (oi === item.key)) return same ? 'option ' + (oi + 1) + ' is right but not the key' : 'the key is not the true holes';
    }
    // the drawn steps
    if (!isArray(item.steps) || item.steps.length !== F + 1) return 'steps';
    for (var si = 0; si <= F; si++) {
      var r0 = hfCheckStep(item.steps[si], si ? item.folds[si - 1].line : null, snaps[si], holes, W, NU);
      if (r0 !== true) return 'step ' + si + ' as drawn: ' + r0;
    }
    var last = item.steps[F].holes.map(function (c) { return isArray(c) ? c.join() : '?'; }).sort().join(' ');
    if (last !== P.join()) return 'the last step\'s holes are not the punch';
    return true;
  }
  function hfQuarter(P) {
    if (!isArray(P) || P.length < 3) return null;
    var out = [];
    for (var i = 0; i < P.length; i++) {
      var pt = P[i];
      if (!isArray(pt) || pt.length !== 2) return null;
      var x = Math.round(4 * pt[0]), y = Math.round(4 * pt[1]);
      if (abs(4 * pt[0] - x) > 1e-6 || abs(4 * pt[1] - y) > 1e-6 || x % 2 || y % 2) return null;
      out.push([x, y]);
    }
    return out;
  }
  function hfInPoly(P, x, y) { // crossing number; exact (the point is never on an edge)
    var c = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      var xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
      if ((yi > y) === (yj > y)) continue;
      var lhs = (x - xi) * (yj - yi), rhs = (y - yi) * (xj - xi);
      if (yj > yi ? lhs < rhs : lhs > rhs) c = !c;
    }
    return c;
  }
  function hfTwiceArea(P) { var s = 0; for (var i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return abs(s); }
  function hfCheckStep(stp, L, sn, holes, W, NU) {
    var out = stp && hfQuarter(stp.outline), faces = stp && stp.faces, x, y, u, fi, q;
    if (!out) return 'outline';
    if (!isArray(faces) || !faces.length) return 'faces';
    var polys = [];
    for (fi = 0; fi < faces.length; fi++) {
      var fc = faces[fi], Pq = fc && hfQuarter(fc.poly);
      if (!Pq || !isInt(fc.layer) || typeof fc.back !== 'boolean' || typeof fc.moved !== 'boolean' || !isArray(fc.holes)) return 'face ' + (fi + 1) + ' is malformed';
      polys.push(Pq);
    }
    var stack = {};
    for (u = 0; u < NU; u++) { var k0 = sn.X[u] + ',' + sn.Y[u]; (stack[k0] = stack[k0] || []).push(u); }
    for (y = 1; y < W; y += 2) for (x = 1; x < W; x += 2) if (hfInPoly(out, x, y) !== !!stack[x + ',' + y]) return 'the outline differs from the paper';
    var cover = {};
    for (fi = 0; fi < faces.length; fi++) {
      var c = 0;
      for (y = 1; y < W; y += 2) for (x = 1; x < W; x += 2) if (hfInPoly(polys[fi], x, y)) { c++; (cover[x + ',' + y] = cover[x + ',' + y] || []).push(fi); }
      if (c * 8 !== hfTwiceArea(polys[fi])) return 'face ' + (fi + 1) + ' is not a union of whole squares on the sheet';
    }
    var faceOf = {};
    for (var pk in cover) if (!stack[pk]) return 'a face covers a place without paper';
    for (pk in stack) {
      var ts = stack[pk].slice().sort(function (a, b) { return sn.lay[b] - sn.lay[a]; }), fs = (cover[pk] || []).slice().sort(function (a, b) { return faces[b].layer - faces[a].layer; });
      if (fs.length !== ts.length) return 'faces cover a place ' + fs.length + ' times, the paper has ' + ts.length + ' layers there';
      for (q = 0; q < ts.length; q++) {
        var fq = faces[fs[q]];
        if (q && faces[fs[q - 1]].layer === fq.layer) return 'two faces share a layer';
        if (fq.back !== (sn.flip[ts[q]] === 1)) return 'face ' + (fs[q] + 1) + ': back-up flag';
        if (fq.moved !== (sn.moved[ts[q]] === 1)) return 'face ' + (fs[q] + 1) + ': moved flag';
        faceOf[ts[q]] = fs[q];
      }
    }
    for (fi = 0; fi < faces.length; fi++) {
      var from = faces[fi].from;
      if (!faces[fi].moved || !L) { if (from !== undefined && from !== null) return 'face ' + (fi + 1) + ': an arrow on a face that did not move'; continue; }
      var Fr = hfQuarter(from);
      if (!Fr || Fr.length !== polys[fi].length) return 'face ' + (fi + 1) + ': no arrow origin';
      for (q = 0; q < Fr.length; q++) {
        var C4 = 4 * L.c, e = L.k === 'v' ? [2 * C4 - polys[fi][q][0], polys[fi][q][1]] : [polys[fi][q][0], 2 * C4 - polys[fi][q][1]];
        if (Fr[q][0] !== e[0] || Fr[q][1] !== e[1]) return 'face ' + (fi + 1) + ': the arrow does not start where the flap was';
      }
    }
    var want = faces.map(function () { return []; }), n8 = 2 * SIZE, posList = [];
    holes.forEach(function (hc) {
      var us = [], u0;
      for (u0 = 0; u0 < NU; u0++) if (floor((u0 % n8) / 2) === hc[0] && floor(floor(u0 / n8) / 2) === hc[1]) us.push(u0);
      var cx = floor(sn.X[us[0]] / 4), cy = floor(sn.Y[us[0]] / 4);
      us.forEach(function (u1) { if (faceOf[u1] !== faceOf[us[0]] || floor(sn.X[u1] / 4) !== cx || floor(sn.Y[u1] / 4) !== cy) cx = NaN; });
      if (cx !== cx) { want = null; return; }
      want[faceOf[us[0]]].push(cx + ',' + cy);
      if (posList.indexOf(cx + ',' + cy) < 0) posList.push(cx + ',' + cy);
    });
    if (!want) return 'a punched cell is split';
    for (fi = 0; fi < faces.length; fi++) {
      var has = faces[fi].holes.map(function (c2) { return isArray(c2) ? c2.join() : '?'; }).sort().join(' ');
      if (has !== want[fi].sort().join(' ')) return 'face ' + (fi + 1) + ': holes';
    }
    var stepHoles = (stp.holes || []).map(function (c2) { return isArray(c2) ? c2.join() : '?'; }).sort().join(' ');
    if (stepHoles !== posList.sort().join(' ')) return 'hole positions';
    return true;
  }

  /* ---------- items ---------- */

  function convert(raw, p, seed) {
    return {
      ex: 'patfold', v: 1, seed: seed, params: p, key: raw.key, n: raw.n, nOptions: raw.nOptions, holes: raw.holes,
      folds: raw.folds, punches: raw.punches, options: raw.options, why: raw.why, steps: raw.steps,
    };
  }
  function attempt(A, r, p, relaxed) {
    bandNow = p.folds === 0;
    diffNow = p.sheets === 0;
    if (p.type === HALF) return hfAttempt(A, r, p, relaxed);
    var raw = A.attempt(r, foldParams(p), relaxed);
    return raw ? convert(raw, p, 0) : null;
  }
  // Runs fn(A) on the 4 × 4 sheet with the hooks; nested calls reuse the open sheet.
  function onSheet(fn) {
    if (api) return fn(api);
    return foldLib().sheet(SIZE, function (A) {
      api = A;
      try { return fn(A); } finally { api = null; }
    }, HOOKS);
  }

  function generate(rng, params) {
    var p = normParams(params);
    return onSheet(function (A) {
      for (var i = 0; i < 50; i++) {
        var item = attempt(A, i === 0 ? rng : rng.fork('retry' + i), p, false);
        if (item) { item.seed = rng.seed; if (check(item) === true) return item; }
      }
      var fb = fallbackFor(p);
      fb.seed = rng.seed;
      return fb;
    });
  }

  // v1.2 (fresh-player test: a scored item was the Watch's own item, answerable from memory): an item of
  // the tutorial (params.task 'tutorial': the Watch, the Try items and the worked examples in learn.js)
  // never comes back as a rated item. A rated item whose stem is one of theirs (TUTORIAL: hashes of
  // their stems; the node test recomputes them from learn.js) is drawn again from the seed's stream.
  var TUTORIAL = [3311672474, 667686021, 3035326191, 3805686705, 1974115231, 3910515096]; // version 4 (the stems of learn.js's items)
  function stemSig(item) { return PX.rng.hash('patfold-stem', JSON.stringify([item.folds.map(function (f) { return [f.line, f.seg]; }), item.punches])); }
  function generateFresh(rng, params) {
    var item = generate(rng, params), sig;
    if (params && params.task === 'tutorial') return item;
    sig = stemSig(item);
    for (var k = 1; k <= 8 && TUTORIAL.indexOf(sig) >= 0; k++) { item = generate(rng.fork('fresh' + k), params); item.seed = rng.seed; sig = stemSig(item); }
    lastGen = { seed: rng.seed, params: params, sig: sig };
    return item;
  }
  // v1.2 (fresh-player run, 19 Nov): no stem twice in a session (js/ex/patviews/gen.js has the guard and the
  // reasons). Every setting allows few stems (fewStems): the folds and holes give 8 to 160 per setting, and a
  // stem fixes the answer, so a repeat can be answered from memory (DECISIONS).
  var lastGen = null;
  function sigOf(seed, params) {
    var g = lastGen, s = PX.rng(seed).seed;
    if (g && g.seed === s && (g.params === params || PX.ex.paramsKey(g.params) === PX.ex.paramsKey(params))) return g.sig;
    return stemSig(generateFresh(PX.rng(s), params));
  }
  function fewStems(params) { return !!params; }

  // Fallback: a valid item for these params from a fixed search (the same for every seed, so
  // cached), soft limits relaxed after 200 tries; marked fallback: true (the engine voids it).
  // The node test finds one for every params combination within the first 400 tries.
  var fallbackCache = {};
  function fallbackFor(params) {
    var p = normParams(params), pk = PX.ex.paramsKey(p);
    return onSheet(function (A) {
      for (var i = 0; i < 2000 && !fallbackCache[pk]; i++) {
        var item = attempt(A, PX.rng(PX.rng.hash('patfold-fallback', pk, i)), p, i >= 200);
        if (item && check(item) === true) fallbackCache[pk] = item;
      }
      var out = PX.util.deepCopy(fallbackCache[pk] || null);
      if (out) out.fallback = true;
      return out;
    });
  }

  /* ---------- validator ---------- */

  function validate(item) {
    try { return check(item); } catch (e) { return 'validate threw: ' + (e && e.message); }
  }
  function check(item) {
    if (!item || item.ex !== 'patfold') return 'not a patfold item';
    var p = item.params || {};
    if (!(isInt(p.folds) && p.folds >= 0 && p.folds < FOLDS.length && isInt(p.type) && p.type >= 0 && p.type < TYPES.length
      && isInt(p.idle) && p.idle >= 0 && p.idle < IDLE.length)) return 'bad params';
    var sheets = isInt(p.sheets) && p.sheets >= 0 && p.sheets < SHEETS.length ? p.sheets : 0;
    if (item.n !== SIZE) return 'the sheet must be 4 × 4';
    if (!(isInt(item.key) && item.key >= 0 && item.key < NOPT)) return 'key out of range';
    if (!isArray(item.punches) || item.punches.length !== 1) return 'one punch';
    if (!isArray(item.folds) || item.folds.length !== FOLDS[p.folds]) return 'expected ' + FOLDS[p.folds] + ' folds';
    if (!isArray(item.options) || item.options.length !== NOPT || item.nOptions !== NOPT) return 'expected ' + NOPT + ' options';
    for (var o = 0; o < NOPT; o++) {
      var opt = item.options[o];
      if (!isArray(opt) || !opt.length) return 'option ' + (o + 1) + ' has no holes';
      for (var q = 0; q < opt.length; q++) {
        var c = opt[q];
        if (!isArray(c) || !isInt(c[0]) || !isInt(c[1]) || c[0] < 0 || c[1] < 0 || c[0] >= SIZE || c[1] >= SIZE) return 'option ' + (o + 1) + ': a hole off the 16 positions';
      }
    }
    if (item.holes !== item.options[item.key].length) return 'hole count';
    // dim 'sheets': all at the key's count, or two or three wrong sheets at it and the rest with another count. A sheet
    // with another count cannot be the true holes (Fold's check below proves the key's count is theirs);
    // here it must lie on the 16 positions without repeats and differ from every other sheet.
    var same = [], seenS = {};
    for (var o2 = 0; o2 < NOPT; o2++) {
      var cells = item.options[o2], key2 = cells.map(function (c) { return c[0] + ',' + c[1]; }).sort().join(' ');
      if (new Set(cells.map(function (c) { return c[0] + ',' + c[1]; })).size !== cells.length) return 'option ' + (o2 + 1) + ': a hole repeated';
      if (seenS[key2]) return 'options ' + seenS[key2] + ' and ' + (o2 + 1) + ' are the same';
      seenS[key2] = o2 + 1;
      if (cells.length === item.holes) same.push(o2);
    }
    if (sheets === 1 ? same.length !== NOPT : same.length < 3 || same.length > 4) return sheets === 1 ? 'every sheet at the key\'s count' : 'two or three wrong sheets at the key\'s count, the rest with another count';
    // Fold's independent re-simulation on 4·16 triangles: legal folds of the stated classes, one
    // piece, a clean punch through whole cells, the folds that matter, exactly one option equal to
    // the true holes (the key), every option it is given with that count, options pairwise different,
    // and the show-me states agreeing with the simulation. It sees the sheets at the key's count.
    var asFold = {};
    Object.keys(item).forEach(function (k) { asFold[k] = item[k]; });
    asFold.ex = 'fold';
    asFold.params = foldParams(p);
    asFold.options = same.map(function (i) { return item.options[i]; });
    asFold.why = same.map(function (i) { return (item.why || [])[i]; });
    asFold.key = same.indexOf(item.key);
    asFold.nOptions = same.length;
    if (asFold.key < 0) return 'the key is not among the sheets at its own count';
    // Fold's check also re-simulates every drawn step (outline, faces per layer, flags, layer order,
    // arrow origins, holes; RV-dat-style-A §4), since the stem is drawn from item.steps.
    // v1.3 (version 4): creases through positions have their own model and check (hfCheck, above).
    if (p.type === HALF) { var hv = hfCheck(item); return hv === true ? true : 'creases through positions: ' + hv; }
    checkN = same.length;
    var v;
    try { v = onSheet(function (A) { return A.check(asFold); }); } finally { checkN = 0; }
    return v === true ? true : 'fold model: ' + v;
  }

  function score(item, response) { return { correct: isInt(response) && response === item.key }; }

  PX.ex.define({
    id: 'patfold', version: 4, code: 'EX-17', name: 'Hole punch', short: 'Hole Punch',
    abilities: ['Vz'], cell: 'intrinsic-dynamic', role: 'train', pat: true,
    bet: 'format', format: 'patfold:fold-punch-unfold-4x4', // v1.2 wave 2 (W2-bets): PLAN milestone 4, CONTRACT-v1.2 S; note T1 §3.2
    starter: { dim: 'folds', levels: 1 },
    requires: ['fold'], // Fold's paper model (lib.sheet), read at generate time
    answer: 'choice', nOptions: NOPT,
    dims: [
      { key: 'folds', label: 'Folds', levels: ['1 (starter)', 2, 3], step: STEP_FOLDS, at: [BAND_DELTA, 0, STEP_FOLDS] },
      { key: 'type', label: 'Fold type', levels: TYPES, step: STEP_TYPE, at: TYPE_AT },
      { key: 'idle', label: 'Folds that do not matter', levels: IDLE, step: STEP_IDLE },
      { key: 'sheets', label: 'Wrong sheets', levels: SHEETS, step: 0.4, at: SHEETS_AT },
    ],
    // Test range (CONTRACT-v1.2 W3; DECISIONS 19 Nov): format features only, never the test's difficulty
    testRange: {
      dims: LEVEL_TAGS,
      notes: {
        folds: 'One fold is a starter level: the official rules ask for more than one.',
        type: 'Creases through a row of positions come from prep material; reports of the test describe them as rare.',
        sheets: 'On the official samples the answers differ in hole count; wrong sheets that all keep the right count come from Parallax\'s earlier versions.',
      },
    },
    base: BASE,
    difficulty: difficulty,
    chance: 1 / NOPT,
    generate: generateFresh, extraParams: ['task'],
    validate: validate,
    score: score,
    lib: {
      TUTORIAL: TUTORIAL, stemSig: stemSig, generateRaw: generate, sigOf: sigOf, fewStems: fewStems,
      SIZE: SIZE, FOLDS: FOLDS, TYPES: TYPES, HALF: HALF, TYPE_AT: TYPE_AT, IDLE: IDLE, AXES: AXES, SHEETS: SHEETS, SHEETS_AT: SHEETS_AT, LEVEL_TAGS: LEVEL_TAGS,
      norm: normParams, foldParams: foldParams, idleOf: idleOf, fallback: fallbackFor,
      // Fold's sheet helpers on the 4 × 4 sheet (maskOf, hamming, symScore, reflCell, …): fn(A).
      onSheet: onSheet,
      // Geometry that does not depend on the sheet size (for the view).
      reflPt: function (L, pt) { return foldLib().reflPt(L, pt); },
      reflCell: function (L, i, j) { return foldLib().reflCell(L, i, j); },
      clip: function (P, L, sgn) { return foldLib().clip(P, L, sgn); },
      grad: function (k) { return foldLib().grad(k); },
    },
  });
})(window.PX);
