/* EX-19 Form (DAT-style format): view (DOM and SVG; ARCHITECTURE.md §6). layout 'stem+options'.
   The stem is the flat pattern (fold lines dashed on the starter band, drawn plain like cut edges from
   the plain kind on, version 3); options are SVG pictures of
   solids (orthographic, flat tones by face direction, outlines; faces painted in lib.drawOrder, far
   first, since an L-, T- or U-prism can hide part of a face behind another). The pattern and the solids
   share one scale (px per unit), so sizes compare directly. Marks: a darker tone plus a hatch;
   a half mark shades one side of a diagonal. Never colour alone.
   Show me (ctx.play steps, from the grading model: lib.matchings and lib.possible give the face
   map): a landmark face (a mark the right solid shows) is numbered in the pattern and in the solid,
   then its neighbours; after a wrong pick, the face that cannot be marked so (or the mirror image)
   is marked in that solid and in the pattern, or, for a wrong size, the edge that differs is marked
   in both. Every step's enter() sets its full state. The Watch (v1.2) runs the card's three steps
   with three captions (each waits for a tap in the player): sizes, the shaded face and its
   neighbours, then the check, with the other wrong solids crossed out, the fold-up and the answer;
   a worked example of a half mark shows its corner, the mirror image and the solid that keeps it.
   Fold-up (O51, v1.2): after the landmark steps the pattern itself folds up about its hinges
   (lib.fold with a fold fraction, the validator's own folding), seen at a slant, then turns to the
   right solid's pose and size, so it lands on the picture of that solid. Drawn in its own SVG
   layer over the pattern (depth-sorted faces; marks only on the outside).
   Try 1 (ctx.assist = { letters: true }): the faces that share an edge with the shaded face once
   folded are lettered in the pattern, the second step of the card "Shape, then one landmark" done. */
