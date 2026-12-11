/* EX-24 Pen in mind (experimental): view (SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md). layout 'stem+options':
   the drawings (shape) or the counts 0–3 (cross) are the options; an end-point item (where) takes its own input on the
   dots (layoutFor → 'custom', collect).
   - present() shows the dots with the start ringed, then times the moves itself from the paint of that first frame
     (lib.timeline: a lead-in, each move shown onMs of its slot, a blank hold after the last): one move at a time on
     the card above the dots, an arrow and a count, and a pip per move. Nothing else changes on the page while they
     play, no line is drawn (Try 1's assist draws the first move as it shows), and the options wait hidden: a drawing
     item's grid is not laid out at all (the dots take its room on a phone), a count item's numbers are veiled. When
     the hold ends the question comes in one frame (a drawing item's dots give way to its four drawings) and present
     resolves with that frame's paint, so the answer clock starts when the question can be read. The largest frame gap
     while the moves played is kept for the player (exposure(): over 100 ms the trial is voided, rule 7); a pause
     freezes the moves (pause, resume). Changes come at most every 0.8 s, never faster than 3 Hz (rule 8), and none
     moves, so reduced motion changes nothing here (show me and the Watch are the runner's).
   - The end point: tap a dot (the ring moves there) and tap it again or This dot; or move the ring with the arrow
     keys and press Enter. The ring starts on the start dot.
   - reveal: a drawing item's verdict; a count item draws the line on the dots with every dot it meets ringed and
     numbered; an end-point item draws the line, the dot it stops on and a ✗ on a wrong dot.
   - show me (ctx.play): the answer at once (the player opens show me after a wrong answer, so the answer never waits
     for the replay; a drawing item's key drawn by the pen in its own cell, then where a wrong pick differs, dashed),
     then the moves again, each drawn as its caption names it, and the answer again from the same trace the validator
     makes (lib.trace): rings on the dots a count item's line meets, the stop of an end-point item.
   - A legend under the question names the drawings' marks (the ring: start; the square: stop) wherever a drawing
     item's drawings show.
   - demo (Watch): the moves with the pen drawing, the same moves with the pen invisible, the line, the answer.
   - drawRule(el, fig): 'start', 'move', 'line' for the rules card. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, S = PX.core.svg, h = PX.ui.h;
  var def = PX.ex.get('penmind'), lib = def.lib;
  var U = 100, PAD = 50;          // dot spacing and margin, in board units
  var STUTTER_MS = 100;           // a frame gap longer than this while the moves play voids the trial
  var st = null;

  function learn() { return PX.ex.learn('penmind') || {}; }
  function cap(key, vars) {
    return String((learn().captions || {})[key] || '').replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function question(item) { var q = learn().questions || {}; return q[item.params.variant] || ''; }
  function variantOf(item) { return item && item.params ? item.params.variant : 'shape'; }
  function xy(p) { return [PAD + U * p[0], PAD + U * p[1]]; }
  function size(L) { return 2 * PAD + U * (L - 1); }
  function clear(g) { while (g && g.firstChild) g.removeChild(g.firstChild); }
  function upper(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function moveWords(m) { return lib.arrowOf(m) + ' ' + lib.lenOf(m) + ' (' + lib.wordOf(m) + ')'; }
  function optName(i, ctx) { return ctx && typeof ctx.optionName === 'function' ? ctx.optionName(i) : String(i + 1); }

  /* ---------- the dots ---------- */

  // A board: the dots, then layers for the line, marks and the cursor. → { svg, line, marks, cursor, dots }
  function board(L, cls) {
    var n = size(L), svg = S.svg(n, n, { class: cls, 'aria-hidden': 'true', focusable: 'false' });
    var dots = S.el('g', { class: 'ex-penmind-dots' }), line = S.el('g', { class: 'ex-penmind-line' }), marks = S.el('g', { class: 'ex-penmind-marks' });
    var cursor = S.el('circle', { class: 'ex-penmind-cursor', r: 40, cx: PAD, cy: PAD }); // outside the start's ring (26)
    cursor.style.display = 'none';
    for (var y = 0; y < L; y++) for (var x = 0; x < L; x++) dots.appendChild(S.el('circle', { class: 'ex-penmind-dot', cx: PAD + U * x, cy: PAD + U * y, r: 9 }));
    svg.appendChild(dots); svg.appendChild(line); svg.appendChild(marks); svg.appendChild(cursor);
    return { svg: svg, line: line, marks: marks, cursor: cursor, L: L };
  }
  function startRing(b, p, small) { var c = xy(p); b.marks.appendChild(S.el('circle', { class: 'ex-penmind-start', cx: c[0], cy: c[1], r: small ? 24 : 26 })); }
  // The line through corner points pts[0..i] and a fraction k of the way to pts[i + 1].
  function polyTo(pts, i, k) {
    var out = [];
    for (var j = 0; j <= i && j < pts.length; j++) out.push(xy(pts[j]));
    if (k > 0 && i + 1 < pts.length) {
      var a = xy(pts[i]), b = xy(pts[i + 1]);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
    return out;
  }
  function drawLine(g, pts, cls) {
    if (pts.length < 2) return null;
    var p = S.el('polyline', { class: cls || 'ex-penmind-path', points: pts.map(function (q) { return Math.round(q[0]) + ',' + Math.round(q[1]); }).join(' ') });
    g.appendChild(p);
    return p;
  }
  function endDot(b, p, cls) { var c = xy(p); b.marks.appendChild(S.el('rect', { class: cls || 'ex-penmind-end', x: c[0] - 17, y: c[1] - 17, width: 34, height: 34, rx: 5 })); }
  function meetRing(b, p, n) {
    var c = xy(p), g = S.el('g', { class: 'ex-penmind-meet' });
    g.appendChild(S.el('circle', { cx: c[0], cy: c[1], r: 34 }));
    if (n) g.appendChild(S.text(c[0] + 38, c[1] - 38, String(n), { class: 'ex-penmind-meet-n' }));
    b.marks.appendChild(g);
  }
  function cross(b, p) { var c = xy(p); b.marks.appendChild(S.text(c[0], c[1], '✗', { class: 'ex-penmind-x' })); }

  /* ---------- mount, phases ---------- */

  function mount(ctx) {
    var card = h('div.ex-penmind-card', { 'aria-hidden': 'true' }, h('span.ex-penmind-arrow', ''), h('span.ex-penmind-count.px-num', ''));
    var pips = h('div.ex-penmind-pips', { 'aria-hidden': 'true' });
    var ask = h('p.ex-penmind-ask');
    var boardBox = h('div.ex-penmind-board');
    var here = PX.ui.button('This dot', { kind: 'primary', small: true, onClick: function () { confirmDot('pointer'); } });
    here.classList.add('ex-penmind-here');
    var verdict = h('div.ex-verdict.ex-penmind-verdict', { hidden: true, role: 'status' });
    var stage = h('div.ex-stage.ex-penmind-stage', boardBox);
    var strip = h('div.ex-penmind-strip', card, pips);
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), desc = h('p.px-sr'), live = h('p.px-sr', { 'aria-live': 'assertive' });
    // which end is which on the drawings (shown wherever a drawing item's drawings are: CSS)
    var key = h('p.ex-penmind-key', h('span.ex-penmind-key-row', { 'aria-hidden': 'true' }, glyph('ring'), h('span', 'start'), glyph('square'), h('span', 'stop')),
      h('span.px-sr', 'In each drawing the ring marks where the pen started and the square where it stopped.'));
    // the verdict outside the dots: a drawing item's dots give way to its drawings once the question comes
    var root = h('div.ex-penmind-stem', strip, ask, key, stage, h('div.ex-penmind-act', here), verdict, caption, desc, live);
    ctx.host.appendChild(root);
    st = {
      ctx: ctx, root: root, card: card, pips: pips, ask: ask, boardBox: boardBox, here: here, verdict: verdict, stage: stage, caption: caption, desc: desc, live: live,
      b: null, item: null, tr: null, token: 0, loopStop: null, pending: null, exposure: null, grid: null, optItem: null, opts: [],
      collecting: false, respond: null, popKeys: null, cur: null, demoing: false, paused: 0, pausedMs: 0,
    };
    here.hidden = true;
    root.addEventListener('pointerdown', onPointer);
  }
  function phase(name) { if (st) st.root.setAttribute('data-phase', name); }
  // The legend's marks, drawn as the drawings draw them: the start's ring, the stop's square.
  function glyph(kind) {
    var g = S.svg(40, 40, { class: 'ex-penmind-glyph', 'aria-hidden': 'true', focusable: 'false' });
    g.appendChild(kind === 'ring' ? S.el('circle', { class: 'ex-penmind-start', cx: 20, cy: 20, r: 13 }) : S.el('rect', { class: 'ex-penmind-end', x: 8, y: 8, width: 24, height: 24, rx: 4 }));
    return g;
  }
  // A drawing item's grid: not laid out while the moves play (the dots take its room), shown with the question.
  function gridMode(mode) {
    if (!st || !st.grid) return;
    st.grid.classList.toggle('ex-penmind-nogrid', mode === 'none');
    st.grid.classList.toggle('ex-penmind-veil', mode === 'veil');
    st.grid.classList.toggle('ex-penmind-mini', mode === 'mini'); // the Watch: a small row under the dots
  }
  function setCard(m, i, n) {
    var a = st.card.firstChild, c = st.card.lastChild;
    a.textContent = m ? lib.arrowOf(m) : '';
    c.textContent = m ? String(lib.lenOf(m)) : '';
    st.card.classList.toggle('is-on', !!m);
    var kids = st.pips.children;
    for (var j = 0; j < kids.length; j++) { kids[j].classList.toggle('is-now', j === i); kids[j].classList.toggle('is-past', i >= 0 && j < i); }
    if (m && st.live) st.live.textContent = upper(lib.wordOf(m));
  }
  function setPips(n) { clear(st.pips); for (var i = 0; i < n; i++) st.pips.appendChild(h('span.ex-penmind-pip')); }
  function build(item) {
    clear(st.boardBox);
    st.b = board(item.L, 'ex-penmind-svg');
    st.boardBox.appendChild(st.b.svg);
    startRing(st.b, item.start);
    st.tr = lib.trace(item.L, item.start, item.moves);
    setPips(item.moves.length);
    setCard(null, -1);
  }
  function clearBoard() { if (!st || !st.b) return; clear(st.b.line); clear(st.b.marks); startRing(st.b, st.item.start); }
  function describe(item) {
    var v = variantOf(item), s = item.start;
    return 'Dots, ' + item.L + ' by ' + item.L + '. An invisible pen starts on the ringed dot, row ' + (s[1] + 1) + ', column ' + (s[0] + 1) + '. ' +
      item.moves.length + ' moves come one at a time, an arrow and a number of dots, each read out as it shows. Then: ' +
      (v === 'shape' ? 'which of four drawings the pen made.' : v === 'cross' ? 'how many times its line crossed or touched itself, 0 to 3.' : 'the dot it stopped on: arrow keys move a ring, Enter picks the dot.');
  }

  /* ---------- the options ---------- */

  function drawShape(el, item, i) {
    var b = board(item.L, 'ex-penmind-opt-svg'), o = item.options[i], t = lib.trace(item.L, item.start, o.moves);
    drawLine(b.line, t.pts.map(xy), 'ex-penmind-path');
    startRing(b, item.start, true);
    endDot(b, t.end);
    el.appendChild(h('span.ex-penmind-opt', b.svg));
    return { el: el, b: b, tr: t };
  }
  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    if (st.optItem !== item) { st.optItem = item; st.opts = []; }
    var v = variantOf(item);
    if (v === 'shape') st.opts[i] = drawShape(el, item, i);
    else { el.appendChild(h('span.ex-answer.ex-penmind-num', h('span.ex-answer-text.px-num', String(item.options[i])))); st.opts[i] = { el: el }; }
    st.grid = el.closest ? el.closest('.px-choices') : null;
    gridMode(v === 'shape' ? 'none' : 'veil');
  }
  function optionLabel(item, i) {
    if (variantOf(item) === 'cross') { var n = item.options[i]; return n === 0 ? 'No crossings' : n === 1 ? 'One crossing' : n + ' crossings'; }
    var o = item.options[i];
    return 'Drawing ' + (i + 1) + ': ' + (o ? o.moves.map(lib.wordOf).join(', ') : '');
  }
  function gridCols(item) {
    if (variantOf(item) === 'cross') return 4;
    var narrow = false;
    try { narrow = !!(window.matchMedia && window.matchMedia('(max-width: 40rem)').matches); } catch (e) { narrow = false; }
    return narrow ? 2 : 4;
  }
  function focusOpt(i) {
    st.opts.forEach(function (o, j) { var c = o && o.el && o.el.closest ? o.el.closest('.px-choice') : null; if (c) c.classList.toggle('ex-focus', j === i); });
  }

  /* ---------- present: the moves, then the question ---------- */

  function stopLoop() {
    if (st && st.loopStop) { st.loopStop(); st.loopStop = null; }
    if (st && st.pending) { var p = st.pending; st.pending = null; p(); }
  }
  function askText(item) {
    var hint = variantOf(item) === 'where' && !(st.ctx && st.ctx.settings && st.ctx.settings.keyHints === false) ? ' Arrow keys move the ring; Enter picks.' : '';
    return question(item) + hint;
  }
  function toAsk(item) {
    setCard(null, -1);
    st.ask.textContent = askText(item);
    phase('ask');
    gridMode('show');
  }
  function present(item, ctx) {
    if (!st) mount(ctx);
    stopLoop();
    endCollect();
    var token = ++st.token;
    st.item = item;
    st.ctx = ctx;
    st.exposure = null;
    st.paused = 0; st.pausedMs = 0;
    st.root.setAttribute('data-variant', variantOf(item));
    st.root.classList.remove('is-revealed');
    st.verdict.hidden = true;
    st.caption.textContent = '';
    st.ask.textContent = '';
    st.live.textContent = '';
    st.desc.textContent = describe(item);
    st.here.hidden = true;
    focusOpt(-1);
    build(item);
    phase('look');
    gridMode(variantOf(item) === 'shape' ? 'none' : 'veil');
    // A Watch demo plays the moves itself (view.demo); the item waits on its dots.
    if (ctx && ctx.demo) { st.ask.textContent = ''; return timing.nextPaint(); }
    var assist = ctx && ctx.assist && ctx.assist.first;
    if (assist) st.caption.textContent = cap('assist', { move: moveWords(item.moves[0]) });
    var scale = ctx && ctx.fast ? 0.02 : 1, tl = lib.timeline(item, scale), half = 8;
    return timing.nextPaint().then(function (t0) {
      return new Promise(function (resolve) {
        if (!st || st.token !== token) { resolve(t0); return; }
        var shown = -2, last = t0, maxGap = 0, drawn = false;
        st.pending = function () { resolve(t0); };
        st.loopStop = timing.loop(function (dt, now) {
          if (!st || st.token !== token) { resolve(t0); return false; }
          if (now - last > maxGap) maxGap = now - last;
          last = now;
          if (st.paused) return true;
          var el = now - t0 - st.pausedMs, want = -1;
          for (var i = 0; i < tl.moves.length; i++) if (el >= tl.moves[i][0] - half && el < tl.moves[i][1] - half) { want = i; break; }
          if (want !== shown) {
            shown = want;
            setCard(want >= 0 ? item.moves[want] : null, want);
            if (assist && want === 0 && !drawn) { drawn = true; drawLine(st.b.line, polyTo(st.tr.pts, 1, 0), 'ex-penmind-path is-assist'); }
          }
          if (el < tl.ask - half) return true;
          st.loopStop = null;
          toAsk(item);
          timing.nextPaint().then(function (t1) {
            if (st && st.token === token) {
              st.exposure = { plannedMs: Math.round(tl.ask), paintMs: Math.round(t1 - t0 - st.pausedMs), maxGapMs: Math.round(maxGap), stutter: !(ctx && ctx.fast) && maxGap > STUTTER_MS };
              st.pending = null;
            }
            resolve(t1);
          });
          return false;
        });
      });
    });
  }
  // The player's pause during the moves (the trial is voided; Resume may still answer it): the moves wait.
  function pause() { if (st && !st.paused) st.paused = timing.now(); }
  function resume() { if (st && st.paused) { st.pausedMs += timing.now() - st.paused; st.paused = 0; } }

  /* ---------- the end point: the view's own input ---------- */

  function setCursor(p) {
    st.cur = p;
    var c = xy(p);
    st.b.cursor.setAttribute('cx', c[0]); st.b.cursor.setAttribute('cy', c[1]);
    st.b.cursor.style.display = '';
    st.root.setAttribute('data-cursor', p[0] + ',' + p[1]);
  }
  function collect(item, ctx, respond) {
    if (!st || st.item !== item || variantOf(item) !== 'where') return;
    endCollect();
    st.collecting = true;
    st.respond = respond;
    st.here.hidden = false;
    setCursor(item.start.slice());
    var mv = function (dx, dy) { return function () { if (!st.collecting || st.demoing) return false; var p = st.cur, L = item.L; setCursor([Math.max(0, Math.min(L - 1, p[0] + dx)), Math.max(0, Math.min(L - 1, p[1] + dy))]); st.input = 'keys'; } ; };
    var map = { ArrowLeft: mv(-1, 0), ArrowRight: mv(1, 0), ArrowUp: mv(0, -1), ArrowDown: mv(0, 1), Enter: function () { return confirmDot('keys'); }, Space: function () { return confirmDot('keys'); } };
    map.repeat = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    st.popKeys = ctx && ctx.keys ? ctx.keys.push(map, { through: true }) : null;
    if (!st.demoing) st.ask.textContent = askText(item);
  }
  function endCollect() {
    if (!st) return;
    st.collecting = false;
    st.respond = null;
    if (st.popKeys) { st.popKeys(); st.popKeys = null; }
  }
  function confirmDot(input) {
    if (!st || !st.collecting || st.demoing || !st.cur) return false;
    var r = st.respond, p = st.cur;
    endCollect();
    st.here.hidden = true;
    if (r) r({ x: p[0], y: p[1] }, { input: input === 'keys' ? 'keys' : st.input || 'pointer', amode: input === 'keys' ? 'keys' : 'place' });
    return true;
  }
  // A tap on the dots: the nearest dot within half the spacing takes the ring; a tap on the ringed dot picks it.
  function onPointer(e) {
    if (!st || !st.collecting || st.demoing || !st.b || !st.b.svg.contains(e.target)) return;
    var r = st.b.svg.getBoundingClientRect();
    if (!r.width) return;
    var k = size(st.item.L) / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    var gx = Math.round((x - PAD) / U), gy = Math.round((y - PAD) / U), L = st.item.L;
    if (gx < 0 || gy < 0 || gx >= L || gy >= L) return;
    var c = xy([gx, gy]);
    if (Math.abs(c[0] - x) > U / 2 || Math.abs(c[1] - y) > U / 2) return;
    e.preventDefault();
    st.input = e.pointerType === 'touch' ? 'touch' : 'pointer';
    if (st.cur && st.cur[0] === gx && st.cur[1] === gy && st.tapped) { confirmDot(st.input); return; }
    st.tapped = true;
    setCursor([gx, gy]);
  }

  /* ---------- reveal ---------- */

  function showLine(item) {
    clearBoard();
    drawLine(st.b.line, st.tr.pts.map(xy), 'ex-penmind-path');
    endDot(st.b, st.tr.end);
  }
  function reveal(item, response, result, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    stopLoop();
    endCollect();
    st.tapped = false;
    st.here.hidden = true;
    st.b.cursor.style.display = 'none';
    st.root.classList.add('is-revealed');
    st.caption.textContent = '';
    var v = variantOf(item), n = st.tr.meets.length, text;
    if (v === 'shape') {
      text = (result && result.correct ? '✓ ' : '') + 'Drawing ' + optName(item.key, ctx) + ' is the line the pen made';
    } else if (v === 'cross') {
      showLine(item);
      st.tr.meets.forEach(function (p, j) { meetRing(st.b, p, n > 1 ? j + 1 : 0); });
      text = (result && result.correct ? '✓ ' : '') + (n === 0 ? 'The line never met itself' : n === 1 ? 'The line met itself once' : 'The line met itself ' + n + ' times');
    } else {
      showLine(item);
      if (response && typeof response.x === 'number' && !(result && result.correct)) {
        var rx = Math.round(response.x), ry = Math.round(response.y);
        if (rx >= 0 && ry >= 0 && rx < item.L && ry < item.L) cross(st.b, [rx, ry]);
      }
      text = (result && result.correct ? '✓ ' : '') + 'The pen stopped in the square';
    }
    st.verdict.textContent = text;
    st.verdict.setAttribute('data-kind', result && result.correct ? 'same' : 'diff');
    st.verdict.hidden = false;
    phase('reveal');
    return timing.wait(ctx && ctx.fast ? 0 : 250);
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
      var i = -1, el = 0;
      function begin() {
        i++;
        if (i >= list.length) { resolve(); return false; }
        el = 0;
        if (list[i].caption && opts && opts.caption) opts.caption(list[i].caption);
        if (list[i].enter) list[i].enter();
        return true;
      }
      if (!begin()) return;
      timing.loop(function (dt) {
        el += dt;
        var s = list[i], k = Math.min(1, el / Math.max(1, s.ms * scale));
        if (s.update) s.update(k);
        if (k >= 1) { if (s.exit) s.exit(); return begin(); }
        return true;
      });
    });
  }
  // The moves drawn on the dots, one step each; captioned: each move names itself (show me) or one caption leads (Watch).
  function moveSteps(item, ms, each, first) {
    var pts = st.tr.pts, n = item.moves.length, out = [];
    item.moves.forEach(function (m, i) {
      var c = each ? cap('replay', { i: i + 1, n: n, move: moveWords(m) }) : i === 0 ? first : undefined;
      out.push({
        ms: ms, caption: c,
        enter: function () { if (i === 0) clearBoard(); clear(st.b.line); drawLine(st.b.line, polyTo(pts, i, 0)); setCard(m, i); },
        update: function (k) { clear(st.b.line); drawLine(st.b.line, polyTo(pts, i, k)); },
        exit: function () { clear(st.b.line); drawLine(st.b.line, polyTo(pts, i + 1, 0)); },
      });
    });
    return out;
  }
  // The answer, from the trace (the validator's): rings and numbers for a count, the stop for an end point.
  function answerSteps(item, response, demo) {
    var v = variantOf(item), n = st.tr.meets.length, out = [];
    var lined = function () { phase('showme'); showLine(item); setCard(null, -1); };
    if (v === 'cross') {
      var c0 = n === 0 ? cap('cross0') : n === 1 ? cap('cross1') : cap('crossN', { n: n });
      out.push({ ms: 2600, caption: c0, enter: function () { lined(); st.tr.meets.forEach(function (p, j) { meetRing(st.b, p, n > 1 ? j + 1 : 0); }); focusOpt(item.key); } });
      if (!demo && typeof response === 'number' && response !== item.key && response >= 0 && response < 4) {
        out.push({ ms: 1600, caption: cap('said', { said: item.options[response] }), enter: function () { lined(); st.tr.meets.forEach(function (p, j) { meetRing(st.b, p, n > 1 ? j + 1 : 0); }); focusOpt(response); } });
      }
    } else if (v === 'where') {
      out.push({ ms: 2200, caption: cap('where'), enter: function () {
        lined();
        if (!demo && response && typeof response.x === 'number' && (Math.round(response.x) !== item.key.x || Math.round(response.y) !== item.key.y)) cross(st.b, [Math.round(response.x), Math.round(response.y)]);
      } });
    }
    return out;
  }
  // Drawing items: the key drawing redrawn move by move in its own cell; a wrong pick's other lines dashed.
  function shapeSteps(item, response) {
    var key = item.key, o = st.opts[key], out = [], n = item.moves.length;
    if (!o) return out;
    var pts = o.tr.pts;
    var reset = function () { restoreOpts(item); };
    var over = function () { if (!o.over) { o.over = S.el('g', { class: 'ex-penmind-over' }); o.b.svg.appendChild(o.over); } return o.over; };
    // the answer at once (a wrong pick's differences next), then the moves again from the start
    out.push({ ms: 1800, caption: cap('shapeKey', { opt: optName(key, st.ctx) }), enter: function () { reset(); focusOpt(key); var g = over(); clear(g); drawLine(g, pts.map(xy), 'ex-penmind-pen'); } });
    if (typeof response === 'number' && response !== key && response >= 0 && response < 4 && st.opts[response]) {
      var w = st.opts[response];
      out.push({ ms: 2600, caption: cap('notThis', { opt: optName(response, st.ctx) }), enter: function () {
        focusOpt(response);
        clear(w.b.marks); startRing(w.b, item.start, true); endDot(w.b, w.tr.end);
        diffEdges(w.tr, o.tr).forEach(function (e) { w.b.marks.appendChild(S.el('line', { class: 'ex-penmind-diff', x1: e[0], y1: e[1], x2: e[2], y2: e[3] })); });
      } });
    }
    out.push({ ms: 900, caption: cap('start'), enter: function () { reset(); focusOpt(key); o.b.svg.classList.add('is-tracing'); clear(over()); } });
    item.moves.forEach(function (m, i) {
      out.push({
        ms: 900, caption: cap('replay', { i: i + 1, n: n, move: moveWords(m) }),
        enter: function () { focusOpt(key); o.b.svg.classList.add('is-tracing'); var g = over(); clear(g); drawLine(g, polyTo(pts, i, 0), 'ex-penmind-pen'); },
        update: function (k) { var g = over(); clear(g); drawLine(g, polyTo(pts, i, k), 'ex-penmind-pen'); },
        exit: function () { var g = over(); clear(g); drawLine(g, polyTo(pts, i + 1, 0), 'ex-penmind-pen'); },
      });
    });
    out.push({ ms: 1800, caption: cap('shape', { opt: optName(key, st.ctx) }), enter: function () { focusOpt(key); var g = over(); clear(g); drawLine(g, pts.map(xy), 'ex-penmind-pen'); } });
    return out;
  }
  // Every drawing as drawn: no trace, no marks but its start and end.
  function restoreOpts(item) {
    st.opts.forEach(function (x) {
      if (!x || !x.b) return;
      x.b.svg.classList.remove('is-tracing');
      clear(x.b.marks);
      startRing(x.b, item.start, true);
      endDot(x.b, x.tr.end);
      if (x.over && x.over.parentNode) x.over.parentNode.removeChild(x.over);
      x.over = null;
    });
  }
  // Unit edges of trace a that trace b lacks, as board coordinates [x1, y1, x2, y2].
  function diffEdges(a, b) {
    var L = st.item.L, set = {}, out = [];
    b.edges.forEach(function (e) { set[e] = true; });
    a.edges.forEach(function (e) {
      if (set[e]) return;
      var hz = e < L * L, q = hz ? e : e - L * L, x = q % L, y = (q - x) / L, p0 = xy([x, y]), p1 = xy(hz ? [x + 1, y] : [x, y + 1]);
      out.push([p0[0], p0[1], p1[0], p1[1]]);
    });
    return out;
  }
  // The answer at once, as the reveal showed it (show me opens on it after a wrong answer, so it never waits for the
  // replay), with the player's own answer named.
  function answerFirst(item, response) {
    var v = variantOf(item), n = st.tr.meets.length;
    if (v === 'cross') {
      var wrong = typeof response === 'number' && response !== item.key && response >= 0 && response < 4;
      var c = (n === 0 ? cap('cross0') : n === 1 ? cap('cross1') : cap('crossN', { n: n })) + (wrong ? ' ' + cap('said', { said: item.options[response] }) : '');
      return { ms: 2400, caption: c, enter: function () { phase('showme'); showLine(item); setCard(null, -1); st.tr.meets.forEach(function (p, j) { meetRing(st.b, p, n > 1 ? j + 1 : 0); }); focusOpt(item.key); } };
    }
    var off = response && typeof response.x === 'number' && (Math.round(response.x) !== item.key.x || Math.round(response.y) !== item.key.y);
    return { ms: 2200, caption: cap('where') + (off ? ' ' + cap('tapped') : ''), enter: function () {
      phase('showme'); showLine(item); setCard(null, -1);
      if (off) cross(st.b, [Math.round(response.x), Math.round(response.y)]);
    } };
  }
  function steps(item, response) {
    if (variantOf(item) === 'shape') return shapeSteps(item, response);
    phase('showme');
    return [answerFirst(item, response), { ms: 900, caption: cap('start'), enter: function () { phase('showme'); clearBoard(); setCard(null, -1); focusOpt(-1); } }]
      .concat(moveSteps(item, 1000, true)).concat(answerSteps(item, response, false));
  }
  function settle(item) {
    if (!st || st.item !== item) return;
    focusOpt(-1);
    setCard(null, -1);
    if (variantOf(item) === 'shape') restoreOpts(item);
    phase(st.root.classList.contains('is-revealed') ? 'reveal' : 'ask');
  }
  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    return play(steps(item, response), ctx, { name: 'show-me' }).then(function () { settle(item); });
  }

  // The Watch: the moves with the pen drawing (one caption), the same moves with the pen invisible, the line, the answer.
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    stopLoop();
    st.demoing = true;
    var v = variantOf(item), look = function () { phase('demo'); gridMode(v === 'shape' ? 'mini' : 'show'); st.ask.textContent = ''; focusOpt(-1); };
    var list = [{ ms: 1600, caption: cap('start') + ' ' + cap('watch'), enter: function () { look(); clearBoard(); setCard(null, -1); } }];
    list = list.concat(moveSteps(item, 1500, false, undefined).map(function (s, i) { var e = s.enter; s.enter = function () { look(); e(); }; return s; }));
    list.push({ ms: 1800, caption: cap('hidden'), enter: function () { look(); clearBoard(); setCard(null, -1); } });
    item.moves.forEach(function (m, i) {
      list.push({ ms: 1200, enter: function () { look(); clear(st.b.line); setCard(m, i); }, exit: function () { setCard(null, -1); } });
    });
    list.push({ ms: 2000, caption: cap('line'), enter: function () { look(); phase('demo'); showLine(item); setCard(null, -1); } });
    if (v === 'shape') {
      list.push({ ms: 2400, caption: cap('shape', { opt: optName(item.key, ctx) }), enter: function () { toAsk(item); focusOpt(item.key); } });
    } else {
      answerSteps(item, null, true).forEach(function (s) { var e = s.enter; s.enter = function () { look(); e(); if (v === 'cross') focusOpt(item.key); }; list.push(s); });
    }
    return play(list, ctx, { name: 'demo', caption: caption || null }).then(function () {
      if (!st || st.item !== item) return;
      st.demoing = false;
      focusOpt(-1);
      setCard(null, -1);
      clearBoard();
      toAsk(item);
      if (v === 'where' && st.collecting) setCursor(item.start.slice());
    });
  }

  /* ---------- the rules card's pictures ---------- */

  function drawRule(el, fig) {
    var L = 4, b = board(L, 'ex-penmind-rule'), start = [0, 2];
    startRing(b, start);
    if (fig === 'move') {
      drawLine(b.line, [xy(start), xy([2, 2])], 'ex-penmind-path is-ghost');
      b.svg.appendChild(S.text(200, 100, '→ 2', { class: 'ex-penmind-rule-word' }));
    } else if (fig === 'line') {
      drawLine(b.line, [xy(start), xy([2, 2]), xy([2, 0]), xy([3, 0])], 'ex-penmind-path is-ghost');
      b.svg.appendChild(S.text(330, 300, '?', { class: 'ex-penmind-rule-word' }));
    }
    el.appendChild(h('div.ex-penmind.ex-penmind-rulefig', b.svg));
  }

  function unmount() {
    if (!st) return;
    stopLoop();
    endCollect();
    gridMode('show');
    focusOpt(-1);
    st.root.removeEventListener('pointerdown', onPointer);
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('penmind', {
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
    drawRule: drawRule,
    unmount: unmount,
    pause: pause,
    resume: resume,
    // an end-point item takes its answer on the dots (the player then draws no grid)
    layoutFor: function (item) { return variantOf(item) === 'where' ? 'custom' : 'stem+options'; },
    collect: collect,
    // for the player and tests: the measured exposure of the current item, and the steps show me would play
    exposure: function () { return st && st.exposure ? Object.assign({}, st.exposure) : null; },
    steps: function (item, response) { return st ? steps(item, response) : []; },
  });
})(window.PX);
