/* EX-08 Orient: perspective taking on a map (pure; ARCHITECTURE.md §5, PLAN.md §3, research/B-tasks.md §5, §14c).

   A top-down map of 5, 7 or 9 distinct, non-directional objects (Friedman et al. 2020 replaced directional
   and animate objects because they bias answers). Question: "Imagine you are at A, facing B. Point to C."
   The answer is an angle in degrees clockwise from straight ahead (the direction of B), 0–360; it is right
   when the absolute angular error is at most the tolerance. chance = 2 × tolerance / 360.

   Dims: perspective shift = the angle between the imagined heading (A → B) and the map's up direction,
   in four bins (0–45, 45–90, 90–135, 135–180°); objects 5/7/9; tolerance 40/30/20°.

   Construction: the heading, the answer and two distances are drawn first and A, B, C placed to match;
   the other objects are scattered after. The answer is uniform over the allowed directions (never within
   20° of straight ahead or behind, so A, B and C are never nearly collinear). The egocentric error
   (pointing to C as drawn on the map, ignoring the imagined heading) is off by exactly the shift, so in
   the first bin, shifts within the tolerance are drawn only with probability chance (2 × tol / 360): the
   egocentric answer is then right about as often as a guess.

   Coordinates: map units, x right, y down, 100 × 100; bearings in degrees clockwise from map up.
   Item (JSON):
     { ex: 'orient', seed, params: { shift, objects, tolerance }, key, tolerance,
       map: { w, h, margin },
       objects: [{ id, name, x, y }],   id: a glyph id from GLYPHS (the view draws them); names are distinct
       at, facing, target,              indices into objects (A, B, C)
       heading,                         bearing of B from A (−180, 180]; shift = |heading|
       shift, targetBearing,            bearing of C from A on the map (the egocentric answer)
       text }                           the question in words
     PX.ex.get('orient').lib exposes the model for the view and tests.

   validate recomputes the heading, the shift and the key from the positions alone and checks: A, B, C
   distinct; the key not within 20° of ahead or behind; every pair of objects at least MIN_SEP apart and
   inside the map; A–B and A–C long enough; other objects clear of the A–B and A–C sight lines; distinct
   glyphs and names; the shift inside its bin.

   v1.3 (part 3, P3-O; docs/research/v1.3/R3-orient-3d.md §4): variants 'map' (the items above, bit for bit:
   a map item never carries params.view or params.variant) and 'scene', the same question on a square board
   of low-poly landmarks seen from the near (south) edge, the board's up being the camera's forward
   direction, so the shift is the heading against it exactly as on the map. The dim `view` (appended; map
   items ignore it) sets the camera's elevation: straight down and 60° with a standing figure at A facing B
   (A's landmark then stands beside it, on the side away from C), 45° and 32° without. Scene items share
   the map's rating and range: + V_OFFSET.scene + VIEW_STEP per view level, capped at the map's hardest
   item (so the level scale, stored levels, Path's stages and the Daily's aims stay as they were; pooled
   exports refit both). 'scene' stays out of trainVariants until the lead decides how the Daily keeps
   dealing 1.2's items (docs/dev/v1.3/requests.md), so it is an explicit pick for now.
   Scene item (JSON): the map item's fields, params { shift, objects, tolerance, view, variant: 'scene' } and
     scene: { view, elev, figure: { x, y, heading } | null, cam: { elev, dist, k, cx, cy }, plate: { w, h },
              models: [{ x, y }] (where each object's landmark stands, map units; A's moves beside the figure),
              tags: [{ o, x, y, w, h }] (name tags of A, B, C, plate units), flat, vis: [A, B, C(, figure)] }
   The picture is drawn (view.js) and checked (validate) from one projection: lib.camera, lib.project. The
   validator recomputes the camera, the landmarks' places, the tags and the flat reading (the angle at A
   between the screen lines to B and C, which equals the key straight down and drifts as the board tilts)
   and casts rays through the picture against the landmarks' solids: A, B, C (and the figure) at least
   VIS_MIN visible, every landmark at least SIZE_MIN tall on the plate, and the painter's order the
   view uses agreeing with the rays wherever two landmarks overlap. The picture is never the view from A. */