(function (PX) {
  'use strict';

  var win = window, timing = PX.core.timing, U = PX.util, h = PX.ui.h, SV = PX.core.svg;
  var def = PX.ex.get('form'), lib = def.lib;
  var st = null, uid = 0;
  var RIGHT = [0.8660254038, 0, -0.5];

  function learn() { return PX.ex.learn('form') || {}; }
  // Options are lettered A–D (CONTRACT-v1.2 W1, the format's own naming); faces in show me are numbered.
  function nm(i) { return PX.ui.optionName ? PX.ui.optionName(i, true) : String(i + 1); }
  function cap(key, vars) {
    var s = String((learn().captions || {})[key] || '');
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  /* ---------- projection of an option ---------- */
  function project(o) {
    var M = lib.viewMatrix(o.view), dir = lib.VIEWS[o.view.el || 0], rt = lib.RIGHTS ? lib.RIGHTS[o.view.el || 0] : RIGHT, up = cross(dir, rt);
    var P = o.solid.verts.map(function (v) { var w = lib.mvec(M, v); return [dot(w, rt), -dot(w, up)]; });
    var faces = o.solid.faces.map(function (F, f) {
      var n = lib.mvec(M, lib.faceNormal(o.solid, f)), c = dot(n, dir);
      return { f: f, c: c, light: dot(n, [0.32, 0.86, 0.4]), pts: F.map(function (i) { return P[i]; }) };
    });
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    P.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    return { faces: faces, box: [x0, y0, x1, y1], P: P };
  }
  function tone(light) { return light >= 0.7 ? 'px-fig-top' : light >= 0.25 ? 'px-fig-side' : 'px-fig-far'; }
  // A hatch pattern in user units; set(pitch) resizes it (the options' pitch follows their drawn size).
  function hatchDefs(svg, pitch) {
    var id = 'fm-hatch-' + (++uid), defs = SV.el('defs'), pat = SV.el('pattern', { id: id, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    var rect = SV.el('rect', { x: 0, y: 0, class: 'fm-hatch-bg' }), line = SV.el('line', { x1: 0, y1: 0, x2: 0, class: 'fm-hatch-line' });
    function set(p) { SV.attrs(pat, { width: p, height: p }); SV.attrs(rect, { width: p, height: p }); SV.attrs(line, { y2: p }); line.setAttribute('style', 'stroke-width:' + (p * 0.42).toFixed(3)); }
    set(pitch);
    pat.appendChild(rect); pat.appendChild(line);
    defs.appendChild(pat);
    svg.appendChild(defs);
    return { url: 'url(#' + id + ')', set: set };
  }
  // The marked part of a face (a polygon), or null.
  function markPoly(pts, mark) {
    if (!mark) return null;
    if (typeof mark !== 'object') return pts;
    return [pts[mark.h % 4], pts[(mark.h + 1) % 4], pts[(mark.h + 2) % 4]];
  }

  /* ---------- the pattern ---------- */
  function netBox(net) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    net.forEach(function (n) { n.poly.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, -p[1]); y1 = Math.max(y1, -p[1]); }); });
    return [x0, y0, x1, y1];
  }
  function drawNet(item) {
    var svg = st.svg, Wpx = Math.max(1, st.stage.clientWidth), Hpx = Math.max(1, st.stage.clientHeight), b = netBox(item.net), top = 22;
    PX.ui.clear(svg);
    var k = st.k, w = Wpx / k, hh = (Hpx - top) / k, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    SV.attrs(svg, { viewBox: [cx - w / 2, cy - hh / 2 - top / k, w, hh + top / k] });
    var fill = hatchDefs(svg, 5 / k).url, byFace = {};
    st.netG = {};
    item.net.forEach(function (n) { byFace[n.face] = n; });
    var g = SV.el('g', { class: 'fm-net' });
    item.net.forEach(function (n) {
      var pts = n.poly.map(function (p) { return [p[0], -p[1]]; }), fg = SV.el('g', { class: 'fm-netface' });
      fg.appendChild(SV.el('path', { d: SV.pathData(pts, true), class: 'fm-face' }));
      var mp = markPoly(pts, item.marks[n.face]);
      if (mp) fg.appendChild(SV.el('path', { d: SV.pathData(mp, true), class: 'fm-mark', style: 'fill:' + fill }));
      g.appendChild(fg);
      st.netG[n.face] = { g: fg, pts: pts };
    });
    // edges: a fold line where a face hangs from its parent, a cut edge elsewhere
    var folds = [], cuts = [];
    item.net.forEach(function (n) {
      var F = item.solid.faces[n.face];
      for (var i = 0; i < F.length; i++) {
        var a = F[i], c = F[(i + 1) % F.length], isFold = false;
        if (n.hinge && ((n.hinge[0] === a && n.hinge[1] === c) || (n.hinge[0] === c && n.hinge[1] === a))) isFold = true;
        item.net.forEach(function (m) { if (m.parent === n.face && m.hinge && ((m.hinge[0] === a && m.hinge[1] === c) || (m.hinge[0] === c && m.hinge[1] === a))) isFold = 'child'; });
        var seg = [[n.poly[i][0], -n.poly[i][1]], [n.poly[(i + 1) % F.length][0], -n.poly[(i + 1) % F.length][1]]];
        if (isFold === true) folds.push(seg); else if (!isFold) cuts.push(seg);
      }
    });
    function segsD(list) { return list.map(function (s) { return 'M' + SV.pathData(s).slice(1); }).join(''); }
    g.appendChild(SV.el('path', { d: segsD(cuts), class: 'fm-cut' }));
    // version 3: from the plain kind on (the test's range) fold lines are drawn like cut edges; the
    // generator keeps every cut on the outline, so a line inside the pattern always folds
    st.foldPath = SV.el('path', { d: segsD(folds), class: 'fm-fold' + (lib.plainFolds(item) ? ' fm-fold--plain' : '') });
    g.appendChild(st.foldPath);
    svg.appendChild(g);
    st.netLabels = SV.el('g', { class: 'fm-labels' });
    svg.appendChild(st.netLabels);
  }

  /* ---------- options ---------- */
  function newItem(item) {
    if (st.optItem === item) return;
    st.optItem = item;
    st.opts = [];
    st.proj = item.options.map(project);
    var E = 0;
    st.proj.forEach(function (p) { E = Math.max(E, p.box[2] - p.box[0], p.box[3] - p.box[1]); });
    st.E = E * 1.12;
    var b = netBox(item.net), Wpx = Math.max(1, st.stage.clientWidth), Hpx = Math.max(1, st.stage.clientHeight - 22);
    var kNet = Math.min(Wpx / ((b[2] - b[0]) * 1.08), Hpx / ((b[3] - b[1]) * 1.08));
    st.k = Math.min(kNet, 60); // px per unit in the pattern; the solids use it too (max-width below)
  }
  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    var o = item.options[i], P = st.proj[i], cx = (P.box[0] + P.box[2]) / 2, cy = (P.box[1] + P.box[3]) / 2, E = st.E;
    // 1.4: the plain look named on the picture itself too, so a copy of it (the player's Enlarge sheet) keeps it
    var svg = SV.el('svg', { viewBox: [cx - E / 2, cy - E / 2, E, E], class: 'fm-opt-svg' + (lib.plainFolds(item) ? ' is-plain' : ''), 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    var hatch = hatchDefs(svg, 5 / st.k), fill = hatch.url, g = SV.el('g', { class: 'fm-solid' }), faces = {};
    // painted far first (lib.drawOrder: on L-, T- and U-prisms a face may hide part of another)
    lib.drawOrder(o.solid, o.view).map(function (f) { return P.faces[f]; }).forEach(function (f) {
      var fg = SV.el('g');
      fg.appendChild(SV.el('path', { d: SV.pathData(f.pts, true), class: 'px-fig-face ' + tone(f.light) }));
      var mp = markPoly(f.pts, o.marks[f.f]);
      if (mp) fg.appendChild(SV.el('path', { d: SV.pathData(mp, true), class: 'fm-mark', style: 'fill:' + fill }));
      fg.appendChild(SV.el('path', { d: SV.pathData(f.pts, true), class: 'fm-edge' }));
      g.appendChild(fg);
      faces[f.f] = { g: fg, pts: f.pts };
    });
    svg.appendChild(g);
    var labels = SV.el('g', { class: 'fm-labels' });
    svg.appendChild(labels);
    svg.style.maxWidth = Math.round(E * st.k) + 'px';
    var tag = h('span.ex-tag', { hidden: true });
    el.appendChild(h('span.ex-opt.fm-opt-cell' + (lib.plainFolds(item) ? '.is-plain' : ''), svg, tag));
    st.opts[i] = { el: el, svg: svg, faces: faces, labels: labels, tag: tag, hatch: hatch };
  }
  // The hatch keeps a 5 px pitch however small an option is drawn (R3 §8.6: at least 4 px).
  function fitHatches() {
    st.opts.forEach(function (o) {
      if (!o) return;
      var r = o.svg.getBoundingClientRect(), w = Math.min(r.width, r.height); // the square viewBox fits the smaller side
      if (w > 0) o.hatch.set(5 * st.E / w);
    });
  }
  function optionLabel(item, i) { return 'Solid ' + nm(i); }
  function gridCols() { return 4; }

  /* ---------- mount, present, reveal ---------- */
  function describe(item) {
    var n = item.marks.filter(function (x) { return x; }).length;
    var tag = item.elite ? 'Elite item' + (lib.belowOf(item.elite) ? ', the solids seen from below' : '') + '. ' : ''; // 1.4
    return tag + 'A flat pattern of ' + item.net.length + ' faces' + (n ? ' with ' + n + ' marked' : ', none marked') + '; ' + (lib.plainFolds(item) ? 'every line inside it folds' : 'dashed lines fold') + '. Which of four pictured solids, A to D, each turned its own way, folds from it?';
  }
  function mount(ctx) {
    var root = h('div.fm-stem'), stage = h('div.ex-stage.fm-stage');
    var svg = SV.el('svg', { class: 'fm-svg', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    var label = h('span.ex-label.fm-label', 'Pattern');
    var foldSvg = SV.el('svg', { class: 'fm-foldup', 'aria-hidden': 'true', focusable: 'false' });
    foldSvg.style.display = 'none';
    // 1.4: an elite item says so on the stage (a word, never colour alone; css/elite.css), clear of the pattern (the
    // view keeps the stage's top strip for the labels)
    var eliteTag = h('span.ex-elite-tag', { hidden: true, 'aria-hidden': 'true' }, 'Elite');
    stage.appendChild(svg); stage.appendChild(foldSvg); stage.appendChild(label); stage.appendChild(eliteTag);
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), verdict = h('div.ex-verdict.fm-verdict', { hidden: true, role: 'status' }), desc = h('p.px-sr');
    root.appendChild(stage);
    root.appendChild(h('div.fm-under', caption, verdict));
    root.appendChild(desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, svg: svg, foldSvg: foldSvg, label: label, eliteTag: eliteTag, caption: caption, verdict: verdict, desc: desc, item: null, optItem: null, opts: [], k: 30 };
  }
  function present(item, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    st.item = item;
    st.root.classList.remove('is-revealed');
    // the format's plain line drawing from the plain kind on (CONTRACT-v1.2 W2): white faces, ink lines,
    // marked faces in one flat tone with the hatch, on the white plate; the starter band keeps its tones
    st.root.classList.toggle('is-plain', lib.plainFolds(item));
    st.svg.classList.toggle('is-plain', lib.plainFolds(item)); // 1.4: on the picture too, for the Enlarge sheet's copy
    st.verdict.hidden = true;
    st.caption.textContent = '';
    st.eliteTag.hidden = !item.elite;
    // 1.4 (a fresh player read a picture from below as one from above): the tag says so on level 6, the same for every option
    st.eliteTag.textContent = item.elite && lib.belowOf(item.elite) ? 'Elite · from below' : 'Elite';
    st.desc.textContent = describe(item);
    drawNet(item);
    showFold(false);
    if (ctx && ctx.assist && ctx.assist.letters) { letterNeighbours(item); st.caption.textContent = cap('assist'); }
    if (ctx && ctx.assist && ctx.assist.half) { dotHalfCorner(item); st.caption.textContent = cap('assistHalf'); }
    fitHatches();
    return timing.nextPaint();
  }
  // Try 3's first look at a half mark: its shaded corner dotted in the pattern (which way it is turned).
  function dotHalfCorner(item) {
    item.net.forEach(function (n) {
      var m = item.marks[n.face], g = st.netG[n.face];
      if (!m || typeof m !== 'object' || !g) return;
      var c = g.pts[(m.h + 1) % 4], q = centroid(g.pts), r = 6 / st.k;
      st.netLabels.appendChild(SV.el('circle', { cx: c[0] + (q[0] - c[0]) * 0.18, cy: c[1] + (q[1] - c[1]) * 0.18, r: r, class: 'fm-corner' }));
    });
  }
  // Try 1's step done: the faces that meet the shaded face once folded, lettered where they lie in the
  // pattern (they need not touch it there).
  function letterNeighbours(item) {
    var f0 = item.marks.indexOf(1), letters = '1234567', n = 0, size = 15 / st.k;
    if (f0 < 0) return;
    lib.adjacency(item.solid).forEach(function (e) {
      var o = e.f === f0 ? e.g : e.g === f0 ? e.f : -1, nf = o >= 0 ? st.netG[o] : null;
      if (nf && n < letters.length) label(st.netLabels, nf.pts, letters[n++], size);
    });
  }
  var WHY = { shape: 'Wrong size', other: 'Other shape', marks: 'Marks do not fit', mirror: 'Mirror image' };
  // A wrong solid of another kind (the plain kind's foils; published as 'shape', a wrong shape or size).
  function isOther(item, i) { var o = item.options[i]; return o.kind === 'shape' && o.solid.kind !== item.solid.kind; }
  function reveal(item, response, result, ctx) {
    if (!st) return Promise.resolve();
    st.root.classList.add('is-revealed');
    st.opts.forEach(function (o, i) {
      if (!o) return;
      o.tag.textContent = i === item.key ? '✓ Folds from it' : WHY[isOther(item, i) ? 'other' : item.options[i].kind] || 'Does not fold';
      o.tag.setAttribute('data-kind', i === item.key ? 'key' : 'foil');
      o.tag.hidden = false;
    });
    st.verdict.textContent = '✓ Solid ' + nm(item.key);
    st.verdict.setAttribute('data-kind', 'key');
    st.verdict.hidden = false;
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  /* ---------- show me ---------- */
  function faceKey(F) { return F.slice().sort(function (a, b) { return a - b; }).join(','); }
  // The face map (option face → solid face) of the turn that best fits option i's seen marks, and
  // the seen faces that still contradict the pattern under it.
  function bestMap(item, i) {
    var S = item.solid, o = item.options[i], O = o.solid, seen = lib.seenFaces(O, o.view), idx = {}, best = null;
    O.faces.forEach(function (G, g) { idx[faceKey(G)] = g; });
    lib.matchings(S, O).forEach(function (map) {
      var back = {};
      S.faces.forEach(function (F, f) { back[idx[faceKey(F.map(function (v) { return map[v]; }))]] = f; });
      var bad = seen.filter(function (g) {
        var f = back[g], a = item.marks[f], b = o.marks[g];
        if (typeof a !== 'object' || typeof b !== 'object') return a !== b;
        return faceKey(lib.halfSet(S.faces[f], a.h).map(function (v) { return map[v]; })) !== faceKey(lib.halfSet(O.faces[g], b.h));
      });
      if (!best || bad.length < best.bad.length) best = { back: back, bad: bad, seen: seen };
    });
    return best;
  }
  function centroid(pts) { var x = 0, y = 0; pts.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / pts.length, y / pts.length]; }
  // plain (v1.2 O54, on the solids): the letter with a halo and no disc, so the face's mark shows around it;
  // placed: the centres of the letters already on that solid, which a new one moves away from (thin faces)
  function label(group, pts, text, size, kind, plain, placed) {
    var c = centroid(pts);
    if (placed) {
      for (var t = 0; t < 3; t++) {
        var moved = false;
        placed.forEach(function (p) {
          var dx = c[0] - p[0], dy = c[1] - p[1], d = Math.sqrt(dx * dx + dy * dy), min = size * 0.95;
          if (d >= min) return;
          if (d < 1e-6) { dx = 0; dy = 1; d = 1; }
          c = [p[0] + dx / d * min, p[1] + dy / d * min]; moved = true;
        });
        if (!moved) break;
      }
      placed.push(c);
    }
    var g = SV.el('g', { class: 'fm-tag' + (kind ? ' fm-tag--' + kind : '') + (plain ? ' fm-tag--plain' : '') });
    if (!plain) g.appendChild(SV.el('circle', { cx: c[0], cy: c[1], r: size * 0.78 }));
    g.appendChild(SV.text(c[0], c[1], text, { style: 'font-size:' + size.toFixed(3) + 'px' }));
    group.appendChild(g);
  }
  // A letter's size on solid i, in its units: 13 px on the screen on a phone's small solid, up to 15 px
  function optLetter(i) { var r = st.opts[i].svg.getBoundingClientRect(), side = Math.max(1, Math.min(r.width, r.height)); return st.E / side * Math.max(13, Math.min(15, side * 0.12)); }
  function clearMarks() {
    showFold(false);
    lightFolds(false);
    PX.ui.clear(st.netLabels);
    st.opts.forEach(function (o, j) {
      if (!o) return;
      PX.ui.clear(o.labels);
      var b = o.el.closest ? o.el.closest('.px-choice') : null;
      if (b) b.classList.remove('ex-focus');
      Object.keys(o.faces).forEach(function (f) { o.faces[f].g.classList.remove('is-pointed'); });
      void j;
    });
    Object.keys(st.netG || {}).forEach(function (f) { st.netG[f].g.classList.remove('is-pointed'); });
  }
  // The worked example of the plain kind: the fold lines lit (every line inside the pattern folds).
  function lightFolds(on) { if (st && st.foldPath) st.foldPath.classList.toggle('is-lit', !!on); }
  // A face of solid i whose shape the pattern does not have (the most clearly seen), or -1.
  function oddFace(item, i) {
    var keys = {}, o = item.options[i], c = lib.facing(o.solid, o.view), best = -1;
    item.solid.faces.forEach(function (_, f) { keys[lib.shapeKey(item.solid, f)] = 1; });
    o.solid.faces.forEach(function (_, g) { if (c[g] > 0 && !keys[lib.shapeKey(o.solid, g)] && (best < 0 || c[g] > c[best])) best = g; });
    return best;
  }
  function crossOdd(item, i) {
    var g = oddFace(item, i), of = g >= 0 && st.opts[i] ? st.opts[i].faces[g] : null;
    if (of) { label(st.opts[i].labels, of.pts, '✗', optLetter(i), 'bad', true); of.g.classList.add('is-pointed'); }
  }
  function focusOption(i) { var b = st.opts[i] && st.opts[i].el.closest ? st.opts[i].el.closest('.px-choice') : null; if (b) b.classList.add('ex-focus'); }
  // Faces f of the solid (with letters) shown in the pattern and, through the map, in option i.
  function tagFaces(item, i, map, list, kind) {
    var sNet = 15 / st.k, sOpt = optLetter(i), placed = [];
    list.forEach(function (x) {
      var n = st.netG[x.f];
      if (n) { label(st.netLabels, n.pts, x.t, sNet, kind); n.g.classList.add('is-pointed'); }
      var g = null;
      Object.keys(map.back).forEach(function (k) { if (map.back[k] === x.f) g = +k; });
      var of = g !== null ? st.opts[i].faces[g] : null;
      if (of) { label(st.opts[i].labels, of.pts, x.t, sOpt, kind, true, placed); of.g.classList.add('is-pointed'); }
    });
  }
  // The edge of a wrong-size solid that differs most from the pattern's, preferring one on a face the
  // picture shows clearly (vertex ids match: the same kind of solid built with another size).
  function changedEdge(item, i) {
    var S = item.solid, o = item.options[i], O = o.solid, c = lib.facing(O, o.view), best = null;
    function d(s0, a, b) { var p = s0.verts[a], q = s0.verts[b]; return Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]) + (p[2] - q[2]) * (p[2] - q[2])); }
    lib.adjacency(O).forEach(function (e) {
      var lo = d(O, e.a, e.b), ls = d(S, e.a, e.b), seen = Math.max(c[e.f], c[e.g]);
      if (Math.abs(lo - ls) < 0.05 || seen <= 0) return;
      var score = (seen >= lib.SEEN ? 10 : 0) + Math.abs(lo - ls) / Math.max(lo, ls);
      if (!best || score > best.score) best = { a: e.a, b: e.b, f: e.f, g: e.g, longer: lo > ls, score: score };
    });
    return best;
  }
  // That edge marked (thick dots) in solid i and wherever it lies in the pattern.
  function markEdge(item, i, e) {
    var P = st.proj[i].P;
    st.opts[i].labels.appendChild(SV.el('path', { d: 'M' + SV.pathData([P[e.a], P[e.b]]).slice(1), class: 'fm-edge-hl' }));
    [e.f, e.g].forEach(function (f) {
      var n = st.netG[f], F = item.solid.faces[f], ia = F.indexOf(e.a), ib = F.indexOf(e.b);
      if (!n || ia < 0 || ib < 0) return;
      st.netLabels.appendChild(SV.el('path', { d: 'M' + SV.pathData([n.pts[ia], n.pts[ib]]).slice(1), class: 'fm-edge-hl' }));
    });
  }
  // Why foil i does not fold from the pattern: the wrong size (the edge that differs, marked in both
  // places), or a face whose mark cannot look like that (✗ in the solid and in the pattern).
  function whyStep(item, i, ms) {
    var o = item.options[i];
    if (isOther(item, i)) {
      var odd = oddFace(item, i);
      return { ms: ms, caption: cap(odd >= 0 ? 'whyOther' : 'whyOtherAny', { n: nm(i), f: '✗' }), enter: function () { clearMarks(); focusOption(i); crossOdd(item, i); } };
    }
    if (o.kind === 'shape') {
      var e = changedEdge(item, i);
      return { ms: ms, caption: e ? cap('whyShape', { n: nm(i), dir: e.longer ? 'longer' : 'shorter' }) : cap('whyShapeAny', { n: nm(i) }), enter: function () { clearMarks(); focusOption(i); if (e) markEdge(item, i, e); } };
    }
    var pm = bestMap(item, i), g = pm && pm.bad.length ? pm.bad[0] : -1;
    return {
      ms: ms, caption: cap(o.kind === 'mirror' ? 'whyMirror' : 'whyMarks', { n: nm(i), f: '✗' }),
      enter: function () {
        clearMarks(); focusOption(i);
        if (pm && g >= 0) {
          var of = st.opts[i].faces[g], nf = st.netG[pm.back[g]];
          if (of) { label(st.opts[i].labels, of.pts, '✗', optLetter(i), 'bad', true); of.g.classList.add('is-pointed'); }
          if (nf) { label(st.netLabels, nf.pts, '✗', 15 / st.k, 'bad'); nf.g.classList.add('is-pointed'); }
        }
      },
    };
  }
  // Step 1 of the card on the item: every wrong-size solid with the edge that differs marked in it and
  // in the pattern.
  function markSizes(item) {
    item.options.forEach(function (o, i) { if (i !== item.key && o.kind === 'shape' && !isOther(item, i)) { var e = changedEdge(item, i); if (e) markEdge(item, i, e); } });
  }
  // The Watch (v1.2, fresh-player tests: every caption waits for a tap, so few of them): the card's
  // three steps on the starter item, the third ending in the fold-up and back on the answer. A
  // worked example of a half mark (any item that has one) shows only what is new: the half mark's
  // corner, the mirror image it rules out, and the solid that keeps it.
  function demoList(item) {
    return hasHalf(item) || isPlain(item) ? steps(item, null, 'example') : steps(item, null, 'watch');
  }
  function hasHalf(item) { return item.marks.some(function (m) { return m && typeof m === 'object'; }); }
  function isPlain(item) { return !item.marks.some(function (m) { return m; }); }

  /* ---------- the fold-up (O51) ---------- */
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function unit3(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mat3(rows) { return [rows[0][0], rows[0][1], rows[0][2], rows[1][0], rows[1][1], rows[1][2], rows[2][0], rows[2][1], rows[2][2]]; }
  function mm3(A, B) { var C = []; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) C.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return C; }
  function mv3(M, v) { return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]]; }
  // rotation matrix ↔ unit quaternion [w, x, y, z], and slerp between two rotations
  function quatOf(m) {
    var t = m[0] + m[4] + m[8], q;
    if (t > 0) { var s0 = Math.sqrt(t + 1) * 2; q = [s0 / 4, (m[7] - m[5]) / s0, (m[2] - m[6]) / s0, (m[3] - m[1]) / s0]; }
    else if (m[0] > m[4] && m[0] > m[8]) { var s1 = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [(m[7] - m[5]) / s1, s1 / 4, (m[1] + m[3]) / s1, (m[2] + m[6]) / s1]; }
    else if (m[4] > m[8]) { var s2 = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[2] - m[6]) / s2, (m[1] + m[3]) / s2, s2 / 4, (m[5] + m[7]) / s2]; }
    else { var s3 = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[3] - m[1]) / s3, (m[2] + m[6]) / s3, (m[5] + m[7]) / s3, s3 / 4]; }
    return q;
  }
  function matOf(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  }
  function slerpM(A, B, t) {
    var a = quatOf(A), b = quatOf(B), d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map(function (x) { return -x; }); d = -d; }
    var q;
    if (d > 0.9995) q = a.map(function (x, i) { return x + (b[i] - x) * t; });
    else { var th = Math.acos(d), sa = Math.sin((1 - t) * th) / Math.sin(th), sb = Math.sin(t * th) / Math.sin(th); q = a.map(function (x, i) { return x * sa + b[i] * sb; }); }
    var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return matOf(q.map(function (x) { return x / l; }));
  }
  function camRows(v) { var r = unit3([v[2], 0, -v[0]]); return mat3([r, cross(v, r), v]); } // right, up, toward the viewer
  var SLANT = unit3([0.38, 0.42, 0.82]);
  // The fold's geometry: the folded corners carried onto the solid by a turn (frames on the three
  // corners spanning the largest triangle), the cameras before, at a slant and as the right solid's
  // picture, and the centres to turn about.
  function foldModel(item) {
    var S = item.solid, pts = lib.fold(item), where = {}, key = item.options[item.key], V = S.verts, best = -1, a = 0, b = 1, c = 2;
    if (typeof pts === 'string') return null;
    S.faces.forEach(function (F, f) { F.forEach(function (v, i) { where[v] = pts[f][i]; }); });
    for (var i = 0; i < V.length; i++) for (var j = i + 1; j < V.length; j++) for (var k = j + 1; k < V.length; k++) {
      var ar = Math.sqrt(dot(cross(sub3(V[j], V[i]), sub3(V[k], V[i])), cross(sub3(V[j], V[i]), sub3(V[k], V[i]))));
      if (ar > best) { best = ar; a = i; b = j; c = k; }
    }
    function frame(p, q, r) { var e1 = unit3(sub3(q, p)), e2 = unit3(cross(sub3(q, p), sub3(r, p))); return mat3([e1, e2, cross(e2, e1)]); }
    var Fw = frame(where[a], where[b], where[c]), Fs = frame(V[a], V[b], V[c]);
    var R = mm3([Fs[0], Fs[3], Fs[6], Fs[1], Fs[4], Fs[7], Fs[2], Fs[5], Fs[8]], Fw); // Fsᵀ · Fw: folded → solid
    var dir = lib.VIEWS[key.view.el || 0], rt = lib.RIGHTS ? lib.RIGHTS[key.view.el || 0] : RIGHT, up = cross(dir, rt), Mv = lib.viewMatrix(key.view);
    var C2 = mm3(mm3(mat3([rt, up, dir]), Mv), R);
    var nb = netBox(item.net), netC = [(nb[0] + nb[2]) / 2, -(nb[1] + nb[3]) / 2, 0], solidC = [0, 0, 0];
    S.verts.forEach(function (_, v) { solidC = [solidC[0] + where[v][0] / V.length, solidC[1] + where[v][1] / V.length, solidC[2] + where[v][2] / V.length]; });
    return { C0: [1, 0, 0, 0, 1, 0, 0, 0, 1], C1: camRows(SLANT), C2: C2, netC: netC, solidC: solidC };
  }
  function showFold(on) {
    if (!st || !st.foldSvg) return;
    st.foldSvg.style.display = on ? '' : 'none';
    st.svg.style.opacity = on ? '0.12' : '';
  }
  // The pattern folded by fraction t, seen through camera rows Q, turned about centre cen; drawn with
  // the outside faces in their tones and marks, the inside pale, far faces first.
  function drawFold(item, fm, t, Q, cen) {
    var svg = st.foldSvg, W = Math.max(1, st.stage.clientWidth), H = Math.max(1, st.stage.clientHeight), top = 22, k = st.k;
    var pts = lib.fold(item, t), ox = W / 2, oy = top + (H - top) / 2;
    if (typeof pts === 'string') return;
    PX.ui.clear(svg);
    SV.attrs(svg, { viewBox: [0, 0, W, H] });
    var fill = hatchDefs(svg, 5).url, list = [];
    item.net.forEach(function (n) {
      var P = pts[n.face].map(function (p) { return mv3(Q, sub3(p, cen)); }), nz = 0, z = 0;
      for (var i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length]; nz += (p[0] - q[0]) * (p[1] + q[1]); z += p[2] / P.length; }
      var nn = unit3(lib.newell(P));
      list.push({ f: n.face, z: z, front: nn[2] > 0, light: dot(nn, [-0.3, 0.6, 0.75]), scr: P.map(function (p) { return [ox + k * p[0], oy - k * p[1]]; }), dep: P });
    });
    if (lib.isNC(item.solid)) { // L-, T- and U-prisms: faces can cover each other, so paint in true depth order
      var at = {}; list.forEach(function (x) { at[x.f] = x; });
      list = lib.orderPolys(list.map(function (x) { return { id: x.f, pts: x.dep }; })).map(function (f) { return at[f]; });
    } else list.sort(function (x, y) { return x.z - y.z; });
    list.forEach(function (x) {
      var g = SV.el('g');
      g.appendChild(SV.el('path', { d: SV.pathData(x.scr, true), class: x.front ? 'px-fig-face ' + tone(x.light) : 'fm-inside' }));
      var mp = x.front ? markPoly(x.scr, item.marks[x.f]) : null;
      if (mp) g.appendChild(SV.el('path', { d: SV.pathData(mp, true), class: 'fm-mark', style: 'fill:' + fill }));
      g.appendChild(SV.el('path', { d: SV.pathData(x.scr, true), class: 'fm-edge' }));
      svg.appendChild(g);
    });
  }
  function lerp3(a, b, e) { return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }
  function foldSteps(item) {
    var fm = foldModel(item), key = item.key;
    if (!fm) return [];
    function ease(x) { return x * x * (3 - 2 * x); }
    // no captions of their own: the fold-up plays under the caption of the step before it
    return [
      { ms: 900, enter: function () { clearMarks(); showFold(true); drawFold(item, fm, 0, fm.C0, fm.netC); },
        update: function (x) { drawFold(item, fm, 0, slerpM(fm.C0, fm.C1, ease(x)), fm.netC); } },
      { ms: 2400, enter: function () { clearMarks(); showFold(true); drawFold(item, fm, 0, fm.C1, fm.netC); },
        update: function (x) { drawFold(item, fm, ease(x), fm.C1, fm.netC); } },
      { ms: 1900, enter: function () { clearMarks(); showFold(true); drawFold(item, fm, 1, fm.C1, fm.netC); },
        update: function (x) { var e = ease(x); drawFold(item, fm, 1, slerpM(fm.C1, fm.C2, e), lerp3(fm.netC, fm.solidC, e)); },
        exit: function () { focusOption(key); } },
    ];
  }
  // The card's steps on an item. mode 'watch': the Watch (three captions); 'example': the worked
  // example of a half mark (three captions); otherwise show me after an answer, at its own pace, ending
  // on why the picked solid is wrong. Uncaptioned steps play under the caption before them.
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function steps(item, response, mode) {
    var key = item.key, picked = typeof response === 'number' && response >= 0 && response < 4 && response !== key ? response : -1;
    var km = bestMap(item, key), S = item.solid, seenS = km ? km.seen.map(function (g) { return km.back[g]; }) : [];
    var land = seenS.filter(function (f) { return item.marks[f]; })[0];
    if (land === undefined) land = seenS[0];
    var nb = [];
    lib.adjacency(S).forEach(function (e) { var o = e.f === land ? e.g : e.g === land ? e.f : -1; if (o >= 0 && seenS.indexOf(o) >= 0 && nb.indexOf(o) < 0) nb.push(o); });
    var letters = '1234567', tags = [{ f: land, t: '1' }].concat(nb.slice(0, 3).map(function (f, j) { return { f: f, t: letters[j + 1] }; }));
    var names = andList(tags.slice(1).map(function (x) { return x.t; }));
    // a half mark (from the pre-1.2 floor on): its shaded corner, dotted in the pattern, and the face
    // pointed in the pattern and in the right solid (note D2 §3.5's mini-demo)
    var half = -1;
    item.marks.forEach(function (m, f) { if (half < 0 && m && typeof m === 'object') half = f; });
    var halfSeen = km && half >= 0 ? km.seen.filter(function (g) { return km.back[g] === half; })[0] : undefined;
    function pointHalf() {
      dotHalfCorner(item);
      if (st.netG[half]) st.netG[half].g.classList.add('is-pointed');
      var of = halfSeen !== undefined && st.opts[key] ? st.opts[key].faces[halfSeen] : null;
      if (of) of.g.classList.add('is-pointed');
    }
    // every wrong solid of the right size, with the face that cannot look like that crossed out; the caption says what
    // the crosses are (fresh-player run f3: nothing said why the last wrong solid was out)
    var crosses = item.options.map(function (o, i) {
      if (i === key || o.kind === 'shape') return null;
      var pm = bestMap(item, i), g = pm && pm.bad.length ? pm.bad[0] : -1;
      return g >= 0 && st.opts[i].faces[g] ? { i: i, g: g } : null;
    }).filter(Boolean);
    function crossOthers() {
      crosses.forEach(function (x) {
        var of = st.opts[x.i].faces[x.g];
        label(st.opts[x.i].labels, of.pts, '✗', optLetter(x.i), 'bad', true); of.g.classList.add('is-pointed');
      });
    }
    var sizes = { ms: 2600, caption: cap('sizes'), enter: function () { clearMarks(); markSizes(item); } };
    var landmark = { ms: 2600, caption: cap(names ? 'landmark' : 'landmarkAlone', { list: names }), enter: function () { clearMarks(); if (km) tagFaces(item, key, km, tags); } };
    var halfStep = half < 0 ? null : { ms: 2800, caption: cap('halfCorner'), enter: function () { clearMarks(); focusOption(key); pointHalf(); } };
    var match = { ms: 2600, caption: cap(names ? 'match' : 'matchAlone', { n: nm(key), list: names, out: crosses.length ? cap('matchOut') : '' }), enter: function () { clearMarks(); focusOption(key); if (km) tagFaces(item, key, km, tags); crossOthers(); } };
    var matchHalf = { ms: 2600, caption: cap('matchHalf', { n: nm(key) }), enter: function () { clearMarks(); focusOption(key); pointHalf(); } };
    // the end of a Watch or worked example: the pattern back, the answer in focus (no wrong solid marked)
    var rest = { ms: 700, enter: function () { clearMarks(); focusOption(key); if (mode === 'example') pointHalf(); else if (km) tagFaces(item, key, km, tags); } };
    var list;
    if (isPlain(item)) return plainSteps(item, picked, mode);
    if (mode === 'example') {
      var mirror = -1;
      item.options.forEach(function (o, i) { if (i !== key && o.kind === 'mirror' && mirror < 0) mirror = i; });
      // numbered on their own (1/3 the half mark, 2/3 the mirror image, 3/3 the solid that keeps it), so the
      // example does not seem to start at the card's second step (fresh-player rerun)
      var exHalf = halfStep ? Object.assign({}, halfStep, { caption: cap('exHalf') }) : null;
      var exMirror = mirror >= 0 ? Object.assign({}, whyStep(item, mirror, 2800), { caption: cap('exMirror', { n: nm(mirror), f: '✗' }) }) : null;
      var exMatch = Object.assign({}, matchHalf, { caption: cap('exMatch', { n: nm(key) }) });
      list = [exHalf, exMirror, exMatch].concat(foldSteps(item), [rest]);
    } else if (mode === 'watch') {
      list = [sizes, landmark, halfStep, match].concat(foldSteps(item), [rest]);
    } else {
      list = [sizes, landmark, halfStep, match].concat(foldSteps(item));
      if (picked >= 0) list.push(whyStep(item, picked, 3000));
    }
    return list.filter(Boolean);
  }

  // The plain kind (version 3): no marks, so shapes and then sizes decide. Show me and the Watch: 1/3 the
  // solids of another kind (a face the pattern lacks crossed out), 2/3 the wrong sizes (the edge that
  // differs), 3/3 the solid left, then the fold-up. The worked example: 1/3 the fold lines lit (every
  // line inside the pattern folds), 2/3 both checks at once, 3/3 the solid left.
  function plainSteps(item, picked, mode) {
    var key = item.key, other = item.options.some(function (o, i) { return isOther(item, i); });
    function outShapes() { item.options.forEach(function (o, i) { if (isOther(item, i)) crossOdd(item, i); }); }
    var shapes = { ms: 2600, caption: cap(other ? 'plainShape' : 'plainShapeAll'), enter: function () { clearMarks(); outShapes(); } };
    var sizes = { ms: 2600, caption: cap('plainSize'), enter: function () { clearMarks(); markSizes(item); } };
    var match = { ms: 2600, caption: cap('plainMatch', { n: nm(key) }), enter: function () { clearMarks(); focusOption(key); } };
    var rest = { ms: 700, enter: function () { clearMarks(); focusOption(key); } };
    if (mode === 'example') {
      return [
        { ms: 2800, caption: cap('exLines'), enter: function () { clearMarks(); lightFolds(true); } },
        { ms: 2800, caption: cap(other ? 'exOut' : 'exOutSizes'), enter: function () { clearMarks(); outShapes(); markSizes(item); } },
        Object.assign({}, match, { caption: cap('exPlainMatch', { n: nm(key) }) }),
      ].concat(foldSteps(item), [rest]);
    }
    var list = [shapes, sizes, match].concat(foldSteps(item));
    if (mode === 'watch') list.push(rest);
    else if (picked >= 0) list.push(whyStep(item, picked, 3000));
    return list;
  }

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
  function revealStage(ctx) {
    try {
      var r = st.stage.getBoundingClientRect(), vh = win.innerHeight || 640;
      if (r.top < 0 || r.bottom > vh) st.stage.scrollIntoView({ block: 'start', behavior: ctx && (ctx.fast || ctx.reducedMotion) ? 'auto' : 'smooth' });
    } catch (e) { /* not fatal */ }
  }
  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    revealStage(ctx);
    return play(steps(item, response), ctx, { name: 'show-me' });
  }
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    revealStage(ctx);
    return play(demoList(item), ctx, { name: 'demo', caption: caption || null }).then(function () { if (st) st.caption.textContent = ''; });
  }
  function unmount() {
    if (!st) return;
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('form', {
    layout: 'stem+options',
    optionKeys: 'letters', // solids A–D (CONTRACT-v1.2 W1)
    css: true,
    mount: mount, present: present, drawOption: drawOption, optionLabel: optionLabel, gridCols: gridCols,
    reveal: reveal, showMe: showMe, demo: demo, unmount: unmount,
    steps: function (item, response) { return st && st.item === item ? steps(item, response) : []; },
    demoSteps: function (item) { return st && st.item === item ? demoList(item) : []; },
  });
})(window.PX);
