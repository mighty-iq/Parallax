/* EX-02 Rotate: view (DOM and 3D through PX.core.stage3d; ARCHITECTURE.md §6).
   layout 'stem+options': the player draws the choice grid (samediff: Same / Mirror; pick: four
   figure thumbnails), calls drawOption for every option in the ready phase (grid laid out but
   hidden), then present, and shows the grid in the same frame as the stem.
   - Everything is drawn from the item's model (cells + quaternions, def.lib): what is graded is
     what is shown, and show-me turns exactly the reference into the option's orientation.
   - Thumbnails are stage3d snapshots made in drawOption (ready phase), never while the answer
     clock runs; the stem is one live canvas (two scissor tiles for samediff).
   - showMe / demo build a list of steps and hand them to ctx.play(steps, opts), the player's
     step runner (Pause, Step, Replay, fast, reduced motion; tests/dev/harness.js has the
     reference implementation). Without ctx.play a minimal runner without controls is used.
   - Extra view fields: needs 'webgl' (the player shows the reason instead of a crash when 3D
     is unavailable), optionLabel(item, i) for the grid's accessible names, gridCols(item).
   - 1.4 figure kinds (docs/dev/v1.4/VARIETY.md; item.kind): the same layout and steps; a kind's figure is drawn from
     the same model as its checks (tubes: lib.tubeSamples, a tube through the samples with rounded ends and a dark
     rim, one piece per cell so show-me can highlight cells). The root's data-variant is the answer format (samediff
     or pick, which css/ex.css lays out), data-kind the kind. */
