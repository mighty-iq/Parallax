/* EX-12 Reckon (experimental): view (3D through PX.core.stage3d and the first-person kit of
   js/ex/homing/view.js, PX.ex.view('homing').kit; design: docs/research/v1.1/R1-path-integration.md §7,
   §8). layout 'custom', needs 'webgl'.
   - present: you stand in the start ring (LEAD_MS), then the passive walk plays: legs and turns with
     raised-cosine ramps at the item's speeds, across a plain with no fix of any kind (the ground marks
     are re-seeded every item, wrap round you and, on the last flow level, live about a second). The
     ring hides once you leave it, for good. Pause (Esc, or the player's pause sheet) freezes the walk
     and voids the item. present resolves with the paint timestamp of the first answer frame.
   - collect, body frame only (the top of the circle is the way you face now):
       point / heading: turn (drag the view, the circle, ◀5° ◀1° 1°▶ 5°▶, ← → with Shift for 1°), Confirm;
       return: turn, then hold Walk (↑) to walk straight on, Back (↓) to step back, Here (Enter) to stop;
               turning locks while you are away from the route's end (Back to it to turn again);
       distance: hold Walk to walk the same distance again (no turning), Here.
       v1.2 (W3-exfix): Walk and Back (and ↑ ↓) are also toggles: a tap or a short key press (under TOGGLE_MS)
       starts the walk and leaves it going until the next tap or press of either; a hold walks while held.
     The walk back runs at the item's walkSpeed (1.05–1.95 m/s) with eased starts and stops; no counter
     shows the distance walked. Response: degrees (point, heading) or { x, z } in the frame 'end'.
   - reveal: the flag appears at the start (distance: at the end of the same distance) and the view
     turns to it from where you stand; the circle shows the way back; the feedback names the angle
     error, the distance error, the drift (error per metre walked), named error types and the player's
     own bias over the last 20 routes, with a small chart of the last angle errors.
   - show me: the map from above (the kit's mapper) with the believed home vector against the true one.
   The player's own errors are kept in the record field 'reckon' ({ v: 1, hist }, the last HIST_N
   answers; registered here with store.field), read by gen's lib.bias().
   v1.2: gentle motion through the kit (the route, the demo and the walk back at 2/3 speed, the fixation dot),
   the motion shown reported to ctx.addMotion (O36); the feedback words come from gen's lib.feedback (O40).
   v1.3 part 2 (version 4; note docs/research/v1.2/N1-reckon.md §4.1–4.3):
   - stops: the walk halts at each of item.stops (the kit's walker, opts.stops), the circle and the fine turns go
     live (the view stays: the dial only), Set (Enter) goes on; the answers are the response's stops (degrees in the
     body frame there, null if not set) and appear only after the final answer (reveal, show me). In fast mode (tests)
     a stop goes on unanswered after STOP_FAST_MS. The final answer's clock starts at the end of the route as before.
   - curved legs: gen's lib.plan and lib.poseAt play them (the walker, the demo) and the kit's map draws the arcs.
   - Steer (EX-21, js/ex/steer/; the lead's decision of 10 Dec): make('steer') is this view over Steer's items. present
     shows the flag at the target for target.ms, steady, and resolves when it goes; collect is a pad (drag up to walk,
     sideways to turn; ↑ ← →) under item.control's velocity law (a first-order lag with its time constant, a dead zone),
     Here answers where you stopped, in the start's frame; reveal puts the flag back with rings of τ·d, 2τ·d and 3τ·d
     round it; show me draws your path from above; the demo turns towards the flag, walks to it and shows the way from
     above. The pad's styles are css/ex/steer.css's.
   make(id) → a view for exercise id ('reckon' or 'steer'): its own state, its captions (id's learn.js first, then
   Reckon's for the words both share); the record fields below are Reckon's alone (a Steer answer never enters them). */
