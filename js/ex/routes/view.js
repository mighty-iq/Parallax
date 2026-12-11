/* EX-23 Routes: view (SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md §5). layout 'stem+options' with lettered
   options (optionKeys 'letters-only': keys A–D or A–E alone, since the wires are numbered): the plate is the stem; the
   options are the letters, and a tap on a letter on the plate answers through the choice grid (as Knots' tags do).
   - present() draws the item on one 320-unit plate and resolves with the first paint. Maps: blocks between the streets,
     barriers as bars across a street, the dot, the flag, the four lettered markers. Wires: numbered terminals on the
     left (the asked one ringed), lettered ones on the right, every wire in one ink (a wire of its own colour would be
     found at a glance rather than followed). Nothing moves while an item is up.
   - ctx.assist ({ first: true }, Try 1): the route's first block is drawn.
   - reveal (≤ 700 ms): the shortest route drawn along the streets, its letter ringed, the verdict in words; on wires
     the asked wire drawn over in the accent and its end ringed. Colour is never alone: rings, the ✓ and the words.
   - show me (ctx.play): maps: the route grows from the dot and from the flag until the two meet; every shortest route
     drawn faintly (they all squeeze through the key); after a wrong letter, the best route through it dashed, with its
     extra blocks. Wires: the asked wire traced from its number, slowly, its crossings ringed as it passes them; after a
     wrong letter, the wire that ends there.
   - demo (Watch): the route without one barrier (lib.demoDrop), the barrier drops in, the route goes round past the key.
   - drawRule(el, fig): the rules card's pictures ('map', 'route', 'letters', 'wires'), drawn from fixed items. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, S = PX.core.svg, h = PX.ui.h;
  var def = PX.ex.get('routes'), lib = def.lib, PL = lib.PLATE, T = lib.TRACE;
  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  var MARK_R = 11, HIT_R = 22;
  var st = null;

  function learn() { return PX.ex.learn('routes') || {}; }
  function cap(key, vars) {
    return String((learn().captions || {})[key] || '').replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function f1(x) { return Math.round(x * 10) / 10; }
  function clear(g) { while (g && g.firstChild) g.removeChild(g.firstChild); }
  function el(tag, attrs) { return S.el(tag, attrs || {}); }

  /* ---------- geometry from the model ---------- */

  function streetW(n) { return Math.max(9, Math.round(lib.block(n) * 0.3)); }
  function xy(item, node) { return lib.nodeXY(item.n, node); }
  function segXY(item, s) { var m = lib.segMid(item.n, s), b = lib.block(item.n); return [lib.GRID_M + b * m[0], lib.GRID_M + b * m[1]]; }
  function nodesD(item, nodes) {
    var d = '';
    for (var k = 0; k < nodes.length; k++) { var p = xy(item, nodes[k]); d += (k ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }
    return d;
  }
  function wireD(item, w) {
    var B = lib.bezier(item.n, w), y0 = lib.termY(item.n, w.s), y1 = lib.termY(item.n, w.e);
    var d = 'M' + T.x0 + ' ' + f1(y0) + 'L' + f1(B[0][0]) + ' ' + f1(B[0][1]);
    for (var k = 0; k < B.length; k++) { var b = B[k]; d += 'C' + f1(b[2]) + ' ' + f1(b[3]) + ' ' + f1(b[4]) + ' ' + f1(b[5]) + ' ' + f1(b[6]) + ' ' + f1(b[7]); }
    return d + 'L' + T.x1 + ' ' + f1(y1);
  }
  // A dense polyline of a wire, as a path, with its length (for the traced highlight)
  function wireTrace(item, k) {
    var P = lib.polyline(item.n, item.wires[k], 24), d = '', len = 0;
    for (var i = 0; i < P.x.length; i++) {
      d += (i ? 'L' : 'M') + f1(P.x[i]) + ' ' + f1(P.y[i]);
      if (i) { var dx = P.x[i] - P.x[i - 1], dy = P.y[i] - P.y[i - 1]; len += Math.sqrt(dx * dx + dy * dy); }
    }
    return { d: d, len: len };
  }

  /* ---------- the plate ---------- */

  function mount(ctx) {
    var svg = S.svg(PL, PL, { class: 'ex-routes-plate', 'aria-hidden': 'true', focusable: 'false' });
    var layer = function (cls) { var g = el('g', { class: cls }); svg.appendChild(g); return g; };
    var L = {
      streets: layer('ex-routes-streets'), corr: layer('ex-routes-corr'), trail: layer('ex-routes-trail'), bars: layer('ex-routes-bars'),
      wires: layer('ex-routes-wires'), hi: layer('ex-routes-hi'), pins: layer('ex-routes-pins'), marks: layer('ex-routes-marks'), over: layer('ex-routes-over'),
    };
    var label = h('span.ex-label.ex-routes-label', { hidden: true });
    var verdict = h('div.ex-verdict.ex-routes-verdict', { hidden: true, role: 'status' });
    var stage = h('div.ex-stage.ex-routes-stage', label, h('div.ex-routes-box', svg));
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), desc = h('p.px-sr');
    // under the plate, one reserved row: the caption (demo, show me) and, over it after an answer, the verdict (the
    // map fills the plate, so a verdict on it would cover streets)
    var root = h('div.ex-routes-stem', stage, h('div.ex-routes-under', caption, verdict), desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, svg: svg, L: L, label: label, verdict: verdict, caption: caption, desc: desc,
      item: null, optItem: null, opts: [], revealed: false, token: 0 };
    // a tap on a letter on the plate answers through the grid (the same respond path as its button)
    L.marks.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-opt]') : null;
      if (!t || !st || st.demoOn) return;
      var o = st.opts[+t.getAttribute('data-opt')], btn = o && o.el && o.el.closest ? o.el.closest('button') : null;
      if (btn && !btn.disabled) btn.click();
    });
  }
  function phase(name) { if (st) st.root.setAttribute('data-phase', name); }
  function clearAll() { Object.keys(st.L).forEach(function (k) { clear(st.L[k]); }); }
  function clearShow() { clear(st.L.corr); clear(st.L.trail); clear(st.L.hi); clear(st.L.over); }

  // The map: blocks, barriers, the dot and the flag, the letters (closed: the barriers to draw, the item's by default).
  function drawMap(item, closed) {
    var n = item.n, b = lib.block(n), w = streetW(n), M = lib.GRID_M, g = st.L.streets;
    g.appendChild(el('rect', { class: 'ex-routes-ground', x: M - w / 2, y: M - w / 2, width: b * n + w, height: b * n + w, rx: 4 }));
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      g.appendChild(el('rect', { class: 'ex-routes-block', x: f1(M + b * i + w / 2), y: f1(M + b * j + w / 2), width: f1(b - w), height: f1(b - w), rx: 2.5 }));
    }
    drawBars(item, closed || item.closed);
    var a = xy(item, item.start), z = xy(item, item.goal), pins = st.L.pins;
    pins.appendChild(el('circle', { class: 'ex-routes-start', cx: f1(a[0]), cy: f1(a[1]), r: 7.5 }));
    // the flag: a short pole on its crossing with a pennant towards the block corner, so it stays within the crossing
    // and never reaches a barrier or a letter at a street's middle (its shape, not its colour, tells it from the dot)
    pins.appendChild(flag(z[0], z[1]));
    item.marks.forEach(function (s, k) {
      var p = segXY(item, s), gm = el('g', { class: 'ex-routes-mark', 'data-opt': k });
      gm.appendChild(el('circle', { class: 'ex-routes-hit', cx: f1(p[0]), cy: f1(p[1]), r: HIT_R }));
      gm.appendChild(el('circle', { class: 'ex-routes-disc', cx: f1(p[0]), cy: f1(p[1]), r: MARK_R }));
      gm.appendChild(S.text(f1(p[0]), f1(p[1] + 0.5), LETTERS[k], { class: 'ex-routes-letter' }));
      st.L.marks.appendChild(gm);
    });
  }
  function flag(x, y) {
    var g = el('g', { class: 'ex-routes-flag' });
    g.appendChild(el('path', { class: 'ex-routes-pole', d: 'M' + f1(x) + ' ' + f1(y) + 'V' + f1(y - 14) }));
    g.appendChild(el('path', { class: 'ex-routes-pennant', d: 'M' + f1(x) + ' ' + f1(y - 14) + 'l10 3.8l-10 3.8z' }));
    g.appendChild(el('circle', { class: 'ex-routes-flagfoot', cx: f1(x), cy: f1(y), r: 4.2 }));
    return g;
  }
  function drawBars(item, closed) {
    var n = item.n, w = streetW(n), g = st.L.bars;
    clear(g);
    closed.forEach(function (s) {
      var p = segXY(item, s), vert = lib.segVertical(n, s), len = w + 6, th = 6.5;
      // across the street: a vertical street gets a horizontal bar, and the other way round
      g.appendChild(el('rect', { class: 'ex-routes-bar', 'data-seg': s, x: f1(p[0] - (vert ? len : th) / 2), y: f1(p[1] - (vert ? th : len) / 2), width: vert ? len : th, height: vert ? th : len, rx: 2 }));
    });
  }
  // The wires: terminals, numbers (the asked one ringed), letters, then the wires in one ink.
  function drawWires(item) {
    var n = item.n, pins = st.L.pins, g = st.L.wires;
    item.wires.forEach(function (w) { g.appendChild(el('path', { class: 'ex-routes-wire', d: wireD(item, w), 'data-wire': w.s })); });
    for (var k = 0; k < n; k++) {
      var y = lib.termY(n, k), asked = k === item.ask;
      pins.appendChild(el('circle', { class: 'ex-routes-term', cx: T.x0, cy: f1(y), r: 3.2 }));
      pins.appendChild(el('circle', { class: 'ex-routes-term', cx: T.x1, cy: f1(y), r: 3.2 }));
      pins.appendChild(el('circle', { class: 'ex-routes-num' + (asked ? ' is-asked' : ''), cx: 16, cy: f1(y), r: asked ? 12.5 : 10.5 }));
      pins.appendChild(S.text(16, f1(y + 0.5), String(k + 1), { class: 'ex-routes-numtext' + (asked ? ' is-asked' : '') }));
      var gm = el('g', { class: 'ex-routes-mark ex-routes-end', 'data-opt': k });
      gm.appendChild(el('circle', { class: 'ex-routes-hit', cx: 304, cy: f1(y), r: HIT_R }));
      gm.appendChild(el('circle', { class: 'ex-routes-disc', cx: 304, cy: f1(y), r: MARK_R }));
      gm.appendChild(S.text(304, f1(y + 0.5), LETTERS[k], { class: 'ex-routes-letter' }));
      st.L.marks.appendChild(gm);
    }
  }
  function draw(item, closed) {
    clearAll();
    st.root.setAttribute('data-form', item.form);
    if (item.form === 'trace') drawWires(item); else drawMap(item, closed);
  }
  function ring(x, y, r, cls) { st.L.over.appendChild(el('circle', { class: 'ex-routes-ring' + (cls ? ' ' + cls : ''), cx: f1(x), cy: f1(y), r: r })); }
  function markXY(item, k) { return item.form === 'trace' ? [304, lib.termY(item.n, k)] : segXY(item, item.marks[k]); }
  function ringMark(item, k, cls) { var p = markXY(item, k); ring(p[0], p[1], MARK_R + 5, cls); }
  function line(d, cls, extra) { var a = { class: cls, d: d }; if (extra) for (var k in extra) a[k] = extra[k]; var p = el('path', a); st.L.trail.appendChild(p); return p; }
  function focus(i) {
    st.opts.forEach(function (o, j) { var b = o && o.el.closest ? o.el.closest('.px-choice') : null; if (b) b.classList.toggle('ex-focus', j === i); });
  }
  function describe(item) {
    if (item.form === 'trace') {
      return item.n + ' wires run from numbers 1 to ' + item.n + ' on the left to letters A to ' + LETTERS[item.n - 1] + ' on the right, crossing each other. Where does wire ' + (item.ask + 1) + ' end?';
    }
    return 'A street map of ' + item.n + ' by ' + item.n + ' blocks seen from above, with ' + item.closed.length + ' barriers closing streets, a dot where the route starts, a flag where it ends, and four letters A to D on streets. Which letter does the shortest route pass?';
  }

  /* ---------- view functions ---------- */

  function drawOption(el2, item, i, ctx) {
    if (!st) mount(ctx);
    if (st.optItem !== item) { st.optItem = item; st.opts = []; }
    el2.appendChild(h('span.ex-answer.ex-routes-opt', h('span.ex-routes-chip', LETTERS[i])));
    st.opts[i] = { el: el2 };
  }
  function optionLabel(item, i) { return (item.form === 'trace' ? 'End ' : 'Letter ') + LETTERS[i]; }
  function gridCols(item) { return item && item.nOptions ? item.nOptions : 4; }

  function present(item, ctx) {
    if (!st) mount(ctx);
    st.token++;
    st.item = item; st.ctx = ctx; st.revealed = false; st.demoOn = false;
    st.verdict.hidden = true; st.caption.textContent = '';
    st.root.classList.remove('is-revealed');
    st.desc.textContent = describe(item);
    focus(-1);
    draw(item);
    st.label.hidden = item.form !== 'trace';
    st.label.textContent = item.form === 'trace' ? cap('askWire', { w: item.ask + 1 }) : '';
    phase('answer');
    if (ctx && ctx.assist && ctx.assist.first && item.form === 'route') {
      line(nodesD(item, item.route.slice(0, 2)), 'ex-routes-path is-assist');
      st.caption.textContent = cap('assist');
    }
    return timing.nextPaint();
  }

  function reveal(item, response, result, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    st.revealed = true;
    st.root.classList.add('is-revealed');
    clearShow();
    showTruth(item);
    phase('reveal');
    st.verdict.textContent = item.form === 'trace' ? '✓ Wire ' + (item.ask + 1) + ' ends at ' + LETTERS[item.key]
      : '✓ The shortest route (' + item.length + ' blocks) passes ' + LETTERS[item.key];
    st.verdict.setAttribute('data-kind', 'same');
    st.verdict.hidden = false;
    return timing.wait(ctx && ctx.fast ? 0 : 200);
  }
  // The solution at rest: the route (or the asked wire) drawn in the accent, its letter ringed.
  function showTruth(item) {
    if (item.form === 'trace') {
      var tr = wireTrace(item, item.ask);
      st.L.hi.appendChild(el('path', { class: 'ex-routes-hiwire', d: tr.d }));
    } else line(nodesD(item, item.route), 'ex-routes-path');
    ringMark(item, item.key, 'is-key');
  }

  /* ---------- show me and demo (steps for ctx.play) ---------- */

  function play(list, ctx, opts) {
    var o = opts || {};
    if (!o.caption) o.caption = function (text) { if (st) st.caption.textContent = text; };
    if (ctx && typeof ctx.play === 'function') return Promise.resolve(ctx.play(list, o));
    return runSteps(list, ctx, o);
  }
  // Minimal runner for players without ctx.play (no controls; honours fast), as in Glimpse.
  function runSteps(list, ctx, opts) {
    var scale = ctx && ctx.fast ? 0.02 : 1;
    return new Promise(function (resolve) {
      var i = -1, t = 0;
      function begin() {
        i++;
        if (i >= list.length) { resolve(); return false; }
        t = 0;
        if (list[i].caption && opts && opts.caption) opts.caption(list[i].caption);
        if (list[i].enter) list[i].enter();
        return true;
      }
      if (!begin()) return;
      timing.loop(function (dt) {
        t += dt;
        var s = list[i], k = Math.min(1, t / Math.max(1, s.ms * scale));
        if (s.update) s.update(k);
        if (k >= 1) { if (s.exit) s.exit(); return begin(); }
        return true;
      });
    });
  }

  // A path drawn in step by step: dash offset from its length to 0 (lengths known from the model, no DOM measuring).
  function growing(p, len) { p.setAttribute('stroke-dasharray', f1(len) + ' ' + f1(len + 2)); p.setAttribute('stroke-dashoffset', f1(len)); return function (k) { p.setAttribute('stroke-dashoffset', f1(len * (1 - k))); }; }
  // The route grown from both ends: the first half from the dot, the second from the flag, meeting in the middle.
  function bothEnds(item, nodes) {
    var m = Math.floor((nodes.length - 1) / 2), b = lib.block(item.n);
    var p1 = line(nodesD(item, nodes.slice(0, m + 1)), 'ex-routes-path'), p2 = line(nodesD(item, nodes.slice(m).reverse()), 'ex-routes-path');
    var u1 = growing(p1, m * b), u2 = growing(p2, (nodes.length - 1 - m) * b);
    return function (k) { u1(k); u2(k); };
  }
  function routeSteps(item, response) {
    var list = [], L = LETTERS[item.key], grow = null;
    var base = function () { clearShow(); st.verdict.hidden = true; focus(item.key); };
    list.push({ ms: 2600, caption: cap('grow'), enter: function () { base(); grow = bothEnds(item, item.route); grow(0); }, update: function (k) { if (grow) grow(k); },
      exit: function () { if (grow) grow(1); } });
    list.push({ ms: 2000, caption: cap('every', { n: item.length, L: L }), enter: function () { base(); line(nodesD(item, item.route), 'ex-routes-path'); ringMark(item, item.key, 'is-key'); } });
    list.push({ ms: 2400, caption: cap('corridor', { L: L }), enter: function () {
      base();
      lib.corridor(item).forEach(function (s) { var e = lib.segEnds(item.n, s); st.L.corr.appendChild(el('path', { class: 'ex-routes-corrline', d: nodesD(item, e) })); });
      ringMark(item, item.key, 'is-key');
    } });
    if (typeof response === 'number' && response !== item.key && response >= 0 && response < 4) {
      var via = lib.routeVia(item, item.marks[response]), n = item.best[response];
      if (via) list.push({ ms: 2800, caption: cap('notThis', { L: LETTERS[response], n: n, k: n - item.length }), enter: function () {
        base(); focus(response);
        line(nodesD(item, item.route), 'ex-routes-path is-faint');
        line(nodesD(item, via), 'ex-routes-path is-other');
        ringMark(item, response, 'is-other');
      } });
    }
    return list;
  }
  function traceSteps(item, response) {
    var list = [], w = item.ask + 1, tr = wireTrace(item, item.ask), hiP = null, upd = null;
    var X = [];
    item.wires.forEach(function (o, k) { if (k !== item.ask) X = X.concat(lib.crossings(lib.polyline(item.n, item.wires[item.ask]), lib.polyline(item.n, o))); });
    var base = function () { clearShow(); st.verdict.hidden = true; focus(item.key); };
    list.push({ ms: 3600, caption: cap('follow', { w: w }), enter: function () {
      base();
      hiP = el('path', { class: 'ex-routes-hiwire', d: tr.d }); st.L.hi.appendChild(hiP); upd = growing(hiP, tr.len); upd(0);
    }, update: function (k) {
      if (upd) upd(k);
      // ring each crossing as the trace reaches it (by x: the wire runs left to right overall)
      var xNow = T.x0 + (T.x1 - T.x0) * k;
      X.forEach(function (c) { if (!c.ringed && c.x <= xNow) { c.ringed = true; ring(c.x, c.y, 9, 'is-cross'); } });
    }, exit: function () { if (upd) upd(1); } });
    list.push({ ms: 1800, caption: cap('smooth'), enter: function () { base(); st.L.hi.appendChild(el('path', { class: 'ex-routes-hiwire', d: tr.d })); X.forEach(function (c) { ring(c.x, c.y, 9, 'is-cross'); }); } });
    list.push({ ms: 1500, caption: cap('ends', { w: w, L: LETTERS[item.key] }), enter: function () { base(); showTruth(item); } });
    if (typeof response === 'number' && response !== item.key && response >= 0 && response < item.n) {
      var other = -1;
      item.wires.forEach(function (o, k) { if (o.e === response) other = k; });
      if (other >= 0) list.push({ ms: 2200, caption: cap('otherWire', { L: LETTERS[response], v: other + 1 }), enter: function () {
        base(); focus(response); showTruth(item);
        st.L.hi.appendChild(el('path', { class: 'ex-routes-hiwire is-other', d: wireTrace(item, other).d }));
        ringMark(item, response, 'is-other');
      } });
    }
    return list;
  }
  function steps(item, response) { return item.form === 'trace' ? traceSteps(item, response) : routeSteps(item, response); }
  // After show me: back to the revealed state.
  function settle(item) {
    if (!st || st.item !== item) return;
    focus(-1);
    clearShow();
    if (st.revealed) { showTruth(item); st.verdict.hidden = false; }
  }
  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    return play(steps(item, response), ctx, { name: 'show-me' }).then(function () { settle(item); });
  }

  // The Watch: the route without one barrier, the barrier drops in, the route goes round past the key; on wires (a
  // demo the tutorial does not use) the trace.
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    var list, drop = item.form === 'route' ? lib.demoDrop(item) : null;
    if (!drop) list = steps(item, null);
    else {
      var L = LETTERS[item.key], grow = null, fall = null;
      list = [
        { ms: 2600, caption: cap('route0', { n: drop.length }), enter: function () { st.demoOn = true; draw(item, drop.closed); clearShow(); focus(-1); grow = bothEnds(item, drop.route); grow(0); },
          update: function (k) { if (grow) grow(k); }, exit: function () { if (grow) grow(1); } },
        { ms: 1600, caption: cap('drop'), enter: function () {
          draw(item, item.closed); clearShow(); line(nodesD(item, drop.route), 'ex-routes-path is-faint');
          fall = st.L.bars.querySelector('[data-seg="' + drop.barrier + '"]');
          if (fall) fall.classList.add('is-new');
        }, update: function (k) { if (fall) fall.style.opacity = String(0.15 + 0.85 * Math.min(1, k * 1.6)); }, exit: function () { if (fall) fall.style.opacity = ''; } },
        { ms: 2800, caption: cap('reroute', { n: item.length, L: L }), enter: function () { draw(item, item.closed); clearShow(); grow = bothEnds(item, item.route); grow(0); },
          update: function (k) { if (grow) grow(k); }, exit: function () { if (grow) grow(1); } },
        { ms: 2200, caption: cap('letters', { L: L }), enter: function () { draw(item, item.closed); clearShow(); line(nodesD(item, item.route), 'ex-routes-path'); ringMark(item, item.key, 'is-key'); focus(item.key); } },
      ];
    }
    return play(list, ctx, { name: 'demo', caption: caption || null }).then(function () {
      if (!st || st.item !== item) return;
      st.demoOn = false;
      draw(item, item.closed);
      focus(-1);
      if (st.revealed) showTruth(item);
    });
  }

  /* ---------- the rules card's pictures ---------- */

  var RULE_ITEMS = { map: [34, { field: 2, traps: 0 }], route: [34, { field: 2, traps: 0 }], letters: [34, { field: 2, traps: 0 }], wires: [25, { field: 0, traps: 0 }] };
  function drawRule(host, fig) {
    var spec = RULE_ITEMS[fig] || RULE_ITEMS.map, item = def.generate(PX.rng(spec[0]), spec[1]);
    var keep = st, tmp = { L: {}, opts: [] }, svg = S.svg(PL, PL, { class: 'ex-routes-plate ex-routes-rule', 'aria-hidden': 'true', focusable: 'false' });
    ['streets', 'corr', 'trail', 'bars', 'wires', 'hi', 'pins', 'marks', 'over'].forEach(function (k) { tmp.L[k] = el('g', { class: 'ex-routes-' + k }); svg.appendChild(tmp.L[k]); });
    tmp.root = { setAttribute: function () {} };
    st = tmp;
    try {
      draw(item);
      if (fig === 'map') clear(st.L.marks);
      if (fig === 'route') { clear(st.L.marks); line(nodesD(item, item.route), 'ex-routes-path'); }
      if (fig === 'letters') { line(nodesD(item, item.route), 'ex-routes-path'); ringMark(item, item.key, 'is-key'); }
      if (fig === 'wires') { st.L.hi.appendChild(el('path', { class: 'ex-routes-hiwire', d: wireTrace(item, item.ask).d })); ringMark(item, item.key, 'is-key'); }
    } finally { st = keep; }
    // the card is outside the trial: its own .ex-routes wrapper carries the styles
    host.appendChild(h('div.ex-routes.ex-routes-rulefig', svg));
  }

  function unmount() {
    if (!st) return;
    focus(-1);
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('routes', {
    layout: 'stem+options',
    optionKeys: 'letters-only', // A–D (A–E on wires): the wires' own numbers are not answer keys (CONTRACT-v1.2 W1)
    css: true,
    mount: mount,
    present: present,
    drawOption: drawOption,
    optionLabel: optionLabel,
    gridCols: gridCols,
    reveal: reveal,
    showMe: showMe,
    demo: demo,
    drawRule: drawRule,
    unmount: unmount,
    // for tests: the steps show me would play
    steps: function (item, response) { return st ? steps(item, response) : []; },
  });
})(window.PX);