(function (PX) {
  'use strict';

  var win = window, T = win.THREE, S3 = PX.core.stage3d, timing = PX.core.timing, U = PX.util;
  var h = PX.ui.h;
  var def = PX.ex.get('rotate'), lib = def.lib;
  var st = null; // the mounted view's state (the player mounts one exercise at a time)

  function learn() { return PX.ex.learn('rotate') || {}; }
  // a caption 'key.<kind>' replaces 'key' for a figure kind's items (learn.js)
  function cap(key, n, kind) {
    var c = learn().captions || {}, k = kind && c[key + '.' + kind] ? key + '.' + kind : key;
    return String(c[k] || '').replace('{n}', n);
  }
  // the answer format: same or mirror (two figures) or pick (a reference and options), whatever the figure kind
  function sd(item) { return item.answer === 'yesno'; }

  /* ---------- tiles: a scene, a camera and the figure groups ---------- */

  function tile() {
    var scene = new T.Scene();
    scene.background = S3.colors().ground.clone();
    S3.lights(scene);
    return { scene: scene, cam: new T.PerspectiveCamera(lib.FOV, 1, 0.1, 500), groups: [null, null] };
  }

  // The camera of the validator's model (gen.js): on +z at lib.distance(radius), the same
  // perspective as the model. Framing (lib.frameTan, lib.outline) only narrows the field of view
  // (tanV: tangent of the vertical half angle) and shifts the image plane so the centre of the
  // picture's outline box lands at (0, dy) of the frame (normalised, y up): the picture is
  // scaled and moved, never changed.
  function place(t, radius, aspect, tanV, box, dy) {
    var c = t.cam, D = lib.distance(radius);
    c.fov = 2 * Math.atan(tanV) * 180 / Math.PI;
    c.aspect = aspect;
    c.position.set(0, 0, D);
    c.up.set(0, 1, 0);
    c.lookAt(0, 0, 0);
    c.near = Math.max(0.1, D - 2 * radius);
    c.far = D + 2 * radius;
    // The outline's centre in the frame's normalised coordinates; three.js shifts the image
    // plane by offset / full size (and sets aspect = full width / full height).
    var k = lib.TAN_HALF / tanV;
    var cx = box ? (box[0] + box[2]) / 2 * k / aspect : 0, cy = box ? (box[1] + box[3]) / 2 * k : 0;
    c.setViewOffset(2 * aspect, 2, cx * aspect, (dy || 0) - cy, 2 * aspect, 2); // also updates the projection
  }

  // Outlines of the item's pictures (lib.outline), computed once per item: the reference, each
  // figure, and everything show-me's turns pass through (one fixed frame for a whole turn: the
  // camera does not follow the figure while it turns).
  function boxes(item) {
    if (st.boxItem === item) return st.boxes;
    var r = item.radius, turn = [];
    item.figs.forEach(function (f, k) { turn = turn.concat(lib.turnOutlines(item, k)); });
    st.boxItem = item;
    var box = function (s, q) { return item.kind ? lib.outlineOf(item, s, q) : lib.outline(item.shapes[s], q, r); };
    st.boxes = {
      ref: box(0, item.ref.q),
      figs: item.figs.map(function (f) { return box(f.s, f.q); }),
      turn: lib.unionOutline(turn),
    };
    return st.boxes;
  }

  function setQ(g, q) { g.quaternion.set(q[0], q[1], q[2], q[3]); }
  function quat(q) { return new T.Quaternion(q[0], q[1], q[2], q[3]); }

  /* ---------- 1.4 figure kinds: tubes ---------- */

  // The view's own materials for kind figures, in the stage's colours (S3.colors()): lit face, highlight (the stimulus
  // target with some self-light, as stage3d's cubes), faded (unlit and pale: contrast, not only colour) and the dark
  // rim. They live as long as the view; groups never dispose them (dropGroup).
  function kindMats() {
    if (st.mats) return st.mats;
    var c = S3.colors(), hl = c.target.clone();
    st.mats = {
      face: new T.MeshLambertMaterial({ color: c.face.clone() }),
      highlight: new T.MeshLambertMaterial({ color: hl, emissive: hl.clone().multiplyScalar(0.45) }),
      faded: new T.MeshBasicMaterial({ color: c.face.clone().lerp(c.ground, 0.35) }),
      rim: new T.MeshBasicMaterial({ color: c.edge.clone(), side: T.BackSide }),
    };
    return st.mats;
  }
  function kindTheme() {
    if (!st || !st.mats) return;
    var c = S3.colors(), m = st.mats;
    m.face.color.copy(c.face);
    m.highlight.color.copy(c.target); m.highlight.emissive.copy(c.target).multiplyScalar(0.45);
    m.faded.color.copy(c.face).lerp(c.ground, 0.35);
    m.rim.color.copy(c.edge);
  }
  var RIM = 0.04; // the rim's width in cube units, about the cubes' outline bars
  var CAP = 6;    // rings of a rounded end
  // A tube along points pts (THREE.Vector3) of radius r: rings of `seg` vertices on parallel-transported frames.
  // first, last: the range of points this piece covers (it shares its end rings with the next piece); capA, capB: a
  // rounded end (a hemisphere of the same rings) before the first point, after the last.
  function tubeGeometry(pts, frames, first, last, r, seg, capA, capB) {
    var pos = [], nor = [], idx = [], rings = 0, i, k, j;
    function ring(c, f, rr, off, nt) { // centre c moved by off along the tangent; normals tilted by nt towards it
      for (k = 0; k < seg; k++) {
        var a = 2 * Math.PI * k / seg, ca = Math.cos(a), sa = Math.sin(a);
        var nx = ca * f.n.x + sa * f.b.x, ny = ca * f.n.y + sa * f.b.y, nz = ca * f.n.z + sa * f.b.z;
        pos.push(c.x + off * f.t.x + rr * nx, c.y + off * f.t.y + rr * ny, c.z + off * f.t.z + rr * nz);
        var w = Math.sqrt(1 - nt * nt), mx = w * nx + nt * f.t.x, my = w * ny + nt * f.t.y, mz = w * nz + nt * f.t.z;
        nor.push(mx, my, mz);
      }
      rings++;
    }
    if (capA) for (j = CAP; j >= 1; j--) { var ta = Math.PI / 2 * j / CAP; ring(pts[first], frames[first], r * Math.cos(ta) + 1e-4, -r * Math.sin(ta), -Math.sin(ta)); }
    for (i = first; i <= last; i++) ring(pts[i], frames[i], r, 0, 0);
    if (capB) for (j = 1; j <= CAP; j++) { var tb = Math.PI / 2 * j / CAP; ring(pts[last], frames[last], r * Math.cos(tb) + 1e-4, r * Math.sin(tb), Math.sin(tb)); }
    for (i = 0; i < rings - 1; i++) {
      for (k = 0; k < seg; k++) {
        var a0 = i * seg + k, a1 = i * seg + (k + 1) % seg, b0 = a0 + seg, b1 = a1 + seg;
        idx.push(a0, a1, b0, a1, b1, b0); // counter-clockwise seen from outside (front faces outward)
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }
  // Frames along a polyline: tangent t, normal n, binormal b, the normal carried along without twist.
  function transport(pts) {
    var out = [], n = pts.length, i;
    for (i = 0; i < n; i++) {
      var t = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
      if (i > 0 && i < n - 1) t.add(pts[i].clone().sub(pts[i - 1]).normalize()).normalize();
      out.push({ t: t });
    }
    var a = Math.abs(out[0].t.x) < 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    out[0].n = a.clone().sub(out[0].t.clone().multiplyScalar(a.dot(out[0].t))).normalize();
    for (i = 1; i < n; i++) {
      var prev = out[i - 1].n, tt = out[i].t;
      out[i].n = prev.clone().sub(tt.clone().multiplyScalar(prev.dot(tt))).normalize();
    }
    for (i = 0; i < n; i++) out[i].b = out[i].t.clone().cross(out[i].n).normalize();
    return out;
  }
  // The tube of a cell path (lib.tubeSamples: what the validator checked), centred on the cells' centroid like
  // stage3d's cubeGroup: one piece per cell, a sphere at each end, a dark rim (the back faces of a slightly wider
  // tube). group.setHighlight(cells, { fade }) as cubeGroup's.
  function tubeGroup(cells) {
    var m = kindMats(), cen = lib.centroid(cells), sm = lib.tubeSamples(cells), R = lib.TUBE_R, SEG = 16;
    var pts = sm.map(function (x) { return new T.Vector3(x.p[0] - cen[0], x.p[1] - cen[1], x.p[2] - cen[2]); });
    var frames = transport(pts), g = new T.Group(), pieces = [], i, n = cells.length;
    for (var c = 0; c < n; c++) {
      var first = -1, last = -1;
      for (i = 0; i < sm.length; i++) if (sm[i].c === c) { if (first < 0) first = i; last = i; }
      if (first < 0) continue;
      if (first > 0) first--; // join the piece before
      var mesh = new T.Mesh(tubeGeometry(pts, frames, first, last, R, SEG, c === 0, c === n - 1), m.face);
      mesh.userData.cell = c;
      pieces.push(mesh);
      g.add(mesh);
    }
    g.add(new T.Mesh(tubeGeometry(pts, frames, 0, pts.length - 1, R + RIM, SEG, true, true), m.rim));
    g.setHighlight = function (indices, hopts) {
      var on = {};
      (indices || []).forEach(function (ix) { on[ix] = true; });
      var fade = hopts && hopts.fade && indices && indices.length;
      pieces.forEach(function (p) { p.material = on[p.userData.cell] ? m.highlight : fade ? m.faded : m.face; });
      g.userData.highlight = (indices || []).slice();
      return g;
    };
    g.userData = { kind: 'tubes', n: cells.length, center: cen, highlight: [] };
    return g;
  }
  /* ---------- 1.4 figure kinds: balls and sticks ---------- */

  // Balls and sticks in the validator's own sizes (lib.BALL_R and lib.STICK_R per stick length), centred on the balls'
  // centroid: a ball at each point, a stick for each two points one stick apart, a dark rim behind both (the back faces
  // of slightly larger ones). group.setHighlight(balls, { fade }): those balls and every stick that touches one.
  function ballGroup(cells, bond2) {
    var m = kindMats(), cen = lib.centroid(cells), L = Math.sqrt(bond2), rb = lib.BALL_R * L, rs = lib.STICK_R * L, rim = RIM * L;
    var g = new T.Group(), balls = [], sticks = [], up = new T.Vector3(0, 1, 0), i;
    var gb = new T.SphereGeometry(rb, 24, 16), gbr = new T.SphereGeometry(rb + rim, 24, 16);
    // a stick's rim stops where it meets the balls' surface (inside a ball it would show as a dark collar)
    var inBall = Math.sqrt(rb * rb - (rs + rim) * (rs + rim));
    var gs = new T.CylinderGeometry(rs, rs, L, 12, 1, true), gsr = new T.CylinderGeometry(rs + rim, rs + rim, L - 2 * inBall, 12, 1, true);
    function at(c) { return new T.Vector3(c[0] - cen[0], c[1] - cen[1], c[2] - cen[2]); }
    for (i = 0; i < cells.length; i++) {
      var b = new T.Mesh(gb, m.face), br = new T.Mesh(gbr, m.rim);
      b.position.copy(at(cells[i])); br.position.copy(b.position);
      b.userData.cell = i;
      balls.push(b); g.add(b); g.add(br);
    }
    lib.edgesAt(cells, bond2).forEach(function (e) {
      var a = at(cells[e[0]]), c = at(cells[e[1]]), mid = a.clone().add(c).multiplyScalar(0.5);
      var q = new T.Quaternion().setFromUnitVectors(up, c.clone().sub(a).normalize());
      var sk = new T.Mesh(gs, m.face), sr = new T.Mesh(gsr, m.rim);
      sk.position.copy(mid); sk.quaternion.copy(q); sr.position.copy(mid); sr.quaternion.copy(q);
      sk.userData.ends = e;
      sticks.push(sk); g.add(sk); g.add(sr);
    });
    g.setHighlight = function (indices, hopts) {
      var on = {};
      (indices || []).forEach(function (ix) { on[ix] = true; });
      var fade = hopts && hopts.fade && indices && indices.length;
      function mat(hit) { return hit ? m.highlight : fade ? m.faded : m.face; }
      balls.forEach(function (b) { b.material = mat(on[b.userData.cell]); });
      sticks.forEach(function (sk) { sk.material = mat(on[sk.userData.ends[0]] || on[sk.userData.ends[1]]); });
      g.userData.highlight = (indices || []).slice();
      return g;
    };
    g.userData = { kind: 'balls', n: cells.length, center: cen, highlight: [] };
    return g;
  }

  // The figure group of an item's shape s: cubes (stage3d; branched blocks too), or the item's kind.
  function figGroup(item, s) {
    if (item.kind === 'tubes') return tubeGroup(item.shapes[s]);
    if (item.kind === 'balls') return ballGroup(item.shapes[s], item.bond2 === 3 ? 3 : 1);
    return S3.cubeGroup(item.shapes[s]);
  }
  // A kind group's geometry is its own; its materials are the view's (kindMats), so they stay.
  function dropGroup(g) {
    if (!g) return;
    if (!g.userData || !g.userData.kind) { S3.disposeTree(g); return; }
    var seen = [];
    g.traverse(function (o) { if (o.geometry && seen.indexOf(o.geometry) < 0) { seen.push(o.geometry); o.geometry.dispose(); } });
    if (g.parent) g.parent.remove(g);
  }

  // Depth cueing for tubes and balls: they have no faces whose tones show which way they turn, so their far parts fade
  // a little towards the ground (a third of the way at the figure's far side); cube figures (branched blocks too) keep
  // their flat tones.
  function setFog(t, item) {
    if (!item.kind || item.kind === 'branched') { t.scene.fog = null; return; }
    var D = lib.distance(item.radius), r = item.radius, g = S3.colors().ground;
    if (!t.scene.fog) t.scene.fog = new T.Fog(g.clone(), 1, 2);
    t.scene.fog.color.copy(g);
    t.scene.fog.near = D - r;
    t.scene.fog.far = D + 5 * r;
  }

  // Replaces a tile's figure groups with the item's two shapes (the original and the mirror).
  function fill(t, item) {
    for (var s = 0; s < 2; s++) {
      if (t.groups[s]) dropGroup(t.groups[s]);
      t.groups[s] = figGroup(item, s);
      t.groups[s].visible = false;
      t.scene.add(t.groups[s]);
    }
    setFog(t, item);
  }
  // A highlight always comes with the rest of the figure faded: contrast, not only colour.
  var FADE = { fade: true };
  function show(t, s, q, highlight) {
    t.groups[0].visible = s === 0;
    t.groups[1].visible = s === 1;
    setQ(t.groups[s], q);
    t.groups[s].setHighlight(highlight || [], FADE);
    return t.groups[s];
  }
  function dropTile(t) {
    if (!t) return;
    t.groups.forEach(function (g) { if (g) dropGroup(g); });
    t.groups = [null, null];
  }

  /* ---------- drawing ---------- */

  // The stage's labels sit over the top of its tiles: pictures are framed in the part below
  // them (CSS px from the top; measured once per tile height).
  function labelBand(H) {
    if (st.bandH !== H) {
      var l = st.labels.ref;
      st.band = l && l.offsetHeight ? Math.min(H / 4, l.offsetTop + l.offsetHeight + 4) : 0;
      st.bandH = H;
    }
    return st.band;
  }

  // 1.4 (DECISIONS 22 Dec): a same-or-mirror item on an upright phone. Side by side each figure has half the width, and the
  // width is what limits its size; one above the other each has all of it. Two rows start where the pictures' share of the
  // stage (what the two labels leave) is ROWS_FROM times as high as it is wide: from there on they draw the figures at
  // least a tenth larger, at the median over the forms (tests/node/rotate.test.mjs), and about 60 % larger on a tall phone.
  // Below that the figures stand side by side, in a stage SIDE times as high as wide, past which few figures grow. The room
  // comes from the small viewport height, with the browser's bars out (css/ex.css .ex-rotate-room, which also keeps the
  // strip of a wrong answer off the figures). Settled here, once, as the item is drawn: an address bar that goes during the
  // item, its reveal or its solution changes nothing (--rot-h); only another width does (redraw: a phone turned after the
  // answer, a foldable opened). The tutorial (Watch, Try, Go) stands them side by side on every phone: its goal and tip
  // share the screen, and its three steps look the same.
  var ROWS_FROM = 1.105, ROWS_MAX = 1.9, SIDE = 0.8;
  function layOut(item) {
    st.root.classList.remove('is-rows', 'is-pinned');
    var box = st.stage.getBoundingClientRect(), W = box.width, room = sd(item) ? st.room.getBoundingClientRect().height : 0, h = 0;
    st.laidW = W;
    st.rows = room > 0 && W > 0 && room - 2 * labelBand(room / 2) >= ROWS_FROM * W && !st.root.closest('.is-wtg');
    if (room > 0 && W > 0) {
      var nk = 0; // the new-kind line above the answers takes its height from the figures, never from the choice of layout
      try { nk = parseFloat(window.getComputedStyle(st.root).getPropertyValue('--pl-nk')) || 0; } catch (e) { nk = 0; }
      // side by side the stage is never lower than its usual height (a short phone's Try item, under its goal and tip)
      h = 2 * Math.round((st.rows ? Math.min(room - nk, ROWS_MAX * W) : Math.max(box.height, Math.min(room - nk, SIDE * W))) / 2);
      st.root.style.setProperty('--rot-h', h + 'px');
    }
    st.root.classList.toggle('is-rows', st.rows);
    st.root.classList.toggle('is-pinned', h > 0);
  }

  // The renderer's own redraw: the stage's size or the theme changed.
  function redraw() {
    if (!st || !st.v3) return;
    if (st.item && Math.abs(st.stage.getBoundingClientRect().width - st.laidW) > 1) { layOut(st.item); st.v3.resize(); }
    render();
  }

  // Trial: the reference centred and as large as its frame allows; samediff's two figures at
  // one scale. Show-me ('explain'): the frame of the whole turn, the compare figure at its scale.
  function render() {
    if (!st || !st.v3 || !st.item) return;
    var v = st.v3, item = st.item, W = v.width, H = v.height, b = boxes(item);
    if (!W || !H) { v.resize(); W = v.width; H = v.height; }
    var left = st.mode === 'explain' ? b.turn : b.ref, tanV;
    if (sd(item) && st.rows) { // the reference above, the other figure below, each under its label
      var h2 = Math.floor(H / 2), band = labelBand(h2), hu = h2 - band;
      tanV = lib.frameTan([left, b.figs[0]], W / hu) * h2 / hu;
      place(st.tiles[0], item.radius, W / h2, tanV, left, -band / h2);
      place(st.tiles[1], item.radius, W / h2, tanV, b.figs[0], -band / h2);
      v.renderTiles([
        { scene: st.tiles[0].scene, camera: st.tiles[0].cam, x: 0, y: 0, w: W, h: h2 },
        { scene: st.tiles[1].scene, camera: st.tiles[1].cam, x: 0, y: h2, w: W, h: h2 },
      ]);
      return;
    }
    var top = labelBand(H), Hu = H - top, dy = -top / H; // the frame below the labels
    if (sd(item)) {
      var w2 = Math.floor(W / 2);
      tanV = lib.frameTan([left, b.figs[0]], Math.min(w2, W - w2) / Hu) * H / Hu;
      place(st.tiles[0], item.radius, w2 / H, tanV, left, dy);
      place(st.tiles[1], item.radius, (W - w2) / H, tanV, b.figs[0], dy);
      v.renderTiles([
        { scene: st.tiles[0].scene, camera: st.tiles[0].cam, x: 0, y: 0, w: w2, h: H },
        { scene: st.tiles[1].scene, camera: st.tiles[1].cam, x: w2, y: 0, w: W - w2, h: H },
      ]);
    } else {
      place(st.tiles[0], item.radius, W / H, lib.frameTan([left], W / Hu) * H / Hu, left, dy);
      v.renderTiles([{ scene: st.tiles[0].scene, camera: st.tiles[0].cam, x: 0, y: 0, w: W, h: H }]);
    }
  }

  // Option i of a pick item as a 2D canvas (w × h CSS px); highlight = cell indices. The four
  // options share one scale (the largest fills its picture), each centred on its outline.
  function snapshotFig(item, i, w, hgt, highlight, canvas, pr) {
    var o = st.opt, f = item.figs[i], b = boxes(item);
    show(o, f.s, f.q, highlight);
    place(o, item.radius, w / hgt, lib.frameTan(b.figs, w / hgt), b.figs[i]);
    // transparent: the choice cell's own background (and its right/wrong wash) shows through
    return S3.snapshot(o.scene, o.cam, w, hgt, { fluid: true, canvas: canvas, transparent: true, pixelRatio: pr });
  }

  // 1.4: option i drawn again at w CSS px for the player's Enlarge sheet: its tile's framing, sharp instead of a small
  // picture stretched (at most BIG_PX device px a side: the render target is four samples deep)
  var BIG_PX = 1000;
  function optionPicture(i, w) {
    if (!st || !st.v3 || !st.item || sd(st.item) || !st.opts[i] || !(w > 0)) return null;
    return snapshotFig(st.item, i, w, w, [], null, Math.min(window.devicePixelRatio || 1, BIG_PX / w));
  }

  function themeChanged() {
    if (!st) return;
    var g = S3.colors().ground;
    st.tiles.concat([st.opt]).forEach(function (t) { if (t) { t.scene.background.copy(g); if (t.scene.fog) t.scene.fog.color.copy(g); } });
    render();
    // Thumbnails are pictures: repaint them in the new colours (outside any stimulus phase).
    kindTheme();
    if (st.item && !sd(st.item)) {
      st.opts.forEach(function (o, i) { if (o) snapshotFig(st.item, i, o.w, o.w, o.hi, o.canvas); });
    }
  }

  function describe(item) {
    var tag = item.elite ? 'Elite item, turned about a tilted axis. ' : '';
    // 1.4: a figure kind says what it shows
    var what = item.kind === 'tubes' ? 'bent tube' : item.kind === 'branched' ? 'branched block of ' + item.n + ' cubes'
      : item.kind === 'balls' ? 'figure of ' + item.n + ' balls joined by sticks' : 'figure of ' + item.n + ' cubes';
    var two = item.kind === 'tubes' ? 'bent tubes' : item.kind === 'branched' ? 'branched blocks of ' + item.n + ' cubes each, three ends each'
      : item.kind === 'balls' ? 'figures of ' + item.n + ' balls joined by sticks' : 'figures of ' + item.n + ' cubes each';
    if (sd(item)) return tag + 'Two ' + two + ': the reference and one to compare. Is that one the reference turned, or its mirror image?';
    if (item.nOptions === 5) return tag + 'A reference ' + what + ' and five options. One to three options are the reference turned; the others are its mirror image. Pick every turned copy.';
    return tag + 'A reference ' + what + ' and four options. Two options are the reference turned; two are its mirror image.';
  }

  /* ---------- view functions ---------- */

  function mount(ctx) {
    var root = h('div.ex-rotate-stem');
    var stage = h('div.ex-stage.ex-rotate-stage');
    var labels = {
      ref: h('span.ex-label.ex-rotate-label--ref', 'Reference'),
      cmp: h('span.ex-label.ex-rotate-label--cmp', 'Compare'),
    };
    var divider = h('span.ex-rotate-divider', { 'aria-hidden': 'true' });
    // 1.4: an elite item says so on the stage (a word, never colour alone; css/elite.css)
    var eliteTag = h('span.ex-elite-tag', { hidden: true, 'aria-hidden': 'true' }, 'Elite');
    var verdict = h('div.ex-verdict.ex-rotate-verdict', { hidden: true, role: 'status' });
    var caption = h('p.ex-caption', { 'aria-live': 'polite' });
    var desc = h('p.px-sr');
    stage.appendChild(labels.ref); stage.appendChild(labels.cmp); stage.appendChild(divider); stage.appendChild(eliteTag);
    // Under the stage, never over the figures: the caption (show me) and the verdict (reveal).
    root.appendChild(stage);
    root.appendChild(h('div.ex-rotate-under', caption, verdict));
    root.appendChild(desc);
    var room = h('span.ex-rotate-room', { 'aria-hidden': 'true' }); // no box to see: its height is the room layOut reads
    root.appendChild(room);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, labels: labels, verdict: verdict, caption: caption, desc: desc, eliteTag: eliteTag, room: room, rows: false, laidW: 0,
      v3: null, tiles: [], opt: null, item: null, optItem: null, opts: [], offs: [], mode: 'trial', boxItem: null, boxes: null,
      band: 0, bandH: -1, mats: null };
    if (!S3.available()) {
      stage.appendChild(h('p.ex-unavailable', { role: 'alert' }, 'This exercise needs 3D graphics, which are not available here: ' + S3.reason() + '.'));
      return;
    }
    st.v3 = S3.attach(stage);
    st.v3.redraw = redraw;
    st.tiles = [tile(), tile()];
    st.opt = tile();
    st.offs.push(PX.bus.on('stage3d:theme', themeChanged));
    // Warm-up: compile the shaders and touch the snapshot path now, not in the first trial.
    var g = S3.cubeGroup([[0, 0, 0], [1, 0, 0]]);
    st.opt.scene.add(g);
    place(st.opt, 2, 1, lib.TAN_HALF, null);
    S3.compile(st.opt.scene, st.opt.cam);
    S3.disposeTree(g);
  }

  function present(item, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    st.item = item;
    st.mode = 'trial';
    st.root.setAttribute('data-variant', sd(item) ? 'samediff' : 'pick'); // the layout follows the answer format (css/ex.css)
    st.root.setAttribute('data-kind', item.kind || 'cubes');
    st.root.setAttribute('data-options', String(item.nOptions || ''));
    st.eliteTag.hidden = !item.elite;
    st.verdict.hidden = true;
    st.verdict.textContent = '';
    st.caption.textContent = '';
    st.desc.textContent = describe(item);
    st.labels.cmp.hidden = !sd(item);
    st.root.classList.remove('is-revealed');
    layOut(item);
    if (!st.v3) return timing.nextPaint();
    fill(st.tiles[0], item);
    show(st.tiles[0], 0, item.ref.q);
    if (sd(item)) {
      fill(st.tiles[1], item);
      show(st.tiles[1], item.figs[0].s, item.figs[0].q);
    } else dropTile(st.tiles[1]);
    st.v3.resize();
    render();
    return timing.nextPaint();
  }

  // An L-shaped glyph beside the same glyph or its mirror image: the meaning is in the shape.
  function sameMirrorIcon(mirror) {
    var S = PX.core.svg, d = 'M2 2h5v11h6v5H2z';
    var svg = S.svg(40, 20, { width: 40, height: 20, class: 'ex-glyph' });
    svg.appendChild(S.el('path', { d: d, class: 'ex-glyph-a' }));
    svg.appendChild(S.el('path', { d: d, class: 'ex-glyph-b', transform: mirror ? 'translate(40 0) scale(-1 1)' : 'translate(22 0)' }));
    return svg;
  }

  // drawOption runs in the ready phase, before present: the first call for a new item sets up
  // the offscreen option scene for that item.
  function newItem(item) {
    if (st.optItem === item) return;
    st.optItem = item;
    st.opts = [];
    if (st.v3 && !sd(item)) fill(st.opt, item);
  }

  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    newItem(item);
    if (sd(item)) {
      el.appendChild(h('span.ex-answer', sameMirrorIcon(i === 1),
        h('span.ex-answer-text', i === 0 ? 'Same' : 'Mirror')));
      return;
    }
    var w = Math.max(72, Math.min(320, Math.round(el.clientWidth || 150)));
    var tag = h('span.ex-tag', { hidden: true });
    var canvas = st.v3 ? snapshotFig(item, i, w, w, []) : h('canvas', { width: w, height: w });
    canvas.className = 'ex-thumb';
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(h('span.ex-opt', canvas, tag));
    st.opts[i] = { el: el, canvas: canvas, tag: tag, w: w, hi: [] };
  }

  function optionLabel(item, i) {
    if (sd(item)) return i === 0 ? 'Same figure, turned' : 'Mirror image';
    return 'Option ' + (i + 1);
  }
  // five options (elite): one row on wide screens; css/elite.css sets three columns on narrow ones
  function gridCols(item) { return sd(item) ? 2 : item.nOptions === 5 ? 5 : 4; }

  /* ---------- reveal: the truth in place, ≤ 700 ms ---------- */

  function reveal(item, response, result, ctx) {
    if (!st) return Promise.resolve();
    st.root.classList.add('is-revealed');
    if (sd(item)) {
      var f = item.figs[0];
      st.verdict.textContent = item.key
        ? '✓ Same figure, turned ' + f.deg + '°'
        : '⇋ Mirror image (turned ' + f.deg + '°)';
      st.verdict.setAttribute('data-kind', item.key ? 'same' : 'mirror');
      st.verdict.hidden = false;
    } else {
      st.opts.forEach(function (o, i) {
        if (!o) return;
        var copy = item.figs[i].s === 0;
        o.tag.textContent = copy ? '✓ Turned copy' : '⇋ Mirror';
        o.tag.setAttribute('data-kind', copy ? 'same' : 'mirror');
        o.tag.hidden = false;
      });
    }
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  /* ---------- show me: turn the reference into an option's orientation ---------- */

  function ease(k) { return k * k * (3 - 2 * k); }
  function turnMs(qa, qb) {
    var deg = 2 * Math.acos(Math.min(1, Math.abs(qa.dot(qb)))) * 180 / Math.PI;
    return 700 + 1300 * deg / 180; // 0.7–2 s: slow enough to follow
  }

  function focusOption(i) {
    st.opts.forEach(function (o, j) {
      if (!o) return;
      var b = o.el.closest ? o.el.closest('.px-choice') : null;
      if (b) b.classList.toggle('ex-focus', j === i);
    });
  }
  function highlightOption(i, cells) {
    var o = st.opts[i];
    if (!o) return;
    o.hi = cells || [];
    snapshotFig(st.item, i, o.w, o.w, o.hi, o.canvas);
  }
  // Back to the state of the trial: reference in its pose, nothing highlighted; mode 'explain'
  // frames the stage for a show-me turn.
  function resetStem(mode) {
    var item = st.item;
    st.mode = mode || 'trial';
    show(st.tiles[0], 0, item.ref.q);
    if (sd(item)) show(st.tiles[1], item.figs[0].s, item.figs[0].q);
    st.opts.forEach(function (o, i) { if (o && o.hi.length) highlightOption(i, []); });
    focusOption(-1);
    render();
  }

  // The steps that turn the reference into figure k's orientation and say what that shows.
  function turnSteps(item, k, pick) {
    var f = item.figs[k], qRef = quat(item.ref.q), qFig = quat(f.q), g = st.tiles[0].groups[0];
    var q = new T.Quaternion(), copy = f.s === 0;
    return [
      {
        ms: turnMs(qRef, qFig),
        caption: pick ? cap('turnTo', k + 1, item.kind) : cap('turn', 0, item.kind),
        enter: function () { resetStem('explain'); if (pick) focusOption(k); },
        update: function (e) { q.slerpQuaternions(qRef, qFig, ease(e)); g.quaternion.copy(q); render(); },
        exit: function () { g.quaternion.copy(qFig); render(); },
      },
      {
        ms: 1500,
        caption: copy ? (pick ? cap('sameOption', k + 1, item.kind) : cap('same', 0, item.kind)) : (pick ? cap('mirrorOption', k + 1, item.kind) : cap('mirror', 0, item.kind)),
        enter: function () {
          st.mode = 'explain';
          g.quaternion.copy(qFig);
          if (pick) focusOption(k);
          // The model's answer: the arm that no turn can bring into place.
          g.setHighlight(copy ? [] : item.diff[0], FADE);
          if (!copy) { if (pick) highlightOption(k, item.diff[1]); else st.tiles[1].groups[1].setHighlight(item.diff[1], FADE); }
          render();
        },
      },
    ];
  }

  // Which options to explain: the copies that were missed, then the first mirror that was
  // picked; after a right answer both copies.
  function pickTargets(item, response) {
    var picked = Array.isArray(response) ? response : [];
    var out = item.key.filter(function (k) { return picked.indexOf(k) < 0; });
    var wrong = picked.filter(function (k) { return item.key.indexOf(k) < 0; });
    if (wrong.length) out.push(wrong[0]);
    return out.length ? out : item.key.slice();
  }

  function steps(item, response) {
    if (sd(item)) return turnSteps(item, 0, false);
    var out = [];
    pickTargets(item, response).forEach(function (k) { out = out.concat(turnSteps(item, k, true)); });
    return out;
  }

  // Minimal step runner for players without ctx.play (no controls; honours fast).
  function runSteps(list, ctx, opts) {
    var scale = ctx && ctx.fast ? 0.02 : 1;
    return new Promise(function (resolve) {
      var i = -1, start = 0;
      function begin(now) {
        i++;
        if (i >= list.length) { resolve(); return false; }
        start = now;
        var s = list[i];
        if (s.caption && opts && opts.caption) opts.caption(s.caption);
        if (s.enter) s.enter();
        return true;
      }
      var go = true;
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
    if (!st || !st.v3 || st.item !== item) return Promise.resolve();
    return play(steps(item, response), ctx, { name: 'show-me' }).then(function () { if (st && st.item === item) focusOption(-1); }); // Next on a block's last item may have unmounted the view
  }

  // Tutorial: the same solution with captions that introduce the parts first.
  function demo(item, ctx, caption) {
    if (!st || !st.v3 || st.item !== item) return Promise.resolve();
    var intro = [
      { ms: 1800, caption: cap('reference', 0, item.kind), enter: function () { resetStem(); st.labels.ref.classList.add('is-pointed'); }, exit: function () { st.labels.ref.classList.remove('is-pointed'); } },
      { ms: 2000, caption: sd(item) ? cap('compare', 0, item.kind) : cap('options', 0, item.kind), enter: function () { if (sd(item)) st.labels.cmp.classList.add('is-pointed'); }, exit: function () { st.labels.cmp.classList.remove('is-pointed'); } },
    ];
    var list = intro.concat(steps(item, null));
    return play(list, ctx, { name: 'demo', caption: caption || null });
  }

  function unmount() {
    if (!st) return;
    st.offs.forEach(function (off) { off(); });
    st.tiles.concat([st.opt]).forEach(dropTile);
    if (st.mats) Object.keys(st.mats).forEach(function (k) { st.mats[k].dispose(); });
    if (st.v3) st.v3.detach();
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('rotate', {
    layout: 'stem+options',
    needs: 'webgl',
    mount: mount,
    present: present,
    drawOption: drawOption,
    optionPicture: optionPicture,
    optionLabel: optionLabel,
    gridCols: gridCols,
    reveal: reveal,
    showMe: showMe,
    demo: demo,
    unmount: unmount,
    // for tests: the steps show-me would play (same model as the key)
    steps: function (item, response) { return st ? steps(item, response) : []; },
  });
})(window.PX);
