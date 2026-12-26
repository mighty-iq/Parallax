/* PX.ui.elite: elite levels on screen (1.4; docs/dev/v1.4/ELITE.md; R-items §9.6). The rules and the writes are
   js/engine/elite.js (PX.engine.elite); this file draws them, saves, and keeps the screens in step.

     pageSwitch(def) → the exercise page's "Elite levels" block (library.js puts it in the Your level panel, under the
                       level: fix round 2, a fresh player found it nowhere at the foot of Practise), or null for an
                       exercise without elite levels: a switch, one line on what it adds and when its items come; with
                       the switch on, "Play elite now" (v1.4.2); Spin's names Speed mode first (R-items §9.2 S+0)
     playNow(def) → v1.4.2 (docs/dev/v1.4/HARD.md C): the "Play elite now" row, a Train session of this exercise alone
                       whose target items are elite from the first, and what to expect below the gate; from level 60
                       (E.elite.now), else a line that says so; null with the switch off
     cardRow(def) → the Library card's row [ 'Elite levels', 'off; switch in Details' ], or null
     bar(def, value, opts) → a level bar on the player's own scale: 1–100, or with the exercise's level shown past 100
                       (E.elite.shows: the switch on and elite answers in) up to its hardest elite item's, marked at 100
     shown(def, x, rec) → a level row ({ level, lo, hi, settings, … }, as stats.overview or the Library give it) with the
                       elite level, range and settings when E.elite.shows; x itself otherwise
     num(level) → '100 + 12' past 100, else the number
   Hooks: summary:panels (id elite.count, order 31, fix round 3): a session with elite items whose level has not gone past
   100 yet says how many came and how many of the 10 answers that move it are in (the exercise page says the same under
   the switch). summary:panels (id elite.offer, order 30): the one-time offer at the top of the ladder (the first exercise of
   the session whose shown level is ≥ 95 with the low end of its range ≥ 90; E.elite.offerDue), with Switch on, Not now
   (four weeks), Don't ask again; Spin's offer names Speed mode first. The first offer is a natural high point: the
   panel asks for the summary's Chimera invite ('milestone'; play.js gives the one invite of a summary to the highest
   kind). Never inside a block, never a dialog. Writes are events 'elite' (E.elite.set, offerSeen, offerAnswer). */
