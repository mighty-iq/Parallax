/* EX-23 Routes: generator, validator and scorer (ARCHITECTURE.md §5; docs/dev/EXERCISE-GUIDE.md §3–4; design:
   docs/research/v1.3/R3-new-exercises.md §3.4; docs/dev/v1.3/PART3.md "P3-S"). Spatial scanning (CHC SS): surveying a
   field to find a route to an end point. Two forms on one rating, on one ladder (the `field` dim):
   - trace (the starter band, field levels 0–1): 3 or 5 wires run from numbered terminals on the left to lettered
     terminals on the right, crossing each other. "Where does wire 2 end?" One wire is asked; its end is the key.
     Format routes:wire-end. No over/under question (Knots has those): every wire is drawn the same, in one ink, since a
     wire of its own colour is found at a glance rather than followed (Roelfsema & Houtkamp 2011, via R3 §3.1).
   - route (field levels 2–7): a street grid from above, some street segments closed by barriers, a start dot, a goal
     flag and four lettered markers on street segments. "The shortest route from the dot to the flag passes which
     letter?" Format routes:shortest-route-marker. No maze, no animal moved to food, no move counting (R3 §3.3).
   Item (JSON), both forms: { ex 'routes', form, params { field, traps }, seed, answer 'choice', nOptions, key, … }
     trace: wires [{ s, e, ys }] (start index, end index, the interior control points' y; x fixed by TRACE), ask (the
            asked wire's start index), n; options are the end terminals A… top to bottom, key = the asked wire's end.
     route: n (blocks per side; intersections (n + 1)², node id j·(n + 1) + i, row j from the top), start, goal (node
            ids), closed (closed segments, ascending), marks (the four markers' segments in option order, A–D), length
            (the shortest route in blocks), detour (length − the street distance), best (the shortest route through each
            marker), route (one shortest route as node ids, through the key: what reveal and show me draw).
     Segments: horizontal h(i, j) (i < n, j ≤ n), index j·n + i, joins (i, j) and (i + 1, j); vertical v(i, j) (i ≤ n,
     j < n), index n(n + 1) + j·(n + 1) + i, joins (i, j) and (i, j + 1).
   Route generation: the start and the flag at a street distance from the level's range, walls of 1–4 closed segments in
   a line (the fences a player sees), breadth-first search from both ends; a layout is kept when its detour is the
   level's and some segment lies on every shortest route away from both ends. Markers: the key from those segments,
   each distractor from the segments on no shortest route (by parity every other route is at least two blocks
   longer), `traps` of them only two blocks longer, the others four or more; markers 48 plate units apart, never on
   a segment that touches the start or the flag. Distractors are drawn near the routes a careless reader would take
   (near the straight line, inside the start–flag rectangle, behind the fences), and a marker set is redrawn with a
   chance when a cheap rule finds its key (BALANCE), so the cheap rules stay near chance (R3 §3.4 lists them; lib.solvers).
   validate (independent of the generator's bookkeeping): rebuilds the street graph from the closed list; the key is
   on every shortest route because closing its segment lengthens the shortest route (a second breadth-first search,
   not the generator's route counts); every distractor is on none (its distances from both ends add up to more than
   the shortest length) and the trap count is right; the stored length, detour, best lengths and route are
   recomputed; spacing and the level's ranges. Trace validation re-samples every wire from its control points:
   endpoints on their terminals, every crossing at 35° or more (R2 §5.2's legibility rule for ropes), no third wire
   within a crossing's radius, wires apart where they do not cross (the gap), crossings apart from each other, all
   inside the plate.
   Difficulty (hand-set; pooled exports refit it, as every exercise here): base −2.1 (three wires right about 90 % of
   the time at θ = 0 against chance 1/3); field per level (FIELD[].at): five wires +0.5, then the street maps by size and
   detour (route selection loads on fluid ability and tracing on perceptual speed, Salthouse & Siedlecki 2007 via
   R3 §3.1, so a larger map and a longer detour each add); near misses +0.35 each on maps (none on wires). Range 4.5
   logits. chance: 1/wires on wires, 1/4 on maps. Only + − × ÷ and sqrt: a seed gives the same item in every engine. */
