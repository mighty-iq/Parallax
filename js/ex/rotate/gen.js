/* EX-02 Rotate: mental rotation of Shepard–Metzler-style polycubes (pure; ARCHITECTURE.md §5).
   The reference exercise: later exercises copy this file's layout (docs/dev/EXERCISE-GUIDE.md).

   Variants (one rating):
     samediff  two figures; is the second one the reference turned (same) or its mirror image?
               answer yesno (key 1 = same → true, key 2 = mirror → false); chance 0.5
     pick      a reference and 4 options: 2 turned copies and 2 turned mirror images; pick the
               two copies. answer multi, nCorrect 2, right only if exactly the two copies are
               picked; chance 1/6. Always 2 + 2, so there is no odd one out.
   The variants answer differently (ARCHITECTURE §6): the definition's main answer is 'multi'
   (pick) with answers: { samediff: 'yesno', pick: 'multi' }; items carry answer, nOptions and
   nCorrect, and players use item.answer || def.answer.

   Model (shared with view.js and the tests through def.lib):
   - A figure is 4 straight arms on the cube lattice joined by 90° turns, spanning all three
     dimensions, none longer than half the steps; no cube touches a non-neighbouring cube face
     to face. In every shown picture each arm keeps ≥ 50 % of its length (no end-on arms) and
     the two arms at every bend are ≥ 40° from parallel (no L seen edge-on). It must be chiral (its
     mirror image is none of its 24 rotations) and have no rotational symmetry (so the turning
     angle is well defined; research/B-tasks.md §2 pitfalls 1–2).
   - World frame = camera frame: x right, y up, z towards the viewer; the camera looks down −z
     from (0, 0, D) with a 30° field of view. The reference is shown "from slightly above",
     like the classic drawings: a lattice rotation L, turned 30 or 40° about the vertical and
     tilted 25–35° towards the viewer (Q0 = Rx(el) Ry(az) L).
   - Turning axes: vertical = the scene's vertical seen from the pose's elevation (a turntable:
     upright arms stay upright), horizontal (1,0,0), picture (0,0,1, the line of sight),
     oblique (random, ≥ 0.3 on every camera axis). Vertical and horizontal candidates may be
     tilted by 5–10° (wobble) so compact figures still get four distinct, readable options.
   - A turned copy is shown at R·Q0. A mirror option is the camera-frame mirror image of a
     turned copy: S·R·Q0 with S = diag(−1, 1, 1), stored as the reflected cells at the proper
     rotation S·R·Q0·P. Its picture is the left–right flip of a correct picture, so silhouette
     area, visible cubes and bounding-box shape cannot tell copies from mirrors (rule 9). The
     reflection P (with its shift) is the one that keeps the most cubes in place, usually all
     but one end arm: turning the reference to the mirror's orientation then shows "the arm
     that points the other way" (item.diff), which is what show-me highlights.
   - Framing (view.js, lib.outline / lib.frameTan): pictures that are compared share one scale
     (the four options; samediff's two figures), each centred on its outline box, the largest
     filling 92 % of its frame (the stage below its labels); show-me keeps one frame for a whole
     turn. Zoom 1–3 only scales and shifts the validator's picture.
   - pick: the 4 rotations are distinct, their angles lie in A − 20 … A + 20 (shifted inwards
     at the ends of the range), so every option is within 40° of the others; which two become
     the copies is random, so the angle gives no clue.

   Item: { ex, v, seed, params, variant, answer, nOptions, nCorrect?, angle, axis, n, radius,
           shapes: [cells, mirrorCells], diff: [refIdx[], mirrorIdx[]],
           ref: { s, q }, figs: [{ s, q, deg, ax }], key, fallback? }
     cells are integer [x, y, z] in path order; q is a unit quaternion [x, y, z, w] (THREE order);
     s indexes shapes; deg/ax: the turn applied to the reference (for mirrors, before the flip).

   Elite levels (1.4; docs/dev/v1.4/ELITE.md, docs/research/v1.4/R-items.md §9.1): params.elite e = 1 … 5 (an
   extraParam; the engine deals them only to a player who switched elite levels on, js/engine/elite.js). Each level
   keeps the ones below it and starts from the hardest ordinary settings (oblique axis, 12 cubes; the angle stays free):
     1 double-oblique turns: the axis at least 30° from the scene's vertical, the line of sight, the horizontal and
       every lattice axis (arm direction) of the reference pose, besides the oblique rule (Pani et al. 1995)
     2 14 cubes          3 16 cubes; a fifth arm may join (four bends)
     4 equal end arms (Caissie et al. 2009: figures whose end arms match are harder)
     5 the pick form with five options: 1 to 3 turned copies, the rest mirror images, right only for exactly the
       copies; the number of copies is drawn so that every set of 1 to 3 options is equally likely (chance 1/25)
   Elite items carry elite, arms (4 or 5), ends (equal end arms), task (what is new about them, the key of their goal
   line in learn.js; none with five options), and with five options nPick [1, 3]: the player may pick one to three
   before confirming. They are built and validated by their own functions (buildElite,
   checkElite), so every ordinary item is drawn exactly as before. */