(function (PX) {
  'use strict';

  /* ------------------------------------------------------------ deterministic maths */
  // Only + − × ÷, Math.sqrt and Math.round/floor/abs, so a seed gives the same item in every engine.
  var PI = Math.PI, TAU = 2 * Math.PI, HALF_PI = Math.PI / 2, SQRT3 = Math.sqrt(3), DEG = Math.PI / 180;
  function sinPoly(y) {
    var y2 = y * y;
    return y * (1 - y2 / 6 * (1 - y2 / 20 * (1 - y2 / 42 * (1 - y2 / 72 * (1 - y2 / 110 *
      (1 - y2 / 156 * (1 - y2 / 210 * (1 - y2 / 272 * (1 - y2 / 342)))))))));
  }
  function cosPoly(y) {
    var y2 = y * y;
    return 1 - y2 / 2 * (1 - y2 / 12 * (1 - y2 / 30 * (1 - y2 / 56 * (1 - y2 / 90 *
      (1 - y2 / 132 * (1 - y2 / 182 * (1 - y2 / 240 * (1 - y2 / 306))))))));
  }
  function sincos(d) { // degrees → [sin, cos]; exact at multiples of 90°
    if (d % 90 === 0) {
      var k = ((d / 90) % 4 + 4) % 4;
      return k === 0 ? [0, 1] : k === 1 ? [1, 0] : k === 2 ? [0, -1] : [-1, 0];
    }
    var x = d * DEG, r = x - Math.round(x / TAU) * TAU, q = Math.round(r / HALF_PI);
    var y = r - q * HALF_PI, s = sinPoly(y), c = cosPoly(y);
    q = ((q % 4) + 4) % 4;
    return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s];
  }
  function atanSmall(t) { var t2 = t * t, s = 0; for (var k = 29; k >= 1; k -= 2) s = 1 / k - t2 * s; return t * s; }
  function atan(t) {
    var neg = t < 0; if (neg) t = -t;
    var inv = t > 1; if (inv) t = 1 / t;
    var a = t > 0.2679491924311227 ? PI / 6 + atanSmall((t * SQRT3 - 1) / (t + SQRT3)) : atanSmall(t);
    if (inv) a = HALF_PI - a;
    return neg ? -a : a;
  }
  function atan2d(y, x) { // degrees in (−180, 180]
    var a;
    if (x > 0) a = atan(y / x);
    else if (x < 0) a = y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
    else a = y > 0 ? HALF_PI : y < 0 ? -HALF_PI : 0;
    return a / DEG;
  }
  function norm360(a) { a %= 360; return a < 0 ? a + 360 : a; }
  function norm180(a) { a = norm360(a); return a > 180 ? a - 360 : a; } // (−180, 180]
  function adiff(a, b) { return Math.abs(norm180(a - b)); }            // [0, 180]
  function rnd(x, f) { return Math.round(x * f) / f; }

  // Bearing of (dx, dy) clockwise from map up (screen y down), (−180, 180].
  function bearing(dx, dy) { return atan2d(dx, -dy); }
  function step(p, b, d) { var sc = sincos(b); return [p[0] + d * sc[0], p[1] - d * sc[1]]; }
  function dist(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }
  function segDist(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
    return Math.sqrt(x * x + y * y);
  }

  /* ------------------------------------------------------------ levels and constants */
  var SHIFTS = ['0–45°', '45–90°', '90–135°', '135–180°'];
  var OBJECTS = [5, 7, 9];
  var TOLERANCES = [40, 30, 20];
  var MAP = { w: 100, h: 100, margin: 8 };
  var MIN_SEP = 15;         // objects at least this far apart (glyphs and labels never touch)
  var MIN_ARM = 20;         // A–B and A–C at least this long
  var ARM = [22, 46];       // A–B and A–C drawn from this range
  var LINE_CLEAR = 6;       // other objects stay this far from the A–B and A–C sight lines
  var AXIS_GAP = 20;        // the key is never within 20° of straight ahead or behind
  // Non-directional objects (no fronts, faces or arrows); the view draws each id as a distinct glyph.
  var GLYPHS = [
    { id: 'tree', name: 'tree' }, { id: 'well', name: 'well' }, { id: 'rock', name: 'rock' },
    { id: 'lamp', name: 'lamp' }, { id: 'tower', name: 'tower' }, { id: 'barrel', name: 'barrel' },
    { id: 'fountain', name: 'fountain' }, { id: 'bush', name: 'bush' }, { id: 'silo', name: 'silo' },
    { id: 'stump', name: 'stump' }, { id: 'bell', name: 'bell' }, { id: 'cairn', name: 'cairn' },
  ];

  // v1.3: the variants and the scene's camera elevation (the `view` dim, appended; map items ignore it)
  var VARIANTS = ['map', 'scene'];
  var TRAIN_VARIANTS = ['map']; // the scene is an explicit pick until the lead's call on the Daily (header)
  var VIEWS = [
    { elev: 90, figure: true, label: 'straight down, with a figure' },
    { elev: 60, figure: true, label: '60° up, with a figure' },
    { elev: 45, figure: false, label: '45° up' },
    { elev: 32, figure: false, label: '32° up' },
  ];
  // Difficulty (logits, hand-set; refit from pooled exports). The map's steps as in 1.2. A scene item adds
  // V_OFFSET.scene (a new look: landmarks as models, some hidden behind others) and VIEW_STEP per view level
  // (a lower camera squashes the board more and hides more, and the figure goes: note §4.3), capped at the
  // map's hardest item so that the range stays −2.25 … 2.35.
  var BASE = -2.25, STEP = { shift: 0.8, objects: 0.3, tolerance: 0.8 };
  var V_OFFSET = { map: 0, scene: 0.2 }, VIEW_STEP = 0.35;

  function clampInt(x, n) { x = Number.isInteger(x) ? x : 0; return x < 0 ? 0 : x >= n ? n - 1 : x; }
  function normParams(params) {
    var p = params || {};
    return { shift: clampInt(p.shift, SHIFTS.length), objects: clampInt(p.objects, OBJECTS.length), tolerance: clampInt(p.tolerance, TOLERANCES.length),
      view: clampInt(p.view, VIEWS.length), variant: p.variant === 'scene' ? 'scene' : 'map' };
  }
  // The map's difficulty in the registry's own order of operations (base, then each dim's step × level), so a
  // map combination keeps its exact difficulty and the Daily's and Climb's nearest picks stay 1.2.0's.
  function mapB(p) { var b = BASE; b += STEP.shift * p.shift; b += STEP.objects * p.objects; b += STEP.tolerance * p.tolerance; return b; }
  var B_MAX = mapB({ shift: SHIFTS.length - 1, objects: OBJECTS.length - 1, tolerance: TOLERANCES.length - 1 });
  function difficulty(params) {
    var p = normParams(params), b = mapB(p);
    if (p.variant !== 'scene') return b;
    b += V_OFFSET.scene + VIEW_STEP * p.view;
    return b > B_MAX ? B_MAX : b;
  }
  // texts leave out the dims an item does not use (PX.ex.ignored): the view on a map item
  function ignores(params) { return params && params.variant === 'scene' ? [] : ['view']; }
  function chance(params) { return 2 * TOLERANCES[normParams(params).tolerance] / 360; }
  function inMap(p) { return p[0] >= MAP.margin && p[0] <= MAP.w - MAP.margin && p[1] >= MAP.margin && p[1] <= MAP.h - MAP.margin; }

  // Shift (0–180) for a level: uniform in its bin, except in the first bin, where values within the
  // tolerance (the egocentric answer would be right) are drawn only with probability chance.
  function drawShift(r, p) {
    var lo = 45 * p.shift, hi = lo + 45, tol = TOLERANCES[p.tolerance];
    if (tol > lo && tol < hi) {
      var low = r.chance(2 * tol / 360);
      return low ? r.float(lo, tol) : r.float(tol + 0.5, hi);
    }
    return r.float(lo, hi);
  }
  // Key uniform over [20, 160] ∪ [200, 340].
  function drawKey(r) {
    var u = r.float(AXIS_GAP, 180 - AXIS_GAP);
    return r.chance(0.5) ? u : 360 - u;
  }

  function article(name) { return 'the ' + name; }
  function textOf(objs, a, b, c) {
    return 'Imagine you are at ' + article(objs[a].name) + ', facing ' + article(objs[b].name) + '. Point to ' + article(objs[c].name) + '.';
  }

  /* ------------------------------------------------------------ items */
  function build(r, p) {
    var n = OBJECTS[p.objects], tol = TOLERANCES[p.tolerance];
    var shift = drawShift(r, p), heading = r.chance(0.5) ? shift : -shift, key = drawKey(r);
    var dB = r.float(ARM[0], ARM[1]), dC = r.float(ARM[0], ARM[1]), A = null, B, C, i;
    for (i = 0; i < 200 && !A; i++) {
      var a = [r.float(MAP.margin, MAP.w - MAP.margin), r.float(MAP.margin, MAP.h - MAP.margin)];
      B = step(a, heading, dB); C = step(a, heading + key, dC);
      if (inMap(B) && inMap(C) && dist(B, C) >= MIN_SEP) A = a;
    }
    if (!A) return null;
    var pts = [A, B, C];
    for (i = 0; i < 400 && pts.length < n; i++) {
      var q = [r.float(MAP.margin, MAP.w - MAP.margin), r.float(MAP.margin, MAP.h - MAP.margin)], ok = true;
      for (var j = 0; j < pts.length && ok; j++) if (dist(q, pts[j]) < MIN_SEP + 1) ok = false;
      if (ok && (segDist(q, A, B) < LINE_CLEAR + 1 || segDist(q, A, C) < LINE_CLEAR + 1)) ok = false;
      if (ok) pts.push(q);
    }
    if (pts.length < n) return null;
    // Glyphs and the order of the objects are random; A, B, C are wherever they land.
    var glyphs = r.shuffle(GLYPHS).slice(0, n), order = r.shuffle(pts.map(function (_, k) { return k; }));
    var objects = order.map(function (k, slot) {
      return { id: glyphs[slot].id, name: glyphs[slot].name, x: rnd(pts[k][0], 10), y: rnd(pts[k][1], 10) };
    });
    var at = order.indexOf(0), facing = order.indexOf(1), target = order.indexOf(2);
    var geo = geometry(objects, at, facing, target);
    return {
      ex: 'orient', params: { shift: p.shift, objects: p.objects, tolerance: p.tolerance },
      key: geo.key, tolerance: tol, map: { w: MAP.w, h: MAP.h, margin: MAP.margin },
      objects: objects, at: at, facing: facing, target: target,
      heading: geo.heading, shift: geo.shift, targetBearing: geo.targetBearing,
      text: textOf(objects, at, facing, target),
    };
  }

  // Heading, shift, key and the egocentric answer from the positions (rounded as stored).
  function geometry(objects, at, facing, target) {
    var A = objects[at], B = objects[facing], C = objects[target];
    var heading = bearing(B.x - A.x, B.y - A.y), tb = bearing(C.x - A.x, C.y - A.y);
    var key = rnd(norm360(tb - heading), 100);
    if (key >= 360) key -= 360;
    return { heading: rnd(heading, 100), shift: rnd(Math.abs(heading), 100), targetBearing: rnd(norm360(tb), 100), key: key };
  }

  var stats = { fallbacks: 0 };
  function generate(rng, params) {
    var p = normParams(params), item = null;
    if (p.variant === 'scene') return generateScene(rng, p); // v1.3; a map item is drawn exactly as in 1.2
    for (var i = 0; i < 50 && !item; i++) {
      var it = build(i === 0 ? rng : rng.fork('retry' + i), p);
      if (it && validate(it) === true) item = it;
    }
    if (!item) { item = fallback(rng, p); item.fallback = true; } // ARCHITECTURE §5: the engine voids fallback trials
    item.seed = rng.seed;
    return item;
  }

  // A fixed layout that is valid for every level: A at the centre-left, B and C placed for the bin's
  // middle shift and a key of 110° (or 250°), distractors on a fixed ring of slots.
  var SLOTS = [];
  [10, 30, 50, 70, 90].forEach(function (y) { [10, 30, 50, 70, 90].forEach(function (x) { SLOTS.push([x, y]); }); });
  function fallback(rng, p) {
    stats.fallbacks++;
    var r = rng.fork('fallback'), n = OBJECTS[p.objects], shift = 45 * p.shift + 22.5;
    var heading = r.chance(0.5) ? shift : -shift, key = r.chance(0.5) ? 110 : 250;
    var A = [50, 50], B = step(A, heading, 30), C = step(A, heading + key, 30), pts = [A, B, C];
    for (var i = 0; i < SLOTS.length && pts.length < n; i++) {
      var q = SLOTS[i], ok = true;
      for (var j = 0; j < pts.length && ok; j++) if (dist(q, pts[j]) < MIN_SEP + 1) ok = false;
      if (ok && (segDist(q, A, B) < LINE_CLEAR + 1 || segDist(q, A, C) < LINE_CLEAR + 1)) ok = false;
      if (ok) pts.push(q);
    }
    var glyphs = GLYPHS.slice(0, pts.length);
    var objects = pts.map(function (q, k) { return { id: glyphs[k].id, name: glyphs[k].name, x: rnd(q[0], 10), y: rnd(q[1], 10) }; });
    var geo = geometry(objects, 0, 1, 2);
    return {
      ex: 'orient', params: { shift: p.shift, objects: p.objects, tolerance: p.tolerance },
      key: geo.key, tolerance: TOLERANCES[p.tolerance], map: { w: MAP.w, h: MAP.h, margin: MAP.margin },
      objects: objects, at: 0, facing: 1, target: 2,
      heading: geo.heading, shift: geo.shift, targetBearing: geo.targetBearing, text: textOf(objects, 0, 1, 2),
    };
  }

  /* ------------------------------------------------------------ validation (from the positions) */
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function validate(item) {
    try {
      var v = check(item);
      if (v !== true || !item.params || item.params.variant === undefined) return v;
      return item.params.variant === 'scene' ? checkScene(item) : 'a map item carries no variant (as in 1.2)';
    } catch (e) { return 'validate threw: ' + (e && e.message); }
  }
  function check(item) {
    if (!item || item.ex !== 'orient') return 'not an orient item';
    var p = item.params;
    if (!p || !Number.isInteger(p.shift) || p.shift < 0 || p.shift >= SHIFTS.length) return 'params.shift out of range';
    if (!Number.isInteger(p.objects) || p.objects < 0 || p.objects >= OBJECTS.length) return 'params.objects out of range';
    if (!Number.isInteger(p.tolerance) || p.tolerance < 0 || p.tolerance >= TOLERANCES.length) return 'params.tolerance out of range';
    if (item.tolerance !== TOLERANCES[p.tolerance]) return 'tolerance does not match the level';
    var objs = item.objects, n = OBJECTS[p.objects];
    if (!Array.isArray(objs) || objs.length !== n) return 'the map needs ' + n + ' objects';
    var ids = {}, names = {}, known = {};
    GLYPHS.forEach(function (g) { known[g.id] = true; });
    for (var i = 0; i < n; i++) {
      var o = objs[i];
      if (!o || !isNum(o.x) || !isNum(o.y)) return 'object ' + i + ' has no position';
      if (!inMap([o.x, o.y])) return 'object ' + i + ' is outside the map';
      if (!known[o.id]) return 'object ' + i + ' has an unknown glyph';
      if (typeof o.name !== 'string' || !o.name) return 'object ' + i + ' has no name';
      if (ids[o.id] || names[o.name]) return 'two objects share a glyph or a name';
      ids[o.id] = names[o.name] = true;
      for (var j = 0; j < i; j++) if (dist([o.x, o.y], [objs[j].x, objs[j].y]) < MIN_SEP - 0.2) return 'objects ' + j + ' and ' + i + ' are too close';
    }
    var a = item.at, b = item.facing, c = item.target;
    if (![a, b, c].every(function (k) { return Number.isInteger(k) && k >= 0 && k < n; })) return 'A, B or C is not an object';
    if (a === b || a === c || b === c) return 'A, B and C must be three different objects';
    var A = [objs[a].x, objs[a].y], B = [objs[b].x, objs[b].y], C = [objs[c].x, objs[c].y];
    if (dist(A, B) < MIN_ARM - 0.2 || dist(A, C) < MIN_ARM - 0.2) return 'B or C is too close to A';
    for (i = 0; i < n; i++) {
      if (i === a || i === b || i === c) continue;
      var q = [objs[i].x, objs[i].y];
      if (segDist(q, A, B) < LINE_CLEAR - 0.2 || segDist(q, A, C) < LINE_CLEAR - 0.2) return 'object ' + i + ' stands on a sight line';
    }
    var heading = bearing(B[0] - A[0], B[1] - A[1]), shift = Math.abs(heading);
    if (shift < 45 * p.shift - 0.01 || shift > 45 * (p.shift + 1) + 0.01) return 'the perspective shift ' + rnd(shift, 10) + '° is outside its bin';
    var key = norm360(bearing(C[0] - A[0], C[1] - A[1]) - heading);
    if (!isNum(item.key) || adiff(key, item.key) > 0.02) return 'the key does not match the map';
    if (adiff(key, 0) < AXIS_GAP || adiff(key, 180) < AXIS_GAP) return 'C is within 20° of straight ahead or behind (A, B, C nearly collinear)';
    if (adiff(item.heading, heading) > 0.02 || Math.abs(item.shift - shift) > 0.02) return 'heading or shift does not match the map';
    if (adiff(item.targetBearing, bearing(C[0] - A[0], C[1] - A[1])) > 0.02) return 'targetBearing does not match the map';
    return true;
  }

  /* ============================================================ the scene (v1.3, P3-O) */

  // World: x east = map x − 50, z south = map y − 50 (the board's near edge is its south edge, z = +50), y up;
  // map units. A bearing b (clockwise from the board's up, north) is the ground direction (sin b, 0, −cos b).
  var BOARD = { half: 50, thick: 4 };
  var CAM_D = 250;                // camera distance from the board's centre: a moderate perspective
  var PLATE_W = 320, PLATE_PAD = 8; // plate units (the picture's viewBox); the picture fits the width less 2 × pad
  var FIG_GAP = 4.2;              // with the figure at A, A's landmark stands beside it, away from C: its foot this far from A
  var VIS_MIN = 0.7;              // A, B, C and the figure at least this visible (rays through the picture)
  var SIZE_MIN = 15;              // every landmark at least this tall on the plate (plate units; the note's 24 cannot hold for low
                                  // landmarks at the far edge seen from 32°: tests/node/orient.test.mjs prints the sizes)
  var EDGE_GAP = 1;               // a landmark's foot stays this far inside the board's edge
  var FOOT_GAP = 2.5;             // two landmarks' feet at least this far apart
  var TAG = { fs: 15, cw: 0.56, padX: 3, h: 19, gap: 3 }; // name tags (plate units): font, char width, padding, height, gap
  var RAY_STEP = 2.5;             // the ray grid's pitch (plate units)
  var LIGHT = (function () { var v = [-0.55, 0.62, 0.56], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
  // The flat reading (the angle measured on the screen) misses the key by a median 11° at 45° and 19° at 32° (at
  // most about 25° and 41°: the squash, not the perspective, makes it). The note asks the generator to steer it
  // past the tolerance on about half of the items at 45° and 32°; that is only possible where such misses are
  // common enough to ask for, at 32° with 20° (one item in three to one in two misses there on its own). An item
  // asks for a miss with this probability, [view][tolerance level]; tests/node/orient.test.mjs prints the shares.
  var FLAT_ASK = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0.25]];

  // A convex part: a bottom polygon (map units, relative to the landmark's foot, x east and z south) at height y0
  // and its copy scaled by s and moved by (cx, cz) at y1 (s = 0: a point, so a pyramid). Every side line runs
  // through one centre point, so the sides are planar.
  function part(poly, y0, y1, s, cx, cz, cls) { return { poly: poly, y0: y0, y1: y1, s: s, cx: cx || 0, cz: cz || 0, cls: cls || null }; }
  function ngon(n, r, rot) { var out = []; for (var i = 0; i < n; i++) { var sc = sincos((rot || 0) + 360 * i / n); out.push([r * sc[0], -r * sc[1]]); } return out; }
  function lumpy(radii, rot) { var n = radii.length, out = []; for (var i = 0; i < n; i++) { var sc = sincos((rot || 0) + 360 * i / n); out.push([radii[i] * sc[0], -radii[i] * sc[1]]); } return out; }
  function rect(x0, z0, x1, z1) { return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
  function scaled(poly, s) { return poly.map(function (v) { return [v[0] * s, v[1] * s]; }); }
  // The twelve landmarks (Orient's glyph ids) as low-poly models, each told apart by its outline (never by colour):
  // low (stump, well, rock, bush, fountain, barrel), middle (cairn, bell) and tall (lamp, silo, tree, tower), so
  // that low cameras hide some behind others. decals: flat marks drawn on a part's top face (water, rings).
  // Not View Match's look: no plain cube, pyramid, cylinder, cone or sphere, no round table, no flag.
  var ROCK = lumpy([4.6, 4.1, 4.7, 4.3, 3.9, 4.5, 4.2], 12), BUSH = lumpy([3.9, 4.3, 3.8, 4.2, 4.0, 4.4, 3.9, 4.1, 4.3], 5);
  var CAIRN = lumpy([4.7, 4.3, 4.6, 4.2, 4.8, 4.4, 4.5], 20);
  var MODELS = {
    tree: { parts: [part(ngon(6, 1.3), 0, 4.2, 1), part(ngon(7, 4.6, 10), 4.2, 9.4, 0.46), part(ngon(7, 3.5, 36), 9.4, 15.6, 0)] },
    well: { parts: [part(ngon(8, 4.5, 22.5), 0, 4.0, 1)], decals: [{ part: 0, poly: ngon(8, 3.2, 22.5), cls: 'f-water' }] },
    rock: { parts: [part(ROCK, 0, 5.4, 0.55, 0.5, -0.4)] },
    lamp: { parts: [part(ngon(8, 4.4, 22.5), 0, 1.2, 0.8), part(ngon(4, 0.65, 45), 1.2, 10.6, 1), part(ngon(4, 1.8, 45), 10.6, 12.9, 1), part(ngon(4, 2.4, 45), 12.9, 14.4, 0)] },
    tower: { parts: [part(ngon(4, 4.6, 45), 0, 11.6, 1), part(ngon(4, 5.4, 45), 11.6, 16.2, 0)] },
    barrel: { parts: [part(ngon(8, 3.9, 22.5), 0, 3.1, 1.14), part(ngon(8, 3.9 * 1.14, 22.5), 3.1, 6.2, 1 / 1.14)] },
    fountain: { parts: [part(ngon(8, 4.8, 22.5), 0, 2.0, 1), part(ngon(4, 0.85, 45), 2.0, 4.9, 1), part(ngon(8, 1.0, 22.5), 4.9, 6.2, 2.6)],
      decals: [{ part: 0, poly: ngon(8, 3.9, 22.5), cls: 'f-water' }] },
    bush: { parts: [part(BUSH, 0, 3.0, 1.12), part(scaled(BUSH, 1.12), 3.0, 6.2, 0.55, 0.3, 0.2)] },
    silo: { parts: [part(ngon(10, 4.1), 0, 11.4, 1), part(ngon(10, 4.1), 11.4, 13.4, 0.6), part(ngon(10, 2.46), 13.4, 14.4, 0.45)] },
    stump: { parts: [part(ngon(9, 4.3), 0, 3.6, 0.92)], decals: [{ part: 0, poly: ngon(9, 2.7), cls: 'f-ring' }, { part: 0, poly: ngon(9, 1.2), cls: 'f-ring' }] },
    bell: { parts: [part(ngon(8, 4.4, 22.5), 0, 1.8, 1), part(ngon(8, 3.7, 22.5), 1.8, 7.0, 0.42), part(ngon(6, 0.75), 7.0, 8.1, 1)] },
    cairn: { parts: [part(CAIRN, 0, 2.5, 0.78), part(scaled(CAIRN, 0.7), 2.5, 4.7, 0.74, -0.3, 0.2), part(scaled(CAIRN, 0.46), 4.7, 6.6, 0.62, 0.2, -0.2)] },
  };
  // The standing figure, facing local north (turned to face B): legs, body, head and a cap's peak in front, and on
  // the ground ahead of it an arrow (a shaft and a head, dark) pointing along its line of sight, wholly in front of
  // the body, so its head is the point from every camera, straight down included. (A first version put a wide
  // arrowhead under the body; from straight above its base stuck out past the body and read as pointing back:
  // fresh-player run, 10 Dec.) ARROW, in map units ahead of A: the shaft from `from` to `neck`, the head to `tip`.
  var ARROW = { from: 2.4, neck: 7.2, tip: 10.8, shaft: 0.55, head: 2.3 };
  var FIGURE = { parts: [
    part(rect(-ARROW.shaft, -ARROW.neck, ARROW.shaft, -ARROW.from), 0, 0.45, 1, 0, 0, 'f-arrow'),
    part([[0, -ARROW.tip], [ARROW.head, -ARROW.neck], [-ARROW.head, -ARROW.neck]], 0, 0.45, 1, 0, 0, 'f-arrow'),
    part(scaled(rect(-1.05, -0.6, 1.05, 0.6), 1.4), 0, 6.6, 1),
    part(scaled(rect(-1.6, -0.85, 1.6, 0.85), 1.4), 6.6, 12.0, 1), part(scaled(rect(-0.95, -0.95, 0.95, 0.95), 1.4), 12.0, 14.7, 1),
    part(scaled(rect(-0.75, -2.0, 0.75, -0.95), 1.4), 13.6, 14.2, 1)] };
  var TALL = 16.2;                // the highest any landmark reaches
  var FOOT_R = {};                // each landmark's foot radius (the widest point of its parts, from above)
  Object.keys(MODELS).forEach(function (id) {
    var r = 0;
    MODELS[id].parts.forEach(function (pt) {
      pt.poly.forEach(function (v) {
        var a = Math.sqrt(v[0] * v[0] + v[1] * v[1]), b = pt.s > 0 ? Math.sqrt((pt.cx + pt.s * v[0]) * (pt.cx + pt.s * v[0]) + (pt.cz + pt.s * v[1]) * (pt.cz + pt.s * v[1])) : 0;
        r = Math.max(r, a, b);
      });
    });
    FOOT_R[id] = rnd(r, 100);
  });
  var FIG_R = 2.8, FIG_SIDE = 2.3;  // the figure's body: its reach from its foot and to its sides (its arrow: ARROW)
  function figGap(id) { return rnd((FOOT_R[id] || 5) + FIG_GAP, 100); } // from A to its landmark's foot

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function newell(vs) {
    var nx = 0, ny = 0, nz = 0;
    for (var i = 0; i < vs.length; i++) {
      var a = vs[i], b = vs[(i + 1) % vs.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    var l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    return l > 1e-12 ? [nx / l, ny / l, nz / l] : null;
  }
  function centroid(vs) { var c = [0, 0, 0]; vs.forEach(function (v) { c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; }); return [c[0] / vs.length, c[1] / vs.length, c[2] / vs.length]; }
  // A part placed with its landmark's foot at world (ox, oz), turned by `turn` (degrees, clockwise from above):
  // { faces: [{ vs, n, cls, top }], planes: [{ n, d }], vs } with outward normals; inside: n·p ≤ d.
  function solid(pt, ox, oz, turn) {
    var sc = turn ? sincos(turn) : [0, 1], si = sc[0], co = sc[1];
    function at(x, z, y) { return [ox + x * co - z * si, y, oz + x * si + z * co]; }
    var n = pt.poly.length, bot = [], top = [], i;
    for (i = 0; i < n; i++) {
      var v = pt.poly[i];
      bot.push(at(v[0], v[1], pt.y0));
      if (pt.s > 0) top.push(at(pt.cx + pt.s * v[0], pt.cz + pt.s * v[1], pt.y1));
    }
    var apex = pt.s > 0 ? null : at(pt.cx, pt.cz, pt.y1), all = bot.concat(apex ? [apex] : top), c = centroid(all);
    var faces = [], planes = [];
    function add(vs, kind) {
      var nn = newell(vs);
      if (!nn) return;
      var fc = centroid(vs);
      if (nn[0] * (fc[0] - c[0]) + nn[1] * (fc[1] - c[1]) + nn[2] * (fc[2] - c[2]) < 0) { vs = vs.slice().reverse(); nn = [-nn[0], -nn[1], -nn[2]]; }
      planes.push({ n: nn, d: dot(nn, vs[0]) });
      if (kind !== 'bottom') faces.push({ vs: vs, n: nn, top: kind === 'top', cls: pt.cls || shade(nn, kind) });
    }
    add(bot.slice(), 'bottom');
    if (!apex) add(top.slice(), 'top');
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n;
      add(apex ? [bot[i], bot[j], apex] : [bot[i], bot[j], top[j], top[i]], 'side');
    }
    return { faces: faces, planes: planes, vs: all, y0: pt.y0, y1: pt.y1 };
  }
  // Flat shading in three tones from a fixed light (css/ex/orient.css maps them to the stimulus tokens).
  function shade(n, kind) {
    if (kind === 'top' || n[1] > 0.8) return 'f-top';
    var l = n[0] * LIGHT[0] + n[2] * LIGHT[2];
    return l > 0.12 ? 'f-lit' : l > -0.3 ? 'f-mid' : 'f-dim';
  }
  function modelOf(id) { return MODELS[id] || MODELS.rock; }
  // A landmark (or the figure, id null) as solids at its place: { parts: [solid], decals: [{ part, vs, cls }] }.
  function placed(id, x, z, turn) {
    var m = id === null ? FIGURE : modelOf(id), sc = turn ? sincos(turn) : [0, 1];
    var parts = m.parts.map(function (pt) { return solid(pt, x, z, turn); });
    var decals = (m.decals || []).map(function (dc) {
      var pt = m.parts[dc.part], y = pt.y1 + 0.02, s = pt.s > 0 ? pt.s : 1;
      return { part: dc.part, cls: dc.cls, vs: dc.poly.map(function (v) {
        var lx = pt.cx + s * v[0], lz = pt.cz + s * v[1];
        return [x + lx * sc[1] - lz * sc[0], y, z + lx * sc[0] + lz * sc[1]];
      }) };
    });
    return { parts: parts, decals: decals };
  }

  /* ---------- the camera: perspective, from the validator's numbers ---------- */

  // A camera looking at the ground point (tx, tz) from `dist` away, its ground forward along `bearing` and its
  // line of sight `elev` degrees below the horizontal (90: straight down, screen up along the bearing).
  // project: plate x = cx + k·xc/zc, plate y = cy − k·yc/zc (y down), in the camera's frame (r, u, f).
  function camera(elev, bearing, tx, tz, dist) {
    var se = sincos(elev), sb = sincos(bearing || 0), s = se[0], c = se[1], hx = sb[0], hz = -sb[1];
    var f = [c * hx, -s, c * hz], u = [s * hx, c, s * hz], r = [sb[1], 0, sb[0]];
    return { elev: elev, bearing: bearing || 0, tx: tx, tz: tz, dist: dist, P: [tx - dist * f[0], -dist * f[1], tz - dist * f[2]], f: f, u: u, r: r, k: 1, cx: 0, cy: 0 };
  }
  function camFrame(cam) { var c = camera(cam.elev, cam.bearing, cam.tx, cam.tz, cam.dist); c.k = cam.k; c.cx = cam.cx; c.cy = cam.cy; return c; }
  function project(cam, p) {
    var dx = p[0] - cam.P[0], dy = p[1] - cam.P[1], dz = p[2] - cam.P[2];
    var xc = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2], yc = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2], zc = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    return [cam.cx + cam.k * xc / zc, cam.cy - cam.k * yc / zc, zc];
  }
  function worldOf(x, y) { return [x - 50, 0, y - 50]; } // a map point on the board's top (y = 0)
  // The points a picture must hold: the board (top and bottom of the slab) and how high a landmark can reach
  // above its edge.
  var REACH = BOARD.half - 2;
  function framePoints() {
    var H = BOARD.half, out = [];
    [-H, H].forEach(function (x) { [-H, H].forEach(function (z) { out.push([x, 0, z], [x, -BOARD.thick, z]); }); });
    [-REACH, REACH].forEach(function (x) { [-REACH, REACH].forEach(function (z) { out.push([x, TALL, z]); }); });
    return out;
  }
  // Fit a camera into a w × h plate (the frame points inside, PLATE_PAD from the sides, centred); h null: the
  // plate is as high as the fit at width w needs (rounded up), which sets each view's plate.
  function fit(cam, w, h) {
    var c = camFrame(cam), x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    c.k = 1; c.cx = 0; c.cy = 0;
    framePoints().forEach(function (p) { var q = project(c, p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    var k = (w - 2 * PLATE_PAD) / (x1 - x0);
    if (h === null || h === undefined) h = Math.ceil(k * (y1 - y0) + 2 * PLATE_PAD);
    else k = Math.min(k, (h - 2 * PLATE_PAD) / (y1 - y0));
    c.k = k; c.cx = w / 2 - k * (x0 + x1) / 2; c.cy = h / 2 - k * (y0 + y1) / 2;
    return { cam: c, w: w, h: h };
  }
  var viewFits = [];
  function viewFit(view) {
    if (!viewFits[view]) {
      var F = fit(camera(VIEWS[view].elev, 0, 0, 0, CAM_D), PLATE_W, null);
      viewFits[view] = { cam: { elev: VIEWS[view].elev, bearing: 0, tx: 0, tz: 0, dist: CAM_D, k: rnd(F.cam.k, 1000), cx: rnd(F.cam.cx, 1000), cy: rnd(F.cam.cy, 1000) }, w: F.w, h: F.h };
    }
    return viewFits[view];
  }

  /* ---------- a scene's landmarks: places, solids, the painter's order ---------- */

  // Where each landmark stands (map units): its object's place, except A's beside the figure, on the side away
  // from C (the side the key is not on), FIG_GAP from A.
  function modelPlaces(item, figure) {
    var out = item.objects.map(function (o) { return { x: o.x, y: o.y }; });
    if (figure) {
      var A = item.objects[item.at], side = item.key < 180 ? -90 : 90, p = step([A.x, A.y], item.heading + side, figGap(A.id));
      out[item.at] = { x: rnd(p[0], 100), y: rnd(p[1], 100) };
    }
    return out;
  }
  // Everything that stands on the board: [{ o (object index, or −1 the figure), id, x, y (map), placed }]
  function standing(item, sc) {
    var out = item.objects.map(function (ob, i) {
      var m = sc.models[i], w = worldOf(m.x, m.y);
      return { o: i, id: ob.id, x: m.x, y: m.y, placed: placed(ob.id, w[0], w[2], 0) };
    });
    if (sc.figure) { var w = worldOf(sc.figure.x, sc.figure.y); out.push({ o: -1, id: null, x: sc.figure.x, y: sc.figure.y, placed: placed(null, w[0], w[2], sc.figure.heading) }); }
    return out;
  }
  // The painter's order inside one landmark: a part another lies wholly outside of (one of its face planes
  // separates them) is drawn first when the camera is on the other side of that plane; else nearer last.
  function partOrder(parts, P) {
    var n = parts.length, before = [], i, j;
    for (i = 0; i < n; i++) before.push([]);
    function sep(a, b) { // a plane of a with all of b outside: +1 camera outside too (b nearer), −1 inside, 0 none
      for (var q = 0; q < a.planes.length; q++) {
        var pl = a.planes[q], ok = true;
        for (var v = 0; v < b.vs.length && ok; v++) if (dot(pl.n, b.vs[v]) < pl.d - 1e-6) ok = false;
        if (ok) return dot(pl.n, P) > pl.d ? 1 : -1;
      }
      return 0;
    }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var s = sep(parts[i], parts[j]), t = s ? 0 : sep(parts[j], parts[i]);
      if (s === 1 || t === -1) before[j].push(i);       // j nearer: i first
      else if (s === -1 || t === 1) before[i].push(j);  // i nearer: j first
    }
    var done = [], order = [];
    function visit(k, depth) { if (done[k] || depth > n) return; done[k] = true; before[k].forEach(function (x) { visit(x, depth + 1); }); order.push(k); }
    for (i = 0; i < n; i++) visit(i, 0);
    return order;
  }
  // Landmarks far from the camera's ground point first (feet apart, cameras above the board: see the tests).
  function standOrder(stand, cam) {
    var gx = cam.P[0], gz = cam.P[2];
    return stand.map(function (s, i) { var w = worldOf(s.x, s.y), dx = w[0] - gx, dz = w[2] - gz; return { i: i, d: dx * dx + dz * dz }; })
      .sort(function (a, b) { return b.d - a.d || a.i - b.i; }).map(function (x) { return x.i; });
  }
  // The picture as a list of shapes, back to front: { pts: [[x, y]…], cls, o (−2 the board, −1 the figure, else
  // the object) } and the board's grid lines { line: [[x0, y0], [x1, y1]] }. The view draws exactly this list.
  function drawList(item, sc, cam) {
    var c = camFrame(cam), out = [], H = BOARD.half, T = -BOARD.thick, P = c.P;
    function poly(vs) { return vs.map(function (v) { var q = project(c, v); return [q[0], q[1]]; }); }
    var top = [[-H, 0, -H], [H, 0, -H], [H, 0, H], [-H, 0, H]];
    [[[-H, 0, H], [H, 0, H], [H, T, H], [-H, T, H], [0, 0, 1]], [[H, 0, H], [H, 0, -H], [H, T, -H], [H, T, H], [1, 0, 0]],
      [[-H, 0, -H], [-H, 0, H], [-H, T, H], [-H, T, -H], [-1, 0, 0]], [[H, 0, -H], [-H, 0, -H], [-H, T, -H], [H, T, -H], [0, 0, -1]]].forEach(function (f) {
      var n = f[4];
      if (n[0] * (P[0] - f[0][0]) + n[1] * (P[1] - f[0][1]) + n[2] * (P[2] - f[0][2]) > 1e-9) out.push({ pts: poly(f.slice(0, 4)), cls: 'b-side', o: -2 });
    });
    out.push({ pts: poly(top), cls: 'b-top', o: -2 });
    for (var g = -H + 10; g < H; g += 10) {
      out.push({ line: poly([[g, 0, -H], [g, 0, H]]), cls: 'b-grid', o: -2 });
      out.push({ line: poly([[-H, 0, g], [H, 0, g]]), cls: 'b-grid', o: -2 });
    }
    var stand = standing(item, sc);
    standOrder(stand, c).forEach(function (si) {
      var s = stand[si], parts = s.placed.parts;
      partOrder(parts, P).forEach(function (pi) {
        var sol = parts[pi];
        sol.faces.forEach(function (f) {
          if (dot(f.n, P) - dot(f.n, f.vs[0]) <= 1e-9) return; // facing away
          out.push({ pts: poly(f.vs), cls: f.cls, o: s.o });
          if (f.top) s.placed.decals.forEach(function (dc) { if (dc.part === pi) out.push({ pts: poly(dc.vs), cls: dc.cls, o: s.o }); });
        });
      });
    });
    return out;
  }

  /* ---------- rays through the picture (the validator's ID buffer) ---------- */

  function rayDir(c, sx, sy) {
    var a = (sx - c.cx) / c.k, b = -(sy - c.cy) / c.k;
    return [a * c.r[0] + b * c.u[0] + c.f[0], a * c.r[1] + b * c.u[1] + c.f[1], a * c.r[2] + b * c.u[2] + c.f[2]];
  }
  // Where a ray from the camera enters a convex solid (its parameter), or Infinity.
  function enter(sol, P, w) {
    var t0 = 0, t1 = Infinity;
    for (var i = 0; i < sol.planes.length; i++) {
      var pl = sol.planes[i], den = dot(pl.n, w), num = pl.d - dot(pl.n, P);
      if (Math.abs(den) < 1e-12) { if (num < 0) return Infinity; continue; }
      var t = num / den;
      if (den < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
      if (t0 > t1) return Infinity;
    }
    return t0 > 0 ? t0 : Infinity;
  }
  function boxOf(c, sol) {
    var b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    sol.vs.forEach(function (v) { var q = project(c, v); b.x0 = Math.min(b.x0, q[0]); b.x1 = Math.max(b.x1, q[0]); b.y0 = Math.min(b.y0, q[1]); b.y1 = Math.max(b.y1, q[1]); });
    return b;
  }
  function join(a, b) { return { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) }; }
  function inBox(b, x, y) { return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; }
  // The landmarks' solids with their screen boxes: [{ o, parts: [{ sol, box }], box }]
  function screenSolids(c, stand) {
    return stand.map(function (s) {
      var parts = s.placed.parts.map(function (sol) { return { sol: sol, box: boxOf(c, sol) }; });
      return { o: s.o, parts: parts, box: parts.reduce(function (a, p) { return join(a, p.box); }, parts[0].box) };
    });
  }
  // The nearest landmark a ray through plate point (x, y) hits: [index into list, t] or [−1, Infinity].
  function hitAt(c, list, x, y) {
    var w = rayDir(c, x, y), best = -1, bt = Infinity;
    for (var i = 0; i < list.length; i++) {
      if (!inBox(list[i].box, x, y)) continue;
      for (var j = 0; j < list[i].parts.length; j++) {
        var p = list[i].parts[j];
        if (!inBox(p.box, x, y)) continue;
        var t = enter(p.sol, c.P, w);
        if (t < bt) { bt = t; best = i; }
      }
    }
    return [best, bt];
  }
  function hitsOf(c, li, x, y) { // where the ray meets landmark li (Infinity: it misses)
    var w = rayDir(c, x, y), bt = Infinity;
    li.parts.forEach(function (p) { if (inBox(p.box, x, y)) { var t = enter(p.sol, c.P, w); if (t < bt) bt = t; } });
    return bt;
  }
  // The share of a landmark's picture that is not hidden behind another one, on a grid of rays.
  function visible(c, list, i) {
    var b = list[i].box, own = 0, shown = 0;
    for (var y = Math.floor(b.y0 / RAY_STEP) * RAY_STEP + RAY_STEP / 2; y < b.y1; y += RAY_STEP) {
      for (var x = Math.floor(b.x0 / RAY_STEP) * RAY_STEP + RAY_STEP / 2; x < b.x1; x += RAY_STEP) {
        if (hitsOf(c, list[i], x, y) === Infinity) continue;
        own++;
        if (hitAt(c, list, x, y)[0] === i) shown++;
      }
    }
    return own ? shown / own : 0;
  }
  // The painter's order (standOrder) agrees with the rays: wherever two landmarks' pictures overlap, the one a ray
  // meets first is drawn later. Returns the number of grid points where it does not.
  function painterErrors(c, list, stand) {
    var order = standOrder(stand, c), rank = [], bad = 0;
    order.forEach(function (si, r) { rank[si] = r; });
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      var a = list[i].box, b = list[j].box, x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1);
      if (x0 >= x1 || y0 >= y1) continue;
      for (var y = y0 + RAY_STEP / 2; y < y1; y += RAY_STEP) for (var x = x0 + RAY_STEP / 2; x < x1; x += RAY_STEP) {
        var ti = hitsOf(c, list[i], x, y), tj = hitsOf(c, list[j], x, y);
        if (ti === Infinity || tj === Infinity) continue;
        if ((ti < tj) !== (rank[i] > rank[j])) bad++;
      }
    }
    return bad;
  }

  /* ---------- name tags, the flat reading ---------- */

  function tagSize(name) { return { w: rnd(TAG.cw * TAG.fs * name.length + 2 * TAG.padX, 10), h: TAG.h }; }
  function overlaps(a, b) { return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1; }
  // Tags for A, B and C, in that order: above the landmark's picture, else below, right, left or at a corner; the
  // first spot inside the plate and clear of the tags placed so far, of A's, B's and C's pictures (and the
  // figure's), and in a first pass of every landmark's picture. null when one does not fit.
  function placeTags(item, list, w, h) {
    var want = [item.at, item.facing, item.target], keep = [], out = [];
    var byO = {}; list.forEach(function (l) { byO[l.o] = l; });
    var guard = want.map(function (o) { return byO[o].box; });
    if (byO[-1]) guard.push(byO[-1].box);
    for (var k = 0; k < 3; k++) {
      var o = want[k], b = byO[o].box, sz = tagSize(item.objects[o].name), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, got = null;
      var spots = [[mx - sz.w / 2, b.y0 - TAG.gap - sz.h], [mx - sz.w / 2, b.y1 + TAG.gap], [b.x1 + TAG.gap, my - sz.h / 2], [b.x0 - TAG.gap - sz.w, my - sz.h / 2],
        [b.x1 - sz.w / 3, b.y0 - TAG.gap - sz.h], [b.x0 - 2 * sz.w / 3, b.y0 - TAG.gap - sz.h], [b.x1 - sz.w / 3, b.y1 + TAG.gap], [b.x0 - 2 * sz.w / 3, b.y1 + TAG.gap]];
      for (var pass = 0; pass < 2 && !got; pass++) {
        for (var s = 0; s < spots.length && !got; s++) {
          var t = { x0: spots[s][0], y0: spots[s][1], x1: spots[s][0] + sz.w, y1: spots[s][1] + sz.h };
          if (t.x0 < 1 || t.y0 < 1 || t.x1 > w - 1 || t.y1 > h - 1) continue;
          if (keep.some(function (q) { return overlaps(t, q); })) continue;
          if (guard.some(function (q, gi) { return gi !== k && overlaps(t, q); })) continue;
          if (pass === 0 && list.some(function (l) { return l.o !== o && overlaps(t, l.box); })) continue;
          got = t;
        }
      }
      if (!got) return null;
      keep.push(got);
      out.push({ o: o, x: rnd(got.x0, 10), y: rnd(got.y0, 10), w: sz.w, h: sz.h });
    }
    return out;
  }
  // The direction of C from A on the screen, clockwise from the screen's up: the egocentric answer when the
  // picture's top is taken as ahead (on the map, and straight down, it is targetBearing).
  function screenEgo(item, cam) {
    var c = camFrame(cam), O = item.objects, a = project(c, worldOf(O[item.at].x, O[item.at].y)), d = project(c, worldOf(O[item.target].x, O[item.target].y));
    return norm360(atan2d(d[0] - a[0], -(d[1] - a[1])));
  }
  // The angle at A, clockwise on the screen, from the line to B to the line to C (ground points, plate units).
  function flatReading(item, cam) {
    var c = camFrame(cam), O = item.objects;
    var a = project(c, worldOf(O[item.at].x, O[item.at].y)), b = project(c, worldOf(O[item.facing].x, O[item.facing].y)), d = project(c, worldOf(O[item.target].x, O[item.target].y));
    var bx = b[0] - a[0], by = b[1] - a[1], cx = d[0] - a[0], cy = d[1] - a[1];
    return norm360(atan2d(bx * cy - by * cx, bx * cx + by * cy));
  }

  /* ---------- building and checking a scene ---------- */

  // The scene of a ground layout (an item that passes the map's checks) at view `view`: null with the reason in
  // why[0] when the picture fails a check. Cheap checks first, rays last.
  function sceneOf(item, view, why) {
    var V = VIEWS[view], F = viewFit(view), fig = V.figure, cam = F.cam, c = camFrame(cam);
    var sc = { view: view, elev: V.elev, figure: null, cam: cam, plate: { w: F.w, h: F.h }, models: modelPlaces(item, fig), tags: null, flat: null, vis: null };
    if (fig) { var A = item.objects[item.at]; sc.figure = { x: A.x, y: A.y, heading: item.heading }; }
    // feet inside the board and apart (the figure's too)
    var feet = item.objects.map(function (o, i) { return { x: sc.models[i].x, y: sc.models[i].y, r: FOOT_R[o.id] || 5, o: i }; });
    if (fig) feet.push({ x: sc.figure.x, y: sc.figure.y, r: FIG_R, o: -1 });
    for (var i = 0; i < feet.length; i++) {
      var q = feet[i];
      if (q.x - q.r < EDGE_GAP || q.y - q.r < EDGE_GAP || q.x + q.r > 100 - EDGE_GAP || q.y + q.r > 100 - EDGE_GAP) { why[0] = 'a landmark stands off the board'; return null; }
      for (var j = 0; j < i; j++) {
        // the figure and its own landmark stand side by side (figGap keeps them FIG_GAP − FIG_SIDE apart)
        if (q.o === -1 && feet[j].o === item.at) continue;
        if (dist([q.x, q.y], [feet[j].x, feet[j].y]) < q.r + feet[j].r + FOOT_GAP) { why[0] = 'two landmarks stand too close'; return null; }
      }
    }
    // the figure's arrow lies clear of every landmark's foot but A's own (which stands beside the figure)
    if (fig) {
      var a0 = step([sc.figure.x, sc.figure.y], sc.figure.heading, ARROW.from), a1 = step([sc.figure.x, sc.figure.y], sc.figure.heading, ARROW.tip);
      for (i = 0; i < item.objects.length; i++) {
        if (i === item.at) continue;
        if (segDist([feet[i].x, feet[i].y], a0, a1) < feet[i].r + ARROW.head + 0.5) { why[0] = 'a landmark stands on the figure\u2019s arrow'; return null; }
      }
    }
    var stand = standing(item, sc), list = screenSolids(c, stand);
    for (i = 0; i < list.length; i++) {
      var bx = list[i].box;
      if (bx.x0 < 0 || bx.y0 < 0 || bx.x1 > F.w || bx.y1 > F.h) { why[0] = 'a landmark leaves the picture'; return null; }
      if (list[i].o >= 0 && bx.y1 - bx.y0 < SIZE_MIN) { why[0] = 'a landmark is drawn too small'; return null; }
    }
    sc.tags = placeTags(item, list, F.w, F.h);
    if (!sc.tags) { why[0] = 'the name tags do not fit'; return null; }
    sc.flat = rnd(flatReading(item, cam), 100);
    var vis = [item.at, item.facing, item.target].map(function (o) { return visible(c, list, o); });
    if (fig) vis.push(visible(c, list, list.length - 1));
    if (vis.some(function (v) { return v < VIS_MIN; })) { why[0] = 'A, B, C or the figure is hidden'; return null; }
    sc.vis = vis.map(function (v) { return rnd(v, 100); });
    if (painterErrors(c, list, stand) > 0) { why[0] = 'the painter’s order disagrees with the rays'; return null; }
    return sc;
  }
  function sceneItem(item, p, sc) {
    item.params = { shift: p.shift, objects: p.objects, tolerance: p.tolerance, view: p.view, variant: 'scene' };
    item.scene = sc;
    return item;
  }
  // Glyphs dealt again over the same places (the layout's geometry and key stay): another chance for a picture
  // whose landmarks hide each other.
  function redeal(item, r) {
    var it = JSON.parse(JSON.stringify(item)), glyphs = r.shuffle(GLYPHS).slice(0, it.objects.length);
    it.objects.forEach(function (o, k) { o.id = glyphs[k].id; o.name = glyphs[k].name; });
    it.text = textOf(it.objects, it.at, it.facing, it.target);
    return it;
  }
  var DEALS = 4;
  function generateScene(rng, p) {
    var tol = TOLERANCES[p.tolerance], ask = rng.fork('flat').chance(FLAT_ASK[p.view][p.tolerance]), why = [''], item = null, cam = viewFit(p.view).cam;
    // The screen's egocentric answer (C as the picture shows it from A, its top as ahead) on a tilted board: the
    // squash pulls it towards the side, which can undo part of the shift (at 32° facing up the board it was
    // right on 64 % of items at 40°). As drawShift does for the map, it may land within the tolerance only with
    // the probability chance: the other items ask for it to miss (straight down it is the map's own answer).
    var egoFree = p.view === 0 || rng.fork('ego').chance(2 * tol / 360);
    for (var i = 0; i < 50 && !item; i++) {
      var r = i === 0 ? rng : rng.fork('retry' + i), it = build(r, p);
      if (!it || check(it) !== true) continue;
      // geometry (another deal of the glyphs cannot help): the flat reading's and the screen's egocentric misses
      if (ask && adiff(flatReading(it, cam), it.key) <= tol) continue;
      if (!egoFree && adiff(screenEgo(it, cam), it.key) <= tol) continue;
      for (var g = 0; g < DEALS && !item; g++) {
        var cand = g ? redeal(it, rng.fork('deal' + i + '.' + g)) : it;
        var sc = sceneOf(cand, p.view, why);
        if (sc) item = sceneItem(cand, p, sc);
      }
    }
    if (!item) { item = sceneFallback(rng, p); item.fallback = true; }
    item.seed = rng.seed;
    return item;
  }
  // A scene that is valid for every level: the map's fixed layout, its glyphs dealt in a fixed sequence of
  // rotations until the picture passes (tests/node/orient.test.mjs checks every combination).
  function sceneFallback(rng, p) {
    var base = fallback(rng, p), why = [''];
    for (var k = 0; k < GLYPHS.length; k++) {
      var it = JSON.parse(JSON.stringify(base)), n = it.objects.length;
      it.objects.forEach(function (o, i) { var g = GLYPHS[(i + k) % GLYPHS.length]; o.id = g.id; o.name = g.name; });
      it.text = textOf(it.objects, it.at, it.facing, it.target);
      var sc = check(it) === true ? sceneOf(it, p.view, why) : null;
      if (sc) return sceneItem(it, p, sc);
      void n;
    }
    return sceneItem(base, p, sceneOf(base, p.view, why) || { view: p.view, elev: VIEWS[p.view].elev, figure: null, cam: viewFit(p.view).cam, plate: { w: viewFit(p.view).w, h: viewFit(p.view).h }, models: modelPlaces(base, false), tags: [], flat: 0, vis: [] });
  }
  // A scene item's own checks, from the positions and the projection (the map's checks run first).
  function checkScene(item) {
    var p = item.params, sc = item.scene;
    if (!Number.isInteger(p.view) || p.view < 0 || p.view >= VIEWS.length) return 'params.view out of range';
    if (!sc || typeof sc !== 'object' || sc.view !== p.view) return 'no scene for the view';
    var why = [''], again = sceneOf(item, p.view, why);
    if (!again) return why[0];
    var F = viewFit(p.view), cam = sc.cam || {};
    if (sc.elev !== VIEWS[p.view].elev || !sc.plate || sc.plate.w !== F.w || sc.plate.h !== F.h) return 'the camera or the plate does not match the view';
    if (['elev', 'dist', 'k', 'cx', 'cy'].some(function (k) { return !isNum(cam[k]) || Math.abs(cam[k] - F.cam[k]) > 1e-6; }) || cam.bearing !== 0 || cam.tx !== 0 || cam.tz !== 0) return 'the camera does not match the view';
    if (JSON.stringify(sc.models) !== JSON.stringify(again.models)) return 'a landmark is not where it should stand';
    if (VIEWS[p.view].figure) {
      var A = item.objects[item.at], f = sc.figure;
      if (!f || f.x !== A.x || f.y !== A.y) return 'the figure does not stand at A';
      if (adiff(f.heading, bearing(item.objects[item.facing].x - A.x, item.objects[item.facing].y - A.y)) > 1) return 'the figure does not face B';
    } else if (sc.figure) return 'a figure on a view without one';
    if (JSON.stringify(sc.tags) !== JSON.stringify(again.tags)) return 'the name tags are not where they fit';
    if (!isNum(sc.flat) || adiff(sc.flat, again.flat) > 0.02) return 'the flat reading does not match the picture';
    if (!Array.isArray(sc.vis) || sc.vis.length !== again.vis.length || sc.vis.some(function (v, i) { return Math.abs(v - again.vis[i]) > 0.011; })) return 'the visibility does not match the picture';
    return true;
  }

  /* ------------------------------------------------------------ scoring */
  // response: degrees clockwise from straight ahead (any real number; taken mod 360).
  function score(item, response) {
    if (!isNum(response)) return { correct: false, value: null, detail: { invalid: true } };
    var signed = norm180(response - item.key), error = Math.abs(signed);
    return { correct: error <= item.tolerance + 1e-9, value: rnd(error, 100), detail: { signed: rnd(signed, 100), frontBack: error > 90 } };
  }

  PX.ex.define({
    id: 'orient', version: 1, code: 'EX-08', name: 'Perspective taking', short: 'Orient',
    abilities: ['PT'], cell: 'extrinsic-dynamic', role: 'train', answer: 'angle',
    bet: 'strategy', // v1.2 wave 2 (W2-bets): PLAN milestone 4, CONTRACT-v1.2 S; note T1 §3.2
    // v1.3: a token per look, so pooled exports can count scene items (note R3-orient-3d §6.1: View Match's risk)
    format: { map: 'orient:map-point-from-viewpoint', scene: 'orient:scene-point-from-viewpoint' },
    layers: { compare: ['swap'] }, // v1.2 wave 2 (W2-bets): comparison rounds (js/ex/orient/layers.js)
    variants: VARIANTS.slice(), trainVariants: TRAIN_VARIANTS.slice(), // v1.3: map first, so stored codes keep their items
    dims: [
      { key: 'shift', label: 'Perspective shift', levels: SHIFTS, step: STEP.shift },
      { key: 'objects', label: 'Objects', levels: OBJECTS, step: STEP.objects },
      { key: 'tolerance', label: 'Tolerance', levels: TOLERANCES, step: STEP.tolerance, unit: '°' },
      // v1.3 (appended): the scene's camera, from straight down to 32° above the board (map items ignore it)
      { key: 'view', label: 'View', levels: VIEWS.map(function (v) { return v.label; }), step: VIEW_STEP },
    ],
    ignores: ignores,
    base: BASE,
    difficulty: difficulty,
    chance: chance,
    generate: generate,
    validate: validate,
    score: score,
    lib: {
      SHIFTS: SHIFTS, OBJECTS: OBJECTS, TOLERANCES: TOLERANCES, MAP: MAP, MIN_SEP: MIN_SEP, MIN_ARM: MIN_ARM,
      LINE_CLEAR: LINE_CLEAR, AXIS_GAP: AXIS_GAP, GLYPHS: GLYPHS, stats: stats,
      sincos: sincos, atan2d: atan2d, bearing: bearing, norm180: norm180, norm360: norm360, adiff: adiff,
      geometry: geometry, build: build, fallback: fallback, normParams: normParams,
      // v1.3: the scene (view.js draws from these; the tests read them)
      VARIANTS: VARIANTS, TRAIN_VARIANTS: TRAIN_VARIANTS, VIEWS: VIEWS, V_OFFSET: V_OFFSET, VIEW_STEP: VIEW_STEP, B_MAX: B_MAX,
      BOARD: BOARD, CAM_D: CAM_D, PLATE_W: PLATE_W, FIG_GAP: FIG_GAP, VIS_MIN: VIS_MIN, SIZE_MIN: SIZE_MIN, TAG: TAG, FLAT_ASK: FLAT_ASK,
      MODELS: MODELS, FIGURE: FIGURE, ARROW: ARROW, FOOT_R: FOOT_R, TALL: TALL,
      camera: camera, camFrame: camFrame, project: project, fit: fit, viewFit: viewFit, worldOf: worldOf, step: step,
      placed: placed, solid: solid, standing: standing, standOrder: standOrder, partOrder: partOrder, drawList: drawList,
      screenSolids: screenSolids, hitAt: hitAt, visible: visible, painterErrors: painterErrors, rayDir: rayDir, enter: enter,
      flatReading: flatReading, screenEgo: screenEgo, placeTags: placeTags, modelPlaces: modelPlaces, sceneOf: sceneOf, redeal: redeal,
      sceneFallback: sceneFallback, checkScene: checkScene, difficulty: difficulty,
    },
  });
})(window.PX);