(function (PX) {
  'use strict';

  var sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor, round = Math.round;
  var INF = Infinity;
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isInt(v) { return typeof v === 'number' && Number.isInteger(v); }
  function r1(x) { return round(x * 10) / 10; }

  /* ------------------------------------------------------------------ levels */
  var PLATE = 320;
  // The field ladder: the trace band first (the starter band), then the street maps. Wires: how many, their gap
  // (plate units), interior points per wire, and the fewest crossings on the asked wire. Maps: `mm` the street distance
  // from the dot to the flag (blocks); `walls`, `wlen`: how many fences and how long (segments); `inside`: the share of
  // fences laid across the dot–flag rectangle; `gap` (the no-detour map): a fence right across that rectangle with one
  // gap, the funnel every shortest route goes through; `inRect`: distractors only inside the rectangle there.
  var FIELD = [
    { form: 'trace', wires: 3, label: '3 wires', at: 0, gap: 16, inner: 2, crossMin: 1 },
    { form: 'trace', wires: 5, label: '5 wires', at: 0.5, gap: 14, inner: 2, crossMin: 2 },
    { form: 'route', n: 5, detour: [0, 0], label: '5 × 5 blocks', at: 0.9, mm: [4, 8], walls: [1, 4], wlen: 3, inside: 0.6, gap: true, inRect: true },
    { form: 'route', n: 6, detour: [2, 2], label: '6 × 6 blocks, detour 2', at: 1.5, mm: [4, 8], walls: [3, 6], wlen: 3, inside: 0.6 },
    { form: 'route', n: 7, detour: [2, 2], label: '7 × 7 blocks, detour 2', at: 2.0, mm: [5, 10], walls: [4, 7], wlen: 3, inside: 0.6 },
    { form: 'route', n: 7, detour: [4, 4], label: '7 × 7 blocks, detour 4', at: 2.6, mm: [5, 10], walls: [4, 7], wlen: 4, inside: 0.6 },
    { form: 'route', n: 8, detour: [4, 4], label: '8 × 8 blocks, detour 4', at: 3.1, mm: [6, 12], walls: [5, 8], wlen: 4, inside: 0.6 },
    { form: 'route', n: 9, detour: [6, 8], label: '9 × 9 blocks, detour 6+', at: 3.8, mm: [6, 13], walls: [6, 9], wlen: 5, inside: 0.6 },
  ];
  var NTRACE = 2;                      // the first two field levels are wires (the starter band)
  // Near misses: on maps, distractors whose best route is only two blocks longer; on wires, crossings on the asked wire
  // at a shallow angle (35–50°), where the wrong wire nearly carries on (none: every crossing on it at 55° or more)
  var TRAPS = ['none', 'one', 'two'];
  var DIFF = { base: -2.1, traps: 0.35 };
  var FIELD_STEP = 0.54;               // the mean step of the field ladder (3.8 / 7): what per-dimension offsets scale

  function clampInt(x, n) { return isInt(x) && x >= 0 && x < n ? x : -1; }
  function norm(params) {
    var p = params || {};
    var f = p.field === undefined ? 0 : p.field, t = p.traps === undefined ? 0 : p.traps;
    if (clampInt(f, FIELD.length) < 0) throw new Error('Routes: field must be a level index 0–' + (FIELD.length - 1) + ' (got ' + JSON.stringify(p.field) + ')');
    if (clampInt(t, TRAPS.length) < 0) throw new Error('Routes: traps must be a level index 0–' + (TRAPS.length - 1) + ' (got ' + JSON.stringify(p.traps) + ')');
    return { field: f, traps: t };
  }
  function formOf(params) { var f = params && isInt(params.field) ? params.field : 0; return f < NTRACE ? 'trace' : 'route'; }
  function difficulty(params) {
    var p = params || {}, f = isInt(p.field) && p.field >= 0 && p.field < FIELD.length ? p.field : 0, t = isInt(p.traps) && p.traps >= 0 && p.traps < 3 ? p.traps : 0;
    return DIFF.base + FIELD[f].at + DIFF.traps * t;
  }
  function chance(params) {
    var f = params && isInt(params.field) && params.field >= 0 && params.field < FIELD.length ? params.field : 0;
    return FIELD[f].form === 'trace' ? 1 / FIELD[f].wires : 0.25;
  }
  // Seconds an item takes (the session's planning; the trial log checks it): following wires is quicker than planning.
  function estMs(params) {
    var f = params && isInt(params.field) && params.field >= 0 && params.field < FIELD.length ? params.field : 0, L = FIELD[f];
    return L.form === 'trace' ? 2500 + 600 * L.wires : 6000 + 1000 * (L.n - 5) + 500 * L.detour[0];
  }

  /* ================================================================== the street grid */
  // Geometry of an n-block grid on the plate (plate units): the streets' positions.
  var GRID_M = 22;
  function block(n) { return (PLATE - 2 * GRID_M) / n; }
  function nodeXY(n, id) { var s = block(n), i = id % (n + 1), j = (id - i) / (n + 1); return [GRID_M + s * i, GRID_M + s * j]; }
  function segCount(n) { return 2 * n * (n + 1); }
  // The two ends of segment s (node ids), and its midpoint in grid units.
  function segEnds(n, s) {
    var H = n * (n + 1), N1 = n + 1, i, j;
    if (s < H) { j = floor(s / n); i = s - j * n; return [j * N1 + i, j * N1 + i + 1]; }
    var t = s - H; j = floor(t / N1); i = t - j * N1; return [j * N1 + i, (j + 1) * N1 + i];
  }
  function segMid(n, s) {
    var H = n * (n + 1), N1 = n + 1, i, j;
    if (s < H) { j = floor(s / n); i = s - j * n; return [i + 0.5, j]; }
    var t = s - H; j = floor(t / N1); i = t - j * N1; return [i, j + 0.5];
  }
  function segVertical(n, s) { return s >= n * (n + 1); }
  function hSeg(n, i, j) { return j * n + i; }
  function vSeg(n, i, j) { return n * (n + 1) + j * (n + 1) + i; }
  // Per node: its segments and neighbours (cached per grid size).
  var ADJ = {};
  function adj(n) {
    if (ADJ[n]) return ADJ[n];
    var N1 = n + 1, nn = N1 * N1, out = [];
    for (var id = 0; id < nn; id++) {
      var i = id % N1, j = (id - i) / N1, a = [];
      if (i > 0) a.push(hSeg(n, i - 1, j), id - 1);
      if (i < n) a.push(hSeg(n, i, j), id + 1);
      if (j > 0) a.push(vSeg(n, i, j - 1), id - N1);
      if (j < n) a.push(vSeg(n, i, j), id + N1);
      out.push(a);
    }
    return (ADJ[n] = out);
  }
  // Breadth-first search from src over open segments: distances (blocks, −1 unreachable) and the number of shortest
  // routes to each node (counts: exact as doubles at these sizes, below 2^53).
  function bfs(n, shut, src, withCounts) {
    var A = adj(n), nn = (n + 1) * (n + 1), d = new Array(nn), c = withCounts ? new Array(nn) : null, q = [src], h = 0;
    for (var k = 0; k < nn; k++) { d[k] = -1; if (c) c[k] = 0; }
    d[src] = 0; if (c) c[src] = 1;
    while (h < q.length) {
      var u = q[h++], a = A[u];
      for (var m = 0; m < a.length; m += 2) {
        if (shut[a[m]]) continue;
        var v = a[m + 1];
        if (d[v] < 0) { d[v] = d[u] + 1; q.push(v); }
        if (c && d[v] === d[u] + 1) c[v] += c[u];
      }
    }
    return { d: d, c: c };
  }
  function shutOf(n, closed) { var s = new Array(segCount(n)); for (var k = 0; k < s.length; k++) s[k] = 0; for (var m = 0; m < closed.length; m++) s[closed[m]] = 1; return s; }
  function manhattan(n, a, b) { var N1 = n + 1, ai = a % N1, bi = b % N1; return abs(ai - bi) + abs((a - ai) / N1 - (b - bi) / N1); }

  // The street graph's facts for one layout: the shortest length, and per segment the best route through it (INF when
  // a side is unreachable) and whether it lies on every shortest route (the route counts multiply to the total).
  function analyse(n, closed, start, goal) {
    var shut = shutOf(n, closed), S = bfs(n, shut, start, true), G = bfs(n, shut, goal, true), L = S.d[goal];
    if (L < 0) return null;
    var T = S.c[goal], ns = segCount(n), best = new Array(ns), every = new Array(ns);
    for (var s = 0; s < ns; s++) {
      best[s] = INF; every[s] = false;
      if (shut[s]) continue;
      var e = segEnds(n, s), a = e[0], b = e[1];
      if (S.d[a] < 0 || S.d[b] < 0) continue;
      var ab = S.d[a] + 1 + G.d[b], ba = S.d[b] + 1 + G.d[a];
      best[s] = min(ab, ba);
      if (ab === L && S.c[a] * G.c[b] === T) every[s] = true;
      if (ba === L && S.c[b] * G.c[a] === T) every[s] = true;
    }
    return { L: L, T: T, best: best, every: every, S: S, G: G, shut: shut };
  }

  // One shortest route through the street graph (node ids from the dot to the flag): at each node the next one that
  // keeps the route shortest, going straight on where it can (fewest turns), else the lower node id.
  function routeOf(n, closed, start, goal) {
    var shut = shutOf(n, closed), S = bfs(n, shut, start, false), G = bfs(n, shut, goal, false), L = S.d[goal];
    if (L < 0) return null;
    var A = adj(n), out = [start], u = start, prev = -1;
    for (var step = 0; step < L; step++) {
      var a = A[u], pick = -1, straight = prev >= 0 ? 2 * u - prev : -1;
      for (var m = 0; m < a.length; m += 2) {
        var v = a[m + 1];
        if (shut[a[m]] || S.d[v] !== step + 1 || G.d[v] !== L - step - 1) continue;
        if (v === straight && sameLine(n, prev, u, v)) { pick = v; break; }
        if (pick < 0 || v < pick) pick = v;
      }
      if (pick < 0) return null;
      out.push(pick); prev = u; u = pick;
    }
    return out;
  }
  function sameLine(n, a, b, c) { var N1 = n + 1; return (a % N1 === b % N1 && b % N1 === c % N1) || ((a - a % N1) === (b - b % N1) && (b - b % N1) === (c - c % N1)); }
  // The segment joining two neighbouring nodes.
  function segBetween(n, a, b) {
    var N1 = n + 1, lo = min(a, b), hi = max(a, b), i = lo % N1, j = (lo - i) / N1;
    return hi === lo + 1 ? hSeg(n, i, j) : vSeg(n, i, j);
  }

  /* ---------------------------------------------------------------- route generation */
  // Plate distance between two markers' segment midpoints.
  var MIN_SEP = 48;
  function plateDist(n, s, t) { var a = segMid(n, s), b = segMid(n, t), k = block(n), dx = (a[0] - b[0]) * k, dy = (a[1] - b[1]) * k; return sqrt(dx * dx + dy * dy); }
  function touches(n, s, node) { var e = segEnds(n, s); return e[0] === node || e[1] === node; }

  // A fence: `len` closed segments side by side, their bars in one line. o 0: bars in a row (closing vertical streets
  // between rows j and j + 1); o 1: bars in a column (closing horizontal streets between columns i and i + 1).
  // box (optional, [x0, y0, x1, y1] in grid units): the fence lies across that rectangle (its line between the
  // rectangle's sides, its bars overlapping it), where barriers wall off the streets a straight-ahead reading takes.
  function fence(n, r, len, box) {
    var out = [], o = r.int(0, 1), k, lo, hi;
    if (o === 0) {
      var j = box && box[3] > box[1] ? r.int(box[1], box[3] - 1) : r.int(0, n - 1);
      lo = box ? max(0, box[0] - len + 1) : 0; hi = box ? min(n + 1 - len, box[2]) : n + 1 - len;
      var i0 = r.int(lo, max(lo, hi));
      for (k = 0; k < len; k++) if (i0 + k <= n) out.push(vSeg(n, i0 + k, j));
    } else {
      var i = box && box[2] > box[0] ? r.int(box[0], box[2] - 1) : r.int(0, n - 1);
      lo = box ? max(0, box[1] - len + 1) : 0; hi = box ? min(n + 1 - len, box[3]) : n + 1 - len;
      var j0 = r.int(lo, max(lo, hi));
      for (k = 0; k < len; k++) if (j0 + k <= n) out.push(hSeg(n, i, j0 + k));
    }
    return out;
  }
  // The start and the flag: a street distance in the level's range; on the no-detour level at least two streets apart
  // both ways, so that the gap fence leaves pockets on either side of its gap.
  function ends(n, r, L) {
    var N1 = n + 1;
    for (var t = 0; t < 60; t++) {
      var a = r.int(0, N1 * N1 - 1), b = r.int(0, N1 * N1 - 1);
      if (a === b) continue;
      var ai = a % N1, aj = (a - ai) / N1, bi = b % N1, bj = (b - bi) / N1, dx = abs(ai - bi), dy = abs(aj - bj), m = dx + dy;
      if (m < L.mm[0] || m > L.mm[1]) continue;
      if (L.gap && min(dx, dy) < 2) continue; // a funnel needs room on both sides of its gap
      return [a, b];
    }
    return null;
  }

  // The no-detour level's funnel: a fence right across the start–flag rectangle with one gap, so every shortest route
  // goes through the gap and the streets past it on either side (pockets inside the rectangle) lie off every
  // shortest route: decoys on the straight way.
  function gapFence(n, r, box) {
    var out = [], k, o = box[3] - box[1] >= 2 && (box[2] - box[0] < 2 || r.chance(0.5)) ? 0 : 1;
    if (o === 0) { var j = r.int(box[1], box[3] - 1), gi = r.int(box[0], box[2]); for (k = box[0]; k <= box[2]; k++) if (k !== gi) out.push(vSeg(n, k, j)); }
    else { var i = r.int(box[0], box[2] - 1), gj = r.int(box[1], box[3]); for (k = box[1]; k <= box[3]; k++) if (k !== gj) out.push(hSeg(n, i, k)); }
    return out;
  }
  // One layout: ends, fences, the graph's facts; null unless the detour is the level's and a key can sit somewhere.
  function layout(n, r, L) {
    var e = ends(n, r, L);
    if (!e) return null;
    var nw = r.int(L.walls[0], L.walls[1]), seen = {}, closed = [], a = nodeGrid(n, e[0]), b = nodeGrid(n, e[1]);
    var box = [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])];
    var add = function (f) { for (var k = 0; k < f.length; k++) if (!seen[f[k]]) { seen[f[k]] = 1; closed.push(f[k]); } };
    if (L.gap) add(gapFence(n, r, box));
    for (var w = 0; w < nw; w++) {
      add(fence(n, r, r.int(1, L.wlen), r.chance(L.inside || 0) ? box : null));
    }
    closed.sort(function (x, y) { return x - y; });
    var A = analyse(n, closed, e[0], e[1]);
    if (!A) return null;
    var detour = A.L - manhattan(n, e[0], e[1]);
    if (detour < L.detour[0] || detour > L.detour[1]) return null;
    return { start: e[0], goal: e[1], closed: closed, A: A, detour: detour };
  }

  // Candidates for markers in a layout: the key's (on every shortest route, off both ends), the traps (best + 2) and
  // the far distractors (best + 4 or more), each never touching the dot or the flag.
  // inRect (the no-detour level): distractors only inside the start–flag rectangle, where the key always is (every
  // shortest route stays in it there), so that "inside the rectangle" picks among all four.
  function candidates(n, lay, inRect) {
    var A = lay.A, key = [], trap = [], far = [], a = nodeGrid(n, lay.start), b = nodeGrid(n, lay.goal);
    var x0 = min(a[0], b[0]), x1 = max(a[0], b[0]), y0 = min(a[1], b[1]), y1 = max(a[1], b[1]);
    for (var s = 0; s < A.best.length; s++) {
      if (A.best[s] === INF || touches(n, s, lay.start) || touches(n, s, lay.goal)) continue;
      if (A.every[s]) { key.push(s); continue; }
      if (inRect) { var m = segMid(n, s); if (m[0] < x0 || m[0] > x1 || m[1] < y0 || m[1] > y1) continue; }
      if (A.best[s] === A.L + 2) trap.push(s);
      else if (A.best[s] >= A.L + 4) far.push(s);
    }
    return { key: key, trap: trap, far: far };
  }

  // The cheap rules (R3 §3.4), as features per marker: a rule picks the marker with the lowest (or, inverted, the
  // highest) value. line: distance to the straight line from the dot to the flag; rect: distance outside the
  // rectangle they span (0 inside: on a shortest route if there were no barriers); start, goal: distance to each;
  // centre: to the map's centre (stem-blind: needs no route at all); side: barriers on the marker's side of the line
  // (fewer: the side the route would take); clear: barriers within a block and a half (an open-looking street).
  // Added after the item review of 11 Dec (docs/dev/reviews/RV-items-1.3.md H3), all street distances (Manhattan,
  // midpoint to midpoint, so whole blocks): bar, the nearest closed street (the key sits where a barrier forces the
  // route); barN, closed streets within one block; ends, the nearer of the dot and the flag; open, the open streets at
  // the marker's two crossings.
  var FEATURES = ['line', 'rect', 'start', 'goal', 'centre', 'side', 'clear', 'bar', 'barN', 'ends', 'open'];
  function nodeGrid(n, id) { var N1 = n + 1, i = id % N1; return [i, (id - i) / N1]; }
  function features(n, start, goal, closed, s, shut) {
    var m = segMid(n, s), a = nodeGrid(n, start), b = nodeGrid(n, goal);
    var dx = b[0] - a[0], dy = b[1] - a[1], ll = dx * dx + dy * dy, t = ll > 0 ? ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / ll : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var px = a[0] + t * dx - m[0], py = a[1] + t * dy - m[1];
    var x0 = min(a[0], b[0]), x1 = max(a[0], b[0]), y0 = min(a[1], b[1]), y1 = max(a[1], b[1]);
    var ox = m[0] < x0 ? x0 - m[0] : m[0] > x1 ? m[0] - x1 : 0, oy = m[1] < y0 ? y0 - m[1] : m[1] > y1 ? m[1] - y1 : 0;
    var sx = m[0] - a[0], sy = m[1] - a[1], gx = m[0] - b[0], gy = m[1] - b[1], cx = m[0] - n / 2, cy = m[1] - n / 2;
    var cr = dx * (m[1] - a[1]) - dy * (m[0] - a[0]), mySide = cr > 0 ? 1 : cr < 0 ? -1 : 0, sideCount = 0, near = 0, bar = 2 * n, barN = 0;
    for (var k = 0; k < closed.length; k++) {
      var q = segMid(n, closed[k]), c = dx * (q[1] - a[1]) - dy * (q[0] - a[0]), qs = c > 0 ? 1 : c < 0 ? -1 : 0;
      if (mySide !== 0 && qs === mySide) sideCount++;
      var ex = q[0] - m[0], ey = q[1] - m[1], md = abs(ex) + abs(ey);
      if (ex * ex + ey * ey <= 2.25) near++;
      if (md < bar) bar = md;
      if (md <= 1.0001) barN++;
    }
    var sh = shut || shutOf(n, closed), e = segEnds(n, s), A = adj(n), open = 0;
    for (var w = 0; w < 2; w++) { var aa = A[e[w]]; for (var z = 0; z < aa.length; z += 2) if (!sh[aa[z]]) open++; }
    var mS = abs(m[0] - a[0]) + abs(m[1] - a[1]), mG = abs(m[0] - b[0]) + abs(m[1] - b[1]);
    return { line: sqrt(px * px + py * py), rect: sqrt(ox * ox + oy * oy), start: sqrt(sx * sx + sy * sy), goal: sqrt(gx * gx + gy * gy),
      centre: sqrt(cx * cx + cy * cy), side: mySide === 0 ? closed.length / 2 : sideCount, clear: near, bar: bar, barN: barN, ends: mS < mG ? mS : mG, open: open };
  }
  // The key's share of each rank of a feature (ranks from the lowest value; tied values share their ranks): what a
  // rule "pick the marker at rank r" finds, for r = 1 (the lowest) to 4 (the highest).
  function rankHits(vals, k) {
    var lo = 0, eq = 0;
    for (var i = 0; i < vals.length; i++) { if (vals[i] < vals[k] - 1e-9) lo++; else if (abs(vals[i] - vals[k]) <= 1e-9) eq++; }
    var out = [];
    for (var r = 0; r < vals.length; r++) out.push(r >= lo && r < lo + eq ? 1 / eq : 0);
    return out;
  }
  // A rule's pick over the four markers (ties shared): weights per option.
  function argPick(vals, high) {
    var best = vals[0], k;
    for (k = 1; k < vals.length; k++) if (high ? vals[k] > best + 1e-9 : vals[k] < best - 1e-9) best = vals[k];
    var w = [], cnt = 0;
    for (k = 0; k < vals.length; k++) { var on = abs(vals[k] - best) <= 1e-9; w.push(on ? 1 : 0); if (on) cnt++; }
    return w.map(function (x) { return x / cnt; });
  }
  function routeFeatures(item) {
    var sh = shutOf(item.n, item.closed);
    return item.marks.map(function (s) { return features(item.n, item.start, item.goal, item.closed, s, sh); });
  }

  // Distractors are drawn like the key: each candidate's weight falls with its distance from the key in the rules'
  // features (MATCH: per feature, per unit; a rational kernel, so only + − × ÷), so the four markers look alike to
  // the cheap rules; what is left is evened out by BALANCE.
  var MATCH = { line: 0, rect: 0.3, start: 0.1, goal: 0.1, centre: 0.1, side: 0.15, clear: 0.3, bar: 0, barN: 0.3, ends: 0.15, open: 0 };
  function likeness(f, k) {
    var s = 0;
    for (var i = 0; i < FEATURES.length; i++) { var x = FEATURES[i]; s += MATCH[x] * abs(f[x] - k[x]); }
    return 1 / ((1 + s) * (1 + s));
  }
  // BAL_TABLE[field][traps]: per rule in BAL_RULES order (48 numbers: each feature's four ranks, then typical, odd,
  // hub, loner), the chance of redrawing a marker set when the rule finds the key, weighed by its share of a tie
  // (tieShare); so no rule finds the key much above chance. Tuned by simulation: ten rounds of 400 items per cell and
  // four of 700, each chance moved towards an even pick of 25 percent (docs/dev/progress/P3-S.md); the node test
  // bounds every rule at every level. Wires: TRACE_BAL[field][traps][rule].
  var BAL_TABLE = [null, null,
    /* field 2 */ [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0.35, 0.17, 0, 0, 0.28, 0.23, 0, 0.24, 0, 0.02, 0.21, 0.85, 0, 0, 0.57, 0, 0.17, 0, 0.01, 0, 0, 0, 0, 0, 0, 0.04, 0.26, 0.81, 0.29, 0, 0, 0.19, 0, 0, 0.87, 0, 0, 0, 0.77],
                  [0, 0, 0.07, 0, 0, 0, 0, 0, 0, 0.36, 0.18, 0, 0, 0.4, 0.2, 0, 0.23, 0, 0, 0, 0.77, 0, 0, 0, 0, 0.22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.36, 0.82, 0.14, 0, 0, 0, 0, 0.02, 0.68, 0, 0, 0, 0.04],
                  [0, 0, 0.01, 0, 0, 0, 0, 0, 0, 0.25, 0.04, 0, 0, 0.21, 0.02, 0, 0, 0, 0.01, 0, 0.49, 0.05, 0, 0, 0, 0.01, 0.04, 0, 0, 0, 0, 0.01, 0, 0, 0, 0.45, 0.84, 0.18, 0, 0, 0, 0, 0, 0.38, 0.03, 0, 0.24, 0]],
    /* field 3 */ [[0, 0, 0, 0, 0.95, 0.91, 0.42, 0, 0.62, 0.37, 0.03, 0, 0.63, 0.34, 0, 0, 0.78, 0.11, 0, 0, 0.92, 0, 0, 0.01, 0, 0.22, 0.19, 0, 0, 0, 0, 0, 0, 0.06, 0, 0, 0.54, 0, 0, 0, 0, 0, 0, 0.83, 0, 0.11, 0, 0.1],
                  [0, 0, 0, 0, 0.83, 0.8, 0.3, 0, 0.58, 0.31, 0.01, 0, 0.56, 0.27, 0.02, 0, 0.57, 0.17, 0, 0, 0.88, 0.11, 0, 0, 0, 0.18, 0.16, 0, 0, 0, 0, 0, 0, 0.04, 0, 0, 0.33, 0.04, 0, 0, 0, 0, 0.33, 0.31, 0.02, 0, 0, 0],
                  [0, 0, 0, 0, 0.67, 0.69, 0.25, 0, 0.34, 0.18, 0, 0, 0.36, 0.16, 0, 0, 0.37, 0, 0, 0, 0.76, 0.22, 0, 0, 0, 0.19, 0.21, 0.01, 0.05, 0.05, 0, 0, 0, 0.02, 0, 0, 0.09, 0.02, 0, 0, 0, 0.03, 0, 0.17, 0.18, 0, 0.15, 0]],
    /* field 4 */ [[0, 0, 0.07, 0, 0.94, 0.84, 0.39, 0, 0.58, 0.3, 0, 0, 0.57, 0.38, 0.05, 0, 0.74, 0.19, 0, 0, 0.91, 0, 0, 0.04, 0, 0.23, 0.16, 0, 0, 0, 0, 0, 0.05, 0.04, 0, 0, 0.49, 0.09, 0, 0, 0, 0, 0, 0.78, 0, 0.08, 0, 0],
                  [0.01, 0, 0, 0.02, 0.82, 0.72, 0.27, 0, 0.53, 0.24, 0, 0, 0.54, 0.28, 0, 0, 0.61, 0.17, 0, 0, 0.85, 0.11, 0, 0, 0, 0.19, 0.15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.31, 0.02, 0, 0, 0, 0, 0.3, 0.3, 0, 0, 0, 0],
                  [0, 0, 0, 0.01, 0.66, 0.63, 0.26, 0, 0.35, 0.11, 0, 0, 0.4, 0.1, 0, 0, 0.27, 0, 0, 0, 0.73, 0.15, 0, 0, 0, 0.18, 0.17, 0.13, 0, 0, 0, 0, 0, 0, 0, 0.01, 0.18, 0.01, 0, 0, 0, 0.03, 0, 0.07, 0.15, 0, 0.25, 0]],
    /* field 5 */ [[0, 0, 0, 0, 0.13, 0.27, 0.05, 0, 0.47, 0.27, 0.01, 0, 0.47, 0.27, 0, 0, 0.85, 0.29, 0, 0, 0.87, 0, 0, 0, 0, 0.21, 0.1, 0, 0, 0, 0, 0, 0, 0.02, 0, 0, 0.4, 0.14, 0, 0, 0, 0, 0, 0.66, 0, 0.17, 0, 0.43],
                  [0, 0, 0, 0, 0.15, 0.23, 0.11, 0, 0.4, 0.27, 0, 0, 0.39, 0.21, 0, 0, 0.67, 0.26, 0, 0, 0.61, 0.12, 0, 0, 0, 0.26, 0.16, 0, 0, 0, 0, 0, 0, 0, 0, 0.04, 0.28, 0, 0, 0, 0, 0, 0.21, 0.05, 0.01, 0, 0, 0],
                  [0, 0, 0, 0, 0.17, 0.23, 0, 0, 0.31, 0.18, 0.01, 0, 0.25, 0.15, 0, 0, 0.46, 0.11, 0, 0, 0.22, 0.16, 0, 0, 0, 0.17, 0.19, 0.07, 0.01, 0.01, 0, 0, 0, 0, 0, 0.18, 0.13, 0, 0, 0, 0, 0.07, 0, 0, 0.12, 0, 0.17, 0]],
    /* field 6 */ [[0, 0.03, 0, 0, 0.23, 0.29, 0.1, 0, 0.53, 0.33, 0, 0, 0.51, 0.25, 0, 0, 0.83, 0.24, 0, 0, 0.87, 0, 0, 0, 0, 0.19, 0.08, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.43, 0.16, 0, 0, 0, 0, 0, 0.5, 0, 0.21, 0, 0.32],
                  [0, 0, 0, 0, 0.21, 0.25, 0.04, 0, 0.44, 0.24, 0, 0, 0.44, 0.26, 0.01, 0, 0.57, 0.23, 0, 0, 0.65, 0.08, 0, 0, 0, 0.18, 0.12, 0, 0, 0, 0, 0, 0, 0, 0, 0.06, 0.34, 0.08, 0, 0, 0, 0, 0.11, 0, 0.01, 0, 0.01, 0],
                  [0, 0, 0.01, 0.04, 0.15, 0.15, 0.02, 0, 0.27, 0.09, 0, 0, 0.25, 0.13, 0, 0, 0.32, 0.09, 0, 0, 0.3, 0.12, 0, 0, 0, 0.19, 0.1, 0.09, 0, 0, 0, 0, 0, 0, 0, 0.21, 0.21, 0, 0, 0, 0, 0.07, 0, 0, 0.14, 0, 0.19, 0]],
    /* field 7 */ [[0, 0, 0, 0, 0.01, 0.14, 0.03, 0, 0.48, 0.23, 0, 0, 0.4, 0.21, 0.01, 0, 0.8, 0.33, 0, 0, 0.48, 0, 0, 0.03, 0.02, 0.17, 0.08, 0, 0, 0, 0, 0.02, 0, 0, 0, 0.11, 0.51, 0.1, 0, 0, 0, 0, 0, 0.29, 0, 0.21, 0, 0.42],
                  [0, 0.03, 0, 0, 0.01, 0.16, 0.06, 0, 0.31, 0.14, 0, 0, 0.35, 0.19, 0, 0, 0.61, 0.33, 0, 0, 0, 0.01, 0, 0, 0, 0.17, 0.13, 0.02, 0, 0, 0, 0, 0, 0, 0, 0.16, 0.28, 0.03, 0, 0, 0, 0, 0.07, 0, 0, 0, 0.02, 0],
                  [0, 0, 0, 0, 0.05, 0.1, 0.05, 0, 0.19, 0.05, 0, 0, 0.22, 0.08, 0.01, 0, 0.4, 0.1, 0, 0, 0, 0.17, 0.08, 0, 0, 0.15, 0.21, 0.1, 0, 0, 0, 0, 0, 0, 0, 0.38, 0.15, 0, 0, 0, 0, 0.06, 0, 0, 0.15, 0, 0.1, 0]],
  ];
  // The rules a marker set is checked against, in BAL_TABLE's order: per feature its four ranks, then typical, odd,
  // hub and loner (stem-blind: lib.solvers).
  var BAL_RULES = [];
  FEATURES.forEach(function (f) { BAL_RULES.push(f, f + '2', f + '3', f + 'Far'); });
  BAL_RULES.push('typical', 'odd', 'hub', 'loner');
  // The rules a planted barrier can change (the barrier features, and the two that read every feature).
  var BY_BARRIER = { side: 1, clear: 1, bar: 1, barN: 1 }, PLANTED = BAL_RULES.map(function (k, i) {
    return i >= FEATURES.length * 4 ? (k === 'typical' || k === 'odd') : !!BY_BARRIER[FEATURES[floor(i / 4)]];
  });
  var BALANCE = [];
  function balanceOf(f, t) {
    if (!BALANCE[f]) BALANCE[f] = [];
    if (!BALANCE[f][t]) {
      var row = BAL_TABLE[f] ? BAL_TABLE[f][t] : null, b = [];
      for (var k = 0; k < BAL_RULES.length; k++) b.push(row && isNum(row[k]) ? row[k] : 0);
      BALANCE[f][t] = b;
    }
    return BALANCE[f][t];
  }
  // What each rule in BAL_RULES gives the marker at index 0 of a set (the key, before the slots are dealt).
  function ruleHits(n, set, F) {
    var out = [];
    for (var i = 0; i < FEATURES.length; i++) {
      var f = FEATURES[i], h = rankHits(F.map(function (x) { return x[f]; }), 0);
      out.push(h[0], h[1], h[2], h[3]);
    }
    var fv = spread(F.map(function (x) { return FEATURES.map(function (f) { return x[f] / (SCALE[f] || n); }); }));
    var pv = spread(set.map(function (s) { return segMid(n, s); }));
    out.push(argPick(fv, false)[0], argPick(fv, true)[0], argPick(pv, false)[0], argPick(pv, true)[0]);
    return out;
  }
  // Wires: per field and near-miss level, per rule, the chance of redrawing a wire set when the rule finds the key
  // (tuned by simulation as BAL_TABLE: seven rounds of 400 items per cell, towards chance).
  var TRACE_BAL = [
    [{ sameRank: 0, headed: 0.04, arrives: 0.35, midway: 0.21, firstCross: 0.12 }, { sameRank: 0, headed: 0.03, arrives: 0, midway: 0, firstCross: 0 }, { sameRank: 0.01, headed: 0.03, arrives: 0, midway: 0, firstCross: 0 }],
    [{ sameRank: 0.14, headed: 0.08, arrives: 0.37, midway: 0.25, firstCross: 0.09 }, { sameRank: 0, headed: 0.01, arrives: 0, midway: 0, firstCross: 0 }, { sameRank: 0.02, headed: 0.03, arrives: 0, midway: 0, firstCross: 0.01 }],
  ];
  function traceBalance(r, field, it, polys) {
    var S = traceSolvers(it, polys), B = TRACE_BAL[field] || {};
    if (Array.isArray(B)) B = B[it.traps] || {};
    for (var name in B) if (B[name] > 0 && S[name][it.key] > 0 && r.chance(B[name] * S[name][it.key])) return true;
    return false;
  }
  // A rule that ties the key with others finds it that share of the time; the redraw weighs a tie of two nearly as a
  // sole pick (a rule that ties the key with one other marker on most items would still find it half the time).
  function tieShare(x) { return x >= 0.99 ? 1 : x >= 0.49 ? 0.8 : x >= 0.32 ? 0.45 : 0; }
  var MARK_TRIES = 24;
  function drawWeighted(r, list, w) {
    var tot = 0, k;
    for (k = 0; k < list.length; k++) tot += w[k];
    var x = r.float(0, tot);
    for (k = 0; k < list.length; k++) { x -= w[k]; if (x < 0) return k; }
    return list.length - 1;
  }

  // The line rank by construction: R, drawn evenly from 0 to 3 once per item (buildRoute), is how many distractors lie
  // nearer the straight line from the dot to the flag than the key does, so "the letter nearest the line" and each rank
  // after it find the key a quarter of the time (a layout that cannot give R is dropped, never R redrawn); each slot
  // draws from the candidates of its kind (trap or far) on its side of the key.
  function chooseMarks(n, r, lay, cand, p, R) {
    var start = lay.start, goal = lay.goal, closed = lay.closed, traps = p.traps, B = balanceOf(p.field, p.traps);
    var fc = {}, sh = lay.A.shut, featureOf = function (s) { return fc[s] || (fc[s] = features(n, start, goal, closed, s, sh)); };
    // per key, per kind (trap or far) and side of the line: the candidates (as open at their crossings as the key where
    // the layout has such streets on that side) and their weights, built once
    var byKey = {};
    function pool(key, fk, kind, side) {
      var c = byKey[key] || (byKey[key] = {}), id = kind + side;
      if (c[id]) return c[id];
      var list = (kind === 'trap' ? cand.trap : cand.far).filter(function (s) {
        var d = featureOf(s).line - fk.line;
        return side < 0 ? d < -1e-9 : d > 1e-9;
      });
      // as open at its crossings as the key (RV-items-1.3: the key's crossings are open, a pocket's or the border's are
      // not, so "the letter with the most open streets" found it), when the layout has such streets on this side
      var open = list.filter(function (s) { return featureOf(s).open === fk.open; });
      if (open.length) list = open;
      return (c[id] = { list: list, w: list.map(function (s) { return likeness(featureOf(s), fk); }) });
    }
    for (var t = 0; t < MARK_TRIES; t++) {
      var key = cand.key[r.int(0, cand.key.length - 1)], set = [key], ok = true, fk = featureOf(key);
      var sides = r.shuffle([0, 1, 2].map(function (q) { return q < R ? -1 : 1; }));
      for (var q = 0; q < 3 && ok; q++) {
        var P = pool(key, fk, q < traps ? 'trap' : 'far', sides[q]), list = P.list, w = P.w, got = -1;
        if (!list.length) { ok = false; break; }
        for (var u = 0; u < 12 && got < 0; u++) {
          var s = list[drawWeighted(r, list, w)], fine = true;
          for (var v = 0; v < set.length; v++) if (set[v] === s || plateDist(n, set[v], s) < MIN_SEP) { fine = false; break; }
          if (fine) got = s;
        }
        if (got < 0) ok = false; else set.push(got);
      }
      if (!ok) continue;
      STATS.sets++;
      // the cheap rules on this set (the key first here; slots are dealt after): every rank of every feature, and the
      // four stem-blind rules over the letters alone. First those a planted barrier cannot change (it never touches a
      // letter's crossing), so a set they redraw costs no planting; then the barrier rules on the planted map.
      var H0 = ruleHits(n, set, set.map(featureOf)), redraw = false, q2;
      for (q2 = 0; q2 < H0.length && !redraw; q2++) if (!PLANTED[q2] && H0[q2] > 0 && B[q2] > 0 && r.chance(B[q2] * tieShare(H0[q2]))) redraw = true;
      if (redraw) continue; // a plain rejection: when every try is redrawn, the layout is dropped (never a biased keep)
      var planted = plant(n, r, lay, set, traps), pl = planted.closed, psh = planted.A.shut;
      var H = pl === closed ? H0 : ruleHits(n, set, set.map(function (s) { return features(n, start, goal, pl, s, psh); }));
      for (q2 = 0; q2 < H.length && !redraw; q2++) if (PLANTED[q2] && H[q2] > 0 && B[q2] > 0 && r.chance(B[q2] * tieShare(H[q2]))) redraw = true;
      if (redraw) continue;
      return { set: set, closed: pl, A: planted.A };
    }
    return null;
  }

  // RV-items-1.3 H3: the key sits where a barrier forces the route, so "the letter beside a barrier" found it. Each
  // distractor more than a block from any barrier gets one, a block away and parallel to its street (never touching its
  // crossings, so they stay open, as the key's do: a gap in a fence looks the same), kept only when the map's answer
  // stays as it was: the same shortest length, the key still on every shortest route, each distractor still off them
  // with its near-miss class (two blocks longer, or four or more) unchanged.
  function plant(n, r, lay, set, traps) {
    var closed = lay.closed, A = lay.A, L = A.L;
    for (var q = 1; q < set.length; q++) {
      var d = set[q], f = features(n, lay.start, lay.goal, closed, d, A.shut);
      if (f.bar <= 1) continue;
      var opts = r.shuffle(parallels(n, d));
      for (var k = 0; k < opts.length; k++) {
        var c = opts[k];
        if (A.shut[c] || set.indexOf(c) >= 0 || touches(n, c, lay.start) || touches(n, c, lay.goal)) continue;
        // never at a letter's crossing (each letter's crossings keep their open streets)
        var ce = segEnds(n, c), atMark = false;
        for (var mm = 0; mm < set.length && !atMark; mm++) if (touches(n, set[mm], ce[0]) || touches(n, set[mm], ce[1])) atMark = true;
        if (atMark) continue;
        STATS.plants++;
        var trial = closed.concat([c]).sort(function (x, y) { return x - y; }), B = analyse(n, trial, lay.start, lay.goal);
        if (!B || B.L !== L || !B.every[set[0]]) continue;
        var fine = true;
        for (var m = 1; m < set.length && fine; m++) {
          var was = A.best[set[m]], now = B.best[set[m]];
          if (now === INF || (was === L + 2) !== (now === L + 2) || now <= L) fine = false;
        }
        if (!fine) continue;
        closed = trial; A = B;
        break;
      }
    }
    return { closed: closed, A: A };
  }
  // The two streets parallel to segment s, a block to either side.
  function parallels(n, s) {
    var out = [], H = n * (n + 1);
    if (s < H) { var j = floor(s / n), i = s - j * n; if (j > 0) out.push(hSeg(n, i, j - 1)); if (j < n) out.push(hSeg(n, i, j + 1)); }
    else { var t = s - H, jj = floor(t / (n + 1)), ii = t - jj * (n + 1); if (ii > 0) out.push(vSeg(n, ii - 1, jj)); if (ii < n) out.push(vSeg(n, ii + 1, jj)); }
    return out;
  }

  var ROUTE_TRIES = 400; // layouts per attempt (each a few microseconds to a fraction of a millisecond)
  function buildRoute(r, p) {
    var L = FIELD[p.field], n = L.n, R = r.int(0, 3);
    for (var t = 0; t < ROUTE_TRIES; t++) {
      var lay = layout(n, r, L);
      if (!lay) continue;
      STATS.layouts++;
      var cand = candidates(n, lay, !!L.inRect);
      if (!cand.key.length || cand.trap.length < p.traps || cand.far.length < 3 - p.traps) continue;
      var got = chooseMarks(n, r, lay, cand, p, R);
      if (!got) continue;
      var set = got.set;
      lay = { start: lay.start, goal: lay.goal, closed: got.closed, A: got.A, detour: lay.detour };
      // deal the slots: the key's slot uniform, the distractors in random order
      var slot = r.int(0, 3), rest = r.shuffle(set.slice(1)), marks = [];
      for (var k = 0, q = 0; k < 4; k++) marks.push(k === slot ? set[0] : rest[q++]);
      var route = routeOf(n, lay.closed, lay.start, lay.goal);
      if (!route) continue;
      return {
        n: n, start: lay.start, goal: lay.goal, closed: lay.closed, marks: marks, key: slot,
        length: lay.A.L, detour: lay.detour, best: marks.map(function (s) { return lay.A.best[s]; }), route: route,
      };
    }
    return null;
  }

  /* ================================================================== wires */
  // The plate: start terminals on the left (numbered), end terminals on the right (lettered), evenly spaced; each wire
  // leaves and reaches its terminal along a short straight stub, then runs as a smooth curve (cubic Hermite pieces
  // through its interior points, Catmull–Rom tangents, level at both stubs) between X0 + STUB and X1 − STUB.
  var TRACE = { x0: 34, x1: 286, stub: 12, y0: 40, y1: 280, lo: 18, hi: 302, inLo: 26, inHi: 294, samples: 14 };
  var COS35 = 0.8191520442889918;   // the smallest crossing angle (R2 §5.2: ropes legible at 35° or more)
  var CROSS_SEP = 20;               // crossings at least this far apart (plate units)
  var THIRD = 14;                   // no third wire within this distance of a crossing
  function termY(n, k) { return TRACE.y0 + (TRACE.y1 - TRACE.y0) * k / (n - 1); }
  // A wire's knots: [x, y] from the start stub's end to the end stub's start.
  function knots(n, w) {
    var xa = TRACE.x0 + TRACE.stub, xb = TRACE.x1 - TRACE.stub, m = w.ys.length, out = [[xa, termY(n, w.s)]];
    for (var k = 0; k < m; k++) out.push([xa + (xb - xa) * (k + 1) / (m + 1), w.ys[k]]);
    out.push([xb, termY(n, w.e)]);
    return out;
  }
  // Tangents at the knots: level at both ends, Catmull–Rom between.
  function tangents(P) {
    var m = P.length, T = [], h = P[1][0] - P[0][0];
    for (var k = 0; k < m; k++) {
      if (k === 0 || k === m - 1) T.push([h, 0]);
      else T.push([(P[k + 1][0] - P[k - 1][0]) / 2, (P[k + 1][1] - P[k - 1][1]) / 2]);
    }
    return T;
  }
  // The wire as Bézier pieces [x0, y0, c1x, c1y, c2x, c2y, x1, y1] (what the view draws), stubs not included.
  function bezier(n, w) {
    var P = knots(n, w), T = tangents(P), out = [];
    for (var k = 0; k + 1 < P.length; k++) {
      out.push([P[k][0], P[k][1], P[k][0] + T[k][0] / 3, P[k][1] + T[k][1] / 3, P[k + 1][0] - T[k + 1][0] / 3, P[k + 1][1] - T[k + 1][1] / 3, P[k + 1][0], P[k + 1][1]]);
    }
    return out;
  }
  // The wire sampled as a polyline, stubs included (the validator's and the solvers' model).
  function polyline(n, w, per) {
    var B = bezier(n, w), q = per || TRACE.samples, xs = [TRACE.x0], ys = [termY(n, w.s)];
    for (var k = 0; k < B.length; k++) {
      var b = B[k];
      for (var i = 0; i <= q; i++) {
        if (k > 0 && i === 0) continue;
        var t = i / q, u = 1 - t, a0 = u * u * u, a1 = 3 * u * u * t, a2 = 3 * u * t * t, a3 = t * t * t;
        xs.push(a0 * b[0] + a1 * b[2] + a2 * b[4] + a3 * b[6]);
        ys.push(a0 * b[1] + a1 * b[3] + a2 * b[5] + a3 * b[7]);
      }
    }
    xs.push(TRACE.x1); ys.push(termY(n, w.e));
    return { x: xs, y: ys };
  }
  // Crossings of two polylines: points with the segments' indices and the cosine of the angle between them.
  function crossings(A, B) {
    var out = [];
    for (var i = 0; i + 1 < A.x.length; i++) {
      var ax = A.x[i], ay = A.y[i], bx = A.x[i + 1], by = A.y[i + 1];
      var axmin = min(ax, bx), axmax = max(ax, bx), aymin = min(ay, by), aymax = max(ay, by);
      for (var j = 0; j + 1 < B.x.length; j++) {
        var cx = B.x[j], cy = B.y[j], dx = B.x[j + 1], dy = B.y[j + 1];
        if (max(cx, dx) < axmin || min(cx, dx) > axmax || max(cy, dy) < aymin || min(cy, dy) > aymax) continue;
        var rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
        if (den === 0) continue;
        var t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
        if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
        var cos = abs(rx * sx + ry * sy) / sqrt((rx * rx + ry * ry) * (sx * sx + sy * sy));
        out.push({ x: ax + t * rx, y: ay + t * ry, i: i, j: j, cos: cos });
      }
    }
    return out;
  }
  // The distance from a point to a polyline.
  function distTo(P, x, y) {
    var best = INF;
    for (var i = 0; i + 1 < P.x.length; i++) {
      var ax = P.x[i], ay = P.y[i], rx = P.x[i + 1] - ax, ry = P.y[i + 1] - ay, ll = rx * rx + ry * ry;
      var t = ll > 0 ? ((x - ax) * rx + (y - ay) * ry) / ll : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = ax + t * rx - x, ey = ay + t * ry - y, d = ex * ex + ey * ey;
      if (d < best) best = d;
    }
    return sqrt(best);
  }
  // The rules for one pair of wires: every crossing at 35° or more, and apart where they do not cross: every sample
  // of either wire is `gap` or more from the other, unless it lies near one of their crossings (within twice the gap:
  // at 35° two strands part by the gap within 1.75 gaps). Returns the crossings, or a fault.
  function pairFaults(Pa, Pb, gap, names) {
    var X = crossings(Pa, Pb), c, k;
    for (c = 0; c < X.length; c++) if (X[c].cos > COS35) return { fault: names + ' cross at under 35°' };
    var sides = [[Pa, Pb], [Pb, Pa]];
    for (var s = 0; s < 2; s++) {
      var P = sides[s][0], Q = sides[s][1];
      for (k = 0; k < P.x.length; k++) {
        if (distTo(Q, P.x[k], P.y[k]) >= gap) continue;
        var near = false;
        for (c = 0; c < X.length && !near; c++) { var ex = P.x[k] - X[c].x, ey = P.y[k] - X[c].y; if (ex * ex + ey * ey <= 4 * gap * gap) near = true; }
        if (!near) return { fault: names + ' run closer than ' + gap };
      }
    }
    return { X: X };
  }
  function inPlate(P) { for (var k = 0; k < P.y.length; k++) if (P.y[k] < TRACE.lo || P.y[k] > TRACE.hi) return false; return true; }
  // A wire added to a set that keeps every rule: null, or what fails. state.cross holds the set's crossings
  // ({ x, y, a, b }); on success the new wire's crossings are added to it.
  function addWire(polys, k, gap, state) {
    var P = polys[k], fresh = [], a, c;
    if (!inPlate(P)) return 'wire ' + (k + 1) + ' leaves the plate';
    for (a = 0; a < polys.length; a++) {
      if (a === k || !polys[a]) continue;
      var r = pairFaults(P, polys[a], gap, 'two wires');
      if (r.fault) return r.fault;
      for (c = 0; c < r.X.length; c++) fresh.push({ x: r.X[c].x, y: r.X[c].y, a: a, b: k });
    }
    var all = state.cross;
    for (var i = 0; i < fresh.length; i++) {
      var f = fresh[i];
      for (var j = 0; j < all.length; j++) { var dx = f.x - all[j].x, dy = f.y - all[j].y; if (dx * dx + dy * dy < CROSS_SEP * CROSS_SEP) return 'two crossings closer than ' + CROSS_SEP; }
      for (j = 0; j < i; j++) { var ex = f.x - fresh[j].x, ey = f.y - fresh[j].y; if (ex * ex + ey * ey < CROSS_SEP * CROSS_SEP) return 'two crossings closer than ' + CROSS_SEP; }
      for (a = 0; a < polys.length; a++) if (polys[a] && a !== f.a && a !== k && distTo(polys[a], f.x, f.y) < THIRD) return 'a third wire passes a crossing';
    }
    // the new wire must not pass the crossings already there
    for (j = 0; j < all.length; j++) if (all[j].a !== k && all[j].b !== k && distTo(P, all[j].x, all[j].y) < THIRD) return 'a third wire passes a crossing';
    state.cross = all.concat(fresh);
    return null;
  }
  // Every rule a set of wires must meet (the validator's check, built afresh): null, or what fails.
  function wireFaults(n, polys, gap) {
    var state = { cross: [] }, part = [];
    for (var k = 0; k < polys.length; k++) part.push(null);
    for (k = 0; k < polys.length; k++) {
      part[k] = polys[k];
      var f = addWire(part, k, gap, state);
      if (f) return f.replace('wire ' + (k + 1), 'wire ' + (k + 1));
    }
    return null;
  }
  function crossCount(polys, w) {
    var c = 0;
    for (var k = 0; k < polys.length; k++) if (k !== w) c += crossings(polys[w], polys[k]).length;
    return c;
  }
  // The asked wire's crossings by angle: { all, shallow (under 50°), steep (55° or more) }.
  var COS50 = 0.6427876096865394, COS55 = 0.5735764363510462;
  function crossAngles(polys, w) {
    var out = { all: 0, shallow: 0, steep: 0 };
    for (var k = 0; k < polys.length; k++) {
      if (k === w) continue;
      var X = crossings(polys[w], polys[k]);
      for (var c = 0; c < X.length; c++) { out.all++; if (X[c].cos > COS50) out.shallow++; if (X[c].cos <= COS55) out.steep++; }
    }
    return out;
  }
  // The near-miss level on wires: none (every crossing on the asked wire at 55° or more) or at least t shallow ones.
  function nearOk(A, t, crossMin) { return A.all >= crossMin && (t === 0 ? A.steep === A.all : A.shallow >= t); }

  var WIRE_TRIES = 80, SET_TRIES = 40;
  function buildTrace(r, p) {
    var L = FIELD[p.field], n = L.wires;
    for (var t = 0; t < SET_TRIES; t++) {
      var perm = r.shuffle(range(n)), wires = [], polys = [], ok = true, state = { cross: [] };
      for (var k = 0; k < n; k++) { wires.push(null); polys.push(null); }
      // wires one at a time in a random order, each redrawn until it keeps every rule with those before it
      var order = r.shuffle(range(n));
      for (var o = 0; o < n && ok; o++) {
        var s = order[o], got = null;
        for (var u = 0; u < WIRE_TRIES && !got; u++) {
          var ys = [];
          for (k = 0; k < L.inner; k++) ys.push(r1(r.float(TRACE.inLo, TRACE.inHi)));
          var w = { s: s, e: perm[s], ys: ys };
          polys[s] = polyline(n, w);
          if (addWire(polys, s, L.gap, state) === null) got = w; else polys[s] = null;
        }
        if (!got) ok = false; else wires[s] = got;
      }
      if (!ok) continue;
      // the asked wire: one of those that cross others at least crossMin times, at the near-miss level's angles
      var fit = [];
      for (k = 0; k < n; k++) if (nearOk(crossAngles(polys, k), p.traps, L.crossMin)) fit.push(k);
      if (!fit.length) continue;
      var ask = fit[r.int(0, fit.length - 1)];
      if (traceBalance(r, p.field, { n: n, wires: wires, ask: ask, key: perm[ask], traps: p.traps }, polys)) continue;
      return { n: n, wires: wires, ask: ask, key: perm[ask] };
    }
    return null;
  }
  function range(n) { var a = []; for (var k = 0; k < n; k++) a.push(k); return a; }

  /* ================================================================== generate */
  var STATS = { attempts: 0, fallbacks: 0, layouts: 0, sets: 0, plants: 0 };
  function assemble(rng, p, body) {
    // task: the form, so the player's goal line asks the right question (learn.goals; play.js goalOf)
    var form = FIELD[p.field].form, item = { ex: 'routes', form: form, task: form, params: { field: p.field, traps: p.traps }, seed: rng.seed, answer: 'choice' };
    for (var k in body) if (Object.prototype.hasOwnProperty.call(body, k)) item[k] = body[k];
    item.nOptions = form === 'trace' ? body.n : 4;
    return item;
  }
  function attempt(rng, p) {
    STATS.attempts++;
    var body = FIELD[p.field].form === 'trace' ? buildTrace(rng, p) : buildRoute(rng, p);
    return body ? assemble(rng, p, body) : null;
  }
  function generate(rng, params) {
    var p = norm(params);
    for (var i = 0; i < 50; i++) {
      var r = i === 0 ? rng : rng.fork('retry' + i), it = attempt(r, p);
      if (it && validate(it) === true) { if (i > 0) it.seed = rng.seed; return it; }
    }
    STATS.fallbacks++;
    return fallbackItem(p, rng.seed);
  }
  // The fallback: a fixed seed chain per combination, searched until an item validates (the node test runs it for
  // every combination); the item keeps the asked seed and says it is a fallback (the player voids it, rule 7).
  var FB = {};
  function fallbackItem(params, seed) {
    var p = norm(params), key = p.field + ':' + p.traps, it = FB[key] ? JSON.parse(FB[key]) : null;
    for (var k = 0; !it && k < 400; k++) {
      var c = attempt(PX.rng(PX.rng.hash('routes-fallback', p.field, p.traps, k)), p);
      if (c && validate(c) === true) { it = c; FB[key] = JSON.stringify(c); }
    }
    if (!it) throw new Error('Routes: no fallback item for ' + key);
    it.seed = isNum(seed) ? seed : 0;
    it.fallback = true;
    return it;
  }

  /* ================================================================== validate */
  function sortedUnique(a, lim) {
    if (!Array.isArray(a)) return false;
    for (var k = 0; k < a.length; k++) { if (!isInt(a[k]) || a[k] < 0 || a[k] >= lim) return false; if (k && a[k] <= a[k - 1]) return false; }
    return true;
  }
  function checkRoute(item, L) {
    var n = item.n;
    if (n !== L.n) return 'the map size is not the level\'s';
    var nn = (n + 1) * (n + 1), ns = segCount(n);
    if (!isInt(item.start) || !isInt(item.goal) || item.start < 0 || item.goal < 0 || item.start >= nn || item.goal >= nn || item.start === item.goal) return 'the dot and the flag must be two intersections';
    if (!sortedUnique(item.closed, ns)) return 'closed segments must be distinct, ascending segment ids';
    var mk = item.marks;
    if (!Array.isArray(mk) || mk.length !== 4 || item.nOptions !== 4) return 'four markers';
    var shut = shutOf(n, item.closed);
    for (var a = 0; a < 4; a++) {
      if (!isInt(mk[a]) || mk[a] < 0 || mk[a] >= ns) return 'marker ' + a + ' is not a segment';
      if (shut[mk[a]]) return 'marker ' + a + ' sits on a closed segment';
      if (touches(n, mk[a], item.start) || touches(n, mk[a], item.goal)) return 'marker ' + a + ' touches the dot or the flag';
      for (var b = 0; b < a; b++) {
        if (mk[a] === mk[b]) return 'two markers on one segment';
        if (plateDist(n, mk[a], mk[b]) < MIN_SEP - 1e-9) return 'markers ' + b + ' and ' + a + ' closer than ' + MIN_SEP;
      }
    }
    // the street graph again, from the closed list alone
    var S = bfs(n, shut, item.start, false), G = bfs(n, shut, item.goal, false), len = S.d[item.goal];
    if (len < 0) return 'the flag cannot be reached';
    if (item.length !== len) return 'the stored length is not the shortest route\'s (' + len + ')';
    var det = len - manhattan(n, item.start, item.goal);
    if (item.detour !== det || det < L.detour[0] || det > L.detour[1]) return 'the detour (' + det + ') is not the level\'s';
    var traps = 0;
    for (a = 0; a < 4; a++) {
      var e = segEnds(n, mk[a]), u = e[0], v = e[1];
      var bt = S.d[u] < 0 || S.d[v] < 0 ? INF : min(S.d[u] + 1 + G.d[v], S.d[v] + 1 + G.d[u]);
      if (!Array.isArray(item.best) || item.best[a] !== bt) return 'the stored best route through marker ' + a + ' is wrong';
      if (a === item.key) {
        if (bt !== len) return 'the key is on no shortest route';
        // on every shortest route: with its segment closed, the shortest route is longer (or gone)
        var shut2 = shut.slice(); shut2[mk[a]] = 1;
        var d2 = bfs(n, shut2, item.start, false).d[item.goal];
        if (d2 >= 0 && d2 <= len) return 'a shortest route avoids the key';
      } else {
        if (bt === INF) return 'marker ' + a + ' cannot be reached';
        if (bt <= len) return 'marker ' + a + ' (not the key) is on a shortest route';
        if ((bt - len) % 2 !== 0) return 'parity: a route through marker ' + a + ' differs from the shortest by an odd number';
        if (bt === len + 2) traps++;
      }
    }
    if (traps !== item.params.traps) return 'near misses: ' + traps + ', the level asks ' + item.params.traps;
    // the stored route: from the dot to the flag along open segments, shortest, through the key
    var R = item.route;
    if (!Array.isArray(R) || R.length !== len + 1 || R[0] !== item.start || R[len] !== item.goal) return 'the stored route is not a shortest route';
    var through = false;
    for (var k = 0; k + 1 < R.length; k++) {
      if (!isInt(R[k + 1]) || R[k + 1] < 0 || R[k + 1] >= nn || manhattan(n, R[k], R[k + 1]) !== 1) return 'the stored route jumps';
      var sg = segBetween(n, R[k], R[k + 1]);
      if (shut[sg]) return 'the stored route crosses a barrier';
      if (sg === mk[item.key]) through = true;
    }
    if (!through) return 'the stored route misses the key';
    return true;
  }
  function checkTrace(item, L) {
    var n = item.n;
    if (n !== L.wires || item.nOptions !== n) return 'the number of wires is not the level\'s';
    if (!Array.isArray(item.wires) || item.wires.length !== n) return 'one wire per terminal';
    if (!isInt(item.ask) || item.ask < 0 || item.ask >= n) return 'the asked wire is not a wire';
    var ends = {}, polys = [];
    for (var k = 0; k < n; k++) {
      var w = item.wires[k];
      if (!w || w.s !== k || !isInt(w.e) || w.e < 0 || w.e >= n || ends[w.e]) return 'wires must run from each start to a different end';
      ends[w.e] = 1;
      if (!Array.isArray(w.ys) || w.ys.length !== L.inner || !w.ys.every(function (y) { return isNum(y) && y >= TRACE.inLo && y <= TRACE.inHi; })) return 'wire ' + (k + 1) + ': control points out of range';
      polys.push(polyline(n, w));
    }
    // endpoints on their terminals (the sampled curves themselves, not the stored indices)
    for (k = 0; k < n; k++) {
      var P = polys[k], last = P.x.length - 1;
      if (P.x[0] !== TRACE.x0 || P.y[0] !== termY(n, k) || P.x[last] !== TRACE.x1 || abs(P.y[last] - termY(n, item.wires[k].e)) > 1e-9) return 'wire ' + (k + 1) + ' does not join its terminals';
    }
    var f = wireFaults(n, polys, L.gap);
    if (f) return f;
    var A = crossAngles(polys, item.ask);
    if (A.all < L.crossMin) return 'the asked wire crosses too few others';
    if (!nearOk(A, item.params.traps, L.crossMin)) return 'near misses: the asked wire\'s crossings are not at the level\'s angles';
    // the key: the end the asked wire's curve reaches
    var Pa = polys[item.ask], ya = Pa.y[Pa.y.length - 1], kk = -1;
    for (k = 0; k < n; k++) if (abs(termY(n, k) - ya) < 1e-6) kk = k;
    if (item.key !== kk) return 'the key is not the asked wire\'s end';
    return true;
  }
  function check(item) {
    if (!item || typeof item !== 'object' || item.ex !== 'routes') return 'not a routes item';
    var p = item.params;
    if (!p || clampInt(p.field, FIELD.length) < 0 || clampInt(p.traps, TRAPS.length) < 0) return 'params out of range';
    var L = FIELD[p.field];
    if (item.form !== L.form || item.task !== L.form) return 'the form is not the level\'s';
    if (item.answer !== 'choice') return 'answer must be "choice"';
    if (!isInt(item.key) || item.key < 0 || item.key >= item.nOptions) return 'the key is not an option';
    return L.form === 'trace' ? checkTrace(item, L) : checkRoute(item, L);
  }
  function validate(item) {
    try { return check(item); } catch (e) { return 'validate threw: ' + (e && e.message); }
  }

  /* ================================================================== score */
  function score(item, response) {
    var n = item && isInt(item.nOptions) ? item.nOptions : 4;
    if (!item || !isInt(response) || response < 0 || response >= n) return { correct: false, value: null, detail: { invalid: true } };
    var right = response === item.key;
    if (item.form === 'route') {
      var extra = Array.isArray(item.best) && isNum(item.best[response]) ? item.best[response] - item.length : null;
      return { correct: right, value: extra, detail: { extra: extra, length: item.length } };
    }
    return { correct: right, value: right ? 0 : null, detail: {} };
  }

  /* ================================================================== the cheap rules */
  // Each gives a weight per option (ties shared): the share of the time it would pick each.
  function traceY(P, x) {
    for (var i = 0; i + 1 < P.x.length; i++) {
      if ((P.x[i] - x) * (P.x[i + 1] - x) <= 0 && P.x[i + 1] !== P.x[i]) { var t = (x - P.x[i]) / (P.x[i + 1] - P.x[i]); return P.y[i] + t * (P.y[i + 1] - P.y[i]); }
    }
    return P.y[P.y.length - 1];
  }
  function nearestEnd(n, y) { var vals = []; for (var k = 0; k < n; k++) vals.push(abs(termY(n, k) - y)); return argPick(vals, false); }
  var TRACE_RULES = ['sameRank', 'headed', 'arrives', 'midway', 'firstCross'];
  function traceSolvers(item, given) {
    var n = item.n, polys = given || item.wires.map(function (w) { return polyline(n, w); }), P = polys[item.ask];
    var xa = TRACE.x0 + TRACE.stub, xb = TRACE.x1 - TRACE.stub, span = xb - xa, out = {};
    var same = []; for (var k = 0; k < n; k++) same.push(k === item.ask ? 1 : 0);
    out.sameRank = same;                                         // straight across: the same rank
    // headed: the line from the stub's end through the wire a quarter of the way along, carried on to the far side
    var x1 = xa + 0.25 * span, y0 = termY(n, item.ask), y1 = traceY(P, x1);
    out.headed = nearestEnd(n, y0 + (y1 - y0) * (TRACE.x1 - xa) / (x1 - xa));
    // arrives: for each end, its wire's last quarter carried back to the left side; the end whose line lands nearest
    // the asked start
    var back = [];
    for (k = 0; k < n; k++) {
      var w = indexByEnd(item.wires, k), Q = polys[w], xe = xb - 0.25 * span, ye = traceY(Q, xe), yt = termY(n, k);
      back.push(abs(yt + (ye - yt) * (xb - TRACE.x0) / (xb - xe) - termY(n, item.ask)));
    }
    out.arrives = argPick(back, false);
    out.midway = nearestEnd(n, traceY(P, (TRACE.x0 + TRACE.x1) / 2)); // where the wire is halfway across
    // firstCross: follow the wire to its first crossing, then straight across from there
    var X = [];
    for (k = 0; k < n; k++) if (k !== item.ask) X = X.concat(crossings(P, polys[k]));
    X.sort(function (a, b) { return a.i - b.i || a.x - b.x; });
    out.firstCross = X.length ? nearestEnd(n, X[0].y) : same.slice();
    return out;
  }
  function indexByEnd(ws, e) { for (var k = 0; k < ws.length; k++) if (ws[k].e === e) return k; return -1; }
  var ROUTE_RULES = BAL_RULES;
  // Stem-blind rules over the four letters alone: the one most like the other three and the odd one out, in the rules'
  // features (scaled: distances by the map's size, barrier counts by 10 and 4) and by position on the map.
  var SCALE = { side: 10, clear: 4, barN: 4, open: 8 };
  function spread(vecs) {
    var sums = vecs.map(function (a, i) { var t = 0; vecs.forEach(function (b, j) { if (i !== j) { var d = 0; for (var k = 0; k < a.length; k++) d += (a[k] - b[k]) * (a[k] - b[k]); t += sqrt(d); } }); return t; });
    return sums;
  }
  function routeSolvers(item) {
    var F = routeFeatures(item), out = {}, n = item.n;
    FEATURES.forEach(function (f) {
      var vals = F.map(function (x) { return x[f]; }), R = [[], [], [], []];
      for (var k = 0; k < 4; k++) { var hk = rankHits(vals, k); for (var q = 0; q < 4; q++) R[q].push(hk[q]); }
      out[f] = R[0]; out[f + '2'] = R[1]; out[f + '3'] = R[2]; out[f + 'Far'] = R[3];
    });
    var fv = spread(F.map(function (x) { return FEATURES.map(function (f) { return x[f] / (SCALE[f] || n); }); }));
    out.typical = argPick(fv, false);
    out.odd = argPick(fv, true);
    var pv = spread(item.marks.map(function (s) { return segMid(n, s); }));
    out.hub = argPick(pv, false);
    out.loner = argPick(pv, true);
    // bounded in the tests, not redrawn for (RV-items-1.3's straight-line readings): the nearest barrier as the crow
    // flies, and the smallest summed straight-line distance to the dot and the flag
    out.barLine = argPick(item.marks.map(function (s) {
      var m = segMid(n, s), b = INF;
      for (var k = 0; k < item.closed.length; k++) { var q = segMid(n, item.closed[k]), dx = q[0] - m[0], dy = q[1] - m[1], d = dx * dx + dy * dy; if (d < b) b = d; }
      return b;
    }), false);
    out.sumEnds = argPick(F.map(function (x) { return x.start + x.goal; }), false);
    return out;
  }
  function solvers(item) { return item.form === 'trace' ? traceSolvers(item) : routeSolvers(item); }

  /* ================================================================== for the view: show me and the Watch */
  // Every segment on some shortest route (the corridor that all shortest routes fill).
  function corridor(item) {
    var A = analyse(item.n, item.closed, item.start, item.goal), out = [];
    for (var s = 0; s < A.best.length; s++) if (A.best[s] === A.L) out.push(s);
    return out;
  }
  // The shortest route through a segment (node ids from the dot to the flag), in its better direction.
  function routeVia(item, seg) {
    var n = item.n, shut = shutOf(n, item.closed), e = segEnds(n, seg), S = bfs(n, shut, item.start, false), G = bfs(n, shut, item.goal, false);
    if (S.d[e[0]] < 0 || S.d[e[1]] < 0) return null;
    var u = e[0], v = e[1];
    if (S.d[e[1]] + G.d[e[0]] < S.d[e[0]] + G.d[e[1]]) { u = e[1]; v = e[0]; }
    var a = pathTo(n, shut, item.start, u), b = pathTo(n, shut, v, item.goal);
    return a && b ? a.concat(b) : null;
  }
  // A shortest path between two nodes (straight on where it can, as routeOf).
  function pathTo(n, shut, from, to) {
    var closed = [];
    for (var s = 0; s < shut.length; s++) if (shut[s]) closed.push(s);
    return routeOf(n, closed, from, to);
  }
  // The Watch: a barrier of the item that, taken away, lets the shortest route miss the key; the demo shows the map
  // without it (its route elsewhere), drops it in, and the route goes round past the key. null when none does.
  function demoDrop(item) {
    if (item.form !== 'route') return null;
    var key = item.marks[item.key], route = item.route;
    for (var k = 0; k < item.closed.length; k++) {
      var c = item.closed.slice(0, k).concat(item.closed.slice(k + 1)), A = analyse(item.n, c, item.start, item.goal);
      if (!A || A.every[key]) continue;
      var R = routeOf(item.n, c, item.start, item.goal);
      if (!R) continue;
      var through = false;
      for (var q = 0; q + 1 < R.length; q++) if (segBetween(item.n, R[q], R[q + 1]) === key) through = true;
      // the route without the barrier must use that barrier's street (so the drop visibly blocks it)
      var uses = false;
      for (q = 0; q + 1 < R.length; q++) if (segBetween(item.n, R[q], R[q + 1]) === item.closed[k]) uses = true;
      if (!through && uses && route) return { barrier: item.closed[k], closed: c, route: R, length: A.L };
    }
    return null;
  }
  // The honest solver: breadth-first search on the drawn map (the marker every shortest route passes), or following
  // the asked wire to its end.
  function honest(item) {
    if (item.form === 'trace') { var P = polyline(item.n, item.wires[item.ask]); return nearestEnd(item.n, P.y[P.y.length - 1]); }
    var A = analyse(item.n, item.closed, item.start, item.goal);
    return argPick(item.marks.map(function (s) { return A.every[s] ? 0 : 1; }), false);
  }

  /* ================================================================== the definition */
  PX.ex.define({
    id: 'routes', version: 1, code: 'EX-23', name: 'Routes', short: 'Routes',
    abilities: ['SS'], cell: 'intrinsic-static', role: 'train', answer: 'choice', nOptions: 4,
    bet: 'strategy',
    format: 'routes:shortest-route-marker',
    dims: [
      // The ladder: wires to follow first (the starter band: following one wire through its crossings, R3 §3.4), then
      // street maps by size and detour, coupled because not every pair exists (a 5 × 5 map has little room for a
      // detour of 6) [hand-set; pooled exports refit it].
      { key: 'field', label: 'Field', levels: FIELD.map(function (L) { return L.label; }), step: FIELD_STEP, at: FIELD.map(function (L) { return L.at; }) },
      // Wrong letters only two blocks off the shortest route must be ruled out by counting, not at a glance [hand-set].
      // Near misses (both forms: how close a wrong answer comes): on maps wrong letters only two blocks off the shortest
      // route, ruled out only by counting; on wires shallow crossings on the asked wire, where curve tracing slips
      // most (strands legible at 35° or more, R2 §5.2) [hand-set].
      { key: 'traps', label: 'Near misses', levels: TRAPS.slice(), step: DIFF.traps },
    ],
    base: DIFF.base,
    starter: { dim: 'field', levels: NTRACE },
    difficulty: difficulty,
    chance: chance,
    estMs: estMs,
    generate: generate,
    validate: validate,
    score: score,
    lib: {
      PLATE: PLATE, FIELD: FIELD, NTRACE: NTRACE, TRAPS: TRAPS, DIFF: DIFF, GRID_M: GRID_M, MIN_SEP: MIN_SEP, TRACE: TRACE, COS35: COS35,
      CROSS_SEP: CROSS_SEP, THIRD: THIRD, BALANCE: BALANCE, BAL_TABLE: BAL_TABLE, BAL_RULES: BAL_RULES, balanceOf: balanceOf, rankHits: rankHits, TRACE_BAL: TRACE_BAL, MATCH: MATCH, FEATURES: FEATURES, ROUTE_RULES: ROUTE_RULES, TRACE_RULES: TRACE_RULES, STATS: STATS,
      norm: norm, formOf: formOf, block: block, nodeXY: nodeXY, nodeGrid: nodeGrid, segCount: segCount, segEnds: segEnds, segMid: segMid,
      segVertical: segVertical, segBetween: segBetween, hSeg: hSeg, vSeg: vSeg, bfs: bfs, shutOf: shutOf, analyse: analyse, routeOf: routeOf,
      manhattan: manhattan, plateDist: plateDist, features: features, routeFeatures: routeFeatures, argPick: argPick, termY: termY,
      knots: knots, bezier: bezier, polyline: polyline, crossings: crossings, distTo: distTo, wireFaults: wireFaults, crossCount: crossCount,
      solvers: solvers, honest: honest, attempt: attempt, fallback: fallbackItem, layout: layout, candidates: candidates,
      corridor: corridor, routeVia: routeVia, demoDrop: demoDrop, traceY: traceY, crossAngles: crossAngles, nearOk: nearOk, COS50: COS50, COS55: COS55,
    },
  });
})(window.PX);
