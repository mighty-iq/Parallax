/* PR-3 Mechanisms: view (SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md).
   layout 'stem+options': the stem is the drawing (item.W × item.H units, y down), the question and
   the countdown bar; the grid holds the three answers (keys 1–3), each with an icon and a word.
   - Drawn from the item: gears are pitch circles with teeth (teeth = item teeth, reaching
     lib.TOOTH beyond and below the pitch circle), back-layer gears (layer 0) first and in a darker
     tone, front gears (layer 1) over them, then pulleys, belt runs (lib.beltRuns: open belts on the
     outer tangents, crossed belts crossing), the drum, the rope and the weight. Tooth phases are set
     so that meshing teeth interleave at every contact point (loop-closing meshes keep the
     first phase). Labels (DRIVER with its turning arrow, MARKED with a dashed ring, WEIGHT) are
     words and shapes, never colour alone.
   - Show me and the worked example (development and the instruction screen; the Spatial Check
     gives no feedback) use the solver's own model: lib.analyse(item) gives each axle's turn as an
     exact fraction of the driver's, the route, and the loops, so the motion shown is the motion
     that grades the answer.
   - The item's time limit runs as a calm bar under the drawing (one slow linear sweep); it pauses
     while the harness or an ancestor is paused and stops at reveal. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, S = PX.core.svg, h = PX.ui.h, U = PX.util;
  var def = PX.ex.get('mechanisms'), lib = def.lib, TOOTH = lib.TOOTH || 1.5;
  var DEG = 180 / Math.PI, TAU = 2 * Math.PI;
  var DRIVE_DEG_PER_S = 90; // the driver's speed in show me (degrees per second)
  var st = null;

  function learn() { return PX.ex.learn('mechanisms') || {}; }
  function fill(t, vars) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; }); }
  // No keyboard at hand (PX.core.keys.present(), as the key hints use; else a touch-only pointer): captions leave keys out.
  function touchOnly() {
    var K = PX.core.keys;
    if (K && typeof K.present === 'function') { try { return !K.present(); } catch (e) { /* the media query */ } }
    try { return !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches); } catch (e2) { return false; }
  }
  function cap(key, vars) { return fill((learn().captions || {})[key], vars); }
  function dirWord(turn) { return cap(turn > 0 ? 'cw' : 'ccw'); }

  /* ---------- the model of one item (from the validator's analysis) ---------- */

  function modelOf(item) {
    var res = lib.analyse(item), axles = {}, wheels = {}, byAxle = {};
    item.axles.forEach(function (a) { axles[a.id] = a; byAxle[a.id] = []; });
    item.wheels.forEach(function (w) { wheels[w.id] = w; byAxle[w.axle].push(w); });
    // Route from the driver to the marked axle: [{ from, to, kind: mesh|open|crossed }].
    var route = [], a = item.target;
    while (res.parent && res.parent[a]) {
      var p = res.parent[a], e = res.edges[p.e];
      route.unshift({ from: p.from, to: a, kind: e.belt ? (e.sign > 0 ? 'open' : 'crossed') : 'mesh' });
      a = p.from;
    }
    return { res: res, axles: axles, wheels: wheels, byAxle: byAxle, route: route, phase: phases(item, res, axles, wheels) };
  }
  // Signed turn of an axle per driver turn (+ = clockwise on the screen).
  function turnOf(m, item, axleId) {
    var w = m.res.omega[axleId];
    return w ? item.driver.dir * w.s * w.n / w.d : 0;
  }

  // Tooth phases (radians): meshing gears interleave, tooth facing gap, at every contact point.
  function phases(item, res, axles, wheels) {
    var adj = {}, ph = {};
    item.wheels.forEach(function (w) { if (w.kind === 'gear') adj[w.id] = []; });
    (res.meshes || []).forEach(function (mm) { adj[mm[0]].push(mm[1]); adj[mm[1]].push(mm[0]); });
    var order = item.wheels.filter(function (w) { return w.kind === 'gear'; }).map(function (w) { return w.id; });
    order.sort(function (x, y) { return (wheels[x].axle === item.driver.axle ? 0 : 1) - (wheels[y].axle === item.driver.axle ? 0 : 1); });
    order.forEach(function (root) {
      if (ph[root] !== undefined) return;
      ph[root] = 0;
      var q = [root];
      for (var i = 0; i < q.length; i++) {
        var A = wheels[q[i]], ca = axles[A.axle];
        adj[A.id].forEach(function (bid) {
          if (ph[bid] !== undefined) return;
          var B = wheels[bid], cb = axles[B.axle], th = Math.atan2(cb.y - ca.y, cb.x - ca.x);
          var pa = TAU / A.teeth, pb = TAU / B.teeth;
          var u = ((th - ph[A.id]) / pa) % 1;
          if (u < 0) u += 1;
          ph[bid] = th + Math.PI - (0.5 - u) * pb;
          q.push(bid);
        });
      }
    });
    return ph;
  }

  /* ---------- drawing ---------- */

  function gearPath(w, phase) {
    var n = w.teeth, ro = w.r + TOOTH, ri = w.r - TOOTH, hp = Math.PI / n, d = '';
    for (var k = 0; k < n; k++) {
      var c = phase + k * TAU / n;
      var pts = [[c - 0.56 * hp, ri], [c - 0.3 * hp, ro], [c + 0.3 * hp, ro], [c + 0.56 * hp, ri]];
      pts.forEach(function (p, j) {
        d += (k === 0 && j === 0 ? 'M' : 'L') + U.round(p[1] * Math.cos(p[0]), 3) + ' ' + U.round(p[1] * Math.sin(p[0]), 3);
      });
    }
    return d + 'Z';
  }
  // One gear, drawn at the origin and moved to its axle; spokes make its turning visible.
  function drawGear(w, ax, phase) {
    var g = S.el('g', { class: 'mx-gear mx-layer' + w.layer, 'data-wheel': w.id, 'data-axle': w.axle, transform: 'translate(' + U.round(ax.x, 3) + ' ' + U.round(ax.y, 3) + ')' });
    var rot = S.el('g', { class: 'mx-rot' });
    rot.appendChild(S.el('path', { class: 'mx-teeth', d: gearPath(w, phase) }));
    rot.appendChild(S.el('circle', { class: 'mx-web', r: Math.max(2, w.r - TOOTH - 1.6) }));
    for (var k = 0; k < 3; k++) {
      var a = phase + k * TAU / 3, rr = Math.max(2, w.r - TOOTH - 1.6);
      rot.appendChild(S.el('line', { class: 'mx-spoke', x1: 0, y1: 0, x2: rr * Math.cos(a), y2: rr * Math.sin(a) }));
    }
    g.appendChild(rot);
    return { g: g, rot: rot };
  }
  function drawPulley(w, ax) {
    var g = S.el('g', { class: 'mx-pulley mx-' + w.kind, 'data-wheel': w.id, 'data-axle': w.axle, transform: 'translate(' + U.round(ax.x, 3) + ' ' + U.round(ax.y, 3) + ')' });
    var rot = S.el('g', { class: 'mx-rot' });
    rot.appendChild(S.el('circle', { class: 'mx-rim', r: w.r }));
    rot.appendChild(S.el('circle', { class: 'mx-groove', r: Math.max(1.5, w.r - 1.4) }));
    if (w.kind === 'drum') {
      for (var k = -2; k <= 2; k++) rot.appendChild(S.el('line', { class: 'mx-wind', x1: -w.r * 0.8, y1: k * w.r * 0.32, x2: w.r * 0.8, y2: k * w.r * 0.32 + 0.8 }));
    } else {
      rot.appendChild(S.el('line', { class: 'mx-spoke', x1: -w.r + 1.5, y1: 0, x2: w.r - 1.5, y2: 0 }));
    }
    g.appendChild(rot);
    return { g: g, rot: rot };
  }
  // A curved arrow outside the driver: the way it turns (dir 1 clockwise), centred at angle phi (−π/2: above it).
  function turnArrow(ax, r, dir, phi) {
    if (typeof phi !== 'number') phi = -Math.PI / 2;
    var R = r + TOOTH + 3.2, a0 = phi - Math.PI * 0.3, a1 = phi + Math.PI * 0.3, s = dir > 0 ? 1 : 0;
    var p0 = [ax.x + R * Math.cos(dir > 0 ? a0 : a1), ax.y + R * Math.sin(dir > 0 ? a0 : a1)];
    var p1 = [ax.x + R * Math.cos(dir > 0 ? a1 : a0), ax.y + R * Math.sin(dir > 0 ? a1 : a0)];
    var end = dir > 0 ? a1 : a0, tx = -Math.sin(end) * dir, ty = Math.cos(end) * dir; // travel direction at the tip
    var nx = Math.cos(end), ny = Math.sin(end), L = 2.6;
    var head = [[p1[0] + tx * L, p1[1] + ty * L], [p1[0] + nx * L * 0.7, p1[1] + ny * L * 0.7], [p1[0] - nx * L * 0.7, p1[1] - ny * L * 0.7]];
    var g = S.el('g', { class: 'mx-arrow' });
    g.appendChild(S.el('path', { d: 'M' + p0[0] + ' ' + p0[1] + 'A' + R + ' ' + R + ' 0 0 ' + s + ' ' + p1[0] + ' ' + p1[1] }));
    g.appendChild(S.path(head, true, { class: 'mx-arrow-head' }));
    return g;
  }
  // Where the driver's arrow goes: above the driver, unless another wheel or a belt run comes close there; then the
  // side of the eight that keeps farthest from them, inside the drawing (fresh-player run of 19 Nov: an arrow drawn
  // over the next gear). → the arc's centre angle
  function arrowAngle(item, ax, r, segs) {
    var m = st.model, vb = st.vb, R = r + TOOTH + 3.2, best = -Math.PI / 2, bestClear = -Infinity;
    function clearAt(phi) {
      var c = Infinity;
      for (var j = 0; j <= 8; j++) {
        var a = phi - Math.PI * 0.3 + Math.PI * 0.6 * j / 8, px = ax.x + R * Math.cos(a), py = ax.y + R * Math.sin(a);
        item.wheels.forEach(function (w) {
          if (w.axle === item.driver.axle) return;
          var o = m.axles[w.axle];
          c = Math.min(c, Math.hypot(px - o.x, py - o.y) - (w.r + TOOTH));
        });
        segs.forEach(function (sg) { c = Math.min(c, segDist(px, py, sg)); });
        c = Math.min(c, px - vb[0] - 1, vb[0] + vb[2] - px - 1, py - vb[1] - 1, vb[1] + vb[3] - py - 1);
      }
      return c;
    }
    if (clearAt(best) >= 1.5) return best;
    [-0.5, -0.25, -0.75, 0, 1, 0.25, 0.75, 0.5].forEach(function (k) {
      var phi = k * Math.PI, c = clearAt(phi);
      if (c > bestClear + 0.25) { bestClear = c; best = phi; }
    });
    return best;
  }
  function segDist(px, py, sg) {
    var dx = sg[2] - sg[0], dy = sg[3] - sg[1], L2 = dx * dx + dy * dy, t = L2 ? ((px - sg[0]) * dx + (py - sg[1]) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (sg[0] + t * dx), py - (sg[1] + t * dy));
  }
  // The arc's box (centre and size, as labelSpot's), for the labels to keep clear of it
  function arrowBox(ax, r, phi) {
    var R = r + TOOTH + 3.2, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var j = 0; j <= 8; j++) {
      var a = phi - Math.PI * 0.3 + Math.PI * 0.6 * j / 8, px = ax.x + R * Math.cos(a), py = ax.y + R * Math.sin(a);
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    return [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 + 3, y1 - y0 + 3];
  }
  // Labels keep about 13 px on screen whatever the drawing's scale (st.fs drawing units; phones: no text under 13 px).
  function label(x, y, text, cls, leader) {
    var fs = st.fs, g = S.el('g', { class: 'mx-label ' + (cls || '') });
    var w = text.length * fs * 0.64 + fs * 0.9, hh = fs * 1.55;
    var vb = st.vb;
    x = U.clamp(x, vb[0] + w / 2 + 1, vb[0] + vb[2] - w / 2 - 1);
    y = U.clamp(y, vb[1] + hh / 2 + 1, vb[1] + vb[3] - hh / 2 - 1);
    if (leader) { g.appendChild(S.el('line', { class: 'mx-leader', x1: leader[0], y1: leader[1], x2: leader[2], y2: leader[3] })); g.appendChild(S.el('circle', { class: 'mx-leader-dot', cx: leader[2], cy: leader[3], r: 0.9 })); }
    g.appendChild(S.el('rect', { x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: 1 }));
    g.appendChild(S.text(x, y + fs * 0.05, text, { 'font-size': U.round(fs, 2) }));
    return g;
  }
  // Where a label goes: above the wheel, or below it near the top edge.
  // Where a label goes: of eight spots around the wheel, the one that covers the least of other
  // wheels and never a mesh contact point, a belt run or the rope (they decide the answer).
  function labelSpot(item, ax, r, text, avoid, discs) {
    var m = st.model, fs = st.fs, w = text.length * fs * 0.64 + fs * 0.9, hh = fs * 1.55, vb = st.vb;
    var contacts = (m.res.meshes || []).map(function (mm) {
      var A = m.wheels[mm[0]], B = m.wheels[mm[1]], ca = m.axles[A.axle], cb = m.axles[B.axle], d = Math.hypot(cb.x - ca.x, cb.y - ca.y);
      return [ca.x + (cb.x - ca.x) * A.r / d, ca.y + (cb.y - ca.y) * A.r / d];
    });
    var segs = [];
    item.belts.forEach(function (b) {
      var A = m.wheels[b.a], B = m.wheels[b.b], pa = m.axles[A.axle], pb = m.axles[B.axle];
      lib.beltRuns(pa.x, pa.y, A.r, pb.x, pb.y, B.r, b.crossed).forEach(function (rr) { segs.push(rr); });
    });
    if (item.rope) { var dw = m.wheels[item.rope.wheel], ta = m.axles[dw.axle]; segs.push([item.rope.weight[0], ta.y, item.rope.weight[0], item.rope.weight[1]]); }
    function rectDist(x, y, px, py) { var dx = Math.max(Math.abs(px - x) - w / 2, 0), dy = Math.max(Math.abs(py - y) - hh / 2, 0); return Math.hypot(dx, dy); }
    function segHits(x, y, sg) {
      var n = Math.max(10, Math.ceil(Math.hypot(sg[2] - sg[0], sg[3] - sg[1]) / 0.8));
      for (var j = 0; j <= n; j++) { var t = j / n; if (rectDist(x, y, sg[0] + (sg[2] - sg[0]) * t, sg[1] + (sg[3] - sg[1]) * t) < 0.6) return true; }
      return false;
    }
    // v1.3 (review, fresh-player run): a label stands against the part it names and never over another part. Sixteen
    // directions at five distances from its own wheel; a spot over another wheel, the marked ring, a mesh point, a belt run,
    // the rope, the arrow or another label costs 1000 or more; among clear spots the nearest to its own wheel wins, and a
    // spot nearer to another wheel than to its own costs extra.
    var best = null, bestCost = Infinity, off0 = r + TOOTH + fs * 0.3, own = function (c) { return Math.abs(c.x - ax.x) < 0.01 && Math.abs(c.y - ax.y) < 0.01; };
    var ay0 = ax.y;
    for (var pass = 0; pass < 2 && bestCost >= 1000; pass++) {
    var nd = pass ? 48 : 16, dirs = [], sk = pass ? 0.4 : 1;
    for (var di = 0; di < nd; di++) dirs.push([Math.cos(-Math.PI / 2 + di * 2 * Math.PI / nd), Math.sin(-Math.PI / 2 + di * 2 * Math.PI / nd)]);
    for (var step = -3; step < (pass ? 24 : 9); step += sk) {
      dirs.forEach(function (dv, k) {
        var off = off0 + step * fs * 0.9, x = ax.x + dv[0] * (off + w / 2 * Math.abs(dv[0])), y = ax.y + dv[1] * (off + hh / 2 * Math.abs(dv[1]));
        var cost = Math.abs(step) * 3 + k * 0.01, own0 = rectDist(x, y, ax.x, ax.y) - (r + TOOTH), near = Infinity;
        if (x - w / 2 < vb[0] + 1 || x + w / 2 > vb[0] + vb[2] - 1 || y - hh / 2 < vb[1] + 1 || y + hh / 2 > vb[1] + vb[3] - 1) cost += 5000;
        // over its own wheel is allowed (it is still its own part), but never over the axle pin and the spokes' hub
        if (rectDist(x, y, ax.x, ax.y) < 2.2) cost += 1000;
        else if (own0 < 0.2) cost += 25 + (0.2 - own0) * 2;
        cost += Math.max(0, own0);
        item.wheels.forEach(function (ww) {
          var c = m.axles[ww.axle];
          if (own(c)) return;
          var dd = rectDist(x, y, c.x, c.y) - (ww.r + TOOTH);
          if (dd < 0.5) cost += 1000 + (0.5 - dd) * 50;
          near = Math.min(near, dd);
        });
        (discs || []).forEach(function (d) { var dd = rectDist(x, y, d[0], d[1]) - d[2]; if (dd < 0.5) cost += 1000 + (0.5 - dd) * 50; near = Math.min(near, dd); });
        // far from its wheel, or nearer another: a thin leader joins it to its own wheel's rim, and the cost is its crossings
        var leader = null;
        if (near < own0 + 0.5 || own0 > fs * 1.3) {
          var qx = Math.max(x - w / 2, Math.min(ax.x, x + w / 2)), qy = Math.max(y - hh / 2, Math.min(ay0, y + hh / 2)), ld = Math.hypot(qx - ax.x, qy - ax.y) || 1, Rr = r + TOOTH - 0.4;
          leader = [qx, qy, ax.x + (qx - ax.x) / ld * Rr, ay0 + (qy - ay0) / ld * Rr];
          cost += 12 + ld * 0.15;
          for (var tt = 0.05; tt < 0.95; tt += 0.1) {
            var lx = leader[0] + (leader[2] - leader[0]) * tt, ly = leader[1] + (leader[3] - leader[1]) * tt;
            item.wheels.forEach(function (ww) { var c = m.axles[ww.axle]; if (!own(c) && Math.hypot(lx - c.x, ly - c.y) < ww.r + TOOTH) cost += 25; });
          }
        }
        contacts.forEach(function (c) { if (rectDist(x, y, c[0], c[1]) < 1.5) cost += 1000; });
        segs.forEach(function (sg) { if (segHits(x, y, sg)) cost += 1000; });
        (avoid || []).forEach(function (o) { if (Math.abs(o[0] - x) < (o[2] + w) / 2 + fs * 0.5 && Math.abs(o[1] - y) < (o[3] + hh) / 2 + fs * 0.5) cost += 1000; });
        if (cost < bestCost) { bestCost = cost; best = [x, y, w, hh, leader]; }
      });
    }
    }
    st.labelCost = st.labelCost || {}; st.labelCost[text] = bestCost;
    return best;
  }

  // The WEIGHT label: beside the weight, on the side (right first) that stays inside the view and
  // covers the least of the wheels. → [x, y, w, h] (centre and size, as labelSpot)
  function weightSpot(item) {
    var m = st.model, fs = st.fs, vb = st.vb, wt = item.rope.weight, w = 6 * fs * 0.64 + fs * 0.9, hh = fs * 1.55;
    var y = wt[1] + wt[3] / 2, best = null, bestCost = Infinity, dx0 = m.axles[item.driver.axle].x - wt[0];
    [1, -1].forEach(function (side, k) {
      // the side away from the driver, whose label goes near it, unless that side is worse
      var x = wt[0] + side * (wt[2] / 2 + fs * 0.6 + w / 2), cost = k * 0.01 + (side * dx0 > 0 ? 0.5 : 0);
      if (x - w / 2 < vb[0] || x + w / 2 > vb[0] + vb[2]) cost += 40;
      item.wheels.forEach(function (ww) {
        var c = m.axles[ww.axle], dx = Math.max(Math.abs(c.x - x) - w / 2, 0), dy = Math.max(Math.abs(c.y - y) - hh / 2, 0), dd = Math.hypot(dx, dy);
        if (dd < ww.r + TOOTH + 0.5) cost += (ww.r + TOOTH + 0.5 - dd);
      });
      if (cost < bestCost) { bestCost = cost; best = [x, y, w, hh]; }
    });
    return best;
  }

  // The mechanism's bounding box with room for labels, at least 96 × 64 units (small mechanisms are
  // drawn larger, filling more of the stage), inside the canvas.
  function viewBoxOf(item, m, extra) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    item.wheels.forEach(function (w) {
      var a = m.axles[w.axle], r = w.r + TOOTH;
      x0 = Math.min(x0, a.x - r); x1 = Math.max(x1, a.x + r); y0 = Math.min(y0, a.y - r); y1 = Math.max(y1, a.y + r);
    });
    if (item.rope) { var wt = item.rope.weight; x0 = Math.min(x0, wt[0] - wt[2] / 2 - 26); x1 = Math.max(x1, wt[0] + wt[2] / 2 + 26); y1 = Math.max(y1, wt[1] + wt[3]); }
    var pad = 9 + (extra || 0);
    x0 -= pad; y0 -= pad + 4; x1 += pad; y1 += pad;
    var w = Math.max(96, x1 - x0), hh = Math.max(64, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    w = Math.min(item.W, Math.max(w, hh * 1.25)); hh = Math.min(item.H, hh);
    var vx = U.clamp(cx - w / 2, 0, item.W - w), vy = U.clamp(cy - hh / 2, 0, item.H - hh);
    return [vx, vy, w, hh];
  }
  function drawItem(item, extra) {
    var m = st.model, svg = st.svg;
    PX.ui.clear(svg);
    // Show the part of the canvas the mechanism uses (geometry unchanged), then size labels to
    // about 13 CSS px from the laid-out stage (ready phase).
    st.vb = viewBoxOf(item, m, extra);
    svg.setAttribute('viewBox', st.vb.map(function (v) { return U.round(v, 2); }).join(' '));
    var box = svg.getBoundingClientRect(), px = box.width && box.height ? Math.min(box.width / st.vb[2], box.height / st.vb[3]) : 3;
    st.fs = U.clamp(13 / px, 2, 11); // up to 11 units: a small drawing (phone held sideways, about 1.2 px per unit) keeps 13 px labels
    var back = S.el('g', { class: 'mx-back' }), frontL = S.el('g', { class: 'mx-front' }), top = S.el('g', { class: 'mx-top' }), marks = S.el('g', { class: 'mx-marks' });
    st.parts = { gears: {}, pulleys: {}, belts: [], rope: null, weight: null, rings: {} };
    item.wheels.forEach(function (w) {
      var ax = m.axles[w.axle];
      if (w.kind === 'gear') {
        var d = drawGear(w, ax, m.phase[w.id] || 0);
        (w.layer === 0 ? back : frontL).appendChild(d.g);
        st.parts.gears[w.id] = d;
      }
    });
    // Belts under their pulleys' rims: the two straight runs, then the rims drawn as wrapped.
    item.belts.forEach(function (b, i) {
      var A = m.wheels[b.a], B = m.wheels[b.b], pa = m.axles[A.axle], pb = m.axles[B.axle];
      var runs = lib.beltRuns(pa.x, pa.y, A.r, pb.x, pb.y, B.r, b.crossed);
      var g = S.el('g', { class: 'mx-belt' + (b.crossed ? ' is-crossed' : ''), 'data-belt': i });
      // each run over a halo of the stage colour: a crossed belt shows one run passing over the other (fresh-player run
      // of 19 Nov: the crossing was hard to see)
      var lines = runs.map(function (r) { return S.el('line', { class: 'mx-run', x1: r[0], y1: r[1], x2: r[2], y2: r[3] }); });
      runs.forEach(function (r, j) {
        g.appendChild(S.el('line', { class: 'mx-run-halo', x1: r[0], y1: r[1], x2: r[2], y2: r[3] }));
        g.appendChild(lines[j]);
      });
      top.appendChild(g);
      st.parts.belts.push({ g: g, runs: runs, lines: lines, a: A, b: B });
    });
    item.wheels.forEach(function (w) {
      if (w.kind === 'gear') return;
      var d = drawPulley(w, m.axles[w.axle]);
      top.appendChild(d.g);
      st.parts.pulleys[w.id] = d;
    });
    item.belts.forEach(function (b) {
      [b.a, b.b].forEach(function (id) {
        var w = m.wheels[id], ax = m.axles[w.axle];
        top.appendChild(S.el('circle', { class: 'mx-wrap', cx: ax.x, cy: ax.y, r: w.r + 0.45 }));
      });
    });
    if (item.rope) {
      var dw = m.wheels[item.rope.wheel], tax = m.axles[dw.axle], wt = item.rope.weight;
      var rope = S.el('line', { class: 'mx-rope', x1: wt[0], y1: tax.y, x2: wt[0], y2: wt[1] });
      var weight = S.el('g', { class: 'mx-weight', transform: 'translate(0 0)' });
      weight.appendChild(S.el('rect', { x: wt[0] - wt[2] / 2, y: wt[1], width: wt[2], height: wt[3], rx: 1 }));
      weight.appendChild(S.el('line', { class: 'mx-weight-mark', x1: wt[0] - wt[2] / 2 + 2, y1: wt[1] + wt[3] / 2, x2: wt[0] + wt[2] / 2 - 2, y2: wt[1] + wt[3] / 2 }));
      top.appendChild(rope);
      top.appendChild(weight);
      st.parts.rope = rope;
      st.parts.weight = weight;
    }
    // Axle pins on top of everything.
    item.axles.forEach(function (a) { marks.appendChild(S.el('circle', { class: 'mx-pin', cx: a.x, cy: a.y, r: 1.1 })); });
    // The driver: arrow + label; the marked part: dashed ring + label (and the weight for lift).
    var dax = m.axles[item.driver.axle], dr = Math.max.apply(null, m.byAxle[item.driver.axle].map(function (w) { return w.r; }));
    var runSegs = [];
    item.belts.forEach(function (b) {
      var A = m.wheels[b.a], B = m.wheels[b.b], pa = m.axles[A.axle], pb = m.axles[B.axle];
      (lib.beltRuns(pa.x, pa.y, A.r, pb.x, pb.y, B.r, b.crossed) || []).forEach(function (rr) { runSegs.push(rr); });
    });
    if (item.rope) { var rw = m.wheels[item.rope.wheel], rax = m.axles[rw.axle]; runSegs.push([item.rope.weight[0], rax.y, item.rope.weight[0], item.rope.weight[1]]); }
    var phi = arrowAngle(item, dax, dr, runSegs);
    marks.appendChild(turnArrow(dax, dr, item.driver.dir, phi));
    var tax2 = m.axles[item.target], tr = Math.max.apply(null, m.byAxle[item.target].map(function (w) { return w.r; }));
    var ring = S.el('circle', { class: 'mx-ring', cx: tax2.x, cy: tax2.y, r: tr + TOOTH + 1.6 });
    marks.appendChild(ring);
    st.parts.rings.target = ring;
    var tname = item.rope ? 'DRUM' : 'MARKED';
    var aBox = arrowBox(dax, dr, phi); // the turning arrow
    // The weight's label first (beside the weight), then DRIVER and MARKED/DRUM keep clear of it
    // and of each other: no two labels ever overlap.
    var lw = item.rope ? weightSpot(item) : null, keep = lw ? [aBox, lw] : [aBox];
    st.labelCost = {};
    var ls = labelSpot(item, dax, dr, 'DRIVER', keep, [[tax2.x, tax2.y, tr + TOOTH + 1.6]]), lt = labelSpot(item, tax2, tr, tname, keep.concat([ls]), [[dax.x, dax.y, dr + TOOTH]]);
    st.labels = { driver: label(ls[0], ls[1], 'DRIVER', 'mx-label--driver', ls[4]), marked: label(lt[0], lt[1], tname, 'mx-label--marked', lt[4]) };
    marks.appendChild(st.labels.driver);
    marks.appendChild(st.labels.marked);
    if (lw) {
      st.labels.weight = label(lw[0], lw[1], 'WEIGHT', 'mx-label--weight');
      marks.appendChild(st.labels.weight);
    }
    // no clear spot for a label at this margin (a crowded mechanism): draw again with more room round it
    if ((extra || 0) < 60 && Object.keys(st.labelCost || {}).some(function (k) { return st.labelCost[k] >= 1000; })) return drawItem(item, (extra || 0) + 10);
    [back, frontL, top, marks].forEach(function (g) { svg.appendChild(g); });
    st.hl = S.el('g', { class: 'mx-highlights' });
    svg.appendChild(st.hl);
  }

  /* ---------- motion and highlights (show me, demo) ---------- */

  // Turn everything as the solver says, for a driver angle of thetaDeg (+ = the driver's way).
  function setTurn(item, thetaDeg) {
    var m = st.model, th = thetaDeg * item.driver.dir, rad = th / DEG;
    Object.keys(st.parts.gears).concat(Object.keys(st.parts.pulleys)).forEach(function (id) {
      var part = st.parts.gears[id] || st.parts.pulleys[id], w = m.wheels[id];
      part.rot.setAttribute('transform', 'rotate(' + U.round(turnOf(m, item, w.axle) * thetaDeg, 3) + ')');
    });
    // Belt runs: dashes travel with the rim of the pulley they leave (v = ω × r, y down).
    st.parts.belts.forEach(function (b) {
      var A = m.axles[b.a.axle], tA = turnOf(m, item, b.a.axle);
      b.lines.forEach(function (line, k) {
        var r = b.runs[k], ux = r[2] - r[0], uy = r[3] - r[1], L = Math.sqrt(ux * ux + uy * uy) || 1;
        var vx = -tA * (r[1] - A.y), vy = tA * (r[0] - A.x), along = (vx * ux + vy * uy) / L;
        line.style.strokeDashoffset = String(U.round(-along * thetaDeg / DEG, 3));
      });
    });
    if (st.parts.rope) {
      var dw = m.wheels[item.rope.wheel], tax = m.axles[dw.axle], wt = item.rope.weight;
      var vDown = turnOf(m, item, dw.axle) * (item.rope.side === 'left' ? -dw.r : dw.r);
      var dy = U.clamp(vDown * thetaDeg / DEG, -(item.rope.length - 6), item.H - 3 - wt[3] - wt[1]);
      st.parts.rope.setAttribute('y2', U.round(wt[1] + dy, 3));
      st.parts.weight.setAttribute('transform', 'translate(0 ' + U.round(dy, 3) + ')');
    }
    void rad;
  }
  function clearMarks(item) {
    PX.ui.clear(st.hl);
    Object.keys(st.labels).forEach(function (k) { st.labels[k].classList.remove('is-pointed'); });
    focusOption(-1);
    if (item) setTurn(item, 0);
  }
  function pointLabel(name) { if (st.labels[name]) st.labels[name].classList.add('is-pointed'); }
  function ringAxles(ids, cls) {
    var m = st.model;
    ids.forEach(function (id) {
      var r = Math.max.apply(null, m.byAxle[id].map(function (w) { return w.r; }));
      st.hl.appendChild(S.el('circle', { class: 'mx-hl ' + (cls || ''), cx: m.axles[id].x, cy: m.axles[id].y, r: r + TOOTH + 2.4 }));
    });
  }
  function focusOption(i) {
    (st.opts || []).forEach(function (o, j) { var cell = o && o.closest ? o.closest('.px-choice') : null; if (cell) cell.classList.toggle('ex-focus', j === i); });
  }

  /* ---------- the countdown bar ---------- */

  function timerStart(item) {
    var ms = def.timeLimit(item.params);
    st.timer.hidden = !ms;
    st.timer.classList.remove('is-running', 'is-stopped');
    if (!ms) return;
    st.timerFill.style.animationDuration = ms + 'ms';
    void st.timerFill.offsetWidth; // restart the animation for the new item
    st.timer.classList.add('is-running');
  }
  function timerStop() { if (st) st.timer.classList.add('is-stopped'); }

  /* ---------- view functions ---------- */

  function optionText(item, i) { var t = item.options[i]; return t.charAt(0).toUpperCase() + t.slice(1); }
  function question(item) { return (learn().questions || {})[item.question] || ''; }
  function describe(item) {
    var ms = def.timeLimit(item.params), gears = item.wheels.filter(function (w) { return w.kind === 'gear'; }).length;
    return 'A mechanism with ' + gears + ' gears' + (item.belts.length ? ' and ' + item.belts.length + (item.belts.length > 1 ? ' belts' : ' belt') : '') +
      (item.rope ? ', and a weight on a rope' : '') + '. The driver turns ' + dirWord(item.driver.dir) + '. ' + question(item) + ' ' +
      item.options.map(function (o, i) { return (i + 1) + ': ' + o; }).join(', ') + (ms ? '; up to ' + Math.round(ms / 1000) + ' seconds.' : '.');
  }

  function mount(ctx) {
    var svg = S.svg(200, 140, { class: 'mx-svg', 'aria-hidden': 'true', focusable: 'false' });
    var verdict = h('div.ex-verdict.mx-verdict', { hidden: true, role: 'status' });
    var stage = h('div.ex-stage.mx-stage', h('span.ex-label', 'Mechanism'), svg, verdict);
    var q = h('p.mx-question');
    var timer = h('div.pr-timer', { 'aria-hidden': 'true', hidden: true }, h('div.pr-timer-fill'));
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), desc = h('p.px-sr');
    var root = h('div.ex-mechanisms-stem', q, stage, timer, caption, desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, svg: svg, stage: stage, q: q, verdict: verdict, timer: timer, timerFill: timer.firstChild,
      caption: caption, desc: desc, item: null, model: null, opts: [], labels: {}, parts: null, hl: null };
  }
  function newItem(item) {
    st.item = item;
    st.opts = [];
    st.model = modelOf(item);
    drawItem(item);
  }

  function present(item, ctx) {
    if (!st) mount(ctx);
    if (st.item !== item) newItem(item);
    st.root.classList.remove('is-revealed');
    st.verdict.hidden = true;
    st.verdict.textContent = '';
    st.caption.textContent = '';
    st.q.textContent = question(item);
    st.desc.textContent = describe(item);
    clearMarks(item);
    timerStart(item);
    return timing.nextPaint();
  }

  // Answer icons: the meaning is in the shape (arrow, bar, chevrons), never in colour.
  var ICONS = {
    // The driver arrow's convention: the head sits at the END of the arc and points the way the
    // motion goes. cw: from 310° round by 300° to 250°, head moving right at the top (clockwise).
    cw: 'M23.86 5.4A6 6 0 1 1 17.95 4.36M14.9 3.37L17.95 4.36L16.25 7.08',
    ccw: 'M16.14 5.4A6 6 0 1 0 22.05 4.36M23.75 7.08L22.05 4.36L25.1 3.37',
    jam: 'M26 10A6 6 0 1 1 14 10A6 6 0 1 1 26 10M15.8 5.8l8.4 8.4',
    up: 'M20 16V4M15.5 8.5L20 4l4.5 4.5',
    down: 'M20 4v12M15.5 11.5L20 16l4.5-4.5',
    faster: 'M11 4l6 6-6 6M19 4l6 6-6 6',
    same: 'M13 7.5h14M13 12.5h14',
    slower: 'M17 4l6 6-6 6',
  };
  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    if (st.item !== item) newItem(item);
    var svg = S.svg(40, 20, { width: 40, height: 20, class: 'ex-glyph mx-glyph', 'aria-hidden': 'true' });
    var a = item.answers[i], two = /^(cw|ccw)-(faster|slower)$/.exec(a);
    if (two) { // version 2: the turn on the left, the speed on the right (shapes, never colour)
      svg.appendChild(S.el('path', { d: ICONS[two[1]], class: 'ex-glyph-a', transform: 'translate(-8 0)' }));
      svg.appendChild(S.el('path', { d: ICONS[two[2]], class: 'ex-glyph-a', transform: 'translate(15 3) scale(0.7)' }));
    } else svg.appendChild(S.el('path', { d: ICONS[a] || '', class: 'ex-glyph-a' }));
    var box = h('span.ex-answer.mx-answer', svg, h('span.ex-answer-text', optionText(item, i)));
    el.appendChild(box);
    st.opts[i] = box;
  }
  function optionLabel(item, i) { return optionText(item, i); }
  function gridCols(item) { return item && item.options && item.options.length > 3 ? 2 : 3; }

  /* ---------- reveal (development; the Check shows nothing), ≤ 700 ms ---------- */

  function verdictText(item) {
    var a = item.answers[item.key], w = st.model.res.omega[item.target];
    var why = a === 'jam' ? ' (a loop with an odd number of gears)' : item.question === 'speed' || item.question === 'dirspeed' ? ' (' + w.n + ' turns for every ' + w.d + ' of the driver)' : '';
    return optionText(item, item.key) + why;
  }
  function reveal(item, response, result, ctx) {
    if (!st) return Promise.resolve();
    timerStop();
    st.root.classList.add('is-revealed');
    st.verdict.textContent = (result && result.correct ? '✓ ' : '→ ') + verdictText(item);
    st.verdict.setAttribute('data-kind', 'same');
    st.verdict.hidden = false;
    var odd = (st.model.res.cycles || []).filter(function (c) { return c.odd; })[0];
    if (odd) ringAxles(odd.axles, 'is-jam');
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  /* ---------- show me and the worked example ---------- */

  function runSteps(list, ctx, opts) { // minimal runner when the player has no ctx.play
    var scale = ctx && ctx.fast ? 0.02 : 1;
    return new Promise(function (resolve) {
      var i = -1, start = 0, go = true;
      function begin(now) {
        i++;
        if (i >= list.length) { resolve(); return false; }
        start = now;
        if (list[i].caption && opts.caption) opts.caption(list[i].caption);
        if (list[i].enter) list[i].enter();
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

  // The worked solution as steps, from the solver's model: the driver, then each link of the
  // route with the rule it applies (or the odd loop that jams it), the rope, the whole mechanism
  // turning, and the answer. slow: the instruction's pace (longer steps, plus marked and keys).
  function solutionSteps(item, slow) {
    var m = st.model, res = m.res, steps = [], f = slow ? 1.6 : 1;
    function reset() { clearMarks(item); }
    steps.push({ ms: 1300 * f, caption: cap('driver', { dir: dirWord(item.driver.dir) }), enter: function () { reset(); pointLabel('driver'); ringAxles([item.driver.axle], 'is-on'); } });
    if (slow) steps.push({ ms: 1800, caption: cap('marked'), enter: function () { reset(); pointLabel('marked'); if (item.rope) pointLabel('weight'); ringAxles([item.target], 'is-on'); } });
    if (res.jam) {
      var odd = (res.cycles || []).filter(function (c) { return c.odd; })[0] || { axles: [] };
      steps.push({
        ms: 2600, caption: cap('jam'),
        enter: function () { reset(); ringAxles(odd.axles, 'is-jam'); },
        update: function (k) { setTurn(item, 3 * Math.sin(k * TAU * 2)); }, // the driver strains, nothing turns
        exit: function () { setTurn(item, 0); },
      });
      steps.push({ ms: 1600 * f, caption: cap('answerJam', { answer: item.options[item.key] }), enter: function () { reset(); ringAxles(odd.axles, 'is-jam'); focusOption(item.key); } });
    } else {
      var seen = {};
      m.route.forEach(function (link) {
        var turn = turnOf(m, item, link.to), kind = link.kind;
        steps.push({
          ms: 1000 * f, caption: cap(kind, { dir: dirWord(turn) }),
          enter: function () { reset(); ringAxles([link.from, link.to], 'is-on'); },
        });
        if (link.to !== item.target && m.byAxle[link.to].length > 1 && !seen.axle) {
          seen.axle = true;
          steps.push({ ms: 1100 * f, caption: cap('axle'), enter: function () { reset(); ringAxles([link.to], 'is-on'); } });
        }
      });
      (res.cycles || []).filter(function (c) { return !c.odd; }).slice(0, 1).forEach(function (c) {
        steps.push({ ms: 1400 * f, caption: cap('evenLoop'), enter: function () { reset(); ringAxles(c.axles, 'is-on'); } });
      });
      // a question about speed: how to tell faster from slower, on the route's last pair (round 3 of the first session)
      var lastLink = m.route.length ? m.route[m.route.length - 1] : null;
      if ((item.question === 'speed' || item.question === 'dirspeed') && lastLink) {
        steps.push({ ms: 2200 * f, caption: cap('speed'), enter: function () { reset(); ringAxles([lastLink.from, lastLink.to], 'is-on'); } });
      }
      var turnT = turnOf(m, item, item.target);
      if (item.rope) {
        var reel = (item.rope.side === 'left' ? -1 : 1) * turnT < 0;
        steps.push({ ms: 1700 * f, caption: cap('rope', { side: item.rope.side, dir: dirWord(turnT), action: cap(reel ? 'reel' : 'payOut') }), enter: function () { reset(); pointLabel('weight'); ringAxles([item.target], 'is-on'); } });
      }
      steps.push({
        ms: 3000, caption: cap('watch'),
        enter: function () { reset(); },
        update: function (k) { setTurn(item, k * 3 * DRIVE_DEG_PER_S); }, // 3 s at the driver's speed
      });
      var w = res.omega[item.target], key = item.question === 'dirspeed' ? 'answerDirSpeed' : item.question === 'speed' ? 'answerSpeed' : item.question === 'lift' ? 'answerLift' : 'answerDir';
      steps.push({ ms: 1600 * f, caption: cap(key, { answer: item.options[item.key], n: w.n, d: w.d }), enter: function () { focusOption(item.key); } });
    }
    // The instruction's pace adds how to answer, before the answer: the example ends on its answer.
    if (slow) steps.splice(steps.length - 1, 0, { ms: 1500, caption: cap(touchOnly() ? 'keysTouch' : 'keys'), enter: function () { reset(); } });
    return steps;
  }

  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    return play(solutionSteps(item, false), ctx, { name: 'show-me' }).then(function () { if (st) clearMarks(item); });
  }

  // The one-screen instruction's worked example (learn.demo: a fixed seed the Check never scores).
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    timerStop();
    // It ends as it finished: the answer stated in the caption and its option marked.
    return play(solutionSteps(item, true), ctx, { name: 'demo', caption: caption || null }).then(function () { if (st) { clearMarks(item); focusOption(item.key); } });
  }

  function unmount() {
    if (!st) return;
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('mechanisms', {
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
    // for tests: the steps show me would play, and the tooth phases
    steps: function (item, slow) { return st && st.item === item ? solutionSteps(item, !!slow) : []; },
    model: function () { return st ? st.model : null; },
    // for tests (v1.3): where the labels stand, the other parts' discs, belt runs and the rope, in drawing units, with each label's placement cost (1000 or more: no clear spot)
    labelGeometry: function () {
      if (!st || !st.item) return null;
      var item = st.item, m = st.model, out = { labels: {}, cost: st.labelCost || {}, wheels: [], segs: [], ring: null, driver: item.driver.axle, target: item.target, fs: st.fs, vb: st.vb };
      out.leaders = {};
      Object.keys(st.labels).forEach(function (k) { var ln = st.labels[k].querySelector('line.mx-leader'); if (ln) out.leaders[k] = [+ln.getAttribute('x1'), +ln.getAttribute('y1'), +ln.getAttribute('x2'), +ln.getAttribute('y2')]; });
      Object.keys(st.labels).forEach(function (k) { var r = st.labels[k].querySelector('rect'); out.labels[k] = [+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height')]; });
      item.wheels.forEach(function (w) { var a = m.axles[w.axle]; out.wheels.push({ axle: w.axle, x: a.x, y: a.y, R: w.r + TOOTH }); });
      item.belts.forEach(function (b) { var A = m.wheels[b.a], B = m.wheels[b.b], pa = m.axles[A.axle], pb = m.axles[B.axle]; lib.beltRuns(pa.x, pa.y, A.r, pb.x, pb.y, B.r, b.crossed).forEach(function (rr) { out.segs.push(rr); }); });
      if (item.rope) { var dw = m.wheels[item.rope.wheel], ta = m.axles[dw.axle]; out.segs.push([item.rope.weight[0], ta.y, item.rope.weight[0], item.rope.weight[1]]); out.weight = item.rope.weight; }
      return out;
    },
  });
})(window.PX);
