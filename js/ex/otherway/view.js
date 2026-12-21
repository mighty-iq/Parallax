/* PR-6 Other Way Round: view (DOM and SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md).
   layout 'stem+options': the stem holds the strand's question line and its picture; the grid holds four drawings
   (turn, fold back, cut back, net back) or four short labels (view from, where am I). Everything is drawn from the
   item with def.lib (no WebGL): isometric cube pictures from lib.iso, sheets, plans, solids with their cut, nets,
   a map with its arrow circle. The item's time limit runs as a calm bar under the stem; the Check gives no
   feedback (reveal is a development aid).
   v1.3 part 2: a show-me of its own (PLAN-v1.3, 4 Dec) for practice, when a player has practised this check task from
   the Library (the Check never shows feedback, so it never runs there): strand by strand it marks the parts that decide
   the answer (turn: the axis and the arrow; fold back: the sheet's holes, then the answer's creases and punch; cut back:
   the face and the answer's cut, with their sides in cube units; net back: the faces round the first picture's corner
   on the answer's net; view from: the flat drawing and the answer's side, with the column heights; where am I: the
   lines from the answer's spot to the landmarks and the way it faces), says why a wrong pick fails (from the item's own
   record of each foil: the mirror image, another axis, a crease moved, …) and ends on the answer. Every step sets its
   whole state, so Replay and Step work from anywhere; the marks go when it ends. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, h = PX.ui.h, SV = PX.core.svg;
  var def = PX.ex.get('otherway'), lib = def.lib;
  var st = null;

  var PROMPT = {
    turn: 'Turn the figure the way the arrow shows. Which picture shows it afterwards?',
    foldback: 'This sheet was folded, punched once and opened. Which plan made it?',
    cutback: 'This is a cut face, seen straight on. Which solid, cut along its shaded plane, gives it?',
    netback: 'Both pictures show one cube: the second, turned over, shows its other three faces. Which net folds into it?',
    viewfrom: 'The flat drawing shows the cubes from one side. Which side?',
    whereami: 'The circle shows what you see around you: ahead is up. Where on the map are you standing?',
  };
  var SIDE = { front: 'Front', right: 'Right', back: 'Back', left: 'Left' };
  var SPOT = ['A', 'B', 'C', 'D'];
  var MARK = ['1', '2', '3', '4', '5', '6', '7'];

  /* ---------- small SVG helpers ---------- */

  function fitSvg(pts, pad, cls) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    var w = x1 - x0 + 2 * pad, hh = y1 - y0 + 2 * pad;
    var s = SV.el('svg', { viewBox: [x0 - pad, y0 - pad, w, hh].join(' '), class: cls || null, 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    s.__w = w; s.__h = hh;
    return s;
  }
  function poly(pts, cls, extra) { return SV.path(pts, true, Object.assign({ class: cls }, extra || {})); }
  function line(a, b, cls) { return SV.el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }); }

  /* ---------- cube pictures ---------- */

  function cubes(cells, extra) {
    var pic = lib.iso(cells), pts = [];
    pic.faces.forEach(function (f) { pts = pts.concat(f.pts); });
    if (extra && extra.pts) pts = pts.concat(extra.pts);
    var s = fitSvg(pts, 0.25, 'ow-cubes');
    pic.faces.forEach(function (f) { s.appendChild(poly(f.pts, 'ow-face ow-' + f.kind)); });
    return s;
  }
  // the turn's axis and arrow: a line through the figure along the axis, and an arc around it near its far end
  function turnStem(item) {
    var cells = item.fig, c = [0, 0, 0], ext = [0, 0, 0];
    cells.forEach(function (p) { for (var i = 0; i < 3; i++) { c[i] += (p[i] + 0.5) / cells.length; ext[i] = Math.max(ext[i], p[i] + 1); } });
    var a = item.axis, e = [0, 0, 0]; e[a] = 1;
    var e1 = [0, 0, 0], e2 = [0, 0, 0];
    e1[(a + 1) % 3] = 1; e2[(a + 2) % 3] = 1; // +90° about the axis carries e1 onto e2
    var reach = ext[a] / 2 + 1.1, tip = [c[0] + e[0] * reach, c[1] + e[1] * reach, c[2] + e[2] * reach];
    var tail = [c[0] - e[0] * reach, c[1] - e[1] * reach, c[2] - e[2] * reach];
    var R = 0.75, arc = [], dir = item.q === 3 ? -1 : 1, span = item.q === 2 ? Math.PI * 1.5 : Math.PI * 1.35;
    for (var k = 0; k <= 24; k++) {
      var t = dir * (0.15 + span * k / 24), p = [0, 0, 0];
      for (var i = 0; i < 3; i++) p[i] = tip[i] - e[i] * 0.35 + R * (Math.cos(t) * e1[i] + Math.sin(t) * e2[i]);
      arc.push(lib.isoPt(p));
    }
    var A = lib.isoPt(tail), B = lib.isoPt(tip);
    // the angle beside the arc, clear of it: right of its rightmost point, level with its top; its box is in the frame
    // (fresh-player run: "90°" was cut to "9")
    var ax = Math.max.apply(null, arc.map(function (p) { return p[0]; })), ay = Math.min.apply(null, arc.map(function (p) { return p[1]; }));
    var lx = ax + 0.75, ly = ay + 0.15;
    var s = cubes(cells, { pts: arc.concat([A, B, [lx - 0.8, ly - 0.4], [lx + 0.8, ly + 0.4]]) });
    s.appendChild(line(A, B, 'ow-axis'));
    s.appendChild(SV.path(arc, false, { class: 'ow-arc' }));
    var n = arc.length, p1 = arc[n - 1], p0 = arc[n - 3], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / L, uy = dy / L, hs = 0.28;
    s.appendChild(poly([[p1[0] + ux * hs, p1[1] + uy * hs], [p1[0] - uy * hs * 0.8, p1[1] + ux * hs * 0.8], [p1[0] + uy * hs * 0.8, p1[1] - ux * hs * 0.8]], 'ow-arrowhead'));
    s.appendChild(SV.text(lx, ly, item.q === 2 ? '180°' : '90°', { class: 'ow-angle' }));
    return s;
  }

  /* ---------- fold back ---------- */

  function sheet(item) {
    var n = item.n, s = fitSvg([[0, 0], [n, n]], 0.2, 'ow-sheet');
    s.appendChild(poly([[0, 0], [n, 0], [n, n], [0, n]], 'ow-paper'));
    for (var i = 1; i < n; i++) { s.appendChild(line([i, 0], [i, n], 'ow-grid')); s.appendChild(line([0, i], [n, i], 'ow-grid')); }
    item.holes.forEach(function (p) { s.appendChild(SV.el('circle', { cx: p[0] + 0.5, cy: p[1] + 0.5, r: 0.28, class: 'ow-hole' })); });
    return s;
  }
  function plan(pl, n) {
    var Rs = lib.rects(pl.folds), s = fitSvg([[0, 0], [n, n]], 0.6, 'ow-plan');
    s.appendChild(poly([[0, 0], [n, 0], [n, n], [0, n]], 'ow-outline'));
    var last = Rs[Rs.length - 1];
    s.appendChild(poly([[last[0], last[1]], [last[2], last[1]], [last[2], last[3]], [last[0], last[3]]], 'ow-folded'));
    pl.folds.forEach(function (f, i) {
      // the crease across the paper as it then was, numbered at one end; a straight arrow from the flap's side across
      // it shows which part folds over (move −1: the part before the line, +1: the part after it)
      var R = Rs[i], a, b, mid, d = f.move < 0 ? 1 : -1, from, to, off = (i - (pl.folds.length - 1) / 2) * 0.55;
      if (f.k === 'v') { a = [f.c, R[1]]; b = [f.c, R[3]]; mid = (R[1] + R[3]) / 2 + off; from = [f.c - d * 0.95, mid]; to = [f.c + d * 0.55, mid]; }
      else { a = [R[0], f.c]; b = [R[2], f.c]; mid = (R[0] + R[2]) / 2 + off; from = [mid, f.c - d * 0.95]; to = [mid, f.c + d * 0.55]; }
      s.appendChild(line(a, b, 'ow-crease'));
      s.appendChild(line(from, to, 'ow-flap'));
      var ux = (to[0] - from[0]) / 1.5, uy = (to[1] - from[1]) / 1.5;
      s.appendChild(poly([[to[0] + ux * 0.3, to[1] + uy * 0.3], [to[0] - uy * 0.22, to[1] + ux * 0.22], [to[0] + uy * 0.22, to[1] - ux * 0.22]], 'ow-arrowhead'));
      // the fold's place in the order: one tick for the first fold, two for the second, three for the third (ticks, not
      // dots, so they never look like the punch)
      for (var j = 0; j <= i; j++) {
        var off2 = (j - i / 2) * 0.3;
        if (f.k === 'v') s.appendChild(line([f.c + off2, R[1] - 0.55], [f.c + off2, R[1] - 0.12], 'ow-steptick'));
        else s.appendChild(line([R[0] - 0.55, f.c + off2], [R[0] - 0.12, f.c + off2], 'ow-steptick'));
      }
    });
    s.appendChild(SV.el('circle', { cx: pl.punch[0] + 0.5, cy: pl.punch[1] + 0.5, r: 0.3, class: 'ow-punch' }));
    return s;
  }

  /* ---------- cut back ---------- */

  var UNIT = 38; // px per unit, so the face and the solids share one scale
  function face(item) {
    var s = fitSvg(item.face, 0.3, 'ow-face2d');
    s.appendChild(poly(item.face, 'ow-cut'));
    s.style.width = Math.round(s.__w * UNIT) + 'px';
    return s;
  }
  function solidPic(o) {
    var S = lib.solid(o.kind, o.d), sec = lib.section(S, o.plane), V = S.V.map(lib.isoPt), pts = V.slice();
    var s = fitSvg(pts, 0.25, 'ow-solid');
    S.E.forEach(function (e) { s.appendChild(line(V[e[0]], V[e[1]], 'ow-edge')); });
    if (sec) s.appendChild(poly(sec.map(lib.isoPt), 'ow-cut'));
    s.style.maxWidth = Math.round(s.__w * UNIT) + 'px';
    return s;
  }

  /* ---------- net back ---------- */

  function net(cells, labels) {
    var s = fitSvg(cells.reduce(function (a, c) { return a.concat([[c[0], c[1]], [c[0] + 1, c[1] + 1]]); }, []), 0.08, 'ow-net');
    cells.forEach(function (c, i) {
      var k = lib.LABELS.indexOf(labels[i]);
      s.appendChild(poly([[c[0], c[1]], [c[0] + 1, c[1]], [c[0] + 1, c[1] + 1], [c[0], c[1] + 1]], 'ow-sq ow-c' + k, { 'data-lab': labels[i] }));
      s.appendChild(SV.text(c[0] + 0.5, c[1] + 0.52, labels[i], { class: 'ow-lab' }));
    });
    return s;
  }
  function cubePic(view) { // [top, left-front, right-front]
    var pic = lib.iso([[0, 0, 0]]), s = fitSvg([].concat.apply([], pic.faces.map(function (f) { return f.pts; })), 0.12, 'ow-cubepic');
    var by = { top: view[0], left: view[1], right: view[2] };
    pic.faces.forEach(function (f) {
      var lab = by[f.kind], k = lib.LABELS.indexOf(lab), c = [0, 0];
      f.pts.forEach(function (p) { c[0] += p[0] / 4; c[1] += p[1] / 4; });
      s.appendChild(poly(f.pts, 'ow-face ow-' + f.kind + ' ow-c' + k));
      s.appendChild(SV.text(c[0], c[1], lab, { class: 'ow-lab ow-lab-' + f.kind }));
    });
    return s;
  }

  /* ---------- view from ---------- */

  function structure(item) {
    // name the two sides the picture shows (front: the lower left faces; right: the lower right faces), set off from
    // the cubes and inside the frame (fresh-player run: "Right" ran over the drawing)
    var cells = lib.cellsOfHeights(item.h), G = item.h.length;
    var f = lib.isoPt([G / 2, G + 1.3, 0]), r = lib.isoPt([G + 1.3, G / 2, 0]);
    var s = cubes(cells, { pts: [lib.isoPt([0, G + 0.9, 0]), lib.isoPt([G + 0.9, 0, 0]), [f[0] - 1.1, f[1] - 0.45], [f[0] + 1.1, f[1] + 0.45], [r[0] - 1.1, r[1] - 0.45], [r[0] + 1.1, r[1] + 0.45]] });
    s.appendChild(SV.text(f[0], f[1], 'Front', { class: 'ow-side' }));
    s.appendChild(SV.text(r[0], r[1], 'Right', { class: 'ow-side' }));
    return s;
  }
  function flatView(view) {
    var G = view.length, H = Math.max.apply(null, view), s = fitSvg([[0, 0], [G, H]], 0.15, 'ow-flat');
    view.forEach(function (hgt, x) {
      for (var z = 0; z < hgt; z++) s.appendChild(poly([[x, H - z - 1], [x + 1, H - z - 1], [x + 1, H - z], [x, H - z]], 'ow-sqflat'));
    });
    s.appendChild(line([-0.1, H], [G + 0.1, H], 'ow-ground'));
    return s;
  }
  function sideIcon(side) { // the footprint seen from above, an arrow coming in from that side
    var s = SV.el('svg', { viewBox: '-1.6 -1.6 3.2 3.2', class: 'ow-sideicon', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(poly([[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]], 'ow-foot'));
    var A = { front: [[0, 1.5], [0, 0.95]], right: [[1.5, 0], [0.95, 0]], back: [[0, -1.5], [0, -0.95]], left: [[-1.5, 0], [-0.95, 0]] }[side];
    s.appendChild(line(A[0], A[1], 'ow-sidearrow'));
    var dx = A[1][0] - A[0][0], dy = A[1][1] - A[0][1], L = Math.sqrt(dx * dx + dy * dy), ux = dx / L, uy = dy / L, t = A[1];
    s.appendChild(poly([[t[0] + ux * 0.25, t[1] + uy * 0.25], [t[0] - uy * 0.22, t[1] + ux * 0.22], [t[0] + uy * 0.22, t[1] - ux * 0.22]], 'ow-arrowhead'));
    return s;
  }

  /* ---------- where am I ---------- */

  var SHAPES = ['circle', 'square', 'triangle', 'diamond', 'hexagon', 'cross', 'star'];
  function markShape(s, i, x, y, r, fsz) {
    var k = SHAPES[i % SHAPES.length], pts = [];
    function ngon(n, rot, rr) { var out = []; for (var j = 0; j < n; j++) { var a = rot + j * 2 * Math.PI / n; out.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); } return out; }
    if (k === 'circle') s.appendChild(SV.el('circle', { cx: x, cy: y, r: r * 1.1, class: 'ow-mark' }));
    else if (k === 'square') s.appendChild(poly(ngon(4, Math.PI / 4, r * 1.25), 'ow-mark'));
    else if (k === 'triangle') s.appendChild(poly(ngon(3, -Math.PI / 2, r * 1.3), 'ow-mark'));
    else if (k === 'diamond') s.appendChild(poly(ngon(4, 0, r * 1.3), 'ow-mark'));
    else if (k === 'hexagon') s.appendChild(poly(ngon(6, 0, r * 1.15), 'ow-mark'));
    else if (k === 'cross') { pts = [[-1, -0.35], [-0.35, -0.35], [-0.35, -1], [0.35, -1], [0.35, -0.35], [1, -0.35], [1, 0.35], [0.35, 0.35], [0.35, 1], [-0.35, 1], [-0.35, 0.35], [-1, 0.35]]; s.appendChild(poly(pts.map(function (p) { return [x + p[0] * r * 1.15, y + p[1] * r * 1.15]; }), 'ow-mark')); }
    else { for (var j = 0; j < 10; j++) { var a = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? r * 0.55 : r * 1.3; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); } s.appendChild(poly(pts, 'ow-mark')); }
    // a triangle's label sits a little low, where the triangle is wide (round 3: the 3 crossed its outline)
    s.appendChild(SV.text(x, y + r * (k === 'triangle' ? 0.2 : 0.08), MARK[i], { class: 'ow-marklab', 'font-size': fsz || r * 1.3 }));
  }
  // The map: landmarks and spots at full size (the generator keeps every spot 16 units from every landmark, so a
  // 7.3-unit landmark and a 5.6-unit spot keep a gap); the N stands above the map's frame, never among its marks
  // (round 3 of the first session's fresh-player run: the 3, circle C and the N crowded the top left corner).
  // A phone held sideways has the height of the map for its words (css/ex/otherway.css draws them larger there): the
  // N goes beside the map with an arrow up, and the shapes grow with the words (still clear of each other).
  function shortScreen() { try { return !!(window.matchMedia && window.matchMedia('(max-height: 480px)').matches); } catch (e) { return false; } }
  function map(item) {
    var short = shortScreen(), r = short ? 6.4 : 5.6, rs = short ? 5.8 : 5.6;
    var s = SV.el('svg', { viewBox: short ? '-13 0 113 100' : '0 -12 100 112', class: 'ow-map', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(poly([[0, 0], [100, 0], [100, 100], [0, 100]], 'ow-ground2'));
    if (short) {
      s.appendChild(SV.text(-6.5, 6, 'N', { class: 'ow-north' }));
      s.appendChild(line([-6.5, 24], [-6.5, 14.5], 'ow-northarrow'));
      s.appendChild(poly([[-6.5, 11.5], [-8.6, 15.5], [-4.4, 15.5]], 'ow-northhead'));
    } else s.appendChild(SV.text(50, -5.5, 'N', { class: 'ow-north' }));
    item.marks.forEach(function (m, i) { markShape(s, i, m[0], m[1], r, 7.6); });
    item.options.forEach(function (p, i) {
      s.appendChild(SV.el('circle', { cx: p[0], cy: p[1], r: rs, class: 'ow-spot', 'data-spot': i }));
      s.appendChild(SV.text(p[0], p[1] + 0.4, SPOT[i], { class: 'ow-spotlab' }));
    });
    return s;
  }
  function circle(item) {
    var s = SV.el('svg', { viewBox: '-52 -64 104 116', class: 'ow-circle', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(SV.el('circle', { cx: 0, cy: 0, r: 36, class: 'ow-ring' }));
    s.appendChild(poly([[0, -46], [-6, -37], [6, -37]], 'ow-ahead'));
    s.appendChild(SV.text(0, -55, 'ahead', { class: 'ow-aheadlab' }));
    s.appendChild(SV.el('circle', { cx: 0, cy: 0, r: 3, class: 'ow-you' }));
    item.shown.forEach(function (mi, j) {
      var a = (item.rel[j] - 90) * Math.PI / 180, x = 36 * Math.cos(a), y = 36 * Math.sin(a);
      s.appendChild(line([0, 0], [x * 0.7, y * 0.7], 'ow-ray'));
      markShape(s, mi, x, y, 9.5, 13);
    });
    return s;
  }

  // The first item of a kind in the Check carries the kind's one line (item.hint, set by js/ui/measure.js): shown under
  // the question, marked as new, so the task runs without a card between items.
  function kindHint(el, item) {
    var t = item && typeof item.hint === 'string' ? item.hint : '';
    PX.ui.clear(el);
    if (t) { el.appendChild(h('b', 'New kind. ')); el.appendChild(document.createTextNode(t)); }
    el.hidden = !t;
    if (st && st.root) st.root.classList.toggle('has-kindhint', !!t); // the picture gives up the line's height
  }

  /* ---------- the countdown bar ---------- */

  function timerStart(item) {
    var ms = def.timeLimit(item.params);
    st.timer.hidden = !ms;
    st.timer.classList.remove('is-running', 'is-stopped');
    if (!ms) return;
    st.timerFill.style.animationDuration = ms + 'ms';
    void st.timerFill.offsetWidth;
    st.timer.classList.add('is-running');
  }
  function timerStop() { if (st) st.timer.classList.add('is-stopped'); }

  /* ---------- view functions ---------- */

  function describe(item) {
    var ms = def.timeLimit(item.params);
    return PROMPT[item.strand] + ' Choose one of four (keys 1 to 4)' + (ms ? '; up to ' + Math.round(ms / 1000) + ' seconds.' : '.');
  }

  function mount(ctx) {
    var prompt = h('p.ow-prompt'), hint = h('p.ex-kindhint', { hidden: true }), pic = h('div.ow-pic');
    var verdict = h('div.ex-verdict.ow-verdict', { hidden: true, role: 'status' });
    var stage = h('div.ex-stage.ow-stage', prompt, hint, pic, verdict);
    var timer = h('div.pr-timer', { 'aria-hidden': 'true', hidden: true }, h('div.pr-timer-fill'));
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), desc = h('p.px-sr');
    var root = h('div.ex-otherway-stem', stage, timer, caption, desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, prompt: prompt, hint: hint, pic: pic, verdict: verdict, timer: timer, timerFill: timer.firstChild,
      caption: caption, desc: desc, item: null, opts: [] };
  }

  function present(item, ctx) {
    if (!st) mount(ctx);
    if (st.item !== item) { st.item = item; st.opts = []; }
    PX.ui.clear(st.pic);
    st.root.setAttribute('data-strand', item.strand);
    st.prompt.textContent = PROMPT[item.strand];
    kindHint(st.hint, item);
    var k = item.strand;
    if (k === 'turn') st.pic.appendChild(turnStem(item));
    else if (k === 'foldback') st.pic.appendChild(sheet(item));
    else if (k === 'cutback') st.pic.appendChild(face(item));
    else if (k === 'netback') { st.pic.appendChild(cubePic(item.views[0])); st.pic.appendChild(cubePic(item.views[1])); }
    else if (k === 'viewfrom') { st.pic.appendChild(structure(item)); st.pic.appendChild(flatView(item.view)); }
    else { st.pic.appendChild(map(item)); st.pic.appendChild(circle(item)); }
    st.root.classList.remove('is-revealed');
    st.verdict.hidden = true;
    st.verdict.textContent = '';
    st.caption.textContent = '';
    st.desc.textContent = describe(item);
    timerStart(item);
    return timing.nextPaint();
  }

  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    if (st.item !== item) { st.item = item; st.opts = []; }
    var o = item.options[i], k = item.strand, box;
    if (k === 'turn') box = h('span.ex-answer.ow-answer', cubes(o));
    else if (k === 'foldback') box = h('span.ex-answer.ow-answer', plan(o, item.n));
    else if (k === 'cutback') box = h('span.ex-answer.ow-answer', solidPic(o));
    else if (k === 'netback') box = h('span.ex-answer.ow-answer.ow-netbox', net(item.cells, o));
    else if (k === 'viewfrom') box = h('span.ex-answer.ow-answer.ow-text', sideIcon(o), h('span.ex-answer-text', SIDE[o]));
    else box = h('span.ex-answer.ow-answer.ow-text', h('span.ex-answer-text.ow-spotname', SPOT[i]));
    el.appendChild(box);
    st.opts[i] = box;
  }
  function optionLabel(item, i) {
    var k = item.strand;
    if (k === 'viewfrom') return SIDE[item.options[i]];
    if (k === 'whereami') return 'Spot ' + SPOT[i];
    return 'Option ' + (i + 1);
  }
  // the four spots' letters fit one row; the four sides with their plans take two rows of two (round 3: one row of
  // four squeezed Front, Right, Back and Left against their borders)
  function gridCols(item) { return item && item.strand === 'whereami' ? 4 : 2; }

  function focusOption(i) {
    st.opts.forEach(function (o, j) { var cell = o && o.closest ? o.closest('.px-choice') : null; if (cell) cell.classList.toggle('ex-focus', j === i); });
  }

  // development aid only: the Spatial Check shows nothing after an answer
  function reveal(item, response, result, ctx) {
    if (!st) return Promise.resolve();
    timerStop();
    st.root.classList.add('is-revealed');
    st.verdict.textContent = (result && result.correct ? '✓ ' : '→ ') + 'The answer is ' + optionLabel(item, item.key).toLowerCase() + '.';
    st.verdict.hidden = false;
    focusOption(item.key);
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  // The worked example (learn.demo, one per strand): what the question asks, then the answer and why.
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    timerStop();
    var L = PX.ex.learn('otherway') || {}, ex = (L.explain || {})[item.strand] || [];
    var steps = [{ ms: 2400, text: PROMPT[item.strand], at: -1 }].concat(ex.map(function (t, j) { return { ms: 2800, text: t, at: j === ex.length - 1 ? item.key : -1 }; }));
    steps.push({ ms: 2200, text: 'So the answer is ' + optionLabel(item, item.key).toLowerCase() + '.', at: item.key });
    var list = steps.map(function (s) {
      return { ms: s.ms, caption: s.text, enter: function () { focusOption(s.at); } };
    });
    var o = { name: 'demo', caption: caption || function (t) { if (st) st.caption.textContent = t; } };
    var run = ctx && typeof ctx.play === 'function' ? ctx.play(list, o) : new Promise(function (resolve) {
      var i = 0;
      (function nextStep() {
        if (i >= list.length) { resolve(); return; }
        var s = list[i++];
        if (o.caption) o.caption(s.caption);
        s.enter();
        timing.wait(ctx && ctx.fast ? 0 : s.ms).then(nextStep);
      })();
    });
    return run.then(function () { if (st && st.item === item) focusOption(-1); });
  }

  /* ---------- show me (v1.3 part 2): the parts that decide the answer ---------- */

  // Why a wrong pick fails, from the foil's own record (item.why); a '+' adds "and a crease moved" (fold back).
  var WHY = {
    turn: { 'other-direction': 'it is turned the other way round the line', 'other-axis': 'it is turned about another line', 'other-size': 'it is turned by another amount', mirror: 'it is the mirror image of the answer: no turn gives that' },
    foldback: { 'punch-mirrored': 'its punch sits on the other side of the folded paper', 'crease-moved': 'one of its creases sits a square off', 'flap-reversed': 'one of its flaps folds over the other way', 'other-crease': 'one of its folds runs the other way across', 'order-changed': 'its folds come in another order', 'other-plan': 'its folds and punch give other holes' },
    cutback: { 'other-plane': 'it cuts the same solid along another plane: the same number of sides, other proportions', 'other-solid': 'it cuts another solid: the same number of sides, other proportions' },
    netback: { mirror: 'it folds into the mirror cube: two opposite faces swapped', neighbours: 'it swaps two neighbouring faces' },
    whereami: { mirror: 'the landmarks fit it only in a mirror: left and right swapped', 'two-of-three': 'two of the landmarks fit, the third does not', other: 'the landmarks lie in other directions from it' },
  };
  function whyText(item, i) {
    var w = item.why && item.why[i], plus = typeof w === 'string' && /\+$/.test(w), base = plus ? w.slice(0, -1) : w;
    var t = (WHY[item.strand] || {})[base];
    if (item.strand === 'viewfrom') t = 'from the ' + SIDE[item.options[i]].toLowerCase() + ' the columns stand ' + lib.views(item.h)[lib.DIRS.indexOf(item.options[i])].join(', ') + ' high';
    return t ? t + (plus ? ', and a crease sits a square off' : '') : 'it gives another picture';
  }
  function one(x) { return (Math.round(x * 10) / 10).toFixed(1); }
  function sidesOf(o) { var S = lib.solid(o.kind, o.d), sec = lib.section(S, o.plane); return sec ? lib.sig(lib.flat(sec, o.plane.n)).sides : []; }
  function optName(item, i) { return optionLabel(item, i).replace(/^Option /, 'option ').replace(/^Spot /, 'spot '); }
  // The marks of one moment: 'stem' marks the question's deciding parts, 'key' those of the answer, 'pick' the wrong
  // pick's (only its focus); every call clears the last moment's marks first.
  function clearMarks() {
    if (!st) return;
    st.root.classList.remove('ow-mark-stem', 'ow-mark-key');
    Array.prototype.forEach.call(st.root.querySelectorAll('.is-owmark'), function (e) { e.classList.remove('is-owmark'); });
    st.opts.forEach(function (o) { if (o) { o.classList.remove('is-owkey'); Array.prototype.forEach.call(o.querySelectorAll('.is-owmark'), function (e) { e.classList.remove('is-owmark'); }); } });
    Array.prototype.forEach.call(st.root.querySelectorAll('.ow-showme'), function (e) { e.parentNode.removeChild(e); });
    focusOption(-1);
  }
  function markOn(el, sel) { if (el) Array.prototype.forEach.call(el.querySelectorAll(sel), function (e) { e.classList.add('is-owmark'); }); }
  function marks(item, what) {
    clearMarks();
    var k = item.strand, key = st.opts[item.key];
    if (what === 'stem') {
      st.root.classList.add('ow-mark-stem');
      if (k === 'turn') markOn(st.pic, '.ow-axis, .ow-arc, .ow-arrowhead, .ow-angle');
      else if (k === 'foldback') markOn(st.pic, '.ow-hole');
      else if (k === 'cutback') markOn(st.pic, '.ow-cut');
      else if (k === 'netback') markOn(st.pic, '.ow-lab');
      else if (k === 'viewfrom') markOn(st.pic, '.ow-flat .ow-sqflat');
      else markOn(st.pic, '.ow-circle .ow-mark, .ow-circle .ow-ray');
    } else if (what === 'key') {
      st.root.classList.add('ow-mark-key');
      focusOption(item.key);
      if (key) key.classList.add('is-owkey');
      if (k === 'foldback') markOn(key, '.ow-crease, .ow-punch, .ow-flap, .ow-arrowhead');
      else if (k === 'cutback') { markOn(st.pic, '.ow-cut'); markOn(key, '.ow-cut'); }
      else if (k === 'netback') {
        var corner = item.views[0];
        corner.forEach(function (lab) { markOn(key, '[data-lab="' + lab + '"]'); });
      } else if (k === 'viewfrom') { markOn(st.pic, '.ow-flat .ow-sqflat'); markOn(key, '.ow-sidearrow, .ow-arrowhead'); }
      else if (k === 'whereami') { rays(item); markOn(st.pic, '.ow-spot[data-spot="' + item.key + '"]'); }
      else if (k === 'turn') markOn(key, '.ow-face');
    } else if (typeof what === 'number') focusOption(what);
  }
  // Where am I: from the answer's spot, the way it faces (an arrow) and a line to each landmark the circle shows.
  function rays(item) {
    var map = st.pic.querySelector('.ow-map');
    if (!map) return;
    var g = SV.el('g', { class: 'ow-showme' }), p = item.options[item.key], f = (item.facing || 0) * Math.PI / 180;
    item.shown.forEach(function (mi) { var m = item.marks[mi]; g.appendChild(line(p, m, 'ow-showray')); });
    var tip = [p[0] + 14 * Math.sin(f), p[1] - 14 * Math.cos(f)];
    g.appendChild(line(p, tip, 'ow-showahead'));
    var ux = Math.sin(f), uy = -Math.cos(f);
    g.appendChild(poly([[tip[0] + ux * 3.5, tip[1] + uy * 3.5], [tip[0] - uy * 2.6, tip[1] + ux * 2.6], [tip[0] + uy * 2.6, tip[1] - ux * 2.6]], 'ow-showhead'));
    map.insertBefore(g, map.firstChild ? map.firstChild.nextSibling : null); // over the ground, under the marks
  }
  // The strand's words for the answer, from the item (numbers from the same model that grades it).
  function keyText(item) {
    var k = item.strand, name = optName(item, item.key);
    if (k === 'turn') return 'Turned ' + (item.q === 2 ? '180°' : '90°') + ' about the line, the way the arrow shows, the figure looks like ' + name + ': every arm lands where the turn puts it.';
    if (k === 'foldback') return 'Unfold ' + name + ' in your head: the punch goes through every layer under the dot, and each fold mirrors its hole across the crease. It gives exactly the sheet\'s ' + item.holes.length + ' holes.';
    if (k === 'cutback') {
      var fs = lib.sig(item.face).sides.map(one), ks = sidesOf(item.options[item.key]).map(one);
      return 'The face has ' + fs.length + ' sides, ' + fs.join(', ') + ' cube widths long. The cut of ' + name + ' has the same sides, ' + ks.join(', ') + '.';
    }
    if (k === 'netback') return 'On ' + name + ' the faces ' + item.views[0].join(', ') + ' meet at one corner, in the order of the first picture, and every opposite pair stays apart: folded, it is this cube.';
    if (k === 'viewfrom') return 'From the ' + SIDE[item.options[item.key]].toLowerCase() + ' the columns stand ' + item.view.join(', ') + ' high, left to right, as in the flat drawing.';
    return 'Stand on ' + name + ' facing the way the arrow points: each landmark lies in the direction the circle shows.';
  }
  function stemText(item) {
    var k = item.strand;
    if (k === 'turn') return 'The line is the axis and the arrow the turn: ' + (item.q === 2 ? 'a half turn' : 'a quarter turn') + ' the way it points.';
    if (k === 'foldback') return 'These ' + item.holes.length + ' holes decide it: the right plan, folded and punched once, gives exactly these.';
    if (k === 'cutback') return 'The face is at true size: its sides and corners decide which cut it is.';
    if (k === 'netback') return 'The two pictures show all six faces: which ones meet at a corner, and which are opposite.';
    if (k === 'viewfrom') return 'The flat drawing gives the column heights, left to right: ' + item.view.join(', ') + '.';
    return 'The circle gives the directions of the landmarks from where you stand, ahead at the top.';
  }
  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    timerStop();
    var picked = typeof response === 'number' && response >= 0 && response < item.options.length && response !== item.key ? response : -1;
    var steps = [{ ms: 2600, caption: stemText(item), enter: function () { marks(item, 'stem'); } }];
    if (picked >= 0) steps.push({ ms: 2800, caption: 'Your pick, ' + optName(item, picked) + ': ' + whyText(item, picked) + '.', enter: function () { marks(item, picked); } });
    steps.push({ ms: 3200, caption: keyText(item), enter: function () { marks(item, 'key'); } });
    steps.push({ ms: 2000, caption: 'So the answer is ' + optName(item, item.key) + '.', enter: function () { marks(item, 'key'); } });
    var o = { name: 'show-me', caption: function (t) { if (st) st.caption.textContent = t; } };
    var run = ctx && typeof ctx.play === 'function' ? ctx.play(steps, o) : new Promise(function (resolve) {
      var i = 0;
      (function nextStep() {
        if (i >= steps.length) { resolve(); return; }
        var s = steps[i++];
        o.caption(s.caption);
        s.enter();
        timing.wait(ctx && ctx.fast ? 0 : s.ms).then(nextStep);
      })();
    });
    return run.then(function () { if (st && st.item === item) { clearMarks(); st.caption.textContent = ''; } });
  }

  function unmount() {
    if (!st) return;
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('otherway', {
    layout: 'stem+options',
    css: true,
    mount: mount,
    present: present,
    drawOption: drawOption,
    optionLabel: optionLabel,
    gridCols: gridCols,
    reveal: reveal,
    showMe: showMe, // v1.3 part 2: practice only (the player runs no show-me where feedback is off: the Check)
    demo: demo,
    unmount: unmount,
  });
})(window.PX);
