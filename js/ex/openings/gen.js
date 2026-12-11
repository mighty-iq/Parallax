/* EX-14 Openings (DAT-style format): a pictured solid and five openings. The solid may be turned before it goes in
   and then passes straight through; which opening fits it exactly (same outline, same scale)?
   (pure; ARCHITECTURE.md §5; design: docs/research/v1.1/R3-dat-pat.md §8.5.)

   Solid: the intersection of three straight extrusions, so every feature runs right through
   (the rule that hidden parts hold no surprises holds by construction):
     F (x, y) extruded along z (front profile), T (x, z) along y (top), S (z, y) along x (side).
   Units: a lattice step is half a unit; the box is W × H × D steps (5–8, pairwise different: at most
   8 steps, so on a 360 px phone an opening drawn at the solid's scale gets at least 11 px a step).
   Profiles start as full rectangles and get features: notches (rectangular bites in a side), steps
   (bites at a corner) and 45° chamfers (dim 'edges'). No through-holes: an outline is always an
   outer outline. Each profile cell is empty, full or a half (cut on a diagonal); a cell is split
   into four quarters (bottom, right, top, left) and every region here is a union of quarters:
   the silhouette of the solid along an axis too, since a cell's piece of the solid is convex with
   corners at cell corners and the cell centre (silZ / silX / silY, exact).
   The outline of a quarter grid is its boundary (outline()), in steps (halves possible).

   Features sit on all three profiles at every level (dim 'features': 1 + 1 + 1, 2 + 1 + 1,
   2 + 2 + 1, 2 + 2 + 2), the counts dealt to the profiles at random without regard to the key, so
   the key's face is the most featured one no more often than any other face.
   Key: the silhouette along one axis (dim 'keyview': mostly the picture's front face, then any face,
   then mostly the top; each face is the key in a third of items over the levels; dim 'pose':
   upright or lying). Foils: silhouettes of neighbouring solids (one
   feature moved, resized or turned to another corner, sometimes removed or added, on any of the
   three profiles: mostly changes that keep the outline's corner count, so counting corners does
   not find the key) and, at foil level 1, one proportion foil (an outline of the key's family,
   usually a sibling's, stretched or squeezed by at least 25 %). Version 4 adds foil level 2, 'near fits'
   (beyond the test range; note R3 §8.5, D1 §6.6, addendum A.1 row 17): the proportion foil is a single
   step off (12.5–20 %). The too-large foil (a strict superset of the key; loosen, tighten) is built behind
   SUPERSET and off: the key always fits inside it, a shortcut (see SUPERSET).
   Every option is shown under its own turn (dim 'turn', version 3): as its face is seen, that turned by
   quarter steps, or any of the eight turns and flips (the D4 group; the official rules let the solid go
   in any way round), so orientation is never a cue. Version 3 also adds '2 in all' (one feature on the
   key's profile, one on another) as the easy end of the test range.
   Starter band (v1.2, features level 0; note D2 §3.4): one feature in all, on the key's own profile
   (a box with one notch, step or slanted cut through it); foils keep the key's corner count: its
   outline with the feature moved, resized or on a neighbouring side ('feature', at least two on the
   key's box), or the same kind of feature on another face's box, whose own outline is plain ('face');
   every option is drawn the way its face is seen straight on, so the key needs no turn or flip.

   validate (independent): rebuilds the three silhouettes by casting rays through the stored
   profile polygons on a grid of twelfth units (point in polygon and exact intervals along the
   ray), rasterises every option at the same scale and compares under all eight turns and flips:
   a match is IoU ≥ .985 with equal boxes; a non-match needs a box off by half a unit or a
   difference of half a unit² that holds a disc of a quarter unit. Exactly one option matches any
   silhouette; options pairwise do not match; every feature of the solid shows in the picture
   (v1.2, O29: by featuresShown, independent of the generator's featuresSeen: filling the feature in
   changes the first surface on at least SHOWN_MIN rays of a tenth-step grid).

   Item: { ex: 'openings', seed, params, W, H, D, prof: { F, T, S } (polygons in steps, CCW),
           feats: { F: [...], T: [...], S: [...] }, pose, keyAxis, key, options: [{ kind, poly,
           tf, axis? }] }. PX.ex.get('openings').lib holds the model for the view and tests. */