(function (PX) {
  'use strict';

  var timing = PX.core.timing, h = PX.ui.h, S2 = PX.core.svg;
  var EYE = 1.6, PITCH = -10, HFOV = 70, START_R = 3.5;
  var WALK_TAU = 0.15;     // s: the walk back eases to its speed (no instant starts or stops)
  var BACK_SHARE = 0.6;    // Back moves at this share of the walk speed
  var MAX_WALK = 40;       // m: the walk back stops here
  var HERE_MIN = 0.5;      // m: Here needs at least this much walking
  var TOGGLE_MS = 250;     // ms: a press of Walk or Back (pointer or key) shorter than this is a tap: the walk goes
                           // on after it until the next tap (v1.2, W3-exfix: a driver, or a player, who cannot hold)
  var CHART_N = 20;
  var VIEW_MIN = 4;        // m: at reveal the view stands at least this far from the flag
  var STOP_FAST_MS = 1500; // v1.3: in fast mode (tests, the debug switch) a stop goes on unanswered after this
  var STEER_MIN = 0.3;     // v1.3: m walked before Here answers a steering item
  var PATH_EVERY = 0.2;    // v1.3: s between the points kept of a steering path (for reveal and show me)
  // Steer's stage (fresh-player run g8, 10 Dec: a 2.1 m flag's ring fell below the view): the view looks further down
  // and keeps a vertical field of at least 55° on wide stages, and the flag is lower with a small foot ring, so a 2 m
  // flag's ring and an 8 m flag's cloth both stay in view
  var STEER_STAGE = { pitch: -17, vfovMin: 55, flag: { scale: 0.75, foot: [0.15, 0.25] } };

  function K() { var v = PX.ex.view('homing'); return v && v.kit ? v.kit : null; }
  function lib() { var d = PX.ex.get('reckon'); return (d && d.lib) || {}; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function rad(d) { return d * Math.PI / 180; }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* ---------- the player's own errors: the record field 'reckon' ---------- */
  var memHist = [];
  function fixRec(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.hist)) return undefined;
    var ok = x.hist.filter(function (e) { return Array.isArray(e) && (e.length === 8 || e.length === 9) && e.every(function (v) { return v === null || isNum(v); }); });
    return { v: 1, hist: ok.slice(-(lib().HIST_N || 40)) };
  }
  try { if (PX.core.store && typeof PX.core.store.field === 'function') PX.core.store.field('reckon', function () { return { v: 1, hist: [] }; }, fixRec); } catch (e) { /* already registered */ }
  function hist() {
    var s = PX.core.store && PX.core.store.state;
    if (!s || typeof s !== 'object') return memHist;
    if (!s.reckon || !Array.isArray(s.reckon.hist)) s.reckon = { v: 1, hist: [] };
    return s.reckon.hist;
  }
  function remember(entry) {
    if (!entry) return;
    var l = hist(), n = lib().HIST_N || 40;
    l.push(entry);
    if (l.length > n) l.splice(0, l.length - n);
    var g = log(); // v1.3: the longer log behind Progress's drift trend
    g.push(entry.slice());
    if (g.length > (lib().LOG_N || 600)) g.splice(0, g.length - (lib().LOG_N || 600));
  }
  /* v1.3 (note N1 §4.4): the record field 'reckonLog' ({ v: 1, rows }, the last LOG_N entries as in 'reckon'), read by
     Progress's drift trend (gen's lib.driftTrend). Backups keep it; the pooled export leaves it out (the trial rows carry
     each answer's errors: value and value2); two tabs keep both sides' routes (lib.logRows). */
  var memLog = [];
  function fixLog(x) { return x && typeof x === 'object' && Array.isArray(x.rows) ? { v: 1, rows: lib().logRows ? lib().logRows(x.rows) : [] } : undefined; }
  try {
    var S0 = PX.core.store;
    if (S0 && typeof S0.field === 'function') S0.field('reckonLog', function () { return { v: 1, rows: [] }; }, fixLog);
    if (S0 && typeof S0.exportRule === 'function') S0.exportRule('reckonLog', { pooled: false });
    if (PX.engine && PX.engine.merge && typeof PX.engine.merge.register === 'function') {
      PX.engine.merge.register('reckonLog', function (theirs, mine) {
        var a = theirs && Array.isArray(theirs.rows) ? theirs.rows : [], b = mine && Array.isArray(mine.rows) ? mine.rows : [];
        return { v: 1, rows: lib().logRows ? lib().logRows(a, b) : b };
      });
    }
  } catch (e) { /* already registered */ }
  function log() {
    var s = PX.core.store && PX.core.store.state;
    if (!s || typeof s !== 'object') return memLog;
    if (!s.reckonLog || !Array.isArray(s.reckonLog.rows)) s.reckonLog = { v: 1, rows: [] };
    return s.reckonLog.rows;
  }

  function makeView(ID) {
    // the exercise's own captions first, then Reckon's (the words both share)
    function cap(key, vars) {
      var own = (PX.ex.learn(ID) || {}).captions || {}, base = ID === 'reckon' ? {} : (PX.ex.learn('reckon') || {}).captions || {};
      var s = String(Object.prototype.hasOwnProperty.call(own, key) ? own[key] : base[key] || '');
      for (var k in vars || {}) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
      return s;
    }
    // Steer's items (EX-21): the flag, the pad, Here. scap: the captions only Steer's items use (js/ex/steer/learn.js),
    // apart from cap so that Reckon's caption check (tests/node/homing.test.mjs viewCaptionKeys) reads Reckon's keys
    function isSteer(item) { return !!item && item.ex === 'steer'; }
    // the exercise's own lib (Steer's READY_MS)
    function lib0() { var d = PX.ex.get(ID); return (d && d.lib) || {}; }
    function scap(key, vars) { return cap(key, vars); }
    // The display class of an answer (0 phone layout, 1 wide), as the bias line groups them.
    function displayCode() { return st && st.kit.narrow() ? 0 : 1; }

    /* ---------- mount ---------- */
    var st = null;
    function live() { return !!(st && st.live && !st.playing); }
    function isReturn(item) { return item && item.answer === 'position'; }
    function setText(el, t) { if (el.textContent !== t) el.textContent = t; }
    // v1.3: a stop also turns the arrow (the dial only: the view stays); a steering item has no arrow to turn
    function stopLive() { return !!(st && st.stopping && !st.playing); }
    function canTurn() { return stopLive() || (live() && st.item.task !== 'distance' && !isSteer(st.item) && st.dist < 0.05); }

    function mount(ctx) {
      var kit = K();
      var el = kit.layout(ctx, { id: ID, cap: cap, keysText: cap('hintKeys') });
      el.keysWalk = h('span.ex-fp-keys.ex-reckon-keyswalk', ' ' + cap('hintKeysWalk'));
      el.hint.appendChild(el.keysWalk);
      st = { ctx: ctx, el: el, kit: kit, item: null, value: null, raw: 0, dist: 0, v: 0, dir: 0, latch: 0, keyPress: null, live: false, playing: false, done: false, walking: false,
        paused: false, hostPause: false, voided: null, voidStats: null, frames: null, respond: null, popKeys: null, W: null, walkStop: null, input: null, mode: null,
        gentle: false, mv: null, motionMs: 0, walkMs: 0, // mv: the item as it moves (gentle or not); motionMs: motion reported; walkMs: the walk back's, not yet reported
        stopping: null, stopAnswers: [], stopKeys: null, stopTimer: null, steer: null }; // v1.3: the stop in progress and the answers set; the steering state
      st.S = kit.stage(ctx, el.stage, ID === 'steer' ? { cap: cap, hfov: HFOV, pitch: STEER_STAGE.pitch, vfovMin: STEER_STAGE.vfovMin, flag: STEER_STAGE.flag, eye: EYE, fog: [18, 190] }
        : { cap: cap, hfov: HFOV, pitch: PITCH, eye: EYE, fog: [18, 190] });
      st.D = kit.dial({ cap: cap, onAngle: function (a, e) { if (canTurn()) setValue(a, 'dial', e); } });
      el.dialbox.appendChild(st.D.svg);
      st.F = kit.fine({ cap: cap, onTurn: function (d, e) { if (canTurn()) turnBy(d, 'fine', e); } });
      kit.turnRow(el, st.F, st.D);
      st.M = kit.mapper(st.S, st.D, { cap: cap, landmarks: false, tools: el.tools });
      el.hide.addEventListener('click', function () { st.M.close(); });
      st.confirm = PX.ui.button(cap('confirm') || 'Confirm', { kind: 'primary', key: 'Enter', className: 'ex-fp-confirm', disabled: true,
        onClick: function (e) { st.input = kit.inputOf(e) || st.input; confirm(); } });
      st.back = holdButton(cap('back') || 'Back', 'ex-reckon-back', -1);
      st.walk = holdButton(cap('walk') || 'Walk', 'ex-reckon-walk', 1);
      // no key badge on Here: the button is narrow on phones (the hint line names Enter)
      st.here = PX.ui.button(cap('here') || 'Here', { kind: 'primary', className: 'ex-reckon-here', disabled: true,
        onClick: function (e) { st.input = kit.inputOf(e) || st.input; confirm(); } });
      st.here.setAttribute('aria-keyshortcuts', 'Enter');
      [st.confirm, st.here].forEach(function (b) { kit.tapAct(b, function (e) { st.input = kit.inputOf(e) || st.input; confirm(); }); });
      // v1.3: Set, at a stop (Enter): the arrow's direction is kept and the walk goes on
      st.set = PX.ui.button(cap('set') || 'Set', { kind: 'primary', key: 'Enter', className: 'ex-reckon-set', disabled: true,
        onClick: function () { finishStop(); } });
      st.set.hidden = true;
      kit.tapAct(st.set, function () { finishStop(); });
      [st.set, st.confirm, st.back, st.walk, st.here].forEach(function (b) { el.actions.appendChild(b); });
      // dragging the view turns it, so not at a stop (the dial only there)
      kit.drag(el.stage, { enabled: function () { return canTurn() && !st.stopping; }, onTurn: function (d, e) { turnBy(d, 'drag', e, true); } });
      // Steer's pad (hidden on Reckon's items): drag up to walk, sideways to turn; the knob follows the finger
      el.pad = h('div.ex-steer-pad', { hidden: true, role: 'group', 'aria-label': scap('padLabel') || 'Steering pad' }, h('span.ex-steer-padknob', { 'aria-hidden': 'true' }));
      el.turnrow.parentNode.insertBefore(el.pad, el.turnrow.nextSibling);
      padInput(el.pad);
      // Steer: why Here waits (fresh-player run g7: a tap on the pale Here did nothing), under the row of Here
      el.hereNote = h('p.ex-steer-herenote', { hidden: true }, scap('hereFirst'));
      el.actions.parentNode.insertBefore(el.hereNote, el.actions.nextSibling);
      el.chart = h('div.ex-reckon-chart', { hidden: true });
      el.notes.parentNode.appendChild(el.chart);
      // a held key that loses its keyup (focus moved) stops by itself; keyup ends the press (a hold stops, a short
      // press leaves the walk going: v1.2 toggle)
      st.onKeyUp = function (e) {
        if (st.steer) { steerKey(e.key, 0); return; } // v1.3: a steering key held no longer
        var d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0, kp = st.keyPress;
        if (!d || !kp || kp.dir !== d) return;
        st.keyPress = null;
        pressEnd(d, kp);
      };
      st.offLost = PX.bus && PX.bus.on ? PX.bus.on('stage3d:lost', function () { if (st) st.lostDuring = true; }) : null;
      window.addEventListener('keyup', st.onKeyUp);
      st.onBlur = function () { setDir(0); if (st.steer) { st.steer.keys = { up: 0, left: 0, right: 0 }; st.steer.uf = 0; st.steer.ut = 0; } };
      window.addEventListener('blur', st.onBlur);
      document.addEventListener('visibilitychange', st.onBlur);
    }
    // Walk and Back: hold to move (pointer), keys ↑ ↓ (see collect); a tap or a short press toggles (v1.2).
    function holdButton(label, cls, dir) {
      var b = h('button.px-btn.px-btn--secondary.ex-reckon-hold.' + cls, { type: 'button', disabled: true, 'aria-pressed': 'false' }, label);
      var id = null, pr = null;
      b.addEventListener('pointerdown', function (e) {
        if (b.disabled || (e.button !== undefined && e.button > 0)) return;
        e.preventDefault();
        id = e.pointerId;
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
        st.input = K().inputOf(e) || st.input;
        st.mode = 'walk';
        pr = pressStart(dir);
      });
      // a release ends the press (a tap leaves the walk going); a pointer the browser took (a cancel) stops it
      b.addEventListener('pointerup', function (e) { if (e.pointerId === id) { id = null; pressEnd(dir, pr); pr = null; } });
      ['pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function (e) { if (e.pointerId === id) { id = null; pr = null; if (st && st.dir === dir) setDir(0); } }); });
      // Enter or Space on the focused button, or a screen reader's activation (a click with detail 0): a tap
      b.addEventListener('click', function (e) {
        if (e.detail !== 0 || b.disabled || !st || !live()) return;
        st.input = 'key'; st.mode = 'walk';
        pressEnd(dir, pressStart(dir), true);
      });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      return b;
    }
    // A press of Walk (dir 1) or Back (−1) begins: the second tap of a toggle stops the walk; otherwise the walk
    // starts that way (the control law is the hold's: setDir and the eased speed). → the press, for pressEnd.
    function pressStart(dir) {
      if (!st || !st.item) return null;
      if (st.latch === dir) { setDir(0); return { dir: dir, stop: true }; }
      st.latch = 0;
      setDir(dir);
      return { dir: dir, stop: false, t0: timing.now() };
    }
    // The press ends: a short one (a tap; tap: a click without a press) leaves the walk going until the next press of
    // Walk, Back, ↑ or ↓ (or Here); a longer one was a hold, and the walk stops.
    function pressEnd(dir, p, tap) {
      if (!st || !p || p.stop) return;
      if (st.dir !== dir) return;
      if (tap || timing.now() - p.t0 < TOGGLE_MS) { st.latch = dir; showLatch(); }
      else setDir(0);
    }
    // Walk or Back shows that it is on (aria-pressed; css/ex/reckon.css)
    function showLatch() {
      if (!st || !st.walk) return;
      st.walk.setAttribute('aria-pressed', st.latch === 1 ? 'true' : 'false');
      st.back.setAttribute('aria-pressed', st.latch === -1 ? 'true' : 'false');
    }

    /* ---------- the walk ---------- */
    function leadSec() { return (lib().LEAD_MS || 1200) / 1000; }
    // v1.3: gen's plan and pose play curved legs too (Homing's for every other item)
    function planOf(item) { var L = lib(); return (L.plan || L.homing.plan)(item, leadSec()); }
    function poseFn() { var L = lib(); return L.poseAt || L.homing.poseAt; }
    // the angle a point answer gave (a number, or { angle, stops } for an item with stops)
    function angleOf(r) { return isNum(r) ? r : r && typeof r === 'object' && isNum(r.angle) ? r.angle : null; }
    // the walk back's speed: the item's, or the gentle profile's (2/3 of it) while that is on (v1.2 O36)
    function speedBack() { return (st.mv || st.item).walkSpeed; }
    function endOf(item) { var E = item.path[item.path.length - 1]; return { x: E[0], y: E[1], h: item.heading }; }
    function describe(item) {
      if (item.task === 'heading') return cap('describeHeading');
      if (item.task === 'distance') return cap('describeDistance');
      if (isSteer(item)) return scap('describeSteer');
      var n = Array.isArray(item.stops) ? item.stops.length : 0;
      return cap('describe', { legs: item.legs.length, walk: isReturn(item) ? cap('describeWalk') : '' }) + (n ? cap('describeStops', { n: cap(n > 1 ? 'describeStopsTwice' : 'describeStopsOnce') }) : '');
    }
    function voidTrial(reason, stats, phase) {
      if (!st || st.voided) return;
      st.voided = reason;
      st.voidStats = stats || null;
      if (PX.bus) PX.bus.emit('trial:void', { ex: ID, seed: st.item && st.item.seed, reason: reason, stats: stats || null });
      if (st.ctx && typeof st.ctx.voidTrial === 'function') {
        try { st.ctx.voidTrial(reason, stats || null); } catch (e) { if (window.console) console.error('reckon: ctx.voidTrial failed', e); }
      }
      st.el.voidNote.textContent = cap(reason === 'turned' && phase === 'answer' ? 'voidTurnedAnswer' : reason === 'paused' ? 'voidPaused' : reason === 'turned' ? 'voidTurned' : reason === 'lost' ? 'voidLost' : 'voidStutter');
      st.el.voidNote.hidden = false;
    }
    function setActions(item) {
      var ret = isReturn(item), steer = isSteer(item); // Steer answers with Here alone (the pad moves you)
      st.confirm.hidden = ret; st.back.hidden = !ret || steer; st.walk.hidden = !ret || steer; st.here.hidden = !ret;
      st.confirm.disabled = true; st.back.disabled = true; st.walk.disabled = true; st.here.disabled = true;
      st.el.keysWalk.hidden = !ret || steer;
      // Steer: the pad shows from the start, resting (is-idle) until the flag has gone (fresh-player run g9: it came
      // seconds after the flag, so the thumb had nowhere to wait)
      st.el.pad.hidden = !steer;
      st.el.pad.classList.toggle('is-idle', steer);
      st.el.root.classList.toggle('is-return', ret && !steer);
      st.el.root.classList.toggle('is-distance', item.task === 'distance');
      st.el.root.classList.toggle('is-steer', steer);
    }

    function present(item, ctx) {
      if (!st) mount(ctx);
      stopInput();
      stopWalkBack();
      if (st.W) { st.W.stop(); st.W = null; }
      st.S.stopLook();
      st.item = item; st.value = null; st.raw = 0; st.dist = 0; st.v = 0; st.dir = 0; st.done = false; st.playing = false; st.respond = null;
      st.voided = null; st.voidStats = null; st.paused = false; st.hostPause = false; st.frames = null; st.input = null; st.mode = null;
      st.demoed = !!ctx.demo; st.lostDuring = false; st.practice = !!ctx.practice;
      clearStop(); stopSteer(); clearRings(); clearSteerMap();
      st.stopAnswers = (item.stops || []).map(function () { return null; });
      if (isSteer(item)) return presentSteer(item, ctx); // Steer (EX-21)
      st.gentle = st.kit.gentleOn(ctx); st.mv = st.kit.shownItem(item, ctx); st.walkMs = 0;
      var S = st.S, el = st.el, S0 = item.path[0];
      S.attach();
      S.setFix(st.gentle);
      S.setPose(S0[0], S0[1], item.startHeading);
      S.setStart(S0[0], S0[1], START_R);
      S.setGround(item.ground);
      st.M.reset();
      st.D.set(null); st.D.key(null); st.D.wedge(null); st.D.mark('');
      el.root.classList.remove('is-revealed', 'is-answering', 'is-walked');
      el.root.classList.add('is-watching');
      setActions(item);
      st.F.disable(true);
      el.readout.textContent = cap('readoutWatch');
      el.verdict.hidden = true; el.notes.hidden = true; el.chart.hidden = true; el.voidNote.hidden = true;
      S.pauseNote.hidden = true;
      S.sub.textContent = '';
      el.phase.textContent = cap('phaseWatch');
      el.desc.textContent = describe(item);
      S.showRing(true);
      S.showFlag(false);
      S.hideStop();
      S.render();
      // Esc during the walk is the player's: its pause sheet covers the item, voids it (it was paused while it
      // played) and freezes the walk through pause()/resume() below, so every way back resumes the walk.
      st.walking = true;
      var ringOn = true;
      return timing.nextPaint().then(function () {
        if (!st || st.item !== item) return timing.now();
        // a Watch item (ctx.demo, when the player sets it): the demo replays the walk with captions, so the
        // first, silent walk is skipped and the item starts at the end of the route
        var pl = planOf(st.mv);
        st.W = ctx.demo ? null : st.kit.walker(S, pl, {
          ctx: ctx, fast: ctx.fast,
          stops: stopTimes(item, pl), onStop: onStop, // v1.3: the walk halts at each stop until Set
          paused: function () { return !!(st && (st.paused || st.hostPause || st.kit.hostPaused(ctx))); },
          // the ring hides once you have stepped out of it, for good (no fix after the start)
          onFrame: function (pose) { if (ringOn && Math.hypot(pose.x - S0[0], pose.y - S0[1]) > START_R + 0.3) { ringOn = false; S.showRing(false); } },
          onVoid: function (reason, stats) { voidTrial(reason, stats); },
        });
        return (st.W ? st.W.done : Promise.resolve(null)).then(function (stats) {
          // the motion shown counts even when the walk was cut short (a new item, the session ended)
          var shown = stats ? K().reportMotion(ctx, stats.motionMs) : 0;
          if (st) st.motionMs += shown;
          if (!st || st.item !== item) return timing.now();
          st.frames = stats;
          st.walking = false; st.paused = false;
          S.pauseNote.hidden = true;
          if (stats) { try { ctx.stage3d.noteTrial(!!stats.stutter); } catch (e) { /* quality bookkeeping is optional */ } }
          var E = endOf(item);
          S.setPose(E.x, E.y, E.h);
          S.showRing(item.task === 'heading'); // a turn on the spot never leaves the ring
          S.render();
          el.root.classList.remove('is-watching');
          el.phase.textContent = cap(item.task === 'heading' ? 'phaseHeading' : item.task === 'distance' ? 'phaseDistance' : isReturn(item) ? 'phaseReturnTurn' : 'phaseTurn');
          el.readout.textContent = item.task === 'distance' ? '' : cap('readoutNone');
          return timing.nextPaint();
        });
      });
    }

    /* ---------- Steer (EX-21; note N1 §4.3): the flag, the pad, Here ---------- */
    // World: the start at (0, 0) facing item.startHeading; the start's frame has x to the right and z ahead.
    function targetXY(item) { var b = rad(item.startHeading + item.target.b); return [item.target.d * Math.sin(b), item.target.d * Math.cos(b)]; }
    function startFrame(item, x, y) { var hh = rad(item.startHeading); return { x: x * Math.cos(hh) - y * Math.sin(hh), z: x * Math.sin(hh) + y * Math.cos(hh) }; }
    function worldOf(item, x, z) { var hh = rad(item.startHeading); return [x * Math.cos(hh) + z * Math.sin(hh), -x * Math.sin(hh) + z * Math.cos(hh)]; }
    function deadZone(u, d) { var a = Math.abs(u); return a <= d ? 0 : (u < 0 ? -1 : 1) * Math.min(1, (a - d) / (1 - d)); }
    // A ready moment first (fresh-player run g9: the flag came the instant the item did, while the eyes were still on
    // the button): the empty plain for Steer's lib.READY_MS with a cue over the sky, counted from its painted frame; a
    // pause there only holds it. Then the flag stands at the target, still, for target.ms from the frame it is painted
    // in (the stimulus: a pause or a turned screen voids the item), then goes; present resolves with the first frame
    // without it (the answer's clock starts there).
    function presentSteer(item, ctx) {
      var S = st.S, el = st.el, T = targetXY(item);
      st.gentle = st.kit.gentleOn(ctx); st.mv = item; st.walkMs = 0;
      S.attach();
      S.setFix(st.gentle);
      S.setPose(0, 0, item.startHeading);
      S.setStart(0, 0, START_R);
      S.showRing(false);
      S.setGround(item.ground);
      st.M.reset(); clearSteerMap(); clearRings(); skyCaption(false);
      st.D.set(null); st.D.key(null); st.D.wedge(null); st.D.mark('');
      el.root.classList.remove('is-revealed', 'is-answering', 'is-walked');
      el.root.classList.add('is-watching');
      setActions(item);
      st.F.disable(true);
      el.readout.textContent = '';
      el.verdict.hidden = true; el.notes.hidden = true; el.chart.hidden = true; el.voidNote.hidden = true;
      S.pauseNote.hidden = true;
      S.sub.textContent = '';
      el.phase.textContent = scap('phaseSteerLook');
      // Try 1 (ctx.assist = { flag: true }; fresh-player run g8): the flag stays in view while you steer, so the first
      // practice item shows how far the pad takes you; the items after it hide the flag as scored items do
      st.assistFlag = !!(ctx && ctx.assist && typeof ctx.assist === 'object' && ctx.assist.flag);
      el.desc.textContent = describe(item) + (st.assistFlag ? ' ' + scap('describeSteerAssist') : '');
      var readyMs = (lib0().READY_MS || 0) * (ctx.fast ? 0.02 : 1), showMs = ctx.fast ? item.target.ms * 0.02 : item.target.ms;
      S.moveFlag(T[0], T[1]); S.showFlag(!readyMs); S.hideStop();
      if (readyMs) { el.phase.textContent = scap('phaseSteerReady'); skyCaption(true); S.sub.textContent = scap('readySteer'); }
      S.render();
      st.walking = true;
      return timing.nextPaint().then(function () {
        if (!st || st.item !== item) return null;
        return new Promise(function (resolve) {
          var t = 0, flagT = readyMs ? -1 : 0, shape = st.kit.watchShape(S, function () { if (flagT >= 0) voidTrial('turned', null); });
          st.steerLook = timing.loop(function (dt) {
            if (!st || st.item !== item) { shape.stop(); resolve(); return false; }
            var held = st.paused || st.hostPause || st.kit.hostPaused(ctx);
            shape.check();
            S.tick(dt / 1000);
            if (flagT < 0) { // the ready moment: a pause holds it, nothing is shown yet
              if (!held) t += dt;
              // the flag is painted in this frame: its second is counted from here (the next frames' dt)
              if (t >= readyMs) { flagT = 0; S.sub.textContent = ''; skyCaption(false); S.showFlag(true); el.phase.textContent = scap('phaseSteerLook'); }
              S.render();
              return true;
            }
            if (held) voidTrial('paused', null);
            flagT += dt;
            S.render();
            if (flagT >= showMs) { shape.stop(); st.steerLook = null; resolve(); return false; }
            return true;
          });
        });
      }).then(function () {
        if (!st || st.item !== item) return timing.now();
        st.walking = false; st.paused = false;
        S.showFlag(st.assistFlag);
        S.render();
        el.root.classList.remove('is-watching');
        el.phase.textContent = scap(st.assistFlag ? 'phaseSteerAssist' : 'phaseSteer');
        return timing.nextPaint();
      });
    }
    // The pad: up walks (0–1 of the top speed), sideways turns (−1 to 1); the knob follows the finger; letting go
    // leaves the lag to slow you down (item.control.tau).
    function padInput(pad) {
      var id = null, knob = pad.firstChild;
      function set(e) {
        var r = pad.getBoundingClientRect(), R = Math.max(1, Math.min(r.width, r.height) / 2), dx = (e.clientX - (r.left + r.width / 2)) / R, dy = (e.clientY - (r.top + r.height / 2)) / R, m = Math.hypot(dx, dy);
        if (m > 1) { dx /= m; dy /= m; }
        if (st && st.steer) { st.steer.uf = Math.max(0, -dy); st.steer.ut = dx; st.input = K().inputOf(e) || st.input; st.mode = 'drag'; }
        knob.style.transform = 'translate(' + (dx * 70).toFixed(1) + '%, ' + (dy * 70).toFixed(1) + '%)';
      }
      pad.addEventListener('pointerdown', function (e) {
        if (!st || !st.steer || !live() || (e.button !== undefined && e.button > 0)) return;
        e.preventDefault();
        id = e.pointerId;
        try { pad.setPointerCapture(id); } catch (x) { /* optional */ }
        set(e);
      });
      pad.addEventListener('pointermove', function (e) { if (e.pointerId === id) set(e); });
      function end(e) { if (e.pointerId !== id) return; id = null; if (st && st.steer) { st.steer.uf = 0; st.steer.ut = 0; } knob.style.transform = ''; }
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { pad.addEventListener(ev, end); });
      pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    function steerKey(key, on) {
      var s = st && st.steer;
      if (!s) return false;
      var k = key === 'ArrowUp' ? 'up' : key === 'ArrowLeft' ? 'left' : key === 'ArrowRight' ? 'right' : null;
      if (!k) return false;
      s.keys[k] = on;
      if (on) { st.input = 'key'; st.mode = 'keys'; }
      return true;
    }
    function collectSteer(item, ctx, respond) {
      st.respond = respond;
      st.live = true;
      if (st.shape) st.shape.stop();
      st.shape = st.kit.watchShape(st.S, function () { voidTrial('turned', { phase: 'answer' }, 'answer'); });
      st.el.root.classList.add('is-answering');
      st.el.pad.hidden = false;
      st.el.pad.classList.remove('is-idle');
      st.here.hidden = false;
      st.here.disabled = true;
      hereNote(true);
      var s = st.steer = { x: 0, y: 0, h: item.startHeading, v: 0, w: 0, uf: 0, ut: 0, keys: { up: 0, left: 0, right: 0 }, walked: 0, path: [[0, 0]], tPath: 0, ms: 0, loop: null };
      var C = item.control, g = st.gentle ? (lib().GENTLE ? lib().GENTLE.SCALE : 2 / 3) : 1; // gentle motion: 2/3 of the top speeds
      if (st.popKeys) st.popKeys();
      st.popKeys = ctx.keys.push({
        ArrowUp: function (e) { if (!live()) return false; if (!(e && e.repeat)) steerKey('ArrowUp', 1); return undefined; },
        ArrowLeft: function (e) { if (!live()) return false; if (!(e && e.repeat)) steerKey('ArrowLeft', 1); return undefined; },
        ArrowRight: function (e) { if (!live()) return false; if (!(e && e.repeat)) steerKey('ArrowRight', 1); return undefined; },
        Enter: function () { if (!live()) return false; if (s.walked < STEER_MIN) { hereNote(true); return undefined; } st.input = 'key'; confirmSteer(); return undefined; },
        repeat: ['ArrowUp', 'ArrowLeft', 'ArrowRight'],
      }, { through: true });
      s.loop = timing.loop(function (dt) {
        if (!st || st.steer !== s) return false;
        if (st.playing) return true; // the demo moves the view (demoSteer); the steering starts again from the start after it
        if (st.kit.hostPaused(st.ctx)) { s.v = 0; s.w = 0; return true; } // the player's pause sheet: everything stops where it is
        if (st.shape) st.shape.check();
        var sec = Math.min(0.1, dt / 1000), a = 1 - Math.exp(-sec / C.tau);
        var uf = deadZone(Math.max(s.uf, s.keys.up), C.dead), ut = deadZone(Math.max(-1, Math.min(1, s.ut + s.keys.right - s.keys.left)), C.dead);
        s.v += (C.v * g * uf - s.v) * a;
        s.w += (C.w * g * ut - s.w) * a;
        if (!uf && Math.abs(s.v) < 0.005) s.v = 0;
        if (!ut && Math.abs(s.w) < 0.05) s.w = 0;
        s.h += s.w * sec;
        var dx = s.v * sec * Math.sin(rad(s.h)), dy = s.v * sec * Math.cos(rad(s.h));
        s.x += dx; s.y += dy; s.walked += Math.hypot(dx, dy);
        if (s.v || s.w) { s.ms += Math.min(250, dt); st.walkMs += Math.min(250, dt); }
        s.tPath += sec;
        if (s.tPath >= PATH_EVERY && (s.v || s.w) && s.path.length < 400) { s.tPath = 0; var q = startFrame(item, s.x, s.y); s.path.push([Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]); }
        st.S.tick(sec);
        st.S.setPose(s.x, s.y, s.h);
        st.S.render();
        if (st.here.disabled !== s.walked < STEER_MIN) { st.here.disabled = s.walked < STEER_MIN; hereNote(st.here.disabled); }
        return true;
      });
    }
    // The line under Here while it waits for a walk (Steer)
    function hereNote(on) { if (st && st.el.hereNote) st.el.hereNote.hidden = !on; }
    function stopSteer() {
      if (!st) return;
      if (st.steerLook) { st.steerLook(); st.steerLook = null; }
      hereNote(false);
      var s = st.steer;
      if (!s) return;
      if (s.loop) { s.loop(); s.loop = null; }
      st.steer = null;
      walkReport();
    }
    function confirmSteer() {
      var s = st && st.steer;
      if (!s || !live() || !st.respond || s.walked < STEER_MIN) return;
      var item = st.item, q = startFrame(item, s.x, s.y), path = s.path.concat([[Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]]);
      st.steerEnd = { x: s.x, y: s.y, h: s.h };
      stopSteer();
      stopInput();
      st.respond({ x: Math.round(q.x * 1000) / 1000, z: Math.round(q.z * 1000) / 1000, path: path }, answerMeta());
    }
    // The rings round the target at reveal: τ·d (the limit), 2τ·d and 3τ·d, thin, on the ground.
    function clearRings() {
      if (!st || !st.rings) return;
      st.rings.forEach(function (m) { st.S.world.remove(m); m.geometry.dispose(); });
      st.rings = null;
    }
    function addRings(item) {
      var T3 = window.THREE, T = targetXY(item), lim = item.tolerance * item.distance;
      clearRings();
      if (!T3) return;
      st.rings = [1, 2, 3].map(function (k) {
        var r = k * lim, w = k === 1 ? 0.12 : 0.06, m = new T3.Mesh(new T3.RingGeometry(Math.max(0.01, r - w), r, 64), st.S.mats.start);
        m.rotation.x = -Math.PI / 2;
        m.position.set(T[0], 0.02, -T[1]);
        st.S.world.add(m);
        return m;
      });
    }
    function revealSteer(item, response, result) {
      stopSteer();
      stopInput();
      st.done = true;
      var res = result || { correct: false }, ok = !!res.correct, el = st.el, d = res.detail || {}, kit = st.kit, T = targetXY(item);
      el.root.classList.add('is-revealed');
      el.pad.hidden = true;
      st.here.hidden = true;
      st.S.moveFlag(T[0], T[1]); st.S.showFlag(true);
      addRings(item);
      el.phase.textContent = scap('phaseRevealSteer');
      el.verdict.hidden = false;
      el.verdict.setAttribute('data-kind', ok ? 'right' : 'wrong');
      var lim = item.tolerance * item.distance, pct = Math.round(item.tolerance * 100), e1 = isNum(d.posErr) ? r1(d.posErr) : null, l1 = r1(lim);
      if (e1 !== null && e1 === l1) { e1 = Math.round(d.posErr * 100) / 100; l1 = Math.round(lim * 100) / 100; } // never "0.9 m: more than … (0.9 m)"
      el.verdict.textContent = (ok ? '✓ ' : '✗ ') + (e1 !== null ? scap(ok ? 'steerRight' : 'steerWrong', { err: e1, pct: pct, lim: l1 }) : cap('noAnswer'));
      var sd = kit.side(item.keyDeg), over = isNum(d.radial) ? (Math.abs(d.radial) < 0.05 ? scap('steerOnLine') : scap(d.radial > 0 ? 'steerPast' : 'steerShort', { m: r1(Math.abs(d.radial)) })) : '';
      var beside = isNum(d.lateral) ? (Math.abs(d.lateral) < 0.05 ? scap('steerOnLine') : scap(d.lateral > 0 ? 'steerRightOf' : 'steerLeft', { m: r1(Math.abs(d.lateral)) })) : '';
      PX.ui.clear(el.notes);
      el.notes.appendChild(h('p.ex-fp-note', scap('steerWas', { d: r1(item.distance), deg: sd.deg, side: cap(sd.side) || sd.side, over: over, side2: beside })));
      el.notes.hidden = false;
      el.chart.hidden = true;
      el.readout.textContent = '';
      window.setTimeout(function () { if (st && st.item === item) kit.showAboveBar(el.root, el.verdict, el.notes, st.ctx); }, 450);
      // where you stopped (the response itself), a ring there; the view steps back if the flag is too close to see
      var E = response && isNum(response.x) && isNum(response.z) ? worldOf(item, response.x, response.z) : [0, 0], hh = st.steerEnd ? st.steerEnd.h : item.startHeading;
      st.S.setPose(E[0], E[1], hh);
      st.S.setStop(E[0], E[1]);
      var P = st.S.pose, dx = P.x - T[0], dy = P.y - T[1], dd = Math.hypot(dx, dy);
      if (dd < VIEW_MIN) {
        var b = rad(P.h), ux = dd > 0.05 ? dx / dd : -Math.sin(b), uy = dd > 0.05 ? dy / dd : -Math.cos(b);
        st.S.setPose(T[0] + ux * VIEW_MIN, T[1] + uy * VIEW_MIN, P.h);
        P = st.S.pose;
      }
      return st.S.lookTo(Math.atan2(T[0] - P.x, T[1] - P.y) * 180 / Math.PI, 600);
    }
    // Show me: the steering from above, start up: the start, the flag with its limit circle, your path, your stop.
    function clearSteerMap() { if (st && st.steerMap) { if (st.steerMap.parentNode) st.steerMap.parentNode.removeChild(st.steerMap); st.steerMap = null; } }
    function showMeSteer(item, response, ctx) { return st.kit.play(st.S, steerMapSteps(item, response), ctx, { name: 'show-me' }); }
    // The map's steps: the start, the flag with its limit circle, the path drawn as it went, the miss (o.caption: the
    // demo's own words for the first step).
    function steerMapSteps(item, response, o) {
      o = o || {};
      var S = st.S, el = st.el, lim = item.tolerance * item.distance, T = { x: item.key.x, z: item.key.z };
      var path = response && Array.isArray(response.path) ? response.path : [[0, 0]], end = response && isNum(response.x) ? [response.x, response.z] : [0, 0];
      var xs = [0, T.x, end[0]].concat(path.map(function (q) { return q[0]; })), zs = [0, T.z, end[1]].concat(path.map(function (q) { return q[1]; }));
      var x0 = Math.min.apply(null, xs) - lim - 1, x1 = Math.max.apply(null, xs) + lim + 1, z0 = Math.min.apply(null, zs) - lim - 1, z1 = Math.max.apply(null, zs) + lim + 1;
      var w = Math.max(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, u = w / 50;
      var svg = S2.svg(100, 100, { viewBox: [cx - w / 2, -(cz + w / 2), w, w].map(function (v) { return v.toFixed(2); }).join(' '), width: '100%', height: '100%', class: 'ex-fp-map ex-steer-map', 'aria-hidden': 'true' });
      var fs = Math.max(3.6 * u, 12.5 * w / Math.max(120, Math.min(S.el.clientWidth, S.el.clientHeight - 44)));
      svg.appendChild(S2.el('style', {}, '.ex-fp-map text{font-size:' + fs.toFixed(2) + 'px;stroke-width:' + (fs / 4).toFixed(2) + 'px}'));
      var lay = S2.el('g'), mine = S2.el('g');
      lay.appendChild(S2.el('circle', { cx: T.x.toFixed(2), cy: (-T.z).toFixed(2), r: lim.toFixed(2), class: 'ex-steer-lim' }));
      lay.appendChild(S2.el('circle', { cx: T.x.toFixed(2), cy: (-T.z).toFixed(2), r: (1.4 * u).toFixed(2), class: 'ex-fp-startdot' }));
      lay.appendChild(S2.text(T.x + 2 * u, -T.z - 2 * u, scap('mapRing') || 'flag', { class: 'ex-fp-maplabel ex-fp-maplabel--start' }));
      lay.appendChild(S2.el('circle', { cx: 0, cy: 0, r: (1.1 * u).toFixed(2), class: 'ex-fp-stop' }));
      lay.appendChild(S2.text(1.8 * u, 3 * u, cap('mapStart') || 'start', { class: 'ex-fp-maplabel' }));
      svg.appendChild(lay); svg.appendChild(mine);
      function drawPath(k) {
        PX.ui.clear(mine);
        var n = Math.max(1, Math.round(k * path.length)), pts = path.slice(0, n);
        mine.appendChild(S2.el('polyline', { points: pts.map(function (q) { return q[0].toFixed(2) + ',' + (-q[1]).toFixed(2); }).join(' '), class: 'ex-fp-yours ex-steer-path' }));
        if (k >= 1) {
          mine.appendChild(S2.el('circle', { cx: end[0].toFixed(2), cy: (-end[1]).toFixed(2), r: (1.1 * u).toFixed(2), class: 'ex-fp-stop' }));
          mine.appendChild(S2.el('line', { x1: end[0].toFixed(2), y1: (-end[1]).toFixed(2), x2: T.x.toFixed(2), y2: (-T.z).toFixed(2), class: 'ex-fp-miss' }));
        }
      }
      function open() {
        if (st.steerMap !== svg) { clearSteerMap(); st.steerMap = svg; }
        if (!svg.parentNode) S.overlay.insertBefore(svg, S.overlay.firstChild);
        S.overlay.hidden = false; el.tools.hidden = false;
        skyCaption(false);
      }
      // one step, so that after an answer one tap (Done) ends it (fresh-player run g8: three steps, two alike, took
      // three taps, the first of which seemed to do nothing): the path draws itself, the circle and its size named
      return [{ ms: Math.max(o.minMs || 0, 2500, Math.min(4000, 120 * path.length)), caption: o.caption || scap('mapSteerAll', { lim: r1(lim) }),
        enter: function () { open(); drawPath(0); }, update: function (k) { drawPath(k); }, exit: function () { drawPath(1); } }];
    }
    // The demo's captions over the sky, not over the near ground where the dots slide (fresh-player run g8)
    function skyCaption(on) { if (st && st.S && st.S.el) st.S.el.classList.toggle('is-skycap', !!on); }
    // Tutorial (Steer): the flag, then the demo steers to it as a player would (a turn towards it, a straight walk at
    // three quarters of the item's top speed, a stop a little short, inside the limit), Here, and the way from above.
    // Afterwards the item is the player's, from the start: the steering state goes back to it.
    function demoSteer(item, ctx) {
      var kit = st.kit, S = st.S, el = st.el, T = targetXY(item), M3 = kit.DEMO_MIN_MS || 3000, meter = kit.motionMeter(), lastK = 0, last = 0;
      var b = item.target.b, d = item.target.d * (1 - item.tolerance / 4), h0 = item.startHeading, h1 = h0 + b, sd = kit.side(item.keyDeg);
      var knob = el.pad && el.pad.firstChild, C = item.control, g = st.gentle ? (lib().GENTLE ? lib().GENTLE.SCALE : 2 / 3) : 1;
      var turnMs = Math.max(M3, Math.round(1000 * Math.abs(b) / (0.5 * C.w * g))), walkMs = Math.max(M3, Math.round(1000 * d / (0.75 * C.v * g)));
      var path = [], n = 12;
      for (var i = 0; i <= n; i++) { var q = d * i / n, sc = [Math.sin(rad(b)), Math.cos(rad(b))]; path.push([Math.round(q * sc[0] * 100) / 100, Math.round(q * sc[1] * 100) / 100]); }
      var resp = { x: path[n][0], z: path[n][1], path: path };
      function moved(k, moving) { meter.tick(moving && k > lastK); lastK = k; }
      function knobAt(x, y) { if (knob) knob.style.transform = x || y ? 'translate(' + (x * 70).toFixed(1) + '%, ' + (y * 70).toFixed(1) + '%)' : ''; }
      function at(x, y, hh, flag) { st.M.close(); clearSteerMap(); skyCaption(true); S.showFlag(!!flag); S.setPose(x, y, hh); S.render(); }
      function walkAt(k) { var q = d * kit.ease(k); return [q * Math.sin(rad(h1)), q * Math.cos(rad(h1))]; }
      st.demoed = true;
      st.playing = true;
      hereNote(false);
      S.moveFlag(T[0], T[1]);
      var steps = [
        { ms: M3, caption: scap('demoSteerLook'), enter: function () { knobAt(0, 0); at(0, 0, h0, true); } },
        { ms: M3, caption: scap('demoSteerGone'), enter: function () { at(0, 0, h0, false); } },
        { ms: turnMs, motion: false, caption: scap('demoSteerTurn', { deg: sd.deg, side: cap(sd.side) || sd.side }), enter: function () { lastK = 0; meter.tick(false); at(0, 0, h0, false); },
          update: function (k) { moved(k, true); knobAt(b < 0 ? -0.6 : 0.6, 0); S.setPose(0, 0, h0 + b * kit.ease(k)); S.render(); }, exit: function () { knobAt(0, 0); } },
        { ms: walkMs, caption: scap('demoSteerWalk', { d: r1(item.target.d) }), enter: function () { lastK = 0; last = 0; meter.tick(false); at(0, 0, h1, false); },
          update: function (k) { var t = k * walkMs / 1000, p = walkAt(k); moved(k, true); knobAt(0, -0.8); S.tick(Math.min(0.25, Math.max(0, t - last))); last = t; S.setPose(p[0], p[1], h1); S.render(); },
          exit: function () { knobAt(0, 0); } },
        { ms: M3, caption: scap('demoSteerHere'), enter: function () { var p = walkAt(1); at(p[0], p[1], h1, false); } },
      ].concat(steerMapSteps(item, resp, { minMs: M3, caption: scap('demoSteerMap', { lim: r1(item.tolerance * item.distance) }) }));
      var phase0 = el.phase.textContent;
      el.phase.textContent = cap('phaseDemo');
      return kit.play(S, steps, ctx, { name: 'demo' }).then(function () {
        var shown = K().reportMotion(ctx, meter.take());
        if (!st) return;
        st.motionMs += shown;
        knobAt(0, 0);
        if (st.item === item) el.phase.textContent = phase0;
        st.M.close(); clearSteerMap(); skyCaption(false);
        S.sub.textContent = '';
        S.showFlag(false);
        // the item is the player's again, from the start
        var s = st.steer;
        if (st.item === item && !st.done && s) {
          s.x = 0; s.y = 0; s.h = h0; s.v = 0; s.w = 0; s.uf = 0; s.ut = 0; s.keys = { up: 0, left: 0, right: 0 }; s.walked = 0; s.path = [[0, 0]]; s.tPath = 0;
          S.setPose(0, 0, h0);
          st.here.disabled = true;
          hereNote(true);
        }
        S.render();
        st.playing = false;
      });
    }

    /* ---------- v1.3: stops (note N1 §4.1) ---------- */
    // The plan times at which the walk halts: the end of each stop's leg (stops come on straight routes only).
    function stopTimes(item, pl) {
      if (!Array.isArray(item.stops) || !item.stops.length) return [];
      var out = [], t = 0, w = 0;
      pl.segs.forEach(function (sg) { t += sg.dur; if (sg.kind === 'walk') { if (item.stops.indexOf(w) >= 0) out.push(t); w++; } });
      return out;
    }
    // A stop: the circle and the fine turns go live (Enter sets, ← → turn the arrow), the phase line asks where the start
    // is now; the promise settles at Set, and the walker goes on. Fast mode (tests) goes on unanswered after a while.
    function onStop(i) {
      return new Promise(function (resolve) {
        if (!st || !st.item) { resolve(); return; }
        st.stopping = { i: i, resolve: resolve };
        st.value = null; st.raw = 0;
        st.D.set(null);
        st.el.root.classList.add('is-stopping');
        st.el.phase.textContent = cap('phaseStop');
        [st.confirm, st.back, st.walk, st.here].forEach(function (b) { b.hidden = true; });
        st.set.hidden = false;
        readout();
        controls();
        st.kit.hintOn(st.S, cap('hintTouch'));
        if (st.ctx && st.ctx.keys) st.stopKeys = st.ctx.keys.push({
          ArrowLeft: function (e) { return stopLive() ? turnBy(e && e.shiftKey ? -1 : -5, 'keys', e) : undefined; },
          ArrowRight: function (e) { return stopLive() ? turnBy(e && e.shiftKey ? 1 : 5, 'keys', e) : undefined; },
          Enter: function () { if (!stopLive()) return undefined; if (st.value === null) st.el.readout.textContent = cap('setFirst'); else finishStop(); return undefined; },
          repeat: ['ArrowLeft', 'ArrowRight'],
        }, { through: true });
        if (st.ctx && st.ctx.fast) st.stopTimer = window.setTimeout(function () { finishStop(true); }, STOP_FAST_MS);
      });
    }
    function finishStop(force) {
      var s = st && st.stopping;
      if (!s || (!force && (!stopLive() || st.value === null))) return;
      st.stopAnswers[s.i] = st.value === null ? null : st.value;
      clearStop();
      st.el.phase.textContent = cap('phaseStopDone');
      s.resolve();
    }
    function clearStop() {
      if (!st) return;
      if (st.stopTimer) { window.clearTimeout(st.stopTimer); st.stopTimer = null; }
      if (st.stopKeys) { st.stopKeys(); st.stopKeys = null; }
      var was = !!st.stopping;
      st.stopping = null;
      if (!was) return;
      st.value = null; st.raw = 0;
      st.D.set(null);
      st.kit.hintOff(st.S);
      st.el.root.classList.remove('is-stopping');
      st.set.hidden = true; st.set.disabled = true;
      if (st.item) setActions(st.item);
      controls();
      st.el.readout.textContent = cap('readoutWatch');
    }

    /* ---------- the answer: turning, walking back ---------- */
    function heading() { return st.item.heading + (st.value === null ? 0 : st.raw); }
    function placeWalker() {
      var E = endOf(st.item), b = heading(), x = E.x + st.dist * Math.sin(rad(b)), y = E.y + st.dist * Math.cos(rad(b));
      st.S.setPose(x, y, b);
    }
    function readout() {
      if (st.item && isSteer(st.item)) { setText(st.el.readout, ''); return; } // Steer: no arrow to read
      var t = st.kit.sideText(cap, st.value === null ? 0 : st.value);
      if (st.stopping) { setText(st.el.readout, st.value === null ? cap('readoutStopNone') : cap('readoutStop', { dir: t })); return; } // v1.3: the arrow, not the view
      // written only when the text changes: the walk loop calls this every frame, and the phase line is a
      // polite live region
      if (live() && isReturn(st.item) && !st.item.task) setText(st.el.phase, cap(st.dist >= 0.05 ? 'phaseWalk' : 'phaseReturnTurn'));
      if (st.item.task === 'distance') setText(st.el.readout, '');
      else if (st.dist >= 0.05) setText(st.el.readout, cap('readoutLocked', { dir: t }));
      else setText(st.el.readout, st.value === null ? cap('readoutNone') : cap('readout', { dir: t }) || t);
    }
    function controls() {
      if (!st || !st.item) return;
      if (st.stopping) { st.F.disable(!stopLive()); st.D.live = stopLive(); st.set.disabled = !stopLive() || st.value === null; return; }
      var ret = isReturn(st.item), lock = !canTurn();
      st.F.disable(!live() || lock);
      st.D.live = live() && !lock;
      st.el.root.classList.toggle('is-walked', st.dist >= 0.05);
      if (ret) {
        st.walk.disabled = !live();
        st.back.disabled = !live() || st.dist <= 0;
        st.here.disabled = !live() || st.dist < HERE_MIN;
      } else st.confirm.disabled = !live() || st.value === null;
    }
    // mode: 'drag' (the view follows at once), 'dial', 'fine' or 'keys' (eased over 160 ms).
    function setValue(v, mode, e, exact) {
      if (!canTurn()) return;
      st.kit.hintOff(st.S);
      st.raw = exact ? v : Math.round(v);
      st.value = st.kit.norm360(Math.round(st.raw));
      var t = st.kit.sideText(cap, st.value);
      st.D.set(st.value, t);
      if (st.stopping) { readout(); controls(); return; } // v1.3: at a stop the arrow alone turns (the view and the answer's input stay)
      st.mode = mode;
      st.input = st.kit.inputOf(e) || (mode === 'keys' ? 'key' : st.input);
      readout();
      controls();
      if (mode === 'drag') { st.S.stopLook(); placeWalker(); st.S.render(); }
      else { var E = endOf(st.item); st.S.lookTo(E.h + st.value, 160); }
    }
    function turnBy(d, mode, e, exact) {
      if (!canTurn()) return false;
      setValue((st.value === null ? 0 : exact ? st.raw : st.value) + d, mode, e, exact);
      return undefined;
    }
    // Walking back: dir +1 (Walk), −1 (Back) or 0; the speed eases to dir × walkSpeed (Back: × BACK_SHARE).
    function setDir(dir) {
      if (!st || !st.item) return;
      if (dir !== 0 && !live()) dir = 0;
      if (dir < 0 && st.dist <= 0) dir = 0;
      st.dir = dir;
      if (st.latch && st.latch !== dir) { st.latch = 0; showLatch(); }
      if (dir !== 0) st.kit.hintOff(st.S);
      if (dir !== 0) {
        if (st.value === null) { st.value = 0; st.raw = 0; st.D.set(0, st.kit.sideText(cap, 0)); }
        st.raw = st.value; // walk along the whole degree that is scored (a drag leaves a fraction)
        startWalkBack();
      }
    }
    function startWalkBack() {
      if (st.walkStop) return;
      st.S.stopLook();
      placeWalker();
      st.walkStop = timing.loop(function (dt) {
        if (!st || !st.item) return false;
        // the player's pause sheet (the item inert and hidden): a finger still on Walk gets no pointerup
        // there, so the walk stops at once and stays where it was
        if (st.kit.hostPaused(st.ctx)) { st.dir = 0; st.v = 0; st.walkStop = null; readout(); controls(); return false; }
        if (st.shape) st.shape.check(); // a turned phone mid-walk voids at once (resize events can come late)
        var s = dt / 1000, want = st.dir * speedBack() * (st.dir < 0 ? BACK_SHARE : 1);
        if (st.v !== 0 || want !== 0) st.walkMs += Math.min(250, dt); // first-person motion shown (v1.2 O36)
        st.v += (want - st.v) * Math.min(1, s / WALK_TAU);
        if (st.dir === 0 && Math.abs(st.v) < 0.02) st.v = 0;
        st.dist = Math.max(0, Math.min(MAX_WALK, st.dist + st.v * s));
        if (st.dist <= 0 && st.v < 0) { st.v = 0; st.dir = 0; }
        if (st.dist >= MAX_WALK) { st.v = 0; st.dir = 0; }
        st.S.tick(s);
        placeWalker();
        st.S.render();
        readout();
        controls();
        if (st.dir === 0 && st.v === 0) { st.walkStop = null; if (st.latch) { st.latch = 0; showLatch(); } walkReport(); return false; }
        return true;
      });
    }
    function stopWalkBack() {
      if (st && st.walkStop) { st.walkStop(); st.walkStop = null; }
      if (st) { st.dir = 0; st.v = 0; st.latch = 0; st.keyPress = null; showLatch(); walkReport(); }
    }
    // Each stretch of walking back goes to the player's motion count when it stops.
    function walkReport() {
      if (!st || !(st.walkMs > 0)) return;
      var ms = st.walkMs;
      st.walkMs = 0;
      st.motionMs += K().reportMotion(st.ctx, ms);
    }
    // ↑ / ↓ walk while held: keyup (or the window losing focus, or the page hiding) stops it; a short press starts
    // the walk and the next press stops it (v1.2 toggle). The key's auto-repeat changes nothing.
    function keyWalk(dir, e) {
      if (!live() || !isReturn(st.item)) return false;
      st.input = 'key'; st.mode = 'walk';
      if (e && e.repeat) return undefined;
      st.keyPress = pressStart(dir);
      return undefined;
    }
    function response() {
      var item = st.item, stops = Array.isArray(item.stops) ? st.stopAnswers.slice(0, item.stops.length) : null;
      if (!isReturn(item)) return stops ? { angle: st.value, stops: stops } : st.value; // v1.3: the stops' answers ride along
      var a = item.task === 'distance' ? 0 : st.value === null ? 0 : st.value;
      var out = { x: Math.round(st.dist * Math.sin(rad(a)) * 1000) / 1000, z: Math.round(st.dist * Math.cos(rad(a)) * 1000) / 1000 };
      if (stops) out.stops = stops;
      return out;
    }
    function confirm() {
      if (st && st.item && isSteer(st.item)) { confirmSteer(); return; } // Steer: Here answers where you stopped
      if (!live() || !st.respond) return;
      if (isReturn(st.item) ? st.dist < HERE_MIN : st.value === null) return;
      setDir(0);
      stopWalkBack();
      st.respond(response(), answerMeta());
    }
    function answerMeta() {
      return st ? { frames: st.frames || null, void: st.voided || null, input: st.input || null, mode: st.mode || null, walked: st.item && isReturn(st.item) ? Math.round(st.dist * 100) / 100 : undefined, gentle: !!st.gentle } : null;
    }
    function stopInput() {
      if (!st) return;
      clearStop();
      st.kit.hintOff(st.S);
      st.live = false;
      st.D.live = false;
      st.F.disable(true);
      st.el.root.classList.remove('is-answering');
      if (st.popKeys) { st.popKeys(); st.popKeys = null; }
      if (st.shape) { st.shape.stop(); st.shape = null; }
      setDir(0);
      controls();
    }

    function collect(item, ctx, respond) {
      if (!st || st.item !== item) return;
      if (isSteer(item)) return collectSteer(item, ctx, respond); // Steer
      st.respond = respond;
      st.live = true;
      // the phone turned or the screen class changed while answering (walking back included): void (R1 §7.4)
      if (st.shape) st.shape.stop();
      st.shape = st.kit.watchShape(st.S, function () { voidTrial('turned', { phase: 'answer' }, 'answer'); });
      st.el.root.classList.add('is-answering');
      controls();
      readout();
      if (st.value === null && item.task !== 'distance') st.kit.hintOn(st.S, cap('hintTouch'));
      if (st.popKeys) st.popKeys();
      st.popKeys = ctx.keys.push({
        ArrowLeft: function (e) { return canTurn() ? turnBy(e && e.shiftKey ? -1 : -5, 'keys', e) : live() ? undefined : false; },
        ArrowRight: function (e) { return canTurn() ? turnBy(e && e.shiftKey ? 1 : 5, 'keys', e) : live() ? undefined : false; },
        ArrowUp: function (e) { return keyWalk(1, e); },
        ArrowDown: function (e) { return keyWalk(-1, e); },
        Enter: function () {
          if (!live()) return false;
          if (isReturn(item) ? st.dist < HERE_MIN : st.value === null) { st.el.readout.textContent = cap(isReturn(item) ? 'walkFirst' : 'setFirst'); return undefined; }
          st.input = 'key';
          confirm();
          return undefined;
        },
        repeat: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
      }, { through: true });
    }

    /* ---------- feedback ---------- */
    function sideOf(a) { return st.kit.side(a); }
    // "12 % short", "4 % too far", or "under 1 % off" (never "0 % too far"; v1.2 O40)
    function distText(fb) {
      var x = fb && fb.dist;
      if (!x) return '';
      return x.word === 'even' ? cap('distEven') : cap('distOff', { dpct: x.pct, dword: cap(x.word === 'short' ? 'short' : 'long') });
    }
    // Named error types (R1 §3.5, §6.4): which shortcut the answer's direction matches, when the key does not.
    function errorHint(item, dir, ok) {
      if (ok || !isNum(dir) || item.task) return '';
      var tol = item.tolDeg, key = item.keyDeg, S = item.turns.reduce(function (a, b) { return a + b; }, 0), ad = st.kit.adiff;
      if (ad(dir, key) <= tol) return '';
      if (ad(dir, key + S) <= tol) return cap('hintNotUpdated');
      if (ad(dir, 360 - key) <= tol) return cap('hintSides');
      if (ad(dir, 180 - S) <= tol && ad(key, 180 - S) > tol) return cap('hintReversed');
      if (ad(dir, 180) <= tol && ad(key, 180) > tol) return cap('hintAround');
      return '';
    }
    function biasLine() {
      var b = lib().bias(hist(), CHART_N, displayCode()), parts = [];
      if (b.n < 5) return '';
      if (b.turn !== null) parts.push(Math.abs(b.turn) < 5 ? cap('biasTurnEven') : cap(b.turn > 0 ? 'biasTurnFar' : 'biasTurnShort', { deg: Math.round(Math.abs(b.turn)) }));
      if (b.ratio !== null) parts.push(Math.abs(b.ratio - 1) < 0.08 ? cap('biasWalkEven') : cap(b.ratio < 1 ? 'biasWalkShort' : 'biasWalkLong', { pct: Math.round(Math.abs(b.ratio - 1) * 100) }));
      if (b.swaps >= 2) parts.push(cap('biasSwaps', { k: b.swaps }));
      return parts.length ? cap('biasHead', { n: b.n }) + ' ' + parts.join('; ') + '.' : '';
    }
    // The last CHART_N angle errors (answer − key, °) as dots (filled: right), with the current
    // tolerance as a band: the error budget that tightens as the level rises.
    function chart(item) {
      var dc = displayCode(), list = hist().filter(function (e) { return e[3] !== null && (e.length < 9 || e[8] === dc); }).slice(-CHART_N);
      if (list.length < 3) return null;
      var W = 240, H = 64, mid = H / 2, sc = (H / 2 - 6) / 90, tol = Math.min(90, item.tolDeg || 30), dx = W / (CHART_N + 1);
      var svg = S2.svg(W, H, { viewBox: '0 0 ' + W + ' ' + H, width: '100%', class: 'ex-reckon-chartsvg', role: 'img', 'aria-label': cap('chartLabel') });
      svg.appendChild(S2.el('rect', { x: 0, y: (mid - tol * sc).toFixed(1), width: W, height: (2 * tol * sc).toFixed(1), class: 'ex-reckon-band' }));
      svg.appendChild(S2.el('line', { x1: 0, y1: mid, x2: W, y2: mid, class: 'ex-reckon-zero' }));
      // how far round, as the bias line counts it: above the line past the start (too far), below short of it;
      // the latest route at the right end, under "latest" (v1.2 O40: the dots sat in a clump at the left)
      var x0 = CHART_N - list.length;
      list.forEach(function (e, i) {
        var k = st.kit.norm180(e[2]), err = Math.max(-90, Math.min(90, st.kit.norm180(e[3] - e[2]) * (k < 0 ? -1 : 1)));
        svg.appendChild(S2.el('circle', { cx: ((x0 + i + 1) * dx).toFixed(1), cy: (mid - err * sc).toFixed(1), r: 3.2, class: e[7] ? 'ex-reckon-dot is-right' : 'ex-reckon-dot is-wrong' }));
      });
      // axis words beside and under the plot (v1.2 O40): which side is too far, which end is the latest route
      return h('div.ex-reckon-chartbox',
        h('div.ex-reckon-chartplot',
          h('div.ex-reckon-yax', { 'aria-hidden': 'true' }, h('span', cap('chartFar')), h('span', cap('chartShort'))),
          h('div.ex-reckon-chartcol', svg, h('div.ex-reckon-xax', { 'aria-hidden': 'true' }, h('span', cap('chartOld')), h('span', cap('chartNew'))))),
        h('p.ex-reckon-chartnote', cap('chartNote')));
    }

    // The flag (the start, or the end of the same distance) appears; the view turns to it from where you
    // stand (≤ 600 ms); the circle shows the way back.
    function reveal(item, response, result) {
      if (!st || st.item !== item) return Promise.resolve();
      if (isSteer(item)) return revealSteer(item, response, result); // Steer
      stopInput();
      stopWalkBack();
      st.done = true;
      var res = result || { correct: false }, ok = !!res.correct, el = st.el, d = res.detail || {}, lines = [], kit = st.kit;
      var fb = lib().feedback ? lib().feedback(item, res) : { dist: null, drift: null }; // v1.2 O40: the numbers behind the text
      var ret = isReturn(item), ang = angleOf(response), dir = ret ? (isNum(d.dir) ? d.dir : null) : ang !== null ? kit.norm360(ang) : null;
      // the bias line learns only from clean answers: not a voided trial (by the view, or a lost 3D view the
      // player voids), not an item whose solution the Watch demo just showed, not a practice item
      if (ID === 'reckon' && !st.voided && !st.demoed && !st.lostDuring && !st.practice) remember(lib().entry(item, response, res, Date.now() / 1000, displayCode()));
      el.root.classList.add('is-revealed');
      st.D.mark(ok ? 'is-right' : 'is-wrong');
      st.D.set(dir, dir === null ? '' : kit.sideText(cap, dir));
      st.D.key(item.keyDeg);
      st.D.wedge(ret ? null : item.keyDeg, item.tolerance);
      var E = endOf(item), flag = item.task === 'distance'
        ? [E.x + item.distance * Math.sin(rad(item.heading)), E.y + item.distance * Math.cos(rad(item.heading))] : item.path[0];
      if (item.task !== 'heading') { st.S.moveFlag(flag[0], flag[1]); st.S.showFlag(true); }
      [st.confirm, st.back, st.walk, st.here].forEach(function (b) { b.hidden = true; });
      el.phase.textContent = cap(item.task === 'distance' ? 'phaseRevealDistance' : item.task === 'heading' ? 'phaseRevealHeading' : 'phaseReveal');
      el.verdict.hidden = false;
      el.verdict.setAttribute('data-kind', ok ? 'right' : 'wrong');
      var verdict;
      if (!ret) {
        var err = kit.errShown(isNum(res.value) ? Math.abs(res.value) : null, item.tolerance, ok);
        verdict = err === null ? cap('noAnswer') : cap(ok ? 'verdictRight' : 'verdictWrong', { err: err, tol: item.tolerance });
      } else {
        var lim = item.tolerance * item.distance, pct = Math.round(item.tolerance * 100), key = item.task === 'distance' ? (ok ? 'posRightDistance' : 'posWrongDistance') : (ok ? 'posRight' : 'posWrong');
        verdict = isNum(d.posErr) ? cap(key, { err: r1(d.posErr), pct: pct, lim: r1(lim) }) : cap('noAnswer');
      }
      el.verdict.textContent = (ok ? '✓ ' : '✗ ') + verdict;
      var s = sideOf(item.keyDeg);
      if (item.task === 'heading') {
        var T = item.turns[0], ts = sideOf(T);
        lines.push(cap('headingWas', { deg: ts.deg, side: kit.sideText(cap, T).replace(/^\d+° /, '') }));
      } else if (item.task === 'distance') {
        lines.push(cap('distanceWas', { L: r1(item.distance), r: r1(d.dist || 0), dist: distText(fb) }));
      } else {
        lines.push(cap('answerWas', { deg: s.deg, side: cap(s.side) || s.side, dist: Math.round(item.distance) }));
        if (ret && isNum(d.dist)) {
          if (dir === null) lines.push(cap('walkedNone'));
          else {
            var ys = sideOf(dir);
            lines.push(cap('walkedWas', { deg: ys.deg, side: cap(ys.side) || ys.side, r: r1(d.dist), aerr: Math.round(Math.abs(d.signed || 0)), dist: distText(fb) }));
          }
          var dr = fb.drift;
          if (dr) lines.push(cap('drift', { ep: dr.ep, path: dr.walked, per: dr.cm >= 1 ? cap('perMetre', { cm: dr.cm }) : cap('perMetreUnder'), lim: dr.limCm }));
        }
        // v1.3: the stops, now that the answer is in (note N1 §4.1: no feedback until the end)
        if (Array.isArray(item.stops) && item.stops.length) {
          var ds = Array.isArray(d.stops) ? d.stops : [];
          lines.push(cap('stopsHead') + ' ' + item.stops.map(function (k, j) { var q = ds[j]; return q ? cap('stopItem', { k: k + 1, err: Math.round(q.error) }) : cap('stopNone', { k: k + 1 }); }).join('; ') + '.');
        }
        lines.push(cap(ret ? 'legendReturn' : 'legend', { tol: item.tolerance }));
        var hint = errorHint(item, dir, ok);
        if (hint) lines.push(hint);
      }
      PX.ui.clear(el.notes);
      el.notes.appendChild(h('p.ex-fp-note', lines.join(' ')));
      // v1.2 wave 2 (W2-bets' request; PLAN milestone 4, CONTRACT-v1.2 conflict 9): the bias line and the habit
      // chart are the calibration detail, shown when the player sets ctx.layer to 'calib-detail' (players outside
      // the bet trials always, and the detail arm); the plain arm keeps this answer's errors (angle, distance,
      // drift per metre) above. A host that passes no layer at all (the dev harness) shows the detail.
      var detail = lib().showDetail(st.ctx);
      var bl = item.task || !detail ? '' : biasLine();
      if (bl) el.notes.appendChild(h('p.ex-fp-note.ex-reckon-bias', bl));
      el.notes.hidden = false;
      var ch = item.task || !detail ? null : chart(item);
      PX.ui.clear(el.chart);
      if (ch) el.chart.appendChild(ch);
      el.chart.hidden = !ch;
      el.readout.textContent = dir !== null && item.task !== 'distance' ? cap('readoutYours', { dir: kit.sideText(cap, dir) }) : '';
      // on a phone the player's result bar would cover the split, the drift and the habit line: bring them up
      window.setTimeout(function () { if (st && st.item === item) kit.showAboveBar(el.root, el.verdict, el.chart.hidden ? el.notes : el.chart, st.ctx); }, 450);
      // turn to the flag from where you stand (the heading item: to the way you faced at the start). After a
      // walk back, a ring marks where you stopped; if that is within VIEW_MIN of the flag, the view steps
      // back from it along the line through your stop, so the flag and your ring are both in sight.
      var P = st.S.pose;
      if (ret && response && isNum(response.x) && isNum(response.z)) {
        // the stop from the response itself (the same place as the view after a real walk back)
        var rr = Math.hypot(response.x, response.z), dirR = rr > 1e-6 ? Math.atan2(response.x, response.z) * 180 / Math.PI : 0, hb = item.heading + dirR;
        st.S.setPose(E.x + rr * Math.sin(rad(hb)), E.y + rr * Math.cos(rad(hb)), hb);
        P = st.S.pose;
        st.S.setStop(P.x, P.y);
        var dx = P.x - flag[0], dy = P.y - flag[1], dd = Math.hypot(dx, dy);
        if (dd < VIEW_MIN) {
          var b = rad(P.h), ux = dd > 0.05 ? dx / dd : -Math.sin(b), uy = dd > 0.05 ? dy / dd : -Math.cos(b);
          st.S.setPose(flag[0] + ux * VIEW_MIN, flag[1] + uy * VIEW_MIN, P.h);
          P = st.S.pose;
        }
      }
      var to = item.task === 'heading' ? item.startHeading : Math.atan2(flag[0] - P.x, flag[1] - P.y) * 180 / Math.PI;
      return st.S.lookTo(to, 600);
    }

    function showMe(item, response, ctx) {
      if (!st || st.item !== item) return Promise.resolve();
      if (isSteer(item)) return showMeSteer(item, response, ctx); // Steer
      var kit = st.kit, S = st.S, steps;
      if (item.task === 'heading') {
        // v1.2 (W3-exfix, fresh-player test g3): one frame throughout, the answer's: the circle's top is the way
        // you faced at the end of the turn. The view replays the turn (your arrow stays where you answered, as the
        // line under the circle says), then turns back while the filled arrow sweeps to the turn back. Before, the
        // first step swept your own arrow through the turn made, from the top: the start's frame on the same circle.
        var T = item.turns[0], back = kit.norm360(-T), ts = sideOf(T), E = endOf(item), h0 = item.startHeading, meter = kit.motionMeter();
        var turnMs = Math.max(1800, Math.round(1000 * Math.abs(T) / 60)); // at most 60°/s (the item turned at 30°/s)
        var look = function (hd) { S.stopLook(); S.setPose(E.x, E.y, hd); S.render(); };
        steps = [
          { ms: turnMs, motion: true, caption: cap('headingWas', { deg: ts.deg, side: kit.sideText(cap, T).replace(/^\d+° /, '') }),
            enter: function () { st.D.key(null); st.D.wedge(null); look(h0); meter.tick(false); },
            update: function (k) { meter.tick(k > 0 && k < 1); look(h0 + T * kit.ease(k)); } },
          { ms: turnMs, motion: true, caption: cap('demoTurnHeading', { deg: sideOf(back).deg, side: sideOf(back).side }),
            enter: function () { st.D.key(0); st.D.wedge(null); look(h0 + T); meter.tick(false); },
            update: function (k) { meter.tick(k > 0 && k < 1); look(h0 + T - T * kit.ease(k)); st.D.key(kit.sweep(back, kit.ease(k))); },
            exit: function () { look(h0); st.D.key(back); st.D.wedge(back, item.tolerance); } },
        ];
        return kit.play(S, steps, ctx, { name: 'show-me' }).then(function (v) {
          if (st) st.motionMs += kit.reportMotion(ctx, meter.take());
          return v;
        });
      } else if (item.task === 'distance') {
        steps = [{ ms: 2000, caption: cap('phaseRevealDistance'), enter: function () { S.render(); } }];
      } else {
        var res = isReturn(item) ? PX.ex.get(ID).score(item, response) : null, d = res && res.detail ? res.detail : {}, ang = angleOf(response);
        var yours = isReturn(item) ? (isNum(d.dir) ? { deg: d.dir, r: d.dist, ep: d.posErr } : null) : (ang !== null ? { deg: kit.norm360(ang), r: 0 } : null);
        // v1.3: the stops' arrows too (each believed way to the start where the walk halted)
        steps = st.M.steps(item, { yours: yours, tol: isReturn(item) ? null : item.tolerance, stops: response && typeof response === 'object' && Array.isArray(response.stops) ? response.stops : null });
      }
      return kit.play(S, steps, ctx, { name: 'show-me' });
    }

    // Tutorial: the walk again with captions, the map from above, then the turn to the start.
    function demo(item, ctx) {
      if (!st || st.item !== item) return Promise.resolve();
      st.demoed = true;
      // the demo walks as the item does (the gentle profile when it is on); its motion is reported at the end
      if (isSteer(item)) return demoSteer(item, ctx); // Steer: steers to the flag
      var kit = st.kit, S = st.S, pose = poseFn(), pl = planOf(st.mv || item), E = endOf(item), s = sideOf(item.keyDeg), S0 = item.path[0], last = 0, meter = kit.motionMeter(), lastK = 0;
      function moved(k, moving) { meter.tick(moving && k > lastK); lastK = k; }
      st.playing = true;
      function at(p, flag) {
        st.M.close(); st.D.key(null); st.D.wedge(null); S.showFlag(!!flag);
        S.setPose(p.x, p.y, p.h);
        S.showRing(Math.hypot(p.x - S0[0], p.y - S0[1]) < START_R + 0.3 && !flag);
        S.render();
      }
      // every caption stays at least the kit's DEMO_MIN_MS (3 s; the v1.2 fresh-player retest could not read the
      // 1–2.6 s ones), and the phase line says the demo is playing until it ends
      var M3 = kit.DEMO_MIN_MS || 3000;
      var watch = [
        { ms: M3, caption: cap('demoStart'), enter: function () { st.D.set(null); last = 0; at(pose(pl, 0)); } },
        { ms: Math.max(M3, Math.round(pl.total * 1000)), caption: cap('demoWalk'), enter: function () { last = 0; lastK = 0; meter.tick(false); at(pose(pl, 0)); },
          update: function (k) { var t = k * pl.total, p = pose(pl, t); moved(k, p.kind !== 'stand'); S.tick(Math.max(0, t - last)); last = t; at(p); } },
        { ms: M3, caption: cap('demoEnd'), enter: function () { at(E); } },
      ];
      var answer = item.task ? [] : [
        { ms: M3, caption: cap('demoTurn', { deg: s.deg, side: cap(s.side) || s.side }), enter: function () { lastK = 0; meter.tick(false); at(E); st.D.set(0); },
          update: function (k) { var a = kit.sweep(item.keyDeg, kit.ease(k)); moved(k, true); st.D.set(a); S.setPose(E.x, E.y, item.heading + a); S.render(); },
          exit: function () { S.moveFlag(S0[0], S0[1]); S.showFlag(true); S.render(); } },
        { ms: M3, caption: cap('demoAnswer'), enter: function () { at({ x: E.x, y: E.y, h: item.heading + item.keyDeg }, true); st.D.set(item.keyDeg); } },
      ];
      var map = item.task ? [] : st.M.steps(item, { tol: isReturn(item) ? null : item.tolerance, minMs: M3 });
      var phase0 = st.el.phase.textContent;
      st.el.phase.textContent = cap('phaseDemo');
      return kit.play(S, watch.concat(map, answer), ctx, { name: 'demo' }).then(function () {
        var shown = K().reportMotion(ctx, meter.take());
        if (!st) return;
        st.motionMs += shown;
        if (st.item === item) st.el.phase.textContent = phase0;
        st.playing = false;
        S.sub.textContent = '';
        if (st.item === item && !st.done) {
          st.value = null; st.raw = 0; st.dist = 0;
          at(E);
          st.D.set(null);
          readout();
          controls();
        }
      });
    }

    function unmount() {
      if (!st) return;
      stopInput();
      stopWalkBack();
      stopSteer();
      if (st.W) st.W.stop();
      if (st.offLost) st.offLost();
      window.removeEventListener('keyup', st.onKeyUp);
      window.removeEventListener('blur', st.onBlur);
      document.removeEventListener('visibilitychange', st.onBlur);
      st.S.dispose();
      if (st.el.root.parentNode) st.el.root.parentNode.removeChild(st.el.root);
      st = null;
    }

    return {
      layout: 'custom',
      needs: 'webgl',
      motion: true, // v1.2 O36 (CONTRACT-v1.2 F): the player's motion notice and check-in cards apply
      css: true,
      requires: ID === 'reckon' ? ['homing'] : ['reckon'],
      mount: mount,
      present: present,
      collect: collect,
      reveal: reveal,
      showMe: showMe,
      demo: demo,
      unmount: unmount,
      pause: function () { if (st && st.walking) st.hostPause = true; },
      resume: function () { if (st) { st.hostPause = false; st.paused = false; st.S.pauseNote.hidden = true; } },
      // for tests
      // the plan the view plays for this item (the gentle profile's while it is on)
      timeline: function (item) { return planOf(st && st.item === item && st.mv ? st.mv : item); },
      pose: function () { return st && st.S ? { x: st.S.pose.x, y: st.S.pose.y, h: st.S.pose.h } : null; },
      state: function () {
        return st ? { walking: st.walking, paused: st.paused, hostPause: st.hostPause, voided: st.voided, voidStats: st.voidStats, live: st.live,
          value: st.value, dist: Math.round(st.dist * 1000) / 1000, speed: st.v, dir: st.dir, latch: st.latch, flag: !!(st.S.flag && st.S.flag.visible), ring: !!(st.S.ring && st.S.ring.visible),
          map: st.M.shown(), frames: st.frames, input: st.input, mode: st.mode, fade: [st.S.fadeU.value.x, st.S.fadeU.value.y],
          ground: st.S.spec ? st.S.spec.kind : null, dots: st.S.dots ? st.S.dots.count : 0, hist: hist().length,
          gentle: st.gentle, fix: !st.S.fix.hidden, motionMs: st.motionMs, walkSpeed: st.mv ? st.mv.walkSpeed : null, fit: st.mv && st.mv.gentle ? st.mv.fit : null,
          // v1.3: the stop in progress (its index), the stops' answers so far, the steering state
          stopping: st.stopping ? st.stopping.i : null, stops: st.stopAnswers ? st.stopAnswers.slice() : [],
          steer: st.steer ? { x: Math.round(st.steer.x * 1000) / 1000, y: Math.round(st.steer.y * 1000) / 1000, h: Math.round(st.steer.h * 100) / 100, v: st.steer.v, w: st.steer.w, walked: st.steer.walked } : null } : null;
      },
      trialInfo: function () { return st ? { input: st.input, mode: st.mode, void: st.voided, frames: st.frames, gentle: !!st.gentle } : null; },
      answerMeta: answerMeta,
      history: function () { return ID === 'reckon' ? hist().slice() : []; },
    };
  }

  var view = makeView('reckon');
  view.make = makeView; // js/ex/steer/view.js: PX.ex.view('steer', PX.ex.view('reckon').make('steer'))
  PX.ex.view('reckon', view);
})(window.PX);
