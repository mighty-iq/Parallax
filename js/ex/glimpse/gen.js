/* EX-22 Glimpse: closure speed (pure; ARCHITECTURE.md §5, docs/dev/EXERCISE-GUIDE.md; design: docs/research/v1.3/
   R3-new-exercises.md §2.5; scope: docs/dev/v1.3/PART3.md, P3-G; notes: docs/dev/progress/P3-G.md).

   A familiar object, drawn by Parallax as a line icon with most of its outline missing, shows for a moment (or until
   the answer, at the first glimpse level); then four names appear and the player picks the object's name. CHC closure
   speed (CS): naming a meaningful object from incomplete input without knowing in advance what it is (flexibility of
   closure, Hidden, is the case where the figure is known). Options are words, never pictures: picture options would
   turn the task into matching fragments to a clean drawing (R3 §2.2).

   Test hygiene (CLAUDE.md rule 3; R3 §2.4): degraded-object naming is an old, unowned paradigm; the item sets,
   drawings and names of published closure tests are not. Every object here is Parallax's own parametric drawing; no
   test's pictures, cut-up-object format, inkblot-style partial drawings, faces or names are used (js/ui/overlap.js
   has the overlap note).

   The icon set (the first section below): 40 objects in 10 drawing families of four look-alikes (vessels, tall
   containers, tools, cutlery, round things, vehicles, animals, buildings, furniture, round tops on a stick). Each drawing reads a
   stored vector of 16 numbers (item.u) through a Reader, so proportions, part shapes and optional parts vary by seed
   (the player never sees the same picture twice: learning stays with trained pictures unless exemplars vary,
   R3 §2.3), and the validator redraws the exact exemplar. Paths are tagged with parts; `tell` names the parts that
   tell an object from its look-alikes (always drawn; show me rings them). Its family's other three names and its
   set's (below) are each object's plausible wrong names.

   Item. The drawing is scaled so its longer side is 200 units, mirrored (half the time) and turned (the `turn`
   dim), centred on a 320-unit plate. Its outline, resampled every 2 units, is cut into fragments by an on/off
   process entered at a random phase: on stretches 18 × U(0.5, 1.5) units, off stretches sized so that the kept share
   is the `kept` level, then fragment ends are moved until the share is within 0.4 % of the outline. Up to the middle
   kept level every telling part keeps at least TELLMIN of its length (none at the top two levels, R3 §2.5). Stray
   lines (the `clutter` dim) are fragments cut the same way from three other objects (none of them an option, at the
   same kept share and turn level, so they share the curvature and length of the object's own fragments), moved to
   random places at least 9 units from the object's fragments. Names: at the `options` level 1 (similar shapes) the
   key's whole set, one of ten fixed sets of four objects whose ink has similar overall statistics (SETS: the partition
   of the forty with the smallest spread of their mean lib.features, so the overall look of the ink names the object
   as little as four different objects allow); at level 0 (different shapes) one name from each of four drawing
   families; the key's place is shuffled.
   The key's category is the seed's first draw (lib.catOfSeed). No session guard: a category may come back (never the
   same picture), because a guard that kept each category to one appearance per session would let a player rule out
   every name already answered (DECISIONS).

   The ideal observer (validate, and the generator's own check). Each category has a bank of 16 exemplars from fixed
   seeds with a distance grid of their outlines. A reading is one bank exemplar at one turn the item's level allows (5°
   steps) and either mirror. A reading fits the fragments when at most 20 % of 64 sampled fragment points lie more than 6 units
   from its outline, at least 0.6 × the kept share of its outline (and 0.5 × of each major part, 15 % of its outline or
   more) lies within 4 units of a fragment, and no stretch of it longer than 120 units plus one mean gap goes unseen.
   The first condition asks that the fragments lie on the reading; the others that the reading predicts ink where ink
   is (a fork's tines are near every point of a spoon's bowl but leave most of their own lines unseen). Readings of an
   object's own bank fit 87–92 % of the time, look-alikes' 1–4 %, other families' none (P3-G.md). An item is kept only
   when no reading as any distractor fits, so the visible fragments tell the options apart for an ideal observer that
   knows every category. Up to the middle kept level each telling part keeps a share of its length (TELLMIN), so a
   player who checks it can always tell; at the two top kept levels, where no telling part is kept for sure, a reading
   that comes near a fit counts too (0.9 × the coverages, 1.1 × the unseen run), so a reading that misses by a hair, a
   second answer a player could give there, never decides (docs/dev/reviews/RV-items-1.3.md M3). It cannot prove that people recognise the object: every trial logs the
   category (score's value2, the index in lib.CATS), so pooled exports can refit category offsets and retire objects
   people fail (R3 §2.5, risk 1).

   Item (JSON):
     { ex: 'glimpse', seed, params, key,            key = the index of the object's name among the options
       cat,                                         the object's id (lib.CATS)
       options: [id × 4],                           the four names (ids; lib.nameOf gives the words)
       u: [16 numbers in [0, 1]], rot, mir,         the exemplar's vector, its turn (degrees) and mirror (0 | 1)
       kept,                                        the kept share (exact, from the outline's arc length)
       frags: [[x0, y0, x1, y1, …] × n],            the fragments (plate units, 0.1 precision)
       clutter: [[…] × m],                          the stray lines
       glimpseMs }                                  the exposure (0: the picture stays until the answer)
   The view draws the mask after a timed glimpse with lib.mask(item) (stray lines of non-option objects all over).

   Difficulty: additive [DJ: designer's judgement, to be refitted from pooled exports]: kept 0.55 per level (the
   classic completeness axis: Gollin's incomplete figures, Snodgrass's fragmented pictures), glimpse 0, 0.3, 0.65, 1.1,
   1.6 (untimed, then masked exposures of 3, 1.5, 0.8 and 0.5 s: never under 0.5 s, so a dropped frame on a phone never
   decides an item, rule 7), stray lines 0.5 per level, turn 0.25 per level, similar-shape names 0.6. Base −2.2: a
   beginner (θ = 0) names the easiest items right about 90 % of the time with the 1-in-4 guessing rate. The untimed
   glimpse level is the starter band.

   Shortcut neutrality (rule 5). Each name is the key on a quarter of its showings (a uniform key; similar-shape names
   are whole sets, different-shape names one per family), so name frequency, recency and base rates carry nothing; the
   key's position is shuffled. The overall statistics of the ink (lib.features: aspect, ink, stroke count, ink
   centroid, hull share, stroke directions, curvature) and the single-feature solvers (lib.solvers) are measured in
   tests/node/glimpse.test.mjs per level; at the similar-shapes level the sets keep them as low as the drawings allow,
   and what is left (the directions and curvature of the pieces themselves) is reported there (docs/dev/progress/
   P3-G.md). All geometry uses + − × ÷, Math.sqrt and the sine below, so items are the same in every
   engine. */
