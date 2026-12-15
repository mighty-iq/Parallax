/* EX-13 Knots: view (SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md §5).
   layout 'stem+options': the stem is one 320 × 320 plate. The rope is drawn from the item's own
   spline as exact Bézier pieces; at every crossing the strand on top is drawn again over a casing
   in the plate's colour, which opens the gap in the strand underneath (the knot-diagram
   convention: shape, never colour alone). Open ropes run off the plate with a pull arrow at each
   end; link items show loop B in a second tone and a thicker stroke, ring items (v1.3) the ring.
   Untie/tie items carry letter tags A–D beside four crossings; tapping a tag answers through the
   choice grid.
   - Show me replays the validator's simplifier on the drawn rope (def.lib.replay): each move is
     a local morph (a curl shrinks into its crossing; a loop slides off past the other strand; a
     strand slides over a crossing), redrawn every frame with the casings re-derived from the
     moving rope. Untie/tie first switch the key crossing; links (and a rope free of its ring) stop
     when no crossing joins them, then the second loop (the ring) is lifted off.
   - Colours come from CSS tokens (css/ex/knots.css), so a theme change needs no redraw. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, U = PX.util, S = PX.core.svg, h = PX.ui.h;
  var def = PX.ex.get('knots'), lib = def.lib;
  var P = lib.PLATE, NS = 'http://www.w3.org/2000/svg';
  var st = null;                                  // the mounted view's state
  var LETTERS = ['A', 'B', 'C', 'D'];
  var TAG_R = 16;                                 // tag circles: 32 px across on a 320 px plate (v1.2, W3-exfix: 28 read small;
                                                  // over 480 marked items a disc touches the rope on 0.3 % of tags)
  var HIT_R = 22;                                 // their tap discs: 44 px across

  function learn() { return PX.ex.learn('knots') || {}; }
  function cap(key, vars) {
    var s = String((learn().captions || {})[key] || '');
    Object.keys(vars || {}).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  }
  function el(tag, attrs) { return S.el(tag, attrs || {}); }
  function f1(x) { return Math.round(x * 10) / 10; }

  /* ---------- drawing ---------- */

  function bezierPath(cv) {
    var B = lib.bezier(cv), d = '';
    for (var i = 0; i < B.length; i++) {
      var b = B[i];
      if (i === 0) d += 'M' + f1(b[0]) + ' ' + f1(b[1]);
      d += 'C' + f1(b[2]) + ' ' + f1(b[3]) + ' ' + f1(b[4]) + ' ' + f1(b[5]) + ' ' + f1(b[6]) + ' ' + f1(b[7]);
    }
    return cv.closed ? d + 'Z' : d;
  }
  function polyPath(xs, ys, closed, from, to) {
    var d = '', m = xs.length, a = from === undefined ? 0 : from, b = to === undefined ? m - 1 : to;
    for (var i = a; i <= b; i++) {
      var k = closed ? ((i % m) + m) % m : Math.max(0, Math.min(m - 1, i));
      d += (i === a ? 'M' : 'L') + f1(xs[k]) + ' ' + f1(ys[k]);
    }
    return closed && from === undefined ? d + 'Z' : d;
  }
  // The strand on top at a crossing, drawn again over its casing (±5 samples, about 15–20 px).
  function overPiece(g, xs, ys, closed, seg, cls) {
    var d = polyPath(xs, ys, closed, seg - 4, seg + 5);
    g.appendChild(el('path', { d: d, class: 'ex-knots-casing' }));
    g.appendChild(el('path', { d: d, class: 'ex-knots-rope ' + (cls || '') }));
  }
  // the second loop (link's loop B, the ring) in the accent tone, a third (three rings, v1.3) in a third tone; each
  // also by its stroke width (css/ex/knots.css), and three rings carry their letters, so colour is never alone
  /* v1.3 (R3 §3.3, §3.6): tubes. A tube polyline is drawn as four strokes (a rim in the rope's tone, the body, a shade
     towards the lower right and a highlight towards the upper left, both inside the body), and at every crossing the
     nearer strand's piece is drawn again over a casing in the plate's colour, nearest last: over and under by
     occlusion. The polylines come from lib (tubesOf: the item seen from straight above; tubeFrame: a show-me frame;
     project: a 3D clip), so the picture is the checked one. */
  var TR = lib.TUBE_R, P_ = lib.PLATE;
  // The shade and the highlight lie 0.38 r off the centre line towards the lower right and the upper left, moved
  // across the tube only (along its normal: the part of that offset that crosses the tube), so a crossing's redrawn
  // piece lines up with the stripes of the tube drawn under it (v1.3 mirror: a shift along the tube left notches).
  function stripes(Q, r) {
    var m = Q.x.length, o = 0.38 * (r || TR), S = { sx: [], sy: [], hx: [], hy: [] };
    for (var i = 0; i < m; i++) {
      var a = Q.closed ? (i - 1 + m) % m : Math.max(0, i - 1), b = Q.closed ? (i + 1) % m : Math.min(m - 1, i + 1);
      var tx = Q.x[b] - Q.x[a], ty = Q.y[b] - Q.y[a], L = Math.hypot(tx, ty) || 1, nx = -ty / L, ny = tx / L, k = o * (nx + ny);
      S.sx.push(Q.x[i] + k * nx); S.sy.push(Q.y[i] + k * ny); S.hx.push(Q.x[i] - k * nx); S.hy.push(Q.y[i] - k * ny);
    }
    return S;
  }
  // Polyline Q from sample a to b (all of it when a is undefined) as a tube: rim, body, shade, highlight. piece: a
  // crossing's redrawn piece (flat ends); its rim stops one sample short of its body at each end, so no two edges of
  // different tones end on the same line (an antialiased seam).
  function tubePath(g, Q, S, a, b, cls, piece) {
    var pc = piece ? ' ex-knots-tube-piece' : '', c = cls || '', all = a === undefined;
    var d = all ? polyPath(Q.x, Q.y, Q.closed) : polyPath(Q.x, Q.y, Q.closed, a, b);
    g.appendChild(el('path', { d: all ? d : polyPath(Q.x, Q.y, Q.closed, a + 1, b - 1), class: 'ex-knots-tube-rim ' + c + pc }));
    g.appendChild(el('path', { d: d, class: 'ex-knots-tube ' + c + pc }));
    g.appendChild(el('path', { d: all ? polyPath(S.sx, S.sy, Q.closed) : polyPath(S.sx, S.sy, Q.closed, a, b), class: 'ex-knots-tube-shade ' + c + pc }));
    g.appendChild(el('path', { d: all ? polyPath(S.hx, S.hy, Q.closed) : polyPath(S.hx, S.hy, Q.closed, a, b), class: 'ex-knots-tube-hi ' + c + pc }));
  }
  // cls: a function k → the class of polyline k (its tone); opts: { r (radius), piece (samples each side of a
  // crossing that its piece covers: 7 on the spline's samples), arrows (false: none) }. A piece never reaches past
  // half the way to the next crossing along its strand, so it cannot cover the gap of a crossing where that strand
  // runs underneath (crossings are at least CROSS_GAP apart).
  function drawTubes(g, polys, cls, opts) {
    var pc, o = opts || {}, n = o.piece || 7, SS = polys.map(function (Q) { return stripes(Q, o.r); });
    try { pc = lib.polyCrossings(polys); } catch (e) { pc = { list: [] }; }
    polys.forEach(function (Q, k) { tubePath(g, Q, SS[k], undefined, undefined, cls(k), false); });
    var at = polys.map(function () { return []; });            // the samples of each polyline where it crosses
    pc.list.forEach(function (x) { at[x.a[0]].push(x.sa); at[x.b[0]].push(x.sb); });
    function reach(k, t, dir) {                                  // samples to the half-way point, at most n
      var Q = polys[k], m = Q.x.length, best = n;
      at[k].forEach(function (u) {
        if (u === t) return;
        var d = dir > 0 ? u - t : t - u;
        if (Q.closed) d = ((d % m) + m) % m;
        if (d > 0) best = Math.min(best, Math.floor(d / 2));
      });
      return best;
    }
    pc.list.map(function (x) { return x; }).sort(function (a, b) { return Math.max(a.za, a.zb) - Math.max(b.za, b.zb); }).forEach(function (x) {
      // the casing two samples shorter at each end than the piece's body (one shorter than its rim), so its flat
      // ends lie under the piece
      var top = x.za > x.zb ? { k: x.a[0], seg: x.sa } : { k: x.b[0], seg: x.sb }, Q = polys[top.k];
      var lo = reach(top.k, top.seg, -1), hi = reach(top.k, top.seg, 1);
      g.appendChild(el('path', { d: polyPath(Q.x, Q.y, Q.closed, top.seg - lo + 2, top.seg + hi - 1), class: 'ex-knots-tube-casing' }));
      tubePath(g, Q, SS[top.k], top.seg - lo, top.seg + hi + 1, cls(top.k), true);
    });
    if (o.arrows !== false) polys.forEach(function (Q) { if (!Q.closed) arrows(g, { x: Q.x, y: Q.y, m: Q.x.length }); });
    return pc;
  }
  /* v1.3 (R3 §3.4): the pull-tight clips of the Watch: its rope (and its minimal-pair copy) pulled by both ends in 3D,
     from learn.js `clips` (computed offline, checked in the node test; lib.clipPoly gives the tube polyline at k with
     the clip's camera). Drawn as tubes twice the tube look's width (the clip's own rope), the view drawing in on the
     rope's middle as it tightens. Only in the Watch's demo, never during an item (rule 7). */
  function clipOf(item, name) {
    var c = (learn().clips || {})[name];
    return c && c.seed === item.seed && JSON.stringify(c.params) === JSON.stringify(item.params) ? c : null;
  }
  // The knot's clip draws in on the rope's middle as it tightens (the knot that holds); the copy's keeps the whole rope
  // in view as its ends run out (v1.3, fresh-player run g11: drawn in, the copy's last frames showed one huge arc, not
  // a rope pulled straight), easing from the plate's own frame into the frame that fits the rope.
  function clipFrame(clip, k, fit) {
    clearG(st.ropeG); clearG(st.markG);
    st.tagG.style.display = 'none';
    var P = lib.clipPoly(clip, k), m = P.x.length, cx = 0, cy = 0, i, e, sc, h0 = P_ / 2;
    if (fit) {
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (i = 0; i < m; i++) { x0 = Math.min(x0, P.x[i]); x1 = Math.max(x1, P.x[i]); y0 = Math.min(y0, P.y[i]); y1 = Math.max(y1, P.y[i]); }
      var fs = Math.min(1, (P_ - 48) / Math.max(x1 - x0, y1 - y0, 1));
      e = ease(Math.max(0, Math.min(1, k)));
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; sc = 1 + (fs - 1) * e;
    } else {
      var a = Math.floor(m * 0.3), b = Math.ceil(m * 0.7);
      for (i = a; i < b; i++) { cx += P.x[i]; cy += P.y[i]; }
      cx /= b - a; cy /= b - a;
      e = ease(Math.max(0, Math.min(1, (k - 0.35) / 0.65))); sc = 1 + 0.45 * e;
    }
    var g = el('g', { class: 'ex-knots-clip', transform: 'translate(' + h0 + ' ' + h0 + ') scale(' + f1(sc * 100) / 100 + ') translate(' + f1(-(cx * e + h0 * (1 - e))) + ' ' + f1(-(cy * e + h0 * (1 - e))) + ')' });
    drawTubes(g, [P], function () { return ''; }, { r: 2 * TR, piece: 4, arrows: false });
    st.ropeG.appendChild(g);
  }
  // label, copy: the plate's label during the clip ("Your rope", or the copy's label on its dashed plate; the copy's
  // clip keeps the whole rope in view)
  function clipStep(clip, ms, caption, label, copy) {
    return { ms: ms, caption: caption, enter: function () { setLabel(label || '', !!copy); clipFrame(clip, 0, !!copy); }, update: function (k) { clipFrame(clip, k, !!copy); }, exit: function () { clipFrame(clip, 1, !!copy); } };
  }
  // The look the item is drawn in: 'diagram' (gaps), or 'tube' (a Free play look, R3 §3.6: the player sets
  // ctx.settings.ropeLook; setLook sets a default for the dev harness and the tests).
  var defaultLook = 'diagram';
  function tubeLook() { var s = st && st.ctx && st.ctx.settings; return ((s && s.ropeLook) || defaultLook) === 'tube'; }

  function ropeClass(k, n) { return n > 1 && k === 1 ? 'ex-knots-rope--b' : n > 2 && k === 2 ? 'ex-knots-rope--c' : ''; }

  // The item as drawn: Bézier ropes, then each crossing's top strand over its casing.
  // opts.cls (v1.3): each curve's class (the two rings left after a cut keep their own tones)
  function drawItem(g, curves, over, opts) {
    var dg = lib.diagramOf(curves, over);
    if (typeof dg === 'string') return null;
    var cls = opts && opts.cls ? function (k) { return opts.cls[k] || ''; } : function (k) { return ropeClass(k, curves.length); };
    if (tubeLook()) { drawTubes(g, lib.tubesOf(curves, over), cls); return dg; }
    curves.forEach(function (cv, k) {
      g.appendChild(el('path', { d: bezierPath(cv), class: 'ex-knots-rope ' + cls(k) }));
    });
    dg.X.forEach(function (x, c) {
      var top = over[c] ? { k: x.a[0], seg: x.sa } : { k: x.b[0], seg: x.sb }, s = dg.S[top.k];
      overPiece(g, s.x, s.y, s.closed, top.seg, cls(top.k));
    });
    if (!opts || opts.arrows !== false) curves.forEach(function (cv, k) { if (!cv.closed) arrows(g, dg.S[k]); });
    return dg;
  }
  // A frame of show me: polylines with heights (lib.replay); crossings and over/under re-derived.
  // asB: the polylines are loop B alone (the lift at the end of an "apart" show me), or (v1.3) a list of each
  // polyline's class (three rings: the two left after a cut keep their own tones; else st.polyCls when set).
  function drawPolys(g, polys, asB) {
    var pc, list = Array.isArray(asB) ? asB : !asB && st && st.polyCls ? st.polyCls : null;
    var cls = function (k) { return list ? list[k] || '' : asB || (polys.length > 1 && k === 1) ? 'ex-knots-rope--b' : polys.length > 2 && k === 2 ? 'ex-knots-rope--c' : ''; };
    if (tubeLook()) return drawTubes(g, lib.tubeFrame(polys), cls);
    try { pc = lib.polyCrossings(polys); } catch (e) { pc = { list: [] }; }
    polys.forEach(function (Q, k) {
      g.appendChild(el('path', { d: polyPath(Q.x, Q.y, Q.closed), class: 'ex-knots-rope ' + cls(k) }));
    });
    pc.list.map(function (x) { return x; }).sort(function (a, b) { return Math.max(a.za, a.zb) - Math.max(b.za, b.zb); }).forEach(function (x) {
      var top = x.za > x.zb ? { k: x.a[0], seg: x.sa } : { k: x.b[0], seg: x.sb }, Q = polys[top.k];
      overPiece(g, Q.x, Q.y, Q.closed, top.seg, cls(top.k));
    });
    polys.forEach(function (Q) { if (!Q.closed) arrows(g, { x: Q.x, y: Q.y, m: Q.x.length }); });
    return pc;
  }
  // Pull arrows where an open rope leaves the plate, pointing out.
  function arrows(g, s) {
    function inside(i) { return s.x[i] >= 6 && s.x[i] <= P - 6 && s.y[i] >= 6 && s.y[i] <= P - 6; }
    var first = -1, last = -1;
    for (var i = 0; i < s.m; i++) if (inside(i)) { if (first < 0) first = i; last = i; }
    if (first < 1 || last < 0) return;
    [[first, -1], [last, 1]].forEach(function (e) {
      var i = e[0], j = Math.max(0, Math.min(s.m - 1, i + 3 * e[1])), dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / l, uy = dy / l, tx = s.x[i] + ux * 2, ty = s.y[i] + uy * 2, px = -uy, py = ux;
      var tip = [tx + ux * 9, ty + uy * 9], a1 = [tx + px * 6, ty + py * 6], a2 = [tx - px * 6, ty - py * 6];
      g.appendChild(el('path', { d: 'M' + f1(a1[0]) + ' ' + f1(a1[1]) + 'L' + f1(tip[0]) + ' ' + f1(tip[1]) + 'L' + f1(a2[0]) + ' ' + f1(a2[1]), class: 'ex-knots-arrow' }));
    });
  }
  function ring(g, x, y, cls) { g.appendChild(el('circle', { cx: f1(x), cy: f1(y), r: 17, class: 'ex-knots-ring ' + (cls || '') })); }
  // A ring list: [x, y] (a move's crossing: dashed) or [x, y, cls] (a marked crossing, in its tag's look: 'is-key',
  // 'is-chosen'; v1.2, W3-exfix).

  // Tag positions: 24–44 px from the crossing. The score favours a tag that is clearly nearer its
  // own crossing than any other (the margin counts most), clear of the rope, with a short leader;
  // a disc that touches the rope or a 44-unit tap disc that overlaps another tag's loses.
  function tagSpots(dg, tags) {
    var pts = [];
    dg.S.forEach(function (s) { for (var i = 0; i < s.m; i += 2) pts.push([s.x[i], s.y[i]]); });
    var placed = [];
    return tags.map(function (c) {
      var X = dg.X[c], best = null;
      for (var a = 0; a < 24; a++) {
        for (var rr = 24; rr <= 44; rr += 2) {
          var ang = Math.PI * 2 * a / 24, cx = X.x + rr * Math.cos(ang), cy = X.y + rr * Math.sin(ang);
          if (cx < TAG_R + 2 || cy < TAG_R + 2 || cx > P - TAG_R - 2 || cy > P - TAG_R - 2) continue;
          var clear = Infinity, other = Infinity, near = Infinity, i;
          for (i = 0; i < pts.length; i++) { var dx = pts[i][0] - cx, dy = pts[i][1] - cy; clear = Math.min(clear, dx * dx + dy * dy); }
          for (i = 0; i < dg.X.length; i++) if (i !== c) { var ox = dg.X[i].x - cx, oy = dg.X[i].y - cy; other = Math.min(other, Math.sqrt(ox * ox + oy * oy)); }
          for (i = 0; i < placed.length; i++) { var ex = placed[i][0] - cx, ey = placed[i][1] - cy; near = Math.min(near, Math.sqrt(ex * ex + ey * ey)); }
          clear = Math.sqrt(clear);
          var score = Math.min(other - rr, 24) + 0.5 * Math.min(clear - TAG_R - 3, 10) - 0.15 * rr;
          if (clear < TAG_R + 3) score -= 50;              // the disc touches the rope
          if (near < 2 * HIT_R) score -= 100;              // tap discs overlap
          if (!best || score > best.score) best = { score: score, x: cx, y: cy };
        }
      }
      placed.push([best.x, best.y]);
      return { x: best.x, y: best.y, cx: X.x, cy: X.y };
    });
  }
  function drawTags(g, item, dg) {
    var spots = tagSpots(dg, item.tags), out = [];
    spots.forEach(function (sp, i) {
      var dx = sp.x - sp.cx, dy = sp.y - sp.cy, l = Math.sqrt(dx * dx + dy * dy) || 1;
      var t = el('g', { class: 'ex-knots-tag', 'data-tag': String(i) });
      t.appendChild(el('circle', { cx: f1(sp.x), cy: f1(sp.y), r: HIT_R, class: 'ex-knots-taghit' }));
      t.appendChild(el('line', { x1: f1(sp.cx + dx / l * 9), y1: f1(sp.cy + dy / l * 9), x2: f1(sp.x - dx / l * TAG_R), y2: f1(sp.y - dy / l * TAG_R), class: 'ex-knots-leader' }));
      t.appendChild(el('circle', { cx: f1(sp.x), cy: f1(sp.y), r: TAG_R, class: 'ex-knots-tagdisc' }));
      var tx = el('text', { x: f1(sp.x), y: f1(sp.y + 6), 'text-anchor': 'middle', class: 'ex-knots-tagtext' });
      tx.textContent = LETTERS[i];
      t.appendChild(tx);
      g.appendChild(t);
      out.push({ g: t, x: sp.x, y: sp.y, cx: sp.cx, cy: sp.cy });
    });
    return out;
  }

  // v1.3 three rings: a letter tag on each ring, at the point of the ring whose disc (22–34 px out along the ring's
  // normal) is clearest of every strand, farthest from the ring's crossings and clear of the other tags' tap discs.
  function ringTagSpots(dg) {
    var pts = [];
    dg.S.forEach(function (q) { for (var i = 0; i < q.m; i += 2) pts.push([q.x[i], q.y[i]]); });
    var placed = [];
    return dg.S.map(function (q, k) {
      var best = null, i, j;
      for (j = 0; j < q.m; j += 3) {
        var tx = q.dx[j], ty = q.dy[j], tl = Math.sqrt(tx * tx + ty * ty) || 1, nx = -ty / tl, ny = tx / tl;
        var nearX = Infinity;
        for (i = 0; i < dg.X.length; i++) { var cx0 = dg.X[i].x - q.x[j], cy0 = dg.X[i].y - q.y[j]; nearX = Math.min(nearX, Math.sqrt(cx0 * cx0 + cy0 * cy0)); }
        for (var sd = -1; sd <= 1; sd += 2) {
          for (var rr = 22; rr <= 34; rr += 4) {
            var cx = q.x[j] + sd * nx * rr, cy = q.y[j] + sd * ny * rr;
            if (cx < TAG_R + 2 || cy < TAG_R + 2 || cx > P - TAG_R - 2 || cy > P - TAG_R - 2) continue;
            var clear = Infinity, near = Infinity;
            for (i = 0; i < pts.length; i++) { var dx = pts[i][0] - cx, dy = pts[i][1] - cy; clear = Math.min(clear, dx * dx + dy * dy); }
            for (i = 0; i < placed.length; i++) { var ex = placed[i][0] - cx, ey = placed[i][1] - cy; near = Math.min(near, Math.sqrt(ex * ex + ey * ey)); }
            clear = Math.sqrt(clear);
            var score = Math.min(clear - TAG_R - 3, 12) + 0.5 * Math.min(nearX, 40) - 0.2 * rr;
            if (clear < TAG_R + 3) score -= 50;              // the disc touches a strand
            if (near < 2 * HIT_R) score -= 100;              // tap discs overlap
            if (!best || score > best.score) best = { score: score, x: cx, y: cy, cx: q.x[j], cy: q.y[j] };
          }
        }
      }
      placed.push([best.x, best.y]);
      return best;
    });
  }
  function drawRingTags(g, dg) {
    return ringTagSpots(dg).map(function (sp, i) {
      var dx = sp.x - sp.cx, dy = sp.y - sp.cy, l = Math.sqrt(dx * dx + dy * dy) || 1;
      var t = el('g', { class: 'ex-knots-tag ex-knots-tag--ring', 'data-tag': String(i), 'data-ring': String(i) });
      t.appendChild(el('circle', { cx: f1(sp.x), cy: f1(sp.y), r: HIT_R, class: 'ex-knots-taghit' }));
      t.appendChild(el('line', { x1: f1(sp.cx + dx / l * 4), y1: f1(sp.cy + dy / l * 4), x2: f1(sp.x - dx / l * TAG_R), y2: f1(sp.y - dy / l * TAG_R), class: 'ex-knots-leader' }));
      t.appendChild(el('circle', { cx: f1(sp.x), cy: f1(sp.y), r: TAG_R, class: 'ex-knots-tagdisc' }));
      var tx = el('text', { x: f1(sp.x), y: f1(sp.y + 6), 'text-anchor': 'middle', class: 'ex-knots-tagtext' });
      tx.textContent = LETTERS[i];
      t.appendChild(tx);
      g.appendChild(t);
      return { g: t, x: sp.x, y: sp.y, cx: sp.cx, cy: sp.cy };
    });
  }

  /* ---------- the stem ---------- */

  function mount(ctx) {
    var svg = S.svg(P, P, { viewBox: [0, 0, P, P], class: 'ex-knots-svg', width: '100%', 'aria-hidden': 'true' });
    var ropeG = el('g', { class: 'ex-knots-layer' }), markG = el('g', { class: 'ex-knots-marks' }), tagG = el('g', { class: 'ex-knots-tags' });
    svg.appendChild(ropeG); svg.appendChild(markG); svg.appendChild(tagG);
    // a specimen label on the plate: in the tutorial demo it names the rope on show ("Your rope",
    // or a dashed plate and "Copy · crossing A switched")
    var label = h('div.ex-label.ex-knots-label', { hidden: true });
    var stage = h('div.ex-stage.ex-knots-stage', svg, label);
    var verdict = h('div.ex-verdict.ex-knots-verdict', { hidden: true, role: 'status' });
    var caption = h('p.ex-caption', { 'aria-live': 'polite' });
    var desc = h('p.px-sr');
    var root = h('div.ex-knots-stem', stage, h('div.ex-knots-under', caption, verdict), desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, svg: svg, ropeG: ropeG, markG: markG, tagG: tagG, verdict: verdict, caption: caption,
      label: label, desc: desc, item: null, optItem: null, opts: [], tags: [], dg: null, replays: {} };
    // a tap on a tag answers through the grid (the same respond path as its button)
    tagG.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.ex-knots-tag') : null;
      if (!t || !st || t.hasAttribute('data-demo')) return;
      var o = st.opts[+t.getAttribute('data-tag')], btn = o && o.el && o.el.closest ? o.el.closest('button') : null;
      if (btn && !btn.disabled) btn.click();
    });
  }
  function clearG(g) { while (g.firstChild) g.removeChild(g.firstChild); }
  function curvesOf(item) { return lib.curvesOf(item); }

  function describe(item) {
    if (item.variant === 'mirror') return 'A knot drawn as a tube in 3D, and four pictures, A to D, each the knot turned and bent a little. Two are this knot; two are its mirror image, which no turn can make into it. Which two are this knot?';
    var n = item.n + ' crossings';
    if (item.variant === 'link') return 'Two closed loops cross each other ' + item.inter + ' times and loop B crosses itself ' + (item.n - item.inter) + ' times. Are they linked, or could they be pulled apart?';
    if (item.variant === 'rings') return 'Three closed rings, A, B and C, each pair crossing ' + item.pair + ' times. Which ring, cut, lets the other two fall apart?';
    if (item.variant === 'ring') return 'A rope runs through a ring that stays put: it crosses the ring ' + item.inter + ' times and itself ' + (item.n - item.inter) + ' times; both ends run off the plate and are pulled apart. At each crossing a gap shows which strand is underneath. Does the rope stay caught on the ring?';
    var base = 'A rope with ' + n + '; both ends run off the plate and are pulled apart. At each crossing a gap shows which strand is underneath.';
    if (item.variant === 'pull') return base + ' Does a knot remain?';
    return base + ' Four crossings are marked A to D. Which one, switched, ' + (item.variant === 'untie' ? 'lets the rope fall open?' : 'ties a knot?');
  }

  function drawStill(item) {
    st.polyCls = null; st.cutShown = false;
    clearG(st.ropeG); clearG(st.markG); clearG(st.tagG);
    if (item.variant === 'mirror') { drawPic(st.ropeG, item.ref, item); st.dg = null; st.tags = []; st.tagG.style.display = ''; return; }
    st.dg = drawItem(st.ropeG, curvesOf(item), item.over);
    st.tags = !st.dg ? [] : item.tags ? drawTags(st.tagG, item, st.dg) : item.variant === 'rings' ? drawRingTags(st.tagG, st.dg) : [];
    st.tagG.style.display = '';
  }

  function present(item, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    st.item = item;
    st.root.setAttribute('data-variant', item.variant);
    st.root.classList.remove('is-revealed');
    st.verdict.hidden = true;
    st.verdict.textContent = '';
    st.caption.textContent = '';
    setLabel('', false);
    st.desc.textContent = describe(item);
    drawStill(item);
    return timing.nextPaint();
  }

  // drawOption runs in the ready phase, before present: the first call for a new item resets
  // the per-item option state.
  function newItem(item) {
    if (st.optItem === item) return;
    st.optItem = item;
    st.root.setAttribute('data-variant', item.variant); // before the answers are drawn: the layout may depend on it (mirror)
    st.opts = [];
  }
  var GLYPHS = {
    knot: 'M4 14c4 0 6-10 12-10s5 9 0 10-8-6-2-9 10 1 12 9 6 0 6 0',
    open: 'M2 10h36',
    linked: 'M6 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    apart: 'M2 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0M24 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    // v1.3 ring: a rope through a ring (it passes under the ring's near side), and a rope beside a ring
    caught: 'M14 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0M2 13c6 0 9-1 11-2M27 9c2-1 5-2 11-2',
    free: 'M4 10a6 6 0 1 0 12 0a6 6 0 1 0-12 0M20 15h18',
  };
  function glyph(kind) {
    var svg = S.svg(40, 20, { width: 40, height: 20, class: 'ex-glyph ex-knots-glyph', 'aria-hidden': 'true' });
    svg.appendChild(el('path', { d: GLYPHS[kind], class: 'ex-glyph-a' }));
    return svg;
  }
  function answerWords(item, i) {
    if (item.variant === 'pull') return i === 0 ? ['knot', 'Knot'] : ['open', 'No knot'];
    if (item.variant === 'ring') return i === 0 ? ['caught', 'Caught'] : ['free', 'Free'];
    return i === 0 ? ['linked', 'Linked'] : ['apart', 'Apart'];
  }
  function drawOption(el2, item, i, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    var tag = h('span.ex-tag', { hidden: true });
    if (item.answer === 'yesno') {
      var w = answerWords(item, i);
      el2.appendChild(h('span.ex-answer.ex-knots-answer', glyph(w[0]), h('span.ex-answer-text', w[1]), tag));
    } else if (item.variant === 'mirror') {
      // v1.3 mirror: the picture itself on a small plate, its letter under it
      var svg = S.svg(P, P, { class: 'ex-knots-optsvg', 'aria-hidden': 'true' }), g = el('g');
      svg.appendChild(g);
      drawPic(g, item.options[i], item);
      el2.appendChild(h('span.ex-answer.ex-knots-pic', svg, h('span.ex-knots-pic-letter', LETTERS[i]), tag));
    } else {
      el2.appendChild(h('span.ex-answer.ex-knots-letter', h('span.ex-knots-letter-text', LETTERS[i]), tag));
    }
    st.opts[i] = { el: el2, tag: tag };
  }
  function optionLabel(item, i) {
    if (item.answer === 'yesno') {
      if (item.variant === 'ring') return i === 0 ? 'Caught on the ring' : 'Free: it comes off the ring';
      return item.variant === 'pull' ? (i === 0 ? 'A knot remains' : 'No knot: it falls open') : (i === 0 ? 'Linked' : 'They come apart');
    }
    return (item.variant === 'rings' ? 'Ring ' : item.variant === 'mirror' ? 'Picture ' : 'Crossing ') + LETTERS[i];
  }
  function gridCols(item) { return item.answer === 'yesno' ? 2 : item.nOptions === 3 ? 3 : 4; }

  /* ---------- v1.3 mirror (experimental; R3 §3.5): every picture is lib.mirrorPoly's tube polyline, the checked one,
     drawn by drawTubes from the same curve at three times the points (the node test checks it draws the same knot), at
     the plate's own tube width on the answers' small plates too (the legibility rules hold for that width) ---------- */
  function drawPic(g, pic, item, r) { return drawPoly(g, lib.mirrorPoly(item.q, pic, true), r); }
  function drawPoly(g, Q, r) { return drawTubes(g, [Q], function () { return ''; }, { arrows: false, r: r }); }
  function picFrame(Q, sx) {
    clearG(st.ropeG); clearG(st.markG);
    var g = el('g', sx === undefined || sx === 1 ? {} : { transform: 'translate(' + P / 2 + ' 0) scale(' + f1(sx * 100) / 100 + ' 1) translate(' + (-P / 2) + ' 0)' });
    st.ropeG.appendChild(g);
    drawPoly(g, Q);
  }
  // The key's two pictures: the knot turns (and its bend changes) into each; then a mirror (the first one picked, else
  // the first): flipped left to right, it turns into the knot, which no turn alone does.
  function mirrorSteps(item, response) {
    var out = [], ref = item.ref, q = item.q;
    out.push({ ms: 900, caption: '', enter: function () { setLabel('', false); picFrame(lib.mirrorPoly(q, ref)); } });
    item.key.forEach(function (i) {
      var o = item.options[i];
      out.push({ ms: 2600, caption: cap('mirrorTurn', { p: LETTERS[i] }), enter: function () { picFrame(lib.mirrorMorph(q, ref, o, 0)); },
        update: function (k) { picFrame(lib.mirrorMorph(q, ref, o, k)); }, exit: function () { picFrame(lib.mirrorPoly(q, o)); } });
    });
    var picked = Array.isArray(response) ? response.filter(function (i) { return item.key.indexOf(i) < 0; }) : [];
    var m = picked.length ? picked[0] : [0, 1, 2, 3].filter(function (i) { return item.key.indexOf(i) < 0; })[0], mo = item.options[m];
    var flipped = { turn: mo.turn, bend: mo.bend, flip: ref.flip };
    out.push({ ms: 1800, caption: cap(picked.length ? 'mirrorPicked' : 'mirrorFlip', { p: LETTERS[m] }), enter: function () { picFrame(lib.mirrorPoly(q, mo)); },
      update: function (k) { var e = ease(Math.max(0, Math.min(1, (k - 0.3) / 0.7))); picFrame(e < 0.5 ? lib.mirrorPoly(q, mo) : lib.mirrorPoly(q, flipped), Math.abs(1 - 2 * e)); },
      exit: function () { picFrame(lib.mirrorPoly(q, flipped)); } });
    out.push({ ms: 2600, caption: cap('mirrorFlipTurn', { p: LETTERS[m] }), enter: function () { picFrame(lib.mirrorMorph(q, flipped, ref, 0)); },
      update: function (k) { picFrame(lib.mirrorMorph(q, flipped, ref, k)); }, exit: function () { picFrame(lib.mirrorPoly(q, ref)); } });
    return out;
  }

  /* ---------- reveal: the truth in place, ≤ 700 ms ---------- */

  function reveal(item, response, result, ctx) {
    if (!st) return Promise.resolve();
    st.root.classList.add('is-revealed');
    var text;
    if (item.variant === 'pull') text = item.key ? '✓ Knot: it stays tied' : '✓ No knot: it falls open';
    else if (item.variant === 'link') text = item.key ? '✓ Linked: they cannot come apart' : '✓ Apart: they slide off each other';
    else if (item.variant === 'ring') text = item.key ? '✓ Caught: it cannot come off the ring' : '✓ Free: it slides off the ring';
    else if (item.variant === 'mirror') text = '✓ ' + LETTERS[item.key[0]] + ' and ' + LETTERS[item.key[1]] + ' are this knot; the other two are its mirror image';
    else if (item.variant === 'rings') {
      text = '✓ ' + LETTERS[item.key] + ' holds the other two together';
      st.tags.forEach(function (t, i) {
        t.g.classList.toggle('is-key', i === item.key);
        t.g.classList.toggle('is-chosen', i === response && i !== item.key);
      });
    } else {
      text = '✓ ' + LETTERS[item.key] + (item.variant === 'untie' ? ' unties it' : ' ties a knot');
      st.tags.forEach(function (t, i) {
        t.g.classList.toggle('is-key', i === item.key);
        t.g.classList.toggle('is-chosen', i === response && i !== item.key);
      });
      var k = st.tags[item.key];
      if (k) ring(st.markG, k.cx, k.cy, 'is-key');
    }
    st.verdict.textContent = text;
    st.verdict.setAttribute('data-kind', 'key');
    st.verdict.hidden = false;
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  /* ---------- show me: the simplifier, replayed on the drawn rope ---------- */

  function ease(k) { return k * k * (3 - 2 * k); }
  function frame(polys, rings) {
    clearG(st.ropeG); clearG(st.markG);
    st.tagG.style.display = 'none';
    var pc = drawPolys(st.ropeG, polys);
    (rings || []).forEach(function (r) { ring(st.markG, r[0], r[1], r[2]); });
    return pc;
  }
  // No crossing joins the loops any more: lift loop B above loop A (a casing along all of it) and
  // carry it away from A's centre, 70 px at the end.
  function centre(Q) { var x = 0, y = 0; for (var i = 0; i < Q.x.length; i++) { x += Q.x[i]; y += Q.y[i]; } return [x / Q.x.length, y / Q.y.length]; }
  function liftFrame(polys, k) {
    clearG(st.ropeG); clearG(st.markG);
    st.tagG.style.display = 'none';
    var A = polys[0], B = polys[1], ca = centre(A), cb = centre(B), dx = cb[0] - ca[0], dy = cb[1] - ca[1], l = Math.sqrt(dx * dx + dy * dy);
    if (l < 8) { dx = 0; dy = -1; l = 1; }
    var off = 70 * ease(k), gA = el('g'), gB = el('g', { class: 'ex-knots-lifted', transform: 'translate(' + f1(dx / l * off) + ' ' + f1(dy / l * off) + ')' });
    drawPolys(gA, [A], st.polyCls ? [st.polyCls[0]] : false);
    gB.appendChild(el('path', { d: polyPath(B.x, B.y, true), class: tubeLook() ? 'ex-knots-tube-casing' : 'ex-knots-casing' }));
    drawPolys(gB, [B], st.polyCls ? [st.polyCls[1]] : true);
    st.ropeG.appendChild(gA);
    st.ropeG.appendChild(gB);
  }
  // tags: keep the letters A–D in view (the same outline, so their places still fit)
  // cls (v1.3): each curve's class, as drawItem's opts.cls
  function still(curves, over, rings, tags, cls) {
    clearG(st.ropeG); clearG(st.markG);
    st.tagG.style.display = tags ? '' : 'none';
    drawItem(st.ropeG, curves, over, cls ? { cls: cls } : null);
    (rings || []).forEach(function (r) { ring(st.markG, r[0], r[1], r[2]); });
  }
  // Replays are cached per item and flags (they take a few ms, never during a stimulus).
  function replayOf(item, over, split) {
    var key = item.seed + '|' + over.map(function (b) { return b ? 1 : 0; }).join('') + '|' + (split ? 1 : 0);
    if (!st.replays[key]) st.replays[key] = lib.replay(curvesOf(item), over, { split: split }) || { steps: [], polys: [], end: { list: [], D: { live: 0 } }, broken: 'no replay', reached: false };
    return st.replays[key];
  }
  // s.under: the moving strand drops beneath (lib.replay); captions say over or under to match.
  function moveCaption(s) {
    if (s.t === 'R1') return cap('curl');
    if (s.t === 'R2') return cap(s.under ? 'slideUnder' : 'slide');
    return cap(s.under ? 'under' : 'over');
  }
  function moveSteps(R) {
    return R.steps.map(function (s) {
      return {
        ms: s.t === 'R3' ? 1800 : 1400, caption: moveCaption(s),
        enter: function () { frame(s.before, s.at); },
        update: function (k) { frame(lib.morph(s, ease(k)), k < 0.6 ? s.at : []); },
        exit: function () { frame(s.after, []); },
      };
    });
  }
  // Is what is left reduced and alternating all the way round (then the caption may say so:
  // the reduced-alternating theorem)?
  function alternatingCore(R) {
    var D = R.end.D;
    if (!D.live || !R.end.comps || R.end.comps.length !== 1) return false;
    var cp = R.end.comps[0];
    for (var i = 0; i < cp.length; i++) if (cp[i].over === cp[(i + 1) % cp.length].over) return false;
    return lib.nugatory(D).every(function (x) { return !x; });
  }
  function endRings(R, interOnly) {
    return R.end.list.filter(function (x) { return !interOnly || x.a[0] !== x.b[0]; }).map(function (x) { return [x.x, x.y]; });
  }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; }

  // v1.3 three rings: cut the key ring (a faint dashed ghost stays where it was), then the two left come apart by the
  // validator's own moves (lib.replay of lib.ringsCut) and one is lifted off; a wrong pick then shows its own cut: the
  // two rings left still wind round each other (their crossings ringed). Each ring keeps its tone throughout.
  var RING_CLS = ['', 'ex-knots-rope--b', 'ex-knots-rope--c'];
  function replayCut(item, k) {
    var key = item.seed + '|cut' + k + '|' + item.over.map(function (b) { return b ? 1 : 0; }).join('');
    if (!st.replays[key]) {
      var cut = lib.ringsCut(item, k), R = cut ? lib.replay(cut.curves, cut.over, { split: true }) : null;
      st.replays[key] = { cut: cut, R: R || { steps: [], polys: [], end: { list: [], D: { live: 0 } }, broken: 'no replay', reached: false } };
    }
    return st.replays[key];
  }
  function ghost(pts) {
    st.ropeG.insertBefore(el('path', { d: bezierPath({ pts: pts, closed: true }), class: 'ex-knots-cutring' }), st.ropeG.firstChild);
  }
  function ringsSteps(item, response) {
    var curves = curvesOf(item), out = [], k = item.key, C = replayCut(item, k), cut = C.cut, R = C.R;
    var cls = cut ? cut.keep.map(function (i) { return RING_CLS[i]; }) : null, names = cut ? cut.keep.map(function (i) { return LETTERS[i]; }) : ['', ''];
    function keyTag(on) { st.tags.forEach(function (t, i) { t.g.classList.toggle('is-key', on && i === k); }); }
    out.push({
      ms: 1800, caption: cap('ringsCut', { r: LETTERS[k] }),
      enter: function () { st.polyCls = null; st.cutShown = false; still(curves, item.over, [], true); keyTag(true); },
      update: function (q) { if (q >= 0.5 && cut && !st.cutShown) { st.cutShown = true; still(cut.curves, cut.over, [], false, cls); ghost(item.loops[k]); } },
      exit: function () { st.cutShown = false; },
    });
    if (cut) out = out.concat(moveSteps(R).map(function (s0) {
      var e0 = s0.enter;
      s0.enter = function () { st.polyCls = cls; e0(); };
      return s0;
    }));
    out.push({
      ms: 2200, caption: R.reached ? cap('ringsApart', { a: names[0], b: names[1] }) : cap('brokenRings'),
      enter: function () { st.polyCls = cls; frame(R.polys, []); },
      update: R.reached && R.polys.length === 2 ? function (q) { st.polyCls = cls; liftFrame(R.polys, q); } : null,
    });
    if (Number.isInteger(response) && response !== k && response >= 0 && response < 3) {
      var cut2 = lib.ringsCut(item, response), d2 = cut2 ? lib.diagramOf(cut2.curves, cut2.over) : null;
      var cls2 = cut2 ? cut2.keep.map(function (i) { return RING_CLS[i]; }) : null, n2 = cut2 ? cut2.keep.map(function (i) { return LETTERS[i]; }) : ['', ''];
      if (d2 && typeof d2 !== 'string') {
        var lk2 = Math.abs(lib.linking(d2.D));
        out.push({
          ms: 2600, caption: cap(lk2 ? 'ringsHold' : 'ringsHoldZero', { r: LETTERS[response], a: n2[0], b: n2[1], lk: times(lk2) }),
          enter: function () { st.polyCls = null; still(cut2.curves, cut2.over, d2.X.map(function (x) { return [x.x, x.y]; }), false, cls2); ghost(item.loops[response]); },
        });
      }
    }
    return out;
  }

  function showSteps(item, response) {
    if (item.variant === 'rings') return ringsSteps(item, response);
    if (item.variant === 'mirror') return mirrorSteps(item, response);
    var curves = curvesOf(item), out = [];
    if (item.variant === 'pull' || item.variant === 'link' || item.variant === 'ring') {
      // v1.3 ring: as link (the replay stops once no crossing joins the rope and the ring; the ring is lifted off)
      var apart = !item.key, ringV = item.variant === 'ring', link = item.variant === 'link' || ringV, R = replayOf(item, item.over, link && apart);
      var lkEnd = link && !apart ? lib.linking(R.end.D) : 0;
      out.push({ ms: 900, caption: '', enter: function () { still(curves, item.over); } });
      out = out.concat(moveSteps(R));
      out.push({
        ms: 2200,
        caption: apart ? (R.reached ? cap(ringV ? 'ringFree' : link ? 'apart' : 'none') : cap(ringV ? 'brokenRing' : link ? 'brokenLoops' : 'brokenRope'))
          : link ? (lkEnd ? cap(ringV ? 'ringCaught' : 'linked', { lk: times(Math.abs(lkEnd)) }) : cap(ringV ? 'ringCaughtZero' : 'linkedZero'))
            : cap(alternatingCore(R) ? 'knot' : 'knotCore'),
        enter: function () { frame(R.polys, apart ? [] : endRings(R, link)); },
        update: link && apart && R.reached && R.polys.length === 2 ? function (k) { liftFrame(R.polys, k); } : null,
      });
      return out;
    }
    // untie / tie: switch the key crossing, then let the rope go
    var c = item.tags[item.key], o2 = item.over.slice(), dg = lib.diagramOf(curves, item.over), X = dg.X[c];
    o2[c] = !o2[c];
    var R2 = replayOf(item, o2, false), untie = item.variant === 'untie', shown = false;
    // v1.2 (W3-exfix, desktop fresh run d1: a dashed ring was hard to match to its letter): the ring on the key
    // crossing takes the key tag's look (solid green), and the tag shows it too, also before the answer (Watch)
    function keyTag(on) { st.tags.forEach(function (t, i) { if (i === item.key) t.g.classList.toggle('is-key', on); }); }
    out.push({
      ms: 1600, caption: cap('switchKey', { tag: LETTERS[item.key] }),
      enter: function () { shown = false; still(curves, item.over, [[X.x, X.y, 'is-key']], true); keyTag(true); },
      update: function (k) { if (k >= 0.55 && !shown) { shown = true; still(curves, o2, [[X.x, X.y, 'is-key']], true); } },
    });
    out = out.concat(moveSteps(R2));
    out.push({
      ms: 2200,
      caption: untie ? (R2.reached ? cap('unties', { tag: LETTERS[item.key] }) : cap('brokenRope')) : cap('ties', { tag: LETTERS[item.key] }),
      enter: function () { frame(R2.polys, untie ? [] : endRings(R2)); },
    });
    if (Number.isInteger(response) && response !== item.key && response >= 0 && response < 4) {
      var c2 = item.tags[response], o3 = item.over.slice(), X2 = dg.X[c2];
      o3[c2] = !o3[c2];
      out.push({
        ms: 2400, caption: cap('stays', { tag: LETTERS[response], what: untie ? 'still holds a knot' : 'still falls open' }),
        enter: function () { still(curves, o3, [[X2.x, X2.y, 'is-chosen']], true); },
      });
    }
    return out;
  }

  // Minimal step runner for players without ctx.play (no controls; honours fast).
  function runSteps(list, ctx, opts) {
    var scale = ctx && ctx.fast ? 0.02 : 1;
    return new Promise(function (resolve) {
      var i = -1, start = 0, go = true;
      function begin(now) {
        i++;
        if (i >= list.length) { resolve(); return false; }
        start = now;
        var s = list[i];
        if (s.caption && opts && opts.caption) opts.caption(s.caption);
        if (s.enter) s.enter();
        return true;
      }
      timing.loop(function (dt, now) {
        if (go) { go = false; if (!begin(now)) return false; }
        var s = list[i], k = U.clamp((now - start) / Math.max(1, s.ms * scale), 0, 1);
        if (s.update) s.update(k);
        if (k >= 1) { if (s.exit) s.exit(); if (!begin(now)) return false; }
        return true;
      });
    });
  }
  function play(list, ctx, opts) {
    var o = opts || {};
    if (!o.caption) o.caption = function (text) { if (st) st.caption.textContent = text; };
    if (ctx && typeof ctx.play === 'function') return ctx.play(list, o);
    return runSteps(list, ctx, o);
  }

  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    setLabel('', false);
    return play(showSteps(item, response), ctx, { name: 'show-me' });
  }

  // The plate's label and the copy's dashed plate (demo only).
  function setLabel(text, copy) {
    if (!st) return;
    st.label.textContent = text || '';
    st.label.hidden = !text;
    st.stage.classList.toggle('is-copy', !!copy);
  }
  // One letter tag (A) at crossing c, for the demo: drawn like an item's tags, never answers.
  function markTag(dg, c) {
    clearG(st.tagG);
    drawTags(st.tagG, { tags: [c] }, dg).forEach(function (t) { t.g.setAttribute('data-demo', '1'); });
    st.tagG.style.display = '';
  }

  // Tutorial (R2 §7.5; RV-play-nav-knots): the gap; for a knot, the minimal pair as a labelled copy
  // on a dashed plate ("Copy · crossing A switched": it falls open), a clear step back to "Your
  // rope" with every crossing as drawn, the marked-crossing question put in words (switching A is
  // what "which crossing unties it" items ask for), the three moves, then the item's own solution.
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    if (item.variant === 'mirror') {
      // v1.3 mirror: the knot, what a mirror image is (the knot flipped left to right: no turn undoes it), the solution
      var mf = { turn: item.ref.turn, bend: item.ref.bend, flip: 1 - item.ref.flip };
      var intro = [
        { ms: 3000, caption: cap('mirrorIntro'), enter: function () { setLabel('', false); drawStill(item); } },
        { ms: 2600, caption: cap('mirrorWhat'), enter: function () { picFrame(lib.mirrorPoly(item.q, item.ref)); },
          update: function (k) { var e = ease(Math.max(0, Math.min(1, (k - 0.25) / 0.6))); picFrame(e < 0.5 ? lib.mirrorPoly(item.q, item.ref) : lib.mirrorPoly(item.q, mf), Math.abs(1 - 2 * e)); },
          exit: function () { picFrame(lib.mirrorPoly(item.q, mf)); } },
      ];
      return play(intro.concat(mirrorSteps(item, null)), ctx, { name: 'demo', caption: caption || null })
        .then(function () { if (st && st.item === item) { setLabel('', false); drawStill(item); } });
    }
    var curves = curvesOf(item), dg = lib.diagramOf(curves, item.over), steps = [], X0 = dg.X[0], pair = null;
    if (item.variant === 'pull' && item.key) {
      for (var c = 0; c < dg.X.length && !pair; c++) {
        var o2 = item.over.slice();
        o2[c] = !o2[c];
        var cl = lib.classify(lib.switched(dg.D, c));
        if (cl.knot) continue;
        var R = replayOf(item, o2, false);
        if (R.reached) pair = { c: c, over: o2, R: R, X: dg.X[c] };
      }
    }
    var yours = pair ? cap('labelYours') : '';
    steps.push({ ms: 2200, caption: cap('gap'), enter: function () { setLabel(yours, false); drawStill(item); ring(st.markG, X0.x, X0.y); } });
    if (pair) {
      steps.push({ ms: 2800, caption: cap('pair'), enter: function () { setLabel(cap('labelCopy'), true); still(curves, pair.over, [[pair.X.x, pair.X.y]]); markTag(dg, pair.c); } });
      steps = steps.concat(moveSteps(pair.R));
      steps.push({ ms: 2200, caption: cap('copyNone'), enter: function () { setLabel(cap('labelCopy'), true); frame(pair.R.polys, []); } });
      var copyClip = clipOf(item, 'copy');
      if (copyClip && copyClip.crossing === pair.c) steps.push(clipStep(copyClip, 3200, cap('pullCopy'), cap('labelCopy'), true));
      steps.push({ ms: 2400, caption: cap('backToRope'), enter: function () { setLabel(yours, false); drawStill(item); ring(st.markG, pair.X.x, pair.X.y); markTag(dg, pair.c); } });
      steps.push({ ms: 3000, caption: cap('marks'), enter: function () { setLabel(yours, false); drawStill(item); ring(st.markG, pair.X.x, pair.X.y); markTag(dg, pair.c); } });
    }
    if (item.variant === 'untie' || item.variant === 'tie') steps.push({ ms: 2000, caption: cap('tagsIntro'), enter: function () { drawStill(item); } });
    if (item.variant === 'link') steps.push({ ms: 2000, caption: cap('loopsIntro'), enter: function () { drawStill(item); } });
    if (item.variant === 'ring') steps.push({ ms: 2400, caption: cap('ringIntro'), enter: function () { drawStill(item); } });
    if (item.variant === 'rings') steps.push({ ms: 2600, caption: cap('ringsIntro'), enter: function () { drawStill(item); } });
    steps.push({ ms: 2600, caption: cap('moves'), enter: function () { setLabel(yours, false); drawStill(item); } });
    // then the item's own solution; for the Watch's rope, last, the rope pulled tight in 3D (v1.3); then the item as
    // it was, to answer
    var tail = showSteps(item, null), knotClip = pair ? clipOf(item, 'knot') : null;
    if (knotClip) tail.push(clipStep(knotClip, 3400, cap('pullKnot'), yours, false));
    return play(steps.concat(tail), ctx, { name: 'demo', caption: caption || null })
      .then(function () { if (st && st.item === item) { setLabel('', false); drawStill(item); } });
  }

  function unmount() {
    if (!st) return;
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('knots', {
    layout: 'stem+options',
    css: true,
    mount: mount,
    present: present,
    drawOption: drawOption,
    optionLabel: optionLabel,
    gridCols: gridCols,
    reveal: reveal,
    showMe: showMe,
    demo: demo,
    unmount: unmount,
    // for tests: the steps show me would play (from the validator's own simplifier)
    steps: function (item, response) { return st ? showSteps(item, response) : []; },
    // v1.3: the default rope look ('diagram' or 'tube') where ctx.settings.ropeLook is not set (dev harness, tests)
    setLook: function (name) { defaultLook = name === 'tube' ? 'tube' : 'diagram'; if (st && st.item) drawStill(st.item); return defaultLook; },
  });
})(window.PX);