(function (PX) {
  'use strict';

  var ui = PX.ui, h = ui.h;
  var doc = window.document;
  var seq = 0;
  var flash = null; // { ex, text }: the switch's status line, carried over the page's redraw

  function EL() { return PX.engine && PX.engine.elite; }
  function store() { return PX.core.store; }
  function rec() { return store().state; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function log(what, e) { if (window.console) console.error('PX.ui.elite: ' + what, e); }
  function nameOf(def) { return def.short || def.name; }
  function save() { try { store().save(); } catch (e) { log('save', e); } }
  function on(def, r) { var E = EL(); return !!E && E.on(r || rec(), def); }
  // the level past 100 on screen: the switch on and config.elite.minAnswers rated elite answers in (E.elite.shows)
  function shows(def, r) { var E = EL(); return !!E && (typeof E.shows === 'function' ? E.shows(r || rec(), def) : E.on(r || rec(), def)); }

  function num(level) { var E = EL(); return E ? E.fmt(level) : String(Math.round(level)); }

  /* ---------- levels on the player's scale ---------- */

  // (v1.4.2: the longer scale only once the level or its range is past 100. Play elite now brings the answers that let a
  // level pass 100 from level 60 on, and a level of 63 drawn on 1–140 looked like a loss)
  function bar(def, value, opts) {
    var past = isNum(value) && value > 100 || !!(opts && Array.isArray(opts.band) && opts.band[1] > 100);
    var E = EL(), top = def && E && past && shows(def) ? E.topLevel(def) : 100;
    if (!(top > 100)) return ui.bar(value, 100, opts);
    var b = ui.bar(value, top, opts);
    b.classList.add('px-bar--elite');
    b.style.setProperty('--px-elite-at', (10000 / top).toFixed(2) + '%');
    b.setAttribute('data-elite-top', String(top));
    return b;
  }
  // A row's level with the switch on: the rating's level past 100 and the settings there (est.level, opts.elite).
  function shown(def, x, r) {
    var E = EL();
    if (!def || !x || !E || !shows(def, r) || !isNum(x.level)) return x;
    var lv;
    try { lv = PX.engine.est.level(def, PX.engine.est.get(r || rec(), def, {}), { elite: true }); } catch (e) { return x; } // elite exercises keep one rating (never perDisplay)
    var out = {};
    for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) out[k] = x[k];
    out.level = lv.level; out.lo = lv.lo; out.hi = lv.hi; out.exact = lv.exact; out.elite = lv.elite;
    if (x.settings && typeof x.settings === 'object') out.settings = lv.settings; // a settings object (the overview's); text stays the caller's
    return out;
  }

  /* ---------- words ---------- */

  // "turns about axes tilted two ways, 14 cubes, 16 cubes, end arms of the same length and five options with one to
  // three turned copies": the ladder in plain words (E.elite.names: the exercise's labels or the engine's plainer ones)
  function ladderWords(def) {
    var E = EL(), I = E && E.info(def);
    if (!I) return '';
    var L = typeof E.names === 'function' ? E.names(def, I.n) : I.levels.map(function (x) { return x.label; });
    return L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0];
  }
  function minAnswers() { var c = PX.engine.config.elite; return c && isNum(c.minAnswers) ? c.minAnswers : 0; }
  // where the switch is, as the offer and its answers say it
  function where(def) { return nameOf(def) + '’s page in the Library, under Your level'; }
  function speedFirst(def) { return def.id === 'spin'; }
  function gate() { var E = EL(); return E && typeof E.gate === 'function' ? E.gate(rec()) : 95; } // 95, or 80 in Hard mode
  function gateWords() { return gate() + (PX.engine.model.isHard(PX.engine.schedule.style(rec())) ? ' in Hard mode' : ''); }
  var SPEED_WORDS = 'Speed mode is the first way past the top: deadlines on items you already solve, down to 0.3 s, with a timed level of its own. ';

  /* ---------- the exercise page ---------- */

  // the rating's level at the gate: elite items come in Train from now on (E.elite's own rule)
  function there(def) {
    try { return PX.engine.est.level(def, PX.engine.est.get(rec(), def, {})).exact >= gate(); } catch (e) { return false; }
  }
  // v1.4.2: switched on, the exercise comes up often (schedule.choose) and its elite items join at the gate. Off, the line
  // names what elite adds; on, it keeps to when it comes (a phone showed ten lines).
  function pageText(def) {
    var why = leftOut(def), from = 'from about level ' + gateWords();
    var own = ' when you practise ' + nameOf(def) + ' yourself, ' + from + (why ? ' (' + why + ')' : ''), often = ' ' + oftenWords(def) + ', and elite items join ' + from;
    if (!on(def)) {
      return (speedFirst(def) ? SPEED_WORDS : '') + 'Elite levels go on past level 100, one new setting at a time: ' + ladderWords(def) +
        '. Switched on, ' + (why ? 'they join' + own : nameOf(def) + ' comes up' + often) + '. Switched off again, you are back to levels 1–100 at once, nothing lost.';
    }
    return (why ? 'Elite items join' + own : nameOf(def) + ' now comes up' + often) + (there(def) ? ': your level is there' : '') + '. Off: back to levels 1–100 at once, nothing lost.';
  }
  // How often a session holds the exercise with its switch on: one takes every second session, two take turns, and with
  // three on each waits for the two others (schedule.choose: one slot a session).
  function oftenWords(def) {
    var n = 1;
    EL().ids().forEach(function (id) { var d = PX.ex.get(id); if (d && id !== def.id && on(d) && !leftOut(d)) n++; });
    return n > 2 ? 'in about every third session' : 'in about every second session';
  }
  // Why Train never picks the exercise as the settings are (Form without the DAT-style focus; Your Train mix), or null.
  // A test pause and a rest pass by themselves.
  function leftOut(def) {
    var E = PX.engine;
    if (def.pat === true && !E.schedule.patFocus(rec())) return 'sessions pick it only with the DAT-style focus on';
    if (E.trainmix && !E.trainmix.inMix(rec(), def)) return 'it is switched off in Your Train mix';
    return null;
  }
  // "Elite answers: 6 of the 10 that let your level go past 100." while the switch is on and the level has not moved
  // past 100 yet (fix round 3); null otherwise
  function countWords(def) {
    var E = EL(), m = minAnswers();
    if (!E || !on(def) || shows(def) || !(m > 0)) return null;
    return 'Elite answers: ' + Math.min(E.state(rec(), def.id).n, m) + ' of the ' + m + ' that let your level go past 100.';
  }
  // The Library card's row for the exercises with elite levels (fresh-player run f3: nothing on the card said that they
  // are there): off, and where the switch is; on, and from which level they come
  function cardRow(def) {
    var E = EL();
    if (!def || def.role !== 'train' || !E || !E.available(def)) return null;
    return ['Elite levels', !on(def) ? 'off; switch in Details' : shows(def) && there(def) ? 'on' : 'on, from about level ' + gate()];
  }

  // "Play elite now" (v1.4.2): what a session of it holds comes from E.elite.now, and this row says it before the tap.
  function startNow(def) {
    var N = EL().now(rec(), def, { now: Date.now() }), route = { mode: 'train', exId: def.id, count: 1, elite: 1, minutes: N ? N.minutes : 10 };
    var X = PX.ui.exinfo;
    if (X && typeof X.start === 'function') X.start(def, route); else PX.core.router.go('play', route);
  }
  function playNow(def) {
    var E = EL(), N = E && typeof E.now === 'function' && on(def) ? E.now(rec(), def, { now: Date.now() }) : null;
    if (!N) return null;
    if (N.lab) return h('p.px-meta.px-elite-now', { 'data-elite-now': 'lab' }, 'Your self-experiment in the Lab leaves ' + nameOf(def) + ' out for now, so its elite items wait too.');
    if (!N.can) {
      return h('p.px-meta.px-elite-now', { 'data-elite-now': 'below' }, 'You can play elite items on their own from about level ' + N.floor + (N.rated ? '; yours is ' + Math.max(1, Math.min(N.level, N.floor - 1)) + '.' : ', once ' + nameOf(def) + ' has a level.'));
    }
    var b = ui.button('Play elite now', { kind: 'primary', small: true, onClick: function () { startNow(def); } });
    b.setAttribute('data-elite-go', 'now');
    return h('div.px-elite-now', { 'data-elite-now': N.at ? 'at' : 'try' }, b,
      h('p.px-meta', nameOf(def) + ' alone for ' + N.minutes + ' minutes, elite items right after the warm-up.' +
        (N.at ? '' : ' They lie above your level (' + num(N.level) + '), so expect many misses; every second item comes at your own level.')));
  }
  function pageSwitch(def) {
    var E = EL();
    if (!def || def.role !== 'train' || !E || !E.available(def)) return null;
    var id = 'px-elite-' + def.id + '-' + (++seq), hintId = id + '-hint';
    var input = h('input', { type: 'checkbox', role: 'switch', id: id, 'aria-describedby': hintId });
    var state = h('span.px-switch-state', { 'aria-hidden': 'true' });
    var label = h('label.px-switch', { for: id }, input, h('span.px-switch-track', { 'aria-hidden': 'true' }), h('span.px-switch-label', 'Elite levels'), state);
    var status = h('p.px-meta.px-elite-status', { role: 'status', 'aria-live': 'polite' });
    function set() {
      var isOn = on(def);
      input.checked = isOn;
      state.textContent = isOn ? 'On' : 'Off';
    }
    input.addEventListener('change', function () {
      var r = E.set(rec(), def.id, input.checked, Date.now(), 'page');
      if (r.ok && r.changed) {
        save();
        try { PX.bus.emit('settings', { key: 'elite', value: { ex: def.id, on: input.checked } }); } catch (e) { log('the settings event', e); }
        flash = { ex: def.id, text: input.checked ? 'Elite levels on for ' + nameOf(def) + '.' : 'Elite levels off: ' + nameOf(def) + ' is back to levels 1–100.' };
        status.textContent = flash.text;
        redraw();
      }
      set();
    });
    set();
    if (flash && flash.ex === def.id) { // the page drawn again after a change: the line comes back (set a moment later, so it is announced)
      var text = flash.text;
      flash = null;
      setTimeout(function () { status.textContent = text; }, 60);
    }
    var cw = countWords(def);
    return h('div.px-elite-page', { 'data-elite': 'page', 'data-elite-ex': def.id },
      h('div.px-setting', label, h('p.px-field-hint', { id: hintId }, pageText(def))),
      status, playNow(def), cw ? h('p.px-meta.px-elite-count', { 'data-elite-count': '' }, cw) : null);
  }
  // The page again (its level and caption follow the switch), the focus back on the switch.
  function redraw() {
    try { PX.ui.app.rerender(); } catch (e) { log('redraw', e); return; }
    var el = doc.querySelector('[data-elite="page"] input');
    if (el) try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  /* ---------- the offer on the summary ---------- */

  function offerFor(ctx) {
    var E = EL(), res = ctx && ctx.res, sm = res && res.summary, r = ctx && ctx.rec, now = ctx && isNum(ctx.now) ? ctx.now : Date.now();
    if (!E || !r || !sm || !Array.isArray(sm.per) || ctx.restored || (ctx.mode !== 'train' && ctx.mode !== 'path')) return null;
    for (var i = 0; i < sm.per.length; i++) {
      var x = sm.per[i], def = PX.ex.get(x.exId), lv = x.level;
      if (!def || !lv || !isNum(lv.after)) continue;
      var shownLv = { level: lv.after, lo: lv.lo, hi: lv.hi };
      if (E.offerDue(r, def, shownLv, now)) return { def: def, lv: shownLv };
    }
    return null;
  }
  // The summaries this session drew the offer on (RV-code-1.4 L3): offerSeen marks the offer seen as the panel is
  // built, so the same summary drawn again would find the mark and lose the panel; it gets the same panel back
  // instead, answered if it was.
  var drawn = typeof WeakMap === 'function' ? new WeakMap() : null;
  function offerPanel(ctx) {
    var again = drawn && ctx && ctx.res && typeof ctx.res === 'object' ? drawn.get(ctx.res) : undefined;
    var o = again || offerFor(ctx);
    if (!o) return null;
    var E = EL(), def = o.def, K = PX.ui.kit;
    if (!again) {
      try { E.offerSeen(rec(), def.id, Date.now(), o.lv); save(); } catch (e) { log('offer seen', e); }
      if (drawn && ctx.res && typeof ctx.res === 'object') drawn.set(ctx.res, o);
    }
    var top = o.lv.level >= 95; // v1.4.2: in Hard mode the offer comes from level 80
    var p = K.panel({ title: nameOf(def) + (top ? ': the top of the ladder' : ': ready for elite levels'), className: 'pl-panel px-elite-offer' });
    p.el.setAttribute('data-elite-offer', def.id);
    var status = h('p.px-meta.px-elite-status', { role: 'status', 'aria-live': 'polite', tabindex: '-1' });
    var P0 = PX.ui.play, lk = P0 && P0.likelyText ? P0.likelyText(o.lv.lo, o.lv.hi) : 'likely ' + o.lv.lo + '–' + o.lv.hi;
    p.body.appendChild(h('p', 'Your level is ' + num(o.lv.level) + ' (' + lk + ')' + (top ? ', at the top of ' + nameOf(def) + '’s levels 1–100.' : '. In Hard mode, ' + nameOf(def) + '’s hardest items are about as hard as your sessions aim from here.')));
    if (speedFirst(def)) p.body.appendChild(h('p', SPEED_WORDS.trim()));
    p.body.appendChild(h('p', 'Elite levels go on past 100, one new setting at a time: ' + ladderWords(def) +
      '. Switched on, ' + (leftOut(def) ? 'they come when you practise ' + nameOf(def) + ' yourself (' + leftOut(def) + '), mixed with others' :
        nameOf(def) + ' comes up ' + oftenWords(def) + ', its elite items mixed with others') + '. The switch is on ' + where(def) + ': off there at any time, nothing lost.'));
    var row = h('div.px-data-row.px-elite-actions');
    var buttons = [];
    var page = ui.button('Open ' + nameOf(def) + '’s page', { kind: 'ghost', small: true, go: 'exercise/' + def.id });
    page.setAttribute('data-elite-go', 'page');
    page.hidden = true;
    var play = ui.button('Play elite now', { kind: 'primary', small: true, onClick: function () { startNow(def); } }); // v1.4.2
    play.setAttribute('data-elite-go', 'now');
    play.hidden = true;
    function done(text, quiet) {
      o.answered = text;
      buttons.forEach(function (b) { b.disabled = true; });
      status.textContent = text;
      page.hidden = false;
      var N = on(def) && EL().now ? EL().now(rec(), def, { now: Date.now() }) : null;
      play.hidden = !(N && N.can);
      // the focus goes to the line that says what happened (RV-code-1.4 L4): with the buttons disabled it would fall
      // to the page top for keyboard and switch users
      if (!quiet) try { status.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    if (speedFirst(def)) {
      var sp = ui.button('Start Speed', { kind: 'secondary', small: true, onClick: function () {
        var X = PX.ui.exinfo, route = { mode: 'speed', exId: def.id };
        if (X && typeof X.start === 'function') X.start(def, route); else PX.core.router.go('play', route);
      } });
      sp.setAttribute('data-elite-go', 'speed');
      row.appendChild(sp);
    }
    var yes = ui.button('Switch on elite levels', { kind: 'primary', small: true, onClick: function () {
      var res = E.set(rec(), def.id, true, Date.now(), 'offer');
      if (res.ok) { save(); done('Elite levels are on for ' + nameOf(def) + (leftOut(def) ? '. Its elite items come when you practise it yourself (' + leftOut(def) + ')' : ', which now comes up ' + oftenWords(def)) +
        '. Your level shows past 100 after your first ' + minAnswers() + ' elite answers.'); }
    } });
    var later = ui.button('Not now', { kind: 'ghost', small: true, onClick: function () {
      E.offerAnswer(rec(), def.id, 'later', Date.now()); save(); done('Asked again in four weeks at the earliest. The switch is on ' + where(def) + '.');
    } });
    var never = ui.button('Don’t ask again', { kind: 'ghost', small: true, onClick: function () {
      E.offerAnswer(rec(), def.id, 'never', Date.now()); save(); done('This offer will not come again. The switch stays on ' + where(def) + '.');
    } });
    yes.setAttribute('data-elite-answer', 'on');
    later.setAttribute('data-elite-answer', 'later');
    never.setAttribute('data-elite-answer', 'never');
    buttons.push(yes, later, never);
    row.appendChild(yes); row.appendChild(later); row.appendChild(never);
    p.body.appendChild(row);
    p.body.appendChild(status);
    p.body.appendChild(h('p.px-elite-page-go', play, page));
    if (o.answered) done(o.answered, true); // the same summary drawn again after an answer
    return { el: p.el, order: 30, invite: 'milestone', inviteOpts: { exId: def.id } };
  }

  PX.ui.hooks.on('summary:panels', function (ctx) {
    try { return offerPanel(ctx); } catch (e) { log('offer', e); return null; }
  }, { id: 'elite.offer', order: 30 });

  /* ---------- the summary's count (fix round 3) ---------- */

  // A session with elite items whose exercise's level has not gone past 100 yet (or went past it in this session): one
  // line each, how many elite items came and how many of the 10 answers that move the level past 100 are in.
  function countPanel(ctx) {
    var E = EL(), r = ctx && ctx.rec, plan = ctx && ctx.plan, m = minAnswers();
    if (!E || !r || !plan || ctx.restored || !(m > 0) || typeof E.sessionCounts !== 'function') return null;
    var lines = [];
    E.ids().forEach(function (id) {
      var def = PX.ex.get(id);
      if (!def || !on(def, r)) return;
      var c = E.sessionCounts(plan, def);
      if (!c.items) return;
      var n = E.state(r, id).n, before = n - c.rated, items = c.items + (c.items === 1 ? ' elite item' : ' elite items');
      if (before >= m) return; // past 100 already: the level says it
      var lv = 0;
      try { lv = Math.round(PX.engine.est.level(def, PX.engine.est.get(r, def, { display: plan.display }), { elite: true }).exact); } catch (e) { log('the level', e); }
      var t = n >= m ? nameOf(def) + ': ' + items + ', and the ' + m + ' elite answers your level needs to go past 100 are in' + (lv > 100 ? ': it now does.' : '. It is ' + Math.max(1, lv) + ' now.')
        : c.rated ? nameOf(def) + ': ' + items + ' this session; elite answers so far: ' + Math.min(n, m) + ' of the ' + m + ' that let your level go past 100.'
        : nameOf(def) + ': ' + items + (ctx.mode === 'free' ? ' in Free play, which is never rated, so' : ', none rated, so') + ' elite answers stay at ' + Math.min(n, m) + ' of the ' + m + ' that let your level go past 100.';
      lines.push(h('p.px-elite-count-line', { 'data-elite-count': id }, t));
    });
    if (!lines.length) return null;
    var p = PX.ui.kit.panel({ title: 'Elite levels', className: 'pl-panel px-elite-summary' });
    lines.forEach(function (x) { p.body.appendChild(x); });
    return { el: p.el, order: 31 };
  }
  PX.ui.hooks.on('summary:panels', function (ctx) {
    try { return countPanel(ctx); } catch (e) { log('count', e); return null; }
  }, { id: 'elite.count', order: 31 });

  PX.ui.elite = { pageSwitch: pageSwitch, playNow: playNow, cardRow: cardRow, bar: bar, shown: shown, num: num, _: { offerFor: offerFor, offerPanel: offerPanel, countPanel: countPanel, countWords: countWords, ladderWords: ladderWords, pageText: pageText } };
})(window.PX);
