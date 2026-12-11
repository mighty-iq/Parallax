/* PR-5 Level (probe): water lines and plumb lines in tilted frames.
   Pure (ARCHITECTURE.md §5); PLAN.md §4; research/B-tasks.md §12 and §14b (P5). Never trained, no feedback.

   Task. water: a round flask, half full of water, is tilted: which line shows the water surface? (true:
   horizontal on the page). plumb: a weight hangs on a string from a pin inside a tilted square frame: which
   line shows the string? (true: straight down on the page). Four pictures show the same flask or frame with
   one line each; key: index of the right option (0–3).

   Page coordinates: x right, y up (an SVG view flips y), the container centred on the origin and turned by
   tilt degrees counterclockwise. Every line passes through the same anchor, so only its angle differs:
   water: the flask's centre, so every line is a diameter of the round body (one length, half the flask
   below it); plumb: the pin, and every string has one length. dev = the line's signed angle from the true
   direction, counterclockwise, in degrees.

   Version 2 (v1.3; review RV-items-1.3 H1). Version 1 drew a tapered glass whose lines ran from wall to wall,
   so a line's length followed its angle to the glass: "the longest line" found the key on 47 % of water items
   (up to 100 % at the largest tilt), "the most water" on 49 %, and the foil families (all but two on the
   container's side of the key) let order rules find it 41–46 %. Version 2 draws one length and one amount of
   water for every option, and chooses the foils so that the key's place among them carries no information.
   In the container's lean (d = dev × sign(tilt), T = |tilt|; the key at d = 0) the foils are:
     frame    lined up with the container (square to the flask's neck, parallel to its base; along the
              frame's sides): d = T, always shown (the classic error)
     near     the closest foil, at the level's gap (+ up to 15 %), on either side
     over     turned the other way, past level: d < 0
     between  turned partly with the container: 0 < d < T
     past     turned further than the container, at most twice its turn: T < d ≤ 2T
   Every foil at least the gap from the key, the nearest within 15 % of it (or the frame foil itself when the
   tilt is that close), options at least max(3°, gap / 3) apart, every line within XMAX of the frame foil's
   direction (the flask's base and neck lie beyond it) and within CAP of the true direction.
   Balance. A rule that knows the frame foil (it is always shown) reaches 1 in 3; every cheap rule is held at
   that floor. Each item draws its lean class A, the number of foils leaning against the container (0, 1, 2),
   uniformly; the order of the four lines, and their order by distance from the frame foil (no foil beyond
   twice the turn), then follow A. For each class CANDS candidate sets are drawn (some placed beside the near or
   the frame foil, where a closer pair than the key's own must come from) and sorted into types by the key's
   credit under six spacing rules (nearest the mean of the four, farthest from it, the most isolated, the
   farthest of the three non-frame lines from their mean, in the closest pair of the four, of the three; ties
   shared). One type per class is chosen, at random among the triples whose credits add up to at most 1 for
   every rule (preferring those that do the same for two weaker rules: of the three non-frame lines, the one
   nearest or farthest from the mean of the four), and the item takes its class's type. Each such rule then
   finds the key in at most 1 item in 3 in expectation, at every setting (tests/node/level.test.mjs measures
   them from the drawings, with the order, length, position and water rules).

   Item (JSON):
     { ex: 'level', seed, params, key, task: 'water' | 'plumb', tilt,
       outline: [[x, y], …],        water: the flask (base left, base right, the round wall up the right
                                     side, the neck and lip, back down the left); plumb: the frame's corners
       anchor: [x, y],              the point every line passes through
       bob: r | null,               plumb: the weight's radius, drawn at each option's second point
       options: [{ dev, kind, p: [[x, y], [x, y]] }] }
              water: p = where the line meets the round wall, left then right (the water lies below it);
              plumb: p = [pin, centre of the weight]
   validate (independent of the labels): re-measures every drawn line against the page and the outline:
   exactly one within 1° of the true direction, every foil at least the gap away and the nearest within 15 %
   of it, the frame foil parallel to the drawn base (or sides), every line within XMAX of it, water lines
   diameters of the round body, the weight inside the frame. */