(function (PX) {
  'use strict';

  /* ---------- constants (literals keep every engine bit-identical; no Math.sin at runtime) ---------- */

  // [sin, cos] of k·10°, k = 0..18.
  var TRIG10 = [[0, 1], [0.17364817766693033, 0.984807753012208], [0.3420201433256687, 0.9396926207859084],
    [0.49999999999999994, 0.8660254037844387], [0.6427876096865393, 0.766044443118978],
    [0.766044443118978, 0.6427876096865394], [0.8660254037844386, 0.5000000000000001],
    [0.9396926207859083, 0.3420201433256688], [0.984807753012208, 0.17364817766693041], [1, 0],
    [0.984807753012208, -0.1736481776669303], [0.9396926207859084, -0.3420201433256687],
    [0.8660254037844387, -0.4999999999999998], [0.766044443118978, -0.6427876096865394],
    [0.6427876096865395, -0.7660444431189779], [0.49999999999999994, -0.8660254037844387],
    [0.3420201433256689, -0.9396926207859083], [0.17364817766693028, -0.984807753012208], [0, -1]];
  // Reference poses are seen from slightly above (elevation 25, 30 or 35°) and from the side
  // (azimuth ±30 or ±40°): [sin, cos]. The variety keeps turns about the vertical and the
  // horizontal axis from sweeping a lattice arm through the line of sight at fixed angles; at
  // 30° and more a turntable turn never foreshortens a level arm below half its length.
  var ELS = [[0.42261826174069944, 0.9063077870366499], [0.49999999999999994, 0.8660254037844387], [0.573576436351046, 0.8191520442889918]];
  var AZS = [[0.49999999999999994, 0.8660254037844387], [0.6427876096865393, 0.766044443118978],
    [-0.49999999999999994, 0.8660254037844387], [-0.6427876096865393, 0.766044443118978]];
  var FOV = 30;                                         // degrees, vertical (view.js uses the same)
  var TAN_HALF = 0.2679491924311227;                    // tan 15°
  var SIN_HALF = 0.25881904510252074;                   // sin 15°
  var MARGIN = 1.06;                                    // the bounding sphere fills 94 % of the frame
  var FILL = 0.92;                                      // framing: the largest picture of a frame
  var ZOOM_MAX = 3;                                     // fills 92 % of it, zoom ≤ 3

  // Visibility and similarity rules, measured in a 96 × 96 software z-buffer of the cube faces.
  var RASTER = 96;
  var MIN_PX = 12;        // every cube shows at least this many pixels …
  var MIN_FRAC = 0.10;    // … and at least 10 % of its own unoccluded picture
  var END_FRAC = 0.30;    // the two end cubes (they carry the handedness) show ≥ 30 %
  var ARM_MIN = 0.5;      // every arm keeps ≥ 50 % of its length on screen (Shepard & Metzler
                          // avoided strongly foreshortened arms); measured centre to centre
  var BEND_COS = 0.766;   // at every bend the two arms’ pictures are ≥ 40° from parallel (an
                          // L seen edge-on collapses into one bar and its depth is ambiguous)
  var SIMILAR = 0.35;     // pictures closer than this (cube units, 2D Hausdorff) count as the same

  var ANGLES = [20, 40, 60, 80, 100, 120, 140, 160, 180];
  var AXES = ['vertical', 'horizontal', 'picture', 'oblique'];
  var CUBES = [6, 8, 10, 12];
  var VARIANTS = ['samediff', 'pick'];

  /* ---------- 3 × 3 matrices, row-major, column vectors (v' = M v) ---------- */

  function mul(a, b) {
    var o = new Array(9);
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
    return o;
  }
  function mulv(m, v) {
    return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  }
  function det(m) {
    return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  }
  function trace(m) { return m[0] + m[4] + m[8]; }
  function transpose(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
  var S_FLIP = [-1, 0, 0, 0, 1, 0, 0, 0, 1];            // camera-frame left–right mirror

  function trig(deg) {                                  // deg: a multiple of 10 in [−180, 180]
    var k = Math.round(Math.abs(deg) / 10), t = TRIG10[k];
    return deg < 0 ? [-t[0], t[1]] : t;
  }

  // Rodrigues: rotation by deg about the unit axis u.
  function rotAxis(u, deg) {
    var t = trig(deg), s = t[0], c = t[1], k = 1 - c, x = u[0], y = u[1], z = u[2];
    return [c + k * x * x, k * x * y - s * z, k * x * z + s * y,
      k * x * y + s * z, c + k * y * y, k * y * z - s * x,
      k * x * z - s * y, k * y * z + s * x, c + k * z * z];
  }
  function rx(st) { return [1, 0, 0, 0, st[1], -st[0], 0, st[0], st[1]]; }
  function ry(st) { return [st[1], 0, st[0], 0, 1, 0, -st[0], 0, st[1]]; }

  // Rotation matrix → unit quaternion [x, y, z, w] with w ≥ 0 (Shepperd's method; sqrt only).
  function toQuat(m) {
    var tr = m[0] + m[4] + m[8], x, y, z, w, s;
    if (tr > 0) {
      s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m[7] - m[5]) / s; y = (m[2] - m[6]) / s; z = (m[3] - m[1]) / s;
    } else if (m[0] > m[4] && m[0] > m[8]) {
      s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; w = (m[7] - m[5]) / s; x = s / 4; y = (m[1] + m[3]) / s; z = (m[2] + m[6]) / s;
    } else if (m[4] > m[8]) {
      s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; w = (m[2] - m[6]) / s; x = (m[1] + m[3]) / s; y = s / 4; z = (m[5] + m[7]) / s;
    } else {
      s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; w = (m[3] - m[1]) / s; x = (m[2] + m[6]) / s; y = (m[5] + m[7]) / s; z = s / 4;
    }
    var l = Math.sqrt(x * x + y * y + z * z + w * w);
    if (w < 0) l = -l;
    return [x / l, y / l, z / l, w / l];
  }

  // Unit quaternion → rotation matrix (normalises first; same convention as THREE).
  function fromQuat(q) {
    var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    var x = q[0] / l, y = q[1] / l, z = q[2] / l, w = q[3] / l;
    return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
      2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
      2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  }

  /* ---------- the cube lattice: 24 rotations, canonical forms ---------- */

  var ROT24 = [], IMP24 = [];
  (function () {
    var perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    perms.forEach(function (p) {
      for (var sg = 0; sg < 8; sg++) {
        var m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (var r = 0; r < 3; r++) m[r * 3 + p[r]] = (sg >> r) & 1 ? -1 : 1;
        (det(m) > 0 ? ROT24 : IMP24).push(m);
      }
    });
  })();

  function apply(m, cells) {
    var out = new Array(cells.length);
    for (var i = 0; i < cells.length; i++) out[i] = mulv(m, cells[i]);
    return out;
  }

  // Translation-free, order-free key of the cells turned by the lattice matrix m (m = null: as
  // they are; flip = true: mirrored in x first). Typed-array sort, no per-cell allocation.
  var KX = new Int32Array(64), KY = new Int32Array(64), KZ = new Int32Array(64);
  function keyRot(m, cells, flip) {
    var n = cells.length, mx = Infinity, my = Infinity, mz = Infinity, i;
    for (i = 0; i < n; i++) {
      var x = flip ? -cells[i][0] : cells[i][0], y = cells[i][1], z = cells[i][2];
      var a = m ? m[0] * x + m[1] * y + m[2] * z : x, b = m ? m[3] * x + m[4] * y + m[5] * z : y, c = m ? m[6] * x + m[7] * y + m[8] * z : z;
      KX[i] = a; KY[i] = b; KZ[i] = c;
      if (a < mx) mx = a; if (b < my) my = b; if (c < mz) mz = c;
    }
    var codes = new Int32Array(n);
    for (i = 0; i < n; i++) codes[i] = ((KX[i] - mx) * 64 + (KY[i] - my)) * 64 + (KZ[i] - mz);
    codes.sort();
    return codes.join(',');
  }

  // Lattice facts in one pass of 48 keys: canonical key under the 24 rotations (equal keys ⇔
  // congruent by a rotation), the mirror image's canonical key, and the number of rotations
  // that map the figure onto itself (1 = no symmetry).
  function lattice(cells) {
    var k0 = keyRot(null, cells, false), best = null, bestM = null, sym = 0;
    for (var i = 0; i < 24; i++) {
      var k = keyRot(ROT24[i], cells, false), km = keyRot(ROT24[i], cells, true);
      if (k === k0) sym++;
      if (best === null || k < best) best = k;
      if (bestM === null || km < bestM) bestM = km;
    }
    return { canon: best, mirror: bestM, sym: sym };
  }
  function canon(cells) { return lattice(cells).canon; }
  function mirrorX(cells) { return cells.map(function (c) { return [-c[0], c[1], c[2]]; }); }
  function chiral(cells) { var l = lattice(cells); return l.canon !== l.mirror; }
  function symmetries(cells) { return lattice(cells).sym; }

  /* ---------- figures: 4 arms on the lattice ---------- */

  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // Why attempts fail (diagnostics for the tests; never read by the generator).
  var STATS = { shapeRule: 0, shapeSym: 0, noShape: 0, noPose: 0, noTurns: 0, similar: 0, similarLate: 0, built: 0 };
  function code(c) { return ((c[0] + 64) * 128 + (c[1] + 64)) * 128 + (c[2] + 64); }

  // Arms of a path: [{ from, to, dir }] (cell indices; consecutive arms share the bend cube).
  function arms(cells) {
    var out = [], from = 0, dir = null;
    for (var i = 1; i < cells.length; i++) {
      var d = [cells[i][0] - cells[i - 1][0], cells[i][1] - cells[i - 1][1], cells[i][2] - cells[i - 1][2]];
      if (dir && (d[0] !== dir[0] || d[1] !== dir[1] || d[2] !== dir[2])) {
        out.push({ from: from, to: i - 1, dir: dir });
        from = i - 1;
      }
      dir = d;
    }
    if (dir) out.push({ from: from, to: cells.length - 1, dir: dir });
    return out;
  }

  // Structure rules, checked from the cells alone (validate uses this). counts: the arm counts allowed (default [4];
  // elite 16-cube figures may have a fifth arm).
  function checkShape(cells, n, counts) {
    if (!Array.isArray(cells) || cells.length !== n) return 'figure has ' + (cells && cells.length) + ' cubes, expected ' + n;
    var seen = {}, i, j;
    for (i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (!Array.isArray(c) || c.length !== 3 || !c.every(function (x) { return Number.isInteger(x) && Math.abs(x) < 60; })) return 'cube ' + i + ' is not an integer lattice cell';
      if (seen[code(c)]) return 'cube ' + i + ' repeats a cell';
      seen[code(c)] = true;
    }
    for (i = 1; i < cells.length; i++) {
      var dd = Math.abs(cells[i][0] - cells[i - 1][0]) + Math.abs(cells[i][1] - cells[i - 1][1]) + Math.abs(cells[i][2] - cells[i - 1][2]);
      if (dd !== 1) return 'cubes ' + (i - 1) + ' and ' + i + ' are not face to face';
    }
    for (i = 0; i < cells.length; i++) {
      for (j = i + 2; j < cells.length; j++) {
        var m = Math.abs(cells[i][0] - cells[j][0]) + Math.abs(cells[i][1] - cells[j][1]) + Math.abs(cells[i][2] - cells[j][2]);
        if (m < 2) return 'cubes ' + i + ' and ' + j + ' touch face to face but are not neighbours';
      }
    }
    var A = arms(cells), used = [0, 0, 0], longest = maxArm(n), want = counts || [4];
    if (want.indexOf(A.length) < 0) return 'figure has ' + A.length + ' arms, expected ' + want.join(' or ');
    for (i = 0; i < A.length; i++) {
      if (A[i].to - A[i].from > longest) return 'arm ' + i + ' is longer than half the figure (' + (A[i].to - A[i].from) + ' steps)';
      used[A[i].dir[0] ? 0 : A[i].dir[1] ? 1 : 2] = 1;
      if (i && A[i].dir[0] * A[i - 1].dir[0] + A[i].dir[1] * A[i - 1].dir[1] + A[i].dir[2] * A[i - 1].dir[2] !== 0) return 'arms ' + (i - 1) + ' and ' + i + ' do not meet at 90°';
    }
    if (used[0] + used[1] + used[2] !== 3) return 'figure is flat (does not span three dimensions)';
    return true;
  }

  // No arm longer than half the steps: balanced figures like the classic ones, instead of one
  // long bar with stubs (thin figures read badly and leave the frame mostly empty).
  function maxArm(n) { return Math.floor((n - 1) / 2); }
  var COMPS = {};
  function compositions(n) {
    if (COMPS[n]) return COMPS[n];
    var steps = n - 1, hi = maxArm(n), out = [];
    for (var a = 1; a <= hi; a++) for (var b = 1; b <= hi; b++) for (var c = 1; c <= hi; c++) {
      var d = steps - a - b - c;
      if (d >= 1 && d <= hi) out.push([a, b, c, d]);
    }
    return (COMPS[n] = out);
  }

  // A random 4-arm walk with n cubes that passes every rule, or null.
  function makeShape(rng, n) {
    for (var attempt = 0; attempt < 60; attempt++) {
      // arm lengths: a random composition of n − 1 steps into 4 parts of 1 … (n − 1)/2 steps
      var lens = rng.pick(compositions(n));
      var dirs = [rng.int(0, 5)];
      for (var k = 1; k < 4; k++) {
        var prevAxis = dirs[k - 1] >> 1, choices = [];
        for (var d = 0; d < 6; d++) if ((d >> 1) !== prevAxis) choices.push(d);
        dirs.push(rng.pick(choices));
      }
      var cells = [[0, 0, 0]], p = [0, 0, 0];
      for (k = 0; k < 4; k++) {
        for (var s = 0; s < lens[k]; s++) {
          p = [p[0] + DIRS[dirs[k]][0], p[1] + DIRS[dirs[k]][1], p[2] + DIRS[dirs[k]][2]];
          cells.push(p);
        }
      }
      if (checkShape(cells, n) !== true) { STATS.shapeRule++; continue; }
      var lat = lattice(cells);
      if (lat.canon === lat.mirror || lat.sym !== 1) { STATS.shapeSym++; continue; }
      return cells;
    }
    return null;
  }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }

  // The mirror image that keeps the most cubes of the figure in place: an improper lattice
  // isometry P·c + t. Usually all but one end arm stay, so after turning the reference to the
  // mirror's orientation exactly that arm differs (item.diff). Ties: an end arm, then order.
  var HIST = null, HW = 49, HO = 24; // translation histogram, components in [−24, 24]
  function bestReflection(cells) {
    var n = cells.length, here = {}, best = null, i, j;
    if (!HIST) HIST = new Uint8Array(HW * HW * HW);
    for (i = 0; i < n; i++) here[code(cells[i])] = true;
    var touched = new Int32Array(n * n);
    for (var k = 0; k < 24; k++) {
      var P = IMP24[k], pc = apply(P, cells), top = 0, tBest = null, nt = 0;
      for (i = 0; i < n; i++) {
        for (j = 0; j < n; j++) {
          var tx = cells[i][0] - pc[j][0], ty = cells[i][1] - pc[j][1], tz = cells[i][2] - pc[j][2];
          var ix = ((tx + HO) * HW + (ty + HO)) * HW + (tz + HO);
          if (!HIST[ix]) touched[nt++] = ix;
          var c = ++HIST[ix];
          if (c > top) { top = c; tBest = [tx, ty, tz]; }
        }
      }
      for (i = 0; i < nt; i++) HIST[touched[i]] = 0;
      if (best && top * 2 + 1 < best.score) continue; // cannot win
      var moved = pc.map(function (v) { return [v[0] + tBest[0], v[1] + tBest[1], v[2] + tBest[2]]; });
      var there = {};
      moved.forEach(function (v) { there[code(v)] = true; });
      var dRef = [], dMir = [];
      for (i = 0; i < n; i++) {
        if (!there[code(cells[i])]) dRef.push(i);
        if (!here[code(moved[i])]) dMir.push(i);
      }
      var endArm = dRef.length > 0 && (dRef[0] === 0 || dRef[dRef.length - 1] === n - 1) &&
        dRef[dRef.length - 1] - dRef[0] === dRef.length - 1;
      var score = top * 2 + (endArm ? 1 : 0);
      if (!best || score > best.score) best = { score: score, P: P, t: tBest, cells: moved, diff: [dRef, dMir] };
    }
    return best;
  }

  /* ---------- camera and a software z-buffer of the cube faces ---------- */

  function centroid(cells) {
    var c = [0, 0, 0];
    for (var i = 0; i < cells.length; i++) { c[0] += cells[i][0]; c[1] += cells[i][1]; c[2] += cells[i][2]; }
    return [c[0] / cells.length, c[1] / cells.length, c[2] / cells.length];
  }
  // Bounding sphere of every cube corner about the centroid (the same for a mirror image).
  function radiusOf(cells) {
    var c = centroid(cells), r = 0;
    for (var i = 0; i < cells.length; i++) {
      var dx = cells[i][0] - c[0], dy = cells[i][1] - c[1], dz = cells[i][2] - c[2];
      r = Math.max(r, Math.sqrt(dx * dx + dy * dy + dz * dz));
    }
    return r + 0.8660254037844386;
  }
  // Camera distance so the bounding sphere fills a square frame (view.js widens it for tall tiles).
  function distance(radius) { return radius * MARGIN / SIN_HALF; }

  // Cube centres in the world: rotated by m about the centroid.
  function world(cells, m) {
    var c = centroid(cells);
    return cells.map(function (v) { return mulv(m, [v[0] - c[0], v[1] - c[1], v[2] - c[2]]); });
  }

  var ZB = null, IDB = null;
  var EA = [0, 0, 0, 0], EB = [0, 0, 0, 0], EC = [0, 0, 0, 0];
  // Fills one convex face (4 projected corners) with incremental edge functions; 1/depth is an
  // affine function of the screen position over a planar face, so it steps incrementally too.
  function quad(qx, qy, qw, id, size) {
    var A = 0, k;
    for (k = 0; k < 4; k++) A += qx[k] * qy[(k + 1) & 3] - qx[(k + 1) & 3] * qy[k];
    if (A > -1e-6 && A < 1e-6) return; // seen edge-on
    var sg = A > 0 ? 1 : -1;
    var d = (qx[1] - qx[0]) * (qy[2] - qy[0]) - (qx[2] - qx[0]) * (qy[1] - qy[0]);
    if (d > -1e-9 && d < 1e-9) return;
    var wx = ((qw[1] - qw[0]) * (qy[2] - qy[0]) - (qw[2] - qw[0]) * (qy[1] - qy[0])) / d;
    var wy = ((qx[1] - qx[0]) * (qw[2] - qw[0]) - (qx[2] - qx[0]) * (qw[1] - qw[0])) / d;
    var w0 = qw[0] - wx * qx[0] - wy * qy[0];
    var minX = size, maxX = -1, minY = size, maxY = -1;
    for (k = 0; k < 4; k++) {
      var j = (k + 1) & 3, ex = qx[j] - qx[k], ey = qy[j] - qy[k];
      EA[k] = sg * (ey * qx[k] - ex * qy[k]); EB[k] = -sg * ey; EC[k] = sg * ex;
      if (qx[k] < minX) minX = qx[k]; if (qx[k] > maxX) maxX = qx[k];
      if (qy[k] < minY) minY = qy[k]; if (qy[k] > maxY) maxY = qy[k];
    }
    minX = Math.max(0, Math.floor(minX)); maxX = Math.min(size - 1, Math.ceil(maxX));
    minY = Math.max(0, Math.floor(minY)); maxY = Math.min(size - 1, Math.ceil(maxY));
    // Per row, the span of pixel centres inside all four edges (e = a + b·sx ≥ 0), then a
    // depth test along the span only.
    for (let py = minY; py <= maxY; py++) {
      const sy = py + 0.5;
      let lo = minX, hi = maxX;
      for (let e = 0; e < 4 && lo <= hi; e++) {
        const a = EA[e] + EC[e] * sy, b = EB[e];
        if (b > 1e-12) { const x = Math.ceil(-a / b - 0.5); if (x > lo) lo = x; } else if (b < -1e-12) { const x = Math.floor(-a / b - 0.5); if (x < hi) hi = x; } else if (a < 0) hi = lo - 1;
      }
      if (lo > hi) continue;
      let w = w0 + wx * (lo + 0.5) + wy * sy, ix = py * size + lo;
      for (let px = lo; px <= hi; px++, ix++, w += wx) if (w > ZB[ix]) { ZB[ix] = w; IDB[ix] = id; }
    }
  }

  // Renders the visible faces of every cube (figure cells at rotation m, perspective camera of
  // the view) into a size × size id buffer. Returns per-cube visible pixels (counts), each
  // cube's own unoccluded picture area (solo), the silhouette area, its bounding box, the cube
  // centres on screen (c2) and the pixels per cube unit at the figure's centre (unit).
  function raster(cells, m, radius, size) {
    size = size || RASTER;
    if (!ZB || ZB.length !== size * size) { ZB = new Float64Array(size * size); IDB = new Int16Array(size * size); }
    ZB.fill(0); IDB.fill(-1);
    var D = distance(radius), F = size / 2 / TAN_HALF, h = size / 2, n = cells.length;
    var P = world(cells, m);
    var ax = [[m[0], m[3], m[6]], [m[1], m[4], m[7]], [m[2], m[5], m[8]]];
    var counts = new Int32Array(n), solo = new Float64Array(n), c2 = new Array(n);
    var qx = [0, 0, 0, 0], qy = [0, 0, 0, 0], qw = [0, 0, 0, 0];
    var SG = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (var i = 0; i < n; i++) {
      var p = P[i], dc = D - p[2];
      c2[i] = [h + F * p[0] / dc, h - F * p[1] / dc];
      for (var a = 0; a < 3; a++) {
        var b = ax[(a + 1) % 3], c = ax[(a + 2) % 3];
        for (var s = -1; s <= 1; s += 2) {
          var nx = s * ax[a][0], ny = s * ax[a][1], nz = s * ax[a][2];
          var fx = p[0] + 0.5 * nx, fy = p[1] + 0.5 * ny, fz = p[2] + 0.5 * nz;
          if (nx * -fx + ny * -fy + nz * (D - fz) <= 0) continue; // faces away from the camera
          for (var k = 0; k < 4; k++) {
            var X = fx + 0.5 * (SG[k][0] * b[0] + SG[k][1] * c[0]);
            var Y = fy + 0.5 * (SG[k][0] * b[1] + SG[k][1] * c[1]);
            var Z = fz + 0.5 * (SG[k][0] * b[2] + SG[k][1] * c[2]);
            var d = D - Z;
            qx[k] = h + F * X / d; qy[k] = h - F * Y / d; qw[k] = 1 / d;
          }
          solo[i] += Math.abs((qx[0] * qy[1] - qx[1] * qy[0]) + (qx[1] * qy[2] - qx[2] * qy[1]) +
            (qx[2] * qy[3] - qx[3] * qy[2]) + (qx[3] * qy[0] - qx[0] * qy[3])) / 2;
          quad(qx, qy, qw, i, size);
        }
      }
    }
    var areaPx = 0, x0 = size, y0 = size, x1 = -1, y1 = -1;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var id = IDB[y * size + x];
        if (id < 0) continue;
        counts[id]++; areaPx++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return { counts: counts, solo: solo, area: areaPx, bbox: x1 < 0 ? null : [x0, y0, x1, y1], c2: c2, unit: F / D, D: D, world: P };
  }

  // Cube centres on screen and the scale, without rasterising (enough for picDistance).
  function project(cells, m, radius, size) {
    size = size || RASTER;
    var D = distance(radius), F = size / 2 / TAN_HALF, h = size / 2, P = world(cells, m);
    return { c2: P.map(function (p) { var d = D - p[2]; return [h + F * p[0] / d, h - F * p[1] / d]; }), unit: F / D, D: D };
  }

  // Projected length of each arm (centre of its first cube to centre of its last, perspective)
  // as a share of the length it would have across the line of sight at the same depth;
  // armShares(…, dirs) also fills dirs with each arm's direction on screen.
  function armShares(cells, m, radius, dirs, pre) {
    var A = pre ? pre.A : arms(cells), cen = pre ? pre.cen : centroid(cells), D = distance(radius), out = [];
    for (var i = 0; i < A.length; i++) {
      var a0 = cells[A[i].from], a1 = cells[A[i].to];
      var p0 = mulv(m, [a0[0] - cen[0], a0[1] - cen[1], a0[2] - cen[2]]);
      var p1 = mulv(m, [a1[0] - cen[0], a1[1] - cen[1], a1[2] - cen[2]]);
      var d0 = D - p0[2], d1 = D - p1[2], dm = D - (p0[2] + p1[2]) / 2;
      var dx = p1[0] / d1 - p0[0] / d0, dy = p1[1] / d1 - p0[1] / d0;
      out.push(Math.sqrt(dx * dx + dy * dy) * dm / (A[i].to - A[i].from));
      if (dirs) dirs.push([dx, dy]);
    }
    return out;
  }

  // |cos| of the angle between consecutive arms on screen, one per bend.
  function bendCos(dirs) {
    var out = [];
    for (var i = 1; i < dirs.length; i++) {
      var a = dirs[i - 1], b = dirs[i], la = Math.sqrt(a[0] * a[0] + a[1] * a[1]), lb = Math.sqrt(b[0] * b[0] + b[1] * b[1]);
      out.push(la && lb ? Math.abs(a[0] * b[0] + a[1] * b[1]) / (la * lb) : 1);
    }
    return out;
  }

  // true, or the arm that is foreshortened below half its length, or the bend seen edge-on.
  // Needs no raster.
  function armsReadable(cells, m, radius, pre) {
    var dirs = [], sh = armShares(cells, m, radius, dirs, pre), i;
    for (i = 0; i < sh.length; i++) {
      if (sh[i] < ARM_MIN) return 'arm ' + i + ' is foreshortened to ' + Math.round(100 * sh[i]) + ' % of its length';
    }
    var bc = bendCos(dirs);
    for (i = 0; i < bc.length; i++) if (bc[i] > BEND_COS) return 'bend ' + i + ' is seen edge-on (its arms look parallel)';
    return true;
  }

  // A figure's arms and centre for armsReadable(…, pre): the generator tries many turns of one figure (the validator
  // works them out from the item each time).
  function armsPre(cells) { return { A: arms(cells), cen: centroid(cells) }; }

  // Framing (view.js): how large a picture is drawn and where. A picture's outline is the box
  // around every cube corner on screen, [x0, y0, x1, y1] in units of the model camera's half
  // field of view (x / ((D − z)·tan 15°); the frame of the model's raster spans −1…1).
  // Pictures that are compared share one scale, so cubes stay the same size from figure to
  // figure; each is centred on its own outline, and the scale makes the largest outline fill
  // FILL of the frame's height or width. Zooming (a narrower field of view at the same camera)
  // and centring (a shifted image plane) only scale and move the picture: what the validator
  // measured is what is shown, never smaller than in the model (zoom ≥ 1).
  function outline(cells, q, radius) {
    var m = fromQuat(q), D = distance(radius), cen = centroid(cells), b = [Infinity, Infinity, -Infinity, -Infinity];
    var e = [[m[0] / 2, m[3] / 2, m[6] / 2], [m[1] / 2, m[4] / 2, m[7] / 2], [m[2] / 2, m[5] / 2, m[8] / 2]];
    for (var i = 0; i < cells.length; i++) {
      var p = mulv(m, [cells[i][0] - cen[0], cells[i][1] - cen[1], cells[i][2] - cen[2]]);
      for (var k = 0; k < 8; k++) {
        var sa = k & 1 ? 1 : -1, sb = k & 2 ? 1 : -1, sc = k & 4 ? 1 : -1;
        var x = p[0] + sa * e[0][0] + sb * e[1][0] + sc * e[2][0];
        var y = p[1] + sa * e[0][1] + sb * e[1][1] + sc * e[2][1];
        var z = p[2] + sa * e[0][2] + sb * e[1][2] + sc * e[2][2];
        var t = (D - z) * TAN_HALF, u = x / t, v = y / t;
        if (u < b[0]) b[0] = u; if (v < b[1]) b[1] = v; if (u > b[2]) b[2] = u; if (v > b[3]) b[3] = v;
      }
    }
    return b;
  }
  function unionOutline(boxes) {
    return boxes.reduce(function (a, b) {
      return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    }, [Infinity, Infinity, -Infinity, -Infinity]);
  }
  // Tangent of the vertical half field of view that draws these outlines at one scale, each
  // centred, in a frame of the given aspect (width / height): the largest fills FILL of the
  // frame's height or width; zoom (relative to the model, along the frame's shorter side)
  // stays within 1…ZOOM_MAX.
  function frameTan(boxes, aspect) {
    var need = 0;
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      need = Math.max(need, (b[3] - b[1]) / 2, (b[2] - b[0]) / 2 / aspect);
    }
    var lo = Math.min(1, aspect);
    return Math.min(TAN_HALF / lo, Math.max(TAN_HALF / (ZOOM_MAX * lo), TAN_HALF * need / FILL));
  }
  // The outlines show-me passes through while it turns the reference into figure k's
  // orientation (normalised quaternion interpolation follows the same arc as the view's
  // slerp), both ends included.
  function turnOutlines(item, k, steps) {
    var qa = item.ref.q, qb = item.figs[k].q, out = [], n = steps || 8;
    var sg = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3] < 0 ? -1 : 1;
    for (var j = 0; j <= n; j++) {
      var t = j / n, q = [0, 0, 0, 0], l = 0, c;
      for (c = 0; c < 4; c++) { q[c] = (1 - t) * qa[c] + t * sg * qb[c]; l += q[c] * q[c]; }
      l = Math.sqrt(l);
      for (c = 0; c < 4; c++) q[c] /= l;
      out.push(item.kind ? outlineOf(item, 0, q) : outline(item.shapes[0], q, item.radius)); // 1.4: a figure kind's own outline
    }
    return out;
  }

  // true, or why a figure at rotation m is not fully readable from the viewpoint: every cube
  // shows ≥ 12 px and ≥ 10 % of itself, both end cubes ≥ 30 %, every arm ≥ 50 % of its length,
  // every bend ≥ 40° from straight or folded on screen.
  function visibility(cells, m, radius, r) {
    var ok = armsReadable(cells, m, radius);
    if (ok !== true) return ok;
    r = r || raster(cells, m, radius, RASTER);
    var n = cells.length, i;
    for (i = 0; i < n; i++) {
      if (r.counts[i] < MIN_PX || r.counts[i] < MIN_FRAC * r.solo[i]) return 'cube ' + i + ' is hidden (' + r.counts[i] + ' px)';
    }
    if (r.counts[0] < END_FRAC * r.solo[0] || r.counts[n - 1] < END_FRAC * r.solo[n - 1]) return 'an end cube is mostly hidden';
    return true;
  }

  // 2D Hausdorff distance between two pictures' cube centres, in cube units.
  function picDistance(ra, rb) {
    function half(a, b) {
      var worst = 0;
      for (var i = 0; i < a.length; i++) {
        var best = Infinity;
        for (var j = 0; j < b.length; j++) {
          var dx = a[i][0] - b[j][0], dy = a[i][1] - b[j][1], d2 = dx * dx + dy * dy;
          if (d2 < best) best = d2;
        }
        if (best > worst) worst = best;
      }
      return worst;
    }
    return Math.sqrt(Math.max(half(ra.c2, rb.c2), half(rb.c2, ra.c2))) / ra.unit;
  }

  // Rotate version 2: the mean nearest-neighbour distance between two pictures (cube units at the figure's centre): each
  // cell centre's distance to the nearest centre of the other picture, averaged, both ways and halved. It reads overall
  // likeness, as a player judges it (RV-items-1.4); picDistance reads the worst-placed cell.
  function picMean(ra, rb) {
    function half(a, b) {
      var sum = 0;
      for (var i = 0; i < a.length; i++) {
        var best = Infinity;
        for (var j = 0; j < b.length; j++) { var dx = a[i][0] - b[j][0], dy = a[i][1] - b[j][1], d2 = dx * dx + dy * dy; if (d2 < best) best = d2; }
        sum += Math.sqrt(best);
      }
      return sum / a.length;
    }
    return (half(ra.c2, rb.c2) + half(rb.c2, ra.c2)) / 2 / ra.unit;
  }

  // Cheap picture features (what shortcut strategies would use): silhouette area, clearly
  // visible cubes (≥ half of the cube's own picture), bounding-box aspect ratio.
  function features(cells, m, radius) {
    var r = raster(cells, m, radius, RASTER), vis = 0;
    for (var i = 0; i < cells.length; i++) if (r.counts[i] >= 0.5 * r.solo[i]) vis++;
    var b = r.bbox;
    return { area: r.area, visible: vis, aspect: b ? (b[2] - b[0] + 1) / (b[3] - b[1] + 1) : 1 };
  }

  /* ---------- generation ---------- */

  function inRange(a) { return a >= 20 && a <= 180; }

  // Reference pose: a lattice rotation seen from slightly above (25°) and from the side (±35°).
  // Reference poses: a lattice rotation L seen from slightly above and from the side,
  // Q0 = Rx(elevation) · Ry(azimuth) · L (24 × 3 × 4 candidates). next() returns the next
  // visible candidate in random order, or null after `tries` candidates.
  function refPoses(rng, cells, radius, tries) {
    var order = rng.shuffle(range(0, 24 * 12 - 1)), i = 0;
    return function next() {
      while (i < tries) {
        var k = order[i++], L = ROT24[k % 24], v = (k / 24) | 0;
        var m = mul(rx(ELS[v % 3]), mul(ry(AZS[(v / 3) | 0]), L));
        if (armsReadable(cells, m, radius) !== true) continue;
        var r = raster(cells, m, radius, RASTER);
        if (visibility(cells, m, radius, r) === true) return { M: m, r: r, el: ELS[v % 3] };
      }
      return null;
    };
  }

  // The picture of the left–right mirror image: cube centres flipped about the frame's middle.
  function flipped(r) {
    var w = RASTER;
    return { c2: r.c2.map(function (p) { return [w - p[0], p[1]]; }), unit: r.unit };
  }

  // Turning axes in camera space. 'vertical' is the scene's vertical seen from the pose's
  // elevation el ([sin, cos]): a turntable, so the figure's upright arms stay upright.
  function axisVec(rng, name, el) {
    if (name === 'vertical') return el ? [0, el[1], el[0]] : [0, 1, 0];
    if (name === 'horizontal') return [1, 0, 0];
    if (name === 'picture') return [0, 0, 1];
    for (var t = 0; t < 200; t++) {
      var v = [rng.float(-1, 1), rng.float(-1, 1), rng.float(-1, 1)];
      var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
      if (l > 1 || l < 0.05) continue;
      v = [v[0] / l, v[1] / l, v[2] / l];
      if (Math.abs(v[0]) >= 0.3 && Math.abs(v[1]) >= 0.3 && Math.abs(v[2]) >= 0.3) return v;
    }
    return [0.5773502691896258, 0.5773502691896258, 0.5773502691896258];
  }

  // The axis tilted by about 5–10° in a random direction: still a vertical (or horizontal)
  // turn to the eye, but each candidate gives a distinct picture, and the poses where an arm
  // would swing end-on move. Used for vertical and horizontal turns (not picture-plane ones).
  function wobble(rng, u) {
    var a = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    var w1 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
    var l1 = Math.sqrt(w1[0] * w1[0] + w1[1] * w1[1] + w1[2] * w1[2]);
    w1 = [w1[0] / l1, w1[1] / l1, w1[2] / l1];
    var w2 = [u[1] * w1[2] - u[2] * w1[1], u[2] * w1[0] - u[0] * w1[2], u[0] * w1[1] - u[1] * w1[0]];
    var c = rng.float(-1, 1), d = rng.float(-1, 1), t = rng.float(0.09, 0.18); // tan 5° … tan 10°
    var lw = Math.sqrt(c * c + d * d) || 1;
    var v = [u[0] + t * (c * w1[0] + d * w2[0]) / lw, u[1] + t * (c * w1[1] + d * w2[1]) / lw, u[2] + t * (c * w1[2] + d * w2[2]) / lw];
    var lv = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return [v[0] / lv, v[1] / lv, v[2] / lv];
  }

  // Candidate turns for 'pick': magnitudes A − 20 … A + 20 in 10° steps (at the ends of the
  // range shifted inwards, so every pair stays within 40° and the mean stays near A), both
  // senses; the turns at exactly A come first.
  function turnPool(rng, A, axisName, el) {
    var mags = [A - 20, A - 10, A, A + 10, A + 20].filter(inRange), first = [], rest = [], i;
    if (A === 20) mags.push(50, 60);
    if (A === 180) mags.unshift(140, 150);
    var others = mags.filter(function (m) { return m !== A; });
    if (axisName === 'oblique') {
      for (i = 0; i < 14; i++) (i < 2 ? first : rest).push({ deg: i < 2 ? A : rng.pick(others), u: axisVec(rng, 'oblique') });
    } else {
      var u = axisVec(rng, axisName, el), tilt = axisName !== 'picture';
      mags.forEach(function (m) {
        (m === 180 ? [1] : [1, -1]).forEach(function (sg) {
          var us = [sg * u[0], sg * u[1], sg * u[2]];
          (m === A ? first : rest).push({ deg: m, u: us });
          if (tilt) rest.push({ deg: m, u: wobble(rng, us) });
        });
      });
    }
    return rng.shuffle(first).concat(rng.shuffle(rest));
  }

  // A mirror option shows the left–right flip of the copy at M: S·M, stored as the reflected
  // cells at the proper rotation S·M·P (P² = I, so S·M·P·(P·c) = S·M·c).
  function mirrorOf(M, refl) { return mul(mul(S_FLIP, M), refl.P); }

  // One attempt; null when any rule fails (generate retries with a forked stream).
  function build(rng, p) {
    var A = ANGLES[p.angle], axisName = AXES[p.axis], n = CUBES[p.cubes];
    var cells = makeShape(rng, n);
    if (!cells) { STATS.noShape++; return null; }
    var radius = radiusOf(cells);
    var nextPose = refPoses(rng, cells, radius, 20), refl = null, pose = null, figs = null, key, i, t, r;
    // Up to three visible reference poses share the figure (and its reflection) before giving up.
    for (var pi = 0; pi < 3 && !figs; pi++) {
      pose = nextPose();
      if (!pose) { if (!pi) { STATS.noPose++; return null; } break; }
      if (!refl) refl = bestReflection(cells);
      var Q0 = pose.M;
      if (p.variant === 'pick') {
        // Roles first (which slots are copies: random, so no role gets the turns at exactly A
        // more often), then fill the slots in pool order. Rules: every cube visible; no two
        // options look alike; a mirror never looks like the reference.
        var roles = rng.shuffle([0, 0, 1, 1]), pool = turnPool(rng, A, axisName, pose.el), chosen = [];
        for (i = 0; i < pool.length && chosen.length < 4; i++) {
          var M = mul(rotAxis(pool[i].u, pool[i].deg), Q0);
          if (armsReadable(cells, M, radius) !== true) continue;
          var role = roles[chosen.length], pr = project(cells, M, radius), pic = role === 0 ? pr : flipped(pr);
          if (role === 1 && picDistance(pose.r, pic) < SIMILAR) { STATS.similar++; continue; }
          if (chosen.some(function (c) { return picDistance(c.r, pic) < SIMILAR; })) { STATS.similar++; continue; }
          r = raster(cells, M, radius, RASTER);
          if (visibility(cells, M, radius, r) !== true) continue;
          chosen.push({ s: role, M: role === 0 ? M : mirrorOf(M, refl), deg: pool[i].deg, ax: pool[i].u, r: pic });
        }
        if (chosen.length < 4) continue;
        figs = rng.shuffle(chosen);
        key = [];
        for (i = 0; i < 4; i++) if (figs[i].s === 0) key.push(i);
      } else {
        var same = rng.chance(0.5), fig = null;
        for (t = 0; t < 6 && !fig; t++) {
          var u = axisVec(rng, axisName, pose.el), sg = rng.chance(0.5) ? 1 : -1;
          u = [sg * u[0], sg * u[1], sg * u[2]];
          if (t >= 2 && axisName !== 'picture' && axisName !== 'oblique') u = wobble(rng, u); // after both exact senses
          var M2 = mul(rotAxis(u, A), Q0);
          if (armsReadable(cells, M2, radius) !== true) continue;
          var pr2 = project(cells, M2, radius);
          if (!same && picDistance(pose.r, flipped(pr2)) < SIMILAR) { STATS.similar++; continue; }
          r = raster(cells, M2, radius, RASTER);
          if (visibility(cells, M2, radius, r) !== true) continue;
          fig = { s: same ? 0 : 1, M: same ? M2 : mirrorOf(M2, refl), deg: A, ax: u, r: same ? pr2 : flipped(pr2) };
        }
        if (!fig) continue;
        figs = [fig];
        key = same;
      }
    }
    if (!figs) { STATS.noTurns++; return null; }
    Q0 = pose.M;
    // Pictures that look the same are not allowed (a mirror that looks like the reference,
    // or two options that look alike); a turned copy may look like the reference.
    var shapes = [cells, refl.cells];
    var shown = [{ s: 0, M: Q0, r: pose.r }].concat(figs), ras = shown.map(function (f) { return f.r; });
    for (i = 0; i < shown.length; i++) {
      for (t = i + 1; t < shown.length; t++) {
        if (i === 0 && shown[t].s === 0) continue;
        if (picDistance(ras[i], ras[t]) < SIMILAR) { STATS.similarLate++; return null; }
      }
    }
    var item = {
      ex: 'rotate', v: 1, seed: 0, params: { angle: p.angle, axis: p.axis, cubes: p.cubes, variant: p.variant },
      variant: p.variant, answer: p.variant === 'pick' ? 'multi' : 'yesno', nOptions: p.variant === 'pick' ? 4 : 2,
      angle: A, axis: axisName, n: n, radius: radius, shapes: shapes, diff: refl.diff,
      ref: { s: 0, q: toQuat(Q0) },
      figs: figs.map(function (f) { return { s: f.s, q: toQuat(f.M), deg: f.deg, ax: f.ax }; }),
      key: key,
    };
    if (p.variant === 'pick') item.nCorrect = 2;
    STATS.built++;
    return item;
  }

  // Elite params (1.4) keep the base dims of the ladder (axis oblique, 12 cubes) and an elite level; five options
  // belong to the pick form, so a same-or-mirror item tops out at level 4.
  function norm(params) {
    params = params || {};
    function lv(k, count) { var v = params[k]; return Number.isInteger(v) && v >= 0 && v < count ? v : 0; }
    var out = {
      angle: lv('angle', ANGLES.length), axis: lv('axis', AXES.length), cubes: lv('cubes', CUBES.length),
      variant: ALL_VARIANTS.indexOf(params.variant) >= 0 ? params.variant : VARIANTS[0], // 1.4: a figure kind's variants too
    };
    var e = eliteOf(params);
    if (e) {
      if (KIND_OF[out.variant]) out.variant = KIND_OF[out.variant].base; // kinds never go elite (docs/dev/v1.4/VARIETY.md)
      out.axis = 3;
      out.cubes = 3;
      out.elite = eliteFive(e) && out.variant !== 'pick' ? e - 1 : e;
    }
    return out;
  }
  // Rotate version 2: the cube forms go through the kinds' builder with the cube figure (KIND_IMPL.cube), so every form
  // shares one role-blind option rule (blindOptions); build() and check() are version 1's and stay for reference.
  function make(rng, p) { return p.elite ? buildElite(rng, p) : buildK(rng, p); }

  // Never throws. 50 forked attempts (elite levels: 300, as a five-option item at 80° fails about 20 figures before one
  // fits); then a fixed-seed search that the node tests run for every params combination (a construction known to be
  // valid).
  function generate(rng, params) {
    var p = norm(params), item, i, k;
    // the drawn sides (blindOptions): one per option slot, from the seed itself, so that retries cannot favour the
    // easier side. Where a cell's turns nearly always picture the copy farther from the reference than its flip (or
    // nearer), a pattern can be out of reach: "both copies nearer and both mirrors farther" takes four turns of the rare
    // kind (branched blocks of 8 cubes at 60° about the picture axis: every such seed failed). Only after 50 failed
    // attempts are the sides drawn again (from their own stream; at most twice), so the patterns stay fair coins
    // wherever they can be met.
    // The answer is drawn there too (same or mirror; the number of copies among five), once a seed: drawn again at each
    // attempt, the attempts that fit would choose it, and where a side is easy for one answer only (at 20° about the
    // horizontal axis nearly every copy pictures nearer the reference than its flip) the side would give the answer
    // away (measured: "shown nearer than its flip, so same" right 90 % of the time there).
    for (k = 0; k < 3; k++) {
      var sr = rng.fork(k ? 'rotate-sides' + k : 'rotate-sides');
      p.sides = [sr.chance(0.5), sr.chance(0.5), sr.chance(0.5), sr.chance(0.5), sr.chance(0.5)];
      p.same = sr.chance(0.5);
      p.five = copiesFive(sr);
      for (i = 0; i < (p.elite ? 300 : 50); i++) {
        item = make(k === 0 && i === 0 ? rng : rng.fork(k ? 'retry' + k + ':' + i : 'retry' + i), p);
        if (item && validate(item) === true) { item.seed = rng.seed; return item; }
      }
    }
    item = fallback(p);
    item.seed = rng.seed;
    return item;
  }

  function fallback(p) {
    var r0 = PX.rng(p.elite ? PX.rng.hash('rotate-fallback-elite', p.angle, p.variant, p.elite) : PX.rng.hash('rotate-fallback', p.angle, p.axis, p.cubes, p.variant)), last = null;
    for (var i = 0; i < 400; i++) {
      var it = make(r0.fork('fb' + i), p);
      if (!it) continue;
      last = it;
      if (validate(it) === true) { it.fallback = true; return it; }
    }
    if (!last) { // version 2: the pair preferences off for a last search, then the drawn sides too (never reached over the tested pools)
      TUNE.pairs = false; TUNE.opposite = false; TUNE.spread = 0;
      try {
        for (var j = 0; j < 400 && !last; j++) last = make(r0.fork('fb-last' + j), p);
        TUNE.sides = false;
        for (j = 0; j < 400 && !last; j++) last = make(r0.fork('fb-free' + j), p);
      } finally { delete TUNE.pairs; delete TUNE.opposite; delete TUNE.spread; delete TUNE.sides; }
    }
    if (last && validate(last) === true) { last.fallback = true; return last; }
    if (last) last.fallback = 'unvalidated'; // unreachable in the tested params range
    return last;
  }

  /* ---------- validation: re-derives everything from the cells and quaternions ---------- */

  function near(a, b, tol) { return Math.abs(a - b) <= tol; }
  function unitQuat(q) {
    return Array.isArray(q) && q.length === 4 && q.every(function (x) { return typeof x === 'number' && isFinite(x); }) &&
      near(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3], 1, 1e-6);
  }

  function check(item) {
    if (!item || item.ex !== 'rotate') return 'not a rotate item';
    var p = item.params || {}, n = CUBES[p.cubes], A = ANGLES[p.angle], axisName = AXES[p.axis];
    if (!n || !A || !axisName || VARIANTS.indexOf(p.variant) < 0) return 'params are not valid rotate params';
    if (item.angle !== A || item.axis !== axisName || item.variant !== p.variant || item.n !== n) return 'item fields do not match its params';
    var pick = p.variant === 'pick';
    if (item.answer !== (pick ? 'multi' : 'yesno') || item.nOptions !== (pick ? 4 : 2) || (pick && item.nCorrect !== 2)) return 'answer format does not match the variant';
    var shapes = item.shapes;
    if (!Array.isArray(shapes) || shapes.length !== 2) return 'item needs the figure and its mirror image';
    var ok = checkShape(shapes[0], n);
    if (ok !== true) return ok;
    var lat0 = lattice(shapes[0]);
    if (lat0.canon === lat0.mirror) return 'the figure is not chiral: its mirror image is one of its 24 rotations';
    if (lat0.sym !== 1) return 'the figure has a rotational symmetry (the angle would be ambiguous)';
    ok = checkShape(shapes[1], n);
    if (ok !== true) return 'mirror figure: ' + ok;
    var cRef = lat0.canon, cMir = lat0.mirror, cs = [cRef, canon(shapes[1])];
    if (cs[1] !== cMir) return 'the second figure is not the mirror image of the first';
    var radius = radiusOf(shapes[0]);
    if (!near(item.radius, radius, 1e-9)) return 'radius does not match the figure';
    if (!item.ref || item.ref.s !== 0 || !unitQuat(item.ref.q)) return 'the reference must show the figure at a unit quaternion';
    var figs = item.figs;
    if (!Array.isArray(figs) || figs.length !== (pick ? 4 : 1)) return 'wrong number of shown figures';
    var Mref = fromQuat(item.ref.q), copies = [], i, j;
    for (i = 0; i < figs.length; i++) {
      var f = figs[i];
      if (!f || !shapes[f.s] || !unitQuat(f.q)) return 'figure ' + i + ' is malformed';
      var c = cs[f.s];
      if (c === cRef) copies.push(i);
      else if (c !== cMir) return 'figure ' + i + ' is neither a turned copy nor a mirror image (no structural distractors)';
    }
    // The key, derived from the geometry alone (24-rotation congruence), must match.
    if (pick) {
      if (copies.length !== 2) return 'pick needs exactly two turned copies and two mirror images, found ' + copies.length + ' copies';
      if (!Array.isArray(item.key) || item.key.length !== 2 || item.key[0] !== copies[0] || item.key[1] !== copies[1]) return 'key does not match the two turned copies';
    } else if (item.key !== (copies.length === 1)) return 'key does not match the shown figures';
    // Turn bookkeeping: a copy is R·Mref; a mirror's picture is the left–right flip of R·Mref.
    var degs = [];
    for (i = 0; i < figs.length; i++) {
      var g = figs[i], u = g.ax;
      if (!(g.deg >= 20 && g.deg <= 180 && g.deg % 10 === 0)) return 'figure ' + i + ' has an invalid turn angle';
      if (!Array.isArray(u) || u.length !== 3 || !near(u[0] * u[0] + u[1] * u[1] + u[2] * u[2], 1, 1e-6)) return 'figure ' + i + ' has an invalid turn axis';
      var ax = [Math.abs(u[0]), Math.abs(u[1]), Math.abs(u[2])];
      // vertical: the scene's vertical seen from 25–35° above, tilted ≤ ~10°; horizontal: the
      // screen's horizontal, tilted ≤ ~10°; picture: the line of sight; oblique: ≥ 0.3 on all axes
      var axisOk = axisName === 'vertical' ? ax[0] <= 0.18 && ax[1] >= 0.72 && ax[2] >= 0.24
        : axisName === 'horizontal' ? ax[0] >= 0.98 : axisName === 'picture' ? near(ax[2], 1, 1e-9)
          : ax[0] >= 0.3 && ax[1] >= 0.3 && ax[2] >= 0.3;
      if (!axisOk) return 'figure ' + i + ' is not turned about a ' + axisName + ' axis';
      var RM = mul(rotAxis(u, g.deg), Mref), Mf = fromQuat(g.q);
      if (g.s === 0) {
        for (j = 0; j < 9; j++) if (!near(Mf[j], RM[j], 1e-6)) return 'figure ' + i + ' is not the reference turned by its stated turn';
      } else {
        var wa = world(shapes[1], Mf), wb = world(shapes[0], RM);
        for (j = 0; j < n; j++) {
          if (!near(wa[j][0], -wb[j][0], 1e-6) || !near(wa[j][1], wb[j][1], 1e-6) || !near(wa[j][2], wb[j][2], 1e-6)) return 'mirror ' + i + ' is not the left–right flip of a turned copy';
        }
      }
      degs.push(g.deg);
    }
    if (!pick && degs[0] !== A) return 'the turn is not the angle of the params';
    if (pick && (Math.max.apply(null, degs) - Math.min.apply(null, degs) > 40 || degs.some(function (d) { return Math.abs(d - A) > 40; }))) return 'option angles differ by more than 40°';
    // Every cube of every shown figure is visible; every arm end is readable.
    var shown = [{ s: 0, M: Mref }].concat(figs.map(function (h) { return { s: h.s, M: fromQuat(h.q) }; }));
    var ras = [];
    for (i = 0; i < shown.length; i++) {
      var r = raster(shapes[shown[i].s], shown[i].M, radius, RASTER);
      ok = visibility(shapes[shown[i].s], shown[i].M, radius, r);
      if (ok !== true) return (i ? 'figure ' + (i - 1) : 'reference') + ': ' + ok;
      ras.push(r);
    }
    // Pictures are pairwise different (a turned copy may resemble the reference).
    for (i = 0; i < shown.length; i++) {
      for (j = i + 1; j < shown.length; j++) {
        if (i === 0 && shown[j].s === 0) continue;
        if (picDistance(ras[i], ras[j]) < SIMILAR) return 'pictures ' + i + ' and ' + j + ' look the same';
      }
    }
    return true;
  }

  function validate(item) {
    try {
      if (item && item.params && eliteOf(item.params)) return checkElite(item);
      return checkK(item); // version 2: cube forms and figure kinds alike
    } catch (e) { return 'validate threw: ' + (e && e.message); }
  }

  /* ---------- elite levels (1.4; docs/research/v1.4/R-items.md §9.1) ---------- */

  // The ladder: each level keeps the ones below it. step: logits over the level below, hand-set (R-items §9.1) and
  // logged with every trial for the refits from pooled exports.
  // (1.4 part C: level 1 names the cube variants, so no figure kind becomes an elite candidate; kinds join elite only
  // after their own validation, docs/dev/v1.4/VARIETY.md. The candidates are the ones of part B.)
  var ELITE = [
    // (labels in plain words, as the app shows them: js/engine/elite.js names the levels with them)
    { key: 'oblique2', label: 'turns about axes tilted two ways', step: 0.40, variants: VARIANTS.slice() },
    { key: 'cubes14', label: '14 cubes', step: 0.25 },
    { key: 'cubes16', label: '16 cubes', step: 0.25 },
    { key: 'ends', label: 'end arms of the same length', step: 0.30 },
    { key: 'five', label: 'five options with one to three turned copies', step: 0.50, variants: ['pick'] },
  ];
  var ELITE_CUM = [0];
  ELITE.forEach(function (L, i) { ELITE_CUM.push(ELITE_CUM[i] + L.step); });
  var COS30 = 0.8660254037844387;
  var D_OBL = 0.86; // the generator keeps |u·d| ≤ 0.86 for each direction d (≥ 30.7°); the validator allows cos 30°
  // Pick items at the top of the ladder: how far an option's picture moved from the reference's (lib.picDistance, cube
  // units) would tell copies from mirrors (at oblique turns of 160–180° the copies' pictures stay nearer: "the two most
  // like the reference" found them in 26–28 % of ordinary and elite items against a chance of 17 %). So an elite
  // four-option item uses only turns whose copy picture and mirror picture lie about equally far from the reference's
  // (role blind: the rule never looks at the slot's role), and the distance says next to nothing (16–20 %). Five
  // options do without: there the cue stays near chance (6 % against 4 %), and the rule would cost generation time.
  var PIC_BAL = 0.6;
  function picBalance(refPic, pr) { return Math.abs(picDistance(refPic, pr) - picDistance(refPic, flipped(pr))); }
  function eliteOf(p) { var e = p ? p.elite : 0; return Number.isInteger(e) && e >= 1 && e <= ELITE.length ? e : 0; }
  function eliteCubes(e) { return e >= 3 ? 16 : e >= 2 ? 14 : 12; }
  function eliteArms(e) { return e >= 3 ? [4, 5] : [4]; }
  function eliteEnds(e) { return e >= 4; }
  function eliteFive(e) { return e >= 5; }
  // What is new about an elite item, for its goal line and the one-time "New kind of item" line (item.task, read by
  // js/ui/play.js goalOf and kindKey as learn.goals[task], as Form's; a fresh player, 21 Dec, met the first tilted turn with
  // the Elite tag alone): the newest setting of its level that shows, one line per answer format. Five options have none:
  // their own question's line (goals.pick5) says how they work.
  var ELITE_TASKS = ['elite-axis', 'elite-axis-pick', 'elite-cubes', 'elite-cubes-pick', 'elite-ends', 'elite-ends-pick'];
  function eliteTask(e, v) {
    if (!e || eliteFive(e)) return undefined;
    return (eliteEnds(e) ? 'elite-ends' : eliteCubes(e) > 12 ? 'elite-cubes' : 'elite-axis') + (v === 'pick' ? '-pick' : '');
  }

  // Compositions of n − 1 steps into k arms of 1 … (n − 1)/2 steps.
  var COMPS_K = {};
  function compositionsK(n, k) {
    var key = n + ':' + k;
    if (COMPS_K[key]) return COMPS_K[key];
    var hi = maxArm(n), out = [];
    (function rec(prefix, left, parts) {
      if (parts === 1) { if (left >= 1 && left <= hi) out.push(prefix.concat([left])); return; }
      for (var a = 1; a <= hi && a <= left - (parts - 1); a++) rec(prefix.concat([a]), left - a, parts - 1);
    })([], n - 1, k);
    return (COMPS_K[key] = out);
  }
  function endsEqual(cells) { var A = arms(cells); return A.length >= 2 && A[0].to - A[0].from === A[A.length - 1].to - A[A.length - 1].from; }
  // A random k-arm walk with n cubes for an elite level (equal end arms when asked) that passes checkShape for k arms
  // and is chiral without symmetry; or null.
  function makeShapeElite(rng, n, k, ends) {
    var comps = compositionsK(n, k).filter(function (c) { return !ends || c[0] === c[k - 1]; });
    for (var attempt = 0; attempt < 80; attempt++) {
      var lens = rng.pick(comps), dirs = [rng.int(0, 5)], j, d;
      for (j = 1; j < k; j++) {
        var prevAxis = dirs[j - 1] >> 1, choices = [];
        for (d = 0; d < 6; d++) if ((d >> 1) !== prevAxis) choices.push(d);
        dirs.push(rng.pick(choices));
      }
      var cells = [[0, 0, 0]], p = [0, 0, 0];
      for (j = 0; j < k; j++) {
        for (var s = 0; s < lens[j]; s++) {
          p = [p[0] + DIRS[dirs[j]][0], p[1] + DIRS[dirs[j]][1], p[2] + DIRS[dirs[j]][2]];
          cells.push(p);
        }
      }
      if (checkShape(cells, n, [k]) !== true) { STATS.shapeRule++; continue; }
      var lat = lattice(cells);
      if (lat.canon === lat.mirror || lat.sym !== 1) { STATS.shapeSym++; continue; }
      return cells;
    }
    return null;
  }

  // A double-oblique axis (Pani et al. 1995): oblique (≥ 0.3 on every camera axis) and at least 30° (|u·d| ≤ lim)
  // from the scene's vertical seen from every reference elevation, from the line of sight, from the screen's
  // horizontal and from every lattice axis of the reference pose Q0 (its columns: the arms' directions).
  function axisOk2(u, Q0, lim) {
    var ax = Math.abs(u[0]), ay = Math.abs(u[1]), az = Math.abs(u[2]);
    if (ax < 0.3 || ay < 0.3 || az < 0.3 || ax > lim || az > lim) return false;
    for (var i = 0; i < ELS.length; i++) if (Math.abs(u[1] * ELS[i][1] + u[2] * ELS[i][0]) > lim) return false;
    for (var c = 0; c < 3; c++) if (Math.abs(u[0] * Q0[c] + u[1] * Q0[3 + c] + u[2] * Q0[6 + c]) > lim) return false;
    return true;
  }
  function axisDouble(rng, Q0) { // (axisOk2's tests inline, without an array per try: the generator's hot loop)
    var lim = D_OBL, c;
    for (var t = 0; t < 400; t++) {
      var x = rng.float(-1, 1), y = rng.float(-1, 1), z = rng.float(-1, 1);
      var l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1 || l < 0.05) continue;
      x /= l; y /= l; z /= l;
      var ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      if (ax < 0.3 || ay < 0.3 || az < 0.3 || ax > lim || az > lim) continue;
      for (c = 0; c < ELS.length; c++) if (Math.abs(y * ELS[c][1] + z * ELS[c][0]) > lim) break;
      if (c < ELS.length) continue;
      for (c = 0; c < 3; c++) if (Math.abs(x * Q0[c] + y * Q0[3 + c] + z * Q0[6 + c]) > lim) break;
      if (c < 3) continue;
      return [x, y, z];
    }
    return null;
  }
  // Candidate turns for an elite pick item, drawn as blindOptions asks for them (o.next): magnitudes A − 20 … A + 20 as
  // turnPool's, each about its own double-oblique axis, the first two at exactly A; at most 160 a pose (version 2: more
  // than 1.4's 24 and 28, since few of them pass the readability and role-blind rules: about 1 in 100 at 80°, 1 in 40
  // at 180°); null when no axis is found.
  var ELITE_TURNS = 160;
  function turnsElite(rng, A, Q0) {
    var mags = [A - 20, A - 10, A, A + 10, A + 20].filter(inRange);
    if (A === 20) mags.push(50, 60);
    if (A === 180) mags.unshift(140, 150);
    var others = mags.filter(function (m) { return m !== A; });
    return function (i) {
      if (i >= ELITE_TURNS) return null;
      var u = axisDouble(rng, Q0);
      return u ? { deg: i < 2 ? A : rng.pick(others), u: u } : null;
    };
  }
  // Copies among five: 1, 2 or 3 in the proportions 5 : 10 : 10 (the numbers of such sets), so every set of one to
  // three options is the answer equally often and guessing one set is right 1 time in 25.
  function copiesFive(rng) { var x = rng.int(0, 24); return x < 5 ? 1 : x < 15 ? 2 : 3; }

  function eliteOptions(cells, radius, Q0, ref, turns, refl, nOpt, nc, p, pre) {
    return {
      cells: cells, radius: radius, Q0: Q0, ref: ref, sim: SIMILAR, unit: 1, nOpt: nOpt, nc: nc, sides: TUNE.sides === false ? null : p.sides,
      turns: typeof turns === 'function' ? null : turns, next: typeof turns === 'function' ? turns : null,
      // a pose whose first 60 candidate turns give no candidate is given up (it rarely gives enough later: measured,
      // 2 % of the successful poses; 30 % fewer turns tried)
      stopAt: nOpt > 1 ? 60 : 0,
      pairs: false, candMax: 48, // double-oblique turns lie about many axes: no pair of one role turns about one axis
      readable: function (M) { return armsReadable(cells, M, radius, pre); },
      visible: function (M) { return visibility(cells, M, radius, raster(cells, M, radius, RASTER)); },
      mirror: function (M) { return mirrorOf(M, refl); },
    };
  }
  // One attempt at an elite item; null when a rule fails (generate retries with a forked stream).
  function buildElite(rng, p) {
    var e = eliteOf(p), A = ANGLES[p.angle], n = eliteCubes(e), pick = p.variant === 'pick', five = pick && eliteFive(e);
    var counts = eliteArms(e), k = counts.length > 1 && rng.chance(0.5) ? 5 : 4;
    var cells = makeShapeElite(rng, n, k, eliteEnds(e));
    if (!cells) { STATS.noShape++; return null; }
    var radius = radiusOf(cells), nOpt = pick ? (five ? 5 : 4) : 1;
    var nextPose = refPoses(rng, cells, radius, 40), refl = null, pose = null, figs = null, key, i, t, r, Q0, pre = armsPre(cells);
    for (var pi = 0; pi < 6 && !figs; pi++) { // version 2: six poses before a new figure
      pose = nextPose();
      if (!pose) { if (!pi) { STATS.noPose++; return null; } break; }
      if (!refl) refl = bestReflection(cells);
      Q0 = pose.M;
      if (pick) {
        // version 2: the role-blind options of every form (blindOptions), with the pair rule
        var nc = five ? (p.five || copiesFive(rng)) : 2;
        var eo = eliteOptions(cells, radius, Q0, pose.r, turnsElite(rng, A, Q0), refl, nOpt, nc, p, pre), chosen = blindOptions(eo);
        // a figure whose first pose gives no candidate at all is given up (its other poses rarely do better)
        if (!chosen) { if (pi === 0 && !eo.found) break; continue; }
        figs = rng.shuffle(chosen);
        key = [];
        for (i = 0; i < nOpt; i++) if (figs[i].s === 0) key.push(i);
      } else {
        var same = typeof p.same === 'boolean' ? p.same : rng.chance(0.5), turns = [];
        for (t = 0; t < 36; t++) { var u = axisDouble(rng, Q0); if (!u) break; turns.push({ u: u, deg: A }); }
        var fig = blindOptions(eliteOptions(cells, radius, Q0, pose.r, turns, refl, 1, same ? 1 : 0, p, pre));
        if (!fig) continue;
        figs = fig;
        key = same;
      }
    }
    if (!figs) { STATS.noTurns++; return null; }
    Q0 = pose.M;
    var shown = [{ s: 0, M: Q0, r: pose.r }].concat(figs), ras = shown.map(function (f) { return f.r; });
    for (i = 0; i < shown.length; i++) {
      for (t = i + 1; t < shown.length; t++) {
        if (i === 0 && shown[t].s === 0) continue;
        if (picDistance(ras[i], ras[t]) < SIMILAR) { STATS.similarLate++; return null; }
      }
    }
    var item = {
      ex: 'rotate', v: 2, seed: 0, params: { angle: p.angle, axis: 3, cubes: 3, variant: p.variant, elite: e },
      variant: p.variant, answer: pick ? 'multi' : 'yesno', nOptions: pick ? nOpt : 2,
      angle: A, axis: 'double-oblique', n: n, radius: radius, shapes: [cells, refl.cells], diff: refl.diff,
      ref: { s: 0, q: toQuat(Q0) },
      figs: figs.map(function (f) { return { s: f.s, q: toQuat(f.M), deg: f.deg, ax: f.ax }; }),
      key: key, elite: e, arms: arms(cells).length, ends: eliteEnds(e),
    };
    if (pick) item.nCorrect = key.length;
    if (five) item.nPick = [1, 3];
    var task = eliteTask(e, p.variant);
    if (task) item.task = task;
    STATS.built++;
    return item;
  }

  // The elite validator: the ordinary rules re-derived from the cells and quaternions, with the elite settings.
  function checkElite(item) {
    var p = item.params || {}, e = eliteOf(p), A = ANGLES[p.angle];
    if (!e || p.axis !== 3 || p.cubes !== 3 || !A || VARIANTS.indexOf(p.variant) < 0) return 'params are not valid elite rotate params';
    var pick = p.variant === 'pick', five = eliteFive(e), n = eliteCubes(e), nOpt = pick ? (five ? 5 : 4) : 1;
    if (five && !pick) return 'five options belong to the pick form';
    if (item.elite !== e || item.angle !== A || item.axis !== 'double-oblique' || item.variant !== p.variant || item.n !== n || item.ends !== eliteEnds(e)) return 'item fields do not match its elite params';
    if (item.answer !== (pick ? 'multi' : 'yesno') || item.nOptions !== (pick ? nOpt : 2)) return 'answer format does not match the variant';
    if (item.task !== eliteTask(e, p.variant)) return 'the item does not name what is new about its elite level';
    if (five ? !(Array.isArray(item.nPick) && item.nPick.length === 2 && item.nPick[0] === 1 && item.nPick[1] === 3) : item.nPick !== undefined) return 'the number of picks allowed does not match';
    var shapes = item.shapes, counts = eliteArms(e);
    if (!Array.isArray(shapes) || shapes.length !== 2) return 'item needs the figure and its mirror image';
    var ok = checkShape(shapes[0], n, counts);
    if (ok !== true) return ok;
    if (item.arms !== arms(shapes[0]).length) return 'the arm count does not match the figure';
    if (eliteEnds(e) && !endsEqual(shapes[0])) return 'the end arms are not equally long';
    var lat0 = lattice(shapes[0]);
    if (lat0.canon === lat0.mirror) return 'the figure is not chiral: its mirror image is one of its 24 rotations';
    if (lat0.sym !== 1) return 'the figure has a rotational symmetry (the angle would be ambiguous)';
    ok = checkShape(shapes[1], n, counts);
    if (ok !== true) return 'mirror figure: ' + ok;
    var cRef = lat0.canon, cMir = lat0.mirror, cs = [cRef, canon(shapes[1])];
    if (cs[1] !== cMir) return 'the second figure is not the mirror image of the first';
    var radius = radiusOf(shapes[0]);
    if (!near(item.radius, radius, 1e-9)) return 'radius does not match the figure';
    if (!item.ref || item.ref.s !== 0 || !unitQuat(item.ref.q)) return 'the reference must show the figure at a unit quaternion';
    var figs = item.figs;
    if (!Array.isArray(figs) || figs.length !== nOpt) return 'wrong number of shown figures';
    var Mref = fromQuat(item.ref.q), copies = [], i, j;
    for (i = 0; i < figs.length; i++) {
      var f = figs[i];
      if (!f || !shapes[f.s] || !unitQuat(f.q)) return 'figure ' + i + ' is malformed';
      var c = cs[f.s];
      if (c === cRef) copies.push(i);
      else if (c !== cMir) return 'figure ' + i + ' is neither a turned copy nor a mirror image (no structural distractors)';
    }
    if (pick) {
      var lo = five ? 1 : 2, hi = five ? 3 : 2;
      if (copies.length < lo || copies.length > hi) return 'pick needs ' + (five ? 'one to three' : 'exactly two') + ' turned copies, found ' + copies.length;
      if (!Array.isArray(item.key) || item.key.length !== copies.length || item.key.some(function (k, q) { return k !== copies[q]; })) return 'key does not match the turned copies';
      if (item.nCorrect !== copies.length) return 'nCorrect does not match the copies';
    } else if (item.key !== (copies.length === 1)) return 'key does not match the shown figures';
    var degs = [];
    for (i = 0; i < figs.length; i++) {
      var g = figs[i], u = g.ax;
      if (!(g.deg >= 20 && g.deg <= 180 && g.deg % 10 === 0)) return 'figure ' + i + ' has an invalid turn angle';
      if (!Array.isArray(u) || u.length !== 3 || !near(u[0] * u[0] + u[1] * u[1] + u[2] * u[2], 1, 1e-6)) return 'figure ' + i + ' has an invalid turn axis';
      if (!axisOk2(u, Mref, COS30 + 1e-9)) return 'figure ' + i + ' is not turned about a double-oblique axis';
      var RM = mul(rotAxis(u, g.deg), Mref), Mf = fromQuat(g.q);
      if (g.s === 0) {
        for (j = 0; j < 9; j++) if (!near(Mf[j], RM[j], 1e-6)) return 'figure ' + i + ' is not the reference turned by its stated turn';
      } else {
        var wa = world(shapes[1], Mf), wb = world(shapes[0], RM);
        for (j = 0; j < n; j++) {
          if (!near(wa[j][0], -wb[j][0], 1e-6) || !near(wa[j][1], wb[j][1], 1e-6) || !near(wa[j][2], wb[j][2], 1e-6)) return 'mirror ' + i + ' is not the left–right flip of a turned copy';
        }
      }
      degs.push(g.deg);
    }
    if (!pick && degs[0] !== A) return 'the turn is not the angle of the params';
    if (pick && (Math.max.apply(null, degs) - Math.min.apply(null, degs) > 40 || degs.some(function (d) { return Math.abs(d - A) > 40; }))) return 'option angles differ by more than 40°';
    // version 2: the role-blind rules of every form (blindOptions)
    var blind = blindCheck(project(shapes[0], Mref, radius), figs, shapes[0], Mref, radius, SIMILAR, false);
    if (blind !== true) return blind;
    var shown = [{ s: 0, M: Mref }].concat(figs.map(function (h) { return { s: h.s, M: fromQuat(h.q) }; }));
    var ras = [];
    for (i = 0; i < shown.length; i++) {
      var r = raster(shapes[shown[i].s], shown[i].M, radius, RASTER);
      ok = visibility(shapes[shown[i].s], shown[i].M, radius, r);
      if (ok !== true) return (i ? 'figure ' + (i - 1) : 'reference') + ': ' + ok;
      ras.push(r);
    }
    for (i = 0; i < shown.length; i++) {
      for (j = i + 1; j < shown.length; j++) {
        if (i === 0 && shown[j].s === 0) continue;
        if (picDistance(ras[i], ras[j]) < SIMILAR) return 'pictures ' + i + ' and ' + j + ' look the same';
      }
    }
    return true;
  }

  // Display values of an elite combination (js/engine/elite.js settingsAt): its axis and cubes, and the settings that
  // are no dim (equal end arms, five options).
  function eliteShow(params) {
    var e = eliteOf(params), extra = [];
    if (!e) return null;
    if (eliteEnds(e)) extra.push({ key: 'ends', label: 'End arms', value: 'equal', text: 'end arms of the same length' });
    if (eliteFive(e)) extra.push({ key: 'five', label: 'Options', value: 5, text: 'five options with one to three turned copies' });
    return { axis: 'double-oblique', cubes: eliteCubes(e), extra: extra };
  }

  /* ---------- 1.4 figure kinds (docs/dev/v1.4/VARIETY.md; research docs/research/v1.4/R-items.md §2, §9.4) ----------
     A kind is a pair of variants appended to VARIANTS: the plain name answers same or mirror (yes/no), '-pick' picks
     the two turned copies among four. Ordinary codes keep their meaning (the variant is the code's last digit) and
     trainVariants stay samediff and pick, so automatic choices, the Daily and the Climb never meet a kind unless
     js/engine/trainmix.js deals one (a share of Train's items; the row's code names the kind). A kind item has its
     cube twin's difficulty and guessing rate (one rating; the steps are refitted from pooled exports, R-items §9.7).
     Every kind keeps the cube items' rules where they apply: a chiral figure without rotational symmetry, mirror options
     the camera-frame flip of a turned copy (so 2D features cannot tell copies from mirrors), the same reference poses,
     turn axes and option angles, every part readable and visible, pictures pairwise different (SIMILAR). The kinds
     (R-items §9.4 K1–K3), each its own make, check, radius, spheres, readable and visible:
       tubes  the cube figures' skeleton (makeShape: four arms, 6–12 cells) drawn as one shaded tube through the cell
              centres, rounded at the bends: no cubes to count, the global shape kept (Hegarty 2018 via R-items §2.4;
              thick and shaded because thin wires are strongly view-dependent, Bülthoff & Edelman 1992)
       branched  a cube figure with one straight side branch (6–12 cubes: a trunk of two or three arms and a branch of
              two or more cubes from one of its inner cubes, a T or a corner junction): three ends, so "are the end arms
              parallel?" no longer sums the figure up, and no chain to walk from end to end (Caissie et al. 2009; Sims &
              Mayer 2002 via R-items §2.3)
       balls  equal balls joined by equal sticks, a tree with a ball where three sticks meet: 5 and 6 balls at right
              angles (the cubic lattice), 7 and 8 balls at the tetrahedral angle, about 109.5° (the diamond lattice:
              sticks along (±1, ±1, ±1), integer points, so the 24 cube rotations still decide congruence exactly); one
              colour and size, no lattice of cubes to lean on (Moen et al. 2020; Stieff 2007 via R-items §2.3)
     A kind item has the cube item's fields and `kind` (balls: also `lat`, 'cubic' or 'diamond', and `bond2`, a stick's
     squared length); its shapes are the cells of the figure and of its mirror image (a tube's in path order; a
     branched block's trunk first, then the branch outwards; balls in the order they grew: the mirror's cells keep the
     index of the cells they mirror). */
  var KINDS = [
    { id: 'tubes', label: 'bent tubes' },
    { id: 'branched', label: 'branched blocks' },
    { id: 'balls', label: 'balls and sticks' },
  ];
  var KIND_VARIANTS = [], KIND_OF = {};
  KINDS.forEach(function (K) {
    K.of = { samediff: K.id, pick: K.id + '-pick' };
    KIND_VARIANTS.push(K.of.samediff, K.of.pick);
    KIND_OF[K.of.samediff] = { kind: K.id, base: 'samediff' };
    KIND_OF[K.of.pick] = { kind: K.id, base: 'pick' };
  });
  var ALL_VARIANTS = VARIANTS.concat(KIND_VARIANTS);
  function isPickV(v) { return v === 'pick' || (!!KIND_OF[v] && KIND_OF[v].base === 'pick'); }
  function baseOf(v) { return KIND_OF[v] ? KIND_OF[v].base : v; }
  function kindOf(v) { return KIND_OF[v] ? KIND_OF[v].kind : null; }

  // The largest distance of a cell centre from the centroid (radiusOf without the cube's corner).
  function span(cells) {
    var c = centroid(cells), r = 0;
    for (var i = 0; i < cells.length; i++) {
      var dx = cells[i][0] - c[0], dy = cells[i][1] - c[1], dz = cells[i][2] - c[2];
      r = Math.max(r, Math.sqrt(dx * dx + dy * dy + dz * dz));
    }
    return r;
  }

  // Spheres (figure coordinates p, radius r, group g = the part they belong to) seen at rotation m by the model camera,
  // in a size × size buffer of the nearest sphere per pixel (pixel centres inside the projected disc; depth of the
  // sphere's front along the ray). counts: each group's visible pixels; solo: the pixels its own spheres would cover
  // with nothing in front; area and bbox: the silhouette. A tube is a row of spheres along its centreline, balls and
  // sticks are spheres, so one raster serves both.
  // opt.solo: also the solo areas; opt.adj(g, h): part h may lie over part g without hiding it (neighbours on the
  // figure), and vis[g] counts g's spheres whose centre pixel shows g or such a neighbour, out of tot[g]: how much of a
  // part's centreline (a tube piece's, a ball's centre, a stick's) is in view.
  var SZB = null, SZI = null, SST = null, SSTN = 0;
  function rasterSpheres(sph, ng, cen, m, radius, size, opt) {
    var adj = opt && opt.adj ? opt.adj : null;
    size = size || RASTER;
    var N = size * size, ns = sph.length, i, py, px;
    if (!SZB || SZB.length !== N) { SZB = new Float64Array(N); SZI = new Int16Array(N); SST = new Int32Array(N); SSTN = 0; }
    SZB.fill(0); SZI.fill(-1);
    var D = distance(radius), F = size / 2 / TAN_HALF, h = size / 2;
    var SX = new Float64Array(ns), SY = new Float64Array(ns), SR = new Float64Array(ns), byG = [];
    for (i = 0; i < ng; i++) byG.push([]);
    for (i = 0; i < ns; i++) {
      var s = sph[i], x0 = s.p[0] - cen[0], y0 = s.p[1] - cen[1], z0 = s.p[2] - cen[2];
      var x = m[0] * x0 + m[1] * y0 + m[2] * z0, y = m[3] * x0 + m[4] * y0 + m[5] * z0, z = m[6] * x0 + m[7] * y0 + m[8] * z0;
      var dc = D - z, sx = h + F * x / dc, sy = h - F * y / dc, rs = F * s.r / dc, rs2 = rs * rs, wr = s.r;
      SX[i] = sx; SY[i] = sy; SR[i] = rs;
      if (s.g >= 0 && s.g < ng) byG[s.g].push(i);
      var ya = Math.max(0, Math.floor(sy - rs)), yb = Math.min(size - 1, Math.ceil(sy + rs));
      for (py = ya; py <= yb; py++) {
        var dy = py + 0.5 - sy, rem = rs2 - dy * dy;
        if (rem < 0) continue;
        var hw = Math.sqrt(rem), xa = Math.max(0, Math.ceil(sx - hw - 0.5)), xb = Math.min(size - 1, Math.floor(sx + hw - 0.5)), ix = py * size + xa;
        for (px = xa; px <= xb; px++, ix++) {
          var dx = px + 0.5 - sx, q = 1 - (dx * dx + dy * dy) / rs2, w = 1 / (dc - wr * Math.sqrt(q > 0 ? q : 0));
          if (w > SZB[ix]) { SZB[ix] = w; SZI[ix] = s.g; }
        }
      }
    }
    var counts = new Int32Array(ng), solo = new Int32Array(ng), area = 0, bx0 = size, by0 = size, bx1 = -1, by1 = -1;
    for (py = 0; py < size; py++) {
      for (px = 0; px < size; px++) {
        var id = SZI[py * size + px];
        if (id < 0) continue;
        counts[id]++; area++;
        if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py;
      }
    }
    // solo areas: each group's spheres stamped alone (a stamp number per group, so nothing is cleared)
    for (var g = 0; g < (opt && opt.solo ? ng : 0); g++) {
      var st = ++SSTN, cnt = 0, list = byG[g];
      for (var k = 0; k < list.length; k++) {
        var j = list[k], cx = SX[j], cy = SY[j], r = SR[j], r2 = r * r;
        var ya2 = Math.max(0, Math.floor(cy - r)), yb2 = Math.min(size - 1, Math.ceil(cy + r));
        for (py = ya2; py <= yb2; py++) {
          var ey = py + 0.5 - cy, rm = r2 - ey * ey;
          if (rm < 0) continue;
          var hw2 = Math.sqrt(rm), xa2 = Math.max(0, Math.ceil(cx - hw2 - 0.5)), xb2 = Math.min(size - 1, Math.floor(cx + hw2 - 0.5)), jx = py * size + xa2;
          for (px = xa2; px <= xb2; px++, jx++) if (SST[jx] !== st) { SST[jx] = st; cnt++; }
        }
      }
      solo[g] = cnt;
    }
    var vis = null, tot = null;
    if (adj) {
      vis = new Int32Array(ng); tot = new Int32Array(ng);
      for (i = 0; i < ns; i++) {
        var gi = sph[i].g;
        if (gi < 0 || gi >= ng) continue;
        tot[gi]++;
        var qx = Math.floor(SX[i]), qy = Math.floor(SY[i]);
        if (qx < 0 || qy < 0 || qx >= size || qy >= size) continue;
        var wn = SZI[qy * size + qx];
        if (wn === gi || (wn >= 0 && adj(gi, wn))) vis[gi]++;
      }
    }
    return { counts: counts, solo: solo, area: area, bbox: bx1 < 0 ? null : [bx0, by0, bx1, by1], unit: F / D, vis: vis, tot: tot };
  }

  /* tubes */
  var TUBE_R = 0.32;    // tube radius in cube units: about two-thirds of a cube across, thick enough to read in depth
  var TUBE_BEND = 0.45; // bend radius: each bend a quarter circle inside its bend cell (an arm of one step keeps 0.1 straight)
  var TUBE_EXT = 0.2;   // the tube runs on past each end cell's centre to a rounded cap, about as far as the end cube reached
  var TUBE_STEP = 0.1;  // spacing of the centreline samples (spheres of TUBE_R at them make up the checked tube)
  var TUBE_FRAC = 0.5, TUBE_JOINT = 0.7, TUBE_ENDF = 0.7, TUBE_PX = 8; // centreline in view: each piece, bend pieces, end pieces; pixels

  // The tube's centreline through the cells (path order) as samples { p, c } (figure coordinates; c: the cell whose
  // piece the sample belongs to): the end runs, the straight parts (a step's first half to its first cell), and a
  // quarter circle in each bend cell in 10° steps (TRIG10). The view draws the tube along these samples and the
  // validator rasterises spheres of TUBE_R at them, so what is checked is what is drawn.
  var TS_CACHE = [];
  function tubeSamples(cells) {
    for (var q = 0; q < TS_CACHE.length; q++) if (TS_CACHE[q][0] === cells) return TS_CACHE[q][1];
    var n = cells.length, out = [], i, k;
    function dir(a, b) { return [cells[b][0] - cells[a][0], cells[b][1] - cells[a][1], cells[b][2] - cells[a][2]]; }
    function isBend(j) {
      if (j <= 0 || j >= n - 1) return false;
      var a = dir(j - 1, j), b = dir(j, j + 1);
      return a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2];
    }
    function at(c, d, u) { return [c[0] + u * d[0], c[1] + u * d[1], c[2] + u * d[2]]; }
    var d0 = dir(0, 1), dl = dir(n - 2, n - 1);
    out.push({ p: at(cells[0], d0, -TUBE_EXT), c: 0 }, { p: at(cells[0], d0, -TUBE_EXT / 2), c: 0 });
    for (i = 0; i < n - 1; i++) {
      var d = dir(i, i + 1), u0 = isBend(i) ? TUBE_BEND : 0, u1 = isBend(i + 1) ? 1 - TUBE_BEND : 1;
      var steps = Math.max(1, Math.ceil((u1 - u0) / TUBE_STEP - 1e-9));
      for (k = i === 0 ? 0 : 1; k <= steps; k++) { // a later piece starts where the one before ended
        var u = u0 + (u1 - u0) * k / steps;
        out.push({ p: at(cells[i], d, u), c: u < 0.5 ? i : i + 1 });
      }
      if (isBend(i + 1)) {
        var c = cells[i + 1], dn = dir(i + 1, i + 2), B = TUBE_BEND;
        var o = [c[0] - B * d[0] + B * dn[0], c[1] - B * d[1] + B * dn[1], c[2] - B * d[2] + B * dn[2]];
        for (k = 1; k <= 9; k++) { // P(φ) = o + B(−dn cos φ + d sin φ), φ = 10° … 90° (φ = 0 is the straight part's end)
          var sc = TRIG10[k];
          out.push({ p: [o[0] + B * (d[0] * sc[0] - dn[0] * sc[1]), o[1] + B * (d[1] * sc[0] - dn[1] * sc[1]), o[2] + B * (d[2] * sc[0] - dn[2] * sc[1])], c: i + 1 });
        }
      }
    }
    out.push({ p: at(cells[n - 1], dl, TUBE_EXT / 2), c: n - 1 }, { p: at(cells[n - 1], dl, TUBE_EXT), c: n - 1 });
    TS_CACHE.unshift([cells, out]);
    if (TS_CACHE.length > 4) TS_CACHE.length = 4;
    return out;
  }
  function tubeSpheres(cells) { return tubeSamples(cells).map(function (s) { return { p: s.p, r: TUBE_R, g: s.c }; }); }
  function pathAdj(g, h) { return g - h <= 1 && h - g <= 1; }
  // true, or why the tube at rotation m is not fully readable: arms and bends as the cube figures' (armsReadable), and
  // every piece of the tube in view: at least half of its centreline not hidden by another part of the tube (its
  // neighbours may lie over it), a bend's piece and an end's at least 70 % (which way the tube turns; where it ends),
  // and at least TUBE_PX pixels each. (A piece's share of its own picture would count the neighbours it runs into.)
  function visTube(cells, m, radius) {
    var ok = armsReadable(cells, m, radius);
    if (ok !== true) return ok;
    var n = cells.length, r = rasterSpheres(tubeSpheres(cells), n, centroid(cells), m, radius, RASTER, { adj: pathAdj }), A = arms(cells), joint = {}, i;
    for (i = 1; i < A.length; i++) joint[A[i].from] = true;
    for (i = 0; i < n; i++) {
      var need = i === 0 || i === n - 1 ? TUBE_ENDF : joint[i] ? TUBE_JOINT : TUBE_FRAC;
      if (r.counts[i] < TUBE_PX || r.vis[i] < need * r.tot[i]) return 'tube piece ' + i + ' is hidden (' + r.vis[i] + ' of ' + r.tot[i] + ' centreline points in view)';
    }
    return true;
  }

  /* trees: branched blocks (and balls and sticks) */

  // The straight runs of a tree whose edges are index pairs: arms [{ a, b, n (steps), via: [cells from a to b] }] between
  // nodes where the tree ends, branches or bends (a node of degree 2 whose two edges point the same way lies inside an
  // arm), and for each such node the arms that meet there (joints: node → arm indices).
  function treeArms(cells, edges) {
    var n = cells.length, adj = [], i;
    for (i = 0; i < n; i++) adj.push([]);
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    function dir(a, b) { return [cells[b][0] - cells[a][0], cells[b][1] - cells[a][1], cells[b][2] - cells[a][2]]; }
    function same(u, v) { return u[0] === v[0] && u[1] === v[1] && u[2] === v[2]; }
    function inner(x) { return adj[x].length === 2 && same(dir(adj[x][0], x), dir(x, adj[x][1])); }
    var arms = [], joints = {}, seen = {};
    for (i = 0; i < n; i++) {
      if (inner(i)) continue;
      for (var k = 0; k < adj[i].length; k++) {
        var prev = i, cur = adj[i][k], via = [i, cur], d = dir(i, cur);
        while (inner(cur)) { var nx = adj[cur][0] === prev ? adj[cur][1] : adj[cur][0]; if (!same(dir(cur, nx), d)) break; prev = cur; cur = nx; via.push(cur); }
        var key = Math.min(i, cur) + ':' + Math.max(i, cur) + ':' + Math.min(via[1], via[via.length - 2]);
        if (seen[key]) continue;
        seen[key] = true;
        arms.push({ a: i, b: cur, n: via.length - 1, via: via });
        (joints[i] = joints[i] || []).push(arms.length - 1);
        (joints[cur] = joints[cur] || []).push(arms.length - 1);
      }
    }
    return { arms: arms, joints: joints, adj: adj };
  }
  // Edges of a cell set joined face to face (cubes) or at a given squared distance (balls).
  function edgesAt(cells, d2) {
    var out = [];
    for (var i = 0; i < cells.length; i++) {
      for (var j = i + 1; j < cells.length; j++) {
        var dx = cells[i][0] - cells[j][0], dy = cells[i][1] - cells[j][1], dz = cells[i][2] - cells[j][2];
        if (dx * dx + dy * dy + dz * dz === d2) out.push([i, j]);
      }
    }
    return out;
  }
  // true, or why a tree at rotation m is not readable: every arm keeps ≥ 50 % of its length on screen (ARM_MIN, measured
  // as armShares does) and at every joint each two arms that are not one straight line are ≥ 40° from parallel on screen
  // (BEND_COS): a bend or a junction seen edge-on hides which way the figure goes.
  function treeReadable(cells, m, radius, T, lim) {
    var armMin = lim ? lim.arm : ARM_MIN, bendCos = lim ? lim.cos : BEND_COS;
    var cen = centroid(cells), D = distance(radius), sc = [], i;
    for (i = 0; i < cells.length; i++) {
      var p = mulv(m, [cells[i][0] - cen[0], cells[i][1] - cen[1], cells[i][2] - cen[2]]), d = D - p[2];
      sc.push([p[0] / d, p[1] / d, d]);
    }
    for (i = 0; i < T.arms.length; i++) {
      var A = T.arms[i], pa = sc[A.a], pb = sc[A.b], ca = cells[A.a], cb = cells[A.b];
      var len3 = Math.sqrt((cb[0] - ca[0]) * (cb[0] - ca[0]) + (cb[1] - ca[1]) * (cb[1] - ca[1]) + (cb[2] - ca[2]) * (cb[2] - ca[2]));
      var dx = pb[0] - pa[0], dy = pb[1] - pa[1], dm = (pa[2] + pb[2]) / 2;
      var share = Math.sqrt(dx * dx + dy * dy) * dm / len3;
      if (share < armMin) return 'arm ' + i + ' is foreshortened to ' + Math.round(100 * share) + ' % of its length';
    }
    for (var node in T.joints) {
      if (!Object.prototype.hasOwnProperty.call(T.joints, node)) continue;
      var js = T.joints[node], x = +node, out = [], lc = lim && lim.cos2 && js.length === 2 ? lim.cos2 : bendCos;
      for (i = 0; i < js.length; i++) {
        var B = T.arms[js[i]], far = B.a === x ? B.via[1] : B.via[B.via.length - 2];
        var d3 = [cells[far][0] - cells[x][0], cells[far][1] - cells[x][1], cells[far][2] - cells[x][2]];
        out.push({ d3: d3, d2: [sc[far][0] - sc[x][0], sc[far][1] - sc[x][1]] });
      }
      for (var u = 0; u < out.length; u++) {
        for (var w = u + 1; w < out.length; w++) {
          var a3 = out[u].d3, b3 = out[w].d3;
          if (a3[0] === -b3[0] && a3[1] === -b3[1] && a3[2] === -b3[2]) continue; // one straight line through the joint
          var a2 = out[u].d2, b2 = out[w].d2, la = Math.sqrt(a2[0] * a2[0] + a2[1] * a2[1]), lb = Math.sqrt(b2[0] * b2[0] + b2[1] * b2[1]);
          if (!(la > 0 && lb > 0) || Math.abs(a2[0] * b2[0] + a2[1] * b2[1]) / (la * lb) > lc) return 'the arms at ' + x + ' are seen edge-on (they look parallel)';
        }
      }
    }
    return true;
  }

  var BR_CACHE = [];
  function branchTree(cells) {
    for (var q = 0; q < BR_CACHE.length; q++) if (BR_CACHE[q][0] === cells) return BR_CACHE[q][1];
    var T = treeArms(cells, edgesAt(cells, 1));
    BR_CACHE.unshift([cells, T]);
    if (BR_CACHE.length > 6) BR_CACHE.length = 6;
    return T;
  }
  // Structure rules of a branched block, from the cells alone: n distinct lattice cells joined face to face as a tree
  // (so no cube touches a non-neighbour face to face), one cube with three neighbours and the rest with at most two,
  // three ends, every arm 1 … (n − 1)/2 steps, one of the three ways out of the junction a straight branch of ≥ 2 cubes,
  // all three dimensions spanned.
  function checkBranch(cells, n) {
    if (!Array.isArray(cells) || cells.length !== n) return 'figure has ' + (cells && cells.length) + ' cubes, expected ' + n;
    var seen = {}, i;
    for (i = 0; i < n; i++) {
      var c = cells[i];
      if (!Array.isArray(c) || c.length !== 3 || !c.every(function (x) { return Number.isInteger(x) && Math.abs(x) < 60; })) return 'cube ' + i + ' is not an integer lattice cell';
      if (seen[code(c)]) return 'cube ' + i + ' repeats a cell';
      seen[code(c)] = true;
    }
    var E = edgesAt(cells, 1);
    if (E.length !== n - 1) return 'the cubes do not join as a tree (' + E.length + ' face contacts for ' + n + ' cubes)';
    var T = treeArms(cells, E), deg3 = [], ends = 0, reach = [0], seenN = { 0: true };
    for (i = 0; i < reach.length; i++) T.adj[reach[i]].forEach(function (y) { if (!seenN[y]) { seenN[y] = true; reach.push(y); } });
    if (reach.length !== n) return 'the cubes are not all joined';
    for (i = 0; i < n; i++) {
      var dg = T.adj[i].length;
      if (dg > 3) return 'cube ' + i + ' has ' + dg + ' neighbours';
      if (dg === 3) deg3.push(i);
      if (dg === 1) ends++;
    }
    if (deg3.length !== 1 || ends !== 3) return 'the figure needs one junction and three ends';
    var used = [0, 0, 0], hi = maxArm(n), straight = 0;
    for (i = 0; i < T.arms.length; i++) {
      var A = T.arms[i], ca = cells[A.a], cb = cells[A.b];
      if (A.n < 1 || A.n > hi) return 'arm ' + i + ' has ' + A.n + ' steps (1 … ' + hi + ')';
      used[ca[0] !== cb[0] ? 0 : ca[1] !== cb[1] ? 1 : 2] = 1;
      var ends2 = [A.a, A.b];
      if (ends2.indexOf(deg3[0]) >= 0 && T.adj[ends2[0] === deg3[0] ? A.b : A.a].length === 1 && A.n >= 2) straight++;
    }
    if (used[0] + used[1] + used[2] !== 3) return 'figure is flat (does not span three dimensions)';
    if (!straight) return 'no straight branch of two or more cubes from the junction';
    return true;
  }
  // Compositions of `steps` into k parts of 1 … hi.
  var COMPS_HI = {};
  function compositionsHi(steps, k, hi) {
    var key = steps + ':' + k + ':' + hi;
    if (COMPS_HI[key]) return COMPS_HI[key];
    var out = [];
    (function rec(prefix, left, parts) {
      if (parts === 1) { if (left >= 1 && left <= hi) out.push(prefix.concat([left])); return; }
      for (var a = 1; a <= hi && a <= left - (parts - 1); a++) rec(prefix.concat([a]), left - a, parts - 1);
    })([], steps, k);
    return (COMPS_HI[key] = out);
  }
  // A random branched block of n cubes: a trunk walk of two or three arms, then a straight branch of b ≥ 2 cubes from
  // one of its inner cubes, at right angles to the trunk there; null after 80 tries.
  function makeBranched(rng, n) {
    var hi = maxArm(n);
    for (var attempt = 0; attempt < 80; attempt++) {
      var b = rng.int(2, Math.max(2, Math.min(hi, n - 4))), m = n - b, k = m - 1 >= 3 && rng.chance(0.5) ? 3 : 2;
      var comps = compositionsHi(m - 1, k, hi);
      if (!comps.length) { STATS.shapeRule++; continue; }
      var lens = rng.pick(comps), dirs = [rng.int(0, 5)], j, d;
      for (j = 1; j < k; j++) {
        var prevAxis = dirs[j - 1] >> 1, choices = [];
        for (d = 0; d < 6; d++) if ((d >> 1) !== prevAxis) choices.push(d);
        dirs.push(rng.pick(choices));
      }
      var cells = [[0, 0, 0]], p = [0, 0, 0], armAt = [-1];
      for (j = 0; j < k; j++) {
        for (var s2 = 0; s2 < lens[j]; s2++) {
          p = [p[0] + DIRS[dirs[j]][0], p[1] + DIRS[dirs[j]][1], p[2] + DIRS[dirs[j]][2]];
          cells.push(p);
          armAt.push(s2 === lens[j] - 1 && j < k - 1 ? -2 : j); // -2: a bend cell
        }
      }
      var at = rng.int(1, m - 2), axesUsed = {};
      if (armAt[at] === -2) {
        var jb = 0, acc = 0;
        while (acc + lens[jb] < at) { acc += lens[jb]; jb++; }
        axesUsed[dirs[jb] >> 1] = 1; axesUsed[dirs[jb + 1] >> 1] = 1;
      } else axesUsed[dirs[armAt[at]] >> 1] = 1;
      var bdirs = [];
      for (d = 0; d < 6; d++) if (!axesUsed[d >> 1]) bdirs.push(d);
      var bd = DIRS[rng.pick(bdirs)], q = cells[at];
      for (var t = 1; t <= b; t++) cells.push([q[0] + t * bd[0], q[1] + t * bd[1], q[2] + t * bd[2]]);
      if (checkBranch(cells, n) !== true) { STATS.shapeRule++; continue; }
      var lat = lattice(cells);
      if (lat.canon === lat.mirror || lat.sym !== 1) { STATS.shapeSym++; continue; }
      return cells;
    }
    return null;
  }
  // true, or why a branched block at rotation m is not fully readable: its arms and joints (treeReadable), every cube
  // ≥ 12 px and ≥ 10 % of its own picture (as the cube figures'), and the three ends and the junction ≥ 30 % (they carry
  // the handedness, as a cube figure's ends do).
  function visBranched(cells, m, radius) {
    var T = branchTree(cells), ok = treeReadable(cells, m, radius, T);
    if (ok !== true) return ok;
    var r = raster(cells, m, radius, RASTER), n = cells.length, i;
    for (i = 0; i < n; i++) {
      if (r.counts[i] < MIN_PX || r.counts[i] < MIN_FRAC * r.solo[i]) return 'cube ' + i + ' is hidden (' + r.counts[i] + ' px)';
      if (T.adj[i].length !== 2 && r.counts[i] < END_FRAC * r.solo[i]) return 'an end or the junction is mostly hidden';
    }
    return true;
  }

  /* balls and sticks */
  var BALL_R = 0.27, STICK_R = 0.085, STICK_STEP = 0.06; // per stick length: ball radius, stick radius, sample spacing
  var BALL_FRAC = 0.5, BALL_KEY = 0.6, STICK_FRAC = 0.4;  // visible: each ball, ends and the junction (share of its own picture); each stick's free length
  var BALLS = [5, 6, 7, 8];                                 // balls per cubes level
  // Readability of sticks: a ball marks every joint, so a stick may lie a little more in depth than a cube arm, and two
  // sticks at a ball nearer one line on screen: each stick ≥ 40 % of its length, two sticks at a junction ≥ 20° from
  // parallel and the two sticks of a ball inside a chain ≥ 10° (cube arms: 50 % and 40°; at the tetrahedral angle the
  // cube limits refused nine poses in ten). A stick hidden behind another is caught by the visibility rule; shading,
  // the rim and depth cueing show which way a near-straight chain bends.
  var BALL_LIM = { arm: 0.4, cos: 0.9396926207859084, cos2: 0.984807753012208 };
  function ballLat(cubesLevel) { return cubesLevel >= 2 ? 'diamond' : 'cubic'; }
  var DIA = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]; // a diamond site's sticks; the other sites' are their negatives
  var BT_CACHE = [];
  function ballTree(cells, bond2) {
    for (var q = 0; q < BT_CACHE.length; q++) if (BT_CACHE[q][0] === cells) return BT_CACHE[q][1];
    var T = treeArms(cells, edgesAt(cells, bond2));
    BT_CACHE.unshift([cells, T]);
    if (BT_CACHE.length > 6) BT_CACHE.length = 6;
    return T;
  }
  function bondOf(item) { return item && item.bond2 === 3 ? 3 : 1; }
  // Structure rules of a ball-and-stick figure, from the points alone: n distinct integer points; the sticks are the
  // pairs exactly one stick apart (squared length bond2) and form a tree (no ball a stick's length from a ball it is not
  // joined to); at most three sticks at a ball and at least one ball with three; sticks along the axes (cubic: two
  // sticks at a ball at right angles or in one line) or along (±1, ±1, ±1) at the tetrahedral angle (diamond: every two
  // sticks at a ball have dot product −1); straight runs of at most (n − 1) / 2 sticks; all three dimensions spanned.
  function checkBalls(cells, n, bond2) {
    if (!Array.isArray(cells) || cells.length !== n) return 'figure has ' + (cells && cells.length) + ' balls, expected ' + n;
    if (bond2 !== 1 && bond2 !== 3) return 'unknown stick length';
    var seen = {}, i, j;
    for (i = 0; i < n; i++) {
      var c = cells[i];
      if (!Array.isArray(c) || c.length !== 3 || !c.every(function (x) { return Number.isInteger(x) && Math.abs(x) < 24; })) return 'ball ' + i + ' is not an integer point';
      if (seen[code(c)]) return 'ball ' + i + ' repeats a point';
      seen[code(c)] = true;
    }
    var E = edgesAt(cells, bond2);
    if (E.length !== n - 1) return 'the sticks do not form a tree (' + E.length + ' sticks for ' + n + ' balls)';
    var T = treeArms(cells, E), reach = [0], got = { 0: true }, three = 0;
    for (i = 0; i < reach.length; i++) T.adj[reach[i]].forEach(function (y) { if (!got[y]) { got[y] = true; reach.push(y); } });
    if (reach.length !== n) return 'the balls are not all joined';
    for (i = 0; i < n; i++) {
      var a = T.adj[i];
      if (a.length > 3) return 'ball ' + i + ' has ' + a.length + ' sticks';
      if (a.length === 3) three++;
      for (j = 0; j < a.length; j++) {
        var v = [cells[a[j]][0] - cells[i][0], cells[a[j]][1] - cells[i][1], cells[a[j]][2] - cells[i][2]];
        if (bond2 === 3 && (Math.abs(v[0]) !== 1 || Math.abs(v[1]) !== 1 || Math.abs(v[2]) !== 1)) return 'a stick is not along (±1, ±1, ±1)';
        for (var k = j + 1; k < a.length; k++) {
          var w = [cells[a[k]][0] - cells[i][0], cells[a[k]][1] - cells[i][1], cells[a[k]][2] - cells[i][2]], dot = v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
          if (bond2 === 3 ? dot !== -1 : dot !== 0 && dot !== -1) return 'the sticks at ball ' + i + ' do not meet at the lattice\'s angle';
        }
      }
    }
    if (!three) return 'no ball where three sticks meet';
    var hi = maxArm(n);
    for (i = 0; i < T.arms.length; i++) if (T.arms[i].n > hi) return 'a straight run of ' + T.arms[i].n + ' sticks is longer than half the figure';
    // not flat: some four balls are not in one plane
    var flat = true, p0 = cells[0];
    for (i = 1; i < n && flat; i++) for (j = i + 1; j < n && flat; j++) for (var l = j + 1; l < n && flat; l++) {
      var u1 = [cells[i][0] - p0[0], cells[i][1] - p0[1], cells[i][2] - p0[2]], u2 = [cells[j][0] - p0[0], cells[j][1] - p0[1], cells[j][2] - p0[2]], u3 = [cells[l][0] - p0[0], cells[l][1] - p0[1], cells[l][2] - p0[2]];
      if (det([u1[0], u1[1], u1[2], u2[0], u2[1], u2[2], u3[0], u3[1], u3[2]]) !== 0) flat = false;
    }
    if (flat) return 'figure is flat (all balls in one plane)';
    return true;
  }
  // The base pose of a figure at the tetrahedral angle: the body diagonal (1, 1, 1) stood upright (onto +y: about
  // (−1, 0, 1)/√2 by acos(1/√3), its sine and cosine from square roots only, bit-identical everywhere), then leant 20°
  // about the scene's x axis. Upright, a stick would lie along every vertical turn's axis (the lattice's three-fold
  // axis), and in 16 % of 8-ball figures' same-or-mirror items at 20° a role-blind turn was found; leant, 67 %.
  var DIA_UP = (function () {
    var c = 1 / Math.sqrt(3), sn = Math.sqrt(2 / 3), k = 1 - c, x = -Math.SQRT1_2, y = 0, z = Math.SQRT1_2;
    return mul(rotAxis([1, 0, 0], 20), [c + k * x * x, k * x * y - sn * z, k * x * z + sn * y,
      k * x * y + sn * z, c + k * y * y, k * y * z - sn * x,
      k * x * z - sn * y, k * y * z + sn * x, c + k * z * z]);
  })();
  // A random ball-and-stick tree of n balls on the lattice: balls added one at a time by a stick from a ball with fewer
  // than three, never onto a point a stick's length from another ball; null after 120 tries.
  function makeBalls(rng, n, lat) {
    var bond2 = lat === 'diamond' ? 3 : 1;
    for (var attempt = 0; attempt < 120; attempt++) {
      var cells = [[0, 0, 0]], side = [0], deg = [0], occ = {}, ok = true;
      occ[code(cells[0])] = true;
      for (var b = 1; b < n && ok; b++) {
        var opts = [];
        for (var i = 0; i < cells.length; i++) {
          if (deg[i] >= 3) continue;
          var dirs = lat === 'diamond' ? DIA.map(function (d) { return side[i] ? [-d[0], -d[1], -d[2]] : d; }) : DIRS;
          for (var k = 0; k < dirs.length; k++) {
            var q = [cells[i][0] + dirs[k][0], cells[i][1] + dirs[k][1], cells[i][2] + dirs[k][2]];
            if (occ[code(q)] || Math.abs(q[0]) > 9 || Math.abs(q[1]) > 9 || Math.abs(q[2]) > 9) continue;
            var clash = false;
            for (var j = 0; j < cells.length && !clash; j++) {
              if (j === i) continue;
              var dx = q[0] - cells[j][0], dy = q[1] - cells[j][1], dz = q[2] - cells[j][2];
              if (dx * dx + dy * dy + dz * dz <= bond2) clash = true;
            }
            if (!clash) opts.push([i, q]);
          }
        }
        if (!opts.length) { ok = false; break; }
        var pk = rng.pick(opts);
        cells.push(pk[1]); side.push(1 - side[pk[0]]); deg.push(1); deg[pk[0]]++;
        occ[code(pk[1])] = true;
      }
      if (!ok || checkBalls(cells, n, bond2) !== true) { STATS.shapeRule++; continue; }
      var lt = lattice(cells);
      if (lt.canon === lt.mirror || lt.sym !== 1) { STATS.shapeSym++; continue; }
      return cells;
    }
    return null;
  }
  // The spheres of a ball-and-stick figure (figure coordinates): a ball of BALL_R sticks at each point (groups 0 … n − 1),
  // then each stick as spheres of STICK_R every STICK_STEP along it between the balls' surfaces (groups n …).
  var BS_CACHE = [];
  function ballSpheres(cells, bond2) {
    for (var q = 0; q < BS_CACHE.length; q++) if (BS_CACHE[q][0] === cells) return BS_CACHE[q][1];
    var L = Math.sqrt(bond2), rb = BALL_R * L, rs = STICK_R * L, out = [], E = edgesAt(cells, bond2), n = cells.length, i;
    for (i = 0; i < n; i++) out.push({ p: cells[i], r: rb, g: i });
    for (i = 0; i < E.length; i++) {
      var a = cells[E[i][0]], b = cells[E[i][1]], steps = Math.ceil(1 / STICK_STEP);
      for (var k = 0; k <= steps; k++) {
        var t = k / steps;
        if (t * L < rb * 0.8 || (1 - t) * L < rb * 0.8) continue; // inside a ball
        out.push({ p: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])], r: rs, g: n + i, stick: true });
      }
    }
    BS_CACHE.unshift([cells, out]);
    if (BS_CACHE.length > 6) BS_CACHE.length = 6;
    return out;
  }
  // true, or why the figure at rotation m is not fully readable: its sticks and joints (treeReadable: no stick end-on, no
  // two sticks at a ball in one line on screen unless they are in space), every ball ≥ MIN_PX and ≥ half of its own
  // picture, ends and junctions ≥ 60 %, and ≥ 40 % of each stick's free length in view (only that stick counts as its own).
  function visBalls(cells, m, radius, item) {
    var bond2 = item && item.bond2 ? item.bond2 : edgesAt(cells, 1).length ? 1 : 3, T = ballTree(cells, bond2);
    var ok = treeReadable(cells, m, radius, T, BALL_LIM);
    if (ok !== true) return ok;
    var n = cells.length, sph = ballSpheres(cells, bond2), r = rasterSpheres(sph, 2 * n - 1, centroid(cells), m, radius, RASTER, { solo: true, adj: function () { return false; } }), i;
    for (i = 0; i < n; i++) {
      var need = T.adj[i].length !== 2 ? BALL_KEY : BALL_FRAC;
      if (r.counts[i] < MIN_PX || r.counts[i] < need * r.solo[i]) return 'ball ' + i + ' is hidden (' + r.counts[i] + ' of ' + r.solo[i] + ' px)';
    }
    for (i = n; i < 2 * n - 1; i++) if (r.vis[i] < STICK_FRAC * r.tot[i]) return 'stick ' + (i - n) + ' is hidden (' + r.vis[i] + ' of ' + r.tot[i] + ')';
    return true;
  }

  var KIND_IMPL = {
    // Rotate version 2: the cube figure itself, through the kinds' builder (its items carry no `kind`)
    cube: {
      make: function (rng, p) { var c = makeShape(rng, CUBES[p.cubes]); return c ? { cells: c } : null; },
      check: function (cells, item) { return checkShape(cells, CUBES[item.params.cubes]); },
      radius: function (cells) { return radiusOf(cells); },
      similar: function () { return SIMILAR; },
      spheres: function (cells) { return cells.map(function (c, i) { return { p: c, r: 0.8660254037844386, g: i }; }); },
      groups: function (cells) { return cells.length; },
      readable: armsReadable,
      visible: function (cells, m, radius) { return visibility(cells, m, radius, raster(cells, m, radius, RASTER)); },
      features: function (item, s, m) { return features(item.shapes[s], m, item.radius); },
      outline: function (item, s, q) { return outline(item.shapes[s], q, item.radius); },
      pool: 6, // version 2: about a fifth of the turns pass the role-blind rules, so a pick item draws from a larger pool
      budget: [[96, 8], [96, 8]], // [candidates, poses] same or mirror, pick: picture-plane turns cannot be tilted, so more poses
    },
    tubes: {
      make: function (rng, p) { var c = makeShape(rng, CUBES[p.cubes]); return c ? { cells: c } : null; },
      check: function (cells, item) { return checkShape(cells, CUBES[item.params.cubes]); },
      radius: function (cells) { return span(cells) + TUBE_EXT + TUBE_R; },
      similar: function () { return SIMILAR; },
      spheres: function (cells) { return tubeSpheres(cells); },
      groups: function (cells) { return cells.length; },
      readable: armsReadable,
      visible: visTube,
      pool: 6, budget: [[96, 8], [96, 8]], // version 2: the role-blind rules pass about a fifth of the turns
    },
    branched: {
      make: function (rng, p) { var c = makeBranched(rng, CUBES[p.cubes]); return c ? { cells: c } : null; },
      check: function (cells, item) { return checkBranch(cells, CUBES[item.params.cubes]); },
      radius: function (cells) { return radiusOf(cells); },
      similar: function () { return SIMILAR; },
      // the cube raster draws a branched block; spheres (featuresK, outlineOf) stand in for its cubes: a sphere of the
      // cube's half-diagonal at each centre covers the cube
      spheres: function (cells) { return cells.map(function (c, i) { return { p: c, r: 0.8660254037844386, g: i }; }); },
      groups: function (cells) { return cells.length; },
      readable: function (cells, m, radius) { return treeReadable(cells, m, radius, branchTree(cells)); },
      visible: visBranched,
      features: function (item, s, m) { return features(item.shapes[s], m, item.radius); },
      outline: function (item, s, q) { return outline(item.shapes[s], q, item.radius); },
      pool: 6, budget: [[96, 8], [96, 8]],
    },
    balls: {
      make: function (rng, p) {
        var lat = ballLat(p.cubes), c = makeBalls(rng, BALLS[p.cubes], lat);
        return c ? { cells: c, bond2: lat === 'diamond' ? 3 : 1, extra: { lat: lat, bond2: lat === 'diamond' ? 3 : 1 } } : null;
      },
      check: function (cells, item) {
        var lat = ballLat(item.params.cubes), b2 = lat === 'diamond' ? 3 : 1;
        if (item.lat !== lat || item.bond2 !== b2) return 'the lattice does not match the level';
        return checkBalls(cells, BALLS[item.params.cubes], b2);
      },
      radius: function (cells, fig) { return span(cells) + BALL_R * Math.sqrt(bondOf(fig)); },
      similar: function (fig) { return SIMILAR * Math.sqrt(bondOf(fig)); },
      spheres: function (cells, item) { return ballSpheres(cells, bondOf(item)); },
      groups: function (cells) { return 2 * cells.length - 1; },
      readable: function (cells, m, radius, item) { return treeReadable(cells, m, radius, ballTree(cells, item && item.bond2 ? item.bond2 : edgesAt(cells, 1).length ? 1 : 3), BALL_LIM); },
      visible: visBalls,
      base: function (cells) { return edgesAt(cells, 1).length ? null : DIA_UP; },
      pool: 6, candMax: 16, // six times the candidate turns (a pose where every stick reads is rarer); fewer candidates (cost)
      // [candidates, poses] for the same-or-mirror form and the pick form: at small turns a compact figure of 7 or 8
      // balls rarely has a pose whose turned copy and mirror differ equally from the reference (role-blind rule)
      budget: [[288, 24], [96, 8]],
      turns: 20, // candidate turns per pose in the same-or-mirror form (cube figures: 40)
      early: true,
      lazy: true, // the reference pose's visibility (the costly raster) only once its turns fit
      signed: true,
    },
  };

  // Cheap picture features of a kind figure (the shortcut solvers' inputs): silhouette area, clearly visible parts (≥
  // half of their own picture), bounding-box aspect ratio; the kind's raster.
  function featuresK(item, s, m) {
    var K = KIND_IMPL[item.kind], cells = item.shapes[s];
    if (K.features) return K.features(item, s, m); // branched blocks: the cube raster's own features
    var r = rasterSpheres(K.spheres(cells, item), K.groups(cells, item), centroid(cells), m, item.radius, RASTER, { solo: true }), vis = 0;
    for (var i = 0; i < r.counts.length; i++) if (r.counts[i] >= 0.5 * r.solo[i]) vis++;
    var b = r.bbox;
    return { area: r.area, visible: vis, aspect: b ? (b[2] - b[0] + 1) / (b[3] - b[1] + 1) : 1 };
  }

  // A kind figure's outline at rotation q, as lib.outline's (units of the model camera's half field of view): the box
  // around its spheres.
  function outlineOf(item, s, q) {
    var K0 = KIND_IMPL[item.kind];
    if (K0.outline) return K0.outline(item, s, q); // branched blocks: lib.outline, every cube corner
    var K = K0, cells = item.shapes[s], sph = K.spheres(cells, item), m = fromQuat(q), D = distance(item.radius);
    var cen = centroid(cells), b = [Infinity, Infinity, -Infinity, -Infinity];
    for (var i = 0; i < sph.length; i++) {
      var x0 = sph[i].p[0] - cen[0], y0 = sph[i].p[1] - cen[1], z0 = sph[i].p[2] - cen[2];
      var x = m[0] * x0 + m[1] * y0 + m[2] * z0, y = m[3] * x0 + m[4] * y0 + m[5] * z0, z = m[6] * x0 + m[7] * y0 + m[8] * z0;
      var t = (D - z) * TAN_HALF, u = x / t, v = y / t, e = sph[i].r / t;
      if (u - e < b[0]) b[0] = u - e; if (v - e < b[1]) b[1] = v - e; if (u + e > b[2]) b[2] = u + e; if (v + e > b[3]) b[3] = v + e;
    }
    return b;
  }

  // Reference poses of a kind figure: refPoses' candidates, the kind's own rules; a kind may stand its figure on a
  // base rotation first (K.base(cells): balls and sticks at the tetrahedral angle stand on a stick, so that no stick
  // points along a body diagonal at the camera, as the cube poses would aim it).
  // els (version 2): other camera heights for the reference (horizontal-axis pick items: EL_LOW)
  var EL_LOW = [[0, 1], trig(10), trig(-10)];
  function refPosesK(rng, cells, radius, tries, K, lazy) {
    var order = rng.shuffle(range(0, 24 * 12 - 1)), i = 0, B = K.base ? K.base(cells) : null, E3 = ELS;
    tries = Math.min(tries, order.length);
    return function next() {
      while (i < tries) {
        var k = order[i++], L = B ? mul(B, ROT24[k % 24]) : ROT24[k % 24], v = (k / 24) | 0;
        var m = mul(rx(E3[v % 3]), mul(ry(AZS[(v / 3) | 0]), L));
        if (K.readable(cells, m, radius) !== true) continue;
        if (K.lazy || lazy) return { M: m, r: project(cells, m, radius), el: E3[v % 3], lazy: true }; // visibility checked once a turn fits
        if (K.visible(cells, m, radius) === true) return { M: m, r: project(cells, m, radius), el: E3[v % 3] };
      }
      return null;
    };
  }

  // How far a turn's picture moved, for kind items: the turned copy's picture and its left–right flip (the mirror
  // option the same turn would give) both at least `sim` from the reference's and within PIC_BAL of each other, so
  // neither "looks like the reference" nor "moved less than the others" tells copies from mirrors, whatever role the
  // turn is given (EL's role-blind rule for elite picks, here on every kind item, the same-or-mirror form too: on cube
  // items "most like the reference in 2D" finds copies in about half of the 20–40° pick items and 63–81 % of the
  // same-or-mirror ones). true or false.
  var KIND_BAL = 0.3, KIND_BAL_SD = 0.15;
  // (sim and bal in the figure's units: a kind's SIMILAR, and the tolerance scaled with it: balls at the tetrahedral angle
  // have sticks √3 long)
  function blindTurn(refPic, pr, sim, bal) {
    var dc = picDistance(refPic, pr), df = picDistance(refPic, flipped(pr));
    return dc >= sim && df >= sim && Math.abs(dc - df) <= (bal || KIND_BAL);
  }

  /* Rotate version 2: role-blind options for every form (cube figures, kinds, elite levels).
     A candidate turn passes the form's readability and, for either role, the picture rules against the reference R:
     the turned copy's picture P and its left-right flip F both at least `sim` from R (picDistance), and P and F about
     equally far from R by both metrics (picDistance within BAL_H, picMean within BAL_M; same-or-mirror items tighter).
     Then nc copies and nOpt - nc mirrors are chosen so that (1) each option's shown picture lies nearer R than its
     alternative (picMean) exactly when the seed's side for its slot says so (p.sides: coins drawn apart from the roles,
     so "nearer the reference" and "nearer than its own mirror" tell nothing), (2) every two shown pictures are at least
     `sim` apart, and (3) with o.pairs, the most and the least alike pairs give no role away: under both metrics the
     closest cross-role pair is within BAL_PAIR of the closest same-role pair, and the farthest cross-role pair within
     BAL_PAIR of the farthest same-role pair (a rule that does not change when copies and mirrors trade places).
     o: { cells, radius, Q0, ref, turns: [{ u, deg }] or next(i) (the i-th turn, null at the end), stopAt (give up when
          the first stopAt turns gave no candidate), readable(M), visible(M), mirror(M), sim, unit, nOpt, nc, sides,
          pairs }. Returns [{ s, M, deg, ax, r }] (copies first) or null. */
  var BAL_H = 0.3, BAL_H_SD = 0.15, BAL_M = 0.15, BAL_M_SD = 0.08, BAL_PAIR_H = 0.1, BAL_PAIR_M = 0.05, CAND_MAX = 28, STEP_MAX = 1500;
  var TUNE = {}; // diagnostics only (never set by the app): tests and probes may switch a rule off to measure it
  function sameRolePairs(roles, D) { // [min same, max same, min cross, max cross] of a pair-distance matrix
    var ms = Infinity, xs = -Infinity, mc = Infinity, xc = -Infinity;
    for (var a = 0; a < roles.length; a++) for (var b = a + 1; b < roles.length; b++) {
      var d = D[a][b];
      if (roles[a] === roles[b]) { if (d < ms) ms = d; if (d > xs) xs = d; } else { if (d < mc) mc = d; if (d > xc) xc = d; }
    }
    return [ms, xs, mc, xc];
  }
  function pairsBlind(roles, pics, unit) {
    var mets = [[picDistance, BAL_PAIR_H], [picMean, BAL_PAIR_M]];
    for (var k = 0; k < mets.length; k++) {
      var D = pics.map(function (x) { return pics.map(function (y) { return x === y ? 0 : mets[k][0](x, y); }); });
      var r = sameRolePairs(roles, D), tol = mets[k][1] * unit;
      if (r[0] === Infinity || r[2] === Infinity) continue; // no same-role or no cross pair
      if (r[2] > r[0] + tol || r[3] < r[1] - tol) return false;
    }
    return true;
  }
  function blindOptions(o) {
    var cands = [], i, u = o.unit || 1, one = o.nOpt === 1;
    var bh = (one ? BAL_H_SD : BAL_H) * u * (o.relax || 1), bm = (one ? BAL_M_SD : BAL_M) * u * (o.relax || 1);
    for (i = 0; cands.length < (o.candMax || CAND_MAX); i++) {
      if (o.stopAt && i === o.stopAt && !cands.length) break; // a barren pose
      var tr = o.next ? o.next(i) : o.turns[i];
      if (!tr) break;
      var M = mul(rotAxis(tr.u, tr.deg), o.Q0);
      if (o.readable(M) !== true) continue;
      var P = project(o.cells, M, o.radius), F = flipped(P);
      var hp = picDistance(o.ref, P), hf = picDistance(o.ref, F);
      if (hp < o.sim || hf < o.sim || Math.abs(hp - hf) > bh) { STATS.similar++; continue; }
      var mp = picMean(o.ref, P), mf = picMean(o.ref, F);
      if (Math.abs(mp - mf) > bm || (hp < hf) !== (mp < mf)) { STATS.similar++; continue; } // both metrics agree which is nearer
      cands.push({ M: M, deg: tr.deg, ax: tr.u, dir: tr.dir || 0, P: P, F: F, near: mp < mf, vis: 0 });
      // one shown figure (same or mirror): the first candidate that fits its slot and is visible will do
      if (one) { var c1 = cands[cands.length - 1]; if ((!o.sides || ((o.nc ? c1.near : !c1.near) === !!o.sides[0])) && o.visible(c1.M) === true) { c1.vis = 1; break; } }
    }
    var chosen = [], used = [], steps = 0, roles = [];
    o.found = cands.length; // (the caller may give up a barren figure)
    for (i = 0; i < o.nOpt; i++) roles.push(i < o.nc ? 0 : 1);
    function fits(c, j) { return !o.sides || (roles[j] === 0 ? c.near : !c.near) === !!o.sides[j]; }
    function visible(c) { if (!c.vis) c.vis = o.visible(c.M) === true ? 1 : -1; return c.vis > 0; }
    // the search meets the same pairs of pictures many times: each distance is worked out once (picture 2a is candidate
    // a's copy, 2a + 1 its flip)
    var NP = 2 * cands.length, memo = [new Float64Array(NP * NP).fill(-1), new Float64Array(NP * NP).fill(-1)];
    function picOf(x) { return x & 1 ? cands[x >> 1].F : cands[x >> 1].P; }
    function dist(k, x, y) {
      var key = x < y ? x * NP + y : y * NP + x, v = memo[k][key];
      if (v < 0) v = memo[k][key] = (k ? picMean : picDistance)(picOf(x), picOf(y));
      return v;
    }
    function pairsOk() { // pairsBlind on the chosen pictures, from the memo
      for (var k = 0; k < 2; k++) {
        var D = chosen.map(function (x) { return chosen.map(function (y) { return x === y ? 0 : dist(k, x.id, y.id); }); });
        var r = sameRolePairs(roles, D), tol = (k ? BAL_PAIR_M : BAL_PAIR_H) * u;
        if (r[0] === Infinity || r[2] === Infinity) continue;
        if (r[2] > r[0] + tol || r[3] < r[1] - tol) return false;
      }
      return true;
    }
    function dfs(j) {
      if (j === o.nOpt) {
        if (o.pairs && !pairsOk()) return false;
        return chosen.every(function (x) { return visible(x.c); });
      }
      for (var a = 0; a < cands.length; a++) {
        if (used[a] || !fits(cands[a], j)) continue;
        if (++steps > STEP_MAX) return false;
        var id = 2 * a + roles[j], pic = roles[j] === 0 ? cands[a].P : cands[a].F, ok = true;
        for (var b = 0; b < j && ok; b++) {
          if (dist(0, chosen[b].id, id) < o.sim) ok = false;
          // o.opposite (a fixed axis, 60–140°): two options of one role turn opposite ways, so neither pair is one turn apart
          else if (o.opposite && roles[b] === roles[j] && chosen[b].c.dir === cands[a].dir) ok = false;
          // o.spread (where both ways do not read): two options of one role turn at least o.spread degrees apart
          else if (o.spread && roles[b] === roles[j] && Math.abs(chosen[b].c.deg - cands[a].deg) < o.spread) ok = false;
        }
        if (!ok) continue;
        used[a] = true;
        chosen[j] = { c: cands[a], r: pic, id: id };
        if (dfs(j + 1)) return true;
        used[a] = false;
      }
      return false;
    }
    // the turn spread rules are preferences, and so is the pair rule unless o.pairsHard: without a set that keeps them
    // all, the spread rules go first, then the pair rule (STATS counts how often)
    var stages = o.pairsHard ? [['spread', 'opposite']] : [['spread', 'opposite'], ['pairs']], k = 0;
    while (!dfs(0)) {
      while (k < stages.length && !stages[k].some(function (f) { return o[f]; })) k++;
      if (k >= stages.length) return null;
      stages[k].forEach(function (f) { o[f] = false; });
      STATS[k ? 'pairsDropped' : 'spreadDropped'] = (STATS[k ? 'pairsDropped' : 'spreadDropped'] || 0) + 1;
      k++; used = []; chosen = []; steps = 0;
    }
    return chosen.map(function (x, j) {
      return { s: roles[j], M: roles[j] === 0 ? x.c.M : o.mirror(x.c.M), deg: x.c.deg, ax: x.c.ax, r: x.r };
    });
  }

  // The validator's side of blindOptions, from the item alone: each shown turn's copy and flip pictures apart from the
  // reference and about equally far from it by both metrics; with pairs, the pair rule on the shown pictures.
  function blindCheck(refPic, figs, cells, Mref, radius, sim, pairs, relax) {
    var u = sim / SIMILAR, one = figs.length === 1, rl = relax || 1, bh = (one ? BAL_H_SD : BAL_H) * u * rl + 1e-9, bm = (one ? BAL_M_SD : BAL_M) * u * rl + 1e-9, pics = [];
    for (var i = 0; i < figs.length; i++) {
      var P = project(cells, mul(rotAxis(figs[i].ax, figs[i].deg), Mref), radius), F = flipped(P);
      var hp = picDistance(refPic, P), hf = picDistance(refPic, F);
      if (hp < sim - 1e-9 || hf < sim - 1e-9) return 'figure ' + i + ': its turned copy or mirror would look like the reference';
      if (Math.abs(hp - hf) > bh || Math.abs(picMean(refPic, P) - picMean(refPic, F)) > bm) return 'figure ' + i + ': its copy and its mirror would not sit about equally far from the reference';
      pics.push(figs[i].s === 0 ? P : F);
    }
    if (pairs && !pairsBlind(figs.map(function (f) { return f.s; }), pics, u * (1 + 1e-9))) return 'the most or least alike pair of options gives the roles away';
    return true;
  }

  // Candidate turns for a kind's pick item: turnPool's magnitudes and axes, with more of them (28 oblique axes; two
  // tilted copies of each vertical or horizontal turn), since the role-blind rule (blindTurn) refuses many turns.
  function turnPoolK(rng, A, axisName, el, mult) {
    var x = mult || 1;
    var mags = [A - 20, A - 10, A, A + 10, A + 20].filter(inRange), first = [], rest = [], i;
    if (A === 20) mags.push(50, 60);
    if (A === 180) mags.unshift(140, 150);
    var others = mags.filter(function (m) { return m !== A; });
    if (axisName === 'oblique') {
      for (i = 0; i < 28 * x; i++) (i < 2 ? first : rest).push({ deg: i < 2 ? A : rng.pick(others), u: axisVec(rng, 'oblique') });
    } else {
      var u = axisVec(rng, axisName, el), tilt = axisName !== 'picture';
      mags.forEach(function (m) {
        (m === 180 ? [1] : [1, -1]).forEach(function (sg) {
          var us = [sg * u[0], sg * u[1], sg * u[2]];
          (m === A ? first : rest).push({ deg: m, u: us, dir: sg });
          if (tilt) for (var w = 0; w < 2 * x; w++) rest.push({ deg: m, u: wobble(rng, us), dir: sg });
        });
      });
    }
    return rng.shuffle(first).concat(rng.shuffle(rest));
  }

  // A kind's mirror option: the reflected figure (bestReflection: P, an improper signed permutation, with a shift) at the
  // rotation that shows the left–right flip of the copy at M. P's inverse is its transpose; on the cubic lattice the
  // best reflection is always a plane reflection (its own inverse, as mirrorOf assumes), on the tetrahedral lattice
  // about one figure in 80 is best matched by a rotoreflection.
  function mirrorK(M, refl) { return mul(mul(S_FLIP, M), transpose(refl.P)); }
  // The validator's bounds on a turn axis (camera space), checked before a turn is tried: a vertical axis wobbled at the
  // highest elevation can lean past them.
  function axisFits(u, axisName) {
    var a0 = Math.abs(u[0]), a1 = Math.abs(u[1]), a2 = Math.abs(u[2]);
    return axisName === 'vertical' ? a0 <= 0.18 && a1 >= 0.72 && a2 >= 0.24 : axisName === 'horizontal' ? a0 >= 0.98
      : axisName === 'picture' ? a2 >= 1 - 1e-9 : a0 >= 0.3 && a1 >= 0.3 && a2 >= 0.3;
  }

  // blindOptions' arguments for a non-elite item (cube figures and kinds); pairsHard: where the pair rule binds
  function pairsHard(p, A) { return AXES[p.axis] === 'vertical' || (AXES[p.axis] === 'oblique' && A <= 60); }
  function optionsFor(K, cells, radius, Q0, ref, turns, refl, sim, nOpt, nc, p, A) {
    var pre = K.readable === armsReadable ? armsPre(cells) : undefined; // cube figures and tubes: arms worked out once
    return {
      cells: cells, radius: radius, Q0: Q0, ref: ref, turns: turns, sim: sim, unit: sim / SIMILAR, nOpt: nOpt, nc: nc,
      relax: A <= 40 ? 2 : 1, // 20° and 40° (scoped cells): a turned copy nearly overlaps the reference, twice the tolerances
      candMax: K.candMax || 0,
      sides: TUNE.sides === false ? null : p.sides,
      // the pair rule: a rule on the vertical axis at every angle and on oblique axes at 20–60° (without it the most
      // alike pair of options is the copies in 25–39 % of those items: measured), a preference from 60° on about the
      // picture axis (its ten candidate turns a pose rarely allow it, and the reading stays near chance there)
      pairs: TUNE.pairs === false ? false : nOpt > 1 && (pairsHard(p, A) || (A >= 60 && AXES[p.axis] !== 'oblique')),
      pairsHard: TUNE.pairs === false ? false : nOpt > 1 && pairsHard(p, A),
      // both turn directions read on the vertical and the picture axis; about the horizontal axis one of them tips the
      // camera's view end-on at 60–140° (measured: 28 of 3,747 readable turns at 60° turned the other way)
      opposite: TUNE.opposite === false ? false : nOpt > 1 && A >= 60 && A <= 140 && (AXES[p.axis] === 'vertical' || AXES[p.axis] === 'picture'),
      spread: TUNE.spread !== undefined ? TUNE.spread : nOpt > 1 && A >= 160 && AXES[p.axis] !== 'oblique' ? 30 : 0,
      readable: function (M) { return K.readable(cells, M, radius, pre); },
      visible: function (M) { return K.visible(cells, M, radius); },
      mirror: function (M) { return mirrorK(M, refl); },
    };
  }
  // Version 2 (DECISIONS 18 Dec, lead, on RK's Rotate 2 finding): cells where the pick form is not dealt, for the cube
  // figure and the kinds: the horizontal axis at every angle and the vertical axis at 160° and 180°. There every turn of
  // a pick item lies about one axis in one direction (about the horizontal axis the other direction tips the view end-on;
  // at 160–180° both directions are one turn), so its two copies look alike and so do its two mirrors, and "the most
  // alike pair" finds the copies in 33–46 % of items (bound 26.7 %). Those cells deal the same-or-mirror form.
  // Also never dealt (DECISIONS 18 Dec, lead, on RK's Rotate 2 report): branched blocks' same-or-mirror form at 20° about
  // the horizontal axis, where about one branched figure in 45 allows a role-blind item (the rest fell back). The
  // definition's excludes (js/ex/registry.js): no item choice, Free play grid, Daily, Climb or challenge code offers
  // these cells; the generator still makes a valid item for them when asked directly.
  function excluded(p) {
    if (!p || p.elite) return false;
    if (p.variant === 'branched') return ANGLES[p.angle] === 20 && AXES[p.axis] === 'horizontal';
    if (!isPickV(p.variant)) return false;
    return AXES[p.axis] === 'horizontal' || (AXES[p.axis] === 'vertical' && ANGLES[p.angle] >= 160);
  }
  function kindVariant(v) { return KIND_OF[v] || (VARIANTS.indexOf(v) >= 0 ? { kind: 'cube', base: v } : null); }
  // One attempt at a kind item (build's steps with the kind's figure and rules); null when a rule fails. The kind's
  // own random stream, so a kind item is never its cube twin redrawn.
  function buildK(rng0, p) {
    var V = kindVariant(p.variant), K = KIND_IMPL[V.kind], pick = V.base === 'pick', rng = rng0.fork('kind:' + V.kind);
    var A = ANGLES[p.angle], axisName = AXES[p.axis];
    var fig = K.make(rng, p);
    if (!fig) { STATS.noShape++; return null; }
    var cells = fig.cells, radius = K.radius(cells, fig), sim = K.similar(fig);
    var bud = K.budget ? K.budget[pick ? 1 : 0] : pick ? [48, 4] : [96, 8]; // reference-pose candidates, poses tried
    // a pick item about the picture axis has ten candidate turns a pose (no tilted copies), and one in a cell where the
    // pick form is not dealt (excluded, below) few that fit: three times the poses
    var more = pick && (axisName === 'picture' || excluded(p)) ? 3 : 1, nT = K.turns || 80;
    // a same-or-mirror item at 20° or 40°: its copy and its flip must both sit apart from the reference and about
    // equally far from it, which few poses allow (the reference must look nearly mirror-symmetric): four times the
    // poses, 20 candidate turns each
    if (!pick && A <= 40) { more = 4; nT = 20; }
    // (there most poses find no turn that fits, so the reference's visibility, the costly raster, waits until one does)
    var nextPose = refPosesK(rng, cells, radius, bud[0] * more, K, !pick && A <= 40), refl = null, pose = null, figs = null, key, i, t, Q0;
    for (var pi = 0; pi < bud[1] * more && !figs; pi++) { // a same-or-mirror item has one turn to fit: more poses
      pose = nextPose();
      if (!pose) { if (!pi) { STATS.noPose++; return null; } break; }
      if (!refl) refl = bestReflection(cells);
      Q0 = pose.M;
      if (pick) {
        var pool = turnPoolK(rng, A, axisName, pose.el, K.pool || 1).filter(function (x) { return axisFits(x.u, axisName); });
        var chosen = blindOptions(optionsFor(K, cells, radius, Q0, pose.r, pool, refl, sim, 4, 2, p, A));
        if (!chosen || (pose.lazy && K.visible(cells, Q0, radius) !== true)) continue;
        figs = rng.shuffle(chosen);
        key = [];
        for (i = 0; i < 4; i++) if (figs[i].s === 0) key.push(i);
      } else {
        var same = typeof p.same === 'boolean' ? p.same : rng.chance(0.5), turns = [];
        for (t = 0; t < nT; t++) {
          var u = axisVec(rng, axisName, pose.el), sg = rng.chance(0.5) ? 1 : -1;
          u = [sg * u[0], sg * u[1], sg * u[2]];
          if (t >= 2 && axisName !== 'picture' && axisName !== 'oblique') u = wobble(rng, u);
          if (axisFits(u, axisName)) turns.push({ u: u, deg: A });
        }
        var one = blindOptions(optionsFor(K, cells, radius, Q0, pose.r, turns, refl, sim, 1, same ? 1 : 0, p, A));
        if (!one || (pose.lazy && K.visible(cells, Q0, radius) !== true)) continue;
        figs = one;
        key = same;
      }
    }
    if (!figs) { STATS.noTurns++; return null; }
    Q0 = pose.M;
    var shown = [{ s: 0, M: Q0, r: pose.r }].concat(figs);
    for (i = 0; i < shown.length; i++) {
      for (t = i + 1; t < shown.length; t++) {
        if (i === 0 && shown[t].s === 0) continue;
        if (picDistance(shown[i].r, shown[t].r) < sim) { STATS.similarLate++; return null; }
      }
    }
    var item = {
      ex: 'rotate', v: 2, seed: 0, params: { angle: p.angle, axis: p.axis, cubes: p.cubes, variant: p.variant },
      variant: p.variant, kind: V.kind === 'cube' ? undefined : V.kind, answer: pick ? 'multi' : 'yesno', nOptions: pick ? 4 : 2,
      angle: A, axis: axisName, n: cells.length, radius: radius, shapes: [cells, refl.cells], diff: refl.diff,
      ref: { s: 0, q: toQuat(Q0) },
      figs: figs.map(function (f) { return { s: f.s, q: toQuat(f.M), deg: f.deg, ax: f.ax }; }),
      key: key,
    };
    if (item.kind === undefined) delete item.kind; // cube items carry no kind field, as in version 1
    if (fig.extra) for (var ek in fig.extra) if (Object.prototype.hasOwnProperty.call(fig.extra, ek)) item[ek] = fig.extra[ek];
    if (pick) item.nCorrect = 2;
    STATS.built++;
    return item;
  }

  // The kind validator: everything re-derived from the cells and quaternions, as check() does for cube items, with the
  // kind's structure, radius, readability, visibility and picture-difference rules.
  function checkK(item) {
    if (!item || item.ex !== 'rotate') return 'not a rotate item';
    var p = item.params || {}, V = kindVariant(p.variant), A = ANGLES[p.angle], axisName = AXES[p.axis];
    if (!V || !CUBES[p.cubes] || !A || !axisName) return 'params are not valid rotate params';
    var K = KIND_IMPL[V.kind], pick = V.base === 'pick';
    if (item.kind !== (V.kind === 'cube' ? undefined : V.kind) || item.angle !== A || item.axis !== axisName || item.variant !== p.variant) return 'item fields do not match its params';
    if (item.answer !== (pick ? 'multi' : 'yesno') || item.nOptions !== (pick ? 4 : 2) || (pick ? item.nCorrect !== 2 : item.nCorrect !== undefined)) return 'answer format does not match the variant';
    var shapes = item.shapes;
    if (!Array.isArray(shapes) || shapes.length !== 2) return 'item needs the figure and its mirror image';
    var ok = K.check(shapes[0], item);
    if (ok !== true) return ok;
    var n = shapes[0].length;
    if (item.n !== n) return 'n does not match the figure';
    var lat0 = lattice(shapes[0]);
    if (lat0.canon === lat0.mirror) return 'the figure is not chiral: its mirror image is one of its 24 rotations';
    if (lat0.sym !== 1) return 'the figure has a rotational symmetry (the angle would be ambiguous)';
    ok = K.check(shapes[1], item);
    if (ok !== true) return 'mirror figure: ' + ok;
    var cRef = lat0.canon, cMir = lat0.mirror, cs = [cRef, canon(shapes[1])];
    if (cs[1] !== cMir) return 'the second figure is not the mirror image of the first';
    var radius = K.radius(shapes[0], item);
    if (!near(item.radius, radius, 1e-9)) return 'radius does not match the figure';
    if (!item.ref || item.ref.s !== 0 || !unitQuat(item.ref.q)) return 'the reference must show the figure at a unit quaternion';
    var figs = item.figs;
    if (!Array.isArray(figs) || figs.length !== (pick ? 4 : 1)) return 'wrong number of shown figures';
    var Mref = fromQuat(item.ref.q), copies = [], i, j;
    for (i = 0; i < figs.length; i++) {
      var f = figs[i];
      if (!f || !shapes[f.s] || !unitQuat(f.q)) return 'figure ' + i + ' is malformed';
      if (cs[f.s] === cRef) copies.push(i);
      else if (cs[f.s] !== cMir) return 'figure ' + i + ' is neither a turned copy nor a mirror image (no structural distractors)';
    }
    if (pick) {
      if (copies.length !== 2) return 'pick needs exactly two turned copies and two mirror images, found ' + copies.length + ' copies';
      if (!Array.isArray(item.key) || item.key.length !== 2 || item.key[0] !== copies[0] || item.key[1] !== copies[1]) return 'key does not match the two turned copies';
    } else if (item.key !== (copies.length === 1)) return 'key does not match the shown figures';
    var degs = [];
    for (i = 0; i < figs.length; i++) {
      var g = figs[i], u = g.ax;
      if (!(g.deg >= 20 && g.deg <= 180 && g.deg % 10 === 0)) return 'figure ' + i + ' has an invalid turn angle';
      if (!Array.isArray(u) || u.length !== 3 || !near(u[0] * u[0] + u[1] * u[1] + u[2] * u[2], 1, 1e-6)) return 'figure ' + i + ' has an invalid turn axis';
      var ax = [Math.abs(u[0]), Math.abs(u[1]), Math.abs(u[2])];
      var axisOk = axisName === 'vertical' ? ax[0] <= 0.18 && ax[1] >= 0.72 && ax[2] >= 0.24
        : axisName === 'horizontal' ? ax[0] >= 0.98 : axisName === 'picture' ? near(ax[2], 1, 1e-9)
          : ax[0] >= 0.3 && ax[1] >= 0.3 && ax[2] >= 0.3;
      if (!axisOk) return 'figure ' + i + ' is not turned about a ' + axisName + ' axis';
      var RM = mul(rotAxis(u, g.deg), Mref), Mf = fromQuat(g.q);
      if (g.s === 0) {
        for (j = 0; j < 9; j++) if (!near(Mf[j], RM[j], 1e-6)) return 'figure ' + i + ' is not the reference turned by its stated turn';
      } else {
        var wa = world(shapes[1], Mf), wb = world(shapes[0], RM);
        for (j = 0; j < n; j++) {
          if (!near(wa[j][0], -wb[j][0], 1e-6) || !near(wa[j][1], wb[j][1], 1e-6) || !near(wa[j][2], wb[j][2], 1e-6)) return 'mirror ' + i + ' is not the left–right flip of a turned copy';
        }
      }
      degs.push(g.deg);
    }
    if (!pick && degs[0] !== A) return 'the turn is not the angle of the params';
    if (pick && (Math.max.apply(null, degs) - Math.min.apply(null, degs) > 40 || degs.some(function (d) { return Math.abs(d - A) > 40; }))) return 'option angles differ by more than 40°';
    var sim = K.similar(item), refPic = project(shapes[0], Mref, radius), why = blindCheck(refPic, figs, shapes[0], Mref, radius, sim, false, A <= 40 ? 2 : 1);
    if (why !== true) return why;
    var shown = [{ s: 0, M: Mref }].concat(figs.map(function (h) { return { s: h.s, M: fromQuat(h.q) }; })), pics = [];
    for (i = 0; i < shown.length; i++) {
      var cl = shapes[shown[i].s];
      ok = K.readable(cl, shown[i].M, radius);
      if (ok === true) ok = K.visible(cl, shown[i].M, radius, item);
      if (ok !== true) return (i ? 'figure ' + (i - 1) : 'reference') + ': ' + ok;
      pics.push(project(cl, shown[i].M, radius));
    }
    for (i = 0; i < shown.length; i++) {
      for (j = i + 1; j < shown.length; j++) {
        if (i === 0 && shown[j].s === 0) continue;
        if (picDistance(pics[i], pics[j]) < sim) return 'pictures ' + i + ' and ' + j + ' look the same';
      }
    }
    return true;
  }

  /* ---------- scoring ---------- */

  // samediff: response true (same) / false (mirror). pick: sorted array of two option indices;
  // right only if they are exactly the two copies; value = how many copies were picked. Elite five options
  // (nPick [1, 3]): right only if the picks are exactly the copies, however many there are.
  function score(item, response) {
    if (item.answer === 'yesno') {
      var okYN = typeof response === 'boolean' && response === item.key;
      return { correct: okYN, detail: { response: typeof response === 'boolean' ? response : null, key: item.key } };
    }
    var picked = Array.isArray(response) ? response.filter(function (x, k, a) {
      return Number.isInteger(x) && x >= 0 && x < item.nOptions && a.indexOf(x) === k;
    }).sort(function (a, b) { return a - b; }) : [];
    var hits = picked.filter(function (x) { return item.key.indexOf(x) >= 0; }).length;
    var correct = Array.isArray(item.nPick)
      ? Array.isArray(response) && response.length === picked.length && picked.length === item.key.length && hits === item.key.length
      : Array.isArray(response) && response.length === 2 && picked.length === 2 && hits === 2;
    return { correct: correct, value: hits, detail: { picked: picked, key: item.key.slice() } };
  }

  /* ---------- definition ---------- */

  // Formats and answer types per variant (1.4: the figure kinds' variants too).
  var FORMATS = { samediff: 'rotate:same-or-mirror-3d', pick: 'rotate:pick-two-turned-3d' }, ANSWERS_BY = { samediff: 'yesno', pick: 'multi' };
  KINDS.forEach(function (K) {
    FORMATS[K.of.samediff] = 'rotate:same-or-mirror-' + K.id;
    FORMATS[K.of.pick] = 'rotate:pick-two-turned-' + K.id;
    ANSWERS_BY[K.of.samediff] = 'yesno';
    ANSWERS_BY[K.of.pick] = 'multi';
  });

  // The dims' steps in one place: the definition's dims and its difficulty() read the same numbers.
  var DIMS_FOR_B = [{ key: 'angle', step: 0.30 }, { key: 'axis', step: 0.40 }, { key: 'cubes', step: 0.20 }];

  PX.ex.define({
    id: 'rotate', version: 2, code: 'EX-02', name: 'Mental Rotation', short: 'Rotate', // version 2 (1.4): role-blind options
    abilities: ['Vz', 'SR'], cell: 'intrinsic-dynamic', role: 'train',
    // v1.2 wave 2 (W2-bets): PLAN milestone 4, CONTRACT-v1.2 S; note T1 §3.2. 1.4: each figure kind's variants name
    // their figures (rotate:same-or-mirror-tubes, rotate:pick-two-turned-tubes, …).
    bet: 'strategy', format: FORMATS,
    // Variants answer differently (ARCHITECTURE §6): the main answer is 'pick'; every item
    // carries item.answer, and players use item.answer || def.answer.
    answer: 'multi', nOptions: 4, nCorrect: 2,
    answers: ANSWERS_BY,
    // Starting design, to be recalibrated from logged trials (research/B-tasks.md §14c, LLTM):
    // - angle 20–180° in 20° steps, +0.30 logit per step (2.4 over the range): G&K 2015 errors
    //   rose 5 % → 19 % from 0° to 150°, about 0.016 logit per degree.
    // - axis vertical → horizontal → picture → oblique (§14c order), +0.40 per level: the vertical
    //   axis is fastest (G&K); two-axis/oblique turns are hardest (MRT version C).
    // - cubes 6, 8, 10, 12, +0.20 per level: more arms to follow, a modest effect next to angle.
    // Range 4.2 logits. base −1.75: a beginner at θ = 0 (the store default) gets the easiest
    // same/mirror pair right 0.5 + 0.47·σ(1.75) ≈ 90 % of the time (pick, same b: ≈ 85 %).
    dims: [
      { key: 'angle', label: 'Angle', levels: ANGLES.slice(), step: DIMS_FOR_B[0].step, unit: '°' },
      { key: 'axis', label: 'Axis', levels: AXES.slice(), step: DIMS_FOR_B[1].step },
      { key: 'cubes', label: 'Cubes', levels: CUBES.slice(), step: DIMS_FOR_B[2].step },
    ],
    base: -1.75,
    // 1.4: the figure kinds' variants are appended (codes of 1.3 keep their meaning) and stay out of trainVariants;
    // js/engine/trainmix.js deals a share of Train's items as kinds (def.kinds below).
    variants: ALL_VARIANTS.slice(),
    trainVariants: VARIANTS.slice(),
    kinds: KINDS.map(function (K) { return { id: K.id, label: K.label, of: { samediff: K.of.samediff, pick: K.of.pick } }; }),
    // 1.4: an elite item (params.elite, js/engine/elite.js) adds the steps of its ladder to the difficulty of its base
    // combination; an ordinary combination's difficulty is computed exactly as the registry's default (base + step ×
    // level, dim by dim), so its value, the range and every level stay the same to the last bit.
    difficulty: function (params) {
      var b = -1.75, dims = DIMS_FOR_B;
      for (var i = 0; i < dims.length; i++) {
        var ix = params ? params[dims[i].key] : 0;
        b += dims[i].step * (Number.isInteger(ix) ? ix : 0);
      }
      var e = eliteOf(params);
      return e ? b + ELITE_CUM[e] : b;
    },
    chance: function (params) { return params && isPickV(params.variant) ? (eliteFive(eliteOf(params)) ? 1 / 25 : 1 / 6) : 0.5; },
    extraParams: ['elite'],
    elite: { base: { axis: 3, cubes: 3 }, levels: ELITE, show: eliteShow },
    excludes: function (p) { return excluded(p); }, // 1.4: the cells above (lib.excluded)
    generate: generate,
    validate: validate,
    score: score,
    // The model, shared by view.js (drawing, show-me) and the tests (shortcut solvers).
    lib: {
      FOV: FOV, TAN_HALF: TAN_HALF, SIN_HALF: SIN_HALF, MARGIN: MARGIN, RASTER: RASTER, MIN_PX: MIN_PX,
      MIN_FRAC: MIN_FRAC, END_FRAC: END_FRAC, ARM_MIN: ARM_MIN, SIMILAR: SIMILAR, FILL: FILL,
      ANGLES: ANGLES, AXES: AXES, CUBES: CUBES, VARIANTS: VARIANTS, S_FLIP: S_FLIP,
      mul: mul, mulv: mulv, det: det, trace: trace, transpose: transpose, rotAxis: rotAxis, toQuat: toQuat, fromQuat: fromQuat,
      canon: canon, mirrorX: mirrorX, chiral: chiral, symmetries: symmetries, arms: arms, checkShape: checkShape,
      centroid: centroid, radiusOf: radiusOf, distance: distance, world: world, raster: raster, visibility: visibility,
      picDistance: picDistance, features: features, bestReflection: bestReflection, project: project, armsReadable: armsReadable,
      armShares: armShares, bendCos: bendCos, BEND_COS: BEND_COS, outline: outline, unionOutline: unionOutline, frameTan: frameTan, turnOutlines: turnOutlines, ZOOM_MAX: ZOOM_MAX, compositions: compositions, maxArm: maxArm,
      lattice: lattice, makeShape: makeShape, build: build, fallback: fallback, norm: norm, STATS: STATS,
      // 1.4 elite levels: the ladder and its builders, for the view and tests/node/elite.test.mjs
      ELITE: ELITE, ELITE_CUM: ELITE_CUM, eliteOf: eliteOf, eliteCubes: eliteCubes, eliteArms: eliteArms, eliteEnds: eliteEnds, eliteFive: eliteFive, eliteTask: eliteTask, ELITE_TASKS: ELITE_TASKS,
      compositionsK: compositionsK, makeShapeElite: makeShapeElite, endsEqual: endsEqual, axisOk2: axisOk2, axisDouble: axisDouble, COS30: COS30,
      buildElite: buildElite, checkElite: checkElite, copiesFive: copiesFive, make: make, PIC_BAL: PIC_BAL, picBalance: picBalance,
      // 1.4 figure kinds (docs/dev/v1.4/VARIETY.md): the table, the models the view draws and the tests check
      KINDS: KINDS, KIND_OF: KIND_OF, KIND_IMPL: KIND_IMPL, ALL_VARIANTS: ALL_VARIANTS, isPickV: isPickV, baseOf: baseOf, kindOf: kindOf,
      buildK: buildK, checkK: checkK, TUNE: TUNE, excluded: excluded, picMean: picMean, blindOptions: blindOptions, refPosesK: refPosesK, turnPoolK: turnPoolK, blindTurn: blindTurn, axisFits: axisFits, mirrorK: mirrorK, rasterSpheres: rasterSpheres, featuresK: featuresK, outlineOf: outlineOf, span: span,
      tubeSamples: tubeSamples, tubeSpheres: tubeSpheres, visTube: visTube,
      treeArms: treeArms, edgesAt: edgesAt, treeReadable: treeReadable, branchTree: branchTree, checkBranch: checkBranch, makeBranched: makeBranched, visBranched: visBranched,
      BALL_R: BALL_R, STICK_R: STICK_R, BALL_LIM: BALL_LIM, BALLS: BALLS, ballLat: ballLat, ballTree: ballTree, checkBalls: checkBalls, makeBalls: makeBalls, ballSpheres: ballSpheres, visBalls: visBalls,
      TUBE_R: TUBE_R, TUBE_BEND: TUBE_BEND, TUBE_EXT: TUBE_EXT, TUBE_FRAC: TUBE_FRAC, TUBE_JOINT: TUBE_JOINT, TUBE_ENDF: TUBE_ENDF,
    },
  });
})(window.PX);