(function (PX) {
  'use strict';

  /* ================================================================== the icon set
     Forty everyday objects in ten families of four look-alikes, each drawn by Parallax from a stored
     parameter vector (no copied icon, font or clip art). A drawing is a list of polylines in its own
     box (y down), each tagged with a part; `tell` names the parts that tell it from its family (always
     drawn), `tellText` says them in words. Every random choice of a drawing reads the vector through a
     Reader, so the validator redraws the same exemplar from item.u. Deterministic: + − × ÷ only, the
     sine and cosine below included. */

  var PI = 3.141592653589793;
  // sin of x in [−π/2, π/2] (Taylor to x^15: error under 3e-12), from + − × ÷ alone
  function sinR(x) {
    var x2 = x * x;
    return x * (1 - x2 / 6 * (1 - x2 / 20 * (1 - x2 / 42 * (1 - x2 / 72 * (1 - x2 / 110 * (1 - x2 / 156 * (1 - x2 / 210)))))));
  }
  function sinD(d) {
    d = d % 360;
    if (d < 0) d += 360;
    if (d > 180) return -sinD(d - 180);
    if (d > 90) d = 180 - d;
    return sinR(d * PI / 180);
  }
  function cosD(d) { return sinD(d + 90); }

  // The parameter reader: f(a, b) a number, b(p) a coin, k(n) an integer below n.
  var NU = 16;
  function Reader(u) { this.u = u; this.i = 0; }
  Reader.prototype.n = function () { var v = this.u[this.i % this.u.length]; this.i++; return v; };
  Reader.prototype.f = function (a, b) { return a + (b - a) * this.n(); };
  Reader.prototype.b = function (p) { return this.n() < p; };
  Reader.prototype.k = function (n) { var v = Math.floor(this.n() * n); return v >= n ? n - 1 : v; };

  // The pen: paths of points, each with its part. Curves are sampled at fixed counts (the outline
  // is resampled by length later).
  function Pen() { this.out = []; this.cur = null; this.tag = 'body'; }
  Pen.prototype.part = function (t) { this.end(); this.tag = t; return this; };
  Pen.prototype.M = function (x, y) { this.end(); this.cur = { pts: [[x, y]], closed: false, part: this.tag }; return this; };
  Pen.prototype.L = function (x, y) { this.cur.pts.push([x, y]); return this; };
  Pen.prototype.last = function () { return this.cur.pts[this.cur.pts.length - 1]; };
  Pen.prototype.Q = function (cx, cy, x, y, n) {
    var p0 = this.last(), m = n || 8;
    for (var k = 1; k <= m; k++) {
      var t = k / m, s = 1 - t;
      this.cur.pts.push([s * s * p0[0] + 2 * s * t * cx + t * t * x, s * s * p0[1] + 2 * s * t * cy + t * t * y]);
    }
    return this;
  };
  Pen.prototype.C = function (ax, ay, bx, by, x, y, n) {
    var p0 = this.last(), m = n || 12;
    for (var k = 1; k <= m; k++) {
      var t = k / m, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
      this.cur.pts.push([a * p0[0] + b * ax + c * bx + d * x, a * p0[1] + b * ay + c * by + d * y]);
    }
    return this;
  };
  // An elliptical arc from angle a0 to a1 (degrees; 0 is +x, 90 is +y, the screen's down), joined to
  // the path (its first point is added unless the path already ends there).
  Pen.prototype.A = function (cx, cy, rx, ry, a0, a1) {
    var n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 12));
    for (var k = 0; k <= n; k++) {
      var a = a0 + (a1 - a0) * k / n, p = [cx + rx * cosD(a), cy + ry * sinD(a)];
      if (k === 0 && this.cur) { var q = this.last(); if (Math.abs(q[0] - p[0]) < 1e-6 && Math.abs(q[1] - p[1]) < 1e-6) continue; }
      if (!this.cur) this.cur = { pts: [p], closed: false, part: this.tag };
      else this.cur.pts.push(p);
    }
    return this;
  };
  Pen.prototype.Z = function () {
    var p = this.cur.pts, a = p[0], b = p[p.length - 1];
    if (p.length > 2 && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) p.pop();
    this.cur.closed = true;
    return this.end();
  };
  Pen.prototype.end = function () { if (this.cur && this.cur.pts.length > 1) this.out.push(this.cur); this.cur = null; return this; };
  Pen.prototype.ellipse = function (cx, cy, rx, ry) { this.end(); return this.A(cx, cy, rx, ry, 0, 360).Z(); };
  Pen.prototype.circle = function (cx, cy, r) { return this.ellipse(cx, cy, r, r); };
  Pen.prototype.arc = function (cx, cy, rx, ry, a0, a1) { this.end(); return this.A(cx, cy, rx, ry, a0, a1).end(); };
  Pen.prototype.rect = function (x, y, w, h) { return this.M(x, y).L(x + w, y).L(x + w, y + h).L(x, y + h).Z(); };
  Pen.prototype.rrect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    return this.M(x + r, y).L(x + w - r, y).A(x + w - r, y + r, r, r, -90, 0).L(x + w, y + h - r).A(x + w - r, y + h - r, r, r, 0, 90)
      .L(x + r, y + h).A(x + r, y + h - r, r, r, 90, 180).L(x, y + r).A(x + r, y + r, r, r, 180, 270).Z();
  };
  Pen.prototype.line = function (x1, y1, x2, y2) { return this.M(x1, y1).L(x2, y2).end(); };
  // A line along y from xa to xb with a semicircle arch (radius r) over each x in xs (vehicles' wheels).
  Pen.prototype.arches = function (xa, xb, y, xs, r) {
    var dir = xb >= xa ? 1 : -1, list = xs.slice().sort(function (p, q) { return dir * (p - q); });
    for (var i = 0; i < list.length; i++) {
      var x = list[i], cur = this.last()[0];
      if (dir * (x - dir * r - cur) > 1e-9) this.L(x - dir * r, y);
      this.A(x, y, r, r, dir > 0 ? 180 : 360, dir > 0 ? 360 : 180);
    }
    if (dir * (xb - this.last()[0]) > 1e-9) this.L(xb, y);
    return this;
  };
  // Two lines (a tube) from a to b, w wide.
  Pen.prototype.tube = function (ax, ay, bx, by, w) {
    var dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    this.line(ax + nx, ay + ny, bx + nx, by + ny);
    return this.line(ax - nx, ay - ny, bx - nx, by - ny);
  };
  // A thin closed bar from a to b, w wide.
  Pen.prototype.bar = function (ax, ay, bx, by, w) {
    var dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    return this.M(ax + nx, ay + ny).L(bx + nx, by + ny).L(bx - nx, by - ny).L(ax - nx, ay - ny).Z();
  };

  /* ---------- the drawings (canonical box about 100 × 100, y down; each object faces right where
     it has a front) ---------- */
  var ICON_DEFS = [
    /* ---- group 1, vessels ---- */
    { id: 'cup', name: 'cup', a: 'a', tell: ['handle'], tellText: 'the handle on its side',
      draw: function (r, p) {
        var w = r.f(34, 54), h = r.f(30, 54), t = r.f(0, 0.22), rb = r.f(3, 9), hs = r.f(10, 17), th = r.f(3.5, 5.5);
        var a1 = r.f(0.12, 0.28), a2 = r.f(0.58, 0.78), saucer = r.b(0.5), steam = r.b(0.3), band = r.b(0.35);
        var y0 = 30, y1 = y0 + h, x0 = 50 - w / 2, x1 = 50 + w / 2, bx0 = 50 - w * (1 - t) / 2, bx1 = 50 + w * (1 - t) / 2;
        var side = function (f) { return x1 + (bx1 - x1) * f; }, sideL = function (f) { return x0 + (bx0 - x0) * f; }, k = (h - rb) / h;
        p.part('body').M(x0, y0).L(x1, y0).L(side(k), y0 + h * k).Q(bx1, y1, bx1 - rb, y1).L(bx0 + rb, y1).Q(bx0, y1, sideL(k), y0 + h * k).Z();
        var s1x = side(a1), s1y = y0 + h * a1, s2x = side(a2), s2y = y0 + h * a2;
        p.part('handle').M(s1x, s1y).C(s1x + hs, s1y - 2, s2x + hs, s2y + 2, s2x, s2y).end();
        p.M(s1x - 0.3, s1y + th).C(s1x + hs - th, s1y + th, s2x + hs - th, s2y - th, s2x - 0.3, s2y - th).end();
        if (band) { var by = y0 + h * r.f(0.15, 0.3); p.part('band').line(sideL(by / h - y0 / h) + 0.5, by, side(by / h - y0 / h) - 0.5, by); }
        if (saucer) {
          var ws = w * r.f(1.35, 1.7), sy = y1 + 1.5;
          p.part('saucer').M(50 - ws / 2, sy).L(50 + ws / 2, sy).Q(50 + ws / 2 - 3, sy + 6, 50 + ws * 0.3, sy + 6).L(50 - ws * 0.3, sy + 6).Q(50 - ws / 2 + 3, sy + 6, 50 - ws / 2, sy).Z();
        }
        if (steam) {
          for (var i = -1; i <= 1; i += 2) {
            var sx = 50 + i * w * 0.15;
            p.part('steam').M(sx, y0 - 4).Q(sx - 4, y0 - 9, sx, y0 - 13).Q(sx + 4, y0 - 17, sx, y0 - 21).end();
          }
        }
      } },
    { id: 'jug', name: 'jug', a: 'a', tell: ['spout', 'handle'], tellText: 'the spout and the handle',
      draw: function (r, p) {
        var w = r.f(32, 48), h = r.f(42, 62), belly = r.f(2, 9), neck = r.f(0, 5), sp = r.f(6, 11), hs = r.f(11, 17), th = r.f(3.5, 5);
        var hy2 = r.f(0.5, 0.68), foot = r.f(0, 4), band = r.b(0.4);
        var y0 = 22, y1 = y0 + h, x0 = 50 - w / 2, x1 = 50 + w / 2;
        p.part('spout').M(x0 + 7, y0).L(x0 - sp, y0 - sp * 0.55).Q(x0 - sp * 0.3, y0 + 4, x0 + neck, y0 + 10).end();
        p.part('body').M(x0 + 7, y0).L(x1 - neck, y0).C(x1 - neck, y0 + h * 0.25, x1 + belly, y0 + h * 0.4, x1 + belly * 0.6, y0 + h * 0.72)
          .Q(x1 - foot, y1, x1 - foot - 6, y1).L(x0 + foot + 6, y1).Q(x0 + foot, y1, x0 - belly * 0.6, y0 + h * 0.72)
          .C(x0 - belly, y0 + h * 0.4, x0 + neck, y0 + h * 0.25, x0 + neck, y0 + 10).end();
        var ax = x1 - neck + 0.5, ay = y0 + 4, bx = x1 + belly * 0.5, by = y0 + h * hy2;
        p.part('handle').M(ax, ay).C(ax + hs + 2, ay - 3, bx + hs, by - 4, bx, by).end();
        p.M(ax + 0.5, ay + th).C(ax + hs - th + 1, ay + th - 1, bx + hs - th, by - th - 2, bx - 0.5, by - th).end();
        if (band) { var yb = y0 + h * r.f(0.3, 0.45); p.part('band').line(x0 - belly * 0.4 + 1.5, yb, x1 + belly * 0.4 - 1.5, yb); }
      } },
    { id: 'kettle', name: 'kettle', a: 'a', tell: ['spout', 'handle'], tellText: 'the spout and the handle over the top',
      draw: function (r, p) {
        var wb = r.f(48, 64), hb = r.f(28, 42), topf = r.f(0.52, 0.72), hh = r.f(13, 24), hwf = r.f(0.85, 1.2), th = r.f(3, 4.5);
        var sl = r.f(16, 26), sa = r.f(35, 60), sw0 = r.f(7, 10), sw1 = r.f(3.5, 5), lh = r.f(3, 6), kr = r.f(2.5, 4);
        var y1 = 85, y0 = y1 - hb, bx0 = 50 - wb / 2, bx1 = 50 + wb / 2, topw = wb * topf, tx0 = 50 - topw / 2, tx1 = 50 + topw / 2;
        p.part('body').M(bx0 + 4, y1).L(bx1 - 4, y1).Q(bx1, y1, bx1, y1 - 4).C(bx1, y0 + hb * 0.3, tx1 + 2, y0, tx1, y0).L(tx0, y0)
          .C(tx0 - 2, y0, bx0, y0 + hb * 0.3, bx0, y1 - 4).Q(bx0, y1, bx0 + 4, y1).Z();
        var lw = topw * r.f(0.55, 0.8);
        p.part('lid').M(50 - lw / 2, y0).Q(50, y0 - lh * 2, 50 + lw / 2, y0).end();
        p.circle(50, y0 - lh - kr + 0.5, kr);
        var hw = topw * hwf;
        p.part('handle').M(50 - hw / 2, y0 + 1).C(50 - hw / 2, y0 - hh, 50 + hw / 2, y0 - hh, 50 + hw / 2, y0 + 1).end();
        p.M(50 - hw / 2 + th, y0 + 0.5).C(50 - hw / 2 + th, y0 - hh + th * 1.4, 50 + hw / 2 - th, y0 - hh + th * 1.4, 50 + hw / 2 - th, y0 + 0.5).end();
        var c = cosD(sa), sn = sinD(sa), b1x = bx0 + 2.5, b1y = y1 - hb * 0.16, b2x = bx0 + 4, b2y = b1y - sw0;
        var tx = (b1x + b2x) / 2 - c * sl, ty = (b1y + b2y) / 2 - sn * sl;
        p.part('spout').M(b1x, b1y).L(tx - sn * sw1 / 2, ty + c * sw1 / 2).L(tx + sn * sw1 / 2, ty - c * sw1 / 2).L(b2x, b2y).end();
      } },
    { id: 'bucket', name: 'bucket', a: 'a', tell: ['bail'], tellText: 'the arched handle over the top',
      draw: function (r, p) {
        var wt = r.f(46, 62), wbf = r.f(0.66, 0.86), h = r.f(36, 52), rb = r.f(4, 7), bh = r.f(14, 26), grip = r.b(0.4), band2 = r.b(0.5), ear = r.f(2, 3);
        var wb = wt * wbf, y0 = 42, y1 = y0 + h, sl = function (f) { return 50 - wt / 2 + (wt - wb) / 2 * f; }, sr = function (f) { return 50 + wt / 2 - (wt - wb) / 2 * f; };
        p.part('body').M(50 - wt / 2, y0).L(50 + wt / 2, y0).L(sr((h - 3) / h), y1 - 3).Q(50 + wb / 2, y1, 50 + wb / 2 - 3, y1).L(50 - wb / 2 + 3, y1).Q(50 - wb / 2, y1, sl((h - 3) / h), y1 - 3).Z();
        p.part('rim').line(sl(rb / h) + 0.5, y0 + rb, sr(rb / h) - 0.5, y0 + rb);
        if (band2) p.line(sl(0.82) + 0.5, y0 + h * 0.82, sr(0.82) - 0.5, y0 + h * 0.82);
        var ex0 = sl(0.2) + ear + 1, ex1 = sr(0.2) - ear - 1, ey = y0 + h * 0.2;
        p.part('bail').circle(ex0, ey, ear).circle(ex1, ey, ear);
        p.M(ex0 - ear * 0.7, ey - ear * 0.7).C(ex0 - 4, y0 - bh * 1.3, ex1 + 4, y0 - bh * 1.3, ex1 + ear * 0.7, ey - ear * 0.7).end();
        if (grip) { var gy = y0 - bh * 0.95; p.part('grip').rrect(50 - 7, gy - 2.5, 14, 5, 2.5); }
      } },
    /* ---- group 2, tall containers ---- */
    { id: 'bottle', name: 'bottle', a: 'a', tell: ['neck', 'cap'], tellText: 'the narrow neck and the cap',
      draw: function (r, p) {
        var w = r.f(24, 40), hb = r.f(40, 60), wnf = r.f(0.3, 0.46), hn = r.f(9, 18), hs = r.f(6, 14), ch = r.f(5, 8), rb = r.f(3, 7), label = r.b(0.6);
        var wn = w * wnf, yb = 95, ys = yb - hb, yn = ys - hs, yt = yn - hn, xl = 50 - w / 2, xr = 50 + w / 2, nl = 50 - wn / 2, nr = 50 + wn / 2;
        p.part('body').M(xl, ys).L(xl, yb - rb).Q(xl, yb, xl + rb, yb).L(xr - rb, yb).Q(xr, yb, xr, yb - rb).L(xr, ys).end();
        p.part('neck').M(xl, ys).C(xl, ys - hs * 0.6, nl, yn + hs * 0.3, nl, yn).L(nl, yt).end();
        p.M(xr, ys).C(xr, ys - hs * 0.6, nr, yn + hs * 0.3, nr, yn).L(nr, yt).end();
        p.part('cap').rect(nl - 1.5, yt - ch, wn + 3, ch);
        if (label) { var ly = ys + hb * r.f(0.18, 0.32), lh = hb * r.f(0.25, 0.4); p.part('label').line(xl, ly, xr, ly).line(xl, ly + lh, xr, ly + lh); }
      } },
    { id: 'vase', name: 'vase', a: 'a', tell: ['lip'], tellText: 'the flared rim on a narrow neck',
      draw: function (r, p) {
        var h = r.f(54, 76), wb = r.f(30, 46), wn = r.f(11, 18), wl = r.f(20, 32), wf = r.f(15, 24), pb = r.f(0.28, 0.45), pn = r.f(0.72, 0.84), band = r.b(0.45);
        var yb = 92, yt = yb - h, ybul = yb - h * pb, yn = yb - h * pn;
        p.part('lip').M(50 - wn / 2, yn).Q(50 - wn / 2, yt + (yn - yt) * 0.4, 50 - wl / 2, yt).L(50 + wl / 2, yt).Q(50 + wn / 2, yt + (yn - yt) * 0.4, 50 + wn / 2, yn).end();
        p.part('body').M(50 + wn / 2, yn).C(50 + wn / 2, yn + (ybul - yn) * 0.4, 50 + wb / 2, ybul - (ybul - yn) * 0.4, 50 + wb / 2, ybul)
          .C(50 + wb / 2, ybul + (yb - ybul) * 0.55, 50 + wf / 2 + 2, yb - 3, 50 + wf / 2, yb).L(50 - wf / 2, yb)
          .C(50 - wf / 2 - 2, yb - 3, 50 - wb / 2, ybul + (yb - ybul) * 0.55, 50 - wb / 2, ybul)
          .C(50 - wb / 2, ybul - (ybul - yn) * 0.4, 50 - wn / 2, yn + (ybul - yn) * 0.4, 50 - wn / 2, yn).end();
        if (band) { var dy = ybul - (ybul - yn) * 0.25; p.part('band').M(50 - wb * 0.42, dy).Q(50, dy + 4, 50 + wb * 0.42, dy).end(); }
      } },
    { id: 'candle', name: 'candle', a: 'a', tell: ['flame'], tellText: 'the flame on its wick',
      draw: function (r, p) {
        var w = r.f(15, 26), h = r.f(38, 58), fh = r.f(13, 21), fw = r.f(6, 11), wick = r.f(3, 5), holder = r.b(0.55), drip = r.b(0.5);
        var yb = 92, yt = yb - h, xl = 50 - w / 2, xr = 50 + w / 2;
        p.part('body').rect(xl, yt, w, h);
        if (drip) {
          var dx = 50 + w * r.f(-0.3, 0.15), dl = r.f(5, 10);
          p.part('drip').M(xl, yt + 3).L(dx, yt + 3).L(dx, yt + dl).Q(dx + 1.6, yt + dl + 3, dx + 3.2, yt + dl).L(dx + 3.2, yt + 3).L(xr, yt + 3).end();
        }
        p.part('flame').line(50, yt, 50, yt - wick);
        var fb = yt - wick - 0.5, ft = fb - fh;
        p.M(50, ft).C(50 + fw * 0.35, ft + fh * 0.35, 50 + fw * 0.75, fb - fh * 0.25, 50, fb).C(50 - fw * 0.75, fb - fh * 0.25, 50 - fw * 0.35, ft + fh * 0.35, 50, ft).Z();
        if (holder) {
          var dw = w * r.f(1.9, 2.5), hy = yb + 1;
          p.part('holder').M(50 - dw / 2, hy).L(50 + dw / 2, hy).Q(50 + dw / 2 - 2, hy + 6, 50 + dw * 0.3, hy + 6).L(50 - dw * 0.3, hy + 6).Q(50 - dw / 2 + 2, hy + 6, 50 - dw / 2, hy).Z();
          p.circle(50 + dw / 2 + 3.5, hy + 2.5, 3.2);
        }
      } },
    { id: 'lamp', name: 'lamp', a: 'a', tell: ['shade'], tellText: 'the shade over a thin stem',
      draw: function (r, p) {
        var st = r.f(14, 26), sb = r.f(30, 48), sh = r.f(18, 30), stemH = r.f(18, 32), stemW = r.f(2.5, 5), bw = r.f(20, 34), bh = r.f(5, 10), curved = r.b(0.4), chain = r.b(0.5);
        var ys0 = 10, ys1 = ys0 + sh, ye = ys1 + stemH, yb = ye + bh;
        if (curved) p.part('shade').M(50 - st / 2, ys0).L(50 + st / 2, ys0).Q(50 + sb * 0.36, ys0 + sh * 0.35, 50 + sb / 2, ys1).L(50 - sb / 2, ys1).Q(50 - sb * 0.36, ys0 + sh * 0.35, 50 - st / 2, ys0).Z();
        else p.part('shade').M(50 - st / 2, ys0).L(50 + st / 2, ys0).L(50 + sb / 2, ys1).L(50 - sb / 2, ys1).Z();
        p.part('stem').line(50 - stemW / 2, ys1, 50 - stemW / 2, ye).line(50 + stemW / 2, ys1, 50 + stemW / 2, ye);
        p.part('base').M(50 - bw / 2, yb).Q(50 - bw / 2, ye, 50, ye).Q(50 + bw / 2, ye, 50 + bw / 2, yb).Z();
        if (chain) { var cx = 50 + sb * 0.28; p.part('chain').line(cx, ys1, cx, ys1 + 9).circle(cx, ys1 + 11, 1.8); }
      } },
    /* ---- group 3, tools (upright: the handle down) ---- */
    { id: 'hammer', name: 'hammer', a: 'a', tell: ['head'], tellText: 'the heavy head across the top',
      draw: function (r, p) {
        var hl = r.f(56, 74), hw = r.f(7, 11), headW = r.f(38, 52), headH = r.f(12, 18), claw = r.b(0.65), grip = r.b(0.6), off = r.f(0.38, 0.5);
        var cx = 50, yh0 = 15, yh1 = yh0 + headH, yb = yh1 + hl, xa = cx - headW * off, xb = cx + headW * (1 - off);
        p.part('handle').M(cx - hw / 2, yh1).L(cx - hw * 0.58, yb - 4).Q(cx - hw * 0.58, yb, cx, yb).Q(cx + hw * 0.58, yb, cx + hw * 0.58, yb - 4).L(cx + hw / 2, yh1).end();
        if (grip) { var gy = yb - hl * r.f(0.3, 0.42); p.part('grip').line(cx - hw * 0.55, gy, cx + hw * 0.55, gy); }
        if (claw) p.part('head').M(xa, yh0).L(cx + hw / 2, yh0).Q(xb - 4, yh0, xb, yh1 + 5).L(xb - 4, yh1 + 3).Q(cx + hw / 2 + 4, yh1, cx + hw / 2, yh1).L(xa, yh1).Z();
        else p.part('head').M(xa, yh0 + 1.5).L(xa + 2, yh0).L(xb - 2, yh0).L(xb, yh0 + 1.5).L(xb, yh1 - 1.5).L(xb - 2, yh1).L(xa + 2, yh1).L(xa, yh1 - 1.5).Z();
      } },
    { id: 'axe', name: 'axe', a: 'an', tell: ['blade'], tellText: 'the wide curved blade on one side',
      draw: function (r, p) {
        var hl = r.f(56, 76), hw = r.f(6, 9), curve = r.f(-5, 5), bw = r.f(22, 32), be = r.f(30, 42), bn = r.f(11, 15), poll = r.f(5, 9);
        var cx = 50, yt = 14, yb = yt + bn + hl;
        p.part('handle').M(cx - hw / 2, yt + bn).Q(cx - hw / 2 + curve, yt + bn + hl / 2, cx - hw * 0.6, yb - 3).Q(cx, yb + 2, cx + hw * 0.6, yb - 3).Q(cx + hw / 2 + curve, yt + bn + hl / 2, cx + hw / 2, yt + bn).end();
        var e = cx + hw / 2 + bw, m = yt + bn / 2;
        p.part('blade').M(cx - hw / 2 - poll, yt).L(cx + hw / 2 + 2, yt).Q(cx + hw / 2 + bw * 0.6, yt + 1, e, m - be / 2).Q(e + be * 0.18, m, e, m + be / 2)
          .Q(cx + hw / 2 + bw * 0.6, yt + bn - 1, cx + hw / 2 + 2, yt + bn).L(cx - hw / 2 - poll, yt + bn).Z();
      } },
    { id: 'saw', name: 'saw', a: 'a', tell: ['teeth', 'handle'], tellText: 'the row of teeth and the handle',
      draw: function (r, p) {
        var bl = r.f(52, 66), w0 = r.f(24, 31), w1 = r.f(12, 17), nt = 8 + r.k(5), td = r.f(3.5, 5), hh = r.f(20, 26), hw = r.f(28, 36), hole = r.f(0.45, 0.6);
        var cx = 50, yTip = 8, yJ = yTip + bl;
        p.part('blade').M(cx + w0 / 2, yJ).L(cx + w1 / 2, yTip).L(cx - w1 / 2, yTip).end();
        p.part('teeth').M(cx - w1 / 2, yTip);
        for (var i = 1; i <= nt; i++) {
          var f0 = (i - 0.5) / nt, f1 = i / nt;
          p.L(cx - w1 / 2 - (w0 - w1) / 2 * f0 - td, yTip + bl * f0).L(cx - w1 / 2 - (w0 - w1) / 2 * f1, yTip + bl * f1);
        }
        p.end();
        var hx0 = cx - w0 / 2 - 3, hx1 = cx + w0 / 2 + 4;
        p.part('handle').M(hx0, yJ).L(hx1, yJ - 4).C(cx + hw / 2 + 4, yJ - 1, cx + hw / 2 + 3, yJ + hh, cx + hw * 0.15, yJ + hh).L(cx - hw / 2 + 4, yJ + hh)
          .Q(cx - hw / 2, yJ + hh, cx - hw / 2, yJ + hh - 4).L(hx0, yJ + 3).Z();
        p.rrect(cx - hw * hole / 2 + 1, yJ + 4, hw * hole, hh - 10, 3.5);
      } },
    { id: 'shovel', name: 'shovel', a: 'a', tell: ['blade', 'grip'], tellText: 'the wide blade and the grip at the end of the shaft',
      draw: function (r, p) {
        var sl = r.f(40, 54), sw = r.f(4, 6.5), bw = r.f(30, 40), bh = r.f(30, 40), pointed = r.b(0.5), dGrip = r.b(0.6), sock = r.f(6, 10), gw = r.f(14, 20);
        var cx = 50, yg0 = 6, gh = dGrip ? r.f(10, 14) : 5, ys0 = yg0 + gh, ys1 = ys0 + sl, yb0 = ys1 + sock, yb1 = yb0 + bh;
        if (dGrip) p.part('grip').rrect(cx - gw / 2, yg0, gw, gh, gh * 0.45).rrect(cx - gw / 2 + 3, yg0 + 3, gw - 6, gh - 6, (gh - 6) * 0.45);
        else p.part('grip').rrect(cx - gw / 2, yg0, gw, gh, 2);
        p.part('shaft').line(cx - sw / 2, ys0, cx - sw / 2, ys1).line(cx + sw / 2, ys0, cx + sw / 2, ys1);
        p.part('blade').M(cx - sw / 2, ys1).L(cx - sw * 1.3, yb0).end().M(cx + sw / 2, ys1).L(cx + sw * 1.3, yb0).end();
        if (pointed) p.M(cx - bw / 2, yb0).L(cx + bw / 2, yb0).C(cx + bw / 2, yb0 + bh * 0.62, cx + bw * 0.2, yb1 - 4, cx, yb1).C(cx - bw * 0.2, yb1 - 4, cx - bw / 2, yb0 + bh * 0.62, cx - bw / 2, yb0).Z();
        else p.M(cx - bw / 2, yb0).L(cx + bw / 2, yb0).L(cx + bw / 2, yb1 - 6).Q(cx + bw / 2, yb1, cx + bw / 2 - 6, yb1).L(cx - bw / 2 + 6, yb1).Q(cx - bw / 2, yb1, cx - bw / 2, yb1 - 6).Z();
      } },
    /* ---- group 4, cutlery (upright) ---- */
    { id: 'spoon', name: 'spoon', a: 'a', tell: ['bowl'], tellText: 'the oval bowl at the end',
      draw: function (r, p) {
        var bw = r.f(22, 30), bl = r.f(32, 42), hl = r.f(40, 52), he = r.f(6, 10), nw = r.f(3, 5), egg = r.f(0.55, 0.7);
        var cx = 50, yb0 = 8, yb1 = yb0 + bl, ye = yb1 + hl;
        p.part('bowl').M(cx, yb0).C(cx + bw * egg, yb0, cx + bw * 0.5, yb1, cx, yb1).C(cx - bw * 0.5, yb1, cx - bw * egg, yb0, cx, yb0).Z();
        p.part('handle').M(cx - nw / 2, yb1 - 0.4).Q(cx - nw / 2, ye - hl * 0.4, cx - he / 2, ye - he * 0.7).Q(cx - he / 2, ye, cx, ye).Q(cx + he / 2, ye, cx + he / 2, ye - he * 0.7).Q(cx + nw / 2, ye - hl * 0.4, cx + nw / 2, yb1 - 0.4).end();
      } },
    { id: 'fork', name: 'fork', a: 'a', tell: ['tines'], tellText: 'the row of prongs',
      draw: function (r, p) {
        var nt = r.b(0.5) ? 4 : 3, tl = r.f(20, 28), hw = r.f(18, 26), sh = r.f(9, 13), hl = r.f(40, 52), he = r.f(6, 9), nw = r.f(3, 5), gr = r.f(0.7, 1.1);
        var cx = 50, yt = 8, ytb = yt + tl, ysh = ytb + sh, ye = ysh + hl, tw = hw / (nt + (nt - 1) * gr), g = tw * gr;
        p.part('tines').M(cx - hw / 2, ytb + 2);
        for (var i = 0; i < nt; i++) {
          var xl = cx - hw / 2 + i * (tw + g), xr = xl + tw;
          p.L(xl, yt + 1.5).Q(xl + tw / 2, yt - 1, xr, yt + 1.5).L(xr, ytb);
          if (i < nt - 1) p.Q(xr + g / 2, ytb + g * 0.9, xr + g, ytb);
        }
        p.L(cx + hw / 2, ytb + 2).end();
        p.part('handle').M(cx - hw / 2, ytb + 2).Q(cx - hw / 2, ysh - 2, cx - nw / 2, ysh).Q(cx - nw / 2, ye - hl * 0.4, cx - he / 2, ye - he * 0.7).Q(cx - he / 2, ye, cx, ye)
          .Q(cx + he / 2, ye, cx + he / 2, ye - he * 0.7).Q(cx + nw / 2, ye - hl * 0.4, cx + nw / 2, ysh).Q(cx + hw / 2, ysh - 2, cx + hw / 2, ytb + 2).end();
      } },
    { id: 'knife', name: 'knife', a: 'a', tell: ['blade'], tellText: 'the long blade with one sharp edge',
      draw: function (r, p) {
        var bl = r.f(48, 60), bw = r.f(14, 22), hl = r.f(30, 38), hw = r.f(9, 13), rivets = r.b(0.6), bolster = r.b(0.5), tip = r.f(0.25, 0.45);
        var cx = 50, yt = 6, yj = yt + bl, ye = yj + hl, xs = cx + bw / 2 - 1, xe = cx - bw / 2;
        p.part('blade').M(xs, yj).L(xs, yt + bl * 0.22).Q(xs, yt + 2, cx + bw * 0.05, yt).Q(xe, yt + bl * tip, xe, yj - 3).L(xe, yj).end();
        var hx = cx - hw / 2 + (bw - hw) * 0.25;
        p.part('handle').rrect(hx, yj, hw, hl, hw * 0.4);
        if (bolster) p.line(hx, yj + 4, hx + hw, yj + 4);
        if (rivets) for (var k = 0; k < 3; k++) p.circle(hx + hw / 2, yj + hl * (0.3 + 0.25 * k), 1.5);
      } },
    { id: 'ladle', name: 'ladle', a: 'a', tell: ['bowl', 'hook'], tellText: 'the deep round bowl and the hooked handle',
      draw: function (r, p) {
        var br = r.f(18, 24), bd = r.f(0.8, 1), hl = r.f(42, 56), hw = r.f(3.5, 5), hook = r.f(5, 8), lean = r.f(-6, 4);
        var cx = 50, yb = 92, yr = yb - br * bd, yt = yr - hl;
        p.part('bowl').M(cx + br, yr).A(cx, yr, br, br * bd, 0, 180).Z();
        var x0 = cx + br - hw, x1 = cx + br, tx0 = x0 + lean, tx1 = x1 + lean, hc = tx0 + hw / 2 - hook - hw / 2;
        p.part('handle').M(x0, yr).L(tx0, yt + hook).end().M(x1, yr).L(tx1, yt + hook).end();
        p.part('hook').M(tx1, yt + hook).A(tx1 - hook - hw / 2, yt + hook, hook + hw / 2, hook + hw / 2, 0, -180).L(tx1 - 2 * hook - hw, yt + hook + 3).end();
        p.M(tx0, yt + hook).A(tx0 - hook + hw / 2, yt + hook, hook - hw / 2, hook - hw / 2, 0, -180).L(tx0 - 2 * hook + hw, yt + hook + 3).end();
        p.line(tx1 - 2 * hook - hw, yt + hook + 3, tx0 - 2 * hook + hw, yt + hook + 3);
        void hc;
      } },
    /* ---- group 5, round things ---- */
    { id: 'clock', name: 'clock', a: 'a', tell: ['hands', 'ticks'], tellText: 'the two hands and the hour marks',
      draw: function (r, p) {
        var R = r.f(34, 46), dbl = r.b(0.5), n = r.b(0.5) ? 12 : 4, tl = r.f(4, 8), ha = r.f(0, 360), md = r.f(60, 300), alarm = r.b(0.35), inner = r.f(3, 5);
        var cx = 50, cy = 52, Ri = dbl ? R - inner : R - 2;
        p.part('rim').circle(cx, cy, R);
        if (dbl) p.circle(cx, cy, Ri);
        p.part('ticks');
        for (var i = 0; i < n; i++) { var a = i * 360 / n, l = n === 12 && i % 3 ? tl * 0.6 : tl; p.line(cx + (Ri - 1.5 - l) * cosD(a), cy + (Ri - 1.5 - l) * sinD(a), cx + (Ri - 1.5) * cosD(a), cy + (Ri - 1.5) * sinD(a)); }
        var ma = ha + md;
        p.part('hands').line(cx, cy, cx + Ri * 0.5 * cosD(ha), cy + Ri * 0.5 * sinD(ha)).line(cx, cy, cx + Ri * 0.76 * cosD(ma), cy + Ri * 0.76 * sinD(ma)).circle(cx, cy, 2);
        if (alarm) {
          p.part('bells');
          for (var s = -1; s <= 1; s += 2) {
            var ba = 270 + s * 38, bx = cx + (R + 2) * cosD(ba), by = cy + (R + 2) * sinD(ba);
            p.arc(bx, by, 8, 6, 180 + s * 18, 360 + s * 18);
            p.line(cx + R * 0.6 * s, cy + R * 0.8, cx + R * 0.75 * s, cy + R + 6);
          }
        }
      } },
    { id: 'sun', name: 'sun', a: 'the', tell: ['rays'], tellText: 'the rays all round',
      draw: function (r, p) {
        var R = r.f(17, 26), n = [8, 10, 12][r.k(3)], rl = r.f(10, 18), gap = r.f(3, 6), tri = r.b(0.45), rot0 = r.f(0, 36), alt = r.b(0.4);
        var cx = 50, cy = 50;
        p.part('core').circle(cx, cy, R);
        p.part('rays');
        if (tri) {
          p.M(cx + (R + gap) * cosD(rot0), cy + (R + gap) * sinD(rot0));
          for (var k = 1; k < 2 * n; k++) { var a = rot0 + k * 180 / n, rr = k % 2 ? R + gap + rl : R + gap; p.L(cx + rr * cosD(a), cy + rr * sinD(a)); }
          p.Z();
        } else {
          for (var i = 0; i < n; i++) { var b = rot0 + i * 360 / n, l = alt && i % 2 ? rl * 0.6 : rl; p.line(cx + (R + gap) * cosD(b), cy + (R + gap) * sinD(b), cx + (R + gap + l) * cosD(b), cy + (R + gap + l) * sinD(b)); }
        }
      } },
    { id: 'flower', name: 'flower', a: 'a', tell: ['petals'], tellText: 'the petals round the middle',
      draw: function (r, p) {
        var rc = r.f(5, 8), n = 5 + r.k(4), pl = r.f(13, 20), stem = r.b(0.55), sl = r.f(20, 34), leaves = r.k(3), rot0 = r.f(0, 72), fat = r.f(0.85, 1.05), bend = r.f(-6, 6);
        var cx = 50, cy = 38, step = 360 / n;
        p.part('centre').circle(cx, cy, rc);
        p.part('petals');
        for (var i = 0; i < n; i++) {
          var ac = rot0 + (i + 0.5) * step, w0 = step * 0.3, w1 = step * 0.42 * fat, ri = rc + 1.2, rm = rc + pl * 0.62, rt = rc + pl;
          p.M(cx + ri * cosD(ac - w0), cy + ri * sinD(ac - w0)).C(cx + rm * cosD(ac - w1), cy + rm * sinD(ac - w1), cx + rt * cosD(ac - w1 * 0.45), cy + rt * sinD(ac - w1 * 0.45), cx + rt * cosD(ac), cy + rt * sinD(ac), 8)
            .C(cx + rt * cosD(ac + w1 * 0.45), cy + rt * sinD(ac + w1 * 0.45), cx + rm * cosD(ac + w1), cy + rm * sinD(ac + w1), cx + ri * cosD(ac + w0), cy + ri * sinD(ac + w0), 8).end();
        }
        if (stem) {
          var y0 = cy + rc + pl * 0.75, y1 = y0 + sl;
          p.part('stem').M(cx, y0).Q(cx + bend, y0 + sl / 2, cx + bend * 0.4, y1).end();
          for (var k = 0; k < leaves; k++) {
            var s = k ? -1 : 1, ly = y0 + sl * (0.45 + 0.2 * k), lx = cx + bend * 0.35;
            p.part('leaf').M(lx, ly).Q(lx + s * 8, ly - 9, lx + s * 15, ly - 6).Q(lx + s * 9, ly + 1, lx, ly).Z();
          }
        }
      } },
    { id: 'wheel', name: 'wheel', a: 'a', tell: ['spokes'], tellText: 'the spokes from the hub',
      draw: function (r, p) {
        var R = r.f(36, 46), tyre = r.f(4, 8), hub = r.f(4, 8), n = [5, 6, 8, 10, 12][r.k(5)], dbl = r.b(0.4), rot0 = r.f(0, 36), hub2 = r.b(0.5);
        var cx = 50, cy = 50, Ri = R - tyre;
        p.part('rim').circle(cx, cy, R).circle(cx, cy, Ri);
        p.part('hub').circle(cx, cy, hub);
        if (hub2) p.circle(cx, cy, hub * 0.45);
        p.part('spokes');
        for (var i = 0; i < n; i++) {
          var a = rot0 + i * 360 / n, c = cosD(a), s = sinD(a);
          if (dbl) { p.line(cx + hub * c - 1.3 * s, cy + hub * s + 1.3 * c, cx + Ri * c - 1.3 * s, cy + Ri * s + 1.3 * c); p.line(cx + hub * c + 1.3 * s, cy + hub * s - 1.3 * c, cx + Ri * c + 1.3 * s, cy + Ri * s - 1.3 * c); }
          else p.line(cx + hub * c, cy + hub * s, cx + Ri * c, cy + Ri * s);
        }
      } },
    /* ---- group 6, vehicles (side view, facing right) ---- */
    { id: 'car', name: 'car', a: 'a', tell: ['cabin', 'wheels'], tellText: 'the low cabin with windows over two wheels',
      draw: function (r, p) {
        var L = r.f(78, 96), bh = r.f(10, 15), ch = r.f(13, 19), cf = r.f(0.38, 0.54), co = r.f(0.18, 0.3), wr = r.f(7.5, 10.5), sF = r.f(6, 12), sR = r.f(4, 10), wf = r.f(0.16, 0.24), win2 = r.b(0.6), light = r.b(0.5);
        if (bh < wr + 5) bh = wr + 5; // the arches stay under the bonnet's line
        var x0 = 50 - L / 2, x1 = 50 + L / 2, yg = 80, yb = yg - wr, yt = yb - bh, yr = yt - ch, wo = Math.max(L * wf, wr + 7), w1 = x0 + wo, w2 = x1 - wo, xc0 = x0 + L * co, xc1 = xc0 + L * cf;
        p.part('body').M(xc0, yt).L(x0 + 5, yt).Q(x0, yt, x0, yt + 5).L(x0, yb - 2).Q(x0, yb, x0 + 2, yb).arches(x0 + 2, x1 - 2, yb, [w1, w2], wr + 2).Q(x1, yb, x1, yb - 3).L(x1, yt + 5).Q(x1, yt, x1 - 6, yt).L(xc1, yt).end();
        p.part('cabin').M(xc0, yt).L(xc0 + sR, yr).L(xc1 - sF, yr).L(xc1, yt).end();
        p.part('windows');
        if (win2) { var xm = (xc0 + xc1) / 2; p.M(xc0 + sR * 0.7 + 3, yt - 2).L(xc0 + sR + 2.5, yr + 2.5).L(xm - 1.5, yr + 2.5).L(xm - 1.5, yt - 2).Z(); p.M(xm + 1.5, yt - 2).L(xm + 1.5, yr + 2.5).L(xc1 - sF - 2, yr + 2.5).L(xc1 - sF * 0.3 - 3, yt - 2).Z(); }
        else p.M(xc0 + sR * 0.7 + 3, yt - 2).L(xc0 + sR + 2.5, yr + 2.5).L(xc1 - sF - 2, yr + 2.5).L(xc1 - sF * 0.3 - 3, yt - 2).Z();
        p.part('wheels').circle(w1, yb, wr).circle(w2, yb, wr).circle(w1, yb, wr * 0.4).circle(w2, yb, wr * 0.4);
        if (light) p.part('light').circle(x1 - 3.5, yt + 4, 1.8);
      } },
    { id: 'truck', name: 'truck', a: 'a', tell: ['box', 'cab'], tellText: 'the tall load box behind the cab',
      draw: function (r, p) {
        var L = r.f(82, 100), cargoH = r.f(26, 36), cabH = r.f(20, 28), cabL = r.f(24, 30), wr = r.f(7, 9.5), three = r.b(0.4), panels = r.b(0.4);
        var x0 = 50 - L / 2, x1 = 50 + L / 2, yg = 82, yc = yg - wr, xcab = x1 - cabL, rw = three ? [x0 + L * 0.13, x0 + L * 0.13 + 2 * wr + 4] : [x0 + L * 0.18];
        p.part('box').M(xcab - 2, yc).L(xcab - 2, yc - cargoH).L(x0, yc - cargoH).L(x0, yc).arches(x0, xcab - 2, yc, rw, wr + 2).end();
        if (panels) for (var k = 1; k < 3; k++) { var px = x0 + (xcab - 2 - x0) * k / 3; p.line(px, yc - cargoH + 3, px, yc - wr - 4); }
        var fw = x1 - cabL * 0.5;
        p.part('cab').M(xcab, yc).L(xcab, yc - cabH).L(x1 - cabL * 0.42, yc - cabH).L(x1, yc - cabH * 0.42).L(x1, yc).arches(x1, xcab, yc, [fw], wr + 2).Z();
        // the window keeps 3.5 units inside the slanted windshield
        var wsx = function (t) { return x1 - cabL * 0.42 * (1 - t) - 5; }, wsy = function (t) { return yc - cabH + t * 0.58 * cabH; };
        p.part('window').M(xcab + 3, wsy(0.14)).L(wsx(0.14), wsy(0.14)).L(wsx(0.75), wsy(0.75)).L(xcab + 3, wsy(0.75)).Z();
        p.part('wheels');
        rw.concat([fw]).forEach(function (x) { p.circle(x, yc, wr).circle(x, yc, wr * 0.4); });
      } },
    { id: 'bus', name: 'bus', a: 'a', tell: ['windows'], tellText: 'the long row of windows',
      draw: function (r, p) {
        var L = r.f(80, 94), H = r.f(40, 50), nw = 4 + r.k(3), wr = r.f(7, 9), wh = r.f(0.27, 0.35), rad = r.f(4, 8), door = r.f(0.5, 0.75);
        var x0 = 50 - L / 2, x1 = 50 + L / 2, yg = 84, yb = yg - wr, yt = yb - H, w1 = x0 + L * 0.2, w2 = x1 - L * 0.2;
        p.part('body').M(x0 + rad, yt).L(x1 - rad - 3, yt).Q(x1 - 2, yt, x1 - 1, yt + rad + 2).L(x1, yb - 3).Q(x1, yb, x1 - 3, yb).arches(x1 - 3, x0 + 3, yb, [w1, w2], wr + 2)
          .Q(x0, yb, x0, yb - 3).L(x0, yt + rad).Q(x0, yt, x0 + rad, yt).Z();
        var wy0 = yt + 4, wy1 = yt + 4 + H * wh, wx0 = x0 + 4, wx1 = x1 - 14, ww = (wx1 - wx0 - (nw - 1) * 2.5) / nw;
        p.part('windows');
        for (var i = 0; i < nw; i++) p.rect(wx0 + i * (ww + 2.5), wy0, ww, wy1 - wy0);
        p.part('front').M(x1 - 11, wy0).L(x1 - 4, wy0).L(x1 - 2.2, wy1).L(x1 - 11, wy1).Z();
        var dw = 8, dx = w2 - wr - 4;
        p.part('door').M(dx - dw, yb).L(dx - dw, wy1 + 3).L(dx, wy1 + 3).L(dx, yb).end().line(dx - dw / 2, wy1 + 3, dx - dw / 2, yb - (yb - wy1) * (1 - door));
        p.part('wheels').circle(w1, yb, wr).circle(w2, yb, wr).circle(w1, yb, wr * 0.4).circle(w2, yb, wr * 0.4);
      } },
    { id: 'tractor', name: 'tractor', a: 'a', tell: ['wheels'], tellText: 'the big back wheel and the small front wheel',
      draw: function (r, p) {
        var Rr = r.f(16, 22), rf = r.f(9, 12), hoodL = r.f(30, 44), hoodH = r.f(11, 16), cabH = r.f(18, 25), cabL = r.f(24, 32), exh = r.b(0.8), tread = r.b(0.5);
        var yg = 85, xr = 30, yr = yg - Rr, xf = xr + Rr + hoodL * 0.7, yf = yg - rf;
        p.part('wheels').circle(xr, yr, Rr).circle(xr, yr, Rr * 0.42).circle(xf, yf, rf).circle(xf, yf, rf * 0.42);
        if (tread) for (var k = 0; k < 8; k++) { var a = k * 45 + 22; p.line(xr + Rr * 0.72 * cosD(a), yr + Rr * 0.72 * sinD(a), xr + Rr * 0.95 * cosD(a), yr + Rr * 0.95 * sinD(a)); }
        var fr = Rr + 3, hx0 = xr + Rr * 0.85, hx1 = xf + rf + 2, hy1 = yf - rf - 2, hy0 = hy1 - hoodH, cx0 = hx0 - cabL, fy = yr - fr;
        var ct = Math.min(fy, hy0) - cabH, dxb = cx0 - xr, yback = Math.abs(dxb) < fr ? yr - Math.sqrt(fr * fr - dxb * dxb) : yr;
        p.part('cab').M(cx0, yback).L(cx0, ct).end().M(hx0, ct).L(hx0, hy1).end();
        p.rect(cx0 - 3, ct - 3, cabL + 6, 3).rect(cx0 + 3, ct + 3, cabL - 6, cabH * 0.42);
        p.part('fender').arc(xr, yr, fr, fr, 180, 300);
        p.part('hood').M(hx0, hy0).L(hx1 - 2, hy0).Q(hx1, hy0, hx1, hy0 + 2).L(hx1, hy1).L(hx0, hy1).end();
        if (exh) { var ex = hx0 + (hx1 - hx0) * 0.55; p.part('exhaust').M(ex, hy0).L(ex, hy0 - 12).L(ex + 3, hy0 - 12).L(ex + 3, hy0).end(); }
      } },
    /* ---- group 7, animals (facing right) ---- */
    { id: 'fish', name: 'fish', a: 'a', tell: ['tail', 'fins'], tellText: 'the tail fin and the fin on its back',
      draw: function (r, p) {
        var BL = r.f(52, 68), BH = r.f(22, 36), TL = r.f(14, 22), TS = r.f(14, 26), fork = r.f(0, 0.55), dor = r.f(0, 1), eyeR = r.f(2, 3.5), pec = r.b(0.6), gill = r.b(0.6);
        var x0 = 12, xt = x0 + TL, xn = xt + BL, cy = 50;
        p.part('body').M(xn, cy).C(xn - BL * 0.25, cy - BH * 0.68, xt + BL * 0.25, cy - BH * 0.6, xt, cy).C(xt + BL * 0.25, cy + BH * 0.6, xn - BL * 0.25, cy + BH * 0.68, xn, cy).Z();
        p.part('tail').M(xt + 2, cy).L(x0, cy - TS / 2).Q(x0 + TL * fork, cy, x0, cy + TS / 2).Z();
        p.part('fins').M(xt + BL * 0.33, cy - BH * 0.47).Q(xt + BL * 0.42, cy - BH * 0.5 - 6 - 7 * dor, xt + BL * 0.64, cy - BH * 0.5).end();
        if (pec) p.M(xn - BL * 0.42, cy + BH * 0.12).Q(xn - BL * 0.5, cy + BH * 0.35, xn - BL * 0.58, cy + BH * 0.25).end();
        p.part('eye').circle(xn - BL * 0.17, cy - BH * 0.12, eyeR);
        if (gill) p.part('gill').M(xn - BL * 0.3, cy - BH * 0.24).Q(xn - BL * 0.36, cy, xn - BL * 0.3, cy + BH * 0.24).end();
      } },
    { id: 'bird', name: 'bird', a: 'a', tell: ['beak', 'legs'], tellText: 'the beak and the thin legs',
      draw: function (r, p) {
        var BL = r.f(38, 50), BH = r.f(24, 32), HR = r.f(9, 13), bk = r.f(6, 10), TL = r.f(14, 22), ta = r.f(10, 40), LL = r.f(8, 13);
        var cx = 50, cy = 50, hx = cx + BL * 0.36, hy = cy - BH * 0.45;
        p.part('body').M(hx + HR * 0.85, hy + HR * 0.45).C(hx + HR * 0.5, cy + BH * 0.2, cx + BL * 0.2, cy + BH * 0.5, cx - BL * 0.05, cy + BH * 0.5)
          .C(cx - BL * 0.32, cy + BH * 0.48, cx - BL * 0.5, cy + BH * 0.15, cx - BL * 0.5, cy - BH * 0.02)
          .C(cx - BL * 0.45, cy - BH * 0.42, cx - BL * 0.12, cy - BH * 0.48, hx - HR * 0.9, hy + HR * 0.35).A(hx, hy, HR, HR, 160, 385).Z();
        var bx = hx + HR * 0.95, by = hy + HR * 0.05;
        p.part('beak').M(bx - 0.5, by - HR * 0.28).L(bx + bk, by + HR * 0.08).L(bx - 1, by + HR * 0.38).end();
        p.part('eye').circle(hx + HR * 0.3, hy - HR * 0.15, 1.6);
        p.part('wing').M(cx + BL * 0.12, cy - BH * 0.28).C(cx - BL * 0.05, cy + BH * 0.22, cx - BL * 0.3, cy + BH * 0.18, cx - BL * 0.44, cy - BH * 0.04).end();
        var tx = cx - BL * 0.49, dx = -cosD(ta), dy = sinD(ta), ex = tx + dx * TL, ey = cy + dy * TL;
        p.part('tail').M(tx, cy - BH * 0.12).L(ex - dy * 4, ey - 3).L(ex + dy * 3, ey + 4).L(tx + 3, cy + BH * 0.18).end();
        p.part('legs');
        for (var s = -1; s <= 1; s += 2) {
          var lx = cx + s * 4, ly = cy + BH * 0.48;
          p.line(lx, ly, lx - 1, ly + LL).line(lx - 1, ly + LL, lx + 4, ly + LL + 1).line(lx - 1, ly + LL, lx - 4, ly + LL + 1);
        }
      } },
    { id: 'snail', name: 'snail', a: 'a', tell: ['shell'], tellText: 'the spiral shell on its back',
      draw: function (r, p) {
        var SR = r.f(18, 25), turns = r.f(1.6, 2.4), BLen = r.f(56, 72), BHt = r.f(7, 11), headH = r.f(8, 14), AL = r.f(8, 14), rot0 = r.f(0, 360);
        // the shell sits on the back with a small gap and the head stays clear of it, so no line runs along another
        var yb = 80, sx = 44, sy = yb - BHt - SR - 2.5, fx = sx + Math.max(BLen * 0.52, SR + 18), hx = fx - 4, hy = yb - BHt - headH;
        p.part('body').M(sx - BLen * 0.48, yb).L(fx, yb).Q(fx + 6, yb, fx + 5, yb - headH * 0.6).Q(fx + 4, hy, hx, hy).Q(fx - 12, hy + headH * 0.3, fx - 14, yb - BHt).L(sx - BLen * 0.3, yb - BHt * 0.6).Q(sx - BLen * 0.48, yb - 1, sx - BLen * 0.48, yb).Z();
        p.part('shell').circle(sx, sy, SR);
        var steps = Math.round(turns * 24);
        p.M(sx + SR * 0.82 * cosD(rot0), sy + SR * 0.82 * sinD(rot0));
        for (var k = 1; k <= steps; k++) { var a = rot0 + k * 15, rr = SR * (0.82 - 0.7 * k / steps); p.L(sx + rr * cosD(a), sy + rr * sinD(a)); }
        p.end();
        p.part('antennae').line(hx, hy + 1, hx + 1, hy - AL).circle(hx + 1, hy - AL - 1.6, 1.6).line(hx + 3, hy + 1, hx + 7, hy - AL * 0.85).circle(hx + 7.6, hy - AL * 0.85 - 1.6, 1.6);
        p.part('eye').circle(hx + 1, hy + headH * 0.35, 1.2);
      } },
    { id: 'turtle', name: 'turtle', a: 'a', tell: ['shell', 'head'], tellText: 'the domed shell and the head poking out',
      draw: function (r, p) {
        var SL = r.f(50, 64), SH = r.f(20, 30), hd = r.f(8, 12), lg = r.f(6, 10), pat = r.k(2);
        var cx = 46, yb = 70, xl = cx - SL / 2, xr = cx + SL / 2;
        p.part('shell').M(xl, yb).C(xl, yb - SH * 1.3, xr, yb - SH * 1.3, xr, yb).end();
        p.rrect(xl - 2, yb, SL + 4, 4.5, 2.2);
        p.part('pattern');
        if (pat) {
          var hx = cx, hy = yb - SH * 0.5, hr = SH * 0.32;
          p.M(hx - hr, hy).L(hx - hr / 2, hy - hr * 0.85).L(hx + hr / 2, hy - hr * 0.85).L(hx + hr, hy).L(hx + hr / 2, hy + hr * 0.85).L(hx - hr / 2, hy + hr * 0.85).Z();
          p.line(hx - hr, hy, xl + SL * 0.12, yb - SH * 0.45).line(hx + hr, hy, xr - SL * 0.12, yb - SH * 0.45);
        } else {
          p.M(cx - SL * 0.2, yb).Q(cx - SL * 0.22, yb - SH * 0.6, cx - SL * 0.08, yb - SH * 0.92).end();
          p.M(cx + SL * 0.2, yb).Q(cx + SL * 0.22, yb - SH * 0.6, cx + SL * 0.08, yb - SH * 0.92).end();
        }
        p.part('head').M(xr + 1, yb - 3).C(xr + 4, yb - hd * 1.4, xr + hd * 1.6, yb - hd * 1.5, xr + hd * 1.75, yb - hd * 0.6).C(xr + hd * 1.8, yb + 1, xr + 4, yb + 3.5, xr + 1.5, yb + 2.5).end();
        p.circle(xr + hd * 1.15, yb - hd * 0.75, 1.3);
        p.part('legs');
        [cx - SL * 0.32, cx + SL * 0.18].forEach(function (lx) { p.M(lx, yb + 4.5).L(lx, yb + 4.5 + lg).Q(lx, yb + 6 + lg, lx + 2, yb + 6 + lg).L(lx + lg - 1, yb + 6 + lg).Q(lx + lg + 1, yb + 6 + lg, lx + lg + 1, yb + 4.5 + lg).L(lx + lg + 1, yb + 4.5).end(); });
        p.part('tail').M(xl - 1, yb + 1).L(xl - 7, yb + 3.5).L(xl - 1, yb + 4.5).end();
      } },
    /* ---- group 8, buildings ---- */
    { id: 'house', name: 'house', a: 'a', tell: ['roof', 'door'], tellText: 'the pointed roof and the door',
      draw: function (r, p) {
        var W = r.f(50, 66), H = r.f(30, 46), RH = r.f(20, 32), ov = r.f(3, 8), dw = r.f(9, 14), dh = r.f(16, 24), win = r.k(3), chim = r.b(0.6), dpos = r.f(-0.25, 0.25);
        var x0 = 50 - W / 2, x1 = 50 + W / 2, yb = 92, ye = yb - H, yr = ye - RH;
        p.part('walls').M(x0, ye + 1).L(x0, yb).L(x1, yb).L(x1, ye + 1).end();
        p.part('roof').M(x0 - ov, ye + 1).L(50, yr).L(x1 + ov, ye + 1).Z();
        dh = Math.min(dh, H - 4);
        var dx = 50 + W * dpos - dw / 2;
        p.part('door').M(dx, yb).L(dx, yb - dh + dw / 2).Q(dx, yb - dh, dx + dw / 2, yb - dh).Q(dx + dw, yb - dh, dx + dw, yb - dh + dw / 2).L(dx + dw, yb).end().circle(dx + dw * 0.78, yb - dh * 0.45, 1.1);
        var ws = Math.min(12, H * 0.32), wy = ye + H * 0.22;
        p.part('window');
        var spots = win === 0 ? [dpos > 0 ? x0 + W * 0.18 : x1 - W * 0.18 - ws] : win === 1 ? [x0 + W * 0.12, x1 - W * 0.12 - ws] : [];
        spots.forEach(function (wx) { if (wx + ws < dx - 2 || wx > dx + dw + 2 || wy + ws < yb - dh - 2) p.rect(wx, wy, ws, ws).line(wx + ws / 2, wy, wx + ws / 2, wy + ws).line(wx, wy + ws / 2, wx + ws, wy + ws / 2); });
        if (win === 2) p.circle(50, ye - RH * 0.38, Math.min(5, RH * 0.2));
        if (chim) {
          var cw = r.f(5, 8), xc = 50 + W * 0.2, yro = function (x) { return yr + (x - 50) / (W / 2 + ov) * (ye + 1 - yr); };
          p.part('chimney').M(xc, yro(xc)).L(xc, yr + RH * 0.1).L(xc + cw, yr + RH * 0.1).L(xc + cw, yro(xc + cw)).end();
        }
      } },
    { id: 'tent', name: 'tent', a: 'a', tell: ['door'], tellText: 'the triangle doorway in the middle',
      draw: function (r, p) {
        var W = r.f(64, 84), H = r.f(40, 58), dwf = r.f(0.28, 0.42), dhf = r.f(0.55, 0.75), pole = r.f(4, 9), ropes = r.b(0.6), flag = r.b(0.4), flap = r.b(0.5);
        var x0 = 50 - W / 2, x1 = 50 + W / 2, yb = 88, ya = yb - H, dw = W * dwf, dt = yb - H * dhf;
        p.part('body').M(x0, yb).L(50, ya).L(x1, yb).Z();
        if (flap) p.part('door').M(50 - dw / 2, yb).Q(50 - dw * 0.15, yb - H * dhf * 0.45, 50, dt).Q(50 + dw * 0.15, yb - H * dhf * 0.45, 50 + dw / 2, yb).end().line(50, dt, 50, yb);
        else p.part('door').M(50 - dw / 2, yb).L(50, dt).L(50 + dw / 2, yb).end();
        p.part('pole').line(50, ya, 50, ya - pole);
        if (flag) p.M(50, ya - pole).L(50 + 8, ya - pole + 2.5).L(50, ya - pole + 5).end();
        if (ropes) p.part('ropes').line(x0 + W * 0.16, yb - H * 0.3, x0 - 7, yb).line(x1 - W * 0.16, yb - H * 0.3, x1 + 7, yb);
      } },
    { id: 'castle', name: 'castle', a: 'a', tell: ['battlements'], tellText: 'the notched tops of the walls and towers',
      draw: function (r, p) {
        var W = r.f(70, 90), WH = r.f(28, 38), TW = r.f(15, 21), TX = r.f(10, 18), mh = r.f(4, 6), gw = r.f(14, 20), gh = r.f(16, 24), flags = r.b(0.5), slits = r.b(0.6);
        var x0 = 50 - W / 2, x1 = 50 + W / 2, yb = 92, yw = yb - WH, ytt = yw - TX;
        function cren(p2, xa, xb, y, n) {
          var mw = (xb - xa) / (2 * n - 1);
          for (var i = 0; i < 2 * n - 1; i++) { var xx = xa + i * mw; if (i % 2 === 0) p2.L(xx, y - mh).L(xx + mw, y - mh); else p2.L(xx, y).L(xx + mw, y); }
        }
        p.part('battlements').M(x0, yb).L(x0, ytt);
        cren(p, x0, x0 + TW, ytt, 2);
        var mid = Math.max(2, Math.round((W - 2 * TW) / 10));
        p.L(x0 + TW, yw - mh);
        cren(p, x0 + TW, x1 - TW, yw, mid);
        p.L(x1 - TW, ytt);
        cren(p, x1 - TW, x1, ytt, 2);
        p.L(x1, ytt).L(x1, yb).Z();
        gh = Math.min(gh, WH - 4);
        p.part('gate').M(50 - gw / 2, yb).L(50 - gw / 2, yb - gh + gw / 2).A(50, yb - gh + gw / 2, gw / 2, gw / 2, 180, 360).L(50 + gw / 2, yb).end();
        if (slits) { p.part('slits').rrect(x0 + TW / 2 - 1.5, ytt + 8, 3, 9, 1.5).rrect(x1 - TW / 2 - 1.5, ytt + 8, 3, 9, 1.5); }
        if (flags) { p.part('flags'); [x0 + TW / 2, x1 - TW / 2].forEach(function (fx) { p.line(fx, ytt - mh, fx, ytt - mh - 10).M(fx, ytt - mh - 10).L(fx + 7, ytt - mh - 8).L(fx, ytt - mh - 6).end(); }); }
      } },
    { id: 'windmill', name: 'windmill', a: 'a', tell: ['blades'], tellText: 'the four sails on the hub',
      draw: function (r, p) {
        // the cap is a dome centred on the hub, so the sails cross it square; the sails keep 11° or more from the
        // tower's sides (no line runs along another)
        var BW = r.f(26, 36), TW = r.f(14, 20), TH = r.f(40, 54), BL = r.f(30, 42), bw = r.f(7, 11), ang = r.f(27, 45), lat = r.b(0.5), door = r.b(0.6);
        var yb = 95, yt = yb - TH, hx = 50, hy = yt;
        p.part('tower').M(50 - BW / 2, yb).L(50 - TW / 2, yt).L(50 + TW / 2, yt).L(50 + BW / 2, yb).Z();
        p.part('cap').arc(hx, hy, TW / 2 + 5, TW / 2 + 5, 180, 360);
        if (door) p.part('door').M(50 - 4, yb).L(50 - 4, yb - 7).Q(50, yb - 12, 50 + 4, yb - 7).L(50 + 4, yb).end();
        p.part('blades').circle(hx, hy, 3);
        for (var i = 0; i < 4; i++) {
          var a = ang + i * 90, c = cosD(a), s = sinD(a), nx = -s, ny = c, ax = hx + c * 4, ay = hy + s * 4, bx = hx + c * BL, by = hy + s * BL;
          p.M(ax, ay).L(bx, by).L(bx + nx * bw, by + ny * bw).L(ax + c * 4 + nx * bw * 0.6, ay + s * 4 + ny * bw * 0.6).Z();
          if (lat) for (var k = 1; k <= 2; k++) { var f = 0.35 + 0.3 * k, mx = hx + c * BL * f, my = hy + s * BL * f; p.line(mx, my, mx + nx * bw * (0.6 + 0.4 * f), my + ny * bw * (0.6 + 0.4 * f)); }
        }
      } },
    /* ---- group 9, furniture ---- */
    { id: 'chair', name: 'chair', a: 'a', tell: ['back'], tellText: 'the tall back above the seat',
      draw: function (r, p) {
        var SW = r.f(30, 42), SH = r.f(26, 34), BH = r.f(26, 40), LT = r.f(3, 5), lean = r.f(0, 6), ST = r.f(3.5, 5), panel = r.b(0.6), rail = r.b(0.5);
        var xb = 30, xf = xb + SW, yg = 92, ys = yg - SH, yt = ys - BH;
        p.part('back').M(xb, yg).L(xb - lean, yt).L(xb - lean + LT, yt).L(xb + LT, ys).end();
        if (panel) p.M(xb + LT - lean * 0.15, ys - BH * 0.3).L(xb + LT + 4 - lean * 0.6, ys - BH * 0.35).L(xb + LT + 4 - lean * 0.85, ys - BH * 0.85).L(xb + LT - lean * 0.85, yt + BH * 0.12).end();
        p.part('seat').M(xb + LT, ys).L(xf + 2, ys).L(xf + 2, ys + ST).L(xb + LT, ys + ST).end();
        p.part('legs').M(xb + LT, ys + ST).L(xb + LT, yg).L(xb, yg).end().M(xf - LT, ys + ST).L(xf - LT, yg).L(xf, yg).L(xf, ys + ST).end();
        if (rail) { var ry = ys + ST + (yg - ys - ST) * 0.55; p.part('rail').line(xb + LT, ry, xf - LT, ry); }
      } },
    { id: 'table', name: 'table', a: 'a', tell: ['top', 'legs'], tellText: 'the flat top on legs',
      draw: function (r, p) {
        var W = r.f(60, 84), TT = r.f(4, 7), H = r.f(30, 44), LT = r.f(3, 6), inset = r.f(2, 8), apron = r.b(0.6), splay = r.b(0.3) ? 4 : 0, bar = r.b(0.4);
        var yg = 90, yt = yg - H, x0 = 50 - W / 2, x1 = 50 + W / 2;
        p.part('top').rect(x0, yt, W, TT);
        var la = x0 + inset, lb = x1 - inset - LT, yl = yt + TT;
        p.part('legs').M(la, yl).L(la - splay, yg).L(la - splay + LT, yg).L(la + LT, yl).end().M(lb, yl).L(lb + splay, yg).L(lb + splay + LT, yg).L(lb + LT, yl).end();
        if (apron) p.part('apron').line(la + LT, yl + 6, lb, yl + 6);
        if (bar) p.part('bar').line(la + LT - splay * 0.6, yl + (yg - yl) * 0.7, lb + splay * 0.6, yl + (yg - yl) * 0.7);
      } },
    { id: 'bed', name: 'bed', a: 'a', tell: ['headboard', 'pillow'], tellText: 'the headboard and the pillow',
      draw: function (r, p) {
        var L = r.f(76, 96), HB = r.f(30, 42), FB = r.f(16, 24), MH = r.f(8, 12), LH = r.f(4, 8), PW = r.f(14, 20), blanket = r.b(0.6), round = r.b(0.5);
        var x0 = 50 - L / 2, x1 = 50 + L / 2, yg = 88, yf = yg - LH - 4, ym = yf - MH;
        if (round) p.part('headboard').M(x0, yg).L(x0, yg - HB + 4).Q(x0 + 3.5, yg - HB - 2, x0 + 7, yg - HB + 4).L(x0 + 7, yg).end();
        else p.part('headboard').M(x0, yg).L(x0, yg - HB).L(x0 + 6, yg - HB).L(x0 + 6, yg).end();
        p.part('footboard').M(x1 - 6, yg).L(x1 - 6, yg - FB).L(x1, yg - FB).L(x1, yg).end();
        p.part('frame').M(x0 + 7, yf).L(x1 - 6, yf).end().M(x0 + 7, yf + 4).L(x1 - 6, yf + 4).end();
        p.part('mattress').M(x0 + 7, ym + 2).Q(x0 + 7, ym, x0 + 9, ym).L(x1 - 8, ym).Q(x1 - 6, ym, x1 - 6, ym + 2).end();
        p.part('pillow').M(x0 + 9, ym).Q(x0 + 8, ym - 7, x0 + 12, ym - 7).L(x0 + 7 + PW, ym - 6).Q(x0 + 10 + PW, ym - 3, x0 + 8 + PW, ym).end();
        if (blanket) p.part('blanket').M(x0 + 12 + PW, ym).Q(x0 + 16 + PW, ym + MH * 0.8, x0 + 22 + PW, ym + MH * 0.9).L(x1 - 6, ym + MH * 0.9).end();
      } },
    { id: 'sofa', name: 'sofa', a: 'a', tell: ['arms'], tellText: 'the arms at both ends',
      draw: function (r, p) {
        var W = r.f(72, 92), BH = r.f(18, 26), AW = r.f(9, 14), AH = r.f(18, 26), SH = r.f(9, 13), BaseH = r.f(8, 12), n = 2 + r.k(2), legs = r.f(3, 6);
        var x0 = 50 - W / 2, x1 = 50 + W / 2, yg = 88, ybb = yg - legs, ybt = ybb - BaseH, yat = ybt - AH;
        p.part('frame').line(x0 + AW, ybb, x1 - AW, ybb);
        p.part('arms').rrect(x0, yat, AW, ybb - yat, 4).rrect(x1 - AW, yat, AW, ybb - yat, 4);
        var yst = ybt - SH, ybk = yst - BH;
        p.part('back').M(x0 + AW + 1, yat - 0.5).L(x0 + AW + 1, ybk + 4).Q(x0 + AW + 1, ybk, x0 + AW + 5, ybk).L(x1 - AW - 5, ybk).Q(x1 - AW - 1, ybk, x1 - AW - 1, ybk + 4).L(x1 - AW - 1, yat - 0.5).end();
        p.part('cushions');
        var cw = (W - 2 * AW) / n;
        for (var i = 0; i < n; i++) p.rrect(x0 + AW + i * cw + 0.8, yst, cw - 1.6, SH, 2.5);
        p.part('legs').line(x0 + 4, ybb, x0 + 3, yg).line(x1 - 4, ybb, x1 - 3, yg);
      } },
    /* ---- group 10, round tops on a stick ---- */
    { id: 'bulb', name: 'light bulb', a: 'a', tell: ['base'], tellText: 'the screw base with its ridges',
      draw: function (r, p) {
        var R = r.f(20, 28), nl = r.f(8, 14), bw = r.f(14, 20), bh = r.f(10, 14), ridges = 2 + r.k(3), fil = r.b(0.6), rays = r.b(0.3);
        var cx = 50, cy = 34, a0 = 125, a1 = 415, yb0 = cy + R * sinD(55) + nl, yb1 = yb0 + bh;
        p.part('glass').M(cx - bw / 2, yb0).Q(cx - bw / 2, yb0 - nl * 0.6, cx + R * cosD(a0), cy + R * sinD(a0)).A(cx, cy, R, R, a0, a1).Q(cx + bw / 2, yb0 - nl * 0.6, cx + bw / 2, yb0).end();
        p.part('base').rect(cx - bw / 2, yb0, bw, bh);
        for (var k = 1; k <= ridges; k++) { var y = yb0 + bh * k / (ridges + 1); p.line(cx - bw / 2, y + 1, cx + bw / 2, y - 1); }
        p.M(cx - bw * 0.28, yb1).Q(cx, yb1 + 6, cx + bw * 0.28, yb1).end();
        if (fil) p.part('filament').M(cx - 4, yb0).L(cx - 5, cy + 4).L(cx - 2.5, cy).L(cx, cy + 4).L(cx + 2.5, cy).L(cx + 5, cy + 4).L(cx + 4, yb0).end();
        if (rays) { p.part('rays'); for (var j = 0; j < 5; j++) { var a = 205 + j * 32.5; p.line(cx + (R + 4) * cosD(a), cy + (R + 4) * sinD(a), cx + (R + 10) * cosD(a), cy + (R + 10) * sinD(a)); } }
      } },
    { id: 'balloon', name: 'balloon', a: 'a', tell: ['knot', 'string'], tellText: 'the knot and the string below it',
      draw: function (r, p) {
        var W = r.f(30, 42), H = r.f(38, 52), kn = r.f(3, 5), SL = r.f(24, 42), amp = r.f(2, 6), per = r.f(1, 2.2), shine = r.b(0.5);
        var cx = 50, cy = 30, yk = cy + H / 2, ys = yk + kn * 1.2;
        p.part('balloon').M(cx, cy - H / 2).C(cx + W * 0.62, cy - H / 2, cx + W * 0.5, cy + H * 0.35, cx, yk).C(cx - W * 0.5, cy + H * 0.35, cx - W * 0.62, cy - H / 2, cx, cy - H / 2).Z();
        if (shine) p.arc(cx - W * 0.18, cy - H * 0.18, W * 0.17, H * 0.17, 200, 260);
        p.part('knot').M(cx, yk).L(cx - kn, ys).L(cx + kn, ys).Z();
        p.part('string').M(cx, ys);
        for (var k = 1; k <= 14; k++) { var f = k / 14; p.L(cx + amp * sinD(f * 360 * per), ys + SL * f); }
        p.end();
      } },
    { id: 'lollipop', name: 'lollipop', a: 'a', tell: ['spiral', 'stick'], tellText: 'the swirl and the straight stick',
      draw: function (r, p) {
        var R = r.f(17, 25), turns = r.f(2, 3), SL = r.f(32, 50), SW = r.f(3, 5), bow = r.b(0.35), swirl = r.b(0.35), rot0 = r.f(0, 360);
        var cx = 50, cy = 30, ye = cy + R + SL;
        p.part('candy').circle(cx, cy, R);
        p.part('spiral');
        if (swirl) for (var j = 0; j < 4; j++) { var a = rot0 + j * 90; p.M(cx, cy).Q(cx + R * 0.7 * cosD(a + 40), cy + R * 0.7 * sinD(a + 40), cx + R * 0.92 * cosD(a + 95), cy + R * 0.92 * sinD(a + 95)).end(); }
        else {
          var steps = Math.round(turns * 24);
          p.M(cx + 1.5 * cosD(rot0), cy + 1.5 * sinD(rot0));
          for (var k = 1; k <= steps; k++) { var b = rot0 + k * 15, rr = 1.5 + (R * 0.85 - 1.5) * k / steps; p.L(cx + rr * cosD(b), cy + rr * sinD(b)); }
          p.end();
        }
        p.part('stick').M(cx - SW / 2, cy + R).L(cx - SW / 2, ye).L(cx + SW / 2, ye).L(cx + SW / 2, cy + R).end();
        if (bow) { var by = cy + R + 6; p.part('bow').M(cx - SW / 2, by).L(cx - 9, by - 4).L(cx - 9, by + 4).L(cx - SW / 2, by + 1).end().M(cx + SW / 2, by).L(cx + 9, by - 4).L(cx + 9, by + 4).L(cx + SW / 2, by + 1).end(); }
      } },
    { id: 'icecream', name: 'ice cream', a: 'an', tell: ['cone', 'hatch'], tellText: 'the cone with its criss-cross pattern',
      draw: function (r, p) {
        var CW = r.f(24, 32), CH = r.f(34, 46), two = r.b(0.4), SR = r.f(12, 16), nh = 2 + r.k(2), cherry = r.b(0.4), drips = 3 + r.k(2);
        var cx = 50, yct = 52, ycb = yct + CH;
        p.part('cone').M(cx - CW / 2, yct).L(cx + CW / 2, yct).L(cx, ycb).Z();
        p.part('hatch');
        var Lp = function (f) { return [cx - CW / 2 * (1 - f), yct + CH * f]; }, Rp = function (f) { return [cx + CW / 2 * (1 - f), yct + CH * f]; };
        // criss-cross lines, each stopped 2 units short of the cone's edges (no shallow junction with them)
        var inset = function (pa, pb) { var dx = pb[0] - pa[0], dy = pb[1] - pa[1], l = Math.sqrt(dx * dx + dy * dy), f2 = 2 / l; p.line(pa[0] + dx * f2, pa[1] + dy * f2, pb[0] - dx * f2, pb[1] - dy * f2); };
        for (var k = 1; k <= nh; k++) {
          var f = k / (nh + 1);
          inset(Lp(Math.min(1, f + 0.14)), Rp(Math.max(0, f - 0.14)));
          inset(Rp(Math.min(1, f + 0.14)), Lp(Math.max(0, f - 0.14)));
        }
        var sw = CW + 6, sx0 = cx - sw / 2, sx1 = cx + sw / 2, sy = yct - 1;
        p.part('scoop').M(sx0, sy).C(sx0 - 5, sy - SR * 2.1, sx1 + 5, sy - SR * 2.1, sx1, sy);
        for (var i = drips; i >= 1; i--) { var xa = sx0 + sw * i / drips, xm = xa - sw / drips / 2; p.Q(xm, sy + 5, xa - sw / drips, sy); }
        p.Z();
        var top = sy - SR * 1.55;
        if (two) { var s2 = sw * 0.8; p.M(cx - s2 / 2, top + 2).C(cx - s2 / 2 - 3, top - SR * 1.7, cx + s2 / 2 + 3, top - SR * 1.7, cx + s2 / 2, top + 2).Q(cx, top + 5, cx - s2 / 2, top + 2).Z(); top -= SR * 1.25; }
        if (cherry) p.part('cherry').circle(cx, top - 3.5, 3.5).M(cx + 1, top - 7).Q(cx + 3, top - 12, cx + 7, top - 13).end();
      } },
  ];

  /* ================================================================== the exercise */

  var CATS = ICON_DEFS.map(function (d) { return d.id; });
  var NCAT = CATS.length, NGROUP = NCAT / 4;
  var BY_ID = {};
  ICON_DEFS.forEach(function (d, i) { BY_ID[d.id] = i; });
  function groupOf(ci) { return Math.floor(ci / 4); }
  function groupIds(g) { return [4 * g, 4 * g + 1, 4 * g + 2, 4 * g + 3]; }
  // The similar-shapes sets: ten sets of four whose plates look alike to cheap statistics of the ink (lib.features),
  // not to the eye: the partition with the smallest spread of the objects' mean features, measured on 4,000 plates
  // (docs/dev/progress/P3-G.md). Look-alikes to the eye (one drawing family) are told apart by the observer; the
  // sets stop the overall statistics of the ink from naming the object (rule 5).
  var SETS = [['cup', 'lamp', 'chair', 'bed'], ['jug', 'kettle', 'table', 'lollipop'], ['bucket', 'clock', 'sun', 'house'],
    ['bottle', 'vase', 'hammer', 'axe'], ['candle', 'ladle', 'tent', 'bulb'], ['saw', 'car', 'truck', 'castle'],
    ['shovel', 'fish', 'bird', 'icecream'], ['spoon', 'fork', 'knife', 'balloon'], ['flower', 'snail', 'turtle', 'sofa'],
    ['wheel', 'bus', 'tractor', 'windmill']];
  var SET_OF = [];
  SETS.forEach(function (st, g) { st.forEach(function (id) { SET_OF[BY_ID[id]] = g; }); });
  function setOf(ci) { return SET_OF[ci]; }
  function setIds(g) { return SETS[g].map(function (id) { return BY_ID[id]; }); }

  var PLATE = 320, CTR = 160, SIDE = 200, STROKE = 3.5, HALF = STROKE / 2;
  var STEP = 2, FRAG = 18, MINFRAG = 6, MINARC = 8; // a fragment is at least MINARC of arc (at least MINFRAG measured, corners cut)
  var KEPT = [70, 55, 42, 32, 24];
  var GLIMPSE = ['until you answer', '3 s', '1.5 s', '0.8 s', '0.5 s'], GLIMPSE_MS = [0, 3000, 1500, 800, 500];
  var CLUTTER = ['none', 'some', 'many'], CLUTTER_SHARE = [0, 0.45, 0.9], CLUTTER_MIN = [0, 4, 8];
  var TURN = ['upright', 'up to 30°', 'up to 90°'], TURN_RANGE = [[0, 0], [10, 30], [30, 90]];
  var OPTIONS = ['different shapes', 'similar shapes'];
  var TELLMIN = [0.45, 0.35, 0.25, 0, 0];   // share of each telling part kept, by kept level (none at the top two)
  var KEPT_TOL = 0.02, KEPT_VTOL = 0.035;   // the kept share: generator's tolerance, validator's (its measure is approximate)
  var CLEAR = 9;                            // stray lines keep this far from the object's fragments
  // The ideal observer (see the header). A reading fits the fragments when at most OUTMAX of their points lie
  // farther than DOUT from its outline, at least COVMIN × the kept share of its outline lies within RCOV of a
  // fragment, so does at least COVPART × the kept share of each of its major parts (MAJOR of its outline or
  // more), and no stretch of its outline longer than GAP0 + one mean gap goes unseen. Calibrated on readings of
  // each category's own bank (docs/dev/progress/P3-G.md): they fit 85–92 % of the time, look-alikes 3–4 %.
  var CAP = 24, DOUT = 6, OUTMAX = 0.2, RCOV = 4, COVMIN = 0.6, COVPART = 0.5, MAJOR = 0.15, GAP0 = 120, FG = 2, FGN = 161;
  // At the two top kept levels (no telling part kept for sure) the check that deals an item counts a distractor
  // reading that comes near a fit: the coverages down to NEAR_COV of theirs, the unseen run up to NEAR_RUN of its
  // limit (the header; RV-items-1.3 M3). NEAR_KEPT: the kept shares where the margins apply.
  var NEAR_COV = 0.9, NEAR_RUN = 1.1, NEAR_KEPT = 0.33;
  var NBANK = 16, GRID = 124, CELL = 4, GN = 63, MAXPTS = 64;
  var DIFF = { base: -2.2, kept: 0.55, glimpse: [0, 0.3, 0.65, 1.1, 1.6], clutter: 0.5, turn: 0.25, options: 0.6 };
  var STATS = { fallbacks: 0, attempts: 0, fragFails: 0, tellFails: 0, observerFails: 0, clutterFails: 0 };

  function r1(x) { return Math.round(x * 10) / 10; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function isInt(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  /* ---------- drawing, pose, resampling ---------- */

  function drawRaw(ci, u) { var pen = new Pen(); ICON_DEFS[ci].draw(new Reader(u), pen); pen.end(); return pen.out; }
  function bboxOf(paths) {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    paths.forEach(function (p) {
      p.pts.forEach(function (q) { if (q[0] < b.x0) b.x0 = q[0]; if (q[0] > b.x1) b.x1 = q[0]; if (q[1] < b.y0) b.y0 = q[1]; if (q[1] > b.y1) b.y1 = q[1]; });
    });
    return b;
  }
  // The drawing scaled so its longer side is SIDE, centred on (0, 0).
  function normalized(ci, u) {
    var raw = drawRaw(ci, u), b = bboxOf(raw), s = SIDE / Math.max(b.x1 - b.x0, b.y1 - b.y0), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
    return raw.map(function (p) { return { part: p.part, closed: p.closed, pts: p.pts.map(function (q) { return [(q[0] - mx) * s, (q[1] - my) * s]; }) }; });
  }
  // Mirrored (x → −x) when mir, turned by rot degrees (clockwise on the screen), centred on the plate.
  function posed(norm, rot, mir) {
    var c = cosD(rot), s = sinD(rot);
    return norm.map(function (p) {
      return { part: p.part, closed: p.closed, pts: p.pts.map(function (q) { var x = mir ? -q[0] : q[0], y = q[1]; return [CTR + x * c - y * s, CTR + x * s + y * c]; }) };
    });
  }
  // Every path resampled at `step` along its length (a closed path includes its closing segment).
  function resample(paths, step) {
    return paths.map(function (p) {
      var src = p.closed ? p.pts.concat([p.pts[0]]) : p.pts, X = [src[0][0]], Y = [src[0][1]], S = [0], tot = 0, next = step;
      for (var i = 1; i < src.length; i++) {
        var ax = src[i - 1][0], ay = src[i - 1][1], dx = src[i][0] - ax, dy = src[i][1] - ay, l = Math.sqrt(dx * dx + dy * dy);
        if (!(l > 0)) continue;
        while (next <= tot + l) { var f = (next - tot) / l; X.push(ax + dx * f); Y.push(ay + dy * f); S.push(next); next += step; }
        tot += l;
      }
      if (tot - S[S.length - 1] > 1e-9) { X.push(src[src.length - 1][0]); Y.push(src[src.length - 1][1]); S.push(tot); }
      return { part: p.part, x: X, y: Y, s: S, len: tot };
    });
  }
  function outlineOf(ci, u, rot, mir) { return posed(normalized(ci, u), rot, mir); }

  /* ---------- fragments: on and off stretches along the outline ---------- */

  // An alternating process along every path, entered at a random phase: on stretches of FRAG × U(0.5, 1.5),
  // off stretches of FRAG·(1 − k)/k × U(0.5, 1.5), so a share k of the length is kept. [path, from, to].
  function dashes(rng, rs, k) {
    var mOn = FRAG, mOff = FRAG * (1 - k) / k, out = [];
    for (var i = 0; i < rs.length; i++) {
      var len = rs[i].len, on = rng.next() < k, t = 0, first = true;
      while (t < len) {
        var d = (on ? mOn : mOff) * (0.5 + rng.next());
        if (first) { d *= rng.next(); first = false; }
        var e = Math.min(len, t + d);
        if (on && e - t >= MINARC) out.push([i, t, e]);
        t = e;
        on = !on;
      }
    }
    return out;
  }
  // Moves fragment ends (within their path, at least MINARC long, 3 apart) until the kept share is within
  // 0.4 % of the outline of k. Null when there is nothing to adjust.
  function adjust(rng, rs, ds, k) {
    if (!ds.length) return null;
    var tot = 0, on = 0, i;
    rs.forEach(function (r) { tot += r.len; });
    ds.forEach(function (d) { on += d[2] - d[1]; });
    var want = k * tot;
    for (var it = 0; it < 600 && Math.abs(on - want) > 0.004 * tot; it++) {
      i = rng.int(0, ds.length - 1);
      var d = ds[i], len = rs[d[0]].len, prev = i > 0 && ds[i - 1][0] === d[0] ? ds[i - 1] : null, next = i < ds.length - 1 && ds[i + 1][0] === d[0] ? ds[i + 1] : null;
      var step = Math.max(-3, Math.min(3, want - on)), a = d[1], b = d[2];
      if (rng.chance(0.5)) b = step > 0 ? Math.min(b + step, next ? next[1] - 3 : len) : Math.max(a + MINARC, b + step);
      else a = step > 0 ? Math.max(a - step, prev ? prev[2] + 3 : 0) : Math.min(b - MINARC, a - step);
      on += (b - a) - (d[2] - d[1]);
      d[1] = a;
      d[2] = b;
    }
    return Math.abs(on - want) <= 0.004 * tot ? ds : null;
  }
  // The points of the stretch [a, b] of a resampled path (its ends interpolated), flat [x0, y0, x1, y1, …].
  function stretch(r, a, b) {
    var S = r.s, j = 0, out = [];
    function at(t) {
      while (j < S.length - 2 && S[j + 1] < t) j++;
      var f = (t - S[j]) / ((S[j + 1] - S[j]) || 1);
      out.push(r1(r.x[j] + (r.x[j + 1] - r.x[j]) * f), r1(r.y[j] + (r.y[j + 1] - r.y[j]) * f));
    }
    at(a);
    for (var i = j + 1; i < S.length && S[i] < b - 1e-9; i++) if (S[i] > a + 1e-9) out.push(r1(r.x[i]), r1(r.y[i]));
    at(b);
    return out;
  }
  function keptOf(rs, ds) {
    var tot = 0, on = 0;
    rs.forEach(function (r) { tot += r.len; });
    ds.forEach(function (d) { on += d[2] - d[1]; });
    return on / tot;
  }
  // Every telling part keeps at least `min` of its length.
  function tellOk(rs, ds, tell, min) {
    for (var t = 0; t < tell.length; t++) {
      var tot = 0, on = 0;
      rs.forEach(function (r, i) { if (r.part === tell[t]) { tot += r.len; ds.forEach(function (d) { if (d[0] === i) on += d[2] - d[1]; }); } });
      if (!(tot > 0) || on / tot < min) return false;
    }
    return true;
  }

  /* ---------- the ideal observer ---------- */
  // Each category has a bank of NBANK exemplars from fixed seeds, drawn at the normalised size, each with a
  // distance grid of its outline. A reading is one exemplar at one of the turns the item's level allows (5°
  // steps) and either mirror. It fits the fragments when the fragments lie on it (few points far from its
  // outline) and it predicts ink where ink is (enough of its outline, and of each major part, near a fragment,
  // and no long stretch of it unseen): a shape with many more lines, such as a fork's tines over a spoon's
  // bowl, is close to every point but leaves most of its own lines unseen. The key's own outline holds every
  // fragment; an item is kept only when no reading as a distractor fits.
  var banks = {};
  function randU(rng) { var u = []; for (var k = 0; k < NU; k++) u.push(r3(rng.next())); return u; }
  function bankU(ci, j) { return randU(PX.rng(PX.rng.hash('glimpse-bank', CATS[ci], j))); }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var ex = ax + t * dx - px, ey = ay + t * dy - py;
    return Math.sqrt(ex * ex + ey * ey);
  }
  // Distances in eighths of a unit (Uint8, so at most 31.9: above CAP): from the outline's points (STEP apart,
  // so at most one unit over the distance to the line) within two cells, then two chamfer passes.
  function distGrid(rs) {
    var n = GN, D = new Float64Array(n * n), i, j, k;
    for (k = 0; k < D.length; k++) D[k] = 1e18;
    rs.forEach(function (r) {
      for (var q = 0; q < r.x.length; q++) {
        var x = r.x[q], y = r.y[q], gi = (x + GRID) / CELL, gj = (y + GRID) / CELL;
        var i0 = Math.max(0, Math.ceil(gi - 2)), i1 = Math.min(n - 1, Math.floor(gi + 2)), j0 = Math.max(0, Math.ceil(gj - 2)), j1 = Math.min(n - 1, Math.floor(gj + 2));
        for (j = j0; j <= j1; j++) {
          var dy = -GRID + j * CELL - y, dy2 = dy * dy, row = j * n;
          for (i = i0; i <= i1; i++) { var dx = -GRID + i * CELL - x, d2 = dx * dx + dy2; if (d2 < D[row + i]) D[row + i] = d2; }
        }
      }
    });
    for (k = 0; k < D.length; k++) D[k] = D[k] < 1e18 ? Math.sqrt(D[k]) : 1e9;
    var c1 = CELL, c2 = CELL * 1.4142135623730951;
    for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
      k = j * n + i;
      var v = D[k];
      if (i > 0 && D[k - 1] + c1 < v) v = D[k - 1] + c1;
      if (j > 0) {
        if (D[k - n] + c1 < v) v = D[k - n] + c1;
        if (i > 0 && D[k - n - 1] + c2 < v) v = D[k - n - 1] + c2;
        if (i < n - 1 && D[k - n + 1] + c2 < v) v = D[k - n + 1] + c2;
      }
      D[k] = v;
    }
    for (j = n - 1; j >= 0; j--) for (i = n - 1; i >= 0; i--) {
      k = j * n + i;
      var w = D[k];
      if (i < n - 1 && D[k + 1] + c1 < w) w = D[k + 1] + c1;
      if (j < n - 1) {
        if (D[k + n] + c1 < w) w = D[k + n] + c1;
        if (i < n - 1 && D[k + n + 1] + c2 < w) w = D[k + n + 1] + c2;
        if (i > 0 && D[k + n - 1] + c2 < w) w = D[k + n - 1] + c2;
      }
      D[k] = w;
    }
    var out = new Uint8Array(n * n);
    for (k = 0; k < out.length; k++) out[k] = D[k] * 8 >= 255 ? 255 : Math.round(D[k] * 8);
    return out;
  }
  function bankOf(ci) {
    if (banks[ci]) return banks[ci];
    var list = [];
    for (var j = 0; j < NBANK; j++) {
      var u = bankU(ci, j), nm = normalized(ci, u), xs = [], starts = [], closed = [], parts = [];
      resample(nm, 3).forEach(function (r, pi) { starts.push(xs.length / 2); closed.push(nm[pi].closed ? 1 : 0); parts.push(r.part); for (var q = 0; q < r.x.length; q++) xs.push(r.x[q], r.y[q]); });
      list.push({ j: j, u: u, dt: distGrid(resample(nm, STEP)), pts: new Float32Array(xs), starts: starts, closed: closed, parts: parts });
    }
    banks[ci] = list;
    return list;
  }
  // The points the observer weighs: the fragments' points relative to the plate's centre, at most MAXPTS,
  // taken evenly and visited in a scattered order (so a partial sum is a fair sample).
  function samplePts(frags) {
    var all = [];
    frags.forEach(function (f) { for (var i = 0; i < f.length; i += 2) all.push(f[i] - CTR, f[i + 1] - CTR); });
    var n = all.length / 2, m = Math.max(1, Math.ceil(n / MAXPTS)), pick = [];
    for (var i = 0; i < n; i += m) pick.push(i);
    var out = [], stride = 37, len = pick.length;
    while (len > 1 && len % stride === 0) stride++;
    for (var k = 0; k < len; k++) { var q = pick[(k * stride) % len]; out.push(all[2 * q], all[2 * q + 1]); }
    return out;
  }
  // The turns a reading may take at turn level tl, nearest `near` first (the order never changes a result: the
  // check asks whether any reading fits, and a fit is most often found near the drawing's own turn).
  function anglesFor(tl, near) {
    var rg = TURN_RANGE[tl], out = [];
    if (!rg[1]) return [0];
    for (var a = rg[0]; a <= rg[1] + 1e-9; a += 5) out.push(a, -a);
    var c = isNum(near) ? near : 0;
    return out.sort(function (x, y) { return Math.abs(x - c) - Math.abs(y - c) || x - y; });
  }
  // The fragments' own distance grid on the plate (cell FG): exact within 6 units of a fragment point.
  function fragGrid(frags) {
    var n = FGN, D = new Float32Array(n * n), r = 3, k;
    for (k = 0; k < D.length; k++) D[k] = 1e9;
    frags.forEach(function (f) {
      for (var i = 0; i < f.length; i += 2) {
        var x = f[i], y = f[i + 1], ci = Math.round(x / FG), cj = Math.round(y / FG);
        for (var a = Math.max(0, ci - r); a <= Math.min(n - 1, ci + r); a++) for (var b = Math.max(0, cj - r); b <= Math.min(n - 1, cj + r); b++) {
          var dx = a * FG - x, dy = b * FG - y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < D[b * n + a]) D[b * n + a] = d;
        }
      }
    });
    return D;
  }
  // How a bank exemplar posed by (rot, mir) is seen: { cov (share of its outline within RCOV of a fragment),
  // part (the lowest share of a major part), run (the longest unseen stretch, units) }.
  function seen(e, FD, rot, mir) {
    var c = cosD(rot), s = sinD(rot), p = e.pts, n = p.length / 2, on = 0, flags = new Uint8Array(n), i;
    for (i = 0; i < n; i++) {
      var x = mir ? -p[2 * i] : p[2 * i], y = p[2 * i + 1], a = Math.round((CTR + x * c - y * s) / FG), b = Math.round((CTR + x * s + y * c) / FG);
      if (a >= 0 && b >= 0 && a < FGN && b < FGN && FD[b * FGN + a] <= RCOV) { flags[i] = 1; on++; }
    }
    var partOn = {}, partTot = {}, run = 0;
    for (var q = 0; q < e.starts.length; q++) {
      var s0 = e.starts[q], s1 = q + 1 < e.starts.length ? e.starts[q + 1] : n, m = s1 - s0, nm = e.parts[q], cur = 0, best = 0;
      partTot[nm] = (partTot[nm] || 0) + m;
      for (i = s0; i < s1; i++) if (flags[i]) partOn[nm] = (partOn[nm] || 0) + 1;
      for (var t = 0; t < m * (e.closed[q] ? 2 : 1); t++) { if (flags[s0 + (t % m)]) cur = 0; else if (++cur > best) best = cur; }
      if (Math.min(best, m) * 3 > run) run = Math.min(best, m) * 3;
    }
    var part = 1;
    for (var k2 in partTot) if (partTot[k2] >= MAJOR * n) part = Math.min(part, (partOn[k2] || 0) / partTot[k2]);
    return { cov: on / n, part: part, run: run };
  }
  // Category ci's readings of the fragments (pts: samplePts; FD: fragGrid; k: the kept share). Check mode:
  // the first reading that fits, or comes near a fit at the top two kept levels (the NEAR_ margins; exact: the
  // plain fit at every level), or null. Fit mode: the
  // reading with the fewest outlying points (ties: the smaller mean distance), { out, cost, cov, part, run, j, rot,
  // mir } (show me draws it).
  function bestFit(ci, pts, tl, FD, k, check, near, exact) {
    var bank = bankOf(ci), rots = anglesFor(tl, near), n = pts.length / 2, best = null, gap = GAP0 + FRAG * (1 - k) / k;
    var plain = exact || k > NEAR_KEPT, lim = Math.floor(OUTMAX * n), cmin = COVMIN * (plain ? 1 : NEAR_COV), pmin = COVPART * (plain ? 1 : NEAR_COV), rmax = gap * (plain ? 1 : NEAR_RUN);
    var qx = QX, qy = QY;
    for (var a = 0; a < rots.length; a++) {
      var c = cosD(rots[a]), s = sinD(rots[a]);
      for (var i = 0; i < n; i++) { var px = pts[2 * i], py = pts[2 * i + 1]; qx[i] = px * c + py * s; qy[i] = -px * s + py * c; }
      for (var m = 0; m < 2; m++) {
        var sg = m ? -1 : 1;
        for (var b = 0; b < bank.length; b++) {
          var dt = bank[b].dt, out = 0, sum = 0, q, d, stop = check ? lim : best ? best.outN : n;
          for (q = 0; q < n && out <= stop; q++) { d = lookup(dt, sg * qx[q], qy[q]); sum += d; if (d > DOUT) out++; }
          if (out > stop) continue;
          if (check) {
            var v = seen(bank[b], FD, rots[a], m);
            if (v.cov >= cmin * k && v.part >= pmin * k && v.run <= rmax) return { out: out / n, cost: sum / n, cov: v.cov, part: v.part, run: v.run, j: b, rot: rots[a], mir: m };
          } else if (!best || out < best.outN || (out === best.outN && sum / n < best.cost)) best = { outN: out, out: out / n, cost: sum / n, j: b, rot: rots[a], mir: m };
        }
      }
    }
    if (check || !best) return null;
    var w = seen(bank[best.j], FD, best.rot, best.mir);
    best.cov = w.cov; best.part = w.part; best.run = w.run;
    return best;
  }
  var QX = new Float64Array(MAXPTS + 8), QY = new Float64Array(MAXPTS + 8);
  function lookup(dt, x, y) {
    var gx = (x + GRID) / CELL, gy = (y + GRID) / CELL;
    if (!(gx >= 0 && gy >= 0 && gx < GN - 1 && gy < GN - 1)) return CAP;
    var i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, k = j * GN + i;
    var v = ((dt[k] * (1 - fx) + dt[k + 1] * fx) * (1 - fy) + (dt[k + GN] * (1 - fx) + dt[k + GN + 1] * fx) * fy) / 8;
    return v < CAP ? v : CAP;
  }
  // True when no reading as category ci fits the fragments.
  function clearOf(ci, pts, tl, FD, k, near) { return bestFit(ci, pts, tl, FD, k, true, near) === null; }

  /* ---------- options, pose, stray lines ---------- */

  // Similar shapes: the key's set. Different shapes: one name from each of four drawing families (the key's and three
  // others), so no look-alike to the eye is among them.
  function optionsFor(rng, P, ci) {
    var ids;
    if (P.options === 1) ids = setIds(setOf(ci));
    else {
      var g = groupOf(ci), others = [];
      for (var x = 0; x < NGROUP; x++) if (x !== g) others.push(x);
      ids = [ci].concat(rng.shuffle(others).slice(0, 3).map(function (o) { return 4 * o + rng.int(0, 3); }));
    }
    var order = rng.shuffle(ids);
    return { opts: order, key: order.indexOf(ci) };
  }
  function turnOf(rng, tl) {
    var rg = TURN_RANGE[tl];
    if (!rg[1]) return 0;
    return (rng.chance(0.5) ? 1 : -1) * Math.round(rng.float(rg[0], rg[1]) * 2) / 2;
  }
  // A grid of points for clearance checks (plate units).
  function PointHash(cell) { this.c = cell; this.m = {}; }
  PointHash.prototype.add = function (x, y) { var k = Math.floor(x / this.c) * 4096 + Math.floor(y / this.c); (this.m[k] || (this.m[k] = [])).push(x, y); };
  PointHash.prototype.addFlat = function (f) { for (var i = 0; i < f.length; i += 2) this.add(f[i], f[i + 1]); };
  PointHash.prototype.near = function (x, y, r) {
    var c = this.c, i0 = Math.floor((x - r) / c), i1 = Math.floor((x + r) / c), j0 = Math.floor((y - r) / c), j1 = Math.floor((y + r) / c), r2 = r * r;
    for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
      var a = this.m[i * 4096 + j];
      if (!a) continue;
      for (var k = 0; k < a.length; k += 2) { var dx = a[k] - x, dy = a[k + 1] - y; if (dx * dx + dy * dy < r2) return true; }
    }
    return false;
  };
  // Stretches cut from other objects at the same kept share and turn level: the stray lines and the mask
  // share the curvature and length of the object's own fragments.
  function strayPool(rng, avoid, n, k, tl) {
    var cands = [], pool = [];
    for (var c = 0; c < NCAT; c++) if (avoid.indexOf(c) < 0) cands.push(c);
    rng.shuffle(cands).slice(0, n).forEach(function (c) {
      var rs = resample(outlineOf(c, randU(rng), turnOf(rng, tl), rng.chance(0.5) ? 1 : 0), STEP);
      dashes(rng, rs, k).forEach(function (d) { pool.push(stretch(rs[d[0]], d[1], d[2])); });
    });
    return pool;
  }
  function centred(f) {
    var sx = 0, sy = 0, n = f.length / 2, out = [];
    for (var i = 0; i < f.length; i += 2) { sx += f[i]; sy += f[i + 1]; }
    for (var j = 0; j < f.length; j += 2) out.push(f[j] - sx / n, f[j + 1] - sy / n);
    return out;
  }
  function makeClutter(rng, P, optIdx, frags) {
    var n = Math.max(CLUTTER_MIN[P.clutter], Math.round(CLUTTER_SHARE[P.clutter] * frags.length));
    var pool = rng.shuffle(strayPool(rng, optIdx, 3, KEPT[P.kept] / 100, P.turn)), obj = new PointHash(CLEAR), own = new PointHash(CLEAR), out = [];
    frags.forEach(function (f) { obj.addFlat(f); });
    for (var q = 0; q < pool.length && out.length < n; q++) {
      var f = centred(pool[q]);
      for (var t = 0; t < 25; t++) {
        var cx = rng.float(24, PLATE - 24), cy = rng.float(24, PLATE - 24), ok = true, g = [];
        for (var i = 0; i < f.length && ok; i += 2) {
          var x = r1(f[i] + cx), y = r1(f[i + 1] + cy);
          if (x < 6 || y < 6 || x > PLATE - 6 || y > PLATE - 6 || obj.near(x, y, CLEAR) || own.near(x, y, CLEAR / 2)) ok = false;
          g.push(x, y);
        }
        if (ok) { out.push(g); own.addFlat(g); break; }
      }
    }
    return out.length >= n ? out : null;
  }
  // The mask after a glimpse: stray lines all over the plate, from objects that are not options (the view
  // draws it; it is not part of the item).
  function mask(item) {
    var rng = PX.rng(PX.rng.hash('glimpse-mask', item.seed, item.cat)), avoid = item.options.map(function (id) { return BY_ID[id]; });
    var pool = rng.shuffle(strayPool(rng, avoid, 5, 0.5, 2)), out = [];
    for (var q = 0; q < pool.length && out.length < 70; q++) {
      var f = centred(pool[q]), cx = rng.float(14, PLATE - 14), cy = rng.float(14, PLATE - 14), g = [];
      for (var i = 0; i < f.length; i += 2) g.push(r1(Math.min(PLATE - 3, Math.max(3, f[i] + cx))), r1(Math.min(PLATE - 3, Math.max(3, f[i + 1] + cy))));
      out.push(g);
    }
    return out;
  }

  /* ---------- generate ---------- */

  function norm(params) {
    var p = params || {}, P = {};
    [['kept', 5], ['glimpse', 5], ['clutter', 3], ['turn', 3], ['options', 2]].forEach(function (d) {
      var v = p[d[0]] === undefined ? 0 : p[d[0]];
      if (!isInt(v) || v < 0 || v >= d[1]) throw new Error('glimpse: ' + d[0] + ' must be a level index below ' + d[1] + ' (got ' + JSON.stringify(v) + ')');
      P[d[0]] = v;
    });
    return P;
  }
  function attempt(rng, P, ci) {
    STATS.attempts++;
    var def = ICON_DEFS[ci], u = randU(rng), rot = turnOf(rng, P.turn), mir = rng.chance(0.5) ? 1 : 0, k = KEPT[P.kept] / 100;
    var rs = resample(outlineOf(ci, u, rot, mir), STEP), o = optionsFor(rng, P, ci), dis = o.opts.filter(function (x) { return x !== ci; });
    for (var f = 0; f < 8; f++) {
      var ds = adjust(rng, rs, dashes(rng, rs, k), k), kept = ds ? keptOf(rs, ds) : 0;
      if (!ds || Math.abs(kept - k) > KEPT_TOL) { STATS.fragFails++; continue; }
      if (TELLMIN[P.kept] > 0 && !tellOk(rs, ds, def.tell, TELLMIN[P.kept])) { STATS.tellFails++; continue; }
      var frags = ds.map(function (d) { return stretch(rs[d[0]], d[1], d[2]); }), pts = samplePts(frags), FD = fragGrid(frags), bad = -1;
      for (var i = 0; i < 3 && bad < 0; i++) if (!clearOf(dis[i], pts, P.turn, FD, k, rot)) bad = i;
      if (bad >= 0) { STATS.observerFails++; dis.unshift(dis.splice(bad, 1)[0]); continue; } // that distractor first next time
      var clutter = P.clutter ? makeClutter(rng, P, o.opts, frags) : [];
      if (!clutter) { STATS.clutterFails++; continue; }
      return {
        ex: 'glimpse', seed: 0, params: P, key: o.key, cat: CATS[ci], options: o.opts.map(function (x) { return CATS[x]; }),
        u: u, rot: rot, mir: mir, kept: r3(kept), frags: frags, clutter: clutter, glimpseMs: GLIMPSE_MS[P.glimpse],
      };
    }
    return null;
  }
  // The key's category is the seed's first draw (catOfSeed reads it without building the item). There is no
  // session guard (no lib.sigOf, js/engine/select.js): a category may come back, never the same picture. A guard
  // that kept every category to one appearance per session would make the answer the one name not yet answered
  // in the session, a shortcut that grows with every item (DECISIONS; tests/node/glimpse.test.mjs measures the
  // recency solvers).
  function catOf(rng) { return rng.int(0, NCAT - 1); }
  function generate(rng, params) {
    var P = norm(params), seed = rng.seed, ci = catOf(rng);
    for (var i = 0; i < 50; i++) {
      var it = attempt(i ? rng.fork('retry' + i) : rng, P, ci);
      if (it) { it.seed = seed; return it; }
    }
    return fallbackItem(P, ci, seed);
  }
  // A fixed-seed search for the same category and settings (tests run it for every combination).
  function fallbackItem(params, ci, seed) {
    var P = norm(params);
    STATS.fallbacks++;
    for (var j = 0; j < 400; j++) {
      var it = attempt(PX.rng(PX.rng.hash('glimpse-fallback', CATS[ci], PX.ex.paramsKey(P), j)), P, ci);
      if (it) { it.seed = seed >>> 0; it.fallback = true; return it; }
    }
    return null;
  }
  function catOfSeed(seed) { return CATS[catOf(PX.rng(seed))]; }

  /* ---------- validate (from the stored item alone) ---------- */

  function segHash(rs, cell) {
    var H = { c: cell, m: {} };
    rs.forEach(function (r) {
      for (var q = 1; q < r.x.length; q++) {
        var ax = r.x[q - 1], ay = r.y[q - 1], bx = r.x[q], by = r.y[q];
        for (var i = Math.floor(Math.min(ax, bx) / cell); i <= Math.floor(Math.max(ax, bx) / cell); i++) {
          for (var j = Math.floor(Math.min(ay, by) / cell); j <= Math.floor(Math.max(ay, by) / cell); j++) (H.m[i * 4096 + j] || (H.m[i * 4096 + j] = [])).push(ax, ay, bx, by);
        }
      }
    });
    return H;
  }
  function hashDist(H, x, y, r) {
    var c = H.c, best = Infinity;
    for (var i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (var j = Math.floor((y - r) / c); j <= Math.floor((y + r) / c); j++) {
      var a = H.m[i * 4096 + j];
      if (!a) continue;
      for (var k = 0; k < a.length; k += 4) { var d = segDist(x, y, a[k], a[k + 1], a[k + 2], a[k + 3]); if (d < best) best = d; }
    }
    return best;
  }
  function flatOk(f) {
    if (!Array.isArray(f) || f.length < 4 || f.length % 2) return false;
    for (var i = 0; i < f.length; i++) if (!isNum(f[i]) || f[i] < 0 || f[i] > PLATE) return false;
    return true;
  }
  function flatLen(f) { var l = 0; for (var i = 2; i < f.length; i += 2) { var dx = f[i] - f[i - 2], dy = f[i + 1] - f[i - 1]; l += Math.sqrt(dx * dx + dy * dy); } return l; }
  function validate(item) {
    try { return check(item); } catch (e) { return 'validate failed: ' + (e && e.message); }
  }
  function check(item) {
    if (!item || item.ex !== 'glimpse') return 'not a glimpse item';
    var P;
    try { P = norm(item.params); } catch (e) { return e.message; }
    var ci = BY_ID[item.cat];
    if (!isInt(ci)) return 'unknown object ' + JSON.stringify(item.cat);
    if (!Array.isArray(item.options) || item.options.length !== 4) return 'there must be four names';
    var oi = item.options.map(function (id) { return BY_ID[id]; });
    if (oi.some(function (x) { return !isInt(x); })) return 'a name is not in the icon set';
    if (oi.some(function (x, i) { return oi.indexOf(x) !== i; })) return 'two names are the same';
    if (!isInt(item.key) || item.key < 0 || item.key > 3 || oi[item.key] !== ci) return 'the key is not the object drawn';
    var gs = oi.map(setOf), fs = oi.map(groupOf);
    if (P.options === 1 && gs.some(function (g) { return g !== gs[0]; })) return 'names of similar shapes must come from one set';
    if (P.options === 0 && fs.some(function (f, i) { return fs.indexOf(f) !== i; })) return 'names of different shapes must come from four drawing families';
    if (item.glimpseMs !== GLIMPSE_MS[P.glimpse]) return 'the glimpse time does not match its level';
    if (!Array.isArray(item.u) || item.u.length !== NU || item.u.some(function (v) { return !isNum(v) || v < 0 || v > 1; })) return 'the drawing parameters are malformed';
    var rg = TURN_RANGE[P.turn], ar = Math.abs(item.rot);
    if (!isNum(item.rot) || ar < rg[0] - 1e-9 || ar > rg[1] + 1e-9) return 'the turn ' + item.rot + '° is outside its level';
    if (item.mir !== 0 && item.mir !== 1) return 'mir must be 0 or 1';
    if (!Array.isArray(item.frags) || !item.frags.length || !item.frags.every(flatOk)) return 'the fragments are malformed';
    if (!Array.isArray(item.clutter) || !item.clutter.every(flatOk)) return 'the stray lines are malformed';
    // 1. every fragment lies on the object's outline, redrawn from item.u
    var def = ICON_DEFS[ci], fine = resample(outlineOf(ci, item.u, item.rot, item.mir), 1), OH = segHash(fine, 8), i, j;
    for (i = 0; i < item.frags.length; i++) {
      var f = item.frags[i];
      if (flatLen(f) < MINFRAG) return 'fragment ' + i + ' is shorter than ' + MINFRAG;
      for (j = 2; j < f.length; j += 2) { var gx = f[j] - f[j - 2], gy = f[j + 1] - f[j - 1]; if (gx * gx + gy * gy > (STEP + 0.3) * (STEP + 0.3)) return 'fragment ' + i + ' jumps'; }
      for (j = 0; j < f.length; j += 2) if (hashDist(OH, f[j], f[j + 1], HALF + 0.5) > HALF) return 'fragment ' + i + ' leaves the outline';
    }
    // 2. the share of the outline kept: the fragments' length over the outline's, where no two fragments lie on
    // the same stretch (more than five points of one within 0.5 of another: a crossing or a junction has fewer)
    var tot = 0, on = 0, partTot = {}, partOn = {}, k = KEPT[P.kept] / 100;
    fine.forEach(function (r) { tot += r.len; partTot[r.part] = (partTot[r.part] || 0) + r.len; });
    var FS = item.frags.map(function (fl) { var X = [], Y = []; for (var q = 0; q < fl.length; q += 2) { X.push(fl[q]); Y.push(fl[q + 1]); } return { x: X, y: Y }; });
    for (i = 0; i < item.frags.length; i++) {
      var others = segHash(FS.filter(function (x, z) { return z !== i; }), 8), shared = 0, fi = item.frags[i];
      for (j = 2; j < fi.length - 2; j += 2) if (hashDist(others, fi[j], fi[j + 1], 1) <= 0.5) shared++;
      if (shared > 5) return 'fragment ' + i + ' overlaps another';
      on += flatLen(fi);
    }
    var kept = on / tot;
    if (Math.abs(kept - k) > KEPT_VTOL) return 'the fragments keep ' + (100 * kept).toFixed(1) + ' % of the outline, not ' + KEPT[P.kept] + ' %';
    if (TELLMIN[P.kept] > 0) {
      var PH = {};
      fine.forEach(function (r) { if (def.tell.indexOf(r.part) >= 0) (PH[r.part] || (PH[r.part] = [])).push(r); });
      for (i = 0; i < def.tell.length; i++) {
        var pt = def.tell[i], ph = PH[pt] ? segHash(PH[pt], 8) : null;
        if (!ph) return 'the drawing has no ' + pt;
        partOn[pt] = 0;
        item.frags.forEach(function (fl) { var inPart = true; for (var q = 0; q < fl.length && inPart; q += 2) if (hashDist(ph, fl[q], fl[q + 1], 1) > 0.5) inPart = false; if (inPart) partOn[pt] += flatLen(fl); });
        var sh = partOn[pt] / partTot[pt];
        if (sh < TELLMIN[P.kept] - 0.03) return 'the ' + pt + ' keeps only ' + (100 * sh).toFixed(0) + ' %';
      }
    }
    if (!isNum(item.kept) || Math.abs(item.kept - k) > KEPT_TOL + 0.0006) return 'item.kept is outside its level';
    // 3. stray lines: their number, on the plate, clear of the object's fragments
    var nMin = P.clutter ? Math.max(CLUTTER_MIN[P.clutter], Math.round(CLUTTER_SHARE[P.clutter] * item.frags.length)) : 0;
    if (P.clutter === 0 ? item.clutter.length !== 0 : item.clutter.length < nMin) return 'the stray lines do not match their level (' + item.clutter.length + ')';
    var obj = new PointHash(CLEAR);
    item.frags.forEach(function (fl) { obj.addFlat(fl); });
    for (i = 0; i < item.clutter.length; i++) {
      var c = item.clutter[i];
      for (j = 0; j < c.length; j += 2) if (obj.near(c[j], c[j + 1], CLEAR - 0.25)) return 'stray line ' + i + ' touches the object';
    }
    // 4. the ideal observer: no reading as a distractor fits the fragments
    var pts = samplePts(item.frags), FD = fragGrid(item.frags);
    for (i = 0; i < 4; i++) {
      if (i === item.key) continue;
      var bf = bestFit(oi[i], pts, P.turn, FD, k, true, item.rot);
      if (bf) return 'the fragments read as a ' + CATS[oi[i]] + ' too, or nearly (outliers ' + bf.out.toFixed(2) + ', coverage ' + (bf.cov / k).toFixed(2) + ' of the kept share, longest unseen ' + bf.run + ')';
    }
    return true;
  }

  function score(item, response) {
    var ok = isInt(response) && !!item && response === item.key, out = { correct: ok, value: ok ? 1 : 0 };
    var ci = item ? BY_ID[item.cat] : undefined;
    if (isInt(ci)) out.value2 = ci;
    return out;
  }

  /* ---------- for the view, the tests and the shortcut solvers ---------- */

  function nameOf(id) { var i = BY_ID[id]; return isInt(i) ? ICON_DEFS[i].name : String(id); }
  function aOf(id) { var i = BY_ID[id]; return isInt(i) ? ICON_DEFS[i].a + ' ' + ICON_DEFS[i].name : String(id); }
  // Every option's best fit to the item's fragments (exact search): { cost, j, rot, mir } per option, the key's
  // own outline with cost 0.
  function observe(item) {
    var pts = samplePts(item.frags), FD = fragGrid(item.frags), k = KEPT[item.params.kept] / 100;
    return item.options.map(function (id, i) {
      if (i === item.key) return { out: 0, cost: 0, cov: k, j: -1, rot: item.rot, mir: item.mir, own: true };
      return bestFit(BY_ID[id], pts, item.params.turn, FD, k, false);
    });
  }
  // A bank exemplar posed as the observer placed it (show me draws a distractor's best fit with it).
  function bankShape(id, j, rot, mir) { var ci = BY_ID[id]; return posed(normalized(ci, bankU(ci, j)), rot, mir); }
  function outline(item) { return outlineOf(BY_ID[item.cat], item.u, item.rot, item.mir); }
  // Cheap features of what the plate shows (fragments and stray lines together): what a shortcut solver may see.
  function features(item) {
    var all = item.frags.concat(item.clutter), x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, ink = 0, sx = 0, sy = 0, orient = [0, 0, 0, 0], turn = 0;
    all.forEach(function (f) {
      for (var i = 0; i < f.length; i += 2) { if (f[i] < x0) x0 = f[i]; if (f[i] > x1) x1 = f[i]; if (f[i + 1] < y0) y0 = f[i + 1]; if (f[i + 1] > y1) y1 = f[i + 1]; }
      var pa = null;
      for (var j = 2; j < f.length; j += 2) {
        var dx = f[j] - f[j - 2], dy = f[j + 1] - f[j - 1], l = Math.sqrt(dx * dx + dy * dy);
        if (!(l > 0)) continue;
        ink += l; sx += l * (f[j] + f[j - 2]) / 2; sy += l * (f[j + 1] + f[j - 1]) / 2;
        var ax = Math.abs(dx), ay = Math.abs(dy), bin = ay < 0.414 * ax ? 0 : ax < 0.414 * ay ? 2 : dx * dy > 0 ? 1 : 3;
        orient[bin] += l;
        if (pa) { var cr = Math.abs(pa[0] * dy - pa[1] * dx) / (pa[2] * l); turn += cr; }
        pa = [dx, dy, l];
      }
    });
    var w = x1 - x0, h = y1 - y0, cx = (sx / ink - x0) / (w || 1) - 0.5, cy = (sy / ink - y0) / (h || 1) - 0.5;
    return [Math.min(w, h) / (Math.max(w, h) || 1), ink, all.length, Math.abs(cx), cy, orient[0] / ink, orient[1] / ink + orient[3] / ink, orient[2] / ink, turn / (ink || 1), hullShare(all, w * h)];
  }
  function hullShare(all, area) {
    var p = [];
    all.forEach(function (f) { for (var i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); });
    if (p.length < 3 || !(area > 0)) return 0;
    p.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], hi = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p[i]) <= 0) hi.pop(); hi.push(p[i]); }
    var hull = lo.slice(0, -1).concat(hi.slice(0, -1)), a2 = 0;
    for (i = 0; i < hull.length; i++) { var q = hull[(i + 1) % hull.length]; a2 += hull[i][0] * q[1] - q[0] * hull[i][1]; }
    return Math.abs(a2) / 2 / area;
  }
  // Pick weights for the option(s) with the highest (or lowest) score, ties shared.
  function pickWeights(scores, higher) {
    var best = scores[0], i, ties = 0;
    for (i = 1; i < scores.length; i++) if (higher ? scores[i] > best + 1e-9 : scores[i] < best - 1e-9) best = scores[i];
    for (i = 0; i < scores.length; i++) if (Math.abs(scores[i] - best) <= 1e-9) ties++;
    return scores.map(function (s) { return Math.abs(s - best) <= 1e-9 ? 1 / ties : 0; });
  }
  // Typical values per category from its bank (aspect min/max of the outline, outline length): for the
  // single-feature solvers.
  var typicalCache = null;
  function typical() {
    if (typicalCache) return typicalCache;
    typicalCache = CATS.map(function (id, ci) {
      var a = 0, l = 0;
      for (var j = 0; j < NBANK; j++) {
        var nm = normalized(ci, bankU(ci, j)), b = bboxOf(nm), w = b.x1 - b.x0, h = b.y1 - b.y0;
        a += Math.min(w, h) / Math.max(w, h);
        resample(nm, STEP).forEach(function (r) { l += r.len; });
      }
      return { aspect: a / NBANK, length: l / NBANK };
    });
    return typicalCache;
  }
  var solvers = {
    longestName: function (item) { return pickWeights(item.options.map(function (id) { return nameOf(id).length; }), true); },
    shortestName: function (item) { return pickWeights(item.options.map(function (id) { return nameOf(id).length; }), false); },
    firstName: function (item) { var s = item.options.map(nameOf).slice().sort(); return item.options.map(function (id) { return nameOf(id) === s[0] ? 1 : 0; }); },
    lastName: function (item) { var s = item.options.map(nameOf).slice().sort(); return item.options.map(function (id) { return nameOf(id) === s[3] ? 1 : 0; }); },
    // the option whose typical outline has the aspect nearest the ink's bounding box (with turns this is rough)
    aspect: function (item) { var T = typical(), a = features(item)[0]; return pickWeights(item.options.map(function (id) { return Math.abs(T[BY_ID[id]].aspect - a); }), false); },
    // the option whose typical outline length matches the ink drawn, at the item's kept share
    ink: function (item) { var T = typical(), l = features(item)[1] / (KEPT[item.params.kept] / 100); return pickWeights(item.options.map(function (id) { return Math.abs(Math.log(T[BY_ID[id]].length / l)); }), false); },
    // the honest solver: the option whose outline fits the fragments best (the ideal observer)
    observer: function (item) { var o = observe(item); return pickWeights(o.map(function (x) { return x.out + x.cost / 1000; }), false); },
  };
  function catIndex(id) { return BY_ID[id]; }

  PX.ex.define({
    id: 'glimpse', version: 1, code: 'EX-22', name: 'Glimpse', short: 'Glimpse',
    abilities: ['CS'], cell: 'intrinsic-static', role: 'train', answer: 'choice', nOptions: 4,
    bet: 'variety', format: 'glimpse:fragments-to-name',
    dims: [
      // Completeness, the classic axis (Gollin's incomplete figures; Snodgrass's fragmented pictures) [DJ].
      { key: 'kept', label: 'Outline kept', levels: KEPT.slice(), unit: ' %', step: DIFF.kept },
      // Exposure: closure is quick perception; every timed level is masked and lasts at least 0.5 s, so a
      // dropped frame on a phone never decides an item (rule 7) [DJ].
      { key: 'glimpse', label: 'Glimpse', levels: GLIMPSE.slice(), step: 0.4, at: DIFF.glimpse.slice() },
      // Stray lines cut from other objects: the fragments must be grouped against strokes like their own [DJ].
      { key: 'clutter', label: 'Stray lines', levels: CLUTTER.slice(), step: DIFF.clutter },
      // Turned objects are named more slowly [unverified; measured by the log] [DJ].
      { key: 'turn', label: 'Turn', levels: TURN.slice(), step: DIFF.turn },
      // Names of objects with similar overall lines need more of the object than names of different ones [DJ].
      { key: 'options', label: 'Names', levels: OPTIONS.slice(), step: DIFF.options },
    ],
    base: DIFF.base,
    starter: { dim: 'glimpse', levels: 1 },
    estMs: function (params) { var g = params && GLIMPSE_MS[params.glimpse]; return (g || 2500) + 3000; },
    generate: generate,
    validate: validate,
    score: score,
    lib: Object.freeze({
      ICONS: ICON_DEFS, CATS: CATS, NCAT: NCAT, NGROUP: NGROUP, NU: NU, BY_ID: BY_ID, PLATE: PLATE, CTR: CTR, SIDE: SIDE, STROKE: STROKE,
      KEPT: KEPT, GLIMPSE: GLIMPSE, GLIMPSE_MS: GLIMPSE_MS, CLUTTER: CLUTTER, TURN: TURN, TURN_RANGE: TURN_RANGE, OPTIONS: OPTIONS,
      TELLMIN: TELLMIN, DOUT: DOUT, OUTMAX: OUTMAX, NEAR_COV: NEAR_COV, NEAR_RUN: NEAR_RUN, NEAR_KEPT: NEAR_KEPT, RCOV: RCOV, COVMIN: COVMIN, COVPART: COVPART, GAP0: GAP0, CAP: CAP, NBANK: NBANK, DIFF: DIFF, STATS: STATS,
      Reader: Reader, Pen: Pen, sinD: sinD, cosD: cosD, drawRaw: drawRaw, normalized: normalized, posed: posed, resample: resample,
      outlineOf: outlineOf, outline: outline, bankU: bankU, bankOf: bankOf, bankShape: bankShape, bestFit: bestFit, samplePts: samplePts, fragGrid: fragGrid, seen: seen,
      observe: observe, mask: mask, features: features, typical: typical, solvers: solvers, groupOf: groupOf, groupIds: groupIds,
      SETS: SETS, setOf: setOf, setIds: setIds,
      nameOf: nameOf, aOf: aOf, catIndex: catIndex, catOfSeed: catOfSeed, fallback: fallbackItem, attempt: attempt, norm: norm,
    }),
  });
})(window.PX);