(function (PX) {
  'use strict';

  /* ------------------------------------------------------------------ deterministic maths */
  // Only + − × ÷ and Math.sqrt; Math.sin and Math.cos may differ in the last bit between engines.
  // Globals are cached: a lookup of Math in a hot loop is about 100× slower in the tests' vm context.
  var sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max, round = Math.round;
  var DEG = Math.PI / 180, EPS = 1e-9;
  function sincos(deg) {   // [sin, cos] of an angle in degrees
    var q = round(deg / 90), y = (deg - q * 90) * DEG, y2 = y * y;
    var s = y * (1 - y2 / 6 * (1 - y2 / 20 * (1 - y2 / 42 * (1 - y2 / 72 * (1 - y2 / 110 * (1 - y2 / 156))))));
    var c = 1 - y2 / 2 * (1 - y2 / 12 * (1 - y2 / 30 * (1 - y2 / 56 * (1 - y2 / 90 * (1 - y2 / 132)))));
    q = ((q % 4) + 4) % 4;
    return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s];
  }
  // asin by Newton's method on the polynomial sine (degrees), for the flask's corners
  function asinDeg(x) { var a = x * 57.29577951308232; for (var i = 0; i < 8; i++) { var sc = sincos(a); a -= (sc[0] - x) / sc[1] / DEG; } return a; }
  function r1(x) { return round(x * 10) / 10; }
  function r4(x) { return round(x * 10000) / 10000; }
  function rot(p, deg) { var a = sincos(deg); return [p[0] * a[1] - p[1] * a[0], p[0] * a[0] + p[1] * a[1]]; }
  function page(p, deg) { var q = rot(p, deg); return [r4(q[0]), r4(q[1])]; }

  /* ------------------------------------------------------------------ levels and shapes */
  var TASKS = ['water', 'plumb'];
  // Version 2: the first bin is 16–18° (at the 16° gap a tilt of 19° or 20° leaves no room for a set with no
  // foil leaning against the container: the near foil would sit within 5.3° of the frame foil).
  var TILT_BINS = [[16, 18], [24, 28], [38, 42], [46, 50]];
  var GAPS = [16, 10, 6, 4];
  // The flask: a round body of radius r, a flat base of half-width base, a neck of half-width neck up to top,
  // then a lip (out by lip, up by rim); the round wall drawn every `step` degrees.
  var FLASK = { r: 1, base: 0.2, neck: 0.2, top: 1.36, lip: 0.06, rim: 0.06, step: 3 };
  var FRAME = { size: 2.2, pin: 0.14, string: 0.95, bob: 0.09, margin: 0.05 };
  var XMAX = 76;    // no line more than this from the frame foil's direction (the flask's base and neck corners: 78.5°)
  var CAP = 80;     // no line more than this from the true direction
  var CANDS = 40;   // candidate sets per lean class (32 drawn at random, 4 beside the near foil, 4 beside the frame foil)
  function tolOf(g) { return max(1, r1(0.15 * g)); }
  function sepOf(g) { return max(3, g / 3); }

  var FLASK_PTS = null;
  function flaskPoints() {   // the upright flask's outline (container coordinates), from the base's left corner
    if (FLASK_PTS) return FLASK_PTS;
    var F = FLASK, R = F.r, a0 = asinDeg(F.base / R), a1 = asinDeg(F.neck / R), out = [], t, sc;
    var yb = sqrt(R * R - F.base * F.base), yn = sqrt(R * R - F.neck * F.neck);
    out.push([-F.base, -yb], [F.base, -yb]);
    for (t = -90 + a0 + F.step; t < 90 - a1 - 1e-6; t += F.step) { sc = sincos(t); out.push([R * sc[1], R * sc[0]]); }
    out.push([F.neck, yn], [F.neck, F.top], [F.neck + F.lip, F.top], [F.neck + F.lip, F.top + F.rim],
      [-F.neck - F.lip, F.top + F.rim], [-F.neck - F.lip, F.top], [-F.neck, F.top], [-F.neck, yn]);
    for (t = 90 + a1 + F.step; t < 270 - a0 - 1e-6; t += F.step) { sc = sincos(t); out.push([R * sc[1], R * sc[0]]); }
    FLASK_PTS = out;
    return out;
  }
  // Weight centre (container coordinates) for a page deviation dev, or null when it would touch the frame.
  function bobAt(pin, tilt, dev) {
    var down = sincos(dev), d = rot([down[0], -down[1]], -tilt), L = FRAME.string;
    var b = [pin[0] + L * d[0], pin[1] + L * d[1]], lim = FRAME.size / 2 - FRAME.bob - FRAME.margin;
    return abs(b[0]) <= lim && abs(b[1]) <= lim ? b : null;
  }
  // Page segment of an option, or null when it does not fit.
  function segment(task, tilt, anchor, dev) {
    if (abs(dev - tilt) > XMAX + 1e-6 || abs(dev) > CAP + 1e-6) return null;
    if (task === 'water') {
      var sc = sincos(dev), R = FLASK.r, a = anchor;   // a diameter at page angle dev (the anchor is the centre)
      return [[r4(a[0] - R * sc[1]), r4(a[1] - R * sc[0])], [r4(a[0] + R * sc[1]), r4(a[1] + R * sc[0])]];
    }
    var b = bobAt(anchor, tilt, dev);
    return b ? [page(anchor, tilt), page(b, tilt)] : null;
  }
  function outlineOf(task, tilt) {
    var w = FRAME.size / 2;
    var pts = task === 'water' ? flaskPoints() : [[-w, -w], [w, -w], [w, w], [-w, w]];
    return pts.map(function (q) { return page(q, tilt); });
  }

  /* ------------------------------------------------------------------ the foils */
  // The key's credit (ties shared) under each spacing rule, for d = [key 0, frame T, f1, f2] in the container's
  // lean: [nearest the mean of four, farthest from it, the most isolated, the farthest of the three non-frame
  // lines from their mean, in the closest pair of four, in the closest pair of three; then the two weaker
  // rules: of the three non-frame lines, nearest and farthest from the mean of four].
  var NFLAG = 6, NWEAK = 2;
  function share(v, idx, most) {   // credit of idx 0 among the entries of v (null entries left out)
    var best = null, i, n = 0, hit = false;
    for (i = 0; i < v.length; i++) if (v[i] !== null && (best === null || (most ? v[i] > best : v[i] < best))) best = v[i];
    for (i = 0; i < v.length; i++) if (v[i] !== null && abs(v[i] - best) <= 1e-7) { n++; if (i === idx) hit = true; }
    return hit ? 1 / n : 0;
  }
  function flagsOf(d) {
    var m4 = (d[0] + d[1] + d[2] + d[3]) / 4, m3 = (d[0] + d[2] + d[3]) / 3, i, k;
    var dm = [], nn = [], d3 = [], nn3 = [], nf4 = [];
    for (i = 0; i < 4; i++) {
      dm.push(abs(d[i] - m4));
      var m = Infinity, m3n = Infinity;
      for (k = 0; k < 4; k++) if (k !== i) { m = min(m, abs(d[i] - d[k])); if (i !== 1 && k !== 1) m3n = min(m3n, abs(d[i] - d[k])); }
      nn.push(m);
      d3.push(i === 1 ? null : abs(d[i] - m3));
      nn3.push(i === 1 ? null : m3n);
      nf4.push(i === 1 ? null : abs(d[i] - m4));
    }
    return [share(dm, 0, false), share(dm, 0, true), share(nn, 0, true), share(d3, 0, true), share(nn, 0, false), share(nn3, 0, false),
      share(nf4, 0, false), share(nf4, 0, true)];
  }
  // One candidate pair of free foils [f1, f2] of lean class A (d units), or null. mode 0: the second foil at
  // random; 1: beside the first (a pair as close as the key's nearest); 2: beside the frame foil.
  function candidate(r, T, g, n0, sep, A, mode) {
    var tol = tolOf(g), frameNear = T <= g + tol + EPS, lo = max(-CAP, -(XMAX - T)), hi = min(CAP, 2 * T);
    var w = frameNear ? T : n0;   // the key's nearest neighbour
    var beside = function (base, dir) { return r1(base + dir * (sep + r.float(0, max(0, w - sep)))); };
    for (var k = 0; k < 30; k++) {
      var f1, f2, s;
      if (!frameNear || r.chance(0.5)) {
        s = A === 0 ? 1 : A === 2 ? -1 : (r.chance(0.5) ? 1 : -1);
        f1 = s * n0;
        if (abs(f1 - T) < sep - EPS || f1 < lo || f1 > hi) continue;
        var neg = A - (f1 < 0 ? 1 : 0), a = neg ? lo : n0, b = neg ? -n0 : hi;
        if (a > b) continue;
        f2 = mode === 1 ? beside(f1, s) : mode === 2 ? beside(T, r.chance(0.5) ? 1 : -1) : r1(r.float(a, b));
        if (f2 < a - EPS || f2 > b + EPS) continue;
      } else {
        // the frame foil is the nearest (within the gap's band): both free foils anywhere on their sides
        f1 = A >= 1 ? r1(r.float(lo, -g)) : r1(r.float(g, hi));
        f2 = mode === 1 ? beside(f1, f1 < 0 ? -1 : 1) : mode === 2 ? beside(T, 1) : A === 2 ? r1(r.float(lo, -g)) : r1(r.float(g, hi));
        if ((A === 0 && f2 < 0) || (A === 2 && f2 > 0) || (A === 1 && (f2 < 0) === (f1 < 0))) continue;
        if (f2 < lo - EPS || f2 > hi + EPS) continue;
        if (min(abs(f1), abs(f2), T) > g + tol + EPS) continue;
      }
      if (min(abs(f1), abs(f2)) < g - EPS) continue;
      if (abs(f1 - T) < sep - EPS || abs(f2 - T) < sep - EPS || abs(f1 - f2) < sep - EPS) continue;
      if (!frameNear && min(abs(f1), abs(f2)) < n0 - EPS) continue;
      return [f1, f2];
    }
    return null;
  }
  // → { f: [f1, f2] (d units), A, balanced } or null
  function chooseFoils(r, T, g) {
    var sep = sepOf(g), n0 = r1(g + r1(r.float(0, tolOf(g)))), A = r.int(0, 2), a, k, q;
    var classes = [];
    for (a = 0; a < 3; a++) {
      var types = {}, list = [];
      for (k = 0; k < CANDS; k++) {
        var f = candidate(r, T, g, n0, sep, a, k < CANDS - 8 ? 0 : k < CANDS - 4 ? 1 : 2);
        if (!f) continue;
        var fl = flagsOf([0, T, f[0], f[1]]), id = fl.map(function (x) { return x.toFixed(3); }).join(',');
        if (!types[id]) { types[id] = { fl: fl, list: [] }; list.push(types[id]); }
        types[id].list.push(f);
      }
      if (!list.length) return null;
      classes.push(list);
    }
    var good = [], good2 = [], best = null, bestMax = Infinity;
    for (var i0 = 0; i0 < classes[0].length; i0++) for (var i1 = 0; i1 < classes[1].length; i1++) for (var i2 = 0; i2 < classes[2].length; i2++) {
      var t0 = classes[0][i0], t1 = classes[1][i1], t2 = classes[2][i2], mx = 0, mx2 = 0;
      for (q = 0; q < NFLAG; q++) mx = max(mx, t0.fl[q] + t1.fl[q] + t2.fl[q]);
      for (q = NFLAG; q < NFLAG + NWEAK; q++) mx2 = max(mx2, t0.fl[q] + t1.fl[q] + t2.fl[q]);
      var tr = [t0, t1, t2];
      if (mx <= 1 + 1e-7) { good.push(tr); if (mx2 <= 1 + 1e-7) good2.push(tr); }
      if (mx < bestMax - 1e-9) { bestMax = mx; best = tr; }
    }
    var pool = good2.length ? good2 : good, triple = pool.length ? r.pick(pool) : best, t = triple[A];
    return { f: r.pick(t.list), A: A, balanced: pool.length > 0 };
  }
  function kindOf(f, T, g) { return abs(f) <= g + tolOf(g) + EPS ? 'near' : f < 0 ? 'over' : f < T ? 'between' : 'past'; }

  /* ------------------------------------------------------------------ generate */
  function lvl(params, key, n) { var v = params ? params[key] : 0; return Number.isInteger(v) && v >= 0 && v < n ? v : 0; }
  function cleanParams(params) { return { tilt: lvl(params, 'tilt', TILT_BINS.length), task: lvl(params, 'task', TASKS.length), gap: lvl(params, 'gap', GAPS.length) }; }

  var stats = { tries: 0, nulls: 0, invalid: 0, fallbacks: 0, unbalanced: 0, why: {}, lastInvalid: null };
  function no(reason) { stats.why[reason] = (stats.why[reason] || 0) + 1; return null; }
  function generateOnce(r, p) {
    var task = TASKS[p.task], bin = TILT_BINS[p.tilt], g = GAPS[p.gap], i;
    var T = r.int(bin[0], bin[1]), sg = r.chance(0.5) ? 1 : -1, tilt = T * sg;
    var anchor = task === 'water' ? [0, 0] : [0, FRAME.size / 2 - FRAME.pin];
    var keySeg = segment(task, tilt, anchor, 0);
    if (!keySeg) return no('key');
    var c = chooseFoils(r, T, g);
    if (!c) return no('foils');
    if (!c.balanced) stats.unbalanced++;
    var opts = [{ dev: 0, kind: 'true', p: keySeg }], foils = [[T, 'frame'], [c.f[0], kindOf(c.f[0], T, g)], [c.f[1], kindOf(c.f[1], T, g)]];
    for (i = 0; i < 3; i++) {
      var dev = sg * foils[i][0], seg = segment(task, tilt, anchor, dev);
      if (!seg) return no('fit');
      opts.push({ dev: dev, kind: foils[i][1], p: seg });
    }
    var order = r.shuffle([0, 1, 2, 3]);
    return {
      key: order.indexOf(0), task: task, tilt: tilt, outline: outlineOf(task, tilt), anchor: page(anchor, tilt),
      bob: task === 'plumb' ? FRAME.bob : null, options: order.map(function (n) { return opts[n]; }),
    };
  }

  /* ------------------------------------------------------------------ validate and score */
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function vlen(a) { return sqrt(a[0] * a[0] + a[1] * a[1]); }
  function vcross(a, b) { return a[0] * b[1] - a[1] * b[0]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
  function lineDist(p, a, b) { var e = vsub(b, a); return abs(vcross(e, vsub(p, a))) / vlen(e); }
  function validate(item) {
    if (!item || item.ex !== 'level') return 'not a level item';
    var p = cleanParams(item.params), task = TASKS[p.task], bin = TILT_BINS[p.tilt], g = GAPS[p.gap], tol = tolOf(g), i, j;
    if (item.task !== task) return 'the task does not match its level';
    if (!Number.isInteger(item.tilt) || abs(item.tilt) < bin[0] || abs(item.tilt) > bin[1]) return 'the tilt is outside its level';
    var O = item.outline, ref = outlineOf(task, item.tilt);
    if (!Array.isArray(O) || O.length !== ref.length || O.some(function (q, n) { return !Array.isArray(q) || vlen(vsub(q, ref[n])) > 1e-3; })) return 'the outline is not the level\'s container';
    var opts = item.options;
    if (!Array.isArray(opts) || opts.length !== 4 || !Number.isInteger(item.key) || item.key < 0 || item.key > 3) return 'four options and a key are needed';
    // Re-measure every drawn line: sine of its angle from the true direction (water: horizontal, left to
    // right; plumb: straight down from the pin).
    var sines = [];
    for (i = 0; i < 4; i++) {
      var a = opts[i].p[0], b = opts[i].p[1], e = vsub(b, a), L = vlen(e);
      if (!(L > 0.2)) return 'option ' + i + ' is too short';
      if (task === 'water' ? e[0] <= 0 : e[1] >= 0) return 'option ' + i + ' points the wrong way';
      var sn = task === 'water' ? e[1] / L : e[0] / L;
      if (abs(sn - sincos(opts[i].dev)[0]) > 0.002) return 'option ' + i + ' is not drawn at its angle';
      sines.push(sn);
    }
    var within1 = [];
    for (i = 0; i < 4; i++) if (abs(sines[i]) <= sincos(1)[0]) within1.push(i);
    if (within1.length !== 1 || within1[0] !== item.key) return 'exactly one line must be within 1° of the true direction, the key';
    var nearest = 90;
    for (i = 0; i < 4; i++) if (i !== item.key) {
      if (abs(sines[i]) < sincos(g - 0.05)[0]) return 'option ' + i + ' is closer than the ' + g + '° gap';
      nearest = min(nearest, abs(opts[i].dev));
    }
    if (nearest > g + tol + 0.05) return 'the nearest foil is ' + nearest + '°, not about ' + g + '°';
    for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) if (abs(opts[i].dev - opts[j].dev) < sepOf(g) - 0.05) return 'options ' + i + ' and ' + j + ' are too alike';
    // The frame foil: parallel to the drawn base (water) or to the drawn sides (plumb); no line more than
    // XMAX from that direction (the flask's base and neck lie beyond it).
    var ref2 = task === 'water' ? vsub(O[1], O[0]) : vsub(O[0], O[3]), par = 0, cmax = sincos(XMAX + 0.05)[1];
    for (i = 0; i < 4; i++) {
      var d2 = vsub(opts[i].p[1], opts[i].p[0]), nd = vlen(d2) * vlen(ref2);
      if (abs(vcross(d2, ref2)) / nd < sincos(0.2)[0]) par++;
      if (vdot(d2, ref2) / nd < cmax) return 'option ' + i + ' is more than ' + XMAX + '° from the container\'s own direction';
    }
    if (par !== 1) return 'exactly one option must be parallel to the ' + (task === 'water' ? 'base' : 'sides');
    // Geometry: water lines are diameters of the round body (through its centre, the anchor); the weight hangs
    // inside the frame.
    for (i = 0; i < 4; i++) {
      var q = opts[i].p;
      if (task === 'water') {
        if (vlen(item.anchor) > 1e-3) return 'the anchor is not the flask\'s centre';
        if (abs(vlen(vsub(q[0], item.anchor)) - FLASK.r) > 2e-3 || abs(vlen(vsub(q[1], item.anchor)) - FLASK.r) > 2e-3) return 'option ' + i + ' does not end on the round wall';
        if (lineDist(item.anchor, q[0], q[1]) > 2e-3) return 'option ' + i + ' misses the centre';
      } else {
        if (vlen(vsub(q[0], item.anchor)) > 2e-3) return 'option ' + i + ' does not hang from the pin';
        if (abs(vlen(vsub(q[1], q[0])) - FRAME.string) > 2e-3) return 'option ' + i + ': the string is not the string\'s length';
        for (j = 0; j < 4; j++) {
          var A = O[j], B = O[(j + 1) % 4];
          if (vcross(vsub(B, A), vsub(q[1], A)) / vlen(vsub(B, A)) < FRAME.bob + FRAME.margin - 2e-3) return 'option ' + i + ': the weight touches the frame';
        }
      }
    }
    return true;
  }

  function score(item, response) { return { correct: response === item.key }; }

  function attempt(r, p) {
    stats.tries++;
    var core = generateOnce(r, p);
    if (!core) { stats.nulls++; return null; }
    var item = { ex: 'level', seed: 0, params: p };
    for (var k in core) item[k] = core[k];
    var ok = validate(item);
    if (ok !== true) { stats.invalid++; stats.lastInvalid = ok; return null; }
    return item;
  }
  function fallback(p) {   // fixed seeds per params (the tests check every combination)
    stats.fallbacks++;
    for (var k = 0; k < 500; k++) {
      var item = attempt(PX.rng(PX.rng.hash('level-fallback', p.tilt, p.task, p.gap, k)), p);
      if (item) { item.fallback = true; return item; }   // the engine voids fallback trials (ARCHITECTURE §5)
    }
    throw new Error('level: no valid item could be built');
  }
  function generate(rng, params) {
    var p = cleanParams(params), item = null;
    for (var i = 0; i < 50 && !item; i++) item = attempt(i === 0 ? rng : rng.fork('retry' + i), p);
    if (!item) item = fallback(p);
    item.seed = rng.seed;
    item.params = params ? PX.util.deepCopy(params) : p;
    return item;
  }

  PX.ex.define({
    id: 'level', version: 2, code: 'PR-5', name: 'Level', short: 'Level',
    abilities: ['Vz'], cell: 'extrinsic-static', role: 'probe', answer: 'choice', nOptions: 4,
    format: 'level:liquid-plumb-tilted-frame', // v1.2 (W2-measure): a reserved format, never in training material (tests/node/formats.test.mjs)
    // version 1 (1.1–1.2: a tapered glass whose lines' lengths followed their angles; RV-items-1.3 H1): its range, so the trend
    // reads earlier entries under their own version (js/engine/assess.js); versions never mix in one trend
    past: { 1: { min: -2.2, max: 1.95 } },
    // Hand-set item model (DJ, no pilot yet): base + Σ step × level; the gap to the nearest foil dominates.
    dims: [
      { key: 'tilt', label: 'Tilt', levels: ['about 17°', 'about 26°', 'about 40°', 'about 48°'], step: 0.35 },
      { key: 'task', label: 'Task', levels: ['water line', 'plumb line'], step: 0.25 },
      { key: 'gap', label: 'Closest wrong line', levels: ['16° off', '10° off', '6° off', '4° off'], step: 0.95 },
    ],
    base: -2.2,
    timeLimit: function () { return 20000; },
    generate: generate,
    validate: validate,
    score: score,
    lib: {
      TASKS: TASKS, TILT_BINS: TILT_BINS, GAPS: GAPS, FLASK: FLASK, FRAME: FRAME, XMAX: XMAX, CAP: CAP, CANDS: CANDS,
      sincos: sincos, asinDeg: asinDeg, tolOf: tolOf, sepOf: sepOf, bobAt: bobAt, segment: segment, outlineOf: outlineOf, flaskPoints: flaskPoints,
      flagsOf: flagsOf, candidate: candidate, chooseFoils: chooseFoils, kindOf: kindOf, cleanParams: cleanParams, generateOnce: generateOnce,
      fallback: fallback, stats: stats,
    },
  });
})(window.PX);