(function (PX) {
  'use strict';
  var Mth = Math, INF = 1 / 0;

  function rint(rng, lo, hi) { return lo + Mth.floor(rng.next() * (hi - lo + 1)); }
  function rpick(rng, arr) { return arr[rint(rng, 0, arr.length - 1)]; }
  function rshuffle(rng, arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) { var j = rint(rng, 0, i), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }

  /* ------------------------------------------------------------ quarter grids */
  // A region on an A × B cell grid: m[j * A + i] holds four bits, one per quarter of the cell
  // (0 bottom, 1 right, 2 top, 3 left). Profiles use 0, 15 and the halves 3 (t ≤ s), 6 (s + t ≥ 1),
  // 12 (t ≥ s) and 9 (s + t ≤ 1), (s, t) being the cell's own coordinates.
  function qgrid(A, B, fill) { var m = new Uint8Array(A * B); if (fill) m.fill(15); return { A: A, B: B, m: m }; }
  function qcopy(g) { return { A: g.A, B: g.B, m: new Uint8Array(g.m) }; }
  var QC = [[0.5, 1 / 6], [5 / 6, 0.5], [0.5, 5 / 6], [1 / 6, 0.5]];          // quarter centroids
  var QDIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // The t-interval of a profile cell at s, and the s-interval at t (cell coordinates).
  function tRange(m, s) { return m === 15 ? [0, 1] : m === 3 ? [0, s] : m === 6 ? [1 - s, 1] : m === 12 ? [s, 1] : m === 9 ? [0, 1 - s] : null; }
  function sRange(m, t) { return m === 15 ? [0, 1] : m === 3 ? [t, 1] : m === 6 ? [1 - t, 1] : m === 12 ? [0, t] : m === 9 ? [0, 1 - t] : null; }
  function over(a, b) { return !!(a && b) && Mth.min(a[1], b[1]) - Mth.max(a[0], b[0]) > 1e-9; }
  function area4(g) { var n = 0; for (var k = 0; k < g.m.length; k++) { var v = g.m[k]; n += (v & 1) + (v >> 1 & 1) + (v >> 2 & 1) + (v >> 3 & 1); } return n; }

  /* ------------------------------------------------------------ features on a profile */
  // notch { t, side 0 bottom 1 right 2 top 3 left, p, w, d }; step { t, c corner 0 BL 1 BR 2 TR 3 TL, a, b };
  // cham { t, c, L }. Cells a feature changes, with the half masks of a chamfer's diagonal.
  function featCells(A, B, f) {
    var out = [], i, j;
    function rect(i0, i1, j0, j1) { for (j = j0; j < j1; j++) for (i = i0; i < i1; i++) out.push([i, j, 0]); }
    if (f.t === 'notch') {
      if (f.side === 0) rect(f.p, f.p + f.w, 0, f.d);
      else if (f.side === 1) rect(A - f.d, A, f.p, f.p + f.w);
      else if (f.side === 2) rect(f.p, f.p + f.w, B - f.d, B);
      else rect(0, f.d, f.p, f.p + f.w);
    } else if (f.t === 'step') {
      var x0 = f.c === 0 || f.c === 3 ? 0 : A - f.a, y0 = f.c < 2 ? 0 : B - f.b;
      rect(x0, x0 + f.a, y0, y0 + f.b);
    } else {
      for (j = 0; j < f.L; j++) for (i = 0; i < f.L - j; i++) {
        var ci = f.c === 0 || f.c === 3 ? i : A - 1 - i, cj = f.c < 2 ? j : B - 1 - j;
        out.push([ci, cj, i + j === f.L - 1 ? [6, 12, 9, 3][f.c] : 0]);
      }
    }
    return out;
  }
  // A profile from its features, or null when a feature leaves the rectangle, two features touch,
  // or too little material stays (every feature keeps one step clear of the others).
  function profile(A, B, feats) {
    var g = qgrid(A, B, true), used = new Uint8Array(A * B);
    for (var n = 0; n < feats.length; n++) {
      var cells = featCells(A, B, feats[n]), mine = [];
      for (var k = 0; k < cells.length; k++) {
        var c = cells[k];
        if (c[0] < 0 || c[1] < 0 || c[0] >= A || c[1] >= B || used[c[1] * A + c[0]]) return null;
        mine.push(c);
      }
      mine.forEach(function (c) { g.m[c[1] * A + c[0]] = c[2]; });
      mine.forEach(function (c) {
        for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
          var ii = c[0] + di, jj = c[1] + dj;
          if (ii >= 0 && jj >= 0 && ii < A && jj < B) used[jj * A + ii] = 1;
        }
      });
    }
    // Every side of the rectangle keeps material (the box stays W × H × D), at least two steps of it.
    var rowB = 0, rowT = 0, colL = 0, colR = 0, i, j;
    for (i = 0; i < A; i++) { if (g.m[i] === 15) rowB++; if (g.m[(B - 1) * A + i] === 15) rowT++; }
    for (j = 0; j < B; j++) { if (g.m[j * A] === 15) colL++; if (g.m[j * A + A - 1] === 15) colR++; }
    if (rowB < 2 || rowT < 2 || colL < 2 || colR < 2) return null;
    return g;
  }
  function randomFeature(rng, A, B, cham) {
    var r = rng.next();
    if (cham && r < 0.4) return { t: 'cham', c: rint(rng, 0, 3), L: rint(rng, 2, 3) };
    if (r < 0.7) {
      var side = rint(rng, 0, 3), len = side % 2 ? B : A, dep = side % 2 ? A : B, wMax = Mth.min(4, len - 4);
      if (wMax < 2 || dep < 4) return null; // a notch keeps two steps of side on each hand
      var w = rint(rng, 2, wMax);
      return { t: 'notch', side: side, w: w, d: rint(rng, 1, Mth.min(3, dep - 3)), p: rint(rng, 2, len - w - 2) };
    }
    var a = rint(rng, 2, Mth.min(4, A - 3)), b = rint(rng, 2, Mth.min(4, B - 3));
    if (a < 2 || b < 2) return null;
    return { t: 'step', c: rint(rng, 0, 3), a: a, b: b };
  }

  /* ------------------------------------------------------------ silhouettes (exact, by quarters) */
  // Along z (W × H): a quarter of F is lit when some cell along z holds T and S at once there.
  function silZ(F, T, S) {
    var W = F.A, H = F.B, D = T.B, out = qgrid(W, H), i, j, k, q;
    for (j = 0; j < H; j++) for (i = 0; i < W; i++) {
      var mF = F.m[j * W + i], mm = 0;
      for (q = 0; q < 4; q++) {
        if (!(mF >> q & 1)) continue;
        for (k = 0; k < D; k++) if (over(tRange(T.m[k * W + i], QC[q][0]), sRange(S.m[j * D + k], QC[q][1]))) { mm |= 1 << q; break; }
      }
      out.m[j * W + i] = mm;
    }
    return out;
  }
  // Along x (D × H, the side plane): a quarter of S is lit when some cell along x holds F and T.
  function silX(F, T, S) {
    var W = F.A, H = F.B, D = T.B, out = qgrid(D, H), i, j, k, q;
    for (j = 0; j < H; j++) for (k = 0; k < D; k++) {
      var mS = S.m[j * D + k], mm = 0;
      for (q = 0; q < 4; q++) {
        if (!(mS >> q & 1)) continue;
        for (i = 0; i < W; i++) if (over(sRange(F.m[j * W + i], QC[q][1]), sRange(T.m[k * W + i], QC[q][0]))) { mm |= 1 << q; break; }
      }
      out.m[j * D + k] = mm;
    }
    return out;
  }
  // Along y (W × D, the top plane): a quarter of T is lit when some cell along y holds F and S.
  function silY(F, T, S) {
    var W = F.A, H = F.B, D = T.B, out = qgrid(W, D), i, j, k, q;
    for (k = 0; k < D; k++) for (i = 0; i < W; i++) {
      var mT = T.m[k * W + i], mm = 0;
      for (q = 0; q < 4; q++) {
        if (!(mT >> q & 1)) continue;
        for (j = 0; j < H; j++) if (over(tRange(F.m[j * W + i], QC[q][0]), tRange(S.m[j * D + k], QC[q][1]))) { mm |= 1 << q; break; }
      }
      out.m[k * W + i] = mm;
    }
    return out;
  }
  function sils(P) { return { z: silZ(P.F, P.T, P.S), x: silX(P.F, P.T, P.S), y: silY(P.F, P.T, P.S) }; }

  /* ------------------------------------------------------------ outlines */
  // The boundary of a quarter grid as loops of points in steps (CCW), collinear points merged;
  // null when the region is empty or a vertex is shared by two loops.
  function outline(g) {
    var E = new Map(), A = g.A, i, j, q, V = 64; // vertices in doubled steps, as x * 64 + y
    function add(a, b) { var k = a * 4096 + b, r = b * 4096 + a; if (E.has(r)) E.delete(r); else E.set(k, b); }
    for (j = 0; j < g.B; j++) for (i = 0; i < A; i++) {
      var m = g.m[j * A + i];
      if (!m) continue;
      var c00 = 2 * i * V + 2 * j, c10 = c00 + 2 * V, c11 = c10 + 2, c01 = c00 + 2, cm = c00 + V + 1;
      var tri = [[c00, c10], [c10, c11], [c11, c01], [c01, c00]];
      for (q = 0; q < 4; q++) if (m >> q & 1) { add(tri[q][0], tri[q][1]); add(tri[q][1], cm); add(cm, tri[q][0]); }
    }
    if (!E.size) return null;
    var from = new Map(), bad = false;
    E.forEach(function (b, k) { var a = (k - b) / 4096; if (from.has(a)) bad = true; from.set(a, b); });
    if (bad) return null;
    var loops = [], done = new Set();
    from.forEach(function (b0, a0) {
      if (done.has(a0) || bad) return;
      var pts = [], a = a0;
      while (!done.has(a)) {
        done.add(a); pts.push([Mth.floor(a / V), a % V]);
        var nb = from.get(a);
        if (nb === undefined) { bad = true; return; }
        a = nb;
      }
      if (a !== a0) { bad = true; return; }
      loops.push(simplify(pts));
    });
    if (bad) return null;
    return loops;
  }
  function simplify(pts) {
    var out = [], n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) out.push([b[0] / 2, b[1] / 2]);
    }
    return out;
  }
  function polyArea(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; }

  /* ------------------------------------------------------------ the eight turns and flips (D4) */
  // On points of an A × B box: k = 0 as is, 1 a quarter turn, 2 a half turn, 3 three quarters,
  // 4 flipped left-right, 5 flipped up-down, 6 and 7 the two diagonal flips.
  function tfPoint(k, x, y, A, B) {
    switch (k) {
      case 1: return [B - y, x]; case 2: return [A - x, B - y]; case 3: return [y, A - x];
      case 4: return [A - x, y]; case 5: return [x, B - y]; case 6: return [y, x]; case 7: return [B - y, A - x];
      default: return [x, y];
    }
  }
  function tfSize(k, A, B) { return k === 1 || k === 3 || k === 6 || k === 7 ? [B, A] : [A, B]; }
  var QMAP = []; // QMAP[k][q]: the quarter a quarter becomes
  (function () {
    for (var k = 0; k < 8; k++) {
      var row = [];
      for (var q = 0; q < 4; q++) {
        var p0 = tfPoint(k, 0, 0, 0, 0), p1 = tfPoint(k, QDIR[q][0], QDIR[q][1], 0, 0), d = [p1[0] - p0[0], p1[1] - p0[1]];
        for (var r = 0; r < 4; r++) if (QDIR[r][0] === d[0] && QDIR[r][1] === d[1]) row.push(r);
      }
      QMAP.push(row);
    }
  })();
  function tfGrid(g, k) {
    var sz = tfSize(k, g.A, g.B), out = qgrid(sz[0], sz[1]), i, j, q;
    for (j = 0; j < g.B; j++) for (i = 0; i < g.A; i++) {
      var m = g.m[j * g.A + i];
      if (!m) continue;
      var c = tfPoint(k, i + 0.5, j + 0.5, g.A, g.B), ni = Mth.floor(c[0]), nj = Mth.floor(c[1]), mm = 0;
      for (q = 0; q < 4; q++) if (m >> q & 1) mm |= 1 << QMAP[k][q];
      out.m[nj * out.A + ni] = mm;
    }
    return out;
  }
  function tfPoly(p, k, A, B) { var out = p.map(function (v) { return tfPoint(k, v[0], v[1], A, B); }); if (k >= 4) out.reverse(); return out; }
  // Cropped to its filled cells (an outline is compared by shape, wherever it sits).
  function crop(g) {
    var i0 = g.A, i1 = -1, j0 = g.B, j1 = -1, i, j;
    for (j = 0; j < g.B; j++) for (i = 0; i < g.A; i++) if (g.m[j * g.A + i]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    if (i1 < 0) return qgrid(1, 1);
    var out = qgrid(i1 - i0 + 1, j1 - j0 + 1);
    for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) out.m[(j - j0) * out.A + (i - i0)] = g.m[j * g.A + i];
    return out;
  }
  // Compare two cropped grids under every turn and flip of the first: 'match' (equal), 'differ'
  // (every alignment is off in size or in a whole cell and two units² of quarters), else 'close'.
  function compare(a, b) {
    var res = 'differ';
    for (var k = 0; k < 8 && res !== 'match'; k++) {
      var t = tfGrid(a, k);
      if (t.A !== b.A || t.B !== b.B) continue;
      var diff = 0, whole = false;
      for (var n = 0; n < t.m.length; n++) {
        var x = t.m[n] ^ b.m[n];
        if (!x) continue;
        diff += (x & 1) + (x >> 1 & 1) + (x >> 2 & 1) + (x >> 3 & 1);
        if (x === 15) whole = true;
      }
      if (!diff) res = 'match';
      else if (!(whole && diff >= 8)) res = 'close';
    }
    return res;
  }
  function dist(a, b) { // quarters that differ at the best alignment; another size counts as far (a constant)
    var best = 2000;
    for (var k = 0; k < 8; k++) {
      var t = tfGrid(a, k);
      if (t.A !== b.A || t.B !== b.B) continue;
      var d = 0;
      for (var n = 0; n < t.m.length; n++) { var x = t.m[n] ^ b.m[n]; d += (x & 1) + (x >> 1 & 1) + (x >> 2 & 1) + (x >> 3 & 1); }
      if (d < best) best = d;
    }
    return best;
  }

  /* ------------------------------------------------------------ poses and the camera */
  // World = R · solid (row-major integer rotations). Upright: as built, or turned a quarter about
  // the vertical; lying: on its side or its front. The camera looks from azimuth 35°, elevation 28°
  // (Slice's view), orthographic; VIEW points from the solid toward the viewer (literal constants).
  var POSES = {
    I: [1, 0, 0, 0, 1, 0, 0, 0, 1], Ry: [0, 0, 1, 0, 1, 0, -1, 0, 0],
    Rx: [1, 0, 0, 0, 0, -1, 0, 1, 0], Rxm: [1, 0, 0, 0, 0, 1, 0, -1, 0], Rz: [0, -1, 0, 1, 0, 0, 0, 0, 1], Rzm: [0, 1, 0, -1, 0, 0, 0, 0, 1],
  };
  var POSE_SETS = [['I', 'Ry'], ['Rx', 'Rxm', 'Rz', 'Rzm']];
  var VIEW = [0.50643758, 0.46947156, 0.72326798];
  var AXES = ['x', 'y', 'z'];
  function tmul(R, v) { return [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]]; }
  // The solid's axis whose ends face world x (1), y (2) or z (0): the keyview levels front, side, top.
  function axisFacing(R, world) {
    for (var a = 0; a < 3; a++) { var e = [0, 0, 0]; e[a] = 1; var w = [R[0] * e[0] + R[1] * e[1] + R[2] * e[2], R[3] * e[0] + R[4] * e[1] + R[5] * e[2], R[6] * e[0] + R[7] * e[1] + R[8] * e[2]]; if (w[world] !== 0) return AXES[a]; }
    return 'z';
  }
  // The world axes of the picture: front (z), side (x), top (y); KEYVIEW_SETS (below) picks among them.
  var PROF_OF = { z: 'F', y: 'T', x: 'S' }, AXIS_OF = { F: 'z', T: 'y', S: 'x' };

  /* ------------------------------------------------------------ polygons: inside tests and rays */
  function pip(p, x, y) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      var a = p[i], b = p[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  // t-intervals (t ≥ 0) where the 2D ray (px, py) + t (dx, dy) lies inside polygon p.
  function rayIntervals(p, px, py, dx, dy) {
    if (Mth.abs(dx) < 1e-12 && Mth.abs(dy) < 1e-12) return pip(p, px, py) ? [[0, INF]] : [];
    var ts = [0], i, n = p.length;
    for (i = 0; i < n; i++) {
      var a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], det = -dx * ey + ex * dy;
      if (Mth.abs(det) < 1e-12) continue;
      var ax = a[0] - px, ay = a[1] - py, t = (-ax * ey + ex * ay) / det, u = (dx * ay - dy * ax) / det;
      if (u >= -1e-9 && u <= 1 + 1e-9 && t > 1e-9) ts.push(t);
    }
    ts.sort(function (x, y) { return x - y; });
    ts.push(1e4);
    var out = [];
    for (i = 0; i + 1 < ts.length; i++) {
      if (ts[i + 1] - ts[i] < 1e-9) continue;
      var m = (ts[i] + ts[i + 1]) / 2;
      if (pip(p, px + m * dx, py + m * dy)) {
        if (out.length && Mth.abs(out[out.length - 1][1] - ts[i]) < 1e-9) out[out.length - 1][1] = ts[i + 1]; else out.push([ts[i], ts[i + 1]]);
      }
    }
    return out;
  }
  function meet(A, B) {
    var out = [];
    A.forEach(function (a) { B.forEach(function (b) { var lo = Mth.max(a[0], b[0]), hi = Mth.min(a[1], b[1]); if (hi - lo > 1e-7) out.push([lo, hi]); }); });
    return out;
  }
  // Does the ray from point o (solid coordinates, steps) along d pass through the solid's inside?
  function rayHits(prof, o, d) {
    var a = rayIntervals(prof.F, o[0], o[1], d[0], d[1]);
    if (!a.length) return false;
    a = meet(a, rayIntervals(prof.T, o[0], o[2], d[0], d[2]));
    if (!a.length) return false;
    return meet(a, rayIntervals(prof.S, o[2], o[1], d[2], d[1])).length > 0;
  }
  function inSolid(prof, x, y, z) { return pip(prof.F, x, y) && pip(prof.T, x, z) && pip(prof.S, z, y); }
  // Feature edges of a profile polygon: runs of edges off the bounding rectangle (one run = one feature).
  function featureRuns(p, A, B) {
    var n = p.length, on = [], i;
    for (i = 0; i < n; i++) {
      var a = p[i], b = p[(i + 1) % n];
      on.push((a[0] === 0 && b[0] === 0) || (a[0] === A && b[0] === A) || (a[1] === 0 && b[1] === 0) || (a[1] === B && b[1] === B));
    }
    var start = on.indexOf(true), runs = [], cur = null;
    if (start < 0) return [];
    for (var k = 1; k <= n; k++) {
      i = (start + k) % n;
      if (on[i]) { if (cur) { runs.push(cur); cur = null; } }
      else (cur = cur || []).push([p[i], p[(i + 1) % n]]);
    }
    if (cur) runs.push(cur);
    return runs;
  }
  // Every feature shows in the picture: some point on its faces (just outside them) sees the viewer.
  function featuresSeen(prof, W, H, D, poseKey) {
    var dir = tmul(POSES[poseKey], VIEW), dims = { F: [W, H, D], T: [W, D, H], S: [D, H, W] }, seen = [];
    ['F', 'T', 'S'].forEach(function (name) {
      var dm = dims[name];
      featureRuns(prof[name], dm[0], dm[1]).forEach(function (run) {
        var hits = 0;
        run.forEach(function (e) {
          var ex = e[1][0] - e[0][0], ey = e[1][1] - e[0][1], len = Mth.sqrt(ex * ex + ey * ey), nx = ey / len, ny = -ex / len;
          // v1.2 (O29): a wall counts only when it faces the viewer clearly (cos ≥ 0.2), as Form's evidence rule
          var n3 = name === 'F' ? [nx, ny, 0] : name === 'T' ? [nx, 0, ny] : [0, ny, nx], facing = n3[0] * dir[0] + n3[1] * dir[1] + n3[2] * dir[2] >= 0.2;
          [0.21, 0.5, 0.79].forEach(function (u) {
            var a = e[0][0] + u * ex + 0.01 * nx, b = e[0][1] + u * ey + 0.01 * ny;
            for (var s = 0; s < 8 && facing; s++) {
              var c = (s + 0.37) / 8 * dm[2], o = name === 'F' ? [a, b, c] : name === 'T' ? [a, c, b] : [c, b, a];
              var face = name === 'F' ? pip(prof.T, o[0], o[2]) && pip(prof.S, o[2], o[1]) : name === 'T' ? pip(prof.F, o[0], o[1]) && pip(prof.S, o[2], o[1]) : pip(prof.F, o[0], o[1]) && pip(prof.T, o[0], o[2]);
              if (face && !rayHits(prof, o, dir)) hits++;
            }
            // The end of the extrusion that faces the viewer, just inside the outline here: its
            // visible surface along the axis shows the feature as part of its outline.
            var ax = name === 'F' ? 2 : name === 'T' ? 1 : 0, sg = dir[ax] >= 0 ? 1 : -1, ia = e[0][0] + u * ex - 0.02 * nx, ib = e[0][1] + u * ey - 0.02 * ny;
            var st = name === 'F' ? [ia, ib, 0] : name === 'T' ? [ia, 0, ib] : [0, ib, ia], dd = [0, 0, 0];
            st[ax] = sg > 0 ? dm[2] + 1 : -1; dd[ax] = -sg;
            var iv = meet(meet(rayIntervals(prof.F, st[0], st[1], dd[0], dd[1]), rayIntervals(prof.T, st[0], st[2], dd[0], dd[2])), rayIntervals(prof.S, st[2], st[1], dd[2], dd[1]));
            if (iv.length) {
              var t0 = Mth.min.apply(null, iv.map(function (q) { return q[0]; })), sp = st.slice();
              sp[ax] = st[ax] + dd[ax] * (t0 - 0.01);
              // v1.2 (O29): the edge bounds that end face only if, just outside it and just under the face, the other
              // two profiles hold material (the face would run on if this feature were filled); else another
              // feature's edge or face lies there, and filling this one would change nothing in sight
              var oa = e[0][0] + u * ex + 0.02 * nx, ob = e[0][1] + u * ey + 0.02 * ny, po = name === 'F' ? [oa, ob, 0] : name === 'T' ? [oa, 0, ob] : [0, ob, oa];
              po[ax] = st[ax] + dd[ax] * (t0 + 0.01);
              var carried = name === 'F' ? pip(prof.T, po[0], po[2]) && pip(prof.S, po[2], po[1]) : name === 'T' ? pip(prof.F, po[0], po[1]) && pip(prof.S, po[2], po[1]) : pip(prof.F, po[0], po[1]) && pip(prof.T, po[0], po[2]);
              // and only on the flat end itself (an edge seen on another, slanted face may be seen edge-on)
              var atEnd = Mth.abs(st[ax] + dd[ax] * t0 - (sg > 0 ? dm[2] : 0)) < 1e-6;
              if (carried && atEnd && !rayHits(prof, sp, dir)) hits++;
            }
          });
        });
        seen.push({ prof: name, hits: hits });
      });
    });
    return seen;
  }

  /* ------------------------------------------------------------ features shown: an independent check (O29) */
  // Rule 4's independent check of featuresSeen (PLAN milestone 9, O29; RV-dat-style-B #15): a feature shows in the
  // picture when filling it in changes what the viewer sees. It shares no code with featuresSeen (its own feature
  // runs, polygon crossings, intervals and rays): the picture is sampled by parallel rays from the viewer (the
  // pose's view direction) on a grid of a tenth of a step over the box that the filled pocket of the feature
  // projects to; each ray finds the first surface of the solid and of the solid with that pocket filled, and the
  // feature counts as shown when that surface moves on at least SHOWN_MIN rays (a few hundredths of a square step
  // seen). → [{ prof, shown: rays that change }], one per feature (with full false, counted up to SHOWN_MIN only).
  var SHOWN_MIN = 4;
  var SEEN_MIN = 2; // the generator's own bar (featuresSeen's sample points that reach the viewer)
  function shownRuns(P, A, B) { // maximal runs of edges off the box [0, A] × [0, B], as vertex lists [start, …, end]
    var n = P.length, off = [], i, k;
    for (i = 0; i < n; i++) {
      var a = P[i], b = P[(i + 1) % n];
      off.push(!((a[0] === 0 && b[0] === 0) || (a[0] === A && b[0] === A) || (a[1] === 0 && b[1] === 0) || (a[1] === B && b[1] === B)));
    }
    var s0 = off.indexOf(false), runs = [], cur = null;
    if (s0 < 0) return [];
    for (k = 1; k <= n; k++) {
      i = (s0 + k) % n;
      if (off[i]) { if (!cur) cur = [P[i]]; cur.push(P[(i + 1) % n]); } else if (cur) { runs.push(cur); cur = null; }
    }
    if (cur) runs.push(cur);
    return runs;
  }
  function perim(p, A, B) { // where a point of the box's border lies along it, counter-clockwise from (0, 0)
    return p[1] === 0 ? p[0] : p[0] === A ? A + p[1] : p[1] === B ? A + B + (A - p[0]) : 2 * A + B + (B - p[1]);
  }
  // The pocket a run cuts from the box (the profile is counter-clockwise): the run, then back along the border.
  function pocketOf(run, A, B) {
    var L = 2 * (A + B), s = perim(run[0], A, B), e = perim(run[run.length - 1], A, B), span = ((e - s) % L + L) % L;
    var corners = [[0, 0, 0], [A, A, 0], [A + B, A, B], [2 * A + B, 0, B]].map(function (c) { return { f: ((c[0] - s) % L + L) % L, p: [c[1], c[2]] }; });
    var back = corners.filter(function (c) { return c.f > 1e-9 && c.f < span - 1e-9; }).sort(function (x, y) { return y.f - x.f; });
    return run.concat(back.map(function (c) { return c.p; }));
  }
  // Where the line o + t·d is inside the union of simple polygons (the half-open crossing rule).
  function lineIn(polys, ox, oy, dx, dy) {
    var all = [], out = [];
    polys.forEach(function (Q) {
      var ts = [];
      for (var i = 0; i < Q.length; i++) {
        var a = Q[i], b = Q[(i + 1) % Q.length], sa = (a[0] - ox) * dy - (a[1] - oy) * dx > 0, sb = (b[0] - ox) * dy - (b[1] - oy) * dx > 0;
        if (sa === sb) continue;
        var ex = b[0] - a[0], ey = b[1] - a[1];
        ts.push(((a[0] - ox) * ey - (a[1] - oy) * ex) / (dx * ey - dy * ex));
      }
      ts.sort(function (x, y) { return x - y; });
      for (var k = 0; k + 1 < ts.length; k += 2) all.push([ts[k], ts[k + 1]]);
    });
    all.sort(function (x, y) { return x[0] - y[0]; }).forEach(function (iv) {
      var last = out[out.length - 1];
      if (last && iv[0] <= last[1] + 1e-12) last[1] = Mth.max(last[1], iv[1]); else out.push(iv.slice());
    });
    return out;
  }
  // The first surface along a ray from the viewer: the start of the first interval inside all three prisms.
  function firstHit(sets, X0, v) {
    var F = lineIn(sets.F, X0[0], X0[1], v[0], v[1]), T = lineIn(sets.T, X0[0], X0[2], v[0], v[2]), S = lineIn(sets.S, X0[2], X0[1], v[2], v[1]);
    var best = INF;
    F.forEach(function (a) { T.forEach(function (b) { S.forEach(function (c) {
      var lo = Mth.max(a[0], b[0], c[0]), hi = Mth.min(a[1], b[1], c[1]);
      if (hi - lo > 1e-9 && lo < best) best = lo;
    }); }); });
    return best;
  }
  function featuresShown(prof, W, H, D, poseKey, full) {
    var R = POSES[poseKey], d = [R[0] * VIEW[0] + R[3] * VIEW[1] + R[6] * VIEW[2], R[1] * VIEW[0] + R[4] * VIEW[1] + R[7] * VIEW[2], R[2] * VIEW[0] + R[5] * VIEW[1] + R[8] * VIEW[2]];
    var n = Mth.hypot(d[0], d[1], d[2]), v = [-d[0] / n, -d[1] / n, -d[2] / n]; // toward the solid
    var r = [v[2], 0, -v[0]], rn = Mth.hypot(r[0], r[2]); r = [r[0] / rn, 0, r[2] / rn];
    var u = [v[1] * r[2] - v[2] * r[1], v[2] * r[0] - v[0] * r[2], v[0] * r[1] - v[1] * r[0]];
    var far = 4 * (W + H + D), base = { F: [prof.F], T: [prof.T], S: [prof.S] }, out = [];
    var dm = { F: [W, H, D], T: [W, D, H], S: [D, H, W] };
    function to3(name, a, b, c) { return name === 'F' ? [a, b, c] : name === 'T' ? [a, c, b] : [c, b, a]; }
    ['F', 'T', 'S'].forEach(function (name) {
      var A = dm[name][0], B = dm[name][1], Ln = dm[name][2];
      shownRuns(prof[name], A, B).forEach(function (run) {
        var pocket = pocketOf(run, A, B), filled = { F: base.F, T: base.T, S: base.S };
        filled[name] = [prof[name], pocket];
        var lo = [INF, INF], hi = [-INF, -INF];
        pocket.forEach(function (p) { [0, Ln].forEach(function (c) {
          var X = to3(name, p[0], p[1], c), a = X[0] * r[0] + X[1] * r[1] + X[2] * r[2], b = X[0] * u[0] + X[1] * u[1] + X[2] * u[2];
          lo = [Mth.min(lo[0], a), Mth.min(lo[1], b)]; hi = [Mth.max(hi[0], a), Mth.max(hi[1], b)];
        }); });
        // the grid coarse to fine (every fourth ray, then every second, then the rest), so a check that stops at
        // SHOWN_MIN (full false) settles a feature in sight after a few rays
        var pts = [], moved = 0, na = Mth.max(1, Mth.ceil((hi[0] - lo[0]) / 0.1)), nb = Mth.max(1, Mth.ceil((hi[1] - lo[1]) / 0.1));
        for (var i = 0; i < na; i++) for (var j = 0; j < nb; j++) pts.push([i, j, i % 4 === 0 && j % 4 === 0 ? 0 : i % 2 === 0 && j % 2 === 0 ? 1 : 2]);
        pts.sort(function (p, q) { return p[2] - q[2]; });
        for (var k = 0; k < pts.length && (full || moved < SHOWN_MIN); k++) {
          var a = lo[0] + 0.0437 + 0.1 * pts[k][0], b = lo[1] + 0.0371 + 0.1 * pts[k][1];
          var X0 = [a * r[0] + b * u[0] - far * v[0], a * r[1] + b * u[1] - far * v[1], a * r[2] + b * u[2] - far * v[2]];
          var t1 = firstHit(base, X0, v), t2 = firstHit(filled, X0, v);
          if (t1 === INF ? t2 !== INF : Mth.abs(t1 - t2) > 1e-6) moved++;
        }
        out.push({ prof: name, shown: moved });
      });
    });
    return out;
  }

  /* ------------------------------------------------------------ the solid's surface (for the view) */
  // Faces of the boundary, exactly: on cell planes where one side's piece is present and the other
  // not (the region is the third profile's cell there), and the cut faces of half cells inside a
  // cell (the diagonal plane clipped by the other halves). Points in steps, CCW seen from outside.
  var ALL1 = [15, 3, 6], ALL0 = [15, 12, 9], ALLT1 = [15, 6, 12], ALLT0 = [15, 3, 9];
  function has(set, m) { return set.indexOf(m) >= 0; }
  function cellPoly(m) { // a profile cell's region in its own (s, t)
    return m === 15 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : m === 3 ? [[0, 0], [1, 0], [1, 1]] : m === 6 ? [[1, 0], [1, 1], [0, 1]] : m === 12 ? [[0, 0], [1, 1], [0, 1]] : m === 9 ? [[0, 0], [1, 0], [0, 1]] : null;
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function newell(pts) { var n = [0, 0, 0]; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } return n; }
  function orient(pts, nrm) { return dot(newell(pts), nrm) < 0 ? pts.slice().reverse() : pts; }
  // Half-space of a half cell in the cube's own (u, v, w): [a, b, c, d] with a·u + b·v + c·w + d ≥ 0.
  function halfOf(m, si, ti) {
    var h = [0, 0, 0, 0];
    if (m === 3) { h[si] = 1; h[ti] = -1; } else if (m === 12) { h[si] = -1; h[ti] = 1; }
    else if (m === 6) { h[si] = 1; h[ti] = 1; h[3] = -1; } else if (m === 9) { h[si] = -1; h[ti] = -1; h[3] = 1; } else return null;
    return h;
  }
  function clipPoly(pts, h) {
    var out = [], n = pts.length;
    function f(p) { return h[0] * p[0] + h[1] * p[1] + h[2] * p[2] + h[3]; }
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n], fa = f(a), fb = f(b);
      if (fa >= -1e-9) out.push(a);
      if ((fa > 1e-9 && fb < -1e-9) || (fa < -1e-9 && fb > 1e-9)) { var t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]); }
    }
    return out;
  }
  function polyArea3(pts) { var n = newell(pts); return Mth.sqrt(dot(n, n)) / 2; }
  function surface(F, T, S) {
    var W = F.A, H = F.B, D = T.B, faces = [], i, j, k;
    function fm(a, b) { return a < 0 || b < 0 || a >= W || b >= H ? 0 : F.m[b * W + a]; }
    function tm(a, c) { return a < 0 || c < 0 || a >= W || c >= D ? 0 : T.m[c * W + a]; }
    function sm(c, b) { return c < 0 || b < 0 || c >= D || b >= H ? 0 : S.m[b * D + c]; }
    function push(pts, n) { if (pts.length >= 3 && polyArea3(pts) > 1e-9) faces.push({ pts: orient(pts, n), n: n }); }
    // planes x = i: region S(k, j) in (z, y)
    for (i = 0; i <= W; i++) for (j = 0; j < H; j++) for (k = 0; k < D; k++) {
      var ms = sm(k, j); if (!ms) continue;
      var L = i > 0 && has(ALL1, fm(i - 1, j)) && has(ALL1, tm(i - 1, k)), R = i < W && has(ALL0, fm(i, j)) && has(ALL0, tm(i, k));
      if (L !== R) push(cellPoly(ms).map(function (q) { return [i, j + q[1], k + q[0]]; }), [L ? 1 : -1, 0, 0]);
    }
    // planes y = j: region T(i, k) in (x, z)
    for (j = 0; j <= H; j++) for (i = 0; i < W; i++) for (k = 0; k < D; k++) {
      var mt = tm(i, k); if (!mt) continue;
      var Lo = j > 0 && has(ALLT1, fm(i, j - 1)) && has(ALLT1, sm(k, j - 1)), Up = j < H && has(ALLT0, fm(i, j)) && has(ALLT0, sm(k, j));
      if (Lo !== Up) push(cellPoly(mt).map(function (q) { return [i + q[0], j, k + q[1]]; }), [0, Lo ? 1 : -1, 0]);
    }
    // planes z = k: region F(i, j) in (x, y)
    for (k = 0; k <= D; k++) for (i = 0; i < W; i++) for (j = 0; j < H; j++) {
      var mf = fm(i, j); if (!mf) continue;
      var Bk = k > 0 && has(ALLT1, tm(i, k - 1)) && has(ALL1, sm(k - 1, j)), Fr = k < D && has(ALLT0, tm(i, k)) && has(ALL0, sm(k, j));
      if (Bk !== Fr) push(cellPoly(mf).map(function (q) { return [i + q[0], j + q[1], k]; }), [0, 0, Bk ? 1 : -1]);
    }
    // cut faces inside cells
    for (i = 0; i < W; i++) for (j = 0; j < H; j++) for (k = 0; k < D; k++) {
      var a = F.m[j * W + i], b = T.m[k * W + i], c = S.m[j * D + k];
      if (!a || !b || !c || (a === 15 && b === 15 && c === 15)) continue;
      var hs = [halfOf(a, 0, 1), halfOf(b, 0, 2), halfOf(c, 2, 1)];
      for (var e = 0; e < 3; e++) {
        var h = hs[e]; if (!h) continue;
        var free = e === 0 ? 2 : e === 1 ? 1 : 0, ends = [];
        // the diagonal of the profile cell: points of the cube with h = 0 at the free axis' 0 and 1
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (q) {
          var p = [0, 0, 0], idx = [0, 1, 2].filter(function (x) { return x !== free; });
          p[idx[0]] = q[0]; p[idx[1]] = q[1];
          if (Mth.abs(h[0] * p[0] + h[1] * p[1] + h[2] * p[2] + h[3]) < 1e-9) ends.push(p);
        });
        if (ends.length !== 2) continue;
        var rect = [ends[0].slice(), ends[1].slice(), ends[1].slice(), ends[0].slice()];
        rect[0][free] = 0; rect[1][free] = 0; rect[2][free] = 1; rect[3][free] = 1;
        for (var o = 0; o < 3; o++) if (o !== e && hs[o]) rect = clipPoly(rect, hs[o]);
        if (rect.length < 3) continue;
        var nl = Mth.sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]);
        push(rect.map(function (p) { return [i + p[0], j + p[1], k + p[2]]; }), [-h[0] / nl, -h[1] / nl, -h[2] / nl]);
      }
    }
    return faces;
  }
  // The solid's edges: unit lattice pieces of face borders where the faces on either side differ.
  function edges(faces) {
    var map = new Map();
    faces.forEach(function (f) {
      var nk = f.n.map(function (x) { return Mth.round(x * 1000); }).join(',');
      for (var a = 0; a < f.pts.length; a++) {
        var p = f.pts[a].map(function (x) { return Mth.round(x * 2); }), q = f.pts[(a + 1) % f.pts.length].map(function (x) { return Mth.round(x * 2); });
        var d = sub(q, p), g = gcd3(d), st = [d[0] / g, d[1] / g, d[2] / g];
        for (var s = 0; s < g; s++) {
          var u = [p[0] + st[0] * s, p[1] + st[1] * s, p[2] + st[2] * s], v = [u[0] + st[0], u[1] + st[1], u[2] + st[2]];
          var key = u.join(',') < v.join(',') ? u.join(',') + '|' + v.join(',') : v.join(',') + '|' + u.join(',');
          var e = map.get(key);
          if (!e) { e = { a: u, b: v, ns: {}, n: 0 }; map.set(key, e); }
          e.ns[nk] = 1; e.n++;
        }
      }
    });
    var out = [], open = 0;
    map.forEach(function (e) { if (e.n % 2) open++; if (Object.keys(e.ns).length > 1 || e.n === 1) out.push([e.a.map(function (x) { return x / 2; }), e.b.map(function (x) { return x / 2; })]); });
    out.open = open;
    return out;
  }
  function gcd(a, b) { a = Mth.abs(a); b = Mth.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function gcd3(d) { return Mth.max(1, gcd(gcd(d[0], d[1]), d[2])); }

  /* ------------------------------------------------------------ rasters (validator) */
  var RES = 6; // samples per step: a twelfth of a unit
  // Samples sit a little off the lattice, so none lies on an edge (straight or 45°): a polygon and its
  // turned copy then give identical rasters when rasterised in place (rcompare turns the polygon).
  var DX = 0.0137, DY = 0.0071;
  // The silhouette along an axis by rays through the stored polygons: at each sample, the profile of
  // that axis holds the point and the other two profiles share some stretch of the ray.
  function intervalsAt(p, fixedIsX, c, lo, hi) { // stretches of the line (x = c) or (y = c) inside p
    var o = fixedIsX ? rayIntervals(p, c, lo - 1, 0, 1) : rayIntervals(p, lo - 1, c, 1, 0);
    return o.map(function (iv) { return [iv[0] + lo - 1, iv[1] + lo - 1]; });
  }
  function raySil(prof, W, H, D, axis) {
    var A = axis === 'z' ? W : axis === 'x' ? D : W, B = axis === 'z' ? H : axis === 'x' ? H : D, nA = A * RES, nB = B * RES;
    var r = new Uint8Array(nA * nB), a, b, colI = [], rowI = [];
    for (a = 0; a < nA; a++) {
      var u = (a + 0.5) / RES + DX;
      colI.push(axis === 'z' ? intervalsAt(prof.T, true, u, 0, D) : axis === 'x' ? intervalsAt(prof.T, false, u, 0, W) : intervalsAt(prof.F, true, u, 0, H));
    }
    for (b = 0; b < nB; b++) {
      var v = (b + 0.5) / RES + DY;
      rowI.push(axis === 'z' ? intervalsAt(prof.S, false, v, 0, D) : axis === 'x' ? intervalsAt(prof.F, false, v, 0, W) : intervalsAt(prof.S, true, v, 0, H));
    }
    var P = axis === 'z' ? prof.F : axis === 'x' ? prof.S : prof.T, inP = scanFill(P, nA, nB);
    for (b = 0; b < nB; b++) for (a = 0; a < nA; a++) {
      if (!inP[b * nA + a]) continue;
      if (meet(colI[a], rowI[b]).length) r[b * nA + a] = 1;
    }
    return cropRaster({ w: nA, h: nB, r: r });
  }
  // Samples of an nA × nB raster inside polygon q (origin at the raster's corner), filled row by row
  // between sorted edge crossings: the same rule as pip() (half-open in y), much faster.
  function scanFill(q, nA, nB) {
    var r = new Uint8Array(nA * nB), xs = [], n = q.length, b, i, a;
    for (b = 0; b < nB; b++) {
      var y = (b + 0.5) / RES + DY;
      xs.length = 0;
      for (i = 0; i < n; i++) {
        var u = q[i], v = q[(i + 1) % n];
        if ((u[1] > y) !== (v[1] > y)) xs.push(u[0] + (y - u[1]) * (v[0] - u[0]) / (v[1] - u[1]));
      }
      xs.sort(function (x1, x2) { return x1 - x2; });
      for (i = 0; i + 1 < xs.length; i += 2) {
        var a0 = Mth.max(0, Mth.ceil((xs[i] - DX) * RES - 0.5)), a1 = Mth.min(nA - 1, Mth.ceil((xs[i + 1] - DX) * RES - 0.5) - 1);
        for (a = a0; a <= a1; a++) r[b * nA + a] = 1;
      }
    }
    return r;
  }
  // A polygon rasterised over its own box, after turn or flip k (0–7).
  function polyRaster(p, k) {
    var x0 = INF, y0 = INF, x1 = -INF, y1 = -INF;
    p.forEach(function (v) { x0 = Mth.min(x0, v[0]); y0 = Mth.min(y0, v[1]); x1 = Mth.max(x1, v[0]); y1 = Mth.max(y1, v[1]); });
    var q = p.map(function (v) { return [v[0] - x0, v[1] - y0]; });
    if (k) q = tfPoly(q, k, x1 - x0, y1 - y0);
    var sz = tfSize(k || 0, x1 - x0, y1 - y0), nA = Mth.round(sz[0] * RES), nB = Mth.round(sz[1] * RES);
    return cropRaster({ w: nA, h: nB, r: scanFill(q, nA, nB) });
  }
  function cropRaster(R) {
    var a0 = R.w, a1 = -1, b0 = R.h, b1 = -1, a, b;
    for (b = 0; b < R.h; b++) for (a = 0; a < R.w; a++) if (R.r[b * R.w + a]) { if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    if (a1 < 0) return { w: 0, h: 0, r: new Uint8Array(0) };
    var w = a1 - a0 + 1, h = b1 - b0 + 1, out = new Uint8Array(w * h);
    for (b = 0; b < h; b++) for (a = 0; a < w; a++) out[b * w + a] = R.r[(b + b0) * R.w + a + a0];
    return { w: w, h: h, r: out };
  }
  function tfRaster(R, k) {
    var sz = tfSize(k, R.w, R.h), out = new Uint8Array(sz[0] * sz[1]);
    for (var b = 0; b < R.h; b++) for (var a = 0; a < R.w; a++) {
      if (!R.r[b * R.w + a]) continue;
      var c = tfPoint(k, a + 0.5, b + 0.5, R.w, R.h);
      out[Mth.floor(c[1]) * sz[0] + Mth.floor(c[0])] = 1;
    }
    return { w: sz[0], h: sz[1], r: out };
  }
  var DISC = [];
  (function () { for (var y = -3; y < 3; y++) for (var x = -3; x < 3; x++) { var cx = x + 0.5, cy = y + 0.5; if (cx * cx + cy * cy <= 9) DISC.push([x, y]); } })();
  // 'match' (equal boxes, IoU ≥ .985), 'differ' (boxes off by half a unit, or a difference of half a
  // unit² holding a disc of a quarter unit) or 'close', at the best of the eight alignments.
  // A: a polygon (turned and flipped here; cache: its rasters by turn), B: a raster.
  function rcompare(A, B, cache) {
    var res = 'differ', c = cache || {};
    if (!c.box) {
      var x0 = INF, y0 = INF, x1 = -INF, y1 = -INF;
      A.forEach(function (v) { x0 = Mth.min(x0, v[0]); y0 = Mth.min(y0, v[1]); x1 = Mth.max(x1, v[0]); y1 = Mth.max(y1, v[1]); });
      c.box = [Mth.round((x1 - x0) * RES), Mth.round((y1 - y0) * RES)];
    }
    for (var k = 0; k < 8 && res !== 'match'; k++) {
      var sz = tfSize(k, c.box[0], c.box[1]);
      if (Mth.abs(sz[0] - B.w) >= RES || Mth.abs(sz[1] - B.h) >= RES) continue;
      var t = c[k] || (c[k] = polyRaster(A, k));
      if (Mth.abs(t.w - B.w) >= RES || Mth.abs(t.h - B.h) >= RES) continue;
      if (t.w !== B.w || t.h !== B.h) { res = 'close'; continue; }
      var inter = 0, uni = 0, diff = new Uint8Array(t.r.length), nd = 0, n;
      for (n = 0; n < t.r.length; n++) { var x = t.r[n], y = B.r[n]; if (x && y) inter++; if (x || y) uni++; if (x !== y) { diff[n] = 1; nd++; } }
      if (uni && inter / uni >= 0.985) { res = 'match'; break; }
      // half a unit² (two steps²); samples on a diagonal edge may fall either way, so 0.45 here
      // (the generator keeps 0.5 on exact quarters)
      if (nd < 0.9 * 2 * RES * RES || !holdsDisc(diff, t.w, t.h)) res = 'close';
    }
    return res;
  }
  function holdsDisc(diff, w, h) {
    for (var b = 3; b <= h - 3; b++) for (var a = 3; a <= w - 3; a++) {
      var ok = true;
      for (var i = 0; i < DISC.length && ok; i++) if (!diff[(b + DISC[i][1]) * w + a + DISC[i][0]]) ok = false;
      if (ok) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------ solids */
  var DIMS = [5, 6, 7, 8], MAXEXT = 8; // no option is longer than MAXEXT steps either
  function profDims(W, H, D) { return { F: [W, H], T: [W, D], S: [D, H] }; }
  function buildProfiles(W, H, D, feats) {
    var dm = profDims(W, H, D), P = {};
    for (var n in dm) { P[n] = profile(dm[n][0], dm[n][1], feats[n]); if (!P[n]) return null; }
    return P;
  }
  function polysOf(P) {
    var out = {};
    for (var n in P) { var L = outline(P[n]); if (!L || L.length !== 1) return null; out[n] = L[0]; }
    return out;
  }
  // One random change to one profile's features: removed, moved, resized, added, or a corner swapped.
  // keep: only changes that keep the outline's corner count (move, resize, other side, other corner).
  function mutate(rng, feats, name, dm, cham, keep) {
    var list = feats[name].map(function (f) { return Object.assign({}, f); }), r = rng.next(), A = dm[0], B = dm[1];
    if (keep && !list.length) return null;
    if (!keep && (!list.length || r < 0.18)) { var f0 = randomFeature(rng, A, B, cham); if (!f0) return null; list.push(f0); }
    else {
      var i = rint(rng, 0, list.length - 1), f = list[i];
      if (!keep && r < 0.36 && list.length > 1) list.splice(i, 1);
      else if (f.t === 'notch') {
        var r2 = rng.next();
        if (r2 < 0.35) f.p += rpick(rng, [-2, -1, 1, 2]);
        else if (r2 < 0.6) f.w += rpick(rng, [-1, 1, 2]);
        else if (r2 < 0.85) f.d += rpick(rng, [-1, 1]);
        else f.side = (f.side + 2) % 4;
      } else if (f.t === 'step') {
        var r3 = rng.next();
        if (r3 < 0.35) f.a += rpick(rng, [-1, 1]); else if (r3 < 0.7) f.b += rpick(rng, [-1, 1]); else f.c = (f.c + rpick(rng, [1, 2, 3])) % 4;
      } else if (rng.next() < 0.5) f.L = f.L === 2 ? 3 : 2; else f.c = (f.c + rpick(rng, [1, 2, 3])) % 4;
      if ((f.w !== undefined && f.w < 2) || (f.d !== undefined && f.d < 1) || (f.a !== undefined && f.a < 2) || (f.b !== undefined && f.b < 2)) return null;
    }
    var out = {}; for (var n in feats) out[n] = n === name ? list : feats[n];
    return out;
  }
  // The too-large foil (note R3 §8.5 "a strict superset", D1 §6.6 "too large"), built and OFF (SUPERSET): with it
  // on, foils level 2's hidden parent of the key's family is an opening the solid would pass through with room
  // to spare: the key's profile with one feature taken out, or made shallower, narrower or shorter (loosen). The
  // key and its siblings are the parent with one cut added back (tighten): the feature taken out put back
  // somewhere else or resized, or one feature grown; so the key is not the one opening with the most cut away,
  // and its siblings keep its corner count. loosen returns { list, how ('out' or 'shrink'), f }; tighten a list;
  // either may give null. Off because the key always fits inside that foil: "pick the opening that fits inside
  // another" found the key 55.8 % of the time and "one of the most alike pair" 34.2 % (720 items above the band,
  // 10 Dec), against chance + 10; shipping it needs a scoped exception, the lead's call
  // (docs/dev/progress/P2-D.md, item 5).
  var SUPERSET = false;
  function loosen(rng, list) {
    if (!list.length) return null;
    var i = rint(rng, 0, list.length - 1), f = Object.assign({}, list[i]), out = list.map(function (x) { return Object.assign({}, x); });
    var shr = [];
    if (f.t === 'notch') { if (f.d >= 2) shr.push('d'); if (f.w >= 3) shr.push('w', 'wl'); }
    else if (f.t === 'step') { if (f.a >= 3) shr.push('a'); if (f.b >= 3) shr.push('b'); }
    if (!shr.length || rng.chance(0.5)) { out.splice(i, 1); return { list: out, how: 'out', f: f }; }
    var s = rpick(rng, shr);
    if (s === 'd') f.d--; else if (s === 'w') f.w--; else if (s === 'wl') { f.w--; f.p++; } else if (s === 'a') f.a--; else f.b--;
    out[i] = f;
    return { list: out, how: 'shrink', f: f };
  }
  function tighten(rng, list, how, f0, A, B, cham) {
    var out = list.map(function (x) { return Object.assign({}, x); });
    if (how === 'out' ? rng.chance(0.85) : rng.chance(0.15)) { // a feature of the kind taken out, moved or resized, or anywhere
      var nf = null;
      if (rng.chance(0.6)) { var m = mutate(rng, { L: [f0] }, 'L', [A, B], cham, true); nf = m && m.L[0]; }
      for (var t = 0; t < 8 && !nf; t++) { var rf = randomFeature(rng, A, B, cham); if (rf && rf.t === f0.t) nf = rf; }
      if (!nf) return null;
      out.push(nf);
      return out;
    }
    if (!out.length) return null;
    var i = rint(rng, 0, out.length - 1), g = out[i], len = g.side % 2 ? B : A, dep = g.side % 2 ? A : B, r = rng.next();
    if (g.t === 'notch') {
      if (r < 0.4) g.d++; else { g.w++; if (r < 0.7) g.p--; }
      if (g.d > Mth.min(3, dep - 3) || g.w > Mth.min(4, len - 4) || g.p < 2 || g.p + g.w > len - 2) return null;
    } else if (g.t === 'step') {
      if (r < 0.5) g.a++; else g.b++;
      if (g.a > Mth.min(4, A - 3) || g.b > Mth.min(4, B - 3)) return null;
    } else { g.L++; if (g.L > 3) return null; }
    return out;
  }
  // Every quarter of grid a lies in grid b, and b holds more (b is a strict superset of a, same box).
  function within(a, b) {
    if (a.A !== b.A || a.B !== b.B) return false;
    var more = false;
    for (var k = 0; k < a.m.length; k++) { if (a.m[k] & ~b.m[k]) return false; if (b.m[k] !== a.m[k]) more = true; }
    return more;
  }
  // The outline stretched or squeezed by at least 25 % along one of its axes: a band of identical full
  // or empty columns (rows) repeated or taken out, the corner count kept; never past MAXEXT steps.
  // one (version 4, foils level 2): by a single step, 12.5 to 20 % of a side of five to eight steps.
  function stretch(rng, g, one) {
    var horiz = rng.chance(0.5), A = g.A, B = g.B, n = horiz ? A : B, add = one ? 1 : Mth.max(2, Mth.ceil(0.25 * n)), same = [], i, j;
    for (i = 1; i < n; i++) {
      var eq = true;
      for (j = 0; j < (horiz ? B : A) && eq; j++) { var a = horiz ? g.m[j * A + i] : g.m[i * A + j], b = horiz ? g.m[j * A + i - 1] : g.m[(i - 1) * A + j]; if (a !== b || (a !== 15 && a !== 0)) eq = false; }
      if (eq) same.push(i);
    }
    if (!same.length) return null;
    var grow = n + add <= MAXEXT && (n - add < 3 || rng.chance(0.5)), at, out, len2 = grow ? n + add : n - add;
    if (!grow) { // squeeze: take out `add` columns, each a copy of the one before it
      if (len2 < 3) return null;
      var runs = same.filter(function (x) { for (var k = 0; k < add; k++) if (same.indexOf(x + k) < 0) return false; return true; });
      if (!runs.length) return null;
      at = rpick(rng, runs);
    } else at = rpick(rng, same);
    out = horiz ? qgrid(len2, B) : qgrid(A, len2);
    for (j = 0; j < out.B; j++) for (i = 0; i < out.A; i++) {
      var u = horiz ? i : j, su = grow ? (u < at ? u : u < at + add ? at : u - add) : (u < at ? u : u + add);
      var si = horiz ? su : i, sj = horiz ? j : su;
      out.m[j * out.A + i] = g.m[sj * A + si];
    }
    return out;
  }

  /* ------------------------------------------------------------ shortcut solvers (options as grids) */
  function pickShare(scores, high) {
    var best = high ? -INF : INF, ties = 0, i;
    for (i = 0; i < scores.length; i++) if (high ? scores[i] > best : scores[i] < best) best = scores[i];
    for (i = 0; i < scores.length; i++) if (scores[i] === best) ties++;
    return scores[0] === best ? 1 / ties : 0;
  }
  // The stem-based counting solvers look at the solid: the corner counts of its three outlines, and of
  // its most featured faces (ties: each as likely).
  var SOLVERS = ['largest area', 'smallest area', 'most corners', 'fewest corners', 'like the others', 'odd one out', 'box fits the solid',
    'corners = a face outline\'s', 'corners = the most featured face\'s', 'box and corners = a face outline\'s',
    // v1.2 (RV-items-1.2 H4): the share of its box an opening fills (the least or the most cut away), 35-43 % at
    // test-range levels against a 30 % bound while only areas were held
    'least cut away', 'most cut away',
    // version 4 (item review RV-items-1.3 H4): which openings fit inside which (same box after a turn or flip, with
    // room to spare): the opening the most others fit inside, and one that fits inside another
    'contains the most others', 'fits inside another'];
  // Grid a, under some turn or flip, lies inside grid b (same box) and b holds more: a fits inside b.
  function fitsIn(a, b) {
    for (var k = 0; k < 8; k++) {
      var t = tfGrid(a, k);
      if (t.A !== b.A || t.B !== b.B) continue;
      var ok = true, more = false;
      for (var n = 0; n < t.m.length && ok; n++) { if (t.m[n] & ~b.m[n]) ok = false; else if (b.m[n] !== t.m[n]) more = true; }
      if (ok && more) return true;
    }
    return false;
  }
  function fitsBox(g, W, H, D) {
    var pairs = [[W, H], [W, D], [D, H]];
    return pairs.some(function (p) { return (g.A === p[0] && g.B === p[1]) || (g.A === p[1] && g.B === p[0]); }) ? 1 : 0;
  }
  function boxIs(g, A, B) { return (g.A === A && g.B === B) || (g.A === B && g.B === A); }
  // set[0] is the key; entries { g, corners, id }; M: distances by id; C: fitsIn by id; S: the solid ({ W, H, D, outs:
  // [{ A, B, corners }] per profile, top: indices of the most featured profiles }).
  function shares(set, S, M, C) {
    var ar = set.map(function (o) { return area4(o.g); }), co = set.map(function (o) { return o.corners; });
    var sum = set.map(function (a, i) { var s = 0; set.forEach(function (b, j) { if (i !== j) s += M ? M[a.id][b.id] : dist(a.g, b.g); }); return s; });
    var fit = set.map(function (o) { return fitsBox(o.g, S.W, S.H, S.D); });
    var anyC = set.map(function (o) { return S.outs.some(function (q) { return q.corners === o.corners; }) ? 1 : 0; });
    var topC = 0;
    S.top.forEach(function (t) { topC += pickShare(set.map(function (o) { return o.corners === S.outs[t].corners ? 1 : 0; }), true) / S.top.length; });
    var boxC = set.map(function (o) { return S.outs.some(function (q) { return q.corners === o.corners && boxIs(o.g, q.A, q.B); }) ? 1 : 0; });
    var fill = set.map(function (o, i) { return Mth.round(1e6 * ar[i] / (o.g.A * o.g.B)); });
    var inside = function (a, b) { return C ? C[a.id][b.id] : fitsIn(a.g, b.g); };
    var holds = set.map(function (b) { var n = 0; set.forEach(function (a) { if (a !== b && inside(a, b)) n++; }); return n; });
    var inAny = set.map(function (a) { return set.some(function (b) { return a !== b && inside(a, b); }) ? 1 : 0; });
    return [pickShare(ar, true), pickShare(ar, false), pickShare(co, true), pickShare(co, false), pickShare(sum, false), pickShare(sum, true), pickShare(fit, true),
      pickShare(anyC, true), topC, pickShare(boxC, true), pickShare(fill, true), pickShare(fill, false), pickShare(holds, true), pickShare(inAny, true)];
  }
  var WEIGHTS = [1, 1, 1, 1, 3, 1.5, 1.5, 2.5, 2, 1, 4, 1.5, 3, 2];
  // minSame (the starter band): at least that many foils share the key's box, as far as the sample allows.
  // The composition of two of the eight turns and flips (k1 first, then k2), as one of them.
  function tfThen(k1, k2) {
    var a = tfPoint(k2, tfPoint(k1, 1, 0, 0, 0)[0], tfPoint(k1, 1, 0, 0, 0)[1], 0, 0), b = tfPoint(k2, tfPoint(k1, 0, 1, 0, 0)[0], tfPoint(k1, 0, 1, 0, 0)[1], 0, 0);
    for (var k = 0; k < 8; k++) { var u = tfPoint(k, 1, 0, 0, 0), v = tfPoint(k, 0, 1, 0, 0); if (u[0] === a[0] && u[1] === a[1] && v[0] === b[0] && v[1] === b[1]) return k; }
    return k1;
  }
  // An option's drawing turn for the level (dim 'turn'): its face as seen; that turned by quarter steps;
  // any of the eight.
  function optionTf(rng, p, pose, axis) {
    var seen = seenTf(pose, axis);
    if (p.turn === 0) return seen;
    if (p.turn === 1) return tfThen(seen, rint(rng, 0, 3));
    return rint(rng, 0, 7);
  }
  // needSup (version 4, foils level 2): exactly one foil is the too-large parent (kind 'superset'), always
  // among the twelve candidates tried.
  function chooseFoils(rng, key, pool, S, needProp, minSame, needSup) {
    var idx = rshuffle(rng, pool.map(function (_, i) { return i; })).slice(0, 12), best = null, bestScore = INF;
    if (needSup) {
      var si = -1;
      pool.forEach(function (o, i) { if (o.kind === 'superset') si = i; });
      if (si < 0) return null;
      if (idx.indexOf(si) < 0) idx[idx.length - 1] = si;
    }
    var all = [key].concat(idx.map(function (i) { return pool[i]; })), M = [], C = [];
    all.forEach(function (o, i) { o.id = i; M.push([]); C.push([]); });
    // every candidate's eight turns and flips once (dist and fitsIn by hand on them: the same answers, fewer grids)
    var TG = all.map(function (o) { var out = []; for (var k = 0; k < 8; k++) out.push(tfGrid(o.g, k)); return out; }), AR = all.map(function (o) { return area4(o.g); });
    function pair(i, j) {
      var b = all[j].g, best = 2000, inside = false;
      for (var k = 0; k < 8; k++) {
        var t = TG[i][k];
        if (t.A !== b.A || t.B !== b.B) continue;
        var d = 0, sub = AR[i] < AR[j];
        for (var n = 0; n < t.m.length; n++) { var x = t.m[n] ^ b.m[n]; if (x) { d += (x & 1) + (x >> 1 & 1) + (x >> 2 & 1) + (x >> 3 & 1); if (t.m[n] & ~b.m[n]) sub = false; } }
        if (d < best) best = d;
        if (sub && d > 0) inside = true;
      }
      return [best, inside];
    }
    all.forEach(function (a, i) { all.forEach(function (b, j) {
      if (i === j) { M[i][j] = 0; C[i][j] = false; return; }
      var pr = pair(i, j);
      M[i][j] = j < i ? M[j][i] : pr[0]; C[i][j] = pr[1];
    }); });
    // each solver's aim for the key in this item: right (1) about one time in five, so no rule finds it more often or
    // learns to avoid it. The containment rules (version 4): "contains the most others" never aims at the key and "fits
    // inside another" one time in ten, because the family's nesting puts the key on top often enough by itself (with one
    // in five, "contains the most others" stayed near 30 % on the starter band; avoiding the top container then finds
    // the key a quarter of the time at most)
    var want = SOLVERS.map(function (_, k) { return rng.chance(k === 12 ? 0 : k === 13 ? 0.1 : 0.2) ? 1 : 0; });
    function same(o) { return o.kind !== 'proportion' && o.g.A === key.g.A && o.g.B === key.g.B; }
    var needSame = Mth.min(minSame || 0, all.slice(1).filter(same).length);
    for (var a = 0; a < idx.length; a++) for (var b = a + 1; b < idx.length; b++) for (var c = b + 1; c < idx.length; c++) for (var d = c + 1; d < idx.length; d++) {
      var set = [pool[idx[a]], pool[idx[b]], pool[idx[c]], pool[idx[d]]];
      var np = set.filter(function (o) { return o.kind === 'proportion'; }).length;
      if (np !== (needProp ? 1 : 0)) continue;
      if (needSup && set.filter(function (o) { return o.kind === 'superset'; }).length !== 1) continue;
      if (needSame && set.filter(same).length < needSame) continue;
      var sh = shares([key].concat(set), S, M, C), score = 0;
      for (var k = 0; k < sh.length; k++) score += WEIGHTS[k] * Mth.abs(sh[k] - want[k]);
      if (score < bestScore - 1e-9) { bestScore = score; best = set; }
    }
    return best;
  }

  /* ------------------------------------------------------------ the starter band (v1.2) */
  // The turn or flip (0–7) that shows a profile's polygon the way its face is seen straight on from
  // the viewer's side of the posed solid: the camera of the view's show-me (a side face seen level,
  // the top seen from above with the front at the bottom). Integer arithmetic: R is a signed permutation.
  function seenTf(pose, axis) {
    var R = POSES[pose], a = AXES.indexOf(axis), w = [R[a], R[3 + a], R[6 + a]];
    if (w[0] * VIEW[0] + w[1] * VIEW[1] + w[2] * VIEW[2] < 0) w = [-w[0], -w[1], -w[2]];
    var right = Mth.abs(w[1]) > 0.5 ? [1, 0, 0] : [w[2], 0, -w[0]], up = Mth.abs(w[1]) > 0.5 ? [0, 0, -1] : [0, 1, 0];
    var name = PROF_OF[axis], eu = name === 'S' ? 2 : 0, ev = name === 'T' ? 2 : 1;
    function scr(ax) { var d = [R[ax], R[3 + ax], R[6 + ax]]; return [right[0] * d[0] + right[1] * d[1] + right[2] * d[2], up[0] * d[0] + up[1] * d[1] + up[2] * d[2]]; }
    var su = scr(eu), sv = scr(ev);
    for (var k = 0; k < 8; k++) {
      var pu = tfPoint(k, 1, 0, 0, 0), pv = tfPoint(k, 0, 1, 0, 0);
      if (pu[0] === su[0] && pu[1] === su[1] && pv[0] === sv[0] && pv[1] === sv[1]) return k;
    }
    return 0;
  }
  // A starter feature (note D2 §3.4): notches at least two steps deep, so no step of the outline is a
  // single lattice step (RV-play-dat: one-step notches were readable only when zoomed); chamfers of
  // two to four steps.
  function bandFeatOk(f, A, B) {
    if (!f) return false;
    if (f.t === 'notch') {
      var len = f.side % 2 ? B : A, dep = f.side % 2 ? A : B;
      return f.w >= 2 && f.w <= Mth.min(4, len - 4) && f.d >= 2 && f.d <= Mth.min(3, dep - 3) && f.p >= 2 && f.p + f.w <= len - 2;
    }
    if (f.t === 'step') return f.a >= 2 && f.b >= 2 && f.a <= Mth.min(4, A - 3) && f.b <= Mth.min(4, B - 3);
    return f.L >= 2 && f.L <= Mth.min(4, A - 2, B - 2);
  }
  // A starter feature of kind t ('notch', 'step', 'cham'; null: a notch or a step) on an A × B profile.
  function bandFeature(rng, A, B, t) {
    for (var i = 0; i < 12; i++) {
      var f = t === 'cham' ? { t: 'cham', c: rint(rng, 0, 3), L: rint(rng, 2, 4) } : randomFeature(rng, A, B, false);
      if (f && (!t || f.t === t) && bandFeatOk(f, A, B)) return f;
    }
    return null;
  }
  // One change to a starter feature that keeps its kind, so the outline keeps its corner count: a
  // notch moved, widened, deepened or put on a neighbouring side (the opposite side would only mirror
  // it); a step widened, heightened or turned the other way round; a chamfer resized.
  function bandMutate(rng, f, A, B) {
    var g = Object.assign({}, f), r = rng.next();
    if (f.t === 'notch') {
      if (r < 0.3) g.p += rpick(rng, [-2, -1, 1, 2]);
      else if (r < 0.5) g.w += rpick(rng, [-1, 1]);
      else if (r < 0.7) g.d += rpick(rng, [-1, 1]);
      else { g.side = (f.side + rpick(rng, [1, 3])) % 4; var len = g.side % 2 ? B : A; g.p = rint(rng, 2, Mth.max(2, len - g.w - 2)); }
    } else if (f.t === 'step') {
      if (r < 0.4) g.a += rpick(rng, [-1, 1]); else if (r < 0.8) g.b += rpick(rng, [-1, 1]); else { g.a = f.b; g.b = f.a; }
    } else g.L = f.L + rpick(rng, [-2, -1, 1, 2]);
    return bandFeatOk(g, A, B) ? g : null;
  }

  /* ------------------------------------------------------------ generate */
  var stats = { tries: 0, nulls: 0, invalid: 0, errors: 0, fallbacks: 0, unseen: 0, interact: 0, place: 0, lastInvalid: null, lastError: null, fullest: 0 };
  function sameGrid(a, b) { if (a.A !== b.A || a.B !== b.B) return false; for (var k = 0; k < a.m.length; k++) if (a.m[k] !== b.m[k]) return false; return true; }
  // dim 'features': features per profile, dealt to the three profiles in a random order. Level 0 (v1.2,
  // the starter band): one feature in all, on the key's own profile; the other two profiles stay plain.
  // Version 3 (PLAN milestone 8, note D1 §6.6 and addendum A.1 row 16): '2 in all', one feature on the key's
  // own profile and one on another, is the easy end of the test range (RV-B §3); the third profile stays plain.
  var FEATURES = [[1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 1], [2, 2, 1], [2, 2, 2]], EDGES = ['straight', 'chamfers'], POSE = ['upright', 'lying'], FOILS = ['features', 'proportion', 'near fits'];
  var FEATURE_LABELS = ['1 in all (starter)', '2 in all', '1 + 1 + 1', '2 + 1 + 1', '2 + 2 + 1', '2 + 2 + 2'];
  // dim 'turn' (version 3, note D1 §6.6, addendum A.1 row 15): every opening drawn as its face is seen,
  // then turned in quarter steps from there, then turned or flipped (the official rules let the solid go in
  // any way round, so the fitting opening may show turned and mirrored: the test range).
  var TURN = ['as seen', 'turned', 'turned or flipped'];
  // dim 'foils' (version 4): 'near fits', a proportion foil a single step off and the too-large parent, beyond the
  // format's size differences of a quarter or more (D1 addendum A.1 row 17)
  var LEVEL_TAGS = { features: ['below', 'test', 'test', 'test', 'test', 'test'], foils: ['test', 'test', 'beyond'], turn: ['below', 'below', 'test'] };
  // dim 'keyview': the face the key comes from, as world axes of the picture: front (z), side (x), top
  // (y). Every level mixes faces, and over the three levels each face is the key in a third of items,
  // so no single face is the place to look (the front is seen most, the top least).
  var KEYVIEW = ['front, sometimes side', 'front, side or top', 'top, sometimes side'], KEYVIEW_SETS = [[2, 2, 0], [2, 0, 1], [0, 1, 1]];
  function lvl(params, k, n) { var x = params ? params[k] : 0; return Number.isInteger(x) && x >= 0 && x < n ? x : 0; }
  function cleanParams(params) {
    return { features: lvl(params, 'features', 6), edges: lvl(params, 'edges', 2), keyview: lvl(params, 'keyview', 3), pose: lvl(params, 'pose', 2), foils: lvl(params, 'foils', 3), turn: lvl(params, 'turn', 3) };
  }
  // A foil candidate joins the pool when it fits the box limit, differs clearly from every silhouette of
  // the solid and from every candidate already in, and has one outline.
  function admitInto(pool, crops) {
    return function (g, kind, axis) {
      if (!g || Mth.max(g.A, g.B) > MAXEXT) return;
      if (AXES.some(function (a) { return compare(g, crops[a]) !== 'differ'; })) return;
      if (pool.some(function (o) { return compare(g, o.g) !== 'differ'; })) return;
      var L = outline(g);
      if (!L || L.length !== 1) return;
      pool.push({ g: g, kind: kind, axis: axis, corners: L[0].length, poly: L[0] });
    };
  }
  // The starter band (note D2 §3.4): one feature in all, on the key's own profile, so the solid is a box
  // with one notch, step or slanted cut running through it. Foils: the key's outline with its feature
  // moved, resized or on another side (a hidden parent one change away, so the key is not the centre of
  // its family; the corner count kept, so counting corners is no way to the key; at least two share the
  // key's box), and the same kind of feature on the box of another face, whose own outline is plain.
  // Every option is drawn as its face is seen straight on (seenTf): the key needs no turn or flip, and
  // orientation is no cue.
  function buildBand(rng, p) {
    var dims = rshuffle(rng, DIMS).slice(0, 3), W = dims[0], H = dims[1], D = dims[2];
    var pose = rpick(rng, POSE_SETS[p.pose]), keyAxis = axisFacing(POSES[pose], rpick(rng, KEYVIEW_SETS[p.keyview])), keyProf = PROF_OF[keyAxis];
    var dm = profDims(W, H, D), names = ['F', 'T', 'S'], A = dm[keyProf][0], B = dm[keyProf][1];
    var pf0 = bandFeature(rng, A, B, p.edges === 1 ? 'cham' : null);
    // steps and chamfers sit on a key face of at least 6 × 6 steps, so its outline has two or more
    // relatives of the same kind on its own box
    if (!pf0 || (pf0.t !== 'notch' && Mth.min(A, B) < 6)) { stats.place++; return null; }
    // Version 4 (item review RV-items-1.3 H4; build() has the reasons): the feature drawn is the hidden parent's, and
    // the key's is one of its children, drawn as its siblings are below
    // (a key whose feature would not show in the picture, or would cut another outline, is drawn again, up to twelve times)
    var kf = null, feats = { F: [], T: [], S: [] }, P = null, polys = null;
    for (var kt = 0; kt < 12 && !P; kt++) {
      kf = bandMutate(rng, pf0, A, B);
      if (kf && rng.chance(0.4)) kf = bandMutate(rng, kf, A, B) || kf;
      if (!kf || !profile(A, B, [kf])) continue;
      feats[keyProf] = [kf];
      var Q = buildProfiles(W, H, D, feats), ps = Q && polysOf(Q);
      if (!ps) continue;
      if (featuresSeen(ps, W, H, D, pose).some(function (s) { return s.hits < SEEN_MIN; })) { stats.unseen++; continue; }
      var S3 = sils(Q);
      if (!sameGrid(S3.z, Q.F) || !sameGrid(S3.y, Q.T) || !sameGrid(S3.x, Q.S)) { stats.interact++; continue; }
      P = Q; polys = ps;
    }
    if (!P) return null;
    var crops = { z: P.F, y: P.T, x: P.S }, key = crops[keyAxis], pool = [], admit = admitInto(pool, crops);
    function grid(name, f) { var d = dm[name]; return bandFeatOk(f, d[0], d[1]) ? profile(d[0], d[1], [f]) : null; }
    var parent = grid(keyProf, pf0) ? pf0 : null;
    if (!parent) return null;
    admit(grid(keyProf, parent), 'feature', keyAxis);
    for (var m = 0; m < 40 && pool.length < 9; m++) {
      var sf = bandMutate(rng, parent, A, B);
      if (sf && rng.chance(0.4)) sf = bandMutate(rng, sf, A, B) || sf;
      if (sf) admit(grid(keyProf, sf), 'feature', keyAxis);
    }
    names.forEach(function (nm) {
      if (nm === keyProf) return;
      for (var k = 0; k < 3; k++) { var tf = bandFeature(rng, dm[nm][0], dm[nm][1], kf.t); if (tf) admit(grid(nm, tf), 'face', AXIS_OF[nm]); }
    });
    // foils level 2 on the band (version 4): the proportion foil by a single step; the too-large foil (SUPERSET)
    // would only come above the band (a starter feature shrunk is hard to see, and taken out it leaves a plain box)
    if (p.foils >= 1) {
      var sibs = pool.filter(function (o) { return o.axis === keyAxis; });
      for (var s = 0; s < 8; s++) { var st = stretch(rng, sibs.length && rng.chance(0.75) ? rpick(rng, sibs).g : key, p.foils === 2); if (st) admit(st, 'proportion', keyAxis); }
    }
    if (pool.length < 4) return null;
    var keyO = { g: key, kind: 'key', axis: keyAxis, corners: polys[keyProf].length, poly: polys[keyProf] };
    var nF = names.map(function (nm2) { return feats[nm2].length; }), mx = Mth.max.apply(null, nF);
    var solid = { W: W, H: H, D: D, outs: names.map(function (nm2) { return { A: dm[nm2][0], B: dm[nm2][1], corners: polys[nm2].length }; }), top: [0, 1, 2].filter(function (i) { return nF[i] === mx; }) };
    var set = chooseFoils(rng, keyO, pool, solid, p.foils >= 1, 2);
    // at least two foils on the key's box (one for a chamfer: two sizes one step apart are too close to
    // tell, so a chamfer has a single relative on its own box)
    if (!set || set.filter(function (o) { return o.kind === 'feature'; }).length < (kf.t === 'cham' ? 1 : 2)) return null;
    var perm = rshuffle(rng, [0, 1, 2, 3, 4]), all = [keyO].concat(set);
    var options = perm.map(function (i) {
      var o = all[i], k = optionTf(rng, p, pose, o.axis), sz = tfSize(k, o.g.A, o.g.B);
      return { kind: o.kind, axis: o.axis, tf: k, w: sz[0], h: sz[1], poly: tfPoly(o.poly, k, o.g.A, o.g.B) };
    });
    var fl = {};
    names.forEach(function (nm2) { fl[nm2] = feats[nm2].map(function (x) { return x.t; }); });
    return { W: W, H: H, D: D, prof: polys, feats: fl, pose: pose, keyAxis: keyAxis, key: perm.indexOf(0), options: options };
  }
  function build(rng, p) {
    if (p.features === 0) return buildBand(rng, p);
    var dims = rshuffle(rng, DIMS).slice(0, 3), W = dims[0], H = dims[1], D = dims[2];
    var pose = rpick(rng, POSE_SETS[p.pose]), keyAxis = axisFacing(POSES[pose], rpick(rng, KEYVIEW_SETS[p.keyview])), keyProf = PROF_OF[keyAxis];
    var cham = p.edges === 1, dm = profDims(W, H, D), feats = { F: [], T: [], S: [] }, names = ['F', 'T', 'S'];
    // The level's counts dealt to the profiles at random, without regard to the key; '2 in all' keeps one
    // on the key's own profile (a plain key would be a bare rectangle) and one on another.
    var counts = rshuffle(rng, FEATURES[p.features]), order = rshuffle(rng, [0, 1, 2]), first = true;
    if (p.features === 1) { var ki = names.indexOf(keyProf), oth = rpick(rng, [0, 1, 2].filter(function (x) { return x !== ki; })); counts = [0, 1, 2].map(function (x) { return x === ki || x === oth ? 1 : 0; }); }
    for (var q = 0; q < 3; q++) {
      var name = names[order[q]], cnt = counts[order[q]];
      for (var f = 0; f < cnt; f++) {
        var placed = false;
        for (var t = 0; t < 12 && !placed; t++) {
          var nf = randomFeature(rng, dm[name][0], dm[name][1], cham);
          if (cham && first && nf && nf.t !== 'cham' && rng.chance(0.6)) nf = { t: 'cham', c: rint(rng, 0, 3), L: rint(rng, 2, 3) };
          if (!nf) continue;
          var trial = feats[name].concat([nf]);
          if (profile(dm[name][0], dm[name][1], trial)) { feats[name] = trial; placed = true; first = false; }
        }
        if (!placed) { stats.place++; return null; }
      }
    }
    if (cham && !names.some(function (nm) { return feats[nm].some(function (x) { return x.t === 'cham'; }); })) return null;
    // Version 4 (item review RV-items-1.3 H4): the features placed so far are the hidden parent's; the key is one of
    // its children, drawn exactly as its siblings are drawn below (one change that keeps the corner count, and a
    // second one four times in ten), so which openings fit inside which is the same for the key as for any child.
    // When the key came first and the parent was a change of it, the parent and its children were more often cut
    // deeper than the key (a feature cannot shrink below its least size), and "the opening the most others fit
    // inside" found the key 36 % of the time (45 % at two in all). The too-large parent (SUPERSET) keeps the old order.
    var parent = null, near = p.foils === 2 && SUPERSET, loose = null, kA = dm[keyProf][0], kB = dm[keyProf][1];
    // The solid: every feature shows in the picture, and each silhouette is its own profile (no profile cuts away
    // another's outline: no interactions), so every outline is a profile polygon spanning its full rectangle. A key
    // drawn from the parent that breaks either is drawn once more before the whole solid is (more redraws cost more
    // time on the hardest levels than they save).
    var P = null, polys = null;
    function solidOf(fs) {
      var Q = buildProfiles(W, H, D, fs), ps = Q && polysOf(Q);
      if (!ps) return false;
      if (featuresSeen(ps, W, H, D, pose).some(function (x) { return x.hits < SEEN_MIN; })) { stats.unseen++; return false; }
      var S3 = sils(Q);
      if (!sameGrid(S3.z, Q.F) || !sameGrid(S3.y, Q.T) || !sameGrid(S3.x, Q.S)) { stats.interact++; return false; }
      P = Q; polys = ps;
      return true;
    }
    if (!near) {
      var kid = null;
      for (var kt = 0; kt < 2 && !P; kt++) {
        kid = mutate(rng, feats, keyProf, dm[keyProf], cham, true);
        if (kid && rng.chance(0.4)) kid = mutate(rng, kid, keyProf, dm[keyProf], cham, true) || kid;
        if (kid && profile(kA, kB, kid[keyProf])) solidOf(kid);
      }
      if (!P) return null;
      parent = feats; feats = kid;
    } else if (!solidOf(feats)) return null;
    var crops = { z: P.F, y: P.T, x: P.S }, key = crops[keyAxis], keyL = [polys[keyProf]];
    // Foil candidates: neighbouring solids' outlines (every axis), and resized outlines of the key's family.
    var pool = [], admit = admitInto(pool, crops);
    // The hidden parent, one change away from the key's profile (above): its other children are foils too, so
    // the key is not the centre of the family (the "most like the others" solver).
    // The key's own profile foils are its siblings (other children of the parent), never its children.
    // Most changes keep the corner count (corner counting is not a way to the key).
    if (near) { // foils level 2 with SUPERSET on: the parent is too large, a strict superset of the key (loosen)
      for (var pz = 0; pz < 24 && !parent; pz++) {
        var lz = loosen(rng, feats[keyProf]), gz = lz && profile(kA, kB, lz.list);
        if (gz && within(key, gz)) { parent = {}; for (var nz in feats) parent[nz] = nz === keyProf ? lz.list : feats[nz]; loose = lz; }
      }
    }
    if (!parent) return null;
    var gp = profile(dm[keyProf][0], dm[keyProf][1], parent[keyProf]);
    if (gp) admit(gp, near ? 'superset' : 'feature', keyAxis); // the parent itself: the centre of the key's family
    if (near && !pool.some(function (o) { return o.kind === 'superset'; })) return null;
    for (var m = 0; m < 90 && pool.length < 20; m++) {
      var r0 = rng.next(), nm = r0 < 0.88 ? keyProf : rpick(rng, names.filter(function (x) { return x !== keyProf; })), fe;
      if (near && nm === keyProf) { var tl = tighten(rng, parent[keyProf], loose.how, loose.f, kA, kB, cham); fe = null; if (tl) { fe = {}; for (var nt in parent) fe[nt] = nt === keyProf ? tl : parent[nt]; } }
      else fe = mutate(rng, nm === keyProf ? parent : feats, nm, dm[nm], cham, rng.chance(0.85));
      if (fe && nm === keyProf && rng.chance(0.4)) fe = mutate(rng, fe, nm, dm[nm], cham, true) || fe; // farther siblings too
      if (!fe) continue;
      var g2 = profile(dm[nm][0], dm[nm][1], fe[nm]);
      if (g2) admit(g2, 'feature', AXIS_OF[nm]);
    }
    // The proportion foil: an outline of the key's family resized, usually a sibling's, so the key and
    // the proportion foil are not a matched pair among the options; at foils level 2 by a single step.
    if (p.foils >= 1) {
      var sibs = pool.filter(function (o) { return o.axis === keyAxis && o.kind === 'feature'; });
      for (var s = 0; s < 8; s++) { var st = stretch(rng, sibs.length && rng.chance(0.75) ? rpick(rng, sibs).g : key, p.foils === 2); if (st) admit(st, 'proportion', keyAxis); }
    }
    var keyO = { g: key, kind: 'key', axis: keyAxis, corners: keyL[0].length, poly: keyL[0] };
    if (pool.length < 4) return null;
    var nF = names.map(function (nm2) { return feats[nm2].length; }), mx = Mth.max.apply(null, nF);
    var solid = { W: W, H: H, D: D, outs: names.map(function (nm2) { return { A: dm[nm2][0], B: dm[nm2][1], corners: polys[nm2].length }; }), top: [0, 1, 2].filter(function (i) { return nF[i] === mx; }) };
    // v1.2 (RV-items-1.2 H4): where no wrong outline fills as much of its box as the key's, "the least cut away"
    // would find the key whatever the choice; such solids are mostly drawn again
    var fillOf = function (o) { return area4(o.g) / (o.g.A * o.g.B); }, kFill = fillOf(keyO);
    if (!pool.some(function (o) { return fillOf(o) >= kFill - 1e-9; }) && rng.chance(0.75)) { stats.fullest++; return null; }
    var set = chooseFoils(rng, keyO, pool, solid, p.foils >= 1, 0, near);
    if (!set) return null;
    var perm = rshuffle(rng, [0, 1, 2, 3, 4]), all = [keyO].concat(set);
    var options = perm.map(function (i) {
      var o = all[i], k = optionTf(rng, p, pose, o.axis), sz = tfSize(k, o.g.A, o.g.B);
      return { kind: o.kind, axis: o.axis, tf: k, w: sz[0], h: sz[1], poly: tfPoly(o.poly, k, o.g.A, o.g.B) };
    });
    var fl = {};
    names.forEach(function (nm2) { fl[nm2] = feats[nm2].map(function (x) { return x.t; }); });
    return { W: W, H: H, D: D, prof: polys, feats: fl, pose: pose, keyAxis: keyAxis, key: perm.indexOf(0), options: options };
  }

  /* ------------------------------------------------------------ validate (independent) */
  function okPoly(p, A, B, lattice) {
    if (!Array.isArray(p) || p.length < 3 || p.length > 64) return false;
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length];
      if (!Array.isArray(a) || a.length !== 2 || !isFinite(a[0]) || !isFinite(a[1])) return false;
      if (a[0] < 0 || a[1] < 0 || a[0] > A || a[1] > B) return false;
      if (Mth.round(a[0] * lattice) !== a[0] * lattice || Mth.round(a[1] * lattice) !== a[1] * lattice) return false;
      var dx = Mth.abs(b[0] - a[0]), dy = Mth.abs(b[1] - a[1]);
      if (!(dx === 0 || dy === 0 || dx === dy) || dx + dy === 0) return false;
    }
    return polyArea(p) > 0;
  }
  function spans(p, A, B) {
    var x0 = INF, x1 = -INF, y0 = INF, y1 = -INF;
    p.forEach(function (v) { x0 = Mth.min(x0, v[0]); x1 = Mth.max(x1, v[0]); y0 = Mth.min(y0, v[1]); y1 = Mth.max(y1, v[1]); });
    return x0 === 0 && y0 === 0 && x1 === A && y1 === B;
  }
  function validate(item) {
    try {
      if (!item || !item.prof) return 'no profiles';
      var W = item.W, H = item.H, D = item.D;
      if (![W, H, D].every(function (v) { return DIMS.indexOf(v) >= 0; }) || W === H || W === D || H === D) return 'the box must be 5–8 steps on each side, all different';
      var dm = profDims(W, H, D), prof = item.prof;
      for (var n in dm) if (!okPoly(prof[n], dm[n][0], dm[n][1], 1) || !spans(prof[n], dm[n][0], dm[n][1])) return 'profile ' + n + ' is not a lattice polygon filling its rectangle';
      if (!POSES[item.pose] || AXES.indexOf(item.keyAxis) < 0) return 'bad pose or key axis';
      if (!Array.isArray(item.options) || item.options.length !== 5) return 'needs 5 options';
      if (!(Number.isInteger(item.key) && item.key >= 0 && item.key < 5)) return 'key out of range';
      var sil = {};
      AXES.forEach(function (a) { sil[a] = raySil(prof, W, H, D, a); });
      var rs = [], caches = [], i, j;
      for (i = 0; i < 5; i++) {
        var o = item.options[i], cache = {};
        if (!o || !okPoly(o.poly, MAXEXT, MAXEXT, 2)) return 'option ' + i + ' is not a lattice polygon of at most ' + MAXEXT + ' steps';
        caches.push(cache);
        rs.push(cache[0] = polyRaster(o.poly));
        var m = AXES.map(function (a) { return rcompare(o.poly, sil[a], cache); });
        if (m.indexOf('close') >= 0) return 'option ' + i + ' is too close to a silhouette to tell';
        var hits = m.filter(function (x) { return x === 'match'; }).length;
        if (i === item.key && (hits < 1 || m[AXES.indexOf(item.keyAxis)] !== 'match')) return 'the key does not fit the solid along its axis';
        if (i !== item.key && hits) return 'option ' + i + ' also fits the solid';
      }
      for (i = 0; i < 5; i++) for (j = i + 1; j < 5; j++) if (rcompare(item.options[i].poly, rs[j], caches[i]) !== 'differ') return 'options ' + i + ' and ' + j + ' are not clearly different';
      // every feature shows in the picture: checked here by featuresShown (filling it in changes what the viewer
      // sees), independent of the generator's featuresSeen (O29)
      var shown = featuresShown(prof, W, H, D, item.pose);
      for (i = 0; i < shown.length; i++) if (shown[i].shown < SHOWN_MIN) return 'a feature of profile ' + shown[i].prof + ' is hidden in the picture';
      var lv = cleanParams(item.params), vt = validTurn(item, sil, lv.turn);
      if (vt !== true) return vt;
      if (lv.features === 1) {
        var runs = ['F', 'T', 'S'].map(function (n) { return featureRuns(prof[n], dm[n][0], dm[n][1]).length; });
        if (runs.reduce(function (a, b) { return a + b; }, 0) !== 2 || !runs[['F', 'T', 'S'].indexOf(PROF_OF[item.keyAxis])] || runs.indexOf(0) < 0) return '2 in all: one feature on the key\'s face and one on another';
      }
      if (lv.features === 0) return validBand(item, sil);
      return true;
    } catch (e) { return 'validate threw: ' + (e && e.message); }
  }
  // The starter band's promises, checked on the geometry: one feature in all, on the key's face (the
  // other two profiles are their plain rectangles); the key drawn the way that face is seen straight
  // on, from the camera's own basis (the view's orbit formula, in floating point: not seenTf), so it
  // needs no turn or flip; every option in its face's straight-on turn (one convention for all five).
  function cameraTf(pose, axis) {
    var R = POSES[pose], a = AXES.indexOf(axis), w = [R[a], R[3 + a], R[6 + a]];
    if (w[0] * VIEW[0] + w[1] * VIEW[1] + w[2] * VIEW[2] < 0) w = [-w[0], -w[1], -w[2]];
    var az = Mth.abs(w[1]) > 0.5 ? 0 : Mth.atan2(w[0], w[2]), el = Mth.abs(w[1]) > 0.5 ? Mth.PI / 2 : 0;
    var right = [Mth.cos(az), 0, -Mth.sin(az)], up = [-Mth.sin(az) * Mth.sin(el), Mth.cos(el), -Mth.cos(az) * Mth.sin(el)];
    var name = PROF_OF[axis], axU = name === 'S' ? 2 : 0, axV = name === 'T' ? 2 : 1;
    function on(ax) { var d = [R[ax], R[3 + ax], R[6 + ax]]; return [Mth.round(right[0] * d[0] + right[1] * d[1] + right[2] * d[2]), Mth.round(up[0] * d[0] + up[1] * d[1] + up[2] * d[2])]; }
    var u = on(axU), v = on(axV);
    for (var k = 0; k < 8; k++) {
      var p0 = tfPoint(k, 0, 0, 0, 0), pu = tfPoint(k, 1, 0, 0, 0), pv = tfPoint(k, 0, 1, 0, 0);
      if (pu[0] - p0[0] === u[0] && pu[1] - p0[1] === u[1] && pv[0] - p0[0] === v[0] && pv[1] - p0[1] === v[1]) return k;
    }
    return -1;
  }
  // dim 'turn', checked from the camera's own basis (cameraTf, not seenTf): the key turned back by the
  // inverse of its stored turn lies on its silhouette as it is (the stored turn is the true one); as seen,
  // every option is in its face's straight-on turn; turned, every option keeps that turn's handedness
  // (quarter turns only); turned or flipped, any.
  var INV = [0, 3, 2, 1, 4, 5, 6, 7];
  function validTurn(item, sil, turn) {
    var o = item.options[item.key], a = sil[item.keyAxis], b = polyRaster(o.poly, INV[o.tf]), inter = 0, uni = 0;
    if (!Number.isInteger(o.tf) || o.tf < 0 || o.tf > 7) return 'bad turn on the key';
    if (a.w !== b.w || a.h !== b.h) return 'the key is not drawn under its stored turn';
    for (var n = 0; n < a.r.length; n++) { if (a.r[n] && b.r[n]) inter++; if (a.r[n] || b.r[n]) uni++; }
    if (!uni || inter / uni < 0.985) return 'the key is not drawn under its stored turn';
    for (var i = 0; i < 5; i++) {
      var oi = item.options[i], cam = cameraTf(item.pose, oi.axis);
      if (!Number.isInteger(oi.tf) || AXES.indexOf(oi.axis) < 0 || cam < 0) return 'option ' + i + ': no turn';
      if (turn === 0 && oi.tf !== cam) return 'as seen: option ' + i + ' is not drawn as its face is seen';
      if (turn === 1 && (oi.tf < 4) !== (cam < 4)) return 'turned: option ' + i + ' is flipped';
    }
    return true;
  }
  function validBand(item, sil) {
    var keyProf = PROF_OF[item.keyAxis], dm = profDims(item.W, item.H, item.D), plain = 0;
    ['F', 'T', 'S'].forEach(function (n) { if (item.prof[n].length === 4) plain++; });
    if (plain !== 2 || item.prof[keyProf].length === 4 || featureRuns(item.prof[keyProf], dm[keyProf][0], dm[keyProf][1]).length !== 1) return 'starter: one feature in all, on the key\'s face';
    // how the openings are drawn (as seen, turned, or turned or flipped) is the turn dim's, checked in validTurn
    if (cameraTf(item.pose, item.keyAxis) < 0) return 'starter: no straight-on view of the key\'s face';
    return true;
  }
  function score(item, response) { return { correct: Number.isInteger(response) && response === item.key }; }

  function attempt(rng, p) {
    stats.tries++;
    var item;
    try { item = build(rng, p); } catch (e) { stats.errors++; stats.lastError = String(e && e.stack || e); return null; }
    if (!item) { stats.nulls++; return null; }
    item.ex = 'openings';
    return item;
  }
  function generate(rng, params) {
    var p = cleanParams(params), item = null;
    for (var i = 0; i < 120 && !item; i++) item = attempt(i === 0 ? rng : rng.fork('retry' + i), p); // version 3: the band with chamfers, as seen, can need many draws
    if (!item) item = fallback(p);
    item.seed = rng.seed;
    item.params = params ? PX.util.deepCopy(params) : p;
    return item;
  }
  function fallback(p) {
    stats.fallbacks++;
    var tries = [p, { features: 0, edges: 0, keyview: 0, pose: 0, foils: 0, turn: p.turn }];
    for (var t = 0; t < tries.length; t++) for (var k = 0; k < 400; k++) {
      var q = tries[t], item = attempt(PX.rng(PX.rng.hash('openings-fallback', q.features, q.edges, q.keyview, q.pose, q.foils, q.turn, k)), q);
      if (item) item.params = q; // validate reads the level (the starter band's checks)
      if (item && validate(item) === true) { item.fallback = true; return item; }
    }
    throw new Error('openings: no valid item could be built'); // unreachable while the fallback test passes
  }

  // v1.2 (fresh-player test: a scored item was the Watch's own item, answerable from memory): an item of
  // the tutorial (params.task 'tutorial': the Watch, the Try items and the worked examples in learn.js)
  // never comes back as a rated item. A rated item whose stem is one of theirs (TUTORIAL: hashes of
  // their stems; the node test recomputes them from learn.js) is drawn again from the seed's stream.
  var TUTORIAL = [790723914, 1125990447, 2003472870, 2359076480, 3247333847, 3370384713];
  function stemSig(item) { return PX.rng.hash('openings-stem', JSON.stringify([item.W, item.H, item.D, item.prof, item.pose])); }
  function generateFresh(rng, params) {
    var item = generate(rng, params), sig;
    if (params && params.task === 'tutorial') return item;
    sig = stemSig(item);
    for (var k = 1; k <= 8 && TUTORIAL.indexOf(sig) >= 0; k++) { item = generate(rng.fork('fresh' + k), params); item.seed = rng.seed; sig = stemSig(item); }
    lastGen = { seed: rng.seed, params: params, sig: sig };
    return item;
  }
  // v1.2 (fresh-player run, 19 Nov): no stem twice in a session (js/ex/patviews/gen.js has the guard and the
  // reasons). The starter level allows few stems (fewStems: 2 to 7 in 1,000 pairs of draws at one setting came
  // out the same); every setting with two features or more gave 50 different stems in 50 draws (DECISIONS).
  var lastGen = null;
  function sigOf(seed, params) {
    var g = lastGen, s = PX.rng(seed).seed;
    if (g && g.seed === s && (g.params === params || PX.ex.paramsKey(g.params) === PX.ex.paramsKey(params))) return g.sig;
    return stemSig(generateFresh(PX.rng(s), params));
  }
  function fewStems(params) { return !!params && params.features === 0; }

  /* ------------------------------------------------------------ definition */
  // Logits; P(right) = g + (1 − g − 0.03)·σ(θ − b), g = .2. base −2.3: one feature on each face,
  // straight edges, the key on the face the picture shows most, upright, feature foils: ≈ .90 right at
  // θ = 0. Steps hand-set (DJ, R3 §8.5 dims; to be refitted from pooled exports): features +0.6 per
  // level (one more feature), chamfers +0.5, keyview +0.4 per level (the key moves from the front
  // toward the side and top faces, of which less shows), lying +0.6, a proportion foil +0.3.
  // Range 4.0 logits.
  // v1.2 (version 2; note D2 §3.4, §3.8): a starter level in front of 'features', one feature in all
  // and the openings drawn unturned, Δ = −1.6 against today's level 0 (hand-set, to be refitted from
  // pooled exports; note D2 §3.4 proposed −1.5, and the first-band simulation put a new player at its
  // 74 % edge, so −1.6 centres it): the floor moves from −2.3 to −3.9 and every older combination keeps
  // its exact difficulty (at = [Δ, 0, step, 2·step, 3·step]). Range 5.6 logits.
  // Version 4: foils level 2 ('near fits') at two steps, +0.6 (hand-set like the rest): range 5.9 logits; the
  // levels stored on the old range convert once (js/engine/rebase.js), and every older combination keeps its
  // exact difficulty.
  PX.ex.define({
    id: 'openings', version: 4, code: 'EX-14', name: 'Openings', short: 'Openings',
    abilities: ['Vz'], cell: 'intrinsic-dynamic', role: 'train', answer: 'choice', nOptions: 5, pat: true,
    bet: 'format', format: 'openings:solid-through-opening', // v1.2 wave 2 (W2-bets): PLAN milestone 4, CONTRACT-v1.2 S; note T1 §3.2
    starter: { dim: 'features', levels: 1 },
    dims: [
      // version 3: '2 in all' below 1.1's floor; the band's offset split between features (−1.0) and the
      // turn dim's 'as seen' (−0.6), so band items drawn as seen keep their −1.6 and the range is unchanged
      { key: 'features', label: 'Features', levels: FEATURE_LABELS.slice(), step: 0.6, at: [-1.0, -0.4, 0, 0.6, 1.2, 1.8] },
      { key: 'edges', label: 'Edges', levels: EDGES.slice(), step: 0.5 },
      { key: 'keyview', label: 'Fitting face', levels: KEYVIEW.slice(), step: 0.4 },
      { key: 'pose', label: 'Pose', levels: POSE.slice(), step: 0.6 },
      { key: 'foils', label: 'Foils', levels: FOILS.slice(), step: 0.3 },
      { key: 'turn', label: 'Openings drawn', levels: TURN.slice(), step: 0.3, at: [-0.6, -0.3, 0] },
    ],
    // Test range (CONTRACT-v1.2 W3; DECISIONS 19 Nov): format features only, never the test's difficulty
    testRange: {
      dims: LEVEL_TAGS,
      notes: {
        features: 'One feature in all is a starter level. Two features, on two faces, is the fewest the format shows; the official sample spreads a few over more than one face.',
        turn: 'The official rules let the solid go in any way round, so an opening may show turned or mirrored. Openings drawn as their face is seen, or only turned, are starter help.',
        foils: 'The rules say size differences are large enough to see; here they are a quarter of a side or more. Near fits go past that: one opening is a single step too long or too short.',
      },
    },
    base: -2.3,
    generate: generateFresh, extraParams: ['task'], validate: validate, score: score,
    lib: {
      TUTORIAL: TUTORIAL, stemSig: stemSig, generateRaw: generate, sigOf: sigOf, fewStems: fewStems,
      DIMS: DIMS, POSES: POSES, POSE_SETS: POSE_SETS, VIEW: VIEW, AXES: AXES, PROF_OF: PROF_OF, AXIS_OF: AXIS_OF, RES: RES, SOLVERS: SOLVERS, stats: stats,
      qgrid: qgrid, qcopy: qcopy, profile: profile, featCells: featCells, randomFeature: randomFeature, buildProfiles: buildProfiles, polysOf: polysOf,
      silZ: silZ, silX: silX, silY: silY, sils: sils, outline: outline, polyArea: polyArea, area4: area4, crop: crop,
      tfPoint: tfPoint, tfSize: tfSize, tfGrid: tfGrid, tfPoly: tfPoly, compare: compare, dist: dist, stretch: stretch, mutate: mutate, MAXEXT: MAXEXT, KEYVIEW_SETS: KEYVIEW_SETS, FEATURES: FEATURES,
      pip: pip, rayIntervals: rayIntervals, rayHits: rayHits, inSolid: inSolid, featureRuns: featureRuns, featuresSeen: featuresSeen, tmul: tmul, axisFacing: axisFacing,
      featuresShown: featuresShown, shownRuns: shownRuns, pocketOf: pocketOf, SHOWN_MIN: SHOWN_MIN, SEEN_MIN: SEEN_MIN,
      surface: surface, edges: edges, raySil: raySil, polyRaster: polyRaster, scanFill: scanFill, tfRaster: tfRaster, rcompare: rcompare, shares: shares, fitsIn: fitsIn, fitsBox: fitsBox,
      SUPERSET: SUPERSET, loosen: loosen, tighten: tighten, within: within,
      build: build, buildBand: buildBand, fallback: fallback, cleanParams: cleanParams, seenTf: seenTf, cameraTf: cameraTf, bandFeatOk: bandFeatOk, tfThen: tfThen, optionTf: optionTf, validTurn: validTurn, TURN: TURN, LEVEL_TAGS: LEVEL_TAGS,
      // the profiles of an item as quarter grids, from its stored polygons (centroid tests)
      gridsOf: function (item) {
        var dm = profDims(item.W, item.H, item.D), out = {};
        for (var nn in dm) {
          var g = qgrid(dm[nn][0], dm[nn][1]), poly = item.prof[nn];
          for (var jj = 0; jj < g.B; jj++) for (var ii = 0; ii < g.A; ii++) {
            var mm = 0;
            for (var q = 0; q < 4; q++) if (pip(poly, ii + QC[q][0], jj + QC[q][1])) mm |= 1 << q;
            g.m[jj * g.A + ii] = mm;
          }
          out[nn] = g;
        }
        return out;
      },
    },
  });
})(window.PX);
