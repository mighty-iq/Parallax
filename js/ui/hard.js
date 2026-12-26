/* PX.ui.hard: how hard practice aims, on screen (1.4.2; docs/dev/v1.4/HARD.md B). The engine has had three difficulty
   styles since 1.0 (config.styles: the success above chance that items aim at), and until 1.4.2 no screen could change
   them. They are Relaxed, Normal (the default) and Hard here; the record keeps the engine's words (rec.train.style:
   'comfortable', 'balanced', 'stretch'). The level is measured the same way in every style.

     name(style)               'Relaxed' | 'Normal' | 'Hard'
     about(style)              'about 9 in 10' | 'about 4 in 5' | 'about 2 in 3': the share right with four options
     table()                   the styles' targets for the Lab: [{ style, name, k, four, two, open }] (shares, from config)
     planLabel(style)          Today's session line: 'Relaxed', or '' (Hard mode has its switch under that line)
     stripLabel(plan)          the strip's words for a Train session in place of "Today’s session": 'Hard mode', or ''
     set(style, via)           writes, saves and tells the screens (the 'settings' event)
     settingsRow()             "How hard" for Settings, Training
     todaySwitch()             the Hard mode switch at the top of Today's session card (js/ui/home.js), once a first session
                               is finished; else null
     sessionLine(plan)         what a session's first line adds in Hard mode (its aim over this plan's exercises; where items come
                               with a deadline near the top), or ''
     summaryLine(plan, mode)   one line for the results: in Hard what the aim was (or that a new exercise is still getting
                               harder); after a Train session far above its aim, where Hard mode is, with a button; else null */
