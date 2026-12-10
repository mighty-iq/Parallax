/* EX-22 Glimpse: view (SVG; ARCHITECTURE.md §6, docs/dev/EXERCISE-GUIDE.md). layout 'stem+options': the plate is the
   stem, the four names are the options (words).
   - present() draws the fragments (and stray lines) on a 320-unit plate. Untimed items (glimpse level 0) show the
     names at once and resolve with the first paint. Timed items keep the names veiled (the choice grid laid out but
     invisible, so nothing moves) and time the exposure themselves, as Pattern Memory does: from the paint timestamp of
     the first frame that shows the picture, the picture gives way to the mask (stray lines all over the plate) and the
     names appear in the first frame within half a frame of the glimpse; present resolves with that frame's paint, so
     the answer clock starts when the names can be read. The measured exposure and whether a frame gap over 100 ms (a
     hidden tab, a stall) or an overrun of more than max(50 ms, 10 %) happened are kept for the player (exposure()):
     such a trial is voided (rule 7). Nothing else changes on the page during the exposure; one picture, one mask, no
     flashing (rule 8).
   - reveal: the picture comes back with the missing outline drawn in, dashed (colour never alone), stray lines faint;
     the verdict names the object.
   - show me (ctx.play): the missing lines fade back in; the telling parts are ringed (dashed); after a wrong name, the
     nearest reading of that object (the ideal observer's best fit, lib.observe) is drawn dotted, and the pieces that lie
     off it are marked ✗; the stray lines are named.
   - demo (Watch): the object whole, most of its outline fading away, the four names (shown throughout, as at the
     untimed level), the telling parts ringed.
   - ctx.assist ({ tell: true }, Try 1): the first telling part is ringed from the start.
   - drawRule(el, fig): small pictures for the rules card ('pieces', 'names', 'stray'), drawn from fixed items. */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, S = PX.core.svg, h = PX.ui.h;
  var def = PX.ex.get('glimpse'), lib = def.lib, PL = lib.PLATE;
  var st = null;

  function learn() { return PX.ex.learn('glimpse') || {}; }
  function cap(key, vars) {
    return String((learn().captions || {})[key] || '').replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function upper(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function word(id) { return upper(lib.nameOf(id)); }
  function iconOf(id) { return lib.ICONS[lib.catIndex(id)]; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function flatD(f) { var d = 'M' + f[0] + ' ' + f[1]; for (var i = 2; i < f.length; i += 2) d += 'L' + f[i] + ' ' + f[i + 1]; return d; }
  function pathD(p) { var d = ''; for (var i = 0; i < p.pts.length; i++) d += (i ? 'L' : 'M') + r1(p.pts[i][0]) + ' ' + r1(p.pts[i][1]); return d + (p.closed ? 'Z' : ''); }
  function clear(g) { while (g && g.firstChild) g.removeChild(g.firstChild); }
  function strokes(g, list) { clear(g); list.forEach(function (f) { g.appendChild(S.el('path', { d: flatD(f) })); }); }

  /* ---------- the plate ---------- */

  function plate(cls) {
    var svg = S.svg(PL, PL, { class: cls, 'aria-hidden': 'true', focusable: 'false' });
    return svg;
  }
  function mount(ctx) {
    var svg = plate('ex-glimpse-plate');
    var layer = function (cls) { var g = S.el('g', { class: cls }); svg.appendChild(g); return g; };
    var full = layer('ex-glimpse-full'), stray = layer('ex-glimpse-stray'), frags = layer('ex-glimpse-frags'), mask = layer('ex-glimpse-mask'), over = layer('ex-glimpse-over');
    var label = h('span.ex-label', '');
    var verdict = h('div.ex-verdict.ex-glimpse-verdict', { hidden: true, role: 'status' });
    var stage = h('div.ex-stage.ex-glimpse-stage', label, h('div.ex-glimpse-box', svg), verdict);
    var caption = h('p.ex-caption', { 'aria-live': 'polite' }), desc = h('p.px-sr');
    var root = h('div.ex-glimpse-stem', stage, caption, desc);
    ctx.host.appendChild(root);
    st = { ctx: ctx, root: root, stage: stage, svg: svg, full: full, stray: stray, frags: frags, mask: mask, over: over, label: label, verdict: verdict,
      caption: caption, desc: desc, item: null, optItem: null, opts: [], grid: null, token: 0, loopStop: null, pending: null, exposure: null, revealed: false };
  }
  function phase(name) { if (st) st.root.setAttribute('data-phase', name); }
  // The names hidden (the grid keeps its place) during a timed glimpse.
  function veil(on) { if (st && st.grid) st.grid.classList.toggle('ex-glimpse-veil', !!on); }
  function draw(item) {
    strokes(st.frags, item.frags);
    strokes(st.stray, item.clutter);
    clear(st.full);
    lib.outline(item).forEach(function (p) { st.full.appendChild(S.el('path', { d: pathD(p) })); });
    // the mask is built before the first frame (never at the swap, which must cost nothing)
    if (item.glimpseMs > 0) strokes(st.mask, lib.mask(item)); else clear(st.mask);
    clear(st.over);
    showPicture(true);
    showFull(0, false);
    st.mask.style.display = 'none';
  }
  function showPicture(on) { st.frags.style.display = on ? '' : 'none'; st.stray.style.display = on ? '' : 'none'; }
  // The whole outline: k in [0, 1] its opacity; whole: drawn in ink like the fragments (the Watch's first step),
  // else dashed, as the missing lines.
  function showFull(k, whole) {
    st.full.style.display = k > 0 ? '' : 'none';
    st.full.style.opacity = String(k);
    st.full.classList.toggle('is-whole', !!whole);
  }
  function showMask() { st.mask.style.display = ''; }
  function clearOver() { clear(st.over); }
  function focus(i) {
    st.opts.forEach(function (o, j) { var b = o && o.el.closest ? o.el.closest('.px-choice') : null; if (b) b.classList.toggle('ex-focus', j === i); });
  }
  // Dashed rings round the telling parts (from the drawing's own parts); `only`: the first one alone (Try 1's assist,
  // the "One telling part" card's first step done).
  function ringTell(item, only) {
    var icon = iconOf(item.cat), boxes = {}, tell = only ? icon.tell.slice(0, 1) : icon.tell;
    lib.outline(item).forEach(function (p) {
      if (tell.indexOf(p.part) < 0) return;
      var b = boxes[p.part] || (boxes[p.part] = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
      p.pts.forEach(function (q) { b.x0 = Math.min(b.x0, q[0]); b.y0 = Math.min(b.y0, q[1]); b.x1 = Math.max(b.x1, q[0]); b.y1 = Math.max(b.y1, q[1]); });
    });
    Object.keys(boxes).forEach(function (k) {
      var b = boxes[k], pad = 9, x0 = Math.max(3, b.x0 - pad), y0 = Math.max(3, b.y0 - pad), x1 = Math.min(PL - 3, b.x1 + pad), y1 = Math.min(PL - 3, b.y1 + pad);
      st.over.appendChild(S.el('rect', { class: 'ex-glimpse-ring', x: r1(x0), y: r1(y0), width: r1(x1 - x0), height: r1(y1 - y0), rx: 10 }));
    });
  }
  // The nearest reading of option i (a wrong name): its outline dotted, the pieces that lie off it marked ✗.
  function drawFit(item, i) {
    var f = lib.observe(item)[i];
    if (!f || f.j < 0) return;
    var shape = lib.bankShape(item.options[i], f.j, f.rot, f.mir), g = S.el('g', { class: 'ex-glimpse-fit' });
    shape.forEach(function (p) { g.appendChild(S.el('path', { d: pathD(p) })); });
    st.over.appendChild(g);
    var pts = [];
    lib.resample(shape, 2).forEach(function (r) { for (var q = 0; q < r.x.length; q++) pts.push(r.x[q], r.y[q]); });
    var off = item.frags.map(function (fr, n) {
      var sum = 0, cnt = 0;
      for (var a = 0; a < fr.length; a += 2) {
        var best = Infinity;
        for (var b = 0; b < pts.length; b += 2) { var dx = pts[b] - fr[a], dy = pts[b + 1] - fr[a + 1], d = dx * dx + dy * dy; if (d < best) best = d; }
        sum += Math.sqrt(best); cnt++;
      }
      return { n: n, d: sum / cnt, x: fr[Math.floor(fr.length / 4) * 2], y: fr[Math.floor(fr.length / 4) * 2 + 1] };
    }).filter(function (o) { return o.d > lib.DOUT; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 6);
    off.forEach(function (o) { st.over.appendChild(S.text(r1(o.x), r1(o.y), '✗', { class: 'ex-glimpse-x' })); });
  }
  function describe(item) {
    return 'A plate with an everyday object drawn in pieces, about ' + Math.round(item.kept * 100) + ' % of its outline' +
      (item.clutter.length ? ', among ' + item.clutter.length + ' stray lines' : '') + (item.rot ? ', turned ' + Math.abs(item.rot) + '°' : '') + '. ' +
      (item.glimpseMs ? 'It shows for ' + item.glimpseMs / 1000 + ' s; then four names appear.' : 'Four names: pick the one it is.');
  }

  /* ---------- view functions ---------- */

  // Ready phase: the names, veiled at once for a timed item (so they never show with the picture).
  function drawOption(el, item, i, ctx) {
    if (!st) mount(ctx);
    if (st.optItem !== item) { st.optItem = item; st.opts = []; }
    el.appendChild(h('span.ex-answer.ex-glimpse-opt', h('span.ex-answer-text', word(item.options[i]))));
    st.opts[i] = { el: el };
    st.grid = el.closest ? el.closest('.px-choices') : null;
    veil(item.glimpseMs > 0);
  }
  function optionLabel(item, i) { return word(item.options[i]); }
  function gridCols() {
    var narrow = false;
    try { narrow = !!(window.matchMedia && window.matchMedia('(max-width: 40rem)').matches); } catch (e) { narrow = false; }
    return narrow ? 2 : 4;
  }

  function stopLoop() {
    if (st && st.loopStop) { st.loopStop(); st.loopStop = null; }
    if (st && st.pending) { var p = st.pending; st.pending = null; p(); }
  }

  function present(item, ctx) {
    if (!st) mount(ctx);
    stopLoop();
    var token = ++st.token;
    st.item = item;
    st.ctx = ctx;
    st.revealed = false;
    st.exposure = null;
    st.verdict.hidden = true;
    st.caption.textContent = '';
    st.desc.textContent = describe(item);
    focus(-1);
    draw(item);
    var ms = item.glimpseMs || 0, timed = ms > 0;
    st.label.textContent = timed ? 'Glimpse · ' + ms / 1000 + ' s' : '';
    veil(timed);
    phase(timed ? 'look' : 'name');
    if (ctx && ctx.assist && ctx.assist.tell) { ringTell(item, true); st.caption.textContent = cap('assist'); }
    if (!timed) return timing.nextPaint();
    var plan = ctx && ctx.fast ? Math.max(30, ms * 0.02) : ms;
    return timing.nextPaint().then(function (t0) {
      return new Promise(function (resolve) {
        if (!st || st.token !== token) { resolve(t0); return; }
        var last = t0, maxGap = 0, half = 8;
        st.pending = function () { resolve(t0); };
        st.loopStop = timing.loop(function (dt, now) {
          if (!st || st.token !== token) { resolve(t0); return false; }
          if (now - last > maxGap) maxGap = now - last;
          last = now;
          if (now - t0 < plan - half) return true;
          var swap = now - t0;
          st.loopStop = null;
          showPicture(false);
          clearOver();
          showMask();
          veil(false);
          st.label.textContent = '';
          phase('name');
          timing.nextPaint().then(function (t1) {
            if (st && st.token === token) {
              var shown = t1 - t0, over = shown - plan;
              st.exposure = { plannedMs: Math.round(plan), swapMs: Math.round(swap), paintMs: Math.round(shown), maxGapMs: Math.round(maxGap),
                stutter: maxGap > 100 || (!(ctx && ctx.fast) && over > Math.max(50, plan * 0.1)) };
              st.pending = null;
            }
            resolve(t1);
          });
          return false;
        });
      });
    });
  }

  function reveal(item, response, result, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    stopLoop();
    st.revealed = true;
    st.mask.style.display = 'none';
    showPicture(true);
    st.root.classList.add('is-revealed');
    showFull(1, false);
    veil(false);
    st.label.textContent = '';
    phase('reveal');
    st.verdict.textContent = '✓ It is ' + lib.aOf(item.cat);
    st.verdict.setAttribute('data-kind', 'same');
    st.verdict.hidden = false;
    return timing.wait(ctx && ctx.fast ? 0 : 250);
  }

  /* ---------- show me and demo (steps for ctx.play) ---------- */

  function play(list, ctx, opts) {
    var o = opts || {};
    if (!o.caption) o.caption = function (text) { if (st) st.caption.textContent = text; };
    if (ctx && typeof ctx.play === 'function') return Promise.resolve(ctx.play(list, o));
    return runSteps(list, ctx, o);
  }
  // Minimal runner for players without ctx.play (no controls; honours fast), as in Hidden.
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

  function steps(item, response) {
    var key = item.key, icon = iconOf(item.cat), a = lib.aOf(item.cat), list = [];
    var revealedState = function () { st.mask.style.display = 'none'; showPicture(true); veil(false); };
    list.push({ ms: 1500, caption: cap('fill', { a: a }), enter: function () { revealedState(); clearOver(); focus(key); showFull(0, false); },
      update: function (k) { showFull(Math.max(0.05, k), false); }, exit: function () { showFull(1, false); } });
    list.push({ ms: 2400, caption: cap('tell', { tell: icon.tellText, a: a }), enter: function () { revealedState(); showFull(1, false); clearOver(); ringTell(item); focus(key); } });
    if (typeof response === 'number' && response !== key && response >= 0 && response < 4) {
      list.push({ ms: 3000, caption: cap('notThis', { a: lib.aOf(item.options[response]) }),
        enter: function () { revealedState(); showFull(0, false); clearOver(); drawFit(item, response); focus(response); } });
    }
    if (item.clutter.length) list.push({ ms: 1600, caption: cap('stray'), enter: function () { revealedState(); showFull(1, false); clearOver(); st.root.classList.add('is-strayfade'); focus(key); }, exit: function () { st.root.classList.remove('is-strayfade'); } });
    list.push({ ms: 1200, caption: cap('only', { a: a }), enter: function () { revealedState(); showFull(1, false); clearOver(); focus(key); } });
    return list;
  }
  // After show me: back to the revealed state.
  function settle(item) {
    if (!st || st.item !== item) return;
    focus(-1);
    clearOver();
    st.root.classList.remove('is-strayfade');
    if (st.revealed) { st.mask.style.display = 'none'; showPicture(true); showFull(1, false); veil(false); }
  }
  function showMe(item, response, ctx) {
    if (!st || st.item !== item) return Promise.resolve();
    return play(steps(item, response), ctx, { name: 'show-me' }).then(function () { settle(item); });
  }

  // The Watch: the object whole, most of it fading, the names, the telling parts.
  function demo(item, ctx, caption) {
    if (!st || st.item !== item) return Promise.resolve();
    var icon = iconOf(item.cat), a = lib.aOf(item.cat), name = lib.nameOf(item.cat);
    var list = [
      { ms: 2000, caption: cap('whole', { a: a }), enter: function () { stopLoop(); st.mask.style.display = 'none'; showPicture(true); clearOver(); focus(-1); veil(false); showFull(1, true); } },
      { ms: 2200, caption: cap('fade', { name: name }), enter: function () { st.mask.style.display = 'none'; showPicture(true); clearOver(); focus(-1); veil(false); showFull(1, true); },
        update: function (k) { showFull(Math.max(0.001, 1 - k), true); }, exit: function () { showFull(0, true); } },
      { ms: 2400, caption: cap('names'), enter: function () { showFull(0, true); showPicture(true); clearOver(); veil(false); focus(-1); } },
      { ms: 2600, caption: cap('tell', { tell: icon.tellText, a: a }), enter: function () { showFull(0, true); showPicture(true); veil(false); clearOver(); ringTell(item); focus(item.key); } },
    ];
    return play(list, ctx, { name: 'demo', caption: caption || null }).then(function () {
      if (!st || st.item !== item) return;
      focus(-1);
      clearOver();
      veil(false);
      showFull(st.revealed ? 1 : 0, false);
    });
  }

  /* ---------- the rules card's pictures ---------- */

  var RULE_ITEMS = { pieces: [599, { kept: 1, glimpse: 0, clutter: 0, turn: 0, options: 0 }], stray: [599, { kept: 1, glimpse: 0, clutter: 2, turn: 0, options: 0 }] };
  function drawRule(el, fig) {
    var svg = plate('ex-glimpse-rule');
    if (fig === 'names') {
      var names = ['Cup', 'House', 'Fish', 'Lamp'];
      names.forEach(function (n, i) {
        var y = 30 + i * 70;
        svg.appendChild(S.el('rect', { class: 'ex-glimpse-rule-box' + (i === 0 ? ' is-key' : ''), x: 40, y: y, width: 240, height: 54, rx: 8 }));
        svg.appendChild(S.text(160, y + 27, n, { class: 'ex-glimpse-rule-word' }));
      });
    } else {
      var spec = RULE_ITEMS[fig] || RULE_ITEMS.pieces, item = def.generate(PX.rng(spec[0]), spec[1]);
      var g = S.el('g', { class: 'ex-glimpse-frags' }), gs = S.el('g', { class: 'ex-glimpse-stray' });
      item.frags.forEach(function (f) { g.appendChild(S.el('path', { d: flatD(f) })); });
      item.clutter.forEach(function (f) { gs.appendChild(S.el('path', { d: flatD(f) })); });
      svg.appendChild(gs);
      svg.appendChild(g);
    }
    // the card is outside the trial: its own .ex-glimpse wrapper carries the styles
    el.appendChild(h('div.ex-glimpse.ex-glimpse-rulefig', svg));
  }

  function unmount() {
    if (!st) return;
    stopLoop();
    veil(false);
    focus(-1);
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }

  PX.ex.view('glimpse', {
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
    // for the player and tests: the measured exposure of the current item, and the steps show me would play
    exposure: function () { return st && st.exposure ? Object.assign({}, st.exposure) : null; },
    steps: function (item, response) { return st ? steps(item, response) : []; },
  });
})(window.PX);