(function (PX) {
  'use strict';

  var ui = PX.ui, h = ui.h;
  var NAMES = { comfortable: 'Relaxed', balanced: 'Normal', stretch: 'Hard' };
  var ABOUT = { comfortable: 'about 9 in 10', balanced: 'about 4 in 5', stretch: 'about 2 in 3' };
  var HARD = 'stretch';
  // The results name Hard mode once a Normal session's items were answered right this far above its target (0.70 above
  // chance), over this many answers (a session at the target has a spread of about 0.08 over 40 answers).
  var LIGHT = { up: 0.15, n: 40 };

  function E() { return PX.engine; }
  function rec() { return PX.core.store.state; }
  function log(what, e) { if (window.console) console.error('PX.ui.hard: ' + what, e); }
  function style() { return E().schedule.style(rec()); }
  function name(s) { return NAMES[s] || NAMES.balanced; }
  function about(s) { return ABOUT[s] || ABOUT.balanced; }
  function planLabel(s) { return s === 'comfortable' ? NAMES.comfortable : ''; }
  function stripLabel(plan) { return plan && plan.style === HARD && plan.mode === 'train' ? 'Hard mode' : ''; }
  function table() {
    var M = E().model, C = E().config;
    return Object.keys(NAMES).map(function (s) {
      var k = C.styles[s];
      return { style: s, name: NAMES[s], isDefault: s === C.style, k: k, four: M.target(0.25, k), two: M.target(0.5, k), open: M.target(0, k) };
    });
  }

  function set(s, via) {
    var r = E().schedule.setStyle(rec(), s, Date.now(), via);
    if (!r.ok || !r.changed) return r;
    try { PX.core.store.save(); } catch (e) { log('save', e); }
    try { PX.bus.emit('settings', { key: 'style', value: s }); } catch (e) { log('the settings event', e); }
    return r;
  }

  /* ---------- Settings ---------- */

  function settingsRow() {
    var el = PX.ui.kit.segmented({
      key: 'style', legend: 'How hard', value: style(),
      options: ['comfortable', 'balanced', HARD].map(function (s) { return { value: s, label: NAMES[s], aria: NAMES[s] + ': ' + ABOUT[s] + ' right' }; }),
      hint: 'With four options, Normal aims for ' + ABOUT.balanced + ' right, Relaxed for ' + ABOUT.comfortable + ' and Hard mode for ' + ABOUT.stretch +
        ', with fewer easy questions. Your level is measured the same way in all three. The Daily, the Climb and the Spatial Check stay the same for everyone.',
      onChange: function (s) { set(s, 'settings'); },
    });
    var linked = false; // the Library's "New in 1.4" row opens Settings here (route settings?section=style)
    try { linked = PX.core.router.current().params.section === 'style'; } catch (e) { linked = false; }
    if (linked) {
      window.setTimeout(function () {
        var x = el.querySelector('input:checked');
        try { if (x) x.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
      }, 60);
    }
    return el;
  }

  /* ---------- Today ---------- */

  // The style changes in the record, oldest first (E.events, kind 'style')
  function changes() { try { return E().events.list(rec(), { kind: 'style' }); } catch (e) { log('the changes', e); return []; } }
  // What Hard mode replaced, so that switching it off brings it back, also days later; Normal where nothing says
  function replaced() {
    var xs = changes().filter(function (x) { return x.data && x.data.to === HARD; }), s = xs.length ? xs[xs.length - 1].data.from : null;
    return NAMES[s] && s !== HARD ? s : E().config.style;
  }
  // Not before a first session that counts (10 answers or 5 minutes): a newcomer meets the plan and Start alone. Once
  // the style was ever changed the switch stays, so it does not go away under the finger that switched it off.
  function played() {
    var st = E().streak;
    try { return (rec().sessions || []).some(function (s) { return st.counts(s); }); } catch (e) { return false; }
  }
  function todaySwitch() {
    var on = style() === HARD;
    if (!on && !played() && !changes().length) return null;
    var el = PX.ui.kit.toggle({
      key: 'hardMode', label: 'Hard mode', checked: on,
      hint: 'Harder questions, fewer easy ones.',
      onChange: function (want) {
        set(want ? HARD : replaced(), 'today');
        redraw();
      },
    });
    el.classList.add('px-hard-today');
    return el;
  }
  // Today again (its plan and line follow the switch), the page where it was and the focus back on the switch.
  function redraw() {
    var y = window.scrollY || 0;
    try { PX.ui.app.rerender(); } catch (e) { log('redraw', e); return; }
    if (y && window.scrollY !== y) window.scrollTo(0, y);
    var x = document.querySelector('.px-hard-today input');
    if (x) try { x.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  /* ---------- a session ---------- */

  // The share right this session aims for, over its exercises and their answer formats (yes/no items leave more to guessing
  // than four options), as far as each one's hardest items go for this player: near the top they set it. Kept on the plan,
  // so the results repeat it.
  function aim(plan) {
    if (typeof plan.hardAim === 'number') return plan.hardAim;
    var M = E().model, P = E().plateau, xs = (plan.exs || []).map(function (id) {
      var def = PX.ex.get(id);
      if (!def) return NaN;
      var gap = 0;
      try { gap = Math.max(0, P.topGap(rec(), def, E().est.get(rec(), def, { display: plan.display }), plan.k)); } catch (e) { log('the aim', e); }
      return M.target(M.refChance(def), plan.k) + gap;
    }).filter(function (x) { return x === x; });
    plan.hardAim = xs.length ? xs.reduce(function (s, x) { return s + x; }, 0) / xs.length : M.target(0.25, plan.k);
    return plan.hardAim;
  }
  function aimWords(plan) { return 'about ' + 5 * Math.round(20 * aim(plan)) + ' % right'; }
  // The exercises near whose top this session deals items with a deadline (js/engine/dims.js startHook)
  function timedAt(plan) {
    var sh = plan.share || {};
    return (plan.exs || []).filter(function (id) { return sh[id] && sh[id].hardTimed === true; }).map(function (id) { var d = PX.ex.get(id); return d ? d.short || d.name : id; });
  }
  function sessionLine(plan) {
    if (!plan || plan.style !== HARD || plan.mode === 'speed' || plan.mode === 'threshold') return '';
    var t = timedAt(plan), names = t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0];
    return ' Hard mode aims for ' + aimWords(plan) + '.' + (t.length ? ' Near the top of ' + names + ', some items come with a deadline.' : '');
  }

  // The share right above chance over a plan's untimed, rated answers: { n, k }.
  function above(plan) {
    var n = 0, s = 0;
    (plan && Array.isArray(plan.log) ? plan.log : []).forEach(function (x) {
      if ((x.oc !== 0 && x.oc !== 1) || x.kind === 'fluency' || x.kind === 'set' || !(x.g < 1)) return;
      n++;
      s += (x.oc - x.g) / (1 - x.g);
    });
    return { n: n, k: n ? s / n : NaN };
  }
  // An exercise this session practised is still in the big steps of its first answers (E.est.climbing).
  function climbing(plan) {
    var ids = {};
    (Array.isArray(plan.log) ? plan.log : []).forEach(function (x) { if (x.oc === 0 || x.oc === 1) ids[x.exId] = true; });
    return Object.keys(ids).some(function (id) {
      var def = PX.ex.get(id), o = { display: plan.display };
      try { return !!def && E().est.climbing(def, E().est.get(rec(), def, o), o); } catch (e) { log('the climb', e); return false; }
    });
  }
  function summaryLine(plan, mode) {
    if (!plan) return null;
    if (plan.style === HARD) {
      if (mode !== 'train') return null;
      // a new exercise opens with easy items in Hard mode too: until the second miss there "misses are part of the plan"
      // would contradict what the player saw (a fresh player: 6 of 6 right)
      return h('p.px-meta.px-hard-line', { 'data-hard': 'on' }, 'Hard mode aims for ' + aimWords(plan) +
        (climbing(plan) ? '. A new exercise starts easy and gets harder fast, until your second miss.' : ', so misses are part of the plan.'));
    }
    // Normal only: Relaxed aims this high on purpose, and Hard mode would be two steps away
    if (mode !== 'train' || plan.eliteNow || style() !== E().config.style || plan.style !== E().config.style) return null;
    var a = above(plan);
    if (!(a.n >= LIGHT.n && a.k >= plan.k + LIGHT.up - 1e-9)) return null;
    var line = h('div.px-hard-line', { 'data-hard': 'offer' });
    line.appendChild(h('p.px-meta', 'You were right far more often than a session aims for (' + ABOUT[plan.style] + '). Hard mode aims for ' + ABOUT.stretch + '; its switch is on Today and in Settings.'));
    var status = h('span.px-meta', { role: 'status', 'aria-live': 'polite' });
    var b = ui.button('Switch on Hard mode', { kind: 'secondary', small: true, onClick: function () {
      var r = set(HARD, 'summary');
      if (!r.ok) return;
      b.disabled = true;
      status.textContent = 'On from your next session.';
    } });
    b.setAttribute('data-hard-on', '');
    line.appendChild(h('div.px-data-row', b, status));
    return line;
  }

  PX.ui.hard = { NAMES: NAMES, name: name, about: about, table: table, planLabel: planLabel, stripLabel: stripLabel, set: set, settingsRow: settingsRow, todaySwitch: todaySwitch,
    sessionLine: sessionLine, summaryLine: summaryLine, _: { above: above, LIGHT: LIGHT } };
})(window.PX);
